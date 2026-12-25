import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorld, seeded } from './helpers.mjs';
import { Ride } from '../js/sim/ride.js';
import { AutoRide } from '../js/sim/auto.js';
import { PLACES } from '../js/data/places.js';
const world = loadWorld();
for (const s of PLACES) test(`auto-ride wanders five minutes from "${s.id}" without getting stuck`, () => {
  const b = new Ride(world, s), a = new AutoRide(world, seeded(3)); assert.ok(a.join(b)); let still = 0;
  for (let i = 0; i < 300 * 30; i++) { b.update(1 / 30, a.drive(b, { dt: 1 / 30 })); still = Math.abs(b.v) < 0.3 ? still + 1 : 0; assert.ok(still < 30 * 14, `stuck at ${b.x.toFixed(0)},${b.z.toFixed(0)}`); }
  assert.ok(b.dist > 450, `${b.dist.toFixed(0)} m, at ${b.x.toFixed(0)},${b.z.toFixed(0)}`);
});
