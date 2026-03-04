from sqlalchemy import Column, String, Integer, Float, DateTime, LargeBinary, ForeignKey, Boolean
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime

Base = declarative_base()

class Job(Base):
    __tablename__ = "jobs"
    
    id = Column(String, primary_key=True)
    file_name = Column(String, nullable=False)
    file_size = Column(Integer)
    transformation = Column(String, nullable=False)
    image_width = Column(Integer, nullable=False)
    image_height = Column(Integer, nullable=False)
    total_tiles = Column(Integer, default=0)
    completed_tiles = Column(Integer, default=0)
    status = Column(String, default="pending")  # pending, processing, completed, failed
    result_path = Column(String, nullable=True)  # Path to reconstructed image
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": self.id,
            "file_name": self.file_name,
            "file_size": self.file_size,
            "transformation": self.transformation,
            "image_size": {"width": self.image_width, "height": self.image_height},
            "total_tiles": self.total_tiles,
            "completed_tiles": self.completed_tiles,
            "status": self.status,
            "progress": (self.completed_tiles / self.total_tiles * 100) if self.total_tiles > 0 else 0,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat()
        }

class Tile(Base):
    __tablename__ = "tiles"
    
    id = Column(String, primary_key=True)
    job_id = Column(String, nullable=False)
    tile_index = Column(Integer, nullable=False)
    position_x = Column(Integer, nullable=False)
    position_y = Column(Integer, nullable=False)
    tile_width = Column(Integer, nullable=False)
    tile_height = Column(Integer, nullable=False)
    processed_data = Column(LargeBinary, nullable=True)
    status = Column(String, default="pending")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": self.id,
            "job_id": self.job_id,
            "tile_index": self.tile_index,
            "position_x": self.position_x,
            "position_y": self.position_y,
            "tile_width": self.tile_width,
            "tile_height": self.tile_height,
            "processed_data": self.processed_data,
            "status": self.status,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class Worker(Base):
    __tablename__ = "workers"
    
    id = Column(String, primary_key=True)
    name = Column(String)
    status = Column(String, default="offline")  # healthy, warning, offline
    current_job = Column(String, nullable=True)
    job_progress = Column(Integer, default=0)
    tiles_processed = Column(Integer, default=0)
    cpu_usage = Column(Float, default=0.0)
    last_heartbeat = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "status": self.status,
            "current_job": self.current_job,
            "job_progress": self.job_progress,
            "tiles_processed": self.tiles_processed,
            "cpu_usage": self.cpu_usage,
            "last_heartbeat": self.last_heartbeat.isoformat() if self.last_heartbeat else None,
            "created_at": self.created_at.isoformat()
        }
