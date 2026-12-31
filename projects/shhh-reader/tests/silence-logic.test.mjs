import test from 'node:test';
import assert from 'node:assert/strict';
import SilenceModule from '../js/silence-logic.js';

const S = SilenceModule.default || SilenceModule;

test('clamp and smoothing helpers stay finite and bounded', () => {
  assert.equal(S.clamp(5, 0, 3), 3);
  assert.equal(S.clamp(-2, 0, 3), 0);
  assert.equal(S.smoothLevel(-60, -20, 0.85), -20);
  assert.equal(S.smoothLevel(-20, -40, 0.85), -23);
  assert.equal(S.smoothLevel(NaN, -30, 0.85), -30);
});

test('dbToNorm and computeFadeOpacity map the meter range', () => {
  assert.equal(S.dbToNorm(-55), 0);
  assert.equal(S.dbToNorm(-5), 1);
  assert.equal(S.dbToNorm(-30), 0.5);
  assert.equal(S.dbToNorm(-90), 0);
  assert.equal(S.computeFadeOpacity(-40, -40, -15), 1);
  assert.equal(S.computeFadeOpacity(-15, -40, -15), 0);
  assert.equal(S.computeFadeOpacity(-27.5, -40, -15), 0.5);
  assert.equal(S.computeFadeOpacity(-10, -40, -40), 1);
});

test('calibrate suggests the 75th percentile plus margin, clamped', () => {
  assert.equal(S.calibrate([], 8), -20);
  const levels = Array.from({ length: 40 }, (_, i) => -50 + i);
  // 75th percentile index = floor(40 * .75) = 30 -> -20 + 8 = -12
  assert.equal(S.calibrate(levels, 8), -12);
  assert.equal(S.calibrate([-60, -55, -52], 8), -44);
  assert.equal(S.calibrate([-10, -5, -2], 20), -5);
  // ignores non-finite entries: [-40, -30] -> 75th percentile is -30 + 5
  assert.equal(S.calibrate([-40, NaN, -30, null, undefined], 5), -25);
});

test('threshold mode raises the veil immediately and clears after hysteresis + grace', () => {
  const engine = new S.SilenceEngine({ mode: 'threshold', threshold: -20, hysteresis: 3, gracePeriod: 1.5 });
  let r = engine.update(-40, 0);
  assert.equal(r.overlay, false);
  assert.equal(r.state, 'quiet');
  assert.equal(r.opacity, 1);

  // Above threshold -> instantaneous veil
  r = engine.update(-12, 1000);
  assert.equal(r.overlay, true);
  assert.equal(r.state, 'loud');
  assert.equal(r.veil, 1);

  // In the hysteresis band: still veiled, grace cancelled
  r = engine.update(-22, 1500);
  assert.equal(r.overlay, true);
  assert.equal(r.state, 'warn');
  assert.equal(r.graceRemaining, 0);

  // Below threshold - hysteresis: overlay stays during grace
  r = engine.update(-30, 2000);
  assert.equal(r.overlay, true);
  assert.equal(r.graceRemaining, 1500);
  r = engine.update(-30, 3000);
  assert.equal(r.overlay, true);
  assert.ok(r.graceRemaining > 0);

  // After grace, clear
  r = engine.update(-30, 3600);
  assert.equal(r.overlay, false);
  assert.equal(r.graceRemaining, 0);
  assert.equal(r.state, 'quiet');

  // Hysteresis band without active overlay does not trigger it
  r = engine.update(-22, 4000);
  assert.equal(r.overlay, false);
  assert.equal(r.state, 'warn');
});

test('fade mode is continuous and never uses the hard overlay', () => {
  const engine = new S.SilenceEngine({ mode: 'fade', floor: -40, ceiling: -15, threshold: -20 });
  let r = engine.update(-10, 0);
  assert.equal(r.mode, 'fade');
  assert.equal(r.overlay, false);
  assert.equal(r.opacity, 0);
  assert.equal(r.veil, 1);

  r = engine.update(-40, 1000);
  assert.equal(r.opacity, 1);
  assert.equal(r.veil, 0);
  assert.equal(r.state, 'quiet');

  r = engine.update(-27.5, 2000);
  assert.ok(Math.abs(r.opacity - 0.5) < 1e-9);
  assert.ok(Math.abs(r.veil - 0.5) < 1e-9);
  assert.equal(r.state, 'warn');

  // Even above threshold, fade keeps a gradual veil
  r = engine.update(-18, 3000);
  assert.equal(r.overlay, false);
  assert.equal(r.state, 'loud');
  assert.ok(r.veil > 0 && r.veil < 1);
});

test('configure switches mode and resets overlay/grace when entering fade', () => {
  const engine = new S.SilenceEngine({ mode: 'threshold', threshold: -20 });
  engine.update(-5, 0);
  assert.equal(engine.overlay, true);
  engine.configure({ mode: 'fade' });
  assert.equal(engine.overlay, false);
  assert.equal(engine.graceUntil, 0);
  const r = engine.update(-60, 1000);
  assert.equal(r.mode, 'fade');
  assert.equal(r.opacity, 1);
  engine.configure({ mode: 'threshold', threshold: -15 });
  const r2 = engine.update(-60, 2000);
  assert.equal(r2.mode, 'threshold');
  assert.equal(r2.overlay, false);
});
