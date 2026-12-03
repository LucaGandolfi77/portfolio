import test from 'node:test';
import assert from 'node:assert/strict';
import { OneEuro, LandmarkSmoother } from '../js/filters.js';

const noise = (() => { let s = 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 - 0.5; }; })();

test('removes jitter on a still signal', () => {
  const f = new OneEuro();
  let rawVar = 0, outVar = 0, n = 0;
  for (let i = 0; i < 300; i++) {
    const v = 0.5 + noise() * 0.02;
    const o = f.filter(v, i / 30);
    if (i > 30) { rawVar += (v - 0.5) ** 2; outVar += (o - 0.5) ** 2; n++; }
  }
  assert.ok(outVar / n < rawVar / n * 0.25, 'jitter is cut to a quarter or less');
});

test('follows a fast movement with little lag', () => {
  const f = new OneEuro();
  let last = 0;
  for (let i = 0; i <= 12; i++) last = f.filter(i * 0.1, i / 30);   // 3 units/second ramp
  assert.ok(Math.abs(last - 1.2) < 0.12, `lag ${(1.2 - last).toFixed(3)}`);
});

test('ignores a repeated or older timestamp instead of dividing by zero', () => {
  const f = new OneEuro();
  f.filter(1, 1); const v = f.filter(2, 1);
  assert.ok(Number.isFinite(v));
});

test('LandmarkSmoother smooths listed indices and leaves others untouched', () => {
  const sm = new LandmarkSmoother([1]);
  const lm = [{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5, visibility: 1 }, { x: 0.9, y: 0.9 }];
  sm.apply(lm, 0);
  const out = sm.apply([{ x: 0.1, y: 0.1 }, { x: 0.52, y: 0.5, visibility: 1 }, { x: 0.8, y: 0.9 }], 1 / 30);
  assert.ok(out[1].x > 0.5 && out[1].x < 0.52);
  assert.equal(out[2].x, 0.8);
  assert.equal(lm[1].x, 0.5, 'input is not mutated');
});

test('a landmark that disappears restarts its filter', () => {
  const sm = new LandmarkSmoother([1]);
  sm.apply([0, { x: 0.2, y: 0.2, visibility: 1 }], 0);
  sm.apply([0, { x: 0.9, y: 0.9, visibility: 0.1 }], 0.1);
  const out = sm.apply([0, { x: 0.8, y: 0.8, visibility: 1 }], 0.2);
  assert.equal(out[1].x, 0.8, 'no smoothing against the stale position');
});
