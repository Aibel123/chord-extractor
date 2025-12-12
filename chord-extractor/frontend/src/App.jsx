import React, { useState, useEffect, useRef, useCallback } from 'react';

// ============================================================================
// CHORD DIAGRAMS DATA
// ============================================================================
const CHORD_DIAGRAMS = {
  'C': { frets: [0, 3, 2, 0, 1, 0], barres: [], baseFret: 1 },
  'Cm': { frets: [0, 3, 1, 0, 1, 3], barres: [{ fret: 3, from: 1, to: 5 }], baseFret: 3 },
  'D': { frets: [0, 0, 0, 2, 3, 2], barres: [], baseFret: 1 },
  'Dm': { frets: [0, 0, 0, 2, 3, 1], barres: [], baseFret: 1 },
  'E': { frets: [0, 2, 2, 1, 0, 0], barres: [], baseFret: 1 },
  'Em': { frets: [0, 2, 2, 0, 0, 0], barres: [], baseFret: 1 },
  'F': { frets: [1, 3, 3, 2, 1, 1], barres: [{ fret: 1, from: 1, to: 6 }], baseFret: 1 },
  'Fmaj7': { frets: [1, 0, 2, 2, 1, 0], barres: [], baseFret: 1 },
  'G': { frets: [3, 2, 0, 0, 0, 3], barres: [], baseFret: 1 },
  'G7': { frets: [3, 2, 0, 0, 0, 1], barres: [], baseFret: 1 },
  'A': { frets: [0, 0, 2, 2, 2, 0], barres: [], baseFret: 1 },
  'Am': { frets: [0, 0, 2, 2, 1, 0], barres: [], baseFret: 1 },
  'Am7': { frets: [0, 0, 2, 0, 1, 0], barres: [], baseFret: 1 },
  'B': { frets: [0, 2, 4, 4, 4, 2], barres: [{ fret: 2, from: 1, to: 5 }], baseFret: 1 },
  'Bm': { frets: [0, 2, 4, 4, 3, 2], barres: [{ fret: 2, from: 1, to: 5 }], baseFret: 1 },
  'Bm7': { frets: [0, 2, 0, 2, 0, 2], barres: [], baseFret: 1 },
  'E7': { frets: [0, 2, 0, 1, 0, 0], barres: [], baseFret: 1 },
};

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================
const transposeChord = (chord, semitones) => {
  if (!chord || chord === 'N/C') return chord;
  const match = chord.match(/^([A-G][#b]?)(.*)/);
  if (!match) return chord;
  const [, root, suffix] = match;
  let noteIndex = NOTES.indexOf(root);
  if (noteIndex === -1) return chord;
  const newIndex = (noteIndex + semitones + 12) % 12;
  return NOTES[newIndex] + suffix;
};

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const validateYouTubeUrl = (url) => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
};

// ============================================================================
// CHORD DIAGRAM COMPONENT
// ============================================================================
const ChordDiagram = ({ chord, size = 80 }) => {
  const baseChord = chord?.replace(/\d+$/, '');
  const diagramData = CHORD_DIAGRAMS[chord] || CHORD_DIAGRAMS[baseChord];
  
  if (!diagramData) {
    return (
      <div style={{ 
        width: size, 
        height: size, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: 'var(--bg-tertiary)',
        borderRadius: 8,
        fontSize: 12,
        color: 'var(--text-muted)'
      }}>
        {chord}
      </div>
    );
  }

  const { frets, barres, baseFret } = diagramData;
  const stringSpacing = size / 7;
  const fretSpacing = size / 5;
  
  return (
    <svg width={size} height={size * 1.2} style={{ color: 'var(--text-primary)' }}>
      {baseFret === 1 ? (
        <rect x={stringSpacing} y={20} width={stringSpacing * 5} height={4} fill="currentColor" />
      ) : (
        <text x={5} y={35} fontSize={10} fill="currentColor">{baseFret}fr</text>
      )}
      
      {[0, 1, 2, 3, 4].map((fret) => (
        <line key={`fret-${fret}`} x1={stringSpacing} y1={24 + fret * fretSpacing}
          x2={stringSpacing * 6} y2={24 + fret * fretSpacing}
          stroke="currentColor" strokeWidth={1} opacity={0.4} />
      ))}
      
      {[1, 2, 3, 4, 5, 6].map((string) => (
        <line key={`string-${string}`} x1={string * stringSpacing} y1={20}
          x2={string * stringSpacing} y2={24 + 4 * fretSpacing}
          stroke="currentColor" strokeWidth={1} opacity={0.6} />
      ))}
      
      {barres.map((barre, i) => (
        <rect key={`barre-${i}`} x={barre.from * stringSpacing - 4}
          y={24 + (barre.fret - 0.5) * fretSpacing - 6}
          width={(barre.to - barre.from) * stringSpacing + 8} height={12}
          rx={6} fill="currentColor" />
      ))}
      
      {frets.map((fret, string) => {
        if (fret === 0) {
          return <circle key={`open-${string}`} cx={(6 - string) * stringSpacing} cy={12}
            r={4} fill="none" stroke="currentColor" strokeWidth={1.5} />;
        }
        if (fret === -1) {
          return <text key={`mute-${string}`} x={(6 - string) * stringSpacing} y={14}
            fontSize={10} textAnchor="middle" fill="currentColor">×</text>;
        }
        const isBarre = barres.some(b => fret === b.fret && (6 - string) >= b.from && (6 - string) <= b.to);
        if (!isBarre) {
          return <circle key={`fret-${string}`} cx={(6 - string) * stringSpacing}
            cy={24 + (fret - 0.5) * fretSpacing} r={6} fill="currentColor" />;
        }
        return null;
      })}
      
      <text x={size / 2} y={size * 1.1} fontSize={12} fontWeight="bold"
        textAnchor="middle" fill="currentColor">{chord}</text>
    </svg>
  );
};

// ============================================================================
// PROCESSING STATUS COMPONENT
// ============================================================================
const ProcessingStatus = ({ status, progress }) => {
  const stages = [
    { key: 'downloading', label: 'Downloading Audio', icon: '↓' },
    { key: 'separating', label: 'Separating Tracks', icon: '◎' },
    { key: 'detecting', label: 'Detecting Chords', icon: '♪' },
    { key: 'transcribing', label: 'Transcribing Lyrics', icon: '¶' },
    { key: 'syncing', label: 'Synchronizing', icon: '⟳' },
  ];
  
  const currentIndex = stages.findIndex(s => s.key === status);
  
  return (
    <div className="processing-container">
      <div className="waveform-animation">
        {[...Array(12)].map((_, i) => (
          <div key={i} className="wave-bar" style={{ animationDelay: `${i * 0.1}s` }} />
        ))}
      </div>
      
      <div className="processing-stages">
        {stages.map((stage, index) => (
          <div key={stage.key}
            className={`stage ${index < currentIndex ? 'completed' : ''} ${index === currentIndex ? 'active' : ''}`}>
            <span className="stage-icon">{stage.icon}</span>
            <span className="stage-label">{stage.label}</span>
            {index === currentIndex && <span className="stage-progress">{progress}%</span>}
          </div>
        ))}
      </div>
      
      <div className="progress-bar-container">
        <div className="progress-bar-fill"
          style={{ width: `${((currentIndex / stages.length) * 100) + (progress / stages.length)}%` }} />
      </div>
    </div>
  );
};

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================
export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');
  const [processingProgress, setProcessingProgress] = useState(0);
  const [songData, setSongData] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [transpose, setTranspose] = useState(0);
  const [showExport, setShowExport] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  
  const playbackRef = useRef(null);
  
  const DEMO_SONG = {
    title: "Demo Song - Autumn Leaves",
    key: "Am",
    tempo: 120,
    duration: 90,
    confidence: 0.87,
    lyrics: [
      { time: 0, text: "", chords: [{ name: "Am", position: 0 }] },
      { time: 4, text: "The falling leaves drift by my window", chords: [{ name: "Am", position: 0 }, { name: "Dm", position: 20 }] },
      { time: 10, text: "The autumn leaves of red and gold", chords: [{ name: "G7", position: 0 }, { name: "C", position: 15 }] },
      { time: 16, text: "I see your lips, the summer kisses", chords: [{ name: "Fmaj7", position: 0 }, { name: "Bm7", position: 18 }] },
      { time: 22, text: "The sunburned hands I used to hold", chords: [{ name: "E7", position: 0 }, { name: "Am", position: 20 }] },
      { time: 28, text: "", chords: [{ name: "Am", position: 0 }] },
      { time: 34, text: "Since you went away the days grow long", chords: [{ name: "Am", position: 0 }, { name: "Dm", position: 22 }] },
      { time: 40, text: "And soon I'll hear old winter's song", chords: [{ name: "G7", position: 0 }, { name: "C", position: 18 }] },
      { time: 46, text: "But I miss you most of all my darling", chords: [{ name: "Fmaj7", position: 0 }, { name: "Bm7", position: 20 }] },
      { time: 52, text: "When autumn leaves start to fall", chords: [{ name: "E7", position: 0 }, { name: "Am", position: 18 }] },
    ]
  };
  
  const handleSubmit = useCallback(async (e) => {
    e?.preventDefault();
    
    const videoId = validateYouTubeUrl(url);
    if (!videoId) {
      setUrlError('Please enter a valid YouTube URL');
      return;
    }
    
    setUrlError('');
    setIsProcessing(true);
    setSongData(null);
    
    const stages = ['downloading', 'separating', 'detecting', 'transcribing', 'syncing'];
    
    for (let i = 0; i < stages.length; i++) {
      setProcessingStatus(stages[i]);
      for (let p = 0; p <= 100; p += 10) {
        setProcessingProgress(p);
        await new Promise(r => setTimeout(r, 100));
      }
    }
    
    setSongData(DEMO_SONG);
    setDuration(DEMO_SONG.duration);
    setIsProcessing(false);
    
    const newSearch = { url, title: DEMO_SONG.title, timestamp: Date.now() };
    setRecentSearches(prev => [newSearch, ...prev.filter(s => s.url !== url)].slice(0, 5));
  }, [url]);
  
  useEffect(() => {
    if (isPlaying && songData) {
      playbackRef.current = setInterval(() => {
        setCurrentTime(prev => {
          if (prev >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 0.1;
        });
      }, 100);
    }
    return () => { if (playbackRef.current) clearInterval(playbackRef.current); };
  }, [isPlaying, songData, duration]);
  
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT') return;
      switch (e.key) {
        case ' ': e.preventDefault(); if (songData) setIsPlaying(p => !p); break;
        case 'ArrowUp': e.preventDefault(); setTranspose(t => Math.min(t + 1, 11)); break;
        case 'ArrowDown': e.preventDefault(); setTranspose(t => Math.max(t - 1, -11)); break;
        case 'ArrowLeft': e.preventDefault(); setCurrentTime(t => Math.max(t - 5, 0)); break;
        case 'ArrowRight': e.preventDefault(); setCurrentTime(t => Math.min(t + 5, duration)); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [songData, duration]);

  const getCurrentSection = () => {
    if (!songData?.lyrics?.length) return -1;
    for (let i = songData.lyrics.length - 1; i >= 0; i--) {
      if (songData.lyrics[i].time <= currentTime) return i;
    }
    return -1;
  };
  
  const activeIndex = getCurrentSection();
  const progressPercent = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div className={`app ${isDark ? 'dark' : 'light'}`}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Space+Mono:wght@400;700&family=Sora:wght@300;400;500;600;700&display=swap');
        
        :root { --font-display: 'DM Serif Display', serif; --font-mono: 'Space Mono', monospace; --font-sans: 'Sora', sans-serif; }
        
        .app.dark {
          --bg-primary: #0a0a0f; --bg-secondary: #13131a; --bg-tertiary: #1a1a24; --bg-elevated: #22222e;
          --text-primary: #f5f5f7; --text-secondary: #a0a0b0; --text-muted: #606070;
          --accent: #ff6b35; --accent-glow: rgba(255, 107, 53, 0.3);
          --chord-bg: rgba(255, 107, 53, 0.15); --chord-border: rgba(255, 107, 53, 0.4);
          --border: rgba(255, 255, 255, 0.08); --border-strong: rgba(255, 255, 255, 0.15);
          --success: #4ade80;
        }
        
        .app.light {
          --bg-primary: #faf9f7; --bg-secondary: #ffffff; --bg-tertiary: #f0efed; --bg-elevated: #ffffff;
          --text-primary: #1a1a1f; --text-secondary: #5a5a65; --text-muted: #9a9aa5;
          --accent: #d95030; --accent-glow: rgba(217, 80, 48, 0.2);
          --chord-bg: rgba(217, 80, 48, 0.1); --chord-border: rgba(217, 80, 48, 0.3);
          --border: rgba(0, 0, 0, 0.08); --border-strong: rgba(0, 0, 0, 0.15);
          --success: #22c55e;
        }
        
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        .app { min-height: 100vh; background: var(--bg-primary); color: var(--text-primary); font-family: var(--font-sans); }
        
        .header { position: fixed; top: 0; left: 0; right: 0; z-index: 100; padding: 1rem 2rem; display: flex; justify-content: space-between; align-items: center; background: var(--bg-primary); border-bottom: 1px solid var(--border); backdrop-filter: blur(20px); }
        
        .logo { font-family: var(--font-display); font-size: 1.5rem; display: flex; align-items: center; gap: 0.5rem; }
        .logo-icon { width: 32px; height: 32px; background: var(--accent); border-radius: 8px; display: flex; align-items: center; justify-content: center; color: white; }
        
        .theme-toggle { width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--border); background: var(--bg-secondary); color: var(--text-primary); cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 1.2rem; transition: all 0.2s; }
        .theme-toggle:hover { background: var(--bg-tertiary); }
        
        .hero { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 6rem 2rem 4rem; position: relative; }
        
        .hero-content { position: relative; z-index: 1; text-align: center; max-width: 700px; }
        
        .hero-badge { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.5rem 1rem; background: var(--chord-bg); border: 1px solid var(--chord-border); border-radius: 100px; font-size: 0.85rem; color: var(--accent); margin-bottom: 2rem; }
        
        .hero h1 { font-family: var(--font-display); font-size: clamp(2.5rem, 6vw, 4rem); line-height: 1.1; margin-bottom: 1.5rem; }
        .hero p { font-size: 1.1rem; color: var(--text-secondary); line-height: 1.7; margin-bottom: 3rem; }
        
        .search-form { width: 100%; max-width: 600px; margin: 0 auto; }
        .search-input-wrapper { position: relative; display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .search-input { flex: 1; min-width: 200px; padding: 1rem 1.5rem; padding-left: 3rem; font-size: 1rem; font-family: var(--font-sans); background: var(--bg-secondary); border: 2px solid var(--border); border-radius: 16px; color: var(--text-primary); transition: all 0.2s; }
        .search-input:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 4px var(--accent-glow); }
        .search-input::placeholder { color: var(--text-muted); }
        .search-icon { position: absolute; left: 1rem; top: 50%; transform: translateY(-50%); color: var(--text-muted); }
        
        .search-button { padding: 1rem 2rem; font-size: 1rem; font-weight: 600; font-family: var(--font-sans); background: var(--accent); color: white; border: none; border-radius: 16px; cursor: pointer; transition: all 0.2s; white-space: nowrap; }
        .search-button:hover { transform: translateY(-2px); box-shadow: 0 8px 30px var(--accent-glow); }
        .search-button:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
        
        .url-error { color: #ef4444; font-size: 0.875rem; margin-top: 0.75rem; text-align: left; width: 100%; }
        
        .recent-searches { margin-top: 2rem; width: 100%; max-width: 600px; }
        .recent-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
        .recent-header h4 { font-size: 0.85rem; font-weight: 500; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; }
        .clear-btn { font-size: 0.85rem; color: var(--text-muted); background: none; border: none; cursor: pointer; }
        .clear-btn:hover { color: var(--accent); }
        .recent-list { display: flex; flex-wrap: wrap; gap: 0.5rem; }
        .recent-item { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 1rem; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 100px; font-size: 0.875rem; color: var(--text-secondary); cursor: pointer; transition: all 0.2s; }
        .recent-item:hover { background: var(--bg-tertiary); color: var(--text-primary); }
        
        .processing-container { padding: 4rem 2rem; max-width: 600px; margin: 0 auto; }
        .waveform-animation { display: flex; align-items: center; justify-content: center; gap: 4px; height: 80px; margin-bottom: 3rem; }
        .wave-bar { width: 4px; height: 40px; background: var(--accent); border-radius: 4px; animation: wave 1s ease-in-out infinite; }
        @keyframes wave { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }
        
        .processing-stages { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 2rem; }
        .stage { display: flex; align-items: center; gap: 1rem; padding: 1rem; background: var(--bg-secondary); border-radius: 12px; border: 1px solid var(--border); opacity: 0.4; transition: all 0.3s; }
        .stage.active { opacity: 1; border-color: var(--accent); background: var(--chord-bg); }
        .stage.completed { opacity: 0.7; }
        .stage.completed .stage-icon { color: var(--success); }
        .stage-icon { font-size: 1.25rem; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: var(--bg-tertiary); border-radius: 10px; }
        .stage.active .stage-icon { background: var(--accent); color: white; }
        .stage-label { flex: 1; font-weight: 500; }
        .stage-progress { font-family: var(--font-mono); font-size: 0.875rem; color: var(--accent); }
        
        .progress-bar-container { height: 4px; background: var(--bg-tertiary); border-radius: 2px; overflow: hidden; }
        .progress-bar-fill { height: 100%; background: var(--accent); border-radius: 2px; transition: width 0.3s; }
        
        .results-view { min-height: 100vh; padding-top: 80px; }
        
        .results-header { padding: 2rem; border-bottom: 1px solid var(--border); background: var(--bg-secondary); }
        .song-title { font-family: var(--font-display); font-size: 2rem; margin-bottom: 0.5rem; }
        .song-meta { display: flex; gap: 2rem; color: var(--text-secondary); font-size: 0.9rem; flex-wrap: wrap; }
        .confidence-badge { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.25rem 0.75rem; background: var(--chord-bg); border-radius: 100px; color: var(--accent); }
        
        .results-actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; flex-wrap: wrap; }
        .action-btn { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1.25rem; font-size: 0.9rem; font-weight: 500; font-family: var(--font-sans); background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 10px; color: var(--text-primary); cursor: pointer; transition: all 0.2s; }
        .action-btn:hover { background: var(--bg-elevated); border-color: var(--border-strong); }
        .action-btn.primary { background: var(--accent); border-color: var(--accent); color: white; }
        
        .player-controls { position: sticky; top: 65px; z-index: 50; padding: 1rem 2rem; background: var(--bg-secondary); border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap; }
        
        .playback-section { display: flex; align-items: center; gap: 1rem; flex: 1; min-width: 250px; }
        .play-button { width: 48px; height: 48px; border-radius: 50%; background: var(--accent); border: none; color: white; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s; flex-shrink: 0; }
        .play-button:hover { transform: scale(1.05); }
        .play-button svg { width: 20px; height: 20px; }
        .time-display { font-family: var(--font-mono); font-size: 0.875rem; color: var(--text-secondary); min-width: 90px; }
        
        .progress-track { flex: 1; height: 6px; background: var(--bg-tertiary); border-radius: 3px; cursor: pointer; position: relative; min-width: 100px; }
        .progress-fill { height: 100%; background: var(--accent); border-radius: 3px; transition: width 0.1s; }
        .progress-thumb { position: absolute; top: 50%; width: 14px; height: 14px; background: var(--accent); border-radius: 50%; transform: translate(-50%, -50%); }
        
        .info-section { display: flex; gap: 1rem; }
        .key-badge, .tempo-badge { display: flex; flex-direction: column; align-items: center; padding: 0.5rem 1rem; background: var(--bg-tertiary); border-radius: 8px; }
        .key-badge .label, .tempo-badge .label { font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.05em; }
        .key-badge .value, .tempo-badge .value { font-family: var(--font-mono); font-weight: 700; font-size: 1rem; }
        
        .transpose-section { display: flex; align-items: center; gap: 0.5rem; }
        .transpose-label { font-size: 0.85rem; color: var(--text-secondary); margin-right: 0.5rem; }
        .transpose-btn { width: 32px; height: 32px; border-radius: 8px; background: var(--bg-tertiary); border: 1px solid var(--border); color: var(--text-primary); font-size: 1.25rem; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s; }
        .transpose-btn:hover { background: var(--bg-elevated); border-color: var(--accent); }
        .transpose-value { font-family: var(--font-mono); font-weight: 600; min-width: 40px; text-align: center; }
        
        .lyrics-container { padding: 2rem; max-width: 800px; margin: 0 auto; }
        .lyric-section { padding: 1.5rem; margin-bottom: 1rem; background: var(--bg-secondary); border-radius: 16px; border: 2px solid transparent; cursor: pointer; transition: all 0.3s; opacity: 0.5; }
        .lyric-section:hover { opacity: 0.7; border-color: var(--border); }
        .lyric-section.active { opacity: 1; border-color: var(--accent); background: var(--chord-bg); transform: scale(1.02); }
        .lyric-section.past { opacity: 0.35; }
        
        .section-time { font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.75rem; }
        .section-content { display: flex; flex-direction: column; gap: 0.75rem; }
        .chord-line { display: flex; flex-wrap: wrap; gap: 0.75rem; }
        
        .chord-badge { position: relative; padding: 0.4rem 0.8rem; background: var(--chord-bg); border: 1px solid var(--chord-border); border-radius: 6px; font-family: var(--font-mono); font-weight: 600; font-size: 0.9rem; color: var(--accent); cursor: help; }
        .chord-tooltip { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); margin-bottom: 8px; padding: 12px; background: var(--bg-elevated); border: 1px solid var(--border-strong); border-radius: 12px; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3); opacity: 0; visibility: hidden; transition: all 0.2s; z-index: 100; }
        .chord-badge:hover .chord-tooltip { opacity: 1; visibility: visible; }
        
        .lyric-text { font-size: 1.2rem; line-height: 1.6; }
        
        .disclaimer { margin-top: 3rem; padding: 1.5rem; background: var(--bg-secondary); border-radius: 12px; border: 1px solid var(--border); max-width: 600px; }
        .disclaimer h4 { font-size: 0.85rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.75rem; }
        .disclaimer p { font-size: 0.875rem; color: var(--text-secondary); line-height: 1.6; }
        
        .footer { padding: 2rem; text-align: center; color: var(--text-muted); font-size: 0.85rem; border-top: 1px solid var(--border); margin-top: 4rem; }
        .keyboard-hints { display: flex; justify-content: center; gap: 2rem; margin-bottom: 1rem; flex-wrap: wrap; }
        .hint { display: flex; align-items: center; gap: 0.5rem; }
        .key { padding: 0.25rem 0.5rem; background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 4px; font-family: var(--font-mono); font-size: 0.75rem; }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.7); display: flex; align-items: center; justify-content: center; z-index: 200; padding: 2rem; }
        .modal-content { background: var(--bg-secondary); border-radius: 20px; padding: 2rem; max-width: 400px; width: 100%; border: 1px solid var(--border); }
        .modal-content h3 { font-family: var(--font-display); font-size: 1.5rem; margin-bottom: 1.5rem; }
        .format-options { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 2rem; }
        .format-options label { display: flex; align-items: center; gap: 1rem; padding: 1rem; background: var(--bg-tertiary); border: 2px solid var(--border); border-radius: 12px; cursor: pointer; transition: all 0.2s; }
        .format-options label.selected { border-color: var(--accent); background: var(--chord-bg); }
        .format-options input { display: none; }
        .format-icon { font-size: 1.5rem; color: var(--accent); }
        .format-name { flex: 1; font-weight: 500; }
        .format-ext { font-family: var(--font-mono); font-size: 0.875rem; color: var(--text-muted); }
        .modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; }
        .btn-secondary { padding: 0.75rem 1.5rem; font-size: 0.9rem; font-weight: 500; font-family: var(--font-sans); background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 10px; color: var(--text-primary); cursor: pointer; }
        .btn-primary { padding: 0.75rem 1.5rem; font-size: 0.9rem; font-weight: 500; font-family: var(--font-sans); background: var(--accent); border: none; border-radius: 10px; color: white; cursor: pointer; }
        
        @media (max-width: 768px) {
          .header { padding: 1rem; }
          .hero { padding: 5rem 1rem 3rem; }
          .hero h1 { font-size: 2rem; }
          .player-controls { flex-direction: column; gap: 1rem; padding: 1rem; }
          .playback-section { width: 100%; min-width: auto; }
          .lyrics-container { padding: 1rem; }
          .keyboard-hints { display: none; }
        }
      `}</style>
      
      <header className="header">
        <div className="logo">
          <span className="logo-icon">♪</span>
          ChordLyrics
        </div>
        <button className="theme-toggle" onClick={() => setIsDark(!isDark)}>
          {isDark ? '☀️' : '🌙'}
        </button>
      </header>
      
      {!songData && !isProcessing && (
        <section className="hero">
          <div className="hero-content">
            <span className="hero-badge">
              <span>✨</span> AI-Powered Chord Detection
            </span>
            <h1>Extract Chords & Lyrics from Any Song</h1>
            <p>Paste a YouTube link and get instant chord progressions synchronized with lyrics. Perfect for musicians who want to learn their favorite songs.</p>
            
            <form className="search-form" onSubmit={handleSubmit}>
              <div className="search-input-wrapper">
                <span className="search-icon">🔗</span>
                <input type="text" className="search-input" placeholder="Paste YouTube URL here..."
                  value={url} onChange={(e) => { setUrl(e.target.value); setUrlError(''); }} />
                <button type="submit" className="search-button" disabled={!url.trim()}>Extract Chords</button>
              </div>
              {urlError && <div className="url-error">{urlError}</div>}
            </form>
            
            {recentSearches.length > 0 && (
              <div className="recent-searches">
                <div className="recent-header">
                  <h4>Recent</h4>
                  <button onClick={() => setRecentSearches([])} className="clear-btn">Clear</button>
                </div>
                <div className="recent-list">
                  {recentSearches.map((item, i) => (
                    <button key={i} className="recent-item" onClick={() => { setUrl(item.url); }}>
                      <span>♪</span> <span>{item.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            <div className="disclaimer">
              <h4>Educational Use Only</h4>
              <p>This tool is intended for educational and personal practice purposes. We do not store copyrighted audio files.</p>
            </div>
          </div>
        </section>
      )}
      
      {isProcessing && (
        <section className="hero">
          <ProcessingStatus status={processingStatus} progress={processingProgress} />
        </section>
      )}
      
      {songData && !isProcessing && (
        <section className="results-view">
          <div className="results-header">
            <h2 className="song-title">{songData.title}</h2>
            <div className="song-meta">
              <span>Key: {transposeChord(songData.key, transpose)}</span>
              <span>Tempo: {songData.tempo} BPM</span>
              <span className="confidence-badge">✓ {Math.round(songData.confidence * 100)}% confidence</span>
            </div>
            <div className="results-actions">
              <button className="action-btn" onClick={() => { setSongData(null); setUrl(''); setCurrentTime(0); setTranspose(0); }}>← New Song</button>
              <button className="action-btn" onClick={() => window.print()}>🖨️ Print</button>
              <button className="action-btn primary" onClick={() => setShowExport(true)}>↓ Export</button>
            </div>
          </div>
          
          <div className="player-controls">
            <div className="playback-section">
              <button className="play-button" onClick={() => setIsPlaying(!isPlaying)}>
                {isPlaying ? (
                  <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                )}
              </button>
              <div className="time-display">{formatTime(currentTime)} / {formatTime(duration)}</div>
              <div className="progress-track" onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const percent = (e.clientX - rect.left) / rect.width;
                setCurrentTime(percent * duration);
              }}>
                <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                <div className="progress-thumb" style={{ left: `${progressPercent}%` }} />
              </div>
            </div>
            
            <div className="info-section">
              <div className="key-badge"><span className="label">Key</span><span className="value">{transposeChord(songData.key, transpose)}</span></div>
              <div className="tempo-badge"><span className="label">BPM</span><span className="value">{songData.tempo}</span></div>
            </div>
            
            <div className="transpose-section">
              <span className="transpose-label">Transpose</span>
              <button className="transpose-btn" onClick={() => setTranspose(t => t - 1)}>−</button>
              <span className="transpose-value">{transpose > 0 ? `+${transpose}` : transpose}</span>
              <button className="transpose-btn" onClick={() => setTranspose(t => t + 1)}>+</button>
            </div>
          </div>
          
          <div className="lyrics-container">
            {songData.lyrics.map((section, index) => (
              <div key={index} className={`lyric-section ${index === activeIndex ? 'active' : ''} ${index < activeIndex ? 'past' : ''}`}
                onClick={() => setCurrentTime(section.time)}>
                <div className="section-time">{formatTime(section.time)}</div>
                <div className="section-content">
                  {section.chords?.length > 0 && (
                    <div className="chord-line">
                      {section.chords.map((chord, ci) => (
                        <span key={ci} className="chord-badge">
                          {transposeChord(chord.name, transpose)}
                          <div className="chord-tooltip">
                            <ChordDiagram chord={transposeChord(chord.name, transpose)} />
                          </div>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="lyric-text">{section.text || '♪ Instrumental ♪'}</div>
                </div>
              </div>
            ))}
          </div>
          
          <footer className="footer">
            <div className="keyboard-hints">
              <div className="hint"><span className="key">Space</span><span>Play/Pause</span></div>
              <div className="hint"><span className="key">↑</span><span className="key">↓</span><span>Transpose</span></div>
              <div className="hint"><span className="key">←</span><span className="key">→</span><span>Seek</span></div>
            </div>
            <p>ChordLyrics — For educational use only</p>
          </footer>
        </section>
      )}
      
      {showExport && (
        <div className="modal-overlay" onClick={() => setShowExport(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3>Export Song</h3>
            <div className="format-options">
              <label className="selected">
                <input type="radio" name="format" defaultChecked />
                <span className="format-icon">♫</span>
                <span className="format-name">ChordPro</span>
                <span className="format-ext">.cho</span>
              </label>
              <label>
                <input type="radio" name="format" />
                <span className="format-icon">¶</span>
                <span className="format-name">Plain Text</span>
                <span className="format-ext">.txt</span>
              </label>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowExport(false)}>Cancel</button>
              <button className="btn-primary" onClick={() => { setShowExport(false); alert('Export functionality ready!'); }}>Download</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
