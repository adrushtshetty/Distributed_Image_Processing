#!/usr/bin/env python3
"""
Database Initialization Script
Creates SQLite database with Jobs, Tiles, and Workers tables
"""

import os
import sys
import logging
from pathlib import Path

# Add parent directory to path to import modules
sys.path.insert(0, str(Path(__file__).parent.parent))

from database import engine, init_db, Base
from models import Job, Tile, Worker

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def create_database():
    """Create all database tables"""
    logger.info("[v0] Starting database initialization...")
    
    try:
        # Create all tables defined in Base
        Base.metadata.create_all(bind=engine)
        logger.info("[v0] Database tables created successfully!")
        
        # Print table information
        logger.info("[v0] Database schema:")
        logger.info("[v0] - Jobs table: stores image metadata, transformation, tile count, status")
        logger.info("[v0] - Tiles table: stores tile positions, dimensions, and processed data")
        logger.info("[v0] - Workers table: stores worker status, heartbeat, and statistics")
        
        return True
    except Exception as e:
        logger.error(f"[v0] Error creating database: {str(e)}")
        return False

def verify_database():
    """Verify database was created successfully"""
    try:
        from database import SessionLocal
        db = SessionLocal()
        
        # Try to query each table
        jobs = db.query(Job).first()
        tiles = db.query(Tile).first()
        workers = db.query(Worker).first()
        
        db.close()
        logger.info("[v0] Database verification successful!")
        return True
    except Exception as e:
        logger.error(f"[v0] Database verification failed: {str(e)}")
        return False

def seed_sample_data():
    """Add sample worker nodes to database"""
    try:
        from database import SessionLocal
        from datetime import datetime
        
        db = SessionLocal()
        
        # Check if workers already exist
        existing_workers = db.query(Worker).count()
        if existing_workers > 0:
            logger.info("[v0] Workers already exist in database, skipping seeding")
            db.close()
            return True
        
        # Create sample workers
        worker1 = Worker(
            id="worker-1",
            name="Worker Node 1",
            status="offline",
            tiles_processed=0
        )
        worker2 = Worker(
            id="worker-2",
            name="Worker Node 2",
            status="offline",
            tiles_processed=0
        )
        
        db.add(worker1)
        db.add(worker2)
        db.commit()
        
        logger.info("[v0] Sample worker nodes created:")
        logger.info("[v0] - Worker 1: worker-1")
        logger.info("[v0] - Worker 2: worker-2")
        
        db.close()
        return True
    except Exception as e:
        logger.error(f"[v0] Error seeding sample data: {str(e)}")
        return False

if __name__ == "__main__":
    logger.info("[v0] Database Initialization Script")
    logger.info("[v0] " + "="*50)
    
    # Create database
    if create_database():
        logger.info("[v0] ✓ Database creation successful")
        
        # Verify database
        if verify_database():
            logger.info("[v0] ✓ Database verification successful")
            
            # Seed sample data
            if seed_sample_data():
                logger.info("[v0] ✓ Sample data seeded")
            
            logger.info("[v0] " + "="*50)
            logger.info("[v0] Database initialization complete!")
            sys.exit(0)
        else:
            logger.error("[v0] ✗ Database verification failed")
            sys.exit(1)
    else:
        logger.error("[v0] ✗ Database creation failed")
        sys.exit(1)

