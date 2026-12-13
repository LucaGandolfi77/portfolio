import test from 'node:test';
import assert from 'node:assert/strict';
import { terrainH, groundY, WATER_Y, WORLD_R, MAX_Y } from '../js/core/terrain.js';
import { createBird, resetBird, stepBird, addStamina, difficulty, levelFor, TUNING } from '../js/core/flight.js';
import { createCourse, resetCourse, updateCourse, targetRing, RING_R, AHEAD } from '../js/core/course.js';
import { createThermals, thermalAt, THERMAL_R } from '../js/core/thermals.js';
import { createRun, collectRing, missRing, tickRun, medalFor, COMBO_WINDOW, COMBO_CAP } from '../js/core/score.js';
import { mulberry32, wrapAngle } from '../js/core/util.js';

const LEVEL = { climb: 0, yaw: 0, roll: 0, dive: false };
const sim = (b, c, secs, env = {}) => { let ev = null; for (let i = 0; i < secs * 60 && !ev; i++) ev = stepBird(b, c, 1 / 60, { d: 0, grace: 0, ...env }); return ev; };

test('terrain is deterministic, finite and has sea and mountains', () => {
  assert.equal(terrainH(10, 20), terrainH(10, 20));
  let lo = Infinity, hi = -Infinity;
  for (let x = -1100; x <= 1100; x += 55) for (let z = -1100; z <= 1100; z += 55) { const h = terrainH(x, z); assert.ok(Number.isFinite(h)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  assert.ok(lo < WATER_Y, 'some sea ' + lo);
  assert.ok(hi > 80 && hi < MAX_Y - 20, 'mountains stay under the ceiling ' + hi);
  assert.ok(groundY(0, 0) >= WATER_Y);
});

test('level flight keeps altitude, and speed settles on cruise', () => {
  const b = createBird();
  assert.equal(sim(b, LEVEL, 10), null);
  assert.ok(Math.abs(b.y - TUNING.spawnY) < 1, 'y ' + b.y);
  assert.ok(Math.abs(b.speed - (TUNING.cruise + 4)) < 0.2, 'speed ' + b.speed);
  assert.ok(b.z > 150 && Math.abs(b.x) < 1e-6, 'flies +z');
});

test('climb gains height, dive is faster and loses it', () => {
  const up = createBird(); sim(up, { ...LEVEL, climb: 1 }, 4);
  assert.ok(up.y > TUNING.spawnY + 30, 'climb ' + up.y);
  const dv = createBird(); sim(dv, { ...LEVEL, dive: true }, 2);
  assert.ok(dv.speed > 35 && dv.y < TUNING.spawnY - 30, `dive speed ${dv.speed} y ${dv.y}`);
});

test('steering: right input turns to the right of the screen (yaw decreases), left the opposite, and banking follows', () => {
  const r = createBird(); sim(r, { ...LEVEL, yaw: 1, roll: 0.9 }, 0.8);
  const l = createBird(); sim(l, { ...LEVEL, yaw: -1, roll: -0.9 }, 0.8);
  assert.ok(r.yaw < -0.4 && l.yaw > 0.4, `${r.yaw} ${l.yaw}`);
  assert.ok(r.x < 0 && l.x > 0, 'right of a bird heading +z is -x');
  assert.ok(r.roll > 0.3 && l.roll < -0.3);
});

test('touching the ground crashes, but not during the take-off grace period', () => {
  const g = createBird(); g.y = 1; g.x = 0; g.z = 0;
  const first = stepBird(g, LEVEL, 1 / 60, { d: 0, grace: 2 });
  assert.equal(first, null, 'immune in grace');
  const b = createBird(); b.y = groundY(0, 0) + 0.5;
  assert.equal(stepBird(b, LEVEL, 1 / 60, { d: 0, grace: 0 }), 'crash');
  assert.equal(b.crashed, true);
  const dive = createBird(); assert.equal(sim(dive, { ...LEVEL, dive: true }, 20), 'crash', 'a long dive ends on the ground');
});

test('stamina drains, thermals and rings give it back, exhaustion makes you glide down', () => {
  const b = createBird(); sim(b, LEVEL, 20);
  assert.ok(b.stamina < 90 && b.stamina > 60, 'drain ' + b.stamina);
  const h = createBird(); h.stamina = 20; sim(h, LEVEL, 5, { regen: 14 });
  assert.ok(h.stamina > 70, 'regen ' + h.stamina);
  const e = createBird(); e.stamina = 0; const y0 = e.y; sim(e, LEVEL, 3);
  assert.ok(e.exhausted && e.y < y0 - 10 && e.speed < 14, `exhausted y ${e.y} speed ${e.speed}`);
  addStamina(e, 40); assert.equal(e.exhausted, false);
  const t = createBird(); const y1 = t.y; sim(t, LEVEL, 2, { lift: 8 }); assert.ok(t.y > y1 + 12, 'thermal lift ' + t.y);
});

test('the edge of the world steers you back and the ceiling holds', () => {
  const b = createBird(); b.x = 0; b.z = WORLD_R * 0.97; b.yaw = 0;               // flying straight out
  sim(b, LEVEL, 25);
  assert.ok(Math.hypot(b.x, b.z) < WORLD_R * 1.02, 'stays in ' + Math.hypot(b.x, b.z));
  const c = createBird(); c.y = MAX_Y - 5; sim(c, { ...LEVEL, climb: 1 }, 6); assert.ok(c.y <= MAX_Y);
});

test('no NaN after a long random flight', () => {
  const rng = mulberry32(5), b = createBird(); const c = { climb: 0, yaw: 0, roll: 0, dive: false };
  for (let i = 0; i < 60 * 120; i++) {
    if (i % 40 === 0) { c.climb = rng() * 2 - 1; c.yaw = rng() * 2 - 1; c.roll = rng() * 2 - 1; c.dive = rng() < 0.15; }
    if (stepBird(b, c, 1 / 60, { d: 0.5, grace: 0 })) resetBird(b);
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'speed', 'stamina']) assert.ok(Number.isFinite(b[k]), k);
  }
});

