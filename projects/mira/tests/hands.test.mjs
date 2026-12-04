import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AirDraw, HAND_CONNECTIONS, handSpan, isPinching, handPoint,
  pointToScreen, handLandmarkToScreen, isIndexUp, primaryHand
} from '../../_vision/hands/hands.js';

function hand(patch = {}) {
  const lm = Array.from({ length: 21 }, (_, i) => ({ x: 0.5, y: 0.5, z: 0 }));
  lm[0] = { x: 0.5, y: 0.8, z: 0 };
  lm[9] = { x: 0.5, y: 0.5, z: 0 };
  lm[4] = { x: 0.4, y: 0.45, z: 0 };
  lm[8] = { x: 0.6, y: 0.3, z: 0 };
  lm[6] = { x: 0.6, y: 0.4, z: 0 };
  for (const [key, value] of Object.entries(patch)) lm[Number(key)] = value;
  return lm;
}

test('hand connections cover the five fingers and the palm', () => {
  assert.equal(HAND_CONNECTIONS.length, 21);
  assert.ok(HAND_CONNECTIONS.some(([a, b]) => a === 0 && b === 17));
  assert.ok(HAND_CONNECTIONS.some(([a, b]) => b === 4));
});

test('hand span and pinch are scale-aware', () => {
  const lm = hand();
  assert.ok(handSpan(lm) > 0.25);
  assert.equal(isPinching(lm), false);
  lm[4] = { x: 0.51, y: 0.31, z: 0 };
  assert.equal(isPinching(lm), true);
  const small = hand();
  small[0] = { x: 0.5, y: 0.7, z: 0 };
  small[9] = { x: 0.5, y: 0.65, z: 0 };
  small[4] = { x: 0.5, y: 0.45, z: 0 };
  small[8] = { x: 0.5, y: 0.35, z: 0 };
  assert.equal(isPinching(small, 0.42), false);
});

test('mirroring and cover layout map the index fingertip', () => {
  const lm = hand();
  assert.deepEqual(handPoint(lm, 8, false), { x: 0.6, y: 0.3, z: 0 });
  assert.deepEqual(handPoint(lm, 8, true), { x: 0.4, y: 0.3, z: 0 });
  const layout = { offX: 100, offY: 20, drawW: 800, drawH: 600 };
  assert.deepEqual(pointToScreen({ x: 0.5, y: 0.5 }, layout), { x: 500, y: 320 });
  assert.deepEqual(handLandmarkToScreen(lm, 8, layout, true), { x: 420, y: 200 });
});

test('index-up heuristic', () => {
  const lm = hand();
  assert.equal(isIndexUp(lm), true);
  lm[6] = { x: 0.6, y: 0.2, z: 0 };
  assert.equal(isIndexUp(lm), false);
});

test('AirDraw collects, caps and undoes strokes', () => {
  const air = new AirDraw({ maxStrokes: 3, maxPoints: 4, minStep: 0.001 });
  assert.equal(air.isEmpty(), true);
  air.begin({ x: 0.1, y: 0.1 }, '#fff', 8);
  assert.equal(air.extend({ x: 0.1, y: 0.1 }), false);
  assert.equal(air.extend({ x: 0.2, y: 0.2 }), true);
  assert.equal(air.extend({ x: 0.3, y: 0.3 }), true);
  assert.equal(air.extend({ x: 0.4, y: 0.4 }), true);
  assert.equal(air.extend({ x: 0.5, y: 0.5 }), true);
  assert.equal(air.current.points.length, 4);
  air.end();
  assert.equal(air.strokes.length, 1);
  assert.equal(air.isEmpty(), false);
  assert.equal(air.undo(), true);
  assert.equal(air.isEmpty(), true);
  assert.equal(air.undo(), false);
});

test('AirDraw keeps only the newest strokes', () => {
  const air = new AirDraw({ maxStrokes: 2 });
  for (let i = 0; i < 4; i += 1) {
    air.begin({ x: i / 10, y: i / 10 }, '#3ee6ff', 6);
    air.extend({ x: i / 10 + 0.1, y: i / 10 + 0.1 });
    air.end();
  }
  assert.equal(air.strokes.length, 2);
  assert.equal(air.strokes[0].points[0].x, 0.2);
  assert.equal(air.clear(), true);
  assert.equal(air.isEmpty(), true);
});

test('primaryHand picks the largest hand', () => {
  const small = hand();
  const large = hand().map((p) => ({ x: p.x * 2 - 0.5, y: p.y * 2 - 0.5, z: p.z }));
  const pick = primaryHand([small, large]);
  assert.equal(pick.index, 1);
  assert.equal(primaryHand([]).index, -1);
});
