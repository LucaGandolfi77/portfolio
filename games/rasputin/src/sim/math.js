export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
/** facing: 0 looks toward +z (the camera), as the models do */
export const face = (dx, dz) => Math.atan2(dx, dz);
export const turn = (a, b, max) => a + clamp(wrap(b - a), -max, max);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export class Rng {
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(l) { return l[this.int(l.length)]; }
}
/** is a round body of radius r at (x, z) touched by a tell? */
export function inside(t, x, z, r = 0) {
  const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
  if (t.shape === 'circle') return d < t.reach + r;
  if (t.shape === 'ring') return d > t.inner - r && d < t.reach + r;
  if (t.shape === 'cone') return d < t.reach + r && (d < 0.7 || Math.abs(wrap(face(dx, dz) - t.a)) < t.wide + r / Math.max(d, 0.5));
  if (t.shape === 'line') { const s = Math.sin(t.a), c = Math.cos(t.a), along = dx * s + dz * c, off = Math.abs(dx * c - dz * s); return along > -r && along < t.reach + r && off < t.wide + r; }
  return false;
}
