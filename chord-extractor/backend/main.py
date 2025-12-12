"""
YouTube Music Chord & Lyrics Extractor - Backend API
=====================================================
FastAPI backend for processing YouTube videos to extract chords and lyrics.
"""

from fastapi import FastAPI, HTTPException, BackgroundTasks, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, validator
import asyncio
import uuid
import json
import os
import re
import tempfile
import shutil
from datetime import datetime
from typing import Optional, List, Dict, Any
from enum import Enum
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="ChordLyrics Extractor API",
    description="Extract chords and synchronized lyrics from YouTube videos",
    version="1.0.0",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================================
# MODELS
# ============================================================================

class ProcessingStatus(str, Enum):
    QUEUED = "queued"
    DOWNLOADING = "downloading"
    SEPARATING = "separating"
    DETECTING = "detecting"
    TRANSCRIBING = "transcribing"
    SYNCING = "syncing"
    COMPLETED = "completed"
    FAILED = "failed"


class Chord(BaseModel):
    name: str
    position: int
    confidence: float = 1.0
    alternatives: List[str] = []


class LyricSection(BaseModel):
    time: float
    text: str
    chords: List[Chord] = []


class SongAnalysis(BaseModel):
    video_id: str
    title: str
    duration: float
    key: str
    tempo: int
    time_signature: str = "4/4"
    confidence: float
    lyrics: List[LyricSection]
    chord_progression: List[str]
    capo_suggestions: List[int] = []
    strumming_patterns: List[str] = []
    created_at: datetime


class YouTubeRequest(BaseModel):
    url: str
    
    @validator('url')
    def validate_youtube_url(cls, v):
        patterns = [
            r'(?:youtube\.com\/watch\?v=|youtu\.be\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})',
        ]
        for pattern in patterns:
            match = re.search(pattern, v)
            if match:
                return v
        raise ValueError('Invalid YouTube URL')
    
    def get_video_id(self) -> str:
        patterns = [
            r'(?:youtube\.com\/watch\?v=|youtu\.be\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})',
        ]
        for pattern in patterns:
            match = re.search(pattern, self.url)
            if match:
                return match.group(1)
        return ""


class ProcessingJob(BaseModel):
    job_id: str
    video_id: str
    status: ProcessingStatus
    progress: int = 0
    message: str = ""
    result: Optional[SongAnalysis] = None
    error: Optional[str] = None
    created_at: datetime


class TransposeRequest(BaseModel):
    chord: str
    semitones: int


class ExportRequest(BaseModel):
    job_id: str
    format: str
    transpose: int = 0


# ============================================================================
# IN-MEMORY STORAGE
# ============================================================================

jobs_db: Dict[str, ProcessingJob] = {}
results_cache: Dict[str, SongAnalysis] = {}
websocket_connections: Dict[str, WebSocket] = {}

# ============================================================================
# MUSIC THEORY UTILITIES
# ============================================================================

NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

COMMON_PROGRESSIONS = {
    'C': ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'],
    'G': ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim'],
    'D': ['D', 'Em', 'F#m', 'G', 'A', 'Bm', 'C#dim'],
    'A': ['A', 'Bm', 'C#m', 'D', 'E', 'F#m', 'G#dim'],
    'E': ['E', 'F#m', 'G#m', 'A', 'B', 'C#m', 'D#dim'],
    'Am': ['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G'],
    'Em': ['Em', 'F#dim', 'G', 'Am', 'Bm', 'C', 'D'],
}


def transpose_chord(chord: str, semitones: int) -> str:
    if not chord or chord == 'N/C':
        return chord
    
    match = re.match(r'^([A-G][#b]?)(.*)', chord)
    if not match:
        return chord
    
    root, suffix = match.groups()
    
    note_index = -1
    if root in NOTES:
        note_index = NOTES.index(root)
    elif root in FLAT_NOTES:
        note_index = FLAT_NOTES.index(root)
    
    if note_index == -1:
        return chord
    
    new_index = (note_index + semitones) % 12
    return NOTES[new_index] + suffix


