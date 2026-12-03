import test from 'node:test';
import assert from 'node:assert/strict';
import { leftStick, neutral, padSticks, rightStick } from '../src/input/sticks.js';

test('the throttle stays put in acro and springs in assist', () => {
  assert.equal(leftStick(0, -50, 100, 0.4, 'acro').throttle, 0.65);
  assert.equal(leftStick(0, 0, 100, 0.4, 'acro').throttle, 0.4);
  assert.equal(leftStick(0, 0, 100, 0.4, 'assist').throttle, 0.5);
  assert.equal(neutral('assist').throttle, 0.5);
  assert.equal(neutral('acro').throttle, 0);
});

test('thumb and pad up mean forward and more throttle', () => {
  assert.equal(rightStick(0, -100, 100).pitch, 1);
  assert.equal(rightStick(300, 0, 100).roll, 1);
  const pad = padSticks([0.02, -1, 0, -1]);
  assert.deepEqual([pad.yaw, pad.throttle, pad.pitch], [0, 1, 1]);
});
