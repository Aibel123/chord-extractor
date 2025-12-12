/**
 * Music Theory Utilities
 * ======================
 */

export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export function transposeChord(chord, semitones) {
  if (!chord || chord === 'N/C') return chord;
  const match = chord.match(/^([A-G][#b]?)(.*)/);
  if (!match) return chord;
  const [, root, quality] = match;
  let noteIndex = NOTES.indexOf(root);
  if (noteIndex === -1) noteIndex = FLAT_NOTES.indexOf(root);
  if (noteIndex === -1) return chord;
  const newIndex = (noteIndex + semitones + 120) % 12;
  return NOTES[newIndex] + quality;
}

export function formatTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default { NOTES, FLAT_NOTES, transposeChord, formatTime };
