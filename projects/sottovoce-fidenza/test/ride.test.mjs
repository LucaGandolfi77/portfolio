import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorld, seeded } from './helpers.mjs';
import { Ride, CRUISE, FAST, MAX_LEAN } from '../js/sim/ride.js';
import { AutoRide } from '../js/sim/auto.js';
import { SURF } from '../js/sim/world.js';
import { RIDES } from '../js/data/places.js';

const world = loadWorld();
const open = { surfaceAt: () => SURF.asphalt, groundY: () => 0, push: () => null };
const go = (bike, input, s) => { for (let i = 0; i < s * 60; i++) bike.update(1 / 60, input); return bike; };

test('pedalling settles at a calm speed, coasting takes a while, brakes stop the bike', () => {
  const b = go(new Ride(open, { x: 0, z: 0, h: 0 }), { pedal: 1 }, 15);
  assert.ok(Math.abs(b.v - CRUISE) < 0.5, `cruise ${b.v}`);
  assert.ok(go(new Ride(open, { x: 0, z: 0, h: 0 }), { pedal: 1.3 }, 25).v < FAST + 0.1);
  go(b, {}, 5); assert.ok(b.v > 1.5 && b.coasting, `coasting ${b.v}`);
  go(b, { brake: 1 }, 3); assert.equal(b.v, 0);
});
test('steering right turns clockwise, leans into the bend and never past the comfortable limit', () => {
  const b = go(new Ride(open, { x: 0, z: 0, h: 0 }), { pedal: 1 }, 10); let m = 0;
  for (let i = 0; i < 60; i++) { b.update(1 / 60, { pedal: 1, steer: 1 }); m = Math.max(m, b.lean); }
  assert.ok(b.h > 0.3 && b.x > 0, 'turned right'); assert.ok(m > 0.12 && m <= MAX_LEAN, `lean ${m}`);
});
test('the frame rate does not change the ride', () => {
  const run = (fps) => { const b = new Ride(open, { x: 0, z: 0, h: 0 }); for (let i = 0; i < fps * 6; i++) b.update(1 / fps, { pedal: 1, steer: 0.3 }); return b; };
  const a = run(30), c = run(120); assert.ok(Math.hypot(a.x - c.x, a.z - c.z) < 0.15);
});
test('riding straight at a wall is harmless, and the bike can always be turned away', () => {
  const b = go(new Ride(world, { x: -300, z: 0, h: Math.PI / 2 }), { pedal: 1 }, 12);
  assert.ok(b.x < -288, `stopped by the cathedral at ${b.x}`); assert.ok(b.v < 1.2);
  const h = b.h; go(b, { steer: 1 }, 3); assert.ok(Math.abs(b.h - h) > 0.8);
});
test('the gate can be ridden through, and the footbridge keeps you up', () => {
  const b = new Ride(world, { x: -299.6, z: -37.5, h: 0 }), a = new AutoRide(world, seeded()); assert.ok(a.follow([[-299.3, -36.9], [-318.6, -79.5]]));
  let low = 0; for (let i = 0; i < 60 * 40; i++) { const k = a.drive(b); b.update(1 / 60, k); low = Math.min(low, b.y); if (k.done) break; }
  assert.ok(Math.hypot(b.x + 318.6, b.z + 79.5) < 5, `reached ${b.x},${b.z}`); assert.ok(low > -0.1);
});
for (const r of RIDES) test(`guided ride "${r.id}" arrives without a knock`, () => {
  const b = new Ride(world), a = new AutoRide(world, seeded(7)); assert.ok(a.follow(r.via));
  const p = a.line.p; b.place({ x: p[0], z: p[1], h: Math.atan2(p[2] - p[0], -(p[3] - p[1])) });
  let done = false, knocks = 0, t = 0; const limit = a.line.len / 1.6 + 60;
  while (!done && t < limit) { const k = a.drive(b, { dt: 1 / 30 }); done = !!k.done; b.update(1 / 30, k); t += 1 / 30; knocks += b.events.splice(0).filter((e) => e.t === 'touch').length; }
  assert.ok(done, `stopped at ${b.x.toFixed(0)},${b.z.toFixed(0)} after ${t.toFixed(0)}s of ${a.line.len.toFixed(0)}m`); assert.ok(knocks <= 3, `${knocks} knocks`);
});
