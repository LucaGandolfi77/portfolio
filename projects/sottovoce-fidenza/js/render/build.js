/** Mesh building blocks. Pure arrays: runs in a worker and in Node. */
import { WALL } from '../data/layers.js';
export const rng = (s) => { s = (s * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Growing vertex buffers: position, normal, uv, colour + shade, layer + seed + glow. */
export class Buf {
  constructor(n = 4096) { this.n = 0; this.i = 0; this.pos = new Float32Array(n * 3); this.nor = new Int8Array(n * 4); this.uv = new Float32Array(n * 2); this.col = new Uint8Array(n * 4); this.dat = new Uint8Array(n * 4); this.idx = new Uint32Array(n * 2); }
  #grow() { const g = (a, k = 2) => { const b = new a.constructor(a.length * k); b.set(a); return b; }; this.pos = g(this.pos); this.nor = g(this.nor); this.uv = g(this.uv); this.col = g(this.col); this.dat = g(this.dat); }
  v(x, y, z, nx, ny, nz, u, w, c, ao, layer, seed = 0, glow = 0) {
    const k = this.n++; if (k * 3 + 3 > this.pos.length) this.#grow();
    this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z; this.nor[k * 4] = nx * 127; this.nor[k * 4 + 1] = ny * 127; this.nor[k * 4 + 2] = nz * 127; this.uv[k * 2] = u; this.uv[k * 2 + 1] = w;
    this.col[k * 4] = c[0]; this.col[k * 4 + 1] = c[1]; this.col[k * 4 + 2] = c[2]; this.col[k * 4 + 3] = ao * 255; this.dat[k * 4] = layer; this.dat[k * 4 + 1] = seed; this.dat[k * 4 + 2] = glow; return k;
  }
  t(a, b, c) { if (this.i + 3 > this.idx.length) { const q = new Uint32Array(this.idx.length * 2); q.set(this.idx); this.idx = q; } this.idx[this.i++] = a; this.idx[this.i++] = b; this.idx[this.i++] = c; }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
  /** Makes every triangle face the way its normals point, then trims the buffers. */
  done() {
    const n = this.n, P = this.pos, N = this.nor, I = this.idx;
    for (let i = 0; i < this.i; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], X = P[c] - P[a], Y = P[c + 1] - P[a + 1], Z = P[c + 2] - P[a + 2], k = I[i] * 4; if ((y * Z - z * Y) * N[k] + (z * X - x * Z) * N[k + 1] + (x * Y - y * X) * N[k + 2] < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
    const o = { pos: this.pos.slice(0, n * 3), nor: this.nor.slice(0, n * 4), uv: this.uv.slice(0, n * 2), col: this.col.slice(0, n * 4), dat: this.dat.slice(0, n * 4), idx: n < 65536 ? new Uint16Array(this.idx.subarray(0, this.i)) : this.idx.slice(0, this.i) };
    return o;
  }
}
/** A vertical plane to draw on: s runs along the wall (left to right seen from outside), y up, d outwards. */
export class Face {
  constructor(b, ax, az, bx, bz) { this.b = b; const L = Math.hypot(bx - ax, bz - az); this.L = L; this.ux = (bx - ax) / L; this.uz = (bz - az) / L; this.nx = this.uz; this.nz = -this.ux; this.ax = ax; this.az = az; this.seed = 0; this.off = 0; }
  p(s, d) { return [this.ax + this.ux * s + this.nx * d, this.az + this.uz * s + this.nz * d]; }
  /** Rectangle facing out. sh: [bottom, top] shade. fit: stretch the texture once over it. */
  rect(s0, s1, y0, y1, d, c, layer, { sh = [1, 1], fit = false, glow = 0, seed = this.seed, rot = false } = {}) {
    if (s1 - s0 < 0.004 || y1 - y0 < 0.004) return; const b = this.b, m = layer.m, [x0, z0] = this.p(s0, d), [x1, z1] = this.p(s1, d);
    let u0 = (s0 + this.off) / m, u1 = (s1 + this.off) / m, v0 = y0 / m, v1 = y1 / m; if (fit) { u0 = 0; u1 = 1; v0 = 0; v1 = 1; }
    const i = b.n; b.v(x0, y0, z0, this.nx, 0, this.nz, rot ? v0 : u0, rot ? u0 : v0, c, sh[0], layer.i, seed, glow); b.v(x1, y0, z1, this.nx, 0, this.nz, rot ? v0 : u1, rot ? u1 : v0, c, sh[0], layer.i, seed, glow);
    b.v(x1, y1, z1, this.nx, 0, this.nz, rot ? v1 : u1, rot ? u1 : v1, c, sh[1], layer.i, seed, glow); b.v(x0, y1, z0, this.nx, 0, this.nz, rot ? v1 : u0, rot ? u0 : v1, c, sh[1], layer.i, seed, glow); b.q(i, i + 1, i + 2, i + 3);
  }
  /** Free quad on the wall plane from four [s, y] corners, counter-clockwise from outside. */
  poly(pts, d, c, layer, sh = 1) { const b = this.b, i = b.n, m = layer.m; for (const [s, y] of pts) { const [x, z] = this.p(s, d); b.v(x, y, z, this.nx, 0, this.nz, (s + this.off) / m, y / m, c, sh, layer.i, this.seed); } for (let k = 1; k + 1 < pts.length; k++) b.t(i, i + k, i + k + 1); }
  /** Side of something sticking out or cut in: at s, from depth d0 to d1, facing +s (dir 1) or -s. */
  side(s, y0, y1, d0, d1, dir, c, layer, sh = 1) {
    const b = this.b, [x0, z0] = this.p(s, d0), [x1, z1] = this.p(s, d1), nx = this.ux * dir, nz = this.uz * dir, i = b.n, m = layer.m, a = dir > 0;
    b.v(x0, y0, z0, nx, 0, nz, d0 / m, y0 / m, c, sh, layer.i, this.seed); b.v(x1, y0, z1, nx, 0, nz, d1 / m, y0 / m, c, sh, layer.i, this.seed); b.v(x1, y1, z1, nx, 0, nz, d1 / m, y1 / m, c, sh, layer.i, this.seed); b.v(x0, y1, z0, nx, 0, nz, d0 / m, y1 / m, c, sh, layer.i, this.seed);
    if ((d1 > d0) === a) b.q(i, i + 3, i + 2, i + 1); else b.q(i, i + 1, i + 2, i + 3);
  }
  /** Horizontal shelf between depths, facing up (1) or down (-1). */
  shelf(s0, s1, y, d0, d1, dir, c, layer, sh = 1, sh1 = sh) {
    const b = this.b, m = layer.m, i = b.n, P = [[s0, d0, sh], [s1, d0, sh], [s1, d1, sh1], [s0, d1, sh1]]; for (const [s, d, a] of P) { const [x, z] = this.p(s, d); b.v(x, y, z, 0, dir, 0, s / m, d / m, c, a, layer.i, this.seed); }
    if ((d1 > d0) === (dir > 0)) b.q(i, i + 1, i + 2, i + 3); else b.q(i, i + 3, i + 2, i + 1);
  }
  /** Box standing out of the wall by d0..d1, without its hidden back. */
  box(s0, s1, y0, y1, d0, d1, c, layer, o = {}) { this.rect(s0, s1, y0, y1, d1, c, layer, o); this.side(s0, y0, y1, d0, d1, -1, c, layer, 0.9); this.side(s1, y0, y1, d0, d1, 1, c, layer, 0.9); this.shelf(s0, s1, y1, d0, d1, 1, c, layer); if (y0 > 0.05) this.shelf(s0, s1, y0, d0, d1, -1, c, layer, 0.55); }
}
/** Ear clipping for simple polygons given as [x, z, x, z…]. Returns index triples. */
export function triangulate(p) {
  const n = p.length / 2, idx = [...Array(n).keys()], out = []; let a = 0; for (let i = 0, j = n - 1; i < n; j = i++) a += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; if (a < 0) idx.reverse();
  const X = (i) => p[i * 2], Z = (i) => p[i * 2 + 1], cr = (a, b, c) => (X(b) - X(a)) * (Z(c) - Z(a)) - (Z(b) - Z(a)) * (X(c) - X(a)); let guard = n * n + 9;
  while (idx.length > 3 && guard-- > 0) {
    let cut = false; for (let k = 0; k < idx.length; k++) {
      const A = idx[(k + idx.length - 1) % idx.length], B = idx[k], C = idx[(k + 1) % idx.length], c = cr(A, B, C); if (c <= 1e-7) { if (Math.abs(c) <= 1e-7) { idx.splice(k, 1); cut = true; break; } continue; }
      let ok = true; for (const q of idx) if (q !== A && q !== B && q !== C && cr(A, B, q) >= -1e-9 && cr(B, C, q) >= -1e-9 && cr(C, A, q) >= -1e-9) { ok = false; break; }
      if (ok) { out.push(A, B, C); idx.splice(k, 1); cut = true; break; }
    } if (!cut) break;
  }
  if (idx.length === 3) out.push(...idx); else if (idx.length > 3) for (let k = 1; k + 1 < idx.length; k++) out.push(idx[0], idx[k], idx[k + 1]); return out;
}
/** Keeps the part of polygon p where a·x + b·z + c >= 0. */
export function clip(p, a, b, c) { const o = [], n = p.length; for (let i = 0; i < n; i += 2) { const x = p[i], z = p[i + 1], X = p[(i + 2) % n], Z = p[(i + 3) % n], d = a * x + b * z + c, D = a * X + b * Z + c; if (d >= 0) o.push(x, z); if ((d > 0 && D < 0) || (d < 0 && D > 0)) { const t = d / (d - D); o.push(x + (X - x) * t, z + (Z - z) * t); } } return o; }
export { WALL };
