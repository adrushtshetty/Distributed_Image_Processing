#!/usr/bin/env python3
"""
Worker Node Implementation
Consumes tiles from Kafka 'tasks' topic, applies transformations, publishes results to 'results' topic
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
from dotenv import load_dotenv
import threading

load_dotenv()

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class Worker:
    def __init__(self, worker_id: str, bootstrap_servers: str = "localhost:9092"):
        self.worker_id = worker_id
        self.bootstrap_servers = bootstrap_servers
        self.producer = None
        self.consumer = None
        self.running = False
        self.tiles_processed = 0
        self.current_job = None
        self.current_progress = 0
        
        self.consumer_config = {
            "bootstrap.servers": bootstrap_se
            # Initialize consumer for consuming tasks
            self.consumer = Consumer(self.consumer_config)
            self.consumer.subscribe(["tasks"]rvers,
            "group.id": "image-workers",  # shared group for all workers
             "client.id": self.worker_id,
            "auto.offset.reset": "latest",  # do NOT read old jobs
            "enable.auto.commit": True,
        }

        
        self.producer_config = {
            "bootstrap.servers": bootstrap_servers,
            "client.id": f"{worker_id}-producer"
        }
    
    def start(self):
        """Initialize and start worker"""
        try:
            # Initialize producer for publishing results
            self.producer = Producer(self.producer_config)
            logger.info(f"[v0] Producer initialized for {self.worker_id}")
            
            # Initialize consumer for consuming tasks
            self.consumer = Consumer(self.consumer_config)
            self.consumer.subscribe(["tasks"])
            logger.info(f"[v0] Consumer initialized, subscribed to 'tasks' topic")
            
            self.running = True
            
            # Start heartbeat thread
            heartbeat_thread = threading.Thremain ad(target=self._heartbeat_loop, daemon=True)
            heartbeat_thread.start()
            
            logger.info(f"[v0] Worker {self.worker_id} started successfully")
        except Exception as e:
            logger.error(f"[v0] Error starting worker: {str(e)}")
            self.running = False
    
    def process_tasks(self):
        """Main loop: consume tasks, process, and publish results"""
        try:
            logger.info(f"[v0] {self.worker_id} waiting for tasks...")
            
            while self.running:
                msg = self.consumer.poll(timeout=1.0)
                
                if msg is None:
                    continue
                
                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        logger.warning(f"[v0] Consumer error: {msg.error()}")
                    continue
                
                try:
                    task_data = json.loads(msg.value().decode())
                    self._process_tile(task_data)
                except Exception as e:
                    logger.error(f"[v0] Error processing task: {str(e)}")
        
        except Exception as e:
            logger.error(f"[v0] Error in process_tasks: {str(e)}")
        finally:
            self.stop()
    
    def _process_tile(self, task_data: dict):
        """Process a single tile with transformation and crop halo"""
        try:
            tile_id = task_data.get("tile_id")
            job_id = task_data.get("job_id")
            tile_b64 = task_data.get("tile_data")
            crop_box = task_data.get("crop_box_within_padded")  # [left, top, right, bottom]
            transformation = task_data.get("transformation", "grayscale")
            total_tiles = task_data.get("total_tiles", 1)
            
            self.current_job = job_id
            
            logger.info(f"[v0] Processing {tile_id} from job {job_id} - Transformation: {transformation}")
            
            # Decode padded tile from base64
            tile_bytes = base64.b64decode(tile_b64)
            tile_img = Image.open(io.BytesIO(tile_bytes))
            
            # Apply transformation
            if transformation == "grayscale":
                processed_tile = tile_img.convert("L").convert("RGB")
            elif transformation == "blur":
                from PIL import ImageFilter
                processed_tile = tile_img.filter(ImageFilter.GaussianBlur(radius=5))
            elif transformation == "edge_detection":
                from PIL import ImageFilter
                processed_tile = tile_img.filter(ImageFilter.FIND_EDGES)
            elif transformation == "sharpen":
                from PIL import ImageFilter
                processed_tile = tile_img.filter(ImageFilter.SHARPEN)
            else:
                processed_tile = tile_img
            
            # Ensure RGB mode
            processed_tile = processed_tile.convert("RGB")
            
            # IMPORTANT: Crop halo away so master pastes seam-free tiles
            if isinstance(crop_box, (list, tuple)) and len(crop_box) == 4:
                l, t, r, b = map(int, crop_box)
                processed_tile = processed_tile.crop((l, t, r, b))
                logger.debug(f"[v0] Cropped tile {tile_id} using crop_box: [{l}, {t}, {r}, {b}]")
            
            # Encode processed tile back to base64
            buf = io.BytesIO()
            processed_tile.save(buf, format="PNG")
            processed_b64 = base64.b64encode(buf.getvalue()).decode()
            
            # Publish result to Kafka
            result_message = {
                "tile_id": tile_id,
                "job_id": job_id,
                "processed_data": processed_b64,
                "worker_id": self.worker_id,
                "transformation": transformation,
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.producer.produce(
                topic="results",
                key=tile_id,
                value=json.dumps(result_message, default=str),
                callback=self._delivery_report
            )
            self.producer.poll(0)
            
            self.tiles_processed += 1
            self.current_progress = int((self.tiles_processed / total_tiles) * 100)
            
            logger.info(f"[v0] Processed and published tile {tile_id} ({self.current_progress}% complete)")
        
        except Exception as e:
            logger.error(f"[v0] Error processing tile: {str(e)}")
    
    def _heartbeat_loop(self):
        """Send periodic heartbeats to master via Kafka"""
        while self.running:
            try:
                # Get current CPU usage
                cpu_percent = psutil.cpu_percent(interval=0.1)
                
                heartbeat_data = {
                    "worker_id": self.worker_id,
                    "status": "healthy",
                    "current_job": self.current_job,
                    "job_progress": self.current_progress,
                    "tiles_processed": self.tiles_processed,
                    "cpu_usage": cpu_percent,
                    "timestamp": datetime.utcnow().isoformat()
                }
                
                self.producer.produce(
                    topic="heartbeats",
                    key=self.worker_id,
                    value=json.dumps(heartbeat_data, default=str),
                    callback=self._delivery_report
                )
                self.producer.poll(0)
                
                logger.debug(f"[v0] Heartbeat sent: CPU={cpu_percent}%, Tiles={self.tiles_processed}")
                time.sleep(5)
            
            except Exception as e:
                logger.error(f"[v0] Error in heartbeat loop: {str(e)}")
                time.sleep(5)
    
    def _delivery_report(self, err, msg):
        """Delivery callback for produced messages"""
        if err is not None:
            logger.error(f"[v0] Message delivery failed: {err}")
        else:
            logger.debug(f"[v0] Message delivered to {msg.topic()}")
    
    def stop(self):
        """Stop worker gracefully"""
        try:
            self.running = False
            
            if self.producer:
                self.producer.flush()
                self.producer = None
            
            if self.consumer:
                self.consumer.close()
                self.consumer = None
            
            logger.info(f"[v0] Worker {self.worker_id} stopped")
        except Exception as e:
            logger.error(f"[v0] Error stopping worker: {str(e)}")

def main():
    import sys
    
    worker_id = os.getenv("WORKER_ID", "worker-2")
    kafka_bootstrap = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "172.28.109.209:9092")
    
    logger.info(f"[v0] Starting worker: {worker_id}")
    logger.info(f"[v0] Kafka Bootstrap Servers: {kafka_bootstrap}")
    
    worker = Worker(worker_id, kafka_bootstrap)
    worker.start()
    
    try:
        worker.process_tasks()
    except KeyboardInterrupt:
        logger.info(f"[v0] Shutting down {worker_id}...")
        worker.stop()

if __name__ == "__main__":
    main()
