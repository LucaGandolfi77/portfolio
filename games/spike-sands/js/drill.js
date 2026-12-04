/* The dig drill (training): a coach on the other side sends ten balls, each a little harder; the player times the dig and
   the partner sets it. Pure: tosses come from a seeded generator so tests and replays are deterministic. */
import { POINTS, QUALITY } from './timing.js';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function createDrill({ seed = 1, balls = 10 } = {}) {
  return { rand: rng(seed), balls, i: 0, score: 0, streak: 0, best: 0, results: [] };
}
/** The next ball: where the coach hits it from, where it should come down on the home side and how high it flies. */
export function nextToss(d) {
  const r = d.rand, k = Math.min(1, d.i / Math.max(1, d.balls - 1));          // 0 → 1 across the drill: wider and faster
  d.i++;
  const from = [(r() - 0.5) * 2.4, 2.7 + r() * 0.3, -2.2 - r() * 0.8];
  const to = [(r() - 0.5) * (2.6 + 3.2 * k), 0.66, 3 + r() * (2.2 + 1.6 * k)];
  const apex = 4.4 - 1.4 * k + r() * 0.6;
  return { from, to, apex };
}
export function record(d, band) {
  const points = POINTS[band] ?? 0;
  d.score += points; d.streak = band === 'miss' ? 0 : d.streak + 1; d.best = Math.max(d.best, d.streak); d.results.push(band);
  return { points, streak: d.streak };
}
export const finished = (d) => d.results.length >= d.balls;
export function stars(d) { const max = d.balls * POINTS.perfect, s = d.score / max; return s >= 0.8 ? 3 : s >= 0.55 ? 2 : s >= 0.3 ? 1 : 0; }
/** Where a dig of a given band sends the ball: towards the setter's spot, spread by the band. */
export function digTarget(band, setter, rand) {
  const q = QUALITY[band], a = rand() * Math.PI * 2, s = q.spread * (0.4 + 0.6 * rand());
  return { to: [setter[0] + Math.cos(a) * s, 1.9, Math.max(0.6, setter[2] + Math.sin(a) * s)], apex: 4.6 * q.apex };
}
