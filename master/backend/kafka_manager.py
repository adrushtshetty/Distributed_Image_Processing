from confluent_kafka import Producer, Consumer, KafkaError
import json
import asyncio
import threading
from database import get_db_session
from models import Tile, Job, Worker
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

class KafkaManager:
    def __init__(self, bootstrap_servers: str = "localhost:9092"):
        self.bootstrap_servers = bootstrap_servers
        self.producer = None
        self.consumer_results = None
        self.consumer_heartbeats = None
        self.connected = False
        self.result_handler_thread = None
        self.heartbeat_handler_thread = None
        
        self.producer_config = {
            "bootstrap.servers": bootstrap_servers,
            "client.id": "master-node-producer"
        }
        
        self.consumer_config_base = {
            "bootstrap.servers": bootstrap_servers,
            "auto.offset.reset": "earliest",
            "enable.auto.commit": True,
        }

    def start(self):
        """Start Kafka producer and consumers"""
        try:
            self.producer = Producer(self.producer_config)
            logger.info("[v0] Kafka producer initialized")
            
            self.consumer_results = Consumer({
                **self.consumer_config_base,
                "group.id": "master-consumer-results",
            })
            self.consumer_results.subscribe(["results"])
            logger.info("[v0] Results consumer initialized")
            
            # Consumer for heartbeats from workers
            self.consumer_heartbeats = Consumer({
                **self.consumer_config_base,
                "group.id": "master-consumer-heartbeats",
            })
            self.consumer_heartbeats.subscribe(["heartbeats"])
            logger.info("[v0] Heartbeats consumer initialized")
            
            self.connected = True
            
            # Start background threads for consuming
            self.result_handler_thread = threading.Thread(target=self._consume_results_loop, daemon=True)
            self.result_handler_thread.start()
            
            self.heartbeat_handler_thread = threading.Thread(target=self._consume_heartbeats_loop, daemon=True)
            self.heartbeat_handler_thread.start()
            
        except Exception as e:
            logger.error(f"[v0] Error starting Kafka: {str(e)}")
            self.connected = False

    def stop(self):
        """Stop Kafka producer and consumers"""
        try:
            self.connected = False
            
            if self.producer:
                self.producer.flush()
                self.producer = None
            
            if self.consumer_results:
                self.consumer_results.close()
            if self.consumer_heartbeats:
                self.consumer_heartbeats.close()
            
            logger.info("[v0] Kafka stopped")
        except Exception as e:
            logger.error(f"[v0] Error stopping Kafka: {str(e)}")

    def publish_tile(self, task_data: dict):
        """Publish image tile to Kafka tasks topic for workers to consume"""
        try:
            if not self.producer:
                logger.error("[v0] Producer not initialized")
                return False

            message = json.dumps(task_data, default=str)

            # ✅ deterministic partition assignment
            tile_index = task_data.get("tile_index", 0)
            num_partitions = 2  # ✅ your tasks topic has 2 partitions
            partition = tile_index % num_partitions

            self.producer.produce(
                topic="tasks",
                partition=partition,  # ✅ IMPORTANT: choose partition here
                value=message,
                callback=self._delivery_report
            )
            
            self.producer.poll(0)
            return True

        except Exception as e:
            logger.error(f"[v0] Error publishing tile: {str(e)}")
            return False

    def _consume_results_loop(self):
        """Consume processed results from workers in background thread"""
        try:
            logger.info("[v0] Starting results consumer thread")
            while self.connected:
                if not self.consumer_results:
                    asyncio.sleep(1)
                    continue
                
                msg = self.consumer_results.poll(timeout=1.0)
                
                if msg is None:
                    continue
                
                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        logger.warning(f"[v0] Consumer error: {msg.error()}")
                    continue
                
                try:
                    result_data = json.loads(msg.value().decode())
                    self._handle_result(result_data)
                except Exception as e:
                    logger.error(f"[v0] Error processing result message: {str(e)}")
                    
        except Exception as e:
            logger.error(f"[v0] Error in results consumer loop: {str(e)}")

    def _consume_heartbeats_loop(self):
        """Consume worker heartbeat messages in background thread"""
        try:
            logger.info("[v0] Starting heartbeats consumer thread")
            while self.connected:
                if not self.consumer_heartbeats:
                    asyncio.sleep(1)
                    continue
                
                msg = self.consumer_heartbeats.poll(timeout=1.0)
                
                if msg is None:
                    continue
                
                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        logger.warning(f"[v0] Heartbeat consumer error: {msg.error()}")
                    continue
                
                try:
                    heartbeat_data = json.loads(msg.value().decode())
                    self._handle_heartbeat(heartbeat_data)
                except Exception as e:
                    logger.error(f"[v0] Error processing heartbeat message: {str(e)}")
                    
        except Exception as e:
            logger.error(f"[v0] Error in heartbeats consumer loop: {str(e)}")

    def _handle_result(self, result_data: dict):
        """Handle processed tile result from worker"""
        db = get_db_session()
        try:
            tile_id = result_data.get("tile_id")
            job_id = result_data.get("job_id")
            processed_data = result_data.get("processed_data")
            
            logger.info(f"[v0] Received result for tile {tile_id} from job {job_id}")
            
            tile = db.query(Tile).filter(Tile.id == tile_id).first()
            if tile:
                import base64
                tile.processed_data = base64.b64decode(processed_data) if isinstance(processed_data, str) else processed_data
                tile.status = "completed"
                db.commit()
                logger.info(f"[v0] Tile {tile_id} marked as completed")
            
            job = db.query(Job).filter(Job.id == job_id).first()
            if job:
                completed = db.query(Tile).filter(
                    Tile.job_id == job_id,
                    Tile.status == "completed"
                ).count()
                job.completed_tiles = completed
                
                # Check if all tiles completed
                if completed == job.total_tiles:
                    job.status = "completed"
                    logger.info(f"[v0] All tiles completed for job {job_id}")
                
                db.commit()
            
        except Exception as e:
            logger.error(f"[v0] Error handling result: {str(e)}")
        finally:
            if db:
                db.close()

    def _handle_heartbeat(self, heartbeat_data: dict):
        """Handle worker heartbeat message"""
        db = get_db_session()
        try:
            worker_id = heartbeat_data.get("worker_id")
            
            worker = db.query(Worker).filter(Worker.id == worker_id).first()
            if worker:
                worker.status = heartbeat_data.get("status", "healthy")
                worker.current_job = heartbeat_data.get("current_job")
                worker.job_progress = heartbeat_data.get("job_progress", 0)
                worker.tiles_processed = heartbeat_data.get("tiles_processed", 0)
                worker.cpu_usage = heartbeat_data.get("cpu_usage", 0.0)
                worker.last_heartbeat = datetime.utcnow()
                logger.debug(f"[v0] Updated heartbeat for worker {worker_id}")
            else:
                worker = Worker(
                    id=worker_id,
                    name=f"Worker {worker_id}",
                    status=heartbeat_data.get("status", "healthy"),
                    current_job=heartbeat_data.get("current_job"),
                    job_progress=heartbeat_data.get("job_progress", 0),
                    tiles_processed=heartbeat_data.get("tiles_processed", 0),
                    cpu_usage=heartbeat_data.get("cpu_usage", 0.0)
                )
                db.add(worker)
                logger.info(f"[v0] Registered new worker {worker_id}")
            
            db.commit()
        except Exception as e:
            logger.error(f"[v0] Error handling heartbeat: {str(e)}")
        finally:
            if db:
                db.close()

    def _delivery_report(self, err, msg):
        """Delivery callback for produced messages"""
        if err is not None:
            logger.error(f"[v0] Message delivery failed: {err}")
        else:
            logger.debug(f"[v0] Message delivered to {msg.topic()} [{msg.partition()}]")

    def is_connected(self) -> bool:
        """Check if Kafka is connected"""
        return self.connected
