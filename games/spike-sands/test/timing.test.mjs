import test from 'node:test';
import assert from 'node:assert/strict';
import { band, judge, ring, classify, touchScale, QUALITY, LATE } from '../js/timing.js';
import { spotFor, moveToward, gapAt, chooseDig } from '../js/positioning.js';
import { createDrill, nextToss, record, finished, stars, digTarget, rng } from '../js/drill.js';

test('timing bands and their windows', () => {
  assert.equal(band(0), 'perfect'); assert.equal(band(-0.05), 'perfect'); assert.equal(band(0.1), 'good'); assert.equal(band(-0.2), 'weak'); assert.equal(band(0.3), 'miss');
  assert.equal(band(0.07, 1.2), 'perfect'); assert.equal(touchScale(3), 1); assert.ok(touchScale(5) > touchScale(1));
  assert.equal(judge(0.0, 1.0), null, 'too early to count'); assert.equal(judge(0.6, 1.0), 'miss'); assert.equal(judge(1.02, 1.0), 'perfect');
  for (const b of ['perfect', 'good', 'weak', 'miss']) assert.ok(QUALITY[b]);
  assert.ok(QUALITY.perfect.spread < QUALITY.good.spread && QUALITY.good.spread < QUALITY.weak.spread);
});
test('the ring shrinks to 0 at contact and disappears after the late window', () => {
  assert.equal(ring(0, 1).visible, false); assert.equal(ring(0.5, 1).visible, true); assert.ok(Math.abs(ring(0.55, 1).k - 0.5) < 1e-9);
  assert.equal(ring(1, 1).k, 0); assert.equal(ring(1 + LATE + 0.01, 1).visible, false);
});
test('gestures: tap, hold, swipes with a direction', () => {
  assert.equal(classify({ dx: 3, dy: 2, dt: 0.1 }).kind, 'tap'); assert.equal(classify({ dt: 0.5 }).kind, 'hold');
  assert.deepEqual(classify({ dx: -80, dy: 5 }), { kind: 'swipe', dir: 'left', short: false });
  assert.equal(classify({ dx: 5, dy: -40 }).dir, 'up'); assert.equal(classify({ dx: 5, dy: -40 }).short, true); assert.equal(classify({ dx: 50, dy: -50 }).dir, 'up-right');
});
const C = { dig: { t: 0.345, y: 0.662, f: 0.425, x: 0 }, dive: { t: 0.367, y: 0.612, f: 1.282, x: 0 } };
test('positioning: the spot in front of the ball, running, dig or dive', () => {
  assert.deepEqual(spotFor([1, 0.66, 3], C.dig, -1), [1, 3 + 0.425]); assert.deepEqual(spotFor([1, 0.66, -3], C.dig, 1), [1, -3 - 0.425]);
  const m = moveToward([0, 0], [3, 4], 5, 0.5); assert.ok(Math.abs(m.pos[0] - 1.5) < 1e-9 && !m.arrived); assert.ok(moveToward([0, 0], [0.1, 0], 5, 0.5).arrived);
  assert.equal(gapAt([0, 0], [3, 0], 1.12, 3), 0);
  assert.equal(chooseDig([0, 4], [0, 0.66, 3.6], 1.5, 5.6, C).clip, 'dig');
  assert.equal(chooseDig([0, 4], [3.5, 0.66, 3.6], 0.95, 5.6, C).clip, 'dive');
  assert.equal(chooseDig([0, 4], [3.9, 0.66, 7.9], 0.3, 5.6, C).clip, null);
});
test('the drill: ten seeded balls, harder towards the end, scoring and stars', () => {
  const a = createDrill({ seed: 4 }), b = createDrill({ seed: 4 });
  const ta = Array.from({ length: 10 }, () => nextToss(a)), tb = Array.from({ length: 10 }, () => nextToss(b));
  assert.deepEqual(ta, tb);
  for (const t of ta) { assert.ok(t.to[2] > 2 && t.to[2] < 7.5 && Math.abs(t.to[0]) < 3.6, JSON.stringify(t)); assert.ok(t.from[2] < 0); }
  assert.ok(ta[9].apex < ta[0].apex + 0.6);
  const d = createDrill(); for (const x of ['perfect', 'perfect', 'good', 'miss', 'weak', 'perfect', 'perfect', 'perfect', 'good', 'perfect']) record(d, x);
  assert.equal(d.score, 3 * 6 + 2 * 2 + 1); assert.equal(d.best, 6); assert.ok(finished(d)); assert.equal(stars(d), 2);
  const r = rng(2); const p = digTarget('perfect', [1, 1.9, 1.8], r), w = digTarget('weak', [1, 1.9, 1.8], rng(2));
  assert.ok(Math.hypot(p.to[0] - 1, p.to[2] - 1.8) <= 0.15 + 1e-9); assert.ok(w.apex < p.apex);
});
