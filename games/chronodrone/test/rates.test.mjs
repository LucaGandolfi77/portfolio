import test from 'node:test';
import assert from 'node:assert/strict';
import { rate, PRESETS } from '../src/sim/rates.js';

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);
const r = { rc: 1, sup: 0.7, expo: 0 };

test('matches the reference formula at sample points', () => {
  near(rate(0, r), 0);
  near(rate(0.5, r), 200 * 0.5 / (1 - 0.35));
  near(rate(1, r), 200 / 0.3);
  near(rate(0.5, { rc: 1, sup: 0, expo: 0.4 }), 200 * (0.5 * 0.125 * 0.4 + 0.5 * 0.6));
  near(rate(1, { rc: 2.2, sup: 0, expo: 0 }), 200 * (2.2 + 14.54 * 0.2));
});

test('is odd, clamped and rising for every preset', () => {
  for (const p of Object.values(PRESETS)) {
    near(rate(-0.7, p), -rate(0.7, p));
    near(rate(3, p), rate(1, p));
    for (let x = 0; x < 1; x += 0.05) assert.ok(rate(x + 0.05, p) > rate(x, p));
  }
});
