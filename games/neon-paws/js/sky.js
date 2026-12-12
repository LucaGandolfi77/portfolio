/* The rooftop telescope: connect the dots of old constellations, in order, and hear a little scale climb as you go.
   Pure: the shapes, the sky behind them, and the tap rule. The screen is skyui.js. Field size is W x H (like the little games). */
import { rng } from './minigames.js';
export const W = 640, H = 400;
const P = (pts) => pts.map(([x, y]) => [Math.round(x * W), Math.round(y * H)]);
const seq = (n, close = false) => Array.from({ length: n - 1 }, (_, i) => [i, i + 1]).concat(close ? [[n - 1, 0]] : []);
/** `stars` in field pixels; they are tapped in index order; `edges` are the lines drawn when it is complete. Each has a myth (strings: sky.<id>.name / .myth). */
export const CONSTELLATIONS = {
  bastet: { stars: P([[.34, .46], [.36, .22], [.46, .34], [.54, .34], [.64, .22], [.66, .46], [.60, .68], [.50, .74], [.40, .68]]), edges: seq(9, true) },
  callisto: { stars: P([[.16, .58], [.28, .52], [.40, .55], [.52, .62], [.54, .44], [.70, .40], [.72, .60]]), edges: [...seq(7), [6, 3]] },
  lyra: { stars: P([[.50, .18], [.44, .42], [.58, .44], [.60, .72], [.46, .70]]), edges: [...seq(5), [4, 1]] },
  cygnus: { stars: P([[.50, .14], [.50, .42], [.50, .78], [.26, .36], [.74, .36]]), edges: [[0, 1], [1, 2], [3, 1], [1, 4]] },
  thread: { stars: P([[.50, .50], [.58, .50], [.60, .36], [.46, .38], [.40, .52], [.52, .64], [.70, .56]]), edges: seq(7) },
  argo: { stars: P([[.18, .56], [.30, .72], [.70, .72], [.82, .56], [.50, .56], [.50, .20], [.66, .38]]), edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 4]] },
};
export const SKY_IDS = Object.keys(CONSTELLATIONS);
/** A seeded sky behind the shape: little stars that keep clear of the target stars. */
export function backdrop(id, n = 80) {
  const r = rng(SKY_IDS.indexOf(id) + 17), C = (CONSTELLATIONS[id] || CONSTELLATIONS.bastet).stars, out = [];
  for (let k = 0; k < n * 4 && out.length < n; k++) { const x = 8 + r() * (W - 16), y = 8 + r() * (H - 16); if (C.some(([a, b]) => Math.hypot(a - x, b - y) < 34)) continue; out.push({ x, y, r: 0.8 + r() * 1.5, tw: r() * 6.28 }); }
  return out;
}
export const createSky = (id) => ({ id: CONSTELLATIONS[id] ? id : 'bastet', next: 0, tapped: [], misses: 0, done: false });
/** One tap. 'hit' (the next star), 'done' (that was the last one), 'miss', or 'ignored' (already complete). */
export function tapSky(s, x, y, radius = 30) {
  if (s.done) return 'ignored';
  const [sx, sy] = CONSTELLATIONS[s.id].stars[s.next];
  if (Math.hypot(sx - x, sy - y) > radius) { s.misses++; return 'miss'; }
  s.tapped.push(s.next); s.next++;
  if (s.next >= CONSTELLATIONS[s.id].stars.length) { s.done = true; return 'done'; }
  return 'hit';
}
/** The lines to draw right now: only those between stars already tapped (all of them once complete). */
export const visibleEdges = (s) => (s.done ? CONSTELLATIONS[s.id].edges : CONSTELLATIONS[s.id].edges.filter(([a, b]) => s.tapped.includes(a) && s.tapped.includes(b) && Math.abs(a - b) === 1));
export const cleanFound = (list) => [...new Set(Array.isArray(list) ? list : [])].filter((id) => SKY_IDS.includes(id));
