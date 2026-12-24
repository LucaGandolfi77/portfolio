import test from 'node:test';
import assert from 'node:assert/strict';
import { tiltOf } from '../js/sim/tilt.js';
/* Holds a phone at a screen angle, leaning back, rolled right by `roll`, and asks what its sensors would say. */
function sensors(angle, back, roll) { const r = Math.PI / 180, R = roll * r, B = back * r, a = angle * r, sx = -Math.sin(R), sy = Math.cos(R) * Math.sin(B), sz = Math.cos(R) * Math.cos(B), x = sx * Math.cos(a) - sy * -Math.sin(a), y = -sx * Math.sin(a) + sy * Math.cos(a); return [Math.asin(y) / r, Math.atan2(-x, sz) / r]; }
test('leaning the phone right steers right, in portrait and both landscapes, at any slope', () => {
  for (const angle of [0, 90, -90, 270, 180]) for (const back of [15, 45, 70, 89, 100]) for (const roll of [-25, -8, 0, 8, 25]) { const [b, g] = sensors(angle, back, roll), t = tiltOf(b, g, angle); assert.ok(Math.abs(t - roll) < 0.5, `angle ${angle} back ${back} roll ${roll} -> ${t.toFixed(1)}`); }
});
