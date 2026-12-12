import test from 'node:test';
import assert from 'node:assert/strict';

import { winkSide, stepBubble, stepSpring, addSnow, HEAD_TOP, FACE_OVAL } from '../js/fun.js';
import { classifySwipe, isTap, isDoubleTap, clampZoom, pinchZoom } from '../js/gestures.js';
import { pivotMatrix, rotationFromMatrix } from '../js/mesh3d.js';
import { LENSES, CATEGORIES, carouselLenses, trackingFor, findLens } from '../js/lenses.js';

test('wink needs one eye clearly more closed than the other', () => {
  assert.equal(winkSide(0.1, 0.32), 'L');
  assert.equal(winkSide(0.3, 0.08), 'R');
  assert.equal(winkSide(0.3, 0.28), null);
  assert.equal(winkSide(0.05, 0.06), null);
});

test('bubble grows with an open mouth, shrinks when closed, pops at the limit', () => {
  let r = 0;
  for (let i = 0; i < 10; i += 1) r = stepBubble(r, 0.8, 0.05, 100).radius;
  assert.ok(r > 30);
  assert.ok(stepBubble(r, 0, 0.05, 100).radius < r);
  assert.deepEqual(stepBubble(99, 0.9, 0.1, 100), { radius: 0, popped: true });
});

test('spring settles on its target', () => {
  const s = { x: 0, v: 0 };
  for (let i = 0; i < 400; i += 1) stepSpring(s, 0.3, 1 / 60);
  assert.ok(Math.abs(s.x - 0.3) < 0.01);
});

test('snow piles up, spreads to neighbours and is capped', () => {
  const cap = new Array(8).fill(0);
  for (let i = 0; i < 50; i += 1) addSnow(cap, 3, 0.05, 0.4);
  assert.equal(cap[3], 0.4);
  assert.ok(cap[2] > 0 && cap[4] > 0);
  assert.equal(cap[0], 0);
  assert.ok(HEAD_TOP.includes(10) && FACE_OVAL.includes(152));
});

test('gestures: swipes, taps, double taps and pinch zoom', () => {
  assert.equal(classifySwipe(-120, 10, 200), 'left');
  assert.equal(classifySwipe(100, -5, 200), 'right');
  assert.equal(classifySwipe(5, -140, 300), 'up');
  assert.equal(classifySwipe(80, 80, 200), null);
  assert.equal(classifySwipe(-120, 0, 2000), null);
  assert.ok(isTap(3, 4, 120));
  assert.ok(!isTap(30, 0, 120));
  assert.ok(isDoubleTap({ x: 10, y: 10, t: 0 }, { x: 14, y: 12, t: 200 }));
  assert.ok(!isDoubleTap({ x: 10, y: 10, t: 0 }, { x: 14, y: 12, t: 600 }));
  assert.equal(clampZoom(9), 4);
  assert.equal(clampZoom('x'), 1);
  assert.equal(pinchZoom(1, 100, 200), 2);
});

test('3D helpers: hinge keeps its pivot fixed, rotation drops scale', () => {
  const m = pivotMatrix('x', 0.7, [0, -5, 0.4]);
  const p = [0, -5, 0.4];
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  const z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
  assert.ok(Math.hypot(x - p[0], y - p[1], z - p[2]) < 1e-6);
  const front = [0, -5, 5];
  const fy = m[1] * front[0] + m[5] * front[1] + m[9] * front[2] + m[13];
  assert.ok(fy < -5, 'opening the bill moves its tip down');
  const r = rotationFromMatrix([2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 5, 6, 7, 1]);
  assert.deepEqual([...r], [1, 0, 0, 0, 1, 0, 0, 0, 1]);
});

test('carousel lists every effect once, starting with no effect', () => {
  const items = carouselLenses();
  assert.equal(items.length, LENSES.length);
  assert.equal(items[0].id, 'none');
  assert.equal(new Set(items.map((l) => l.id)).size, items.length);
  const order = CATEGORIES.map((c) => c.id);
  for (let i = 1; i < items.length; i += 1) assert.ok(order.indexOf(items[i - 1].category) <= order.indexOf(items[i].category));
  assert.equal(trackingFor(findLens('none')), 'none');
  assert.equal(trackingFor(findLens('echo')), 'portrait');
  assert.equal(trackingFor(findLens('hexshades')), 'face');
  assert.equal(trackingFor(findLens('vangogh')), 'none');
  assert.equal(trackingFor(findLens('crown')), 'face');
  assert.ok(LENSES.filter((l) => l.fresh).length >= 16);
});
