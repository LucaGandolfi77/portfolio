import test from 'node:test';
import assert from 'node:assert/strict';
import { Life } from '../js/sim/life.js';
import { furnish } from '../js/sim/furnish.js';
import { loadWorld, seeded } from './helpers.mjs';
const w = loadWorld(), set = furnish(w);
test('furniture stands on the street side, not in houses, and is the same every time', () => {
  let bad = 0, n = 0; for (const [k, l] of Object.entries(set.things)) for (const o of l) { if (['laundry', 'lantern', 'planter', 'cat'].includes(k)) continue; n++; if ([[1.5, 1.5], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5]].every(([a, b]) => w.roofAt(o.x + a, o.z + b) > 1.5)) bad++; } assert.ok(n > 1000 && bad / n < 0.01, `${bad}/${n}`);
  const again = furnish(loadWorld()); assert.deepEqual(again.things.bench.slice(0, 20), set.things.bench.slice(0, 20));
});
test('people, bicycles and cars keep moving, stay outside and never sit on the rider', () => {
  const l = new Life(w, set.seats, seeded(5)); l.mood({ hour: 'morning', season: 'spring', weather: 'clear' }); let inside = 0, all = 0, close = 9; for (const me of [{ x: -300, z: 5, v: 0 }, { x: -140, z: -38, v: 0 }, { x: 180, z: -90, v: 0 }]) { l.a = []; l.full = false; for (let i = 0; i < 60 * 25; i++) { l.update(1 / 60, me); if (i % 30) continue; for (const a of l.a) { assert.ok(Number.isFinite(a.x + a.z + a.h + a.v)); all++; if ([[1, 1], [-1, -1], [1, -1], [-1, 1]].every(([p, q]) => w.roofAt(a.x + p, a.z + q) > 1.5)) inside++; if (a.kind === 'car') close = Math.min(close, Math.hypot(a.x - me.x, a.z - me.z)); } } }
  assert.ok(all > 1500); assert.ok(inside / all < 0.015, `${inside}/${all}`); assert.ok(close > 1.1, `a car came ${close} m near`);
});
test('the hour and the weather change how many are about', () => {
  const n = (m) => { const l = new Life(w, set.seats, seeded(2)); l.mood(m); l.update(0.1, { x: -140, z: -38, v: 0 }); return l.a.length + l.sit.length; }; assert.ok(n({ hour: 'golden', season: 'summer', weather: 'clear' }) > 2 * n({ hour: 'night', season: 'winter', weather: 'rain' }));
});
test('a train passes', () => { const l = new Life(w, set.seats, seeded(3)); l.mood({}); let near = 1e9; for (let i = 0; i < 30 * 110; i++) { l.update(1 / 30, { x: 180, z: -100, v: 0 }); if (l.train) near = Math.min(near, l.train.near); } assert.ok(near < 90, near); });
