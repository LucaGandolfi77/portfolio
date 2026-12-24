#!/usr/bin/env node
/**
 * Paints every surface of the town from code: plaster, brick, stone, setts, tiles…
 * Each layer is one grey image with three stacked planes: brightness, height, mask.
 * The game turns height into normals when it loads, so no colour is ever compressed.
 *   node projects/sottovoce-fidenza/scripts/build-textures.mjs [layer…]     (needs cwebp)
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync, statSync, mkdtempSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WALL, GROUND } from '../js/data/layers.js';

const out = fileURLToPath(new URL('../tex/', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'sv-'));
const only = process.argv.slice(2);
const { floor, abs, min, max, sin, cos, sqrt, PI, hypot, exp } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n;
const h2 = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise that repeats every n cells. */
const vn = (x, y, n, s) => { const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = mod(ix, n), b = mod(ix + 1, n), c = mod(iy, n), d = mod(iy + 1, n); return (h2(a, c, s) * (1 - u) + h2(b, c, s) * u) * (1 - v) + (h2(a, d, s) * (1 - u) + h2(b, d, s) * u) * v; };
/** Tiling fractal noise over u,v in 0..1. */
const fbm = (u, v, f, o, s) => { let a = 0.5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a * vn(u * f, v * f, f, s + i); t += a; a *= 0.5; f *= 2; } return r / t; };
/** Nearest and second nearest jittered point on a repeating n×n grid. */
const cell = (u, v, n, s, j = 0.8) => { const x = u * n, y = v * n, ix = floor(x), iy = floor(y); let a = 9, b = 9, id = 0, px = 0, py = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const cx = mod(ix + p, n), cy = mod(iy + q, n), dx = ix + p + 0.5 + (h2(cx, cy, s) - 0.5) * j - x, dy = iy + q + 0.5 + (h2(cx, cy, s + 9) - 0.5) * j - y, d = hypot(dx, dy); if (d < a) { b = a; a = d; id = h2(cx, cy, s + 3); px = dx; py = dy; } else if (d < b) b = d; } return { a, b, id, px, py }; };
/** One rounded block inside a cell of w×h metres; returns 0 in the joint, 1 on the face. */
const block = (fx, fy, w, h, joint, round) => { const dx = min(fx, 1 - fx) * w - joint, dy = min(fy, 1 - fy) * h - joint; return ss(0, round, min(dx, dy) < 0 ? -1 : (dx < round && dy < round ? round - hypot(round - dx, round - dy) : min(dx, dy))); };