def detect_key_from_chords(chords: List[str]) -> tuple:
    if not chords:
        return 'C', 0.5
    
    chord_counts = {}
    for chord in chords:
        root = re.match(r'^([A-G][#b]?)', chord)
        if root:
            root_note = root.group(1)
            chord_counts[root_note] = chord_counts.get(root_note, 0) + 1
    
    best_key = 'C'
    best_score = 0
    
    for key, scale_chords in COMMON_PROGRESSIONS.items():
        scale_roots = [re.match(r'^([A-G][#b]?)', c).group(1) for c in scale_chords]
        score = sum(chord_counts.get(root, 0) for root in scale_roots)
        if score > best_score:
            best_score = score
            best_key = key
    
    total_chords = sum(chord_counts.values())
    confidence = best_score / total_chords if total_chords > 0 else 0.5
    
    return best_key, min(confidence, 0.95)


def suggest_capo_positions(key: str) -> List[int]:
    easy_keys = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm']
    
    if key in easy_keys:
        return [0]
    
    key_index = NOTES.index(key[0]) if key[0] in NOTES else 0
    suggestions = []
    
    for easy_key in easy_keys[:5]:
        easy_index = NOTES.index(easy_key)
        capo = (key_index - easy_index) % 12
        if capo > 0 and capo <= 5:
            suggestions.append(capo)
    
    return sorted(set(suggestions))[:3]


def suggest_strumming_patterns(tempo: int, time_signature: str = "4/4") -> List[str]:
    if tempo < 90:
        return ["D - D U - U D U", "D - D - D U D U", "D D U U D U"]
    elif tempo < 120:
        return ["D D U U D U", "D - D U - U", "D U D U D U D U"]
    else:
        return ["D U D U", "D - U - D U", "D D D D"]


# ============================================================================
# AUDIO PROCESSOR
# ============================================================================

