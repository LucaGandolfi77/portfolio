/* Shared geometry: used by the simulation, the renderer and the bots. */
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/** mulberry32 */
export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}
export function hashSeed(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/* A slit is a gentle arc: local axis u along it, d across it.
   {cx, cy, rot, half, bow} */
export const SLIT_N = 33;
export function slitY(s, u) { const k = u / s.half; return s.bow * (1 - k * k); }
export function slitToLocal(s, x, y) {
  const c = Math.cos(s.rot), n = Math.sin(s.rot), dx = x - s.cx, dy = y - s.cy;
  const u = dx * c + dy * n, v = -dx * n + dy * c;
  return { u, d: v - slitY(s, clamp(u, -s.half, s.half)) };
}
export function slitToField(s, u, d) {
  const c = Math.cos(s.rot), n = Math.sin(s.rot), v = d + slitY(s, clamp(u, -s.half, s.half));
  return { x: s.cx + u * c - v * n, y: s.cy + u * n + v * c };
}
const FALL = 0.62;
/** How far a point at signed distance d moves when the lips part by w each. */
export function slitPush(d, w) { return Math.sign(d || 1) * w * Math.exp(-Math.abs(d) / FALL); }
/** Half opening of the slit at u (0 when uncut). state: {depth[], open, stitches[], half, max} */
export function slitGape(s, u) {
  const k = u / s.half;
  if (Math.abs(k) >= 1) return 0;
  const f = (k * .5 + .5) * (SLIT_N - 1), i = Math.floor(f), t = f - i;
  const cut = clamp(lerp(s.depth[i], s.depth[Math.min(SLIT_N - 1, i + 1)], t));
  const prof = Math.pow(1 - k * k, .62);
  let w = (.022 * cut + s.open * s.max) * prof * smooth(cut * 1.35 - .2);
  for (const st of s.stitches) {
    const r = Math.abs(u - st.u) / (s.half * 2 / (s.need || 5));
    w *= 1 - st.pull * Math.exp(-r * r * 2.2) * .97;
  }
  return w;
}