const P = { // each returns [brightness, height, mask] for u,v in 0..1
  plaster(u, v) { const n = fbm(u, v, 5, 4, 1), g = fbm(u, v, 90, 2, 2), t = fbm(u, v, 24, 3, 3), st = fbm(u, v * 0.99, 3, 5, 4); return [0.80 + (n - 0.5) * 0.16 + (g - 0.5) * 0.09, 0.5 + (t - 0.5) * 0.35 + (g - 0.5) * 0.3, ss(0.5, 0.78, st) * 0.75]; },
  plasterOld(u, v) { const n = fbm(u, v, 4, 5, 11), g = fbm(u, v, 80, 2, 12), peel = ss(0.60, 0.615, fbm(u, v, 5, 6, 13)), crack = ss(0.018, 0, abs(fbm(u, v, 6, 5, 14) - 0.5)) * ss(0.45, 0.6, fbm(u, v, 3, 2, 15)), st = fbm(u, v, 7, 4, 16); return [0.76 + (n - 0.5) * 0.3 + (g - 0.5) * 0.1 - crack * 0.18 - peel * 0.06, 0.72 + (g - 0.5) * 0.25 - crack * 0.3 - peel * 0.4 + (st - 0.5) * 0.15, max(peel * 0.95, ss(0.48, 0.72, st) * 0.6)]; },
  brick(u, v) { const rows = 16, cols = 4, y = v * rows, r = floor(y), x = u * cols + (r % 2) * 0.5, c = floor(x), id = h2(mod(c, cols), r, 21), f = block(x - c, y - r, 0.26, 0.065, 0.0045 + 0.002 * h2(c, r, 5), 0.007), g = fbm(u, v, 80, 3, 22), n = fbm(u, v, 5, 3, 23); return [f * (0.60 + id * 0.3 + (g - 0.5) * 0.24 + (n - 0.5) * 0.16) + (1 - f) * (0.78 + (g - 0.5) * 0.2), 0.25 + f * (0.5 + id * 0.12) + (g - 0.5) * 0.24, (1 - f) * 0.9 + f * id * 0.32]; },
  ashlar(u, v) { const rows = 6, y = v * rows, r = floor(y), cols = 3, x = u * cols + h2(r, 0, 31), c0 = floor(x), j = 0.22 * (h2(mod(c0, cols), r, 32) - 0.5); let c = c0, fx = x - c0; const cut = 0.12 + abs(j); if (fx < cut * 0.5) c = c0; const id = h2(mod(c, cols), r, 33), f = block(fx, y - r, 0.8, 0.4, 0.003, 0.012), g = fbm(u, v, 60, 3, 34), n = fbm(u, v, 6, 5, 35), pit = ss(0.68, 0.8, fbm(u, v, 40, 2, 36)); return [f * (0.70 + (id - 0.5) * 0.26 + (g - 0.5) * 0.18 + (n - 0.5) * 0.3 - pit * 0.14) + (1 - f) * 0.46, 0.3 + f * (0.4 + id * 0.12) + (g - 0.5) * 0.22 - pit * 0.18, clamp(id * 0.7 + (n - 0.5) * 0.9)]; },
  louvre(u, v) { const n = 18, y = v * n, f = y - floor(y), g = fbm(u, v, 40, 2, 41); return [0.42 + 0.5 * ss(0, 0.75, f) - ss(0.86, 1, f) * 0.5 + (g - 0.5) * 0.14, 0.1 + 0.8 * ss(0, 0.85, f) - ss(0.88, 1, f) * 0.8, fbm(u, v, 6, 3, 42) * 0.4]; },
  planks(u, v) { const n = 6, x = u * n, c = floor(x), f = min(x - c, 1 - x + c), g = fbm(u * 6, v, 24, 3, 51 + mod(c, n)), id = h2(mod(c, n), 0, 52); return [(0.62 + id * 0.2 + (g - 0.5) * 0.3) * ss(0.01, 0.05, f), 0.3 + 0.4 * ss(0.01, 0.06, f) + (g - 0.5) * 0.2, id * 0.5 + (g - 0.5) * 0.4]; },
  coppi(u, v) { const n = 8, x = u * n, c = floor(x), fx = x - c, rows = 5, y = v * rows + h2(mod(c, n), 1, 61) * 0.25, r = floor(y), fy = y - r, id = h2(mod(c, n), mod(r, rows), 62), up = fx < 0.62, q = up ? sqrt(max(0, 1 - ((fx - 0.31) / 0.33) ** 2)) : -0.35 * sin((fx - 0.62) / 0.38 * PI), g = fbm(u, v, 60, 3, 63), moss = ss(0.55, 0.72, fbm(u, v, 9, 4, 64)); return [clamp((up ? 0.5 + 0.34 * q : 0.3 - 0.12 * sin((fx - 0.62) / 0.38 * PI)) * (0.78 + id * 0.44) * (0.72 + 0.28 * ss(0, 0.12, fy)) + (g - 0.5) * 0.16 - moss * 0.08), clamp(0.36 + q * 0.42 + fy * 0.14), clamp(id * 0.6 + moss * 0.55)]; },
  roller(u, v) { const n = 10, f = v * n - floor(v * n), g = fbm(u, v, 30, 3, 71); return [0.62 + 0.22 * sin(f * PI) - ss(0.93, 1, f) * 0.3 + (g - 0.5) * 0.16, 0.2 + 0.6 * sin(f * PI), ss(0.55, 0.8, fbm(u, v, 5, 4, 72)) * 0.6]; },
  trim(u, v) { const n = fbm(u, v, 5, 4, 81), g = fbm(u, v, 70, 3, 82); return [0.82 + (n - 0.5) * 0.2 + (g - 0.5) * 0.12, 0.5 + (g - 0.5) * 0.3, ss(0.5, 0.8, fbm(u, v, 6, 4, 83)) * 0.6]; },
  window(u, v) { // two leaves, v up: frame = mask 1, glass = mask 0; brightness of the glass carries curtains
    const e = min(u, 1 - u, v, 1 - v), mid = abs(u - 0.5), bar = min(abs(v - 0.36), abs(v - 0.69)), f = max(ss(0.052, 0.046, e), ss(0.04, 0.034, mid), ss(0.013, 0.009, bar)), cur = 0.5 + 0.5 * sin(u * 70 + sin(v * 5) * 1.5), side = ss(0.2, 0.42, abs(u - 0.5) + (v - 0.5) * 0.12); return [f ? 0.86 * f + (1 - f) * 0.3 : 0.16 + side * (0.42 + 0.2 * cur), 0.2 + f * 0.6, f]; },
  shop(u, v) { const e = min(u, 1 - u, 1 - v), f = max(ss(0.03, 0.024, e), ss(0.13, 0.125, v), ss(0.012, 0.008, abs(u - 0.62)), ss(0.012, 0.008, abs(v - 0.8))); let s = 0.1 + 0.25 * ss(0.3, 0.9, v); const i = floor(u * 9), hh = 0.18 + h2(i, 0, 91) * 0.3, inn = abs(u * 9 - i - 0.5) < 0.18 + h2(i, 1, 91) * 0.22 && v < hh; if (inn) s = 0.35 + h2(i, 2, 91) * 0.5; return [f ? 0.5 : s, 0.2 + f * 0.6, f]; },
  fabric(u, v) { const s = floor(u * 8) % 2, g = fbm(u, v, 128, 2, 101); return [0.84 + (g - 0.5) * 0.16, 0.5 + (g - 0.5) * 0.2, s]; },
  sheet(u, v) { const f = 0.5 + 0.5 * cos(u * 2 * PI * 12), g = fbm(u, v, 20, 4, 111); return [0.6 + f * 0.24 + (g - 0.5) * 0.24, f, ss(0.5, 0.75, fbm(u, v, 5, 5, 112)) * 0.7]; },
  hedge(u, v) { const a = cell(u, v, 22, 121, 1), b = cell(u, v, 40, 122, 1), n = fbm(u, v, 5, 3, 123); return [clamp(0.75 - a.a * 0.62 - b.a * 0.2 + (n - 0.5) * 0.35 + a.id * 0.15), clamp(0.95 - a.a - b.a * 0.3), a.id * 0.7]; },
  dark(u, v) { return [0.5, 0.5, 0]; },
  flat(u, v) { const n = fbm(u, v, 40, 3, 131), g = fbm(u, v, 6, 4, 132); return [0.62 + (n - 0.5) * 0.24 + (g - 0.5) * 0.2, 0.5 + (n - 0.5) * 0.5, g * 0.6]; },
  /* ---- ground ---- */
  setts(u, v) { // small porphyry cubes laid in arcs, as in the streets around the square
    const T = GROUND.setts.m, per = 2, x = u * T, a = mod(x * per / T, 1) - 0.5, arc = 0.36 * (1 - (2 * a) ** 2) * 1.05, y = v * T + arc, pitch = T / 20, r = floor(y / pitch), slope = 1.5 * a, n = 13, X = (mod(x * per / T, 1) + (a * abs(a) * 0.1)) * n + (mod(r, 2) ? 0.5 : 0) + slope * 0.0, c = floor(X), id = h2(c + floor(x * per / T) * 31, mod(r, 20), 141), fx = X - c, fy = y / pitch - r, j = (h2(c, mod(r, 20), 142) - 0.5) * 0.014, f = block(clamp(fx + j), clamp(fy - j), T / per / n, pitch, 0.005, 0.02), g = fbm(u, v, 128, 3, 143), t = (h2(c, mod(r, 20), 144) - 0.5) * (fx - 0.5) + (id - 0.5) * (fy - 0.5), d = fbm(u, v, 7, 4, 145);
    return [f * (0.52 + id * 0.3 + (g - 0.5) * 0.24 + (d - 0.5) * 0.16) + (1 - f) * (0.24 + d * 0.16), 0.12 + f * (0.62 + t * 0.4) + (g - 0.5) * 0.14 * f, clamp(f * h2(c, mod(r, 20), 146) ** 3 * 1.0 + (1 - f) * 0.35)]; },
  cobble(u, v) { const c = cell(u, v, 19, 151, 0.72), f = ss(0.03, 0.2, c.b - c.a), dome = sqrt(max(0, 1 - (c.a / 0.72) ** 2)), g = fbm(u, v, 100, 3, 152), d = fbm(u, v, 5, 4, 153); return [f * (0.44 + c.id * 0.36 + dome * 0.12 + (g - 0.5) * 0.16) + (1 - f) * (0.24 + d * 0.22), f * (0.25 + 0.65 * dome) + (g - 0.5) * 0.06, clamp(f * h2(floor(c.id * 9999), 1, 154) * 0.8 + (1 - f) * 0.5)]; },
  asphalt(u, v) { const c = cell(u, v, 110, 161, 1), g = fbm(u, v, 200, 2, 162), n = fbm(u, v, 4, 5, 163), cr = ss(0.007, 0, abs(fbm(u, v, 5, 6, 164) - 0.5)) * ss(0.52, 0.6, fbm(u, v, 3, 3, 165)); return [clamp(0.46 + (c.id - 0.5) * 0.2 * (1 - c.a) + (g - 0.5) * 0.14 + (n - 0.5) * 0.24 - cr * 0.2), clamp(0.6 - c.a * 0.4 - cr * 0.5), clamp((n - 0.35) * 1.1)]; },
  slab(u, v) { const T = GROUND.slab.m, rows = 5, y = v * rows, r = floor(y), cols = 2, x = u * cols + h2(r, 1, 171), c = floor(x), id = h2(mod(c, cols), r, 172), f = block(x - c, y - r, T / cols, T / rows, 0.005, 0.01), g = fbm(u, v, 150, 3, 173), n = fbm(u, v, 8, 5, 174); return [f * (0.60 + (id - 0.5) * 0.2 + (g - 0.5) * 0.18 + (n - 0.5) * 0.3) + (1 - f) * 0.3, 0.3 + f * 0.35 + (g - 0.5) * 0.1, clamp(id * 0.6 + (n - 0.5) * 0.6)]; },
  gravel(u, v) { const a = cell(u, v, 60, 181, 1), b = cell(u, v, 26, 182, 1), n = fbm(u, v, 5, 5, 183), big = ss(0.3, 0.2, b.a) * ss(0.6, 0.75, b.id); return [clamp(0.56 + (a.id - 0.5) * 0.3 - a.a * 0.2 + (n - 0.5) * 0.34 + big * 0.16), clamp(0.55 - a.a * 0.45 + big * 0.35), clamp(a.id * 0.5 + (n - 0.4))]; },
  grass(u, v) { let b = 0; for (let k = 0; k < 4; k++) { const w = 0.10 * sin(v * 2 * PI * (2 + k) + k) , f = 90 + k * 34, x = mod(u + w * 0.12, 1) * f, c = floor(x); const id = h2(c, floor(mod(v + h2(c, k, 191), 1) * (9 + k * 3)), 192 + k); b = max(b, id * (1 - abs(x - c - 0.5) * 1.6)); } const n = fbm(u, v, 5, 5, 196), g = fbm(u, v, 60, 3, 197); return [clamp(0.26 + b * 0.42 + (n - 0.5) * 0.34 + (g - 0.5) * 0.24), clamp(b * 0.75 + g * 0.25), clamp((n - 0.36) * 1.7 + (g - 0.5) * 0.5)]; },
  soil(u, v) { const row = 0.5 + 0.5 * cos(v * 2 * PI * 7 + (fbm(u, v, 6, 3, 201) - 0.5) * 1.6), c = cell(u, v, 34, 202, 1), n = fbm(u, v, 6, 5, 203); return [clamp(0.32 + row * 0.24 + (c.id - 0.5) * 0.22 - c.a * 0.12 + (n - 0.5) * 0.28), clamp(row * 0.6 + 0.35 * (1 - c.a)), clamp((1 - row) * 0.5 + (n - 0.4))]; },
  paver(u, v) { const n = 6, x = u * n, y = v * n, cx = floor(x), cy = floor(y), id = h2(cx, cy, 211), f = block(x - cx, y - cy, 0.4, 0.4, 0.004, 0.008), g = fbm(u, v, 150, 3, 212), d = fbm(u, v, 5, 5, 213); return [f * (0.62 + (id - 0.5) * 0.12 + (g - 0.5) * 0.2 + (d - 0.5) * 0.3) + (1 - f) * 0.34, 0.3 + f * 0.35 + (g - 0.5) * 0.12, clamp((d - 0.4) * 1.4 + id * 0.2)]; },
  deck(u, v) { const n = 14, y = v * n, r = floor(y), f = min(y - r, 1 - y + r), id = h2(r, 0, 221), g = fbm(u, v * 5, 20, 4, 222 + r); return [(0.55 + id * 0.2 + (g - 0.5) * 0.36) * ss(0.02, 0.09, f), 0.2 + 0.5 * ss(0.02, 0.1, f) + (g - 0.5) * 0.15, clamp(id * 0.6 + g * 0.3)]; },
};
function png(w, h, d) { const row = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) d.copy(row, y * (w + 1) + 1, y * w, (y + 1) * w); const ch = (t, b) => { const o = Buffer.alloc(b.length + 12); o.writeUInt32BE(b.length); o.write(t, 4); b.copy(o, 8); o.writeUInt32BE(crc32(o.subarray(4, b.length + 8)), b.length + 8); return o; }, hd = Buffer.alloc(13); hd.writeUInt32BE(w); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 0; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(row, { level: 1 })), ch('IEND', Buffer.alloc(0))]); }
let total = 0;
for (const [set, N] of [[WALL, 512], [GROUND, 1024]]) for (const name of Object.keys(set)) {
  if (only.length && !only.includes(name)) continue;
  const f = P[name], d = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f((x + 0.5) / N, 1 - (y + 0.5) / N); for (let k = 0; k < 3; k++) d[(k * N + y) * N + x] = clamp(c[k]) * 255; }
  writeFileSync(join(tmp, 'a.png'), png(N, N * 3, d));
  execFileSync('cwebp', ['-quiet', '-q', N > 600 ? '58' : '68', '-m', '6', join(tmp, 'a.png'), '-o', `${out}${name}.webp`]);
  const k = statSync(`${out}${name}.webp`).size / 1024; total += k; console.log(name.padEnd(12), k.toFixed(0), 'kB');
}
rmSync(tmp, { recursive: true, force: true }); console.log('total', total.toFixed(0), 'kB');
