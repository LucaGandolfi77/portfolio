import test from 'node:test';
import assert from 'node:assert/strict';
import { body, reach } from '../js/render/body.js';
import { MODES } from '../js/sim/modes.js';
const X = { bb: [0, 0.29, 0.08] };
/* Puts the chain of bones back together and looks where it ends. */
const end = (a, b, l1, l2, s) => [-l1 * Math.cos(a) - l2 * Math.cos(a - s * b), -l1 * Math.sin(a) - l2 * Math.sin(a - s * b)];
test('arms and legs reach what they are asked to, bending the right way', () => {
  for (const [y, z] of [[-0.7, -0.1], [-0.5, -0.4], [-0.8, 0.1]]) { const [a, b] = reach(y, z, 0.43, 0.43, 1), e = end(a, b, 0.43, 0.43, 1); assert.ok(Math.hypot(e[0] - y, e[1] - z) < 0.01 && b >= 0, `leg ${e}`); assert.ok(-0.43 * Math.sin(a) < z / 2 + 0.01, 'the knee goes forward'); }
  for (const [y, z] of [[-0.3, -0.35], [-0.1, -0.4]]) { const [a, b] = reach(y, z, 0.26, 0.30, -1), e = end(a, b, 0.26, 0.30, -1); assert.ok(Math.hypot(e[0] - y, e[1] - z) < 0.01 && b >= 0, `arm ${e}`); }
});
test('every vehicle gives a body that holds together at every moment', () => {
  for (const m in MODES) for (const alt of m === 'jet' ? [0, 9] : [0]) for (let c = 0; c < 6.3; c += 0.2) for (const s of [0, 0.5, 1]) { const p = body({ mode: m, crank: c, v: m === 'foot' ? 3 : 2, alt, pitch: 0.2 }, X, c, s); for (const v of [...p.l, ...p.r, p.lean, p.dy, p.dz]) assert.ok(Number.isFinite(v)); for (const q of [p.l, p.r]) { assert.ok(q[1] > -0.01 && q[1] < 2.2, `${m} knee ${q[1]}`); assert.ok(q[3] > -0.01 && q[3] < 2.4, `${m} elbow ${q[3]}`); } }
});
