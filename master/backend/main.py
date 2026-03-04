from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks, Depends
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv
from contextlib import asynccontextmanager
import logging
from models import Job, Tile, Worker
from database import init_db, get_db, SessionLocal
from image_processor import ImageProcessor
from kafka_manager import KafkaManager
import uuid
from datetime import datetime

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

# Initialize database and Kafka
init_db()
kafka_manager = None
image_processor = ImageProcessor()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    global kafka_manager
    kafka_manager = KafkaManager(
        bootstrap_servers=os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
    )
    kafka_manager.start()
    logger.info("[v0] Application started")
    
    yield
    
    # Shutdown
    kafka_manager.stop()
    logger.info("[v0] Application stopped")

app = FastAPI(title="Distributed Image Processing Master Node", lifespan=lifespan)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/api/upload")
async def upload_image(
    file: UploadFile = File(...),
    transformation: str = Form(...),
    background_tasks: BackgroundTasks = None,
    db = Depends(get_db_session),
):
    """
    Upload image and start processing.
    
    Master receives image, tiles it, publishes tiles to Kafka tasks topic
    """
    try:
        if not file.filename.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp')):
            raise HTTPException(status_code=400, detail="Invalid image format")
        
        if transformation not in ["grayscale", "blur", "edge_detection", "sharpen"]:
            raise HTTPException(status_code=400, detail="Invalid transformation")
        
        job_id = str(uuid.uuid4())
        contents = await file.read()
        
        # Save original image temporarily
        temp_path = f"/tmp/{job_id}_original.png"
        os.makedirs("/tmp", exist_ok=True)
        with open(temp_path, "wb") as f:
            f.write(contents)
        
        from PIL import Image
        img = Image.open(temp_path)
        logger.info(f"[v0] Uploaded image size: {img.size} and path {temp_path}")
        width, height = img.size
        
        # # Validate minimum size
        # if width < 1024 or height < 1024:
        #     raise HTTPException(status_code=400, detail="Image must be at least 1024x1024")
        
        job = Job(
            id=job_id,
            file_name=file.filename,
            file_size=len(contents),
            transformation=transformation,
            image_width=width,
            image_height=height,
            status="pending"
        )
        db.add(job)
        db.commit()
        
        # Process image tiles in background
        background_tasks.add_task(
            process_and_publish_tiles,
            job_id,
            temp_path,
            transformation,
            width,
            height
        )
        
        return {
            "job_id": job_id,
            "status": "pending",
            "message": "Image uploaded successfully. Processing started.",
            "image_size": {"width": width, "height": height}
        }
    except Exception as e:
        logger.error(f"[v0] Upload error: {str(e)} with {transformation}")
        raise HTTPException(status_code=500, detail=str(e))

# async def process_and_publish_tiles(job_id: str, image_path: str, transformation: str, width: int, height: int):
#     """
#     Tile image and publish tiles to Kafka tasks topic for workers
#     """
#     try:
#         logger.info(f"[v0] Starting to process and publish tiles for job {job_id}")
        
#         tiles_info = image_processor.tile_image(image_path, tile_size=512)
        
#         db = SessionLocal()
#         try:
#             job = db.query(Job).filter(Job.id == job_id).first()
#             job.total_tiles = len(tiles_info)
#             job.status = "processing"
#             db.commit()
            
#             for idx, tile_info in enumerate(tiles_info):
#                 tile_id = f"{job_id}_tile_{idx}"
                
#                 # Create tile record in database
#                 tile_record = Tile(
#                     id=tile_id,
#                     job_id=job_id,
#                     tile_index=idx,
#                     position_x=tile_info["position_x"],
#                     position_y=tile_info["position_y"],
#                     tile_width=tile_info["tile_width"],
#                     tile_height=tile_info["tile_height"],
#                     status="published"
#                 )
#                 db.add(tile_record)
                
#                 # Publish tile to Kafka
#                 task_message = {
#                     "tile_id": tile_id,
#                     "job_id": job_id,
#                     "tile_index": idx,
#                     "transformation": transformation,
#                     "tile_data": tile_info["tile_b64"],
#                     "total_tiles": len(tiles_info)
#                 }
                
#                 if not kafka_manager.publish_tile(task_message):
#                     logger.error(f"[v0] Failed to publish tile {tile_id}")
#                     tile_record.status = "failed"
            
#             db.commit()
#             logger.info(f"[v0] Published {len(tiles_info)} tiles for job {job_id}")
#         finally:
#             db.close()
        
#     except Exception as e:
#         logger.error(f"[v0] Error processing tiles for job {job_id}: {str(e)}")
#         db = SessionLocal()
#         try:
#             job = db.query(Job).filter(Job.id == job_id).first()
#             if job:
#                 job.status = "failed"
#                 db.commit()
#         finally:
#             db.close()

