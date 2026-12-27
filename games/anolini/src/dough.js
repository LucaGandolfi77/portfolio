/* The two soft bodies of the game: a heap of flour that a finger ploughs, and one piece of dough
   that is kneaded, rolled, folded and cut without ever changing object. */
import { grid } from './engine.js';
const { sin, cos, PI, exp, sqrt, min, max, abs, hypot, atan2 } = Math;
const clamp = (x, a, b) => max(a, min(b, x));

/* ------------------------------------------------------------------ flour */
export class Flour {
  constructor(n = 76, size = 3.7) {
    this.n = n; this.size = size; this.d = size / (n - 1);
    const ix = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    this.m = grid(n, n, ix); this.h = new Float32Array(n * n); this.e = new Float32Array(n * n); this.w = new Float32Array(n * n); this.t = new Float32Array(n * n * 3); this.gather = 0;
    this.reset();
  }
  /* a crater of flour with the eggs in the middle */
  reset() {
    const { n, size } = this; this.gather = 0; this.dirty = true;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * size, z = (j / (n - 1) - 0.5) * size, r = hypot(x, z), a = atan2(z, x), k = j * n + i;
      const out = 1.36 + 0.06 * sin(3 * a + 1) + 0.035 * sin(7 * a + 2) + 0.02 * sin(13 * a), crest = 0.82 + 0.03 * sin(5 * a);
      const s = min(1, r > crest ? (r - crest) / (out - crest) : (crest - r) / 0.46);
      this.h[k] = 0.5 * max(0, 1 - s * s * (1.5 - 0.5 * s)) * (1 + 0.05 * sin(x * 9 + z * 4) * cos(z * 8)) + (r < crest ? 0.06 : 0);
      this.e[k] = 0; this.w[k] = clamp((0.62 + 0.03 * sin(4 * a) - r) / 0.1, 0, 1);
    }
    this.volume = this.h.reduce((s, v) => s + v, 0); this.write();
  }
  at(x, z) { const { n, size } = this, i = clamp(Math.round((x / size + 0.5) * (n - 1)), 0, n - 1), j = clamp(Math.round((z / size + 0.5) * (n - 1)), 0, n - 1); return j * n + i; }
  /* the finger drags what is under it along its own movement */
  stir(x, z, vx, vz, r = 0.42) {
    const { n, size, h, e, w, t, d } = this, len = hypot(vx, vz); if (len < 1e-4) return;
    const c = min(1, 0.3 / len); vx *= c; vz *= c;
    const i0 = max(1, Math.floor(((x - r) / size + 0.5) * (n - 1))), i1 = min(n - 2, Math.ceil(((x + r) / size + 0.5) * (n - 1)));
    const j0 = max(1, Math.floor(((z - r) / size + 0.5) * (n - 1))), j1 = min(n - 2, Math.ceil(((z + r) / size + 0.5) * (n - 1)));
    const get = (f, gx, gz) => { gx = clamp(gx, 0, n - 1.001); gz = clamp(gz, 0, n - 1.001); const a = gx | 0, b = gz | 0, u = gx - a, v = gz - b, k = b * n + a; return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + n] * (1 - u) + f[k + n + 1] * u) * v; };
    let sum = 0, cnt = 0, wet = 0, egg = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i / (n - 1) - 0.5) * size - x, pz = (j / (n - 1) - 0.5) * size - z, q = 1 - (px * px + pz * pz) / (r * r), k = j * n + i; t[k * 3] = -1;
      if (q <= 0) continue;
      const f = q * (2 - q) * 0.92, bx = i - vx * f / d, bz = j - vz * f / d;
      t[k * 3] = get(h, bx, bz) - 0.018 * q * q * min(1, len * 14); t[k * 3 + 1] = get(e, bx, bz); t[k * 3 + 2] = get(w, bx, bz); sum += t[k * 3]; wet += t[k * 3 + 2]; egg += t[k * 3 + 1]; cnt++;
    }
    if (!cnt) return; egg /= cnt; wet /= cnt;
    const mix = min(0.5, len * 0.9);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * n + i; if (t[k * 3] === -1) continue;
      h[k] = max(0.02, t[k * 3]); const e1 = t[k * 3 + 1], w1 = t[k * 3 + 2];
      w[k] = max(0, w1 + (wet - w1) * mix * 0.35 - mix * 0.12 * w1); e[k] = min(1, e1 + (max(egg, 0) - e1) * mix * 0.3 + mix * 0.42 * w1 + mix * 0.05 * wet);
    }
    this.dirty = true; this.hot = 1;
  }
  /* sand settles, and the total amount never changes */
  settle(dt) {
    if (!(this.hot > 0) && !this.dirty) return false;
    const { n, h } = this, lim = this.d * 1.15;
    if (this.hot > 0) {
      for (let it = 0; it < 2; it++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
        const k = j * n + i;
        for (const o of [1, n]) { const s = h[k] - h[k + o]; if (abs(s) > lim) { const q = (s - Math.sign(s) * lim) * 0.24; h[k] -= q; h[k + o] += q; } }
      }
      const v = h.reduce((s, x) => s + x, 0), c = 1 + (this.volume / v - 1) * 0.3; if (abs(c - 1) > 1e-5) for (let k = 0; k < h.length; k++) if (h[k] > 0.03) h[k] *= c;
      this.hot -= dt * 1.5;
    }
    this.write(); this.dirty = false; return true;
  }
  write() {
    const { n, size, h, e, w } = this, { pos, nor, uv, ao } = this.m, g = this.gather, s = 1 - 0.62 * g, up = 1 + 0.6 * g;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, a = i ? k - 1 : k, b = i < n - 1 ? k + 1 : k, c = j ? k - n : k, d = j < n - 1 ? k + n : k, H = h[k] + w[k] * 0.12;
      pos[k * 3] = (i / (n - 1) - 0.5) * size * s; pos[k * 3 + 1] = H * up; pos[k * 3 + 2] = (j / (n - 1) - 0.5) * size * s;
      const nx = -(h[b] + w[b] * 0.12 - h[a] - w[a] * 0.12) * up / (2 * this.d * s), nz = -(h[d] + w[d] * 0.12 - h[c] - w[c] * 0.12) * up / (2 * this.d * s), l = 1 / sqrt(nx * nx + nz * nz + 1);
      nor[k * 3] = nx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = nz * l; uv[k * 2] = e[k]; uv[k * 2 + 1] = w[k]; ao[k] = (H - 0.02) / 2;
    }
    this.m.touch();
  }
}

