# 🎸 ChordLyrics Extractor

A full-stack web application that extracts chord progressions and synchronized lyrics from YouTube videos using AI-powered audio analysis.

![ChordLyrics Demo](https://via.placeholder.com/800x400?text=ChordLyrics+Extractor)

## ✨ Features

- **YouTube URL Input** - Supports youtube.com, youtu.be, and music.youtube.com
- **AI Chord Detection** - Uses machine learning to detect chord progressions
- **Lyrics Transcription** - Speech-to-text for synchronized lyrics
- **Transpose Function** - Shift chords up/down by semitones
- **Chord Diagrams** - Visual guitar chord diagrams on hover
- **Export Options** - ChordPro format, plain text, PDF
- **Dark/Light Mode** - Theme toggle for comfortable viewing
- **Keyboard Shortcuts** - Space (play), Arrow keys (transpose/seek)
- **Recent Searches** - Local history of processed songs

---

## 🚀 Quick Start Guide

### Prerequisites

Make sure you have these installed:

| Software | Version | Check Command |
|----------|---------|---------------|
| Node.js | 18+ | `node --version` |
| Python | 3.9+ | `python3 --version` |
| pip | Latest | `pip --version` |
| FFmpeg | Latest | `ffmpeg -version` |

### Step-by-Step Setup

#### Step 1: Clone/Download the Project

```bash
# If you have the files, navigate to the project directory
cd chord-extractor
```

#### Step 2: Set Up the Backend (Python/FastAPI)

```bash
# Navigate to backend directory
cd backend

# Create a virtual environment (recommended)
python3 -m venv venv

# Activate virtual environment
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install Python dependencies
pip install -r requirements.txt

# For full audio processing capabilities, also install:
pip install yt-dlp librosa openai-whisper

# Start the backend server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend will be running at: **http://localhost:8000**

You can test it by visiting: http://localhost:8000/docs (Swagger UI)

#### Step 3: Set Up the Frontend (React/Vite)

Open a **new terminal window**:

```bash
# Navigate to frontend directory
cd chord-extractor/frontend

# Install Node.js dependencies
npm install

# Start the development server
npm run dev
```

The frontend will be running at: **http://localhost:3000**

#### Step 4: Open the Application

Open your browser and go to:
```
http://localhost:3000
```

---

## 📁 Project Structure

```
chord-extractor/
├── frontend/                 # React Frontend
│   ├── src/
│   │   ├── App.jsx          # Main application component
│   │   ├── main.jsx         # Entry point
│   │   └── utils/
│   │       ├── api.js       # API service functions
│   │       └── music.js     # Music theory utilities
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/                  # Python Backend
│   ├── main.py              # FastAPI application
│   ├── requirements.txt     # Python dependencies
│   ├── models/
│   │   └── database.py      # SQLAlchemy models
│   └── services/
│       └── audio_processing.py  # Audio analysis pipeline
│
└── README.md
```

---

## 🔧 Configuration

### Backend Configuration

Create a `.env` file in the `backend/` directory:

```env
# Server
HOST=0.0.0.0
PORT=8000
DEBUG=true

# Database (optional - uses in-memory by default)
DATABASE_URL=postgresql://user:password@localhost:5432/chordlyrics

# Redis (optional - for caching)
REDIS_URL=redis://localhost:6379

# API Keys (optional)
OPENAI_API_KEY=your_openai_key_for_whisper
```

### Frontend Configuration

The frontend uses Vite's proxy to connect to the backend. No additional configuration needed for development.

For production, update `vite.config.js` with your API URL.

---

## 🎹 Usage Guide

### Basic Usage

1. **Paste a YouTube URL** in the input field
2. **Click "Extract Chords"** to start processing
3. **Wait** for the AI to analyze the audio (30-60 seconds)
4. **View results** with synchronized chords and lyrics
5. **Use controls** to play, transpose, or export

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play/Pause |
| `↑` | Transpose up |
| `↓` | Transpose down |
| `←` | Seek back 5s |
| `→` | Seek forward 5s |

### Supported URL Formats

- `https://www.youtube.com/watch?v=VIDEO_ID`
- `https://youtu.be/VIDEO_ID`
- `https://music.youtube.com/watch?v=VIDEO_ID`

---

## 🛠️ Development

### Running in Development Mode

**Terminal 1 - Backend:**
```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

### Building for Production

**Frontend:**
```bash
cd frontend
npm run build
# Output in frontend/dist/
```

**Backend:**
```bash
# Use gunicorn for production
pip install gunicorn
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

---

## 🐳 Docker Deployment (Optional)

Create a `docker-compose.yml` in the root directory:

```yaml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/chordlyrics
    depends_on:
      - db

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    depends_on:
      - backend

  db:
    image: postgres:15
    environment:
      - POSTGRES_DB=chordlyrics
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

Run with:
```bash
docker-compose up --build
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/extract` | Submit YouTube URL for processing |
| GET | `/api/jobs/{job_id}` | Get job status |
| GET | `/api/cache/{video_id}` | Check if video is cached |
| POST | `/api/transpose` | Transpose a chord |
| POST | `/api/export` | Export song data |
| WS | `/ws/{job_id}` | WebSocket for real-time updates |

### Example API Call

```bash
curl -X POST http://localhost:8000/api/extract \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'
```

---

## ⚠️ Troubleshooting

### Common Issues

**1. "Module not found" errors in Python**
```bash
pip install -r requirements.txt --upgrade
```

**2. FFmpeg not found**
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt update && sudo apt install ffmpeg

# Windows
# Download from https://ffmpeg.org/download.html
```

**3. Port already in use**
```bash
# Kill process on port 8000
lsof -ti:8000 | xargs kill -9

# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

**4. CORS errors**
Make sure the backend is running and the frontend proxy is configured correctly in `vite.config.js`.

**5. Slow processing**
The demo uses simulated processing. For real audio processing, install:
```bash
pip install yt-dlp spleeter librosa openai-whisper
```

---

## 📜 Legal Disclaimer

This tool is intended for **educational and personal practice purposes only**.

- We do not store copyrighted audio files
- Audio is processed in real-time and discarded after analysis
- Please respect copyright laws in your jurisdiction
- Use responsibly for learning and practicing music

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

MIT License - see LICENSE file for details.

---

## 🙏 Acknowledgments

- [FastAPI](https://fastapi.tiangolo.com/) - Modern Python web framework
- [React](https://react.dev/) - Frontend library
- [Vite](https://vitejs.dev/) - Build tool
- [OpenAI Whisper](https://github.com/openai/whisper) - Speech recognition
- [Spleeter](https://github.com/deezer/spleeter) - Source separation
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) - YouTube downloader
