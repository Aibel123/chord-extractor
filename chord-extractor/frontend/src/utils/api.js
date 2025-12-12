/**
 * API Service for ChordLyrics Extractor
 * ======================================
 * Handles all communication with the backend API
 */

const API_BASE = '/api';

/**
 * Validate YouTube URL
 * @param {string} url - YouTube URL to validate
 * @returns {string|null} - Video ID if valid, null otherwise
 */
export function validateYouTubeUrl(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/**
 * Submit URL for chord extraction
 * @param {string} url - YouTube URL
 * @returns {Promise<Object>} - Job details
 */
export async function submitExtraction(url) {
  const response = await fetch(`${API_BASE}/extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url }),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Failed to submit extraction');
  }
  
  return response.json();
}

/**
 * Get job status
 * @param {string} jobId - Job ID
 * @returns {Promise<Object>} - Job status
 */
export async function getJobStatus(jobId) {
  const response = await fetch(`${API_BASE}/jobs/${jobId}`);
  
  if (!response.ok) {
    throw new Error('Failed to get job status');
  }
  
  return response.json();
}

/**
 * Check cache for video
 * @param {string} videoId - YouTube video ID
 * @returns {Promise<Object>} - Cache status and result if cached
 */
export async function checkCache(videoId) {
  const response = await fetch(`${API_BASE}/cache/${videoId}`);
  return response.json();
}

/**
 * Transpose a chord
 * @param {string} chord - Chord name
 * @param {number} semitones - Semitones to transpose
 * @returns {Promise<Object>} - Transposed chord
 */
export async function transposeChord(chord, semitones) {
  const response = await fetch(`${API_BASE}/transpose`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ chord, semitones }),
  });
  
  return response.json();
}

/**
 * Export song in specified format
 * @param {string} jobId - Job ID
 * @param {string} format - Export format (chordpro, text, pdf)
 * @param {number} transpose - Semitones to transpose
 * @returns {Promise<Object>} - Export result
 */
export async function exportSong(jobId, format, transpose = 0) {
  const response = await fetch(`${API_BASE}/export`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ job_id: jobId, format, transpose }),
  });
  
  if (!response.ok) {
    throw new Error('Export failed');
  }
  
  return response.json();
}

/**
 * Create WebSocket connection for real-time updates
 * @param {string} jobId - Job ID
 * @param {Function} onMessage - Callback for messages
 * @param {Function} onError - Callback for errors
 * @returns {WebSocket} - WebSocket connection
 */
export function createWebSocket(jobId, onMessage, onError) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/${jobId}`;
  
  const ws = new WebSocket(wsUrl);
  
  ws.onopen = () => {
    console.log('WebSocket connected');
    // Keep alive
    setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, 30000);
  };
  
  ws.onmessage = (event) => {
    if (event.data === 'pong') return;
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (e) {
      console.error('Failed to parse WebSocket message:', e);
    }
  };
  
  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    if (onError) onError(error);
  };
  
  ws.onclose = () => {
    console.log('WebSocket closed');
  };
  
  return ws;
}

/**
 * Poll job status
 * @param {string} jobId - Job ID
 * @param {Function} onUpdate - Callback for status updates
 * @param {number} interval - Polling interval in ms
 * @returns {Function} - Stop polling function
 */
export function pollJobStatus(jobId, onUpdate, interval = 1000) {
  let active = true;
  
  const poll = async () => {
    if (!active) return;
    
    try {
      const status = await getJobStatus(jobId);
      onUpdate(status);
      
      if (status.status === 'completed' || status.status === 'failed') {
        return;
      }
      
      setTimeout(poll, interval);
    } catch (error) {
      console.error('Polling error:', error);
      setTimeout(poll, interval * 2);
    }
  };
  
  poll();
  
  return () => {
    active = false;
  };
}

export default {
  validateYouTubeUrl,
  submitExtraction,
  getJobStatus,
  checkCache,
  transposeChord,
  exportSong,
  createWebSocket,
  pollJobStatus,
};