/* ------------------------------------------------------------------ dough */
const RINGS = 40, SEC = 112, SKIRT = 4;
export class Dough {
  constructor() {
    const N = RINGS + SKIRT, ix = [];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < SEC; j++) { const a = i * (SEC + 1) + j, b = a + SEC + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    this.N = N; this.m = grid(N, SEC + 1, ix); const n = N * SEC;
    this.R = new Float32Array(SEC); this.dent = new Float32Array(n); this.dv = new Float32Array(n); this.sx = new Float32Array(n); this.sz = new Float32Array(n); this.th = new Float32Array(n).fill(1);
    this.lumps = []; this.fold = 0; this.reset();
  }
  reset() {
    this.vol = 1.12; this.flat = 0; this.rough = 1; this.spin = 0; this.x = this.z = 0; this.fold = 0; this.foldAt = null; this.lumps = []; this.wob = 0; this.wobv = 0;
    this.cutSquare = false; this.R.fill(0.80); this.dent.fill(0); this.dv.fill(0); this.sx.fill(0); this.sz.fill(0); this.th.fill(1); this.awake = 1; this.solve();
  }
  solve() { let a = 0; for (const r of this.R) a += r * r; a = a / SEC * PI; this.area = a; const shape = 0.70 + 0.28 * this.flat; this.H = this.vol / (a * shape); }
  radius(a) { const f = ((a / (2 * PI)) % 1 + 1) % 1 * SEC, i = f | 0; return this.R[i % SEC] * (1 - f + i) + this.R[(i + 1) % SEC] * (f - i); }
  inside(x, z, pad = 0) { x -= this.x; z -= this.z; return hypot(x, z) < this.radius(atan2(z, x) - this.spin) + pad; }
  /* rest position of a vertex, before dents */
  local(i, j, out) {
    const R = this.R[j % SEC], H = this.H, a = j / SEC * 2 * PI + this.spin, w = min(R, R + (min(R, H * 0.62) - R) * this.flat); let r, y;
    if (i < RINGS) { const u = 1 - (1 - i / (RINGS - 1)) ** (1 + 0.55 * this.flat), l = (R - w + w * PI / 2) * u; if (l < R - w) { r = l; y = 1; } else { const f = (l - R + w) / w; r = R - w + w * sin(f); y = 0.40 + 0.60 * cos(f); } }
    else { const f = (i - RINGS + 1) / SKIRT; r = R - w * 0.34 * f * f * (1 - 0.6 * this.flat); y = 0.40 * (1 - f); }
    out.r = r; out.x = r * cos(a); out.z = r * sin(a); out.y = y * H; return out;
  }
  /* a push of the hand: a dent that comes back and a pull along the movement */
  push(px, pz, vx, vz, depth = 1) {
    px -= this.x; pz -= this.z; const q = { x: 0, y: 0, z: 0 }, len = hypot(vx, vz), s = 0.40, k = min(1, len * 3.2);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEC; j++) {
      this.local(i, j, q); const n = i * SEC + j, d2 = ((q.x + this.sx[n] - px) ** 2 + (q.z + this.sz[n] - pz) ** 2) / (s * s); if (d2 > 7) continue; const g = exp(-d2);
      const goal = -0.62 * this.H * depth; if (this.dent[n] > goal * g) this.dent[n] += (goal * g - this.dent[n]) * 0.34;
      this.dent[n] += 0.16 * this.H * exp(-((sqrt(d2) - 1.7) ** 2) * 3) * k * 0.3; this.sx[n] += vx * g * 0.62; this.sz[n] += vz * g * 0.62;
    }
    if (len > 1e-4) { const dir = atan2(vz, vx) - this.spin; for (let j = 0; j < SEC; j++) { const c = cos(j / SEC * 2 * PI - dir); this.R[j] *= 1 + len * (0.26 * max(0, c) ** 2 - 0.10 * (1 - c * c)); } this.wobv += len * 0.6; }
    this.solve(); this.awake = 1.6;
  }
  /* one pass of the pin at (px,pz), axis across angle a, moving by m */
  roll(px, pz, a, m, target) {
    const ux = cos(a), uz = sin(a), dir = a - this.spin, before = this.H; m = min(abs(m), 0.25);
    const cx = px - this.x, cz = pz - this.z, on = (cx * ux + cz * uz) / max(0.4, this.radius(atan2(cz, cx) - this.spin));
    const slow = clamp((this.H - target) / target, 0, 1), k = m * 0.115 * min(1, slow * 2.2 + 0.02);
    for (let j = 0; j < SEC; j++) { const c = cos(j / SEC * 2 * PI - dir), side = max(0, 0.45 + 0.55 * c * Math.sign(on || 1)); const g = this.spin + j / SEC * 2 * PI; this.R[j] = min(1 / ((abs(cos(g)) / 2.1) ** 5 + (abs(sin(g)) / 1.6) ** 5) ** 0.2, this.R[j] * (1 + k * (0.25 + 1.0 * c * c) * (0.5 + side))); }
    this.flat = min(1, this.flat + m * 0.16); this.vol = 1.12 - 0.67 * this.flat; const q = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEC; j++) {
      this.local(i, j, q); const n = i * SEC + j, d = (q.x - cx) * ux + (q.z - cz) * uz, g = exp(-d * d / 0.022); if (g < 0.01) continue;
      this.dent[n] = min(this.dent[n], this.dent[n] + (-0.42 * this.H - this.dent[n]) * g * 0.8); const f = exp(-((d - 0.24) ** 2) / 0.02) + exp(-((d + 0.24) ** 2) / 0.02); this.dent[n] += f * 0.02 * this.H; this.th[n] += (0.86 - this.th[n]) * g * 0.12;
    }
    this.solve(); this.awake = 1.6; return before - this.H;
  }
  update(dt) {
    if (this.awake <= 0) return false; this.awake -= dt; dt = min(dt, 0.033);
    const n = RINGS * SEC, k = 1 - exp(-dt * (this.flat > 0.6 ? 5 : 3.4)), back = 1 - exp(-dt * 2.3);
    for (let i = 0; i < n; i++) { this.dv[i] += (-this.dent[i] * (this.held ? 9 : 46) - this.dv[i] * 11) * dt; this.dent[i] += this.dv[i] * dt; this.dent[i] -= this.dent[i] * k * (this.held ? 0.05 : 0.3); this.sx[i] -= this.sx[i] * back; this.sz[i] -= this.sz[i] * back; }
    if (this.flat < 0.02) { let m = 0; for (const r of this.R) m += r; m = clamp(m / SEC, 0.8, 0.98); const goal = 0.82, q = 1 - exp(-dt * 0.9); for (let j = 0; j < SEC; j++) this.R[j] += ((m + (goal - m) * 0.5) - this.R[j]) * q; this.solve(); }
    if (!this.cutSquare) for (let j = 0; j < SEC; j++) this.R[j] += ((this.R[(j + 1) % SEC] + this.R[(j + SEC - 1) % SEC]) / 2 - this.R[j]) * 0.2;
    this.wobv += (-this.wob * 90 - this.wobv * 9) * dt; this.wob += this.wobv * dt; this.write(); return true;
  }
  /* straightens the rolled sheet into the strip that will be filled; k from 0 to 1 */
  trim(k, hw, hd) {
    this.cutSquare = true;
    for (let j = 0; j < SEC; j++) { const a = j / SEC * 2 * PI + this.spin, c = abs(cos(a)), s = abs(sin(a)), goal = 1 / ((c / hw) ** 26 + (s / hd) ** 26) ** (1 / 26) * (1 + 0.008 * sin(j * 1.7)); this.R[j] += (goal - this.R[j]) * k; }
    this.solve(); this.awake = 1;
  }
  write() {
    const { N } = this, { pos, nor, uv, ao, paint } = this.m, q = { x: 0, y: 0, z: 0, r: 0 }, W = SEC + 1, squash = 1 + clamp(this.wob, -0.12, 0.12), rough = this.rough * (1 - this.flat);
    const thick = this.H, fz = this.foldAt, ang = this.fold * PI;
    for (let i = 0; i < N; i++) for (let j = 0; j <= SEC; j++) {
      this.local(i, j, q); const k = i * W + j, n = min(i, RINGS - 1) * SEC + j % SEC, sk = i < RINGS ? 1 : max(0, 1 - (i - RINGS + 1) / SKIRT);
      let x = q.x + this.sx[n], z = q.z + this.sz[n], y = max(q.y * 0.12, (q.y + this.dent[n] * min(1, q.y / this.H * 1.4)) * (i < RINGS ? this.th[n] ** this.flat : 1)) * squash;
      if (rough > 0.02) { const b = (sin(x * 9 + z * 5 + 1) * sin(z * 8 - x * 3) + 0.6 * sin(x * 19 - z * 13) * sin(z * 17 + 2)) * 0.03 * rough; y += b * sk; x += b * 0.8 * cos(j % SEC); z += b * 0.8 * sin(j % SEC); }
      if (this.flat > 0.5 && i < RINGS) y += (sin(x * 2.3 + z * 1.4) * sin(z * 2.9 - x * 0.8) + 1) * 0.011 * (this.flat - 0.5) * (0.35 + 1.3 * (q.r / this.R[j % SEC]) ** 3);
      if (fz !== null && z < fz && ang > 0) { /* the far half comes over towards the player */
        const d = fz - z, rad = 0.032 + 0.15 * sin(ang), arc = rad * ang, top = y; let nz, ny;
        if (d < arc) { const f = d / rad; nz = fz - rad * sin(f) - top * sin(f) * -1 * 0; ny = rad * (1 - cos(f)) + top * cos(f) * 1; }
        else { const e = d - arc; nz = fz - rad * sin(ang) - e * cos(ang) + top * sin(ang) * 0.4; ny = rad * (1 - cos(ang)) + e * sin(ang) * (1 - 0.16 * e) + top * abs(cos(ang)); }
        z = nz; y = max(y, ny);
        if (this.fold > 0.6) { let up = 0; for (const l of this.lumps) up = max(up, l.h * exp(-((((x - l.x) / l.r) ** 2 + ((z - l.z) / l.d) ** 2) ** 1.6))); y += up * (this.fold - 0.6) / 0.4; }
      }
      if (i === 0) { if (j === 0) { this.px = x; this.py = y; this.pz = z; } else { x = this.px; y = this.py; z = this.pz; } }
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = q.r; uv[k * 2 + 1] = j / SEC; paint[k] = i < RINGS ? thick * (this.fold > 0.9 && z > fz ? 2 : 1) * this.th[n] : 0.2; ao[k] = i < RINGS ? 1 - 0.3 * (1 - min(1, q.y / this.H)) * (1 - this.flat) + max(-0.35, this.dent[n] / this.H * 0.8) * (1 - this.flat * 0.8) : 0.7 - 0.35 * (i - RINGS + 1) / SKIRT;
    }
    for (let i = 0; i < N; i++) for (let j = 0; j <= SEC; j++) {
      const k = i * W + j, a = (max(0, i - 1) * W + j) * 3, b = (min(N - 1, i + 1) * W + j) * 3, c = (i * W + (j + SEC - 1) % SEC) * 3, d = (i * W + (j + 1) % SEC) * 3;
      let ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[d] - pos[c], vy = pos[d + 1] - pos[c + 1], vz = pos[d + 2] - pos[c + 2];
      if (i === 0) { const o = (W + (j + SEC / 2) % SEC) * 3; ux = pos[b] - pos[o]; uy = pos[b + 1] - pos[o + 1]; uz = pos[b + 2] - pos[o + 2]; const p = (W + (j + SEC / 4 * 3) % SEC) * 3, p2 = (W + (j + SEC / 4) % SEC) * 3; vx = pos[p2] - pos[p]; vy = pos[p2 + 1] - pos[p + 1]; vz = pos[p2 + 2] - pos[p + 2]; }
      const nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux, l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nor[k * 3] = nx * l; nor[k * 3 + 1] = ny * l; nor[k * 3 + 2] = nz * l;
    }
    this.m.touch();
  }
}
