/** Streets, kerbs, stone strips, garden walls. Pure arrays, runs in the worker. */
import { Buf, Face, rng, hex, mixc, WALL as W } from './build.js';
import { box } from './facade.js';
import { GROUND as G } from '../data/layers.js';
import { SURF } from '../data/region.js';
import { CAR_KINDS } from '../sim/world.js';
const GREY = [128, 128, 128];
/** Flat strip between two offsets of a segment. */
function strip(B, a, b, o0, o1, y, layer, c, sh0 = 1, sh1 = 1, v0 = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) return; const nx = -dz / L, nz = dx / L, i = B.n;
  for (const [p, o, s, v] of [[a, o0, sh0, v0], [b, o0, sh0, v0 + L], [b, o1, sh1, v0 + L], [a, o1, sh1, v0]]) B.v(p[0] + nx * o, y, p[1] + nz * o, 0, 1, 0, o, v, c, s, layer);
  B.q(i, i + 1, i + 2, i + 3);
}
const cutTo = (p, x0, z0, S, f) => { // walks a polyline in short steps, only the ones centred in this tile
  let v = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 4)); for (let k = 0; k < n; k++) { const a = [p[i] + dx * k / n, p[i + 1] + dz * k / n], b = [p[i] + dx * (k + 1) / n, p[i + 1] + dz * (k + 1) / n], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (mx >= x0 && mx < x0 + S && mz >= z0 && mz < z0 + S) f(a, b, v + L * k / n, mx, mz, k === 0 && i > 0); } v += L; }
};
export function ground(world, tile, S, V = new Buf(4096)) {
  const B = new Buf(2048), { x0, z0 } = tile, S2 = (x, z) => world.surfaceAt(x, z);
  /* bare ground; finer where it dips */
  let rough = false; for (let z = 0; z <= S && !rough; z += 5) for (let x = 0; x <= S; x += 5) if (world.terrain(x0 + x, z0 + z) < -0.02) { rough = true; break; }
  const n = rough ? 40 : 2, c = S / n, base = B.n, H = (x, z) => rough ? world.terrain(x, z) : 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * c, z = z0 + j * c, y = H(x, z); let nx = 0, nz = 0; if (rough) { nx = H(x - 0.7, z) - H(x + 0.7, z); nz = H(x, z - 0.7) - H(x, z + 0.7); } const l = Math.hypot(nx, 1.4, nz); B.v(x, y, z, nx / l, 1.4 / l, nz / l, 1, 1, GREY, 1, 100); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; B.q(a, a + 1, a + n + 2, a + n + 1); }
  /* carriageways, pavements with a real kerb, paint */
  const inT = (r) => { for (let i = 0; i + 3 < r.p.length; i += 2) if (Math.min(r.p[i], r.p[i + 2]) < x0 + S && Math.max(r.p[i], r.p[i + 2]) > x0 && Math.min(r.p[i + 1], r.p[i + 3]) < z0 + S && Math.max(r.p[i + 1], r.p[i + 3]) > z0) return true; return false; };
  world.roads.forEach((r, ri) => {
    if (r.centre || r.k === 'footway' || r.k === 'path' || r.k === 'track' || !inT(r)) return; const car = CAR_KINDS.has(r.k), h = r.w / 2, lift = 0.004 + (ri % 5) * 0.0012, big = /secondary|primary|tertiary/.test(r.k), shade = r.k === 'cycleway' ? [150, 124, 116] : [118 + (ri * 7) % 24, 118 + (ri * 7) % 24, 119 + (ri * 7) % 24];
    cutTo(r.p, x0, z0, S, (a, b, v, mx, mz, joint) => {
      strip(B, a, b, -h, h, lift, G.asphalt.i, shade, 1, 1, v); if (joint) { const i = B.n; B.v(a[0], lift, a[1], 0, 1, 0, 0, v, shade, 1, G.asphalt.i); for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI * 2; B.v(a[0] + Math.cos(t) * h, lift, a[1] + Math.sin(t) * h, 0, 1, 0, Math.cos(t) * h, v + Math.sin(t) * h, shade, 1, G.asphalt.i); } for (let k = 1; k <= 10; k++) B.t(i, i + k, i + k + 1); }
      const paint = [212, 210, 204]; if (r.k === 'cycleway') { for (const s of [-h + 0.08, h - 0.18]) strip(B, a, b, s, s + 0.1, lift + 0.003, G.asphalt.i, [235, 232, 226]); }
      if (big && r.w > 6.4) { if (Math.floor(v / 4) % 2) strip(B, a, b, -0.06, 0.06, lift + 0.003, G.paver.i, paint); }
      if (!car || r.k === 'service') return;
      for (const s of [1, -1]) { // pavement only where the map leaves room for it
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * s, nz = (b[0] - a[0]) / L * s, w = 1.6, q = S2(mx + nx * (h + 0.9), mz + nz * (h + 0.9)); if (q !== SURF.walk) continue;
        strip(B, a, b, s * (h + 0.16), s * (h + w), 0.1, G.paver.i, [126, 124, 120], 1, 0.85, v); strip(B, a, b, s * h, s * (h + 0.16), 0.105, G.slab.i, [140, 138, 134], 1, 1, v);
        const f = s < 0 ? new Face(V, a[0] + nx * h, a[1] + nz * h, b[0] + nx * h, b[1] + nz * h) : new Face(V, b[0] + nx * h, b[1] + nz * h, a[0] + nx * h, a[1] + nz * h); f.nx = -nx; f.nz = -nz; f.rect(0, f.L, 0, 0.105, 0, [150, 146, 140], W.trim, { sh: [0.6, 0.9] });
        if (S2(mx + nx * (h + 2.4), mz + nz * (h + 2.4)) !== SURF.walk) { const g = new Face(V, a[0] + nx * (h + w), a[1] + nz * (h + w), b[0] + nx * (h + w), b[1] + nz * (h + w)); g.nx = nx; g.nz = nz; g.rect(0, g.L, -0.05, 0.1, 0, [150, 146, 140], W.trim, { sh: [0.5, 0.8] }); }
      }
    });
  });
  /* the centre: smooth stone along the walls, darker where it meets them */
  world.town.b.forEach((b, bi) => {
    const p = b[6], m = p.length; if (b[5] !== 0 || b[9] === 'porta') return; if (p[0] / 10 < x0 - 60 || p[0] / 10 > x0 + S + 60 || p[1] / 10 < z0 - 60 || p[1] / 10 > z0 + S + 60) return;
    for (let i = 0; i < m; i += 2) { const t = b[7][i / 2] & 3; if (t === 2) continue; const a = [p[i] / 10, p[i + 1] / 10], e = [p[(i + 2) % m] / 10, p[(i + 3) % m] / 10], mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; if (mx < x0 || mx >= x0 + S || mz < z0 || mz >= z0 + S) continue; const L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 0.4) continue; const y = 0.008 + ((bi * 3 + i / 2) % 7) * 0.0012; if (t === 1 && !['duomo'].includes(b[9])) { strip(B, a, e, 0.02, -0.42, y, G.slab.i, [118, 114, 108], 0.5, 0.86); strip(B, a, e, -0.42, -1.25, y, G.slab.i, [122, 118, 112], 0.86, 1); } else strip(B, a, e, 0.02, -0.7, y, S2(mx + (e[1] - a[1]) / L, mz - (e[0] - a[0]) / L) === SURF.setts ? G.setts.i : G.gravel.i, GREY, 0.45, 1); }
  });
  /* railway: ballast, sleepers, two shining rails */
  for (const l of world.town.l) cutTo(l.map((v) => v / 10), x0, z0, S, (a, b, v, mx, mz) => {
    strip(B, a, b, -1.75, 1.75, 0.10, G.gravel.i, [122, 108, 98], 0.8, 1, v); for (const s of [-1, 1]) { strip(B, a, b, s * 1.75, s * 2.4, 0.03, G.gravel.i, [112, 100, 92], 1, 1, v); }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const s of [-0.75, 0.75]) box(V, mx - u[1] * s, mz + u[0] * s, u, L / 2 + 0.01, 0.036, 0.12, 0.27, [128, 116, 108], W.sheet); const k = Math.max(1, Math.round(L / 0.62)); for (let j = 0; j < k; j++) { const s = (j + 0.5) * L / k; box(V, a[0] + u[0] * s, a[1] + u[1] * s, u, 0.12, 1.25, 0.08, 0.135, [150, 144, 134], W.trim); }
  });
  /* water */
  for (const w of world.town.w) cutTo(w[2].map((v) => v / 10), x0, z0, S, (a, b, v) => { if (!w[0]) return; const h = w[1] / 20 + 1.6; strip(B, a, b, -h, h, -2.75, 200, GREY, 1, 1, v); });
  /* garden walls, railings, hedges: invented, one manner per run */
  for (const [fi, q] of world.town.f.entries()) {
    const r = rng(fi + 91), kind = Math.hypot(q[0] / 10 - 175, q[1] / 10 + 100) < 90 ? 0.6 + r() * 0.1 : r(), hh = 0.5 + r() * 0.5, col = mixc(hex([0xd9cfb8, 0xc9b490, 0xb8b2a6, 0xd8b98a, 0xa86a4c][Math.floor(r() * 5)]), [160, 154, 144], 0.3), p = q.map((v) => v / 10); let v = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const a = [p[i], p[i + 1]], b = [p[i + 2], p[i + 3]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, here = mx >= x0 && mx < x0 + S && mz >= z0 && mz < z0 + S, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; if (!here) continue;
      box(V, mx, mz, u, L / 2, 0.11, 0, hh, col, r() < 0.3 ? W.trim : W.plaster, [0.55, 1]); box(V, mx, mz, u, L / 2 + 0.02, 0.15, hh, hh + 0.06, [170, 164, 152], W.trim); box(V, a[0], a[1], u, 0.17, 0.17, 0, hh + 1.0, col, W.plaster, [0.6, 1]);
      if (kind < 0.5) { const t = 1.05 + r() * 0.55, d = 0.42, ox = -u[1] * 0.35, oz = u[0] * 0.35; for (const s of [1]) box(V, mx + ox * s * 0, mz + oz * s * 0, u, L / 2, d * 0.5, hh + 0.02, t, [86, 108, 52], W.hedge, [0.6, 1]); }
      else { const top = hh + 0.95; for (const y of [hh + 0.12, top - 0.1]) box(V, mx, mz, u, L / 2, 0.012, y, y + 0.03, [52, 58, 54], W.dark); const k = Math.floor(L / 0.14); for (let j = 0; j < k; j++) { const s = (j + 0.5) * L / k, x = a[0] + u[0] * s, z = a[1] + u[1] * s, f = new Face(V, x - u[0] * 0.009, z - u[1] * 0.009, x + u[0] * 0.009, z + u[1] * 0.009); f.rect(0, 0.018, hh, top, 0, [52, 58, 54], W.dark); const g = new Face(V, x + u[0] * 0.009, z + u[1] * 0.009, x - u[0] * 0.009, z - u[1] * 0.009); g.rect(0, 0.018, hh, top, 0, [52, 58, 54], W.dark); } if (kind > 0.8) box(V, mx, mz, u, L / 2, 0.02, hh + 0.05, top - 0.05, [70, 92, 48], W.hedge, [0.7, 1]); } v += L;
    }
  }
  return { ground: B.done(), rough };
}
