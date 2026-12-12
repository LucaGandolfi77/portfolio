/* The cosy radio: four little stations that are written as they play. Every note is on a pentatonic scale, so nothing can clash,
   and the same seed always plays the same evening. Pure: a station gives the next thing to play and how long to wait. The sound
   itself and the screen are radioui.js. */
export const STATIONS = [
  { id: 'rain', bpm: 58, root: 62, inst: 'bell', density: 0.34, span: 10, walk: 2, swing: 0, bass: null, rain: 0.55, purr: 0 },
  { id: 'box', bpm: 84, root: 60, inst: 'box', density: 0.8, span: 10, walk: 2, swing: 0, bass: null, rain: 0, purr: 0 },
  { id: 'cafe', bpm: 96, root: 57, inst: 'kalimba', density: 0.55, span: 10, walk: 3, swing: 0.28, bass: 4, rain: 0, purr: 0 },
  { id: 'purr', bpm: 56, root: 55, inst: 'box', density: 0.26, span: 5, walk: 1, swing: 0, bass: null, rain: 0, purr: 0.6 },
];
export const STATION_IDS = STATIONS.map((s) => s.id), SCALE = [0, 2, 4, 7, 9], TIMERS = [0, 15, 30];
export const stationOf = (id) => STATIONS.find((s) => s.id === id) || STATIONS[0];
/** The scale notes a station may use: `span` notes upward from its root. */
export const notesOf = (st) => Array.from({ length: st.span }, (_, i) => st.root + SCALE[i % 5] + 12 * Math.floor(i / 5));
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A running station: next() -> { wait (seconds until the next step), notes: [{ midi, inst }] }. */
export function createStation(id, seed = 1) {
  const st = stationOf(id), r = rng(seed), pool = notesOf(st), eighth = 60 / st.bpm / 2; let pos = Math.floor(pool.length / 2), step = 0;
  return {
    st,
    next() {
      const notes = [];
      if (r() < st.density) { pos = Math.max(0, Math.min(pool.length - 1, pos + Math.round((r() * 2 - 1) * st.walk))); notes.push({ midi: pool[pos], inst: st.inst }); }
      if (st.bass && step % st.bass === 0) notes.push({ midi: st.root - 12, inst: 'arp' });
      const wait = eighth * (step % 2 ? 1 - st.swing * 0.5 : 1 + st.swing * 0.5); step++;
      return { wait, notes };
    },
  };
}
export const cleanRadio = (r) => ({ station: STATION_IDS.includes(r && r.station) ? r.station : 'rain', timer: TIMERS.includes(r && r.timer) ? r.timer : 0 });
