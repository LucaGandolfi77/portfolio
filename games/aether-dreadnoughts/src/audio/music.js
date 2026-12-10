/* Generative score: one scene per theater (key, mode, tempo, timbre, chord loop). `barNotes()` is a pure function of the scene, the
 * bar number and the combat intensity (0..1), so the music is deterministic and testable; audio.js turns the notes into sound.
 * Notes are { b: beat offset in the bar, m: MIDI note, d: beats, v: voice, g: gain }. */
export const SCENES = {
  sunset: { name: 'Golden Sunset', root: 50, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 60, beats: 4, lead: 'pluck', pad: 'warm', prog: [[0, 2, 4], [3, 5, 0], [5, 0, 2], [4, 6, 1]], density: 0.55, oct: 1 },
  thunderhead: { name: 'Thunderhead Gauntlet', root: 45, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 54, beats: 4, lead: 'pluck', pad: 'dark', prog: [[0, 2, 4], [0, 3, 5], [5, 0, 2], [4, 6, 1]], density: 0.35, oct: 0 },
  maelstrom: { name: 'Maelstrom of Gears', root: 48, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 84, beats: 6, lead: 'gear', pad: 'dark', prog: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], density: 0.85, oct: 1 },
  midnight: { name: 'Midnight Lantern', root: 53, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 48, beats: 4, lead: 'bell', pad: 'air', prog: [[0, 2, 4], [1, 3, 5], [4, 6, 1], [0, 2, 6]], density: 0.4, oct: 1 },
  bluewater: { name: 'Blue Water', root: 45, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 72, beats: 4, lead: 'pluck', pad: 'warm', prog: [[0, 2, 4], [3, 5, 0], [4, 6, 1], [0, 2, 5]], density: 0.5, oct: 1 },
  squall: { name: 'Iron Squall', root: 43, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 66, beats: 4, lead: 'pluck', pad: 'dark', prog: [[0, 2, 4], [0, 3, 5], [5, 0, 2], [3, 5, 0]], density: 0.45, oct: 0 },
  fogbank: { name: 'Channel Fog', root: 47, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 44, beats: 4, lead: 'bell', pad: 'air', prog: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], density: 0.28, oct: 1 },
  moonstrait: { name: 'Moonlit Strait', root: 51, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 52, beats: 4, lead: 'bell', pad: 'air', prog: [[0, 2, 4], [1, 3, 5], [3, 5, 0], [4, 6, 1]], density: 0.38, oct: 1 },
  ring: { name: 'Orbital Ring', root: 52, scale: [0, 2, 4, 5, 7, 9, 10], bpm: 56, beats: 4, lead: 'bell', pad: 'air', prog: [[0, 3, 4], [5, 1, 2], [3, 6, 0], [4, 0, 2]], density: 0.5, oct: 2 }
};

/* Small integer hash -> 0..1, so a bar always sounds the same. */
export function hash(a, b = 0, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
export function degree(sc, deg, oct = 0) { const n = sc.scale.length, o = Math.floor(deg / n); return sc.root + sc.scale[((deg % n) + n) % n] + 12 * (o + oct); }
export function secondsPerBeat(sc, intensity = 0) { return 60 / (sc.bpm * (1 + 0.12 * intensity)); }

export function barNotes(id, bar, intensity = 0) {
  const sc = SCENES[id] || SCENES.sunset;
  const chord = sc.prog[bar % sc.prog.length], out = [];
  const I = Math.max(0, Math.min(1, intensity));
  // pad: the chord held for the whole bar
  chord.forEach((d, i) => out.push({ b: 0, m: degree(sc, d, 0), d: sc.beats + 0.5, v: 'pad', g: 0.1 - i * 0.012 }));
  // bass on the root; walks on the fifth when the fight heats up
  out.push({ b: 0, m: degree(sc, chord[0], -1), d: 2, v: 'bass', g: 0.2 });
  if (I > 0.3) out.push({ b: sc.beats / 2, m: degree(sc, chord[2], -1), d: 1.6, v: 'bass', g: 0.16 });
  // lead: arpeggio over the chord and the scale; denser with intensity
  const slots = sc.beats * 2, dens = sc.density * (0.5 + 0.7 * I);
  for (let s = 0; s < slots; s++) {
    if (hash(bar, s, 1) > dens * (s % 2 ? 0.6 : 1)) continue;
    const pick = Math.floor(hash(bar, s, 2) * 5);
    const d = pick < 3 ? chord[pick] : chord[pick - 3] + 2;
    out.push({ b: s / 2, m: degree(sc, d, sc.oct), d: sc.lead === 'bell' ? 3 : 1.2, v: sc.lead, g: 0.07 + 0.05 * hash(bar, s, 3) });
  }
  // percussion appears with the fight
  if (I > 0.35) {
    for (let k = 0; k < sc.beats; k += sc.beats === 6 ? 3 : 2) out.push({ b: k, m: 36, d: 0.4, v: 'kick', g: 0.3 * (0.5 + 0.5 * I) });
    if (I > 0.65) for (let k = 1; k < sc.beats; k += 2) out.push({ b: k, m: 0, d: 0.2, v: 'tick', g: 0.12 });
  }
  return out;
}
