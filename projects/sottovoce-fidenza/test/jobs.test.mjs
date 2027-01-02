import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorld, seeded } from './helpers.mjs';
import { furnish } from '../js/sim/furnish.js';
import { Ride } from '../js/sim/ride.js';
import { Garage } from '../js/sim/drive.js';
import { pointAt } from '../js/sim/auto.js';
import { PLACES } from '../js/data/places.js';
import { Jobs, RACES, course, way } from '../js/sim/jobs.js';
const world = loadWorld(), garage = new Garage(world, furnish(world).things), DT = 1 / 30;
/** Somebody who follows the arrows and slows for bends and stops. */
function play(j, b, secs, pace = 1) {
  let t = 0; const seen = []; for (; t < secs && j.on && j.step !== 'done'; t += DT) {
    if (j.goal?.car && j.near < 3) { const c = garage.near(b.x, b.z, 4); if (c) garage.take(b, c); }
    let i = { brake: 1 }; if (j.goal && !j.wait) { const e = j.bearing(b), fast = b.k.car ? 11 : b.k.cruise, stop = j.step !== 'run', v = Math.abs(b.v); let want = Math.min(fast, stop ? Math.sqrt(2 * 2 * Math.max(0, j.near - 3)) : 99) * (Math.abs(e) > 0.5 ? 0.45 : 1); if (stop && j.near < j.goal.r - 1 && !j.goal.car) want = 0; want = Math.max(want, stop && j.near < j.goal.r - 1 && !j.goal.car ? 0 : 1.2); i = { steer: Math.max(-1, Math.min(1, e * 2)), pedal: v < want ? pace : 0, brake: v > want + 0.8 || want === 0 ? 0.8 : 0 }; }
    world.obstacles = []; const s = t % 4 < DT; if (s) { if (j.mark && Math.hypot(j.mark.x - b.x, j.mark.z - b.z) < 0.5 && !j.wait && j.goal) { j.skip = j.near < (j.was ?? 1e9) - 9 ? 5 : (j.skip || 0) + 5; j.was = j.near; const q = pointAt(j.path, j.s + j.skip);  b.place({ ...q, h: Math.atan2(q.dx, -q.dz) }); } j.mark = { x: b.x, z: b.z }; }
    b.update(DT, i); b.events.length = 0; j.update(DT, b); seen.push(...j.ev.splice(0).map((e) => e.t));
  } return { t, seen };
}
test('the way between two points starts and ends there, without gaps', () => {
  for (const a of PLACES) for (const c of PLACES) for (const car of [false, true]) { if (a === c) continue; const w = way(world, a, c, car), p = w.p; assert.ok(w.len >= Math.hypot(a.x - c.x, a.z - c.z) * 0.85, `${a.id}-${c.id}`); assert.ok(Math.hypot(p[0] - a.x, p[1] - a.z) < 45 && Math.hypot(p.at(-2) - c.x, p.at(-1) - c.z) < 45, `${a.id}-${c.id} ${car}`); for (const s of w.s) assert.ok(isFinite(s)); for (let d = 0; d < w.len; d += 10) { const q = pointAt(w, d); assert.ok(world.nearestEdge(q.x, q.z).d < 0.2, `${a.id}-${c.id} leaves the street at ${d}`); } }
});
test('races run along streets open to cars', () => { for (const r of RACES) { const c = course(world, r); assert.ok(c.line.len > 400 && c.line.len < 1400, `${r.id} ${c.line.len}`); assert.ok(!world.pushStatic({ x: c.start.x, z: c.start.z }, 1), `${r.id} starts against something`); for (let d = 0; d < c.line.len; d += 8) { const q = pointAt(c.line, d); assert.ok(world.nearestEdge(q.x, q.z, (e) => /residential|tertiary|secondary|primary|unclassified|living|service/.test(e.r.k))?.d < 0.5, `${r.id} at ${d}`); } } });
for (const mode of ['bike', 'moped']) test(`parcels by ${mode}: one pick-up, three doors, a fair pay`, () => { for (const [i, p] of PLACES.entries()) { const b = new Ride(world, p, mode), j = new Jobs(world, garage, seeded(i + 7)); j.start('post', b); const r = play(j, b, 900); assert.equal(j.step, 'done', `${p.id}: stuck at ${j.step} ${j.n}, ${Math.round(j.near)} m`); assert.deepEqual(r.seen, ['start', 'got', 'given', 'given', 'end']); assert.ok(j.pay >= 9 && j.pay <= 18); } });
test('a taxi ride begins by finding a car, and bumps cost the tip', () => { for (const [i, p] of PLACES.entries()) { const b = new Ride(world, p, 'foot'), j = new Jobs(world, garage, seeded(i + 31)); j.start('taxi', b); assert.ok(j.goal.car); const r = play(j, b, 900, 1.15); assert.equal(j.step, 'done', `${p.id}: stuck at ${j.step}, ${Math.round(j.near)} m`); assert.ok(j.done.tip >= 0 && j.done.tip <= 6 && j.pay >= 5); garage.leave(b); } });
test('races count down, pass every gate and give a medal', () => { for (const r of RACES) for (const mode of ['foot', 'bike', 'kick', 'moped', 'car']) { const c = course(world, r), b = new Ride(world, { x: c.start.x, z: c.start.z, h: 0 }, mode === 'car' ? 'bike' : mode), j = new Jobs(world, garage, seeded(3)); if (mode === 'car') b.board('small', c.start, 0xffffff); j.start(r.id, b); const s = play(j, b, 900, 1.3); assert.equal(j.step, 'done', `${r.id} ${mode}`); assert.equal(s.seen.filter((e) => e === 'gate').length, c.gates.length - 1); } });
test('changing vehicle halfway voids a race', () => { const c = course(world, RACES[0]), b = new Ride(world, c.start, 'bike'), j = new Jobs(world, garage); j.start(RACES[0].id, b); for (let t = 0; t < 5; t += DT) { b.update(DT, {}); j.update(DT, b); } assert.equal(j.step, 'run'); b.ride('moped'); j.update(DT, b); assert.equal(j.on, null); assert.ok(j.ev.some((e) => e.t === 'void')); });
