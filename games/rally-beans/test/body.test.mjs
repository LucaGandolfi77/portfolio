import test from 'node:test';
import assert from 'node:assert/strict';
import { toFrame } from '../js/body.js';

const lm = (over = {}) => {
  const a = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  // unmirrored camera frame: the player's RIGHT shoulder is at the smaller x
  a[11] = { x: 0.6, y: 0.4, visibility: 1 };   // left shoulder
  a[12] = { x: 0.4, y: 0.4, visibility: 1 };   // right shoulder
  a[0] = { x: 0.5, y: 0.25, visibility: 1 };   // nose
  a[16] = { x: 0.3, y: 0.4, visibility: 1 };   // right wrist, one shoulder width out to the player's right
  a[15] = { x: 0.8, y: 0.7, visibility: 1 };   // left wrist, low
  a[23] = { x: 0.58, y: 0.8, visibility: 1 }; a[24] = { x: 0.42, y: 0.8, visibility: 1 };
  return Object.assign(a, over);
};

test('origin is the shoulder midpoint and the unit is the shoulder width (square image)', () => {
  const f = toFrame(lm(), 1, 100);
  assert.ok(Math.abs(f.sw - 0.2) < 1e-9);
  assert.ok(Math.abs(f.wrist.R.x - 1) < 1e-9, 'right wrist is 1 shoulder width to the right: ' + f.wrist.R.x);
  assert.ok(Math.abs(f.wrist.R.y) < 1e-9, 'at shoulder height');
  assert.ok(f.wrist.L.x < 0 && f.wrist.L.y < 0, 'left wrist is to the left and lower');
  assert.ok(f.nose.y > 0.5, 'the nose is above the shoulders (y up)');
});

test('distance from the camera does not change the body coordinates', () => {
  const far = toFrame(lm(), 1, 0);
  const a = lm();
  // everything scaled around the centre: the player is 1.5x closer
  const near = toFrame(a.map((p) => ({ ...p, x: 0.5 + (p.x - 0.5) * 1.5, y: 0.5 + (p.y - 0.5) * 1.5 })), 1, 0);
  assert.ok(Math.abs(far.wrist.R.x - near.wrist.R.x) < 1e-9);
  assert.ok(near.sw > far.sw);
});

test('aspect ratio is applied so a wide frame does not stretch the x axis', () => {
  const sq = toFrame(lm(), 1, 0);
  const wide = toFrame(lm().map((p) => ({ ...p, x: 0.5 + (p.x - 0.5) / (16 / 9) })), 16 / 9, 0);
  assert.ok(Math.abs(sq.wrist.R.x - wide.wrist.R.x) < 1e-9);
});

test('returns null when the shoulders are not visible', () => {
  assert.equal(toFrame(lm({ 11: { x: 0.6, y: 0.4, visibility: 0.2 } }), 1, 0), null);
  assert.equal(toFrame(null, 1, 0), null);
  assert.equal(toFrame(lm({ 11: { x: 0.5, y: 0.4, visibility: 1 }, 12: { x: 0.5, y: 0.4, visibility: 1 } }), 1, 0), null);
});

test('hips flag follows hip visibility', () => {
  assert.equal(toFrame(lm(), 1, 0).hips, true);
  assert.equal(toFrame(lm({ 23: { x: 0.5, y: 0.8, visibility: 0.1 } }), 1, 0).hips, false);
});
