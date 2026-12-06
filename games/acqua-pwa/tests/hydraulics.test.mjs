import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../js/hydraulics.js');

const seg = (over) => Object.assign({
  slope: 0.15, health: 1, broken: false, stagn: 0, eros: 0, type: 'ground'
}, over || {});

test('capFactor peaks in the ideal band', () => {
  assert.equal(P.capFactor(seg({ slope: 0.15 })), 1);
  assert.equal(P.capFactor(seg({ slope: 0.02 })), 0.12);
  assert.equal(P.capFactor(seg({ slope: 0.06 })), 0.55);
  assert.equal(P.capFactor(seg({ slope: 0.45 })), 0.85);
  assert.ok(P.capFactor(seg({ slope: 0.9 })) < 0.85);
});

test('capFactor is cut by health, breakage and strain', () => {
  assert.equal(P.capFactor(seg({ health: 0.5 })), 0.5);
  assert.equal(P.capFactor(seg({ broken: true })), 0.1);
  assert.equal(P.capFactor(seg({ stagn: 1 })), 0.5);
  assert.equal(P.capFactor(seg({ eros: 0.5 })), 0.75);
  assert.equal(P.capFactor(null), 0);
});

test('computeFlow is zero without a channel and the weakest segment otherwise', () => {
  assert.equal(P.computeFlow([], {}), 0);
  assert.equal(P.computeFlow([seg()], { season: 2 }), 12);
  assert.equal(P.computeFlow([seg()], { season: 2, drought: true }), 6);
  const weak = P.computeFlow([seg(), seg({ slope: 0.02 }), seg()], { season: 2 });
  assert.ok(Math.abs(weak - 12 * 0.12) < 1e-9);
});

test('seasons scale the source and wrap', () => {
  assert.ok(P.seasonFactor(0) > P.seasonFactor(2));
  assert.ok(P.seasonFactor(1) < P.seasonFactor(2));
  assert.equal(P.seasonFactor(2), 1);
  assert.equal(P.seasonFactor(6), P.seasonFactor(2));
});

test('strain is per second and decays on a healthy slope', () => {
  const bad = seg({ slope: 0.02, stagn: 0 });
  P.tickStrain(bad, 1);
  assert.ok(Math.abs(bad.stagn - 0.12) < 1e-9);
  P.tickStrain(bad, 2);
  assert.ok(Math.abs(bad.stagn - 0.36) < 1e-9);

  const good = seg({ slope: 0.15, stagn: 0.5 });
  P.tickStrain(good, 1);
  assert.ok(Math.abs(good.stagn - 0.2) < 1e-9);

  const fast = seg({ slope: 0.9, eros: 0 });
  P.tickStrain(fast, 1);
  assert.ok(Math.abs(fast.eros - 0.09) < 1e-9);
});

test('health decays faster outside the safe band', () => {
  assert.equal(P.healthRate(seg()), 0.0022);
  assert.ok(P.healthRate(seg({ slope: 0.8 })) > 0.0022);
  assert.ok(P.healthRate(seg({ slope: 0.01 })) > 0.0022);
});

test('costs and score', () => {
  assert.equal(P.repairCost(100), 50);
  assert.equal(P.repairCost(0), 40);
  assert.equal(P.score(1000, 3), 160);
});