async def process_and_publish_tiles(job_id: str, image_path: str, transformation: str, width: int, height: int):
    """
    Tile image and publish tiles to Kafka tasks topic for workers
    """
    try:
        logger.info(f"[v0] Starting to process and publish tiles for job {job_id}")
        
        tiles_info = image_processor.tile_image(image_path, tile_size=512)
        
        db = SessionLocal()
        try:
            job = db.query(Job).filter(Job.id == job_id).first()
            job.total_tiles = len(tiles_info)
            job.status = "processing"
            db.commit()
            
            for idx, tile_info in enumerate(tiles_info):
                tile_id = f"{job_id}_tile_{idx}"

                tile_record = Tile(
                    id=tile_id,
                    job_id=job_id,
                    tile_index=idx,
                    position_x=tile_info["position_x"],
                    position_y=tile_info["position_y"],
                    tile_width=tile_info["tile_width"],
                    tile_height=tile_info["tile_height"],
                    status="published"
                )
                db.add(tile_record)

                task_message = {
                    "tile_id": tile_id,
                    "job_id": job_id,
                    "tile_index": idx,
                    "transformation": transformation,
                    "tile_data": tile_info["tile_b64"],
                    "total_tiles": len(tiles_info),

                    # NEW: tell worker how to crop halo after filtering
                    "crop_box_within_padded": tile_info["crop_box_within_padded"],
                }
                kafka_manager.publish_tile(task_message)
                
                if not kafka_manager.publish_tile(task_message):
                    logger.error(f"[v0] Failed to publish tile {tile_id}")
                    tile_record.status = "failed"
            
            db.commit()
            logger.info(f"[v0] Published {len(tiles_info)} tiles for job {job_id}")
        finally:
            db.close()
        
    except Exception as e:
        logger.error(f"[v0] Error processing tiles for job {job_id}: {str(e)}")
        db = SessionLocal()
        try:
            job = db.query(Job).filter(Job.id == job_id).first()
            if job:
                job.status = "failed"
                db.commit()
        finally:
            db.close()


@app.get("/api/jobs")
async def get_jobs(job_id: str = None, db = Depends(get_db_session)):
    """Get job details or all jobs"""
    try:
        if job_id:
            job = db.query(Job).filter(Job.id == job_id).first()
            if not job:
                raise HTTPException(status_code=404, detail="Job not found")
            return job.to_dict()
        
        jobs = db.query(Job).order_by(Job.created_at.desc()).all()
        return {
            "jobs": [job.to_dict() for job in jobs],
            "total": len(jobs),
            "stats": {
                "total": len(jobs),
                "completed": len([j for j in jobs if j.status == "completed"]),
                "processing": len([j for j in jobs if j.status == "processing"]),
                "pending": len([j for j in jobs if j.status == "pending"]),
                "failed": len([j for j in jobs if j.status == "failed"])
            }
        }
    except Exception as e:
        logger.error(f"[v0] Error getting jobs: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/jobs/{job_id}/progress")
async def get_job_progress(job_id: str, db = Depends(get_db_session)):
    """Get job processing progress"""
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        
        completed_tiles = db.query(Tile).filter(
            Tile.job_id == job_id,
            Tile.status == "completed"
        ).count()
        
        progress = 0
        if job.total_tiles > 0:
            progress = (completed_tiles / job.total_tiles) * 100
        
        return {
            "job_id": job_id,
            "status": job.status,
            "progress": progress,
            "tiles_completed": completed_tiles,
            "total_tiles": job.total_tiles,
            "created_at": job.created_at.isoformat(),
            "updated_at": job.updated_at.isoformat()
        }
    except Exception as e:
        logger.error(f"[v0] Error getting progress: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/jobs/{job_id}/download")
async def download_result(job_id: str, db = Depends(get_db_session)):
    """
    Download processed image result.
    
    Reconstructs final image from all completed tiles before returning
    """
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        
        if job.status != "completed":
            raise HTTPException(status_code=400, detail="Job not completed yet")
        
        result_path = f"/tmp/{job_id}_result.png"
        
        if not os.path.exists(result_path):
            # Reconstruct from tiles
            tiles = db.query(Tile).filter(Tile.job_id == job_id).order_by(Tile.tile_index).all()
            
            if not tiles:
                raise HTTPException(status_code=404, detail="No tiles found for reconstruction")
            
            tiles_data = [tile.to_dict() for tile in tiles]
            # Add processed_data to each tile dict
            for i, tile in enumerate(tiles):
                tiles_data[i]["processed_data"] = tile.processed_data
            
            result_image = image_processor.reconstruct_image(tiles_data, job.image_width, job.image_height)
            result_image.save(result_path)
            
            job.result_path = result_path
            db.commit()
        
        return FileResponse(result_path, filename=f"processed_{job.file_name}")
    except Exception as e:
        logger.error(f"[v0] Error downloading result: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/jobs/{job_id}")