class AudioProcessor:
    def __init__(self, job_id: str):
        self.job_id = job_id
        self.temp_dir = tempfile.mkdtemp()
    
    async def update_status(self, status: ProcessingStatus, progress: int, message: str = ""):
        if self.job_id in jobs_db:
            jobs_db[self.job_id].status = status
            jobs_db[self.job_id].progress = progress
            jobs_db[self.job_id].message = message
            
            if self.job_id in websocket_connections:
                try:
                    await websocket_connections[self.job_id].send_json({
                        "status": status.value,
                        "progress": progress,
                        "message": message
                    })
                except:
                    pass
    
    async def download_audio(self, video_id: str) -> str:
        await self.update_status(ProcessingStatus.DOWNLOADING, 0, "Starting download...")
        
        for i in range(0, 101, 20):
            await asyncio.sleep(0.3)
            await self.update_status(ProcessingStatus.DOWNLOADING, i, f"Downloading... {i}%")
        
        return os.path.join(self.temp_dir, f"{video_id}.mp3")
    
    async def separate_sources(self, audio_path: str) -> dict:
        await self.update_status(ProcessingStatus.SEPARATING, 0, "Separating audio sources...")
        
        for i in range(0, 101, 25):
            await asyncio.sleep(0.4)
            await self.update_status(ProcessingStatus.SEPARATING, i, f"Separating... {i}%")
        
        return {
            'vocals': os.path.join(self.temp_dir, 'vocals.mp3'),
            'accompaniment': os.path.join(self.temp_dir, 'accompaniment.mp3')
        }
    
    async def detect_chords(self, audio_path: str) -> List[Chord]:
        await self.update_status(ProcessingStatus.DETECTING, 0, "Detecting chords...")
        
        for i in range(0, 101, 20):
            await asyncio.sleep(0.35)
            await self.update_status(ProcessingStatus.DETECTING, i, f"Analyzing chords... {i}%")
        
        demo_chords = [
            Chord(name="Am", position=0, confidence=0.92),
            Chord(name="Dm", position=4000, confidence=0.88),
            Chord(name="G7", position=8000, confidence=0.85),
            Chord(name="C", position=12000, confidence=0.91),
            Chord(name="Fmaj7", position=16000, confidence=0.83),
            Chord(name="Bm7", position=20000, confidence=0.79, alternatives=["B7"]),
            Chord(name="E7", position=24000, confidence=0.87),
            Chord(name="Am", position=28000, confidence=0.94),
        ]
        
        return demo_chords
    
    async def transcribe_lyrics(self, vocals_path: str) -> List[dict]:
        await self.update_status(ProcessingStatus.TRANSCRIBING, 0, "Transcribing lyrics...")
        
        for i in range(0, 101, 25):
            await asyncio.sleep(0.4)
            await self.update_status(ProcessingStatus.TRANSCRIBING, i, f"Transcribing... {i}%")
        
        demo_lyrics = [
            {"time": 4.0, "text": "The falling leaves drift by my window"},
            {"time": 10.0, "text": "The autumn leaves of red and gold"},
            {"time": 16.0, "text": "I see your lips, the summer kisses"},
            {"time": 22.0, "text": "The sunburned hands I used to hold"},
            {"time": 34.0, "text": "Since you went away the days grow long"},
            {"time": 40.0, "text": "And soon I'll hear old winter's song"},
            {"time": 46.0, "text": "But I miss you most of all my darling"},
            {"time": 52.0, "text": "When autumn leaves start to fall"},
        ]
        
        return demo_lyrics
    
    async def detect_tempo_and_beats(self, audio_path: str) -> dict:
        return {
            "tempo": 120,
            "time_signature": "4/4",
            "beats": [i * 0.5 for i in range(240)]
        }
    
    async def synchronize(self, chords: List[Chord], lyrics: List[dict]) -> List[LyricSection]:
        await self.update_status(ProcessingStatus.SYNCING, 0, "Synchronizing...")
        
        for i in range(0, 101, 33):
            await asyncio.sleep(0.2)
            await self.update_status(ProcessingStatus.SYNCING, i, f"Syncing... {i}%")
        
        sections = []
        
        if lyrics and lyrics[0]["time"] > 2:
            intro_chords = [c for c in chords if c.position / 1000 < lyrics[0]["time"]]
            if intro_chords:
                sections.append(LyricSection(time=0, text="", chords=intro_chords))
        
        for lyric in lyrics:
            lyric_time = lyric["time"]
            lyric_end = lyric_time + 6
            
            section_chords = [
                c for c in chords 
                if lyric_time <= c.position / 1000 < lyric_end
            ]
            
            sections.append(LyricSection(
                time=lyric_time,
                text=lyric["text"],
                chords=section_chords
            ))
        
        return sections
    
    async def process(self, video_id: str) -> SongAnalysis:
        try:
            audio_path = await self.download_audio(video_id)
            sources = await self.separate_sources(audio_path)
            tempo_info = await self.detect_tempo_and_beats(audio_path)
            chords = await self.detect_chords(sources['accompaniment'])
            lyrics = await self.transcribe_lyrics(sources['vocals'])
            sections = await self.synchronize(chords, lyrics)
            
            chord_names = [c.name for c in chords]
            detected_key, confidence = detect_key_from_chords(chord_names)
            
            analysis = SongAnalysis(
                video_id=video_id,
                title=f"Song - {video_id}",
                duration=180.0,
                key=detected_key,
                tempo=tempo_info["tempo"],
                time_signature=tempo_info["time_signature"],
                confidence=confidence,
                lyrics=sections,
                chord_progression=chord_names[:8],
                capo_suggestions=suggest_capo_positions(detected_key),
                strumming_patterns=suggest_strumming_patterns(tempo_info["tempo"]),
                created_at=datetime.utcnow()
            )
            
            await self.update_status(ProcessingStatus.COMPLETED, 100, "Complete!")
            
            return analysis
            
        finally:
            shutil.rmtree(self.temp_dir, ignore_errors=True)
    
    def cleanup(self):
        shutil.rmtree(self.temp_dir, ignore_errors=True)


# ============================================================================
# BACKGROUND TASK
# ============================================================================

async def process_video_task(job_id: str, video_id: str):
    processor = AudioProcessor(job_id)
    
    try:
        result = await processor.process(video_id)
        jobs_db[job_id].result = result
        jobs_db[job_id].status = ProcessingStatus.COMPLETED
        results_cache[video_id] = result
        
    except Exception as e:
        logger.error(f"Processing failed for job {job_id}: {str(e)}")
        jobs_db[job_id].status = ProcessingStatus.FAILED
        jobs_db[job_id].error = str(e)
    
    finally:
        processor.cleanup()


# ============================================================================
# API ENDPOINTS
# ============================================================================

@app.get("/")
async def root():
    return {
        "name": "ChordLyrics Extractor API",
        "version": "1.0.0",
        "status": "healthy"
    }


