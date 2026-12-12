/* The generative lullaby: a tiny, deterministic composer. barEvents(mood, bar) returns the notes of one bar (4 beats) as plain data;
   js/sound.js plays them with soft synthesised instruments. Every mood has a key, a gentle chord loop and a pentatonic melody that
   leans on the chord tones, so whatever the random walk picks always sounds sweet. Pure: unit-tested, no audio here. */
export const rng = (seed) => { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS = { maj: [0, 4, 7], maj7: [0, 4, 7, 11], min: [0, 3, 7], min7: [0, 3, 7, 10], sus: [0, 5, 7, 10], add9: [0, 4, 7, 14] };
const MAJ = [0, 2, 4, 7, 9], MIN = [0, 3, 5, 7, 10];
export const MOODS = {
  rooftop: { root: 60, scale: MAJ, bpm: 66, prog: [[0, 'maj7'], [9, 'min7'], [5, 'maj7'], [7, 'sus']], lead: 'box', density: 0.5, arp: 0, bass: true, swing: 0, perc: false, pad: 0.8 },
  alley: { root: 65, scale: MAJ, bpm: 58, prog: [[0, 'maj7'], [9, 'min7'], [5, 'maj7'], [7, 'sus']], lead: 'bell', density: 0.38, arp: 1, bass: true, swing: 0, perc: false, pad: 1 },
  market: { root: 67, scale: MAJ, bpm: 96, prog: [[0, 'maj'], [9, 'min'], [5, 'add9'], [7, 'maj']], lead: 'kalimba', density: 0.72, arp: 0, bass: true, swing: 0.14, perc: true, pad: 0.45 },
  undercroft: { root: 62, scale: MIN, bpm: 52, prog: [[0, 'min7'], [8, 'maj7'], [5, 'min7'], [7, 'sus']], lead: 'bell', density: 0.3, arp: 2, bass: true, swing: 0, perc: false, pad: 1 },
  tower: { root: 57, scale: MAJ, bpm: 72, prog: [[0, 'maj'], [10, 'maj'], [5, 'maj7'], [7, 'sus']], lead: 'box', density: 0.5, arp: 3, bass: true, swing: 0, perc: false, pad: 0.9 },
  garden: { root: 64, scale: MAJ, bpm: 60, prog: [[0, 'maj7'], [9, 'min7'], [2, 'min7'], [7, 'sus']], lead: 'box', density: 0.5, arp: 1, bass: true, swing: 0, perc: false, pad: 1 },
  cafe: { root: 58, scale: MAJ, bpm: 76, prog: [[0, 'maj7'], [2, 'min7'], [7, 'sus'], [0, 'add9']], lead: 'kalimba', density: 0.45, arp: 0, bass: true, swing: 0.2, perc: false, pad: 0.9 },
  bakery: { root: 60, scale: MAJ, bpm: 84, prog: [[0, 'maj'], [5, 'add9'], [7, 'maj'], [9, 'min7']], lead: 'kalimba', density: 0.5, arp: 0, bass: true, swing: 0.15, perc: false, pad: 0.8 },
  library: { root: 57, scale: MAJ, bpm: 62, prog: [[0, 'maj7'], [9, 'min7'], [5, 'maj7'], [7, 'sus']], lead: 'bell', density: 0.35, arp: 1, bass: true, swing: 0, perc: false, pad: 1 },
  canal: { root: 62, scale: MAJ, bpm: 70, prog: [[0, 'add9'], [7, 'maj'], [9, 'min7'], [5, 'maj7']], lead: 'box', density: 0.45, arp: 1, bass: true, swing: 0.1, perc: false, pad: 0.9 },
  sky: { root: 60, scale: MAJ, bpm: 60, prog: [[0, 'maj7'], [7, 'maj'], [9, 'min7'], [5, 'maj7']], lead: 'bell', density: 0.6, arp: 1, bass: true, swing: 0, perc: false, pad: 1 },
};
export const beatSeconds = (mood) => 60 / (MOODS[mood]?.bpm || 60);

/** The scale tones (midi) between lo and hi for a mood. */
export function scaleTones(M, lo, hi) {
  const out = []; for (let m = lo; m <= hi; m++) if (M.scale.includes((((m - M.root) % 12) + 12) % 12)) out.push(m); return out;
}
const fit = (m, lo, hi) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
/** The chord of a bar: its root offset, quality and the midi notes (voiced between G3 and A4 for pads, an octave down for the bass). */
export function chordOf(mood, bar) {
  const M = MOODS[mood], [off, q] = M.prog[((bar % M.prog.length) + M.prog.length) % M.prog.length];
  const tones = CHORDS[q].map((i) => fit(M.root + off + i, 55, 74)).sort((a, b) => a - b);
  return { off, q, tones, bass: fit(M.root + off, 36, 47) };
}

/** Events of one bar: {t (beats from the bar start), dur (beats), midi, vel 0..1, kind: pad|bass|lead|arp|shake|tick}. Same input, same output. */
export function barEvents(mood, bar) {
  const M = MOODS[mood]; if (!M) return [];
  const ev = [], ch = chordOf(mood, bar), phrase = Math.floor(bar / 2), loop = Math.floor(bar / 8);
  const r = rng(mood.length * 7919 + (phrase % 4) * 104729 + (loop % 2) * 31337 + (bar % 2) * 577);
  const sw = (b) => (Math.abs(b % 1 - 0.5) < 1e-6 ? b + M.swing : b);
  if (M.pad) for (const m of ch.tones.slice(0, 3)) ev.push({ t: 0, dur: 4, midi: m, vel: 0.5 * M.pad, kind: 'pad' });
  if (M.bass) { ev.push({ t: 0, dur: 1.5, midi: ch.bass, vel: 0.7, kind: 'bass' }); if (M.perc || r() < 0.4) ev.push({ t: 2.5, dur: 1, midi: ch.bass + (ch.q.startsWith('min') ? 7 : 7), vel: 0.45, kind: 'bass' }); }
  // a soft arpeggio under the melody
  if (M.arp) {
    const pat = [[0, 1, 2, 1, 0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2], [0, 1, 2, 3, 2, 1, 0, 1], [0, 1, 2, 3, 4, 3, 2, 1]][M.arp], arpTones = [...ch.tones, ...ch.tones.map((m) => m + 12)];
    pat.forEach((k, i) => ev.push({ t: i * 0.5, dur: 0.5, midi: fit(arpTones[k % arpTones.length] + 12, 64, 86), vel: 0.22 + (i % 2 ? 0 : 0.08), kind: 'arp' }));
  }
  // the melody: a pentatonic random walk that favours chord tones on the strong beats, rests often, and repeats every other bar
  const pool = scaleTones(M, 67, 88), strong = new Set(ch.tones.map((m) => ((m % 12) + 12) % 12));
  let idx = Math.floor(pool.length * 0.4 + r() * 3);
  const grid = M.perc ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 1, 1.5, 2, 3, 3.5], held = new Set();
  for (const b of grid) {
    if (r() > M.density + (b === 0 ? 0.25 : 0)) continue;
    idx = Math.max(0, Math.min(pool.length - 1, idx + Math.round((r() - 0.5) * 4)));
    if (b % 1 === 0) { for (let k = 0; k < 3; k++) { const j = idx + (k % 2 ? k : -k); if (pool[j] !== undefined && strong.has(pool[j] % 12)) { idx = j; break; } } }
    const next = grid.find((x) => x > b);
    ev.push({ t: sw(b), dur: Math.min(2, (next ?? 4) - b + (r() < 0.3 ? 0.5 : 0)), midi: pool[idx], vel: 0.5 + r() * 0.3, kind: 'lead' });
  }
  if (M.perc) { for (let i = 0; i < 4; i++) ev.push({ t: sw(i + 0.5), dur: 0.1, midi: 0, vel: 0.5, kind: 'shake' }); ev.push({ t: 2, dur: 0.1, midi: 0, vel: 0.5, kind: 'tick' }); }
  return ev.sort((a, b) => a.t - b.t);
}
