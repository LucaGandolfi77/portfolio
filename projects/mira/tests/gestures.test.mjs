import test from 'node:test';
import assert from 'node:assert/strict';
import { classifySwipe, isTap, isDoubleTap, clampZoom, pinchZoom } from '../js/gestures.js';

test('classifySwipe reads the dominant direction of a quick drag', () => {
  assert.equal(classifySwipe(-120, 10, 200), 'left');
  assert.equal(classifySwipe(120, -8, 200), 'right');
  assert.equal(classifySwipe(5, -140, 250), 'up');
  assert.equal(classifySwipe(0, 90, 250), 'down');
});

test('classifySwipe ignores short, slow or diagonal drags', () => {
  assert.equal(classifySwipe(20, 0, 100), null);
  assert.equal(classifySwipe(200, 0, 900), null);
  assert.equal(classifySwipe(100, 95, 200), null);
  assert.equal(classifySwipe(100, 0, NaN), null);
});

test('taps and double taps', () => {
  assert.equal(isTap(3, 4, 120), true);
  assert.equal(isTap(30, 0, 120), false);
  assert.equal(isTap(0, 0, 500), false);
  assert.equal(isDoubleTap({ x: 10, y: 10, t: 0 }, { x: 20, y: 14, t: 250 }), true);
  assert.equal(isDoubleTap({ x: 10, y: 10, t: 0 }, { x: 10, y: 10, t: 600 }), false);
  assert.equal(isDoubleTap({ x: 10, y: 10, t: 0 }, { x: 200, y: 10, t: 100 }), false);
  assert.equal(isDoubleTap(null, { x: 0, y: 0, t: 0 }), false);
});

test('zoom stays between 1x and 4x', () => {
  assert.equal(clampZoom(0.2), 1);
  assert.equal(clampZoom(9), 4);
  assert.equal(clampZoom('x'), 1);
  assert.equal(pinchZoom(1, 100, 200), 2);
  assert.equal(pinchZoom(2, 100, 10), 1);
  assert.equal(pinchZoom(3, 0, 50), 3);
});