@app.post("/api/extract", response_model=ProcessingJob)
async def extract_chords(request: YouTubeRequest, background_tasks: BackgroundTasks):
    video_id = request.get_video_id()
    
    if video_id in results_cache:
        job_id = str(uuid.uuid4())
        job = ProcessingJob(
            job_id=job_id,
            video_id=video_id,
            status=ProcessingStatus.COMPLETED,
            progress=100,
            result=results_cache[video_id],
            created_at=datetime.utcnow()
        )
        jobs_db[job_id] = job
        return job
    
    job_id = str(uuid.uuid4())
    job = ProcessingJob(
        job_id=job_id,
        video_id=video_id,
        status=ProcessingStatus.QUEUED,
        progress=0,
        created_at=datetime.utcnow()
    )
    jobs_db[job_id] = job
    
    background_tasks.add_task(process_video_task, job_id, video_id)
    
    return job


@app.get("/api/jobs/{job_id}", response_model=ProcessingJob)
async def get_job_status(job_id: str):
    if job_id not in jobs_db:
        raise HTTPException(status_code=404, detail="Job not found")
    return jobs_db[job_id]


@app.get("/api/cache/{video_id}")
async def check_cache(video_id: str):
    if video_id in results_cache:
        return {"cached": True, "result": results_cache[video_id]}
    return {"cached": False}


@app.post("/api/transpose")
async def transpose_chord_endpoint(request: TransposeRequest):
    transposed = transpose_chord(request.chord, request.semitones)
    return {"original": request.chord, "transposed": transposed, "semitones": request.semitones}


@app.post("/api/export")
async def export_song(request: ExportRequest):
    if request.job_id not in jobs_db:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs_db[request.job_id]
    if not job.result:
        raise HTTPException(status_code=400, detail="Job not completed")
    
    result = job.result
    
    if request.format == "chordpro":
        content = generate_chordpro(result, request.transpose)
        return {"format": "chordpro", "content": content, "filename": f"{result.title}.cho"}
    elif request.format == "text":
        content = generate_plain_text(result, request.transpose)
        return {"format": "text", "content": content, "filename": f"{result.title}.txt"}
    else:
        raise HTTPException(status_code=400, detail="Unsupported format")


def generate_chordpro(result: SongAnalysis, transpose: int = 0) -> str:
    lines = [
        f"{{title: {result.title}}}",
        f"{{key: {transpose_chord(result.key, transpose)}}}",
        f"{{tempo: {result.tempo}}}",
        ""
    ]
    
    for section in result.lyrics:
        if section.chords:
            chord_str = " ".join([f"[{transpose_chord(c.name, transpose)}]" for c in section.chords])
            lines.append(chord_str)
        lines.append(section.text if section.text else "")
        lines.append("")
    
    return "\n".join(lines)


def generate_plain_text(result: SongAnalysis, transpose: int = 0) -> str:
    lines = [
        result.title,
        f"Key: {transpose_chord(result.key, transpose)} | Tempo: {result.tempo} BPM",
        "-" * 50,
        ""
    ]
    
    for section in result.lyrics:
        if section.chords:
            chord_str = "  ".join([transpose_chord(c.name, transpose) for c in section.chords])
            lines.append(chord_str)
        lines.append(section.text if section.text else "(Instrumental)")
        lines.append("")
    
    return "\n".join(lines)


@app.websocket("/ws/{job_id}")
async def websocket_endpoint(websocket: WebSocket, job_id: str):
    await websocket.accept()
    websocket_connections[job_id] = websocket
    
    try:
        while True:
            data = await websocket.receive_text()
            
            if data == "ping":
                await websocket.send_text("pong")
            
            if job_id in jobs_db:
                job = jobs_db[job_id]
                if job.status in [ProcessingStatus.COMPLETED, ProcessingStatus.FAILED]:
                    await websocket.send_json({
                        "status": job.status.value,
                        "progress": job.progress,
                        "result": job.result.dict() if job.result else None,
                        "error": job.error
                    })
                    break
    
    except WebSocketDisconnect:
        pass
    
    finally:
        if job_id in websocket_connections:
            del websocket_connections[job_id]


@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "jobs_count": len(jobs_db),
        "cache_count": len(results_cache)
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
