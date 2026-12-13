/* Rhythm game rules (pure): songs, chart generation, hit judging and grading. The screen is in rhythm.js. Times are seconds from step 0. */
import { makeRng } from './rng.js';

/** bars: length of the chart after one empty count-in bar; density 0..1: share of eighth-note slots that carry a note; chords: two-lane hits. */
export const SONGS = {
  warmup: { bpm: 100, track: 'band_warmup', bars: 8,  density: 0.45, sixteenths: 0,    chords: 0 },
  street: { bpm: 116, track: 'band_street', bars: 12, density: 0.6,  sixteenths: 0.1,  chords: 0.05 },
  battle: { bpm: 132, track: 'band_battle', bars: 16, density: 0.75, sixteenths: 0.22, chords: 0.14 },
};
export const WINDOWS = { perfect: 0.05, good: 0.095, ok: 0.14 };      // seconds either side of the note
export const POINTS = { perfect: 1, good: 0.7, ok: 0.4 };
export const LANES = 4;

/** A deterministic chart for (song, seed): notes sorted by time, one empty count-in bar first. */
export function makeChart(songId, seed = 1) {
  const S = SONGS[songId], rng = makeRng(seed * 977 + S.bpm), sp = 60 / S.bpm / 4, notes = []; let lane = rng.int(0, 3), prev = -9;
  for (let bar = 1; bar <= S.bars; bar++) {
    const steps = []; for (let q = 0; q < 16; q += 2) { if (q % 4 === 0 ? rng.chance(Math.min(1, 0.55 + S.density * 0.5)) : rng.chance(S.density * 0.8)) steps.push(q); }
    if (S.sixteenths) for (const q of [1, 5, 9, 13]) if (rng.chance(S.sixteenths)) steps.push(q);
    if (bar === S.bars + 1) steps.length = 0;
    steps.sort((a, b) => a - b);
    for (const q of steps) {
      const step = bar * 16 + q;
      if (step - prev < 1) continue;
      let nl = rng.chance(0.3) ? lane : rng.int(0, 3); if (nl === lane && rng.chance(0.5)) nl = (nl + rng.int(1, 3)) % 4;
      lane = nl; prev = step; notes.push({ t: step * sp, step, lane, hit: null });
      if (S.chords && q % 4 === 0 && rng.chance(S.chords)) notes.push({ t: step * sp, step, lane: (lane + 2) % 4, hit: null });
    }
  }
  return { song: songId, sp, notes, end: (S.bars + 1) * 16 * sp + 1.2 };
}

/** Judge a key press on `lane` at song time `t`: the nearest unhit note in the lane within the widest window. */
export function press(chart, lane, t) {
  let best = null, bd = Infinity;
  for (const n of chart.notes) { if (n.lane !== lane || n.hit) continue; const d = Math.abs(n.t - t); if (d < bd && d <= WINDOWS.ok) { best = n; bd = d; } if (n.t - t > WINDOWS.ok) break; }
  if (!best) return null;
  best.hit = bd <= WINDOWS.perfect ? 'perfect' : bd <= WINDOWS.good ? 'good' : 'ok'; best.err = best.t - t;
  return best;
}
/** Notes that scrolled past the hit window unplayed become misses. Returns how many were just missed. */
export function sweep(chart, t) { let n = 0; for (const x of chart.notes) { if (x.hit) continue; if (t - x.t > WINDOWS.ok) { x.hit = 'miss'; n++; } else if (x.t > t) break; } return n; }

export function tally(chart) {
  const c = { perfect: 0, good: 0, ok: 0, miss: 0, left: 0 }; let combo = 0, best = 0;
  for (const n of chart.notes) { if (!n.hit) { c.left++; continue; } c[n.hit]++; if (n.hit === 'miss') combo = 0; else { combo++; best = Math.max(best, combo); } }
  const total = chart.notes.length, acc = total ? (c.perfect * POINTS.perfect + c.good * POINTS.good + c.ok * POINTS.ok) / total : 0;
  return { ...c, total, acc, combo: best, grade: gradeOf(acc, c.miss + c.left, total) };
}
export const gradeOf = (acc, misses, total) => (acc >= 0.95 && misses <= total * 0.02 ? 'S' : acc >= 0.85 ? 'A' : acc >= 0.7 ? 'B' : acc >= 0.5 ? 'C' : 'D');
export const GRADE_MULT = { S: 3, A: 2, B: 1.5, C: 1, D: 0.5 };
