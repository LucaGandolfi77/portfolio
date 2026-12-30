/** Small maths and seeded chance shared by the simulation. Nothing here knows about drawing. */
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const wrap = (a) => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
export const hash = (text) => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export class Rng {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(a) { return a[Math.floor(this.next() * a.length)]; }
  chance(p) { return this.next() < p; }
  shuffle(a) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = this.int(0, i); [o[i], o[j]] = [o[j], o[i]]; } return o; }
}
const lat = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth value noise, 0..1 */
export function noise(x, y, s = 1) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); return lerp(lerp(lat(i, j, s), lat(i + 1, j, s), u), lerp(lat(i, j + 1, s), lat(i + 1, j + 1, s), u), v); }
export const fbm = (x, y, s = 1, n = 4) => { let a = .5, o = 0, t = 0; for (let i = 0; i < n; i++) { o += a * noise(x, y, s + i); t += a; a *= .5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; } return o / t; };
/** a path of points made smooth: positions by distance travelled */
export class Track {
  constructor(pts, step = 4) {
    this.p = []; const n = pts.length, at = (i) => pts[clamp(i, 0, n - 1)];
    for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(2, Math.ceil(hyp(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < m; k++) { const t = k / m, f = (q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); this.p.push([f(0), f(1)]); } }
    this.p.push([...at(n - 1)]); this.d = [0]; for (let i = 1; i < this.p.length; i++) this.d.push(this.d[i - 1] + hyp(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1])); this.len = this.d.at(-1);
  }
  at(s, out = {}) {
    s = clamp(s, 0, this.len); let a = 0, b = this.d.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.d[m] <= s) a = m; else b = m; }
    const t = (s - this.d[a]) / (this.d[b] - this.d[a] || 1), p = this.p[a], q = this.p[b]; out.x = lerp(p[0], q[0], t); out.z = lerp(p[1], q[1], t); const l = hyp(q[0] - p[0], q[1] - p[1]) || 1; out.dx = (q[0] - p[0]) / l; out.dz = (q[1] - p[1]) / l; return out;
  }
  near(x, z) { let m = 1e9, k = 0; for (let i = 0; i < this.p.length; i++) { const d = hyp(this.p[i][0] - x, this.p[i][1] - z); if (d < m) { m = d; k = i; } } return { d: m, s: this.d[k] }; }
}
