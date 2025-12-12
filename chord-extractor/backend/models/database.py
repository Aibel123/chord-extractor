"""
Database Models for ChordLyrics Extractor
==========================================
SQLAlchemy models for PostgreSQL storage.
"""

from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, ForeignKey, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

Base = declarative_base()


def generate_uuid():
    return str(uuid.uuid4())


class Song(Base):
    """Cached song analysis results."""
    __tablename__ = "songs"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    video_id = Column(String(11), unique=True, index=True, nullable=False)
    title = Column(String(500), nullable=False)
    duration = Column(Float, nullable=False)
    key = Column(String(10), nullable=False)
    tempo = Column(Integer, nullable=False)
    time_signature = Column(String(10), default="4/4")
    confidence = Column(Float, default=0.0)
    chord_progression = Column(JSON, default=list)
    capo_suggestions = Column(JSON, default=list)
    strumming_patterns = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    access_count = Column(Integer, default=0)
    
    # Relationships
    lyrics = relationship("LyricSection", back_populates="song", cascade="all, delete-orphan")
    corrections = relationship("UserCorrection", back_populates="song", cascade="all, delete-orphan")


class LyricSection(Base):
    """Individual lyric sections with synchronized chords."""
    __tablename__ = "lyric_sections"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    song_id = Column(String(36), ForeignKey("songs.id"), nullable=False)
    time = Column(Float, nullable=False)  # Time in seconds
    text = Column(Text, default="")
    chords = Column(JSON, default=list)  # List of chord objects
    order_index = Column(Integer, nullable=False)
    
    # Relationships
    song = relationship("Song", back_populates="lyrics")


class ProcessingJob(Base):
    """Processing job tracking."""
    __tablename__ = "processing_jobs"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    video_id = Column(String(11), index=True, nullable=False)
    status = Column(String(20), default="queued")
    progress = Column(Integer, default=0)
    message = Column(String(500), default="")
    error = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    
    # User tracking
    user_ip = Column(String(45), nullable=True)  # IPv6 support
    user_agent = Column(String(500), nullable=True)


class UserCorrection(Base):
    """User-submitted chord corrections."""
    __tablename__ = "user_corrections"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    song_id = Column(String(36), ForeignKey("songs.id"), nullable=False)
    section_time = Column(Float, nullable=False)
    original_chord = Column(String(20), nullable=False)
    corrected_chord = Column(String(20), nullable=False)
    votes = Column(Integer, default=1)
    approved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    song = relationship("Song", back_populates="corrections")


class RateLimit(Base):
    """Rate limiting tracking."""
    __tablename__ = "rate_limits"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    ip_address = Column(String(45), index=True, nullable=False)
    endpoint = Column(String(100), nullable=False)
    request_count = Column(Integer, default=1)
    window_start = Column(DateTime, default=datetime.utcnow)


# Database initialization
def init_db(engine):
    """Create all tables."""
    Base.metadata.create_all(bind=engine)


# Repository classes for data access
class SongRepository:
    """Repository for song-related database operations."""
    
    def __init__(self, session):
        self.session = session
    
    async def get_by_video_id(self, video_id: str):
        """Get song by YouTube video ID."""
        return self.session.query(Song).filter(Song.video_id == video_id).first()
    
    async def create(self, song_data: dict):
        """Create a new song entry."""
        song = Song(**song_data)
        self.session.add(song)
        self.session.commit()
        return song
    
    async def update_access_count(self, video_id: str):
        """Increment access count for a song."""
        song = await self.get_by_video_id(video_id)
        if song:
            song.access_count += 1
            self.session.commit()
    
    async def get_popular_songs(self, limit: int = 10):
        """Get most accessed songs."""
        return self.session.query(Song).order_by(Song.access_count.desc()).limit(limit).all()
    
    async def search_by_title(self, query: str, limit: int = 20):
        """Search songs by title."""
        return self.session.query(Song).filter(
            Song.title.ilike(f"%{query}%")
        ).limit(limit).all()


class JobRepository:
    """Repository for job-related database operations."""
    
    def __init__(self, session):
        self.session = session
    
    async def get_by_id(self, job_id: str):
        """Get job by ID."""
        return self.session.query(ProcessingJob).filter(ProcessingJob.id == job_id).first()
    
    async def create(self, job_data: dict):
        """Create a new job entry."""
        job = ProcessingJob(**job_data)
        self.session.add(job)
        self.session.commit()
        return job
    
    async def update_status(self, job_id: str, status: str, progress: int = None, message: str = None):
        """Update job status."""
        job = await self.get_by_id(job_id)
        if job:
            job.status = status
            if progress is not None:
                job.progress = progress
            if message is not None:
                job.message = message
            if status == "completed" or status == "failed":
                job.completed_at = datetime.utcnow()
            self.session.commit()
    
    async def cleanup_old_jobs(self, hours: int = 24):
        """Remove jobs older than specified hours."""
        from datetime import timedelta
        cutoff = datetime.utcnow() - timedelta(hours=hours)
        self.session.query(ProcessingJob).filter(
            ProcessingJob.created_at < cutoff
        ).delete()
        self.session.commit()


class CorrectionRepository:
    """Repository for user correction operations."""
    
    def __init__(self, session):
        self.session = session
    
    async def submit_correction(self, song_id: str, section_time: float, 
                                 original: str, corrected: str):
        """Submit a chord correction."""
        # Check for existing correction
        existing = self.session.query(UserCorrection).filter(
            UserCorrection.song_id == song_id,
            UserCorrection.section_time == section_time,
            UserCorrection.corrected_chord == corrected
        ).first()
        
        if existing:
            existing.votes += 1
            self.session.commit()
            return existing
        
        correction = UserCorrection(
            song_id=song_id,
            section_time=section_time,
            original_chord=original,
            corrected_chord=corrected
        )
        self.session.add(correction)
        self.session.commit()
        return correction
    
    async def get_approved_corrections(self, song_id: str):
        """Get approved corrections for a song."""
        return self.session.query(UserCorrection).filter(
            UserCorrection.song_id == song_id,
            UserCorrection.approved == True
        ).all()
    
    async def auto_approve_high_votes(self, min_votes: int = 5):
        """Auto-approve corrections with enough votes."""
        corrections = self.session.query(UserCorrection).filter(
            UserCorrection.votes >= min_votes,
            UserCorrection.approved == False
        ).all()
        
        for correction in corrections:
            correction.approved = True
        
        self.session.commit()
        return len(corrections)
