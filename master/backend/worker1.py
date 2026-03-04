#!/usr/bin/env python3
"""
Worker Node Implementation
Consumes tiles from Kafka 'tasks' topic, applies transformations,
and publishes results to 'results' topic.
"""

from confluent_kafka import Consumer, Producer, KafkaError
import json
import logging
import time
import base64
import os
import psutil
from datetime import datetime
from PIL import Image
import io
import threading
from pathlib import Path
from dotenv import load_dotenv

# Always load .env from same directory as this script
load_dotenv(Path(__file__).parent / ".env")

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


class Worker:
    def __init__(self, worker_id: str, bootstrap_servers: str = "172.28.109.209:9092"):
        self.worker_id = worker_id
        self.bootstrap_servers = bootstrap_servers
        self.producer = None
        self.consumer = None
        self.running = False
        self.tiles_processed = 0
        self.current_job = None
        self.current_progress = 0

        # Kafka Consumer Configuration
        self.consumer_config = {
            "bootstrap.servers": bootstrap_servers,
            "group.id": "image-workers",  # shared group for all workers
            "client.id": self.worker_id,
            "auto.offset.reset": "latest",  # start fresh, ignore old messages
            "enable.auto.commit": True,
        }

        # Kafka Producer Configuration
        self.producer_config = {
            "bootstrap.servers": bootstrap_servers,
            "client.id": f"{worker_id}-producer",
        }

    def start(self):
        """Initialize and start worker"""
        try:
            # Producer for results + heartbeats
            self.producer = Producer(self.producer_config)
            logger.info(f"[v1] Producer initialized for {self.worker_id}")

            # Consumer for tasks
            self.consumer = Consumer(self.consumer_config)
            self.consumer.subscribe(["tasks"])
            logger.info(f"[v1] Consumer initialized, subscribed to 'tasks' topic")

            self.running = True

            # Heartbeat thread
            threading.Thread(target=self._heartbeat_loop, daemon=True).start()

            logger.info(f"[v1] Worker {self.worker_id} started successfully")
        except Exception as e:
            logger.error(f"[v1] Error starting worker: {str(e)}")
            self.running = False

    def process_tasks(self):
        """Main loop: consume tasks, process, and publish results"""
        try:
            logger.info(f"[v1] {self.worker_id} waiting for tasks...")

            while self.running:
                msg = self.consumer.poll(timeout=1.0)

                if msg is None:
                    continue

                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        logger.warning(f"[v1] Consumer error: {msg.error()}")
                    continue

                try:
                    task_data = json.loads(msg.value().decode())
                    self._process_tile(task_data)
                except Exception as e:
                    logger.error(f"[v1] Error processing task: {str(e)}")

        except Exception as e:
            logger.error(f"[v1] Fatal error in process loop: {str(e)}")
        finally:
            self.stop()

    def _process_tile(self, task_data: dict):
        """Process a single tile and send result back"""
        try:
            tile_id = task_data.get("tile_id")
            job_id = task_data.get("job_id")
            tile_b64 = task_data.get("tile_data")
            transformation = task_data.get("transformation", "grayscale")
            total_tiles = task_data.get("total_tiles", 1)
            crop_box = task_data.get("crop_box_within_padded")  # new addition 👇

            self.current_job = job_id
            logger.info(f"[v1] Processing {tile_id} from job {job_id} ({transformation})")

            # Decode tile
            tile_bytes = base64.b64decode(tile_b64)
            tile_img = Image.open(io.BytesIO(tile_bytes))

            # Apply transformation
            from PIL import ImageFilter
            if transformation == "grayscale":
                processed_tile = tile_img.convert("L").convert("RGB")
            elif transformation == "blur":
                processed_tile = tile_img.filter(ImageFilter.GaussianBlur(radius=5))
            elif transformation == "edge_detection":
                processed_tile = tile_img.filter(ImageFilter.FIND_EDGES)
            elif transformation == "sharpen":
                processed_tile = tile_img.filter(ImageFilter.SHARPEN)
            else:
                processed_tile = tile_img

            processed_tile = processed_tile.convert("RGB")

            # cropping halo away for seamless merging so that boundaries aren't there
            if isinstance(crop_box, (list, tuple)) and len(crop_box) == 4:
                l, t, r, b = map(int, crop_box)
                processed_tile = processed_tile.crop((l, t, r, b))
                logger.info(f"[v1] Cropped tile {tile_id} to box {crop_box}")

            # Re-encode to base64
            buffer = io.BytesIO()
            processed_tile.save(buffer, format="PNG")
            processed_b64 = base64.b64encode(buffer.getvalue()).decode()

            # Build result payload
            result_message = {
                "tile_id": tile_id,
                "job_id": job_id,
                "processed_data": processed_b64,
                "worker_id": self.worker_id,
                "transformation": transformation,
                "timestamp": datetime.utcnow().isoformat(),
            }

            # Publish result
            self.producer.produce(
                topic="results",
                key=tile_id,
                value=json.dumps(result_message),
                callback=self._delivery_report,
            )
            self.producer.poll(0)

            # Update stats
            self.tiles_processed += 1
            self.current_progress = int((self.tiles_processed / total_tiles) * 100)
            logger.info(f"[v1] ✅ Published {tile_id} ({self.current_progress}% complete)")

        except Exception as e:
            logger.error(f"[v1] Error processing tile {task_data.get('tile_id')}: {e}")

    def _heartbeat_loop(self):
        """Send periodic heartbeat updates"""
        while self.running:
            try:
                cpu = psutil.cpu_percent(interval=0.1)
                heartbeat = {
                    "worker_id": self.worker_id,
                    "status": "healthy",
                    "current_job": self.current_job,
                    "progress": self.current_progress,
                    "tiles_processed": self.tiles_processed,
                    "cpu_usage": cpu,
                    "timestamp": datetime.utcnow().isoformat(),
                }

                self.producer.produce(
                    topic="heartbeats",
                    key=self.worker_id,
                    value=json.dumps(heartbeat),
                    callback=self._delivery_report,
                )
                self.producer.poll(0)
                time.sleep(5)

            except Exception as e:
                logger.error(f"[v1] Heartbeat error: {e}")
                time.sleep(5)

    def _delivery_report(self, err, msg):
        """Kafka delivery confirmation callback"""
        if err is not None:
            logger.error(f"[v1] Delivery failed: {err}")
        else:
            logger.debug(f"[v1] Delivered to {msg.topic()}")

    def stop(self):
        """Graceful shutdown"""
        try:
            self.running = False
            if self.producer:
                self.producer.flush()
                self.producer = None
            if self.consumer:
                self.consumer.close()
                self.consumer = None
            logger.info(f"[v1] Worker {self.worker_id} stopped")
        except Exception as e:
            logger.error(f"[v1] Error during stop: {e}")


def main():
    # Load .env again in case running from another directory
    load_dotenv(Path(__file__).parent / ".env")

    worker_id = os.getenv("WORKER_ID", "worker-1")
    kafka_bootstrap = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "172.28.109.209:9092")

    logger.info(f"[v1] Starting Worker: {worker_id}")
    logger.info(f"[v1] Kafka Bootstrap Servers: {kafka_bootstrap}")

    worker = Worker(worker_id, kafka_bootstrap)
    worker.start()

    try:
        worker.process_tasks()
    except KeyboardInterrupt:
        logger.info(f"[v1] Interrupted. Shutting down {worker_id}...")
        worker.stop()


if __name__ == "__main__":
    main()