test('difficulty and level curves are monotonic and capped', () => {
  let pd = -1, pl = 0;
  for (let r = 0; r <= 80; r++) { const d = difficulty(r), l = levelFor(r); assert.ok(d >= pd && l >= pl); pd = d; pl = l; }
  assert.equal(difficulty(1000), 1); assert.equal(levelFor(1000), 7); assert.equal(levelFor(0), 1); assert.equal(levelFor(6), 2);
});

test('course: deterministic per seed, always AHEAD rings generated, first ring is easy, rings stay inside the world and above the ground', () => {
  const a = createCourse(42), b = createCourse(42), c = createCourse(43);
  assert.deepEqual(a.pts.slice(0, 5).map((p) => [p.x, p.y, p.z]), b.pts.slice(0, 5).map((p) => [p.x, p.y, p.z]));
  assert.notDeepEqual(a.pts[3].x, c.pts[3].x);
  assert.ok(a.pts.length > a.next + AHEAD - 1);
  const r1 = a.pts[1]; assert.ok(Math.hypot(r1.x, r1.z - 70) < 1e-6, 'first ring 70 m ahead');
  updateCourse(a, 0, 95, 0, 0); // no throw
  for (let i = 0; i < 200; i++) { a.next = a.pts.length - 1; updateCourse(a, 0, 95, 0, 0); a.next++; }   // force a very long course
  for (const p of a.pts.slice(1)) {
    assert.ok(Math.hypot(p.x, p.z) < WORLD_R, 'in world');
    assert.ok(p.y >= groundY(p.x, p.z) + 8 && p.y <= MAX_Y, 'above ground ' + p.y);
  }
});

test('course: flying through the target collects it, passing far behind misses it, and the course never stalls', () => {
  const c = createCourse(9);
  const r = targetRing(c);
  let ev = updateCourse(c, r.x, r.y, r.z, 0);
  assert.equal(ev.length, 1); assert.equal(ev[0].type, 'got'); assert.equal(c.collected, 1); assert.equal(c.next, 2);
  const far = targetRing(c);
  ev = updateCourse(c, far.x, far.y + RING_R * far.scale * 1.7, far.z, 0);
  assert.equal(ev.length, 0, 'just outside the collider');
  // fly away backwards from the next ring
  ev = updateCourse(c, far.x - Math.sin(0) * 400, far.y, far.z - 400, 0);
  assert.ok(ev.some((e) => e.type === 'miss') || c.next > 2, 'miss recorded');
  assert.ok(c.pts.length > c.next + AHEAD - 1);
  resetCourse(c, 9); assert.equal(c.collected, 0); assert.equal(c.next, 1);
});

test('thermals: seeded, on dry land, spaced apart, lift peaks at the core and is zero outside', () => {
  const l = createThermals(77), l2 = createThermals(77);
  assert.deepEqual(l, l2); assert.ok(l.length >= 4);
  for (const t of l) { assert.ok(terrainH(t.x, t.z) > WATER_Y); assert.ok(Math.hypot(t.x, t.z) < WORLD_R); }
  const t = l[0], out = {};
  thermalAt(l, t.x, t.base + 40, t.z, out); const core = out.lift; assert.ok(core > 5 && out.regen > 8 && out.id === 0);
  thermalAt(l, t.x + THERMAL_R * 0.6, t.base + 40, t.z, out); assert.ok(out.lift < core && out.lift > 0);
  thermalAt(l, t.x + THERMAL_R + 5, t.base + 40, t.z, out); assert.equal(out.lift, 0); assert.equal(out.id, -1);
  thermalAt(l, t.x, t.top + 50, t.z, out); assert.equal(out.id, -1, 'above the column');
});

test('score: combo multiplies up to the cap, expires, resets on a miss; skimming adds a bonus; medals and levels', () => {
  const run = createRun();
  let r = collectRing(run, 80); assert.equal(r.points, 100); assert.equal(r.combo, 1);
  r = collectRing(run, 80); assert.equal(r.points, 200);
  for (let i = 0; i < 12; i++) r = collectRing(run, 80);
  assert.equal(r.points, 100 * COMBO_CAP);
  tickRun(run, COMBO_WINDOW + 0.1); assert.equal(run.combo, 0);
  r = collectRing(run, 5); assert.equal(r.points, 150); assert.ok(r.skim); assert.equal(run.skims, 1);
  missRing(run); assert.equal(run.combo, 0); assert.equal(run.missed, 1);
  const lv = createRun(); let up = 0; for (let i = 0; i < 12; i++) if (collectRing(lv, 80).levelUp) up++;
  assert.equal(up, 2); assert.equal(lv.level, 3);
  assert.equal(medalFor(5), null); assert.equal(medalFor(6).id, 'bronze'); assert.equal(medalFor(15).id, 'silver'); assert.equal(medalFor(99).id, 'gold');
});

test('util: wrapAngle and the seeded rng', () => {
  assert.ok(Math.abs(wrapAngle(7) - (7 - 2 * Math.PI)) < 1e-9);
  const a = mulberry32(1), b = mulberry32(1); assert.equal(a(), b());
});
