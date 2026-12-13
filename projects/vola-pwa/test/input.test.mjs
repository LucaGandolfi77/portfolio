import test from 'node:test';
import assert from 'node:assert/strict';
import { poseToTargets, keysToTargets, stickToTargets, Controller, POSE_FRESH, LS, RS, LW, RW } from '../js/core/control.js';

const lm = (over = {}) => {
  const a = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  Object.assign(a[LS], { x: 0.6, y: 0.5 }); Object.assign(a[RS], { x: 0.4, y: 0.5 });      // the subject's left shoulder is on the image's right
  Object.assign(a[LW], { x: 0.7, y: 0.5 }); Object.assign(a[RW], { x: 0.3, y: 0.5 });      // T pose: wrists level with the shoulders
  for (const [k, v] of Object.entries(over)) Object.assign(a[k], v);
  return a;
};
const T = () => ({ climb: 0, yaw: 0, roll: 0, dive: false });

test('pose: arms level = neutral, arms up = climb, arms down = descend', () => {
  const o = T(); assert.equal(poseToTargets(lm(), {}, o), 2);
  assert.ok(Math.abs(o.climb) < 1e-9 && Math.abs(o.roll) < 1e-9 && !o.dive);
  poseToTargets(lm({ [LW]: { y: 0.2 }, [RW]: { y: 0.2 } }), {}, o); assert.ok(o.climb > 0.7);
  poseToTargets(lm({ [LW]: { y: 0.8 }, [RW]: { y: 0.8 } }), {}, o); assert.ok(o.climb < -0.7);
});

test('pose: one arm down banks towards the lowered arm as seen in the mirror; the options invert the axes', () => {
  const o = T();
  poseToTargets(lm({ [LW]: { y: 0.8 } }), {}, o);      // left arm (image right, screen right after mirroring) lowered
  const right = o.roll;
  poseToTargets(lm({ [RW]: { y: 0.8 } }), {}, o); const left = o.roll;
  assert.ok(right * left < 0, 'opposite signs ' + right + ' ' + left);
  poseToTargets(lm({ [LW]: { y: 0.8 } }), { invRoll: true }, o); assert.ok(o.roll * right < 0, 'inverted');
  poseToTargets(lm({ [LW]: { y: 0.2 }, [RW]: { y: 0.2 } }), { invClimb: true }, o); assert.ok(o.climb < -0.7);
});

test('pose: arms spread to one side steer, wrists close together dive', () => {
  const o = T();
  poseToTargets(lm({ [LW]: { x: 0.45 }, [RW]: { x: 0.25 } }), {}, o); const a = o.yaw;
  poseToTargets(lm({ [LW]: { x: 0.75 }, [RW]: { x: 0.55 } }), {}, o); const b = o.yaw;
  assert.ok(a * b < 0 && Math.abs(a) > 0.3 && Math.abs(b) > 0.3, `${a} ${b}`);
  poseToTargets(lm({ [LW]: { x: 0.52, y: 0.5 }, [RW]: { x: 0.48, y: 0.5 } }), {}, o); assert.equal(o.dive, true);
  poseToTargets(lm(), {}, o); assert.equal(o.dive, false);
});

test('pose: low-visibility wrists are ignored, no pose gives zero arms, sensitivity scales', () => {
  const o = T();
  assert.equal(poseToTargets(lm({ [LW]: { visibility: 0.1 } }), {}, o), 1);
  assert.equal(poseToTargets(lm({ [LW]: { visibility: 0.1 }, [RW]: { visibility: 0.1 } }), {}, o), 0);
  assert.equal(poseToTargets(null, {}, o), 0); assert.equal(o.climb, 0);
  poseToTargets(lm({ [LW]: { y: 0.4 }, [RW]: { y: 0.4 } }), { sensitivity: 1 }, o); const base = o.climb;
  poseToTargets(lm({ [LW]: { y: 0.4 }, [RW]: { y: 0.4 } }), { sensitivity: 0.5 }, o); assert.ok(Math.abs(o.climb - base / 2) < 1e-9);
});

test('keyboard: arrows and WASD, banking with the turn, space dives, options invert', () => {
  const o = T();
  assert.equal(keysToTargets(new Set(), {}, o), 0);
  keysToTargets(new Set(['ArrowUp', 'ArrowRight']), {}, o); assert.equal(o.climb, 1); assert.equal(o.yaw, 1); assert.ok(o.roll > 0.8);
  keysToTargets(new Set(['KeyS', 'KeyA']), {}, o); assert.equal(o.climb, -1); assert.equal(o.yaw, -1); assert.ok(o.roll < -0.8);
  keysToTargets(new Set(['ArrowUp', 'ArrowDown']), {}, o); assert.equal(o.climb, 0, 'opposite keys cancel');
  keysToTargets(new Set(['Space']), {}, o); assert.equal(o.dive, true);
  keysToTargets(new Set(['ArrowUp', 'ArrowRight']), { invClimb: true, invYaw: true }, o); assert.equal(o.climb, -1); assert.equal(o.yaw, -1);
});

test('finger stick: dead zone, up = climb, right = yaw+, clamped, dive button', () => {
  const o = T();
  stickToTargets(2, 2, 100, false, {}, o); assert.equal(o.climb, 0); assert.equal(o.yaw, 0);
  stickToTargets(0, -100, 100, false, {}, o); assert.equal(o.climb, 1);
  stickToTargets(0, 100, 100, false, {}, o); assert.equal(o.climb, -1);
  stickToTargets(300, 0, 100, true, {}, o); assert.equal(o.yaw, 1); assert.equal(o.dive, true); assert.ok(o.roll > 0.8);
  stickToTargets(50, 0, 100, false, { sensitivity: 0.5 }, o); assert.ok(o.yaw > 0 && o.yaw < 0.4);
});

test('Controller: smooths, prefers pose over finger over keys, and a lost pose eases back to level', () => {
  const c = new Controller();
  c.setKeys({ climb: 1, yaw: 0, roll: 0, dive: false }, true);
  for (let i = 0; i < 60; i++) c.update(1 / 60);
  assert.ok(c.climb > 0.95 && c.source === 'keys');
  c.setStick({ climb: -1, yaw: 0, roll: 0, dive: false }, true); c.update(1 / 60); assert.equal(c.source, 'touch');
  c.setPose({ climb: 0.5, yaw: 0, roll: 0, dive: true }, 2); c.update(1 / 60); assert.equal(c.source, 'pose'); assert.equal(c.dive, true); assert.equal(c.arms, 2);
  // pose stops arriving: after POSE_FRESH seconds the controller falls back to the next source and arms reads 0
  for (let i = 0; i < Math.ceil((POSE_FRESH + 0.2) * 60); i++) c.update(1 / 60);
  assert.equal(c.arms, 0); assert.equal(c.source, 'touch');
  c.setStick({ climb: 0, yaw: 0, roll: 0, dive: false }, false); c.setKeys({ climb: 0, yaw: 0, roll: 0, dive: false }, false);
  for (let i = 0; i < 240; i++) c.update(1 / 60);
  assert.ok(Math.abs(c.climb) < 0.01 && c.source === 'none', 'levels out');
  c.setPose({ climb: 1, yaw: 1, roll: 1, dive: true }, 0); c.update(1 / 60); assert.equal(c.source, 'none', 'zero arms do not count as a pose');
  c.reset(); assert.equal(c.climb, 0);
});
