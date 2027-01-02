import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorld, seeded } from './helpers.mjs';
import { Ride } from '../js/sim/ride.js';
import { Watch, FINES } from '../js/sim/watch.js';
import { PLACES } from '../js/data/places.js';
const world = loadWorld(), DT = 1 / 30, car = (x, z, h = 0) => { const b = new Ride(world, { x, z, h }, 'foot'); b.board('small', { x, z, h }, [1, 1, 1]); return b; };
const go = (W, b, secs, each = () => {}, off = false) => { const ev = []; for (let t = 0; t < secs; t += DT) { world.obstacles = []; each(t); W.update(DT, b, [], off); b.events.length = 0; ev.push(...W.ev.splice(0)); if (ev.some((e) => e.t === 'fine' || e.t === 'lost')) return { ev, t }; } return { ev, t: secs }; };
test('driving normally or walking, nobody comes', () => { const W = new Watch(world, seeded(2)), b = car(-8, 12); go(W, b, 30, () => { b.v = 13.5; }); assert.equal(W.level, 0); assert.equal(W.units.length, 0); b.ride('jet'); go(W, b, 20, () => { b.v = 15; }); assert.equal(W.heat, 0); });
test('speeding, bumps into cars and people made to jump add up, and calm down again', () => {
  const W = new Watch(world, seeded(2)), b = car(-8, 12), one = { hop: 0.5 }; go(W, b, 2, () => { b.v = 22; }); const a = W.heat; assert.ok(a > 0.2 && a < 1); b.v = 8; b.events.push({ t: 'crash', k: 4, f: 5 }); W.update(DT, b); b.events.length = 0; assert.ok(W.heat > a + 0.5); const c = W.heat; W.update(DT, b, [one]); W.update(DT, b, [one]); assert.ok(Math.abs(W.heat - c - 0.22) < 0.01, 'the same person counts once'); W.clear(); W.heat = 0.9; b.v = 5; go(W, b, 25); assert.equal(W.heat, 0);
});
test('who stops is reached and fined, from every starting place', () => {
  const bad = []; for (const [i, p] of PLACES.entries()) for (const level of [1, 3]) { const e = world.nearestEdge(p.x, p.z, (e) => /residential|tertiary|secondary|unclassified|primary|living/.test(e.r.k)) || p, b = car(e.x, e.z), W = new Watch(world, seeded(i * 7 + level)); W.heat = level + 0.1; const r = go(W, b, 120), f = r.ev.find((v) => v.t === 'fine'); if (!f) { bad.push(p.id + level); continue; } assert.equal(f.sum, FINES[level]); assert.equal(W.level, 0); for (const u of W.units) assert.ok(u.away && Math.hypot(u.b.x - b.x, u.b.z - b.z) > 2.5, 'they stop beside, not on top'); go(W, b, 60); assert.ok(W.units.length <= 1, `${p.id}: ${W.units.length} still around`); }
  assert.deepEqual(bad, []);
});
test('who gets out of sight is left alone', () => { const W = new Watch(world, seeded(5)), b = car(-8, 12); W.heat = 1.2; go(W, b, 3, () => { b.v = 5; }); assert.ok(W.units.length); b.x = -900; b.z = -330; W.met = true; const r = go(W, b, 40, () => { b.v = 3; }); assert.ok(r.ev.some((e) => e.t === 'lost')); assert.equal(W.heat, 0); });
test('out of sight, going fast does not keep the chase alive', () => { const W = new Watch(world, seeded(5)), b = car(-8, 12); W.heat = 1.2; go(W, b, 3, () => { b.v = 5; }); b.x = -900; b.z = -330; W.met = true; const r = go(W, b, 40, () => { b.v = 24; }); assert.ok(r.ev.some((e) => e.t === 'lost')); });
test('during a race, or with the wardens off, nothing happens', () => { const W = new Watch(world, seeded(5)), b = car(-8, 12); W.heat = 2.5; go(W, b, 5, () => { b.v = 25; }, true); assert.equal(W.heat, 0); assert.equal(W.units.length, 0); });
