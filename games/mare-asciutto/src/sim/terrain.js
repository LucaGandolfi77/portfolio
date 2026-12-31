/** The ground. One grid of heights is used by the bullets, by the eyes of the watchers, by the picture and by Blender's light. */
import { clamp, fbm, hyp, lerp, noise, smooth, Track } from './math.js';
import { MAPS, SOLID } from '../data/maps.js';
export const N = 513;
const ridge = (t) => { t -= Math.floor(t); return t < .72 ? smooth(0, .72, t) : 1 - smooth(.72, 1, t); };   // long windward side, short steep lee
function dunes(x, z, L, seed) { const w = fbm(x / 210, z / 210, seed, 3) * 260 + noise(x / 60, z / 60, seed + 9) * 16; return ridge((z * .82 + x * .42 + w) / L) * (.35 + .9 * noise(x / 170 + 5, z / 120, seed + 4)); }
function shape(id, x, z, s) {
  const near = smooth(-130, -10, z), farB = smooth(-820, -1130, z), side = smooth(360, 640, Math.abs(x));
  let h = (fbm(x / 95, z / 95, s, 3) - .5) * 2.2;
  if (id === 'secca') {
    h += dunes(x, z, 74, s) * lerp(1.2, 9, Math.max(side, smooth(-700, -900, z))) + farB * (26 + 46 * fbm(x / 260, z / 260, s + 3, 3)) + dunes(x + 90, z, 150, s + 2) * farB * 22;
    h += near * (19 + 10 * noise(x / 130, 3.3, s + 6)) + dunes(x, z, 60, s + 1) * near * 3 + side * smooth(-300, -100, z) * 14;
    h += 20 * (1 - smooth(18, 62, hyp(x - 300, z + 52)));
    h += smooth(200, 420, -x) * smooth(-640, -760, z) * 12;
  } else {
    const quay = smooth(-452, -446, z) * smooth(-190, -290, z);
    h += dunes(x, z, 82, s) * lerp(.5, 8, side) * (1 - quay * .9) + near * (17 + 9 * noise(x / 110, 1.3, s + 6)) + dunes(x, z, 55, s + 1) * near * 2.5; h = lerp(h, 5.2 + (h - 1) * .15, quay * smooth(260, 170, Math.abs(x)));
    h += smooth(300, 560, Math.abs(x)) * smooth(-700, -1000, z) * 62 + smooth(-960, -1100, z) * 30;
  }
  return h;
}
/** 0 sand, 1 salt, in between a dusting */
export function saltAt(id, x, z, h, s) { const f = 1 - smooth(1.6, 4.6, h); return clamp(f * smooth(.30, .62, fbm(x / 130 + 3, z / 90, s + 20, 3) + .16) * (id === 'porto' && z > -452 ? .25 : 1)); }
const cache = new Map();
export function buildMap(id) {
  if (cache.has(id)) return cache.get(id);
  const m = MAPS[id], step = m.size / (N - 1), h = new Float32Array(N * N), wear = new Float32Array(N * N), roads = Object.fromEntries(Object.entries(m.roads).map(([k, p]) => [k, new Track(p, 6)]));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = shape(id, m.x0 + i * step, m.z0 + j * step, m.seed);
  // every post is a knoll with a clear look over the plain
  for (const [k, [px, pz]] of Object.entries(m.posts)) { if (k === 'faro') continue; const top = 27 + noise(px / 40, pz / 40, m.seed + 8) * 5; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = m.x0 + i * step, z = m.z0 + j * step, d = hyp(x - px, z - pz), q = j * N + i; if (d > 260) continue; h[q] = lerp(top, h[q], smooth(5, 34, d)); if (z < pz + 8) { const lim = top - .7 - Math.max(0, d - 5) * .062, over = h[q] - lim; if (over > -2) h[q] = lerp(lim - (over < 0 ? -over : 0) * .5, h[q], Math.max(smooth(210, 260, d), smooth(.0, -30, pz + 8 - z))); } } }
  // roads: level across, gently along
  for (const [name, r] of Object.entries(roads)) {
    const W = name === 'ronda' ? 3 : 6, reach = 26, along = r.p.map(([x, z]) => grid(h, m, x, z)); for (let k = 0; k < 14; k++) for (let i = 1; i < along.length - 1; i++) along[i] = (along[i - 1] + along[i] * 2 + along[i + 1]) / 4;
    const best = new Float32Array(N * N).fill(1e9), lev = new Float32Array(N * N);
    for (let q = 0; q < r.p.length; q++) { const [px, pz] = r.p[q], ci = Math.round((px - m.x0) / step), cj = Math.round((pz - m.z0) / step), R = Math.ceil(reach / step) + 1; for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) { const d = hyp(m.x0 + i * step - px, m.z0 + j * step - pz), k = j * N + i; if (d < best[k]) { best[k] = d; lev[k] = along[q]; } } }
    for (let k = 0; k < N * N; k++) if (best[k] < reach) { const t = 1 - smooth(W, reach, best[k]); h[k] = lerp(h[k], lev[k], t); wear[k] = Math.max(wear[k], 1 - smooth(W * .5, W + 3, best[k])); }
  }
  const props = m.props.map(([kind, x, z, rot, scale], i) => ({ i, kind, x, z, rot, scale, y: footing(h, m, kind, x, z, rot, scale) })), solids = [];
  for (const p of props) for (const [x, y, z, w, hh, d] of SOLID[p.kind] || []) { const c = Math.cos(p.rot), s = Math.sin(p.rot), S = p.scale; solids.push({ prop: p, x: p.x + (x * c + z * s) * S, y: p.y + y * S, z: p.z + (-x * s + z * c) * S, c, s, w: w * S / 2, h: hh * S / 2, d: d * S / 2, r: hyp(w, hh, d) * S / 2 }); }
  const M = { id, N, step, ...m, h, wear, roads, props, solids }; M.height = (x, z) => grid(h, m, x, z); M.salt = (x, z) => saltAt(id, x, z, M.height(x, z), m.seed);
  M.normal = (x, z, o = {}) => { const e = 2.5, a = M.height(x - e, z) - M.height(x + e, z), b = M.height(x, z - e) - M.height(x, z + e), l = hyp(a, 2 * e, b); o.x = a / l; o.y = 2 * e / l; o.z = b / l; return o; };
  M.posts = Object.fromEntries(Object.entries(m.posts).map(([k, [x, z, up]]) => [k, { id: k, x, z, y: M.height(x, z) + up }])); cache.set(id, M); return M;
}
function footing(h, m, kind, x, z, rot, s) { if (kind === 'diga') return -2; let y = grid(h, m, x, z); const r = { relitto: 9, relitto2: 6, scoglio0: 4, scoglio1: 4, scoglio2: 3 }[kind] || 1.2; for (let a = 0; a < 6; a++) y = Math.min(y, grid(h, m, x + Math.cos(a) * r * s, z + Math.sin(a) * r * s)); return y; }
function grid(h, m, x, z) { const st = m.size / (N - 1), u = clamp((x - m.x0) / st, 0, N - 1.001), v = clamp((z - m.z0) / st, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + N] - h[k]) * b : h[k + N + 1] + (h[k + N] - h[k + N + 1]) * (1 - a) + (h[k + 1] - h[k + N + 1]) * (1 - b); }
/** does a straight line cross ground or a solid? returns the fraction where it stops, or 1 */
export function trace(M, ax, ay, az, bx, by, bz, { ground = true, skip = null } = {}) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = hyp(dx, dy, dz); let best = 1, what = null;
  if (ground) { const n = Math.max(1, Math.ceil(L / 2)); for (let i = 1; i <= n; i++) { const t = i / n; if (ay + dy * t < M.height(ax + dx * t, az + dz * t)) { let lo = (i - 1) / n, hi = t; for (let k = 0; k < 8; k++) { const q = (lo + hi) / 2; if (ay + dy * q < M.height(ax + dx * q, az + dz * q)) hi = q; else lo = q; } best = hi; what = 'ground'; break; } } }
  for (const s of M.solids) { if (s.gone || s === skip) continue; const t = boxHit(s, ax, ay, az, dx, dy, dz); if (t < best) { best = t; what = s; } }
  return { t: best, what };
}
/** a segment against a box turned round the vertical (c, s) and centred at x, y, z; half sizes w, h, d */
export function boxHit(b, ax, ay, az, dx, dy, dz, grow = 0) {
  const px = ax - b.x, pz = az - b.z, ox = px * b.c - pz * b.s, oz = px * b.s + pz * b.c, oy = ay - b.y, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c; let t0 = 0, t1 = 1;
  for (const [o, v, h] of [[ox, vx, b.w + grow], [oy, dy, b.h + grow], [oz, vz, b.d + grow]]) { if (Math.abs(v) < 1e-9) { if (Math.abs(o) > h) return 2; continue; } let a = (-h - o) / v, c = (h - o) / v; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return 2; }
  return t0;
}