async def delete_job(job_id: str, db = Depends(get_db_session)):
    """Delete a job and its associated data"""
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        
        db.query(Tile).filter(Tile.job_id == job_id).delete()
        db.delete(job)
        db.commit()
        
        for f in [f"/tmp/{job_id}_original.png", f"/tmp/{job_id}_result.png"]:
            if os.path.exists(f):
                os.remove(f)
        
        logger.info(f"[v0] Deleted job {job_id}")
        return {"message": "Job deleted successfully"}
    except Exception as e:
        logger.error(f"[v0] Error deleting job: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/workers")
async def get_workers(db = Depends(get_db_session)):
    """Get all active workers with their status"""
    try:
        workers = db.query(Worker).all()
        
        return {
            "workers": [worker.to_dict() for worker in workers],
            "total": len(workers),
            "timestamp": datetime.utcnow().isoformat()
        }
    except Exception as e:
        logger.error(f"[v0] Error getting workers: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/workers/heartbeat")
async def worker_heartbeat(
    worker_id: str,
    status: str = "healthy",
    current_job: str = None,
    job_progress: int = 0,
    tiles_processed: int = 0,
    cpu_usage: float = 0.0,
    db = Depends(get_db_session),
):
    """
    Worker sends heartbeat to master.
    
    Updates worker status in database with current metrics.
    Workers should call this endpoint every few seconds to report their status.
    """
    try:
        if status not in ["healthy", "warning", "offline"]:
            raise HTTPException(status_code=400, detail="Invalid status")
        
        worker = db.query(Worker).filter(Worker.id == worker_id).first()
        
        if not worker:
            # Create new worker if doesn't exist
            worker = Worker(
                id=worker_id,
                name=f"worker-{worker_id}",
                status=status,
                current_job=current_job,
                job_progress=job_progress,
                tiles_processed=tiles_processed,
                cpu_usage=cpu_usage
            )
            db.add(worker)
            logger.info(f"[v0] Registered new worker: {worker_id}")
        else:
            # Update existing worker
            worker.status = status
            worker.current_job = current_job
            worker.job_progress = job_progress
            worker.tiles_processed = tiles_processed
            worker.cpu_usage = cpu_usage
            worker.last_heartbeat = datetime.utcnow()
        
        db.commit()
        
        return {
            "status": "acknowledged",
            "worker_id": worker_id,
            "timestamp": datetime.utcnow().isoformat()
        }
    except Exception as e:
        logger.error(f"[v0] Error processing heartbeat from {worker_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/health")
async def health_check(db = Depends(get_db_session)):
    """System health check"""
    try:
        active_jobs = db.query(Job).filter(Job.status.in_(["pending", "processing"])).count()
        completed_jobs = db.query(Job).filter(Job.status == "completed").count()
        active_workers = db.query(Worker).filter(Worker.status.in_(["healthy", "warning"])).count()
        
        return {
            "status": "healthy",
            "active_jobs": active_jobs,
            "completed_jobs": completed_jobs,
            "active_workers": active_workers,
            "kafka_connected": kafka_manager.is_connected() if kafka_manager else False
        }
    except Exception as e:
        logger.error(f"[v0] Error in health check: {str(e)}")
        return {
            "status": "unhealthy",
            "error": str(e)
        }

@app.get("/api/stats/summary")
async def get_summary_stats(db = Depends(get_db_session)):
    """Get overall system statistics"""
    try:
        jobs = db.query(Job).all()
        workers = db.query(Worker).all()
        
        total_tiles_processed = sum(w.tiles_processed for w in workers)
        avg_cpu = sum(w.cpu_usage for w in workers) / len(workers) if workers else 0
        
        return {
            "jobs": {
                "total": len(jobs),
                "completed": len([j for j in jobs if j.status == "completed"]),
                "processing": len([j for j in jobs if j.status == "processing"]),
                "pending": len([j for j in jobs if j.status == "pending"]),
                "failed": len([j for j in jobs if j.status == "failed"])
            },
            "workers": {
                "total": len(workers),
                "active": len([w for w in workers if w.status in ["healthy", "warning"]]),
                "offline": len([w for w in workers if w.status == "offline"]),
                "avg_cpu": round(avg_cpu, 2),
                "total_tiles_processed": total_tiles_processed
            },
            "timestamp": datetime.utcnow().isoformat()
        }
    except Exception as e:
        logger.error(f"[v0] Error getting summary stats: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
