/* The music room: a little step sequencer. Four tracks of eight steps on a pentatonic scale, so every note you tap sounds nice together.
   Friends bring their instruments (Mabel's music box, Rook's jukebox). Pure: the pattern, the notes, the clock. The screen is concertui.js. */
import { heartsOf } from './purr.js';

export const STEPS = 8;
export const DEGREES = 5;                                   // -1 is an empty step, 0..4 are the scale degrees
export const SCALE = [0, 2, 4, 7, 9];                       // major pentatonic
export const TRACKS = [
  { id: 'kalimba', inst: 'kalimba', base: 72, who: null },
  { id: 'bell', inst: 'bell', base: 79, who: null },
  { id: 'box', inst: 'box', base: 64, who: 'mabel' },
  { id: 'arp', inst: 'arp', base: 55, who: 'rook' },
];
export const TRACK_IDS = TRACKS.map((x) => x.id);
export const TEMPOS = [70, 90, 112];
export const emptyPattern = () => Object.fromEntries(TRACK_IDS.map((id) => [id, Array(STEPS).fill(-1)]));
/** A pleasant tune to start with, so the first press of Play already sounds like music. */
export const startPattern = () => ({ kalimba: [0, -1, 2, -1, 4, -1, 2, -1], bell: [-1, -1, 4, -1, -1, -1, 3, -1], box: [0, -1, -1, -1, 2, -1, -1, -1], arp: [-1, 1, -1, 1, -1, 1, -1, 3] });
/** A pattern from storage, repaired: known tracks, eight steps each, degrees -1..4. */
export function cleanPattern(p) {
  const out = emptyPattern(); if (!p || typeof p !== 'object') return startPattern();
  for (const id of TRACK_IDS) { const row = p[id]; if (!Array.isArray(row)) continue; for (let i = 0; i < STEPS; i++) { const v = row[i]; out[id][i] = Number.isInteger(v) && v >= 0 && v < DEGREES ? v : -1; } }
  return out;
}
/** Which tracks you may use: yours always, a friend's once they have a heart. */
export const tracksOwned = (snap) => TRACKS.filter((x) => !x.who || heartsOf(((snap && snap.friends) || {})[x.who]) >= 1).map((x) => x.id);
/** Tapping a cell: empty -> degree 0 -> 1 -> ... -> 4 -> empty. Returns a new pattern. */
export function cycleCell(p, track, step) {
  const out = cleanPattern(p); if (!TRACK_IDS.includes(track) || step < 0 || step >= STEPS) return out;
  const v = out[track][step]; out[track][step] = v + 1 >= DEGREES ? -1 : v + 1; return out;
}
export const midiOf = (track, degree) => { const t = TRACKS.find((x) => x.id === track); return t ? t.base + SCALE[degree] : 60; };
/** The notes to play on a step: [{ track, inst, midi }] for the tracks you own. */
export function notesAt(p, owned, step) {
  const pat = cleanPattern(p), out = [];
  for (const t of TRACKS) { if (!owned.includes(t.id)) continue; const d = pat[t.id][((step % STEPS) + STEPS) % STEPS]; if (d >= 0) out.push({ track: t.id, inst: t.inst, midi: midiOf(t.id, d) }); }
  return out;
}
/** How many of your tracks have at least `min` notes: a full piece needs three. */
export const activeTracks = (p, owned, min = 2) => { const pat = cleanPattern(p); return TRACK_IDS.filter((id) => owned.includes(id) && pat[id].filter((v) => v >= 0).length >= min).length; };
export const NEED_FOR_CONCERT = 3, LOOPS_FOR_CONCERT = 2;
/** The clock: tick(dt) returns the steps that began (0..7, wrapping), and counts finished loops. Steps are eighth notes. */
export function createPlayer(bpm = 90) {
  const p = { bpm, t: 0, step: -1, loops: 0, playing: false };
  p.start = () => { p.t = 0; p.step = -1; p.loops = 0; p.playing = true; };
  p.stop = () => { p.playing = false; };
  p.tick = (dt) => {
    if (!p.playing) return []; const len = 60 / p.bpm / 2, out = []; p.t += Math.max(0, dt);
    while (p.t >= (p.step + 1) * len || p.step < 0) { p.step++; out.push(p.step % STEPS); if (p.step > 0 && p.step % STEPS === 0) p.loops++; if (out.length > 4) break; }
    return out;
  };
  return p;
}
