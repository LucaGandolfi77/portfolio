import test from 'node:test';
import assert from 'node:assert/strict';
import { ground } from '../js/render/ground.js';
import { GROUND as G } from '../js/data/layers.js';
import { loadWorld } from './helpers.mjs';
const w = loadWorld(), S = 80;
/** Square metres where two sheets of street lie at one height and look different: there the picture flickers. */
function fights(x0, z0) {
  const g = ground(w, { x0, z0 }, S).ground, P = g.pos, seen = new Map(); let bad = 0, all = 0;
  for (let i = 0; i < g.idx.length; i += 3) {
    const [a, b, c] = [g.idx[i], g.idx[i + 1], g.idx[i + 2]], L = g.dat[a * 4]; if (L !== G.asphalt.i && L !== G.paver.i || P[a * 3 + 1] === 0) continue; const X = [a, b, c].map((k) => P[k * 3]), Z = [a, b, c].map((k) => P[k * 3 + 2]), y = P[a * 3 + 1], D = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]); if (Math.abs(D) < 1e-6) continue;
    for (let x = Math.ceil(Math.min(...X) * 4) / 4 + 0.07; x < Math.max(...X); x += 0.25) for (let z = Math.ceil(Math.min(...Z) * 4) / 4 + 0.07; z < Math.max(...Z); z += 0.25) {
      const p = ((Z[1] - Z[2]) * (x - X[2]) + (X[2] - X[1]) * (z - Z[2])) / D, q = ((Z[2] - Z[0]) * (x - X[2]) + (X[0] - X[2]) * (z - Z[2])) / D, r = 1 - p - q; if (p < 0.01 || q < 0.01 || r < 0.01) continue; const mix = (o) => g.uv[a * 2 + o] * p + g.uv[b * 2 + o] * q + g.uv[c * 2 + o] * r, me = { y, u: mix(0), v: mix(1), c: g.col[a * 4] }, k = `${x.toFixed(2)},${z.toFixed(2)}`, l = seen.get(k) || []; all++;
      if (l.some((o) => Math.abs(o.y - y) < 0.0008 && (Math.abs(o.u - me.u) > 0.02 || Math.abs(o.v - me.v) > 0.02 || o.c !== me.c))) bad++; l.push(me); seen.set(k, l);
    }
  } return [bad / 16, all / 16];
}
test('where streets meet, no two sheets share a height and look different', () => {
  let bad = 0, all = 0; for (const [x, z] of [[160, -80], [-1440, -560], [-880, 160], [-80, 400], [240, -80], [320, 80], [-400, 80], [0, 160]]) { const [b, a] = fights(x, z); bad += b; all += a; } assert.ok(all > 8000, `${all}`); assert.ok(bad < all * 0.0015, `${bad.toFixed(1)} m² of ${all.toFixed(0)} flicker`);
});
test('grass knows where streets were laid', () => {
  let n = 0; for (const r of w.roads) { if (r.k !== 'residential' || r.centre) continue; const x = (r.p[0] + r.p[2]) / 2, z = (r.p[1] + r.p[3]) / 2; if ([0, 2].some((i) => Math.abs(r.p[i] + 480) > 1110 || Math.abs(r.p[i + 1] + 60) > 570)) continue; n++; assert.ok(w.paved(x, z), `${x} ${z}`); } assert.ok(n > 50, `only ${n} streets`); assert.ok(!w.paved(-290, 3), "the cathedral square is no street");
});
