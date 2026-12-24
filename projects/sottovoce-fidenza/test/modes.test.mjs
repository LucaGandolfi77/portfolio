import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Ride } from '../js/sim/ride.js';
import { AutoRide } from '../js/sim/auto.js';
import { MODES, ORDER } from '../js/sim/modes.js';
import { RIDES } from '../js/data/places.js';
import { readVenues, atDoor } from '../js/data/venues.js';
import { parse } from '../js/render/models.js';
import { loadWorld, seeded } from './helpers.mjs';
const w = loadWorld(), DT = 1 / 60, run = (b, s, i) => { for (let k = 0; k < s * 60; k++) b.update(DT, typeof i === 'function' ? i(b, k) : i); return b; };
const OPEN = { x: -1159, z: -445, h: -1.0 };
const inHouse = (x, z) => w.town.b.some((b) => { if (b[9] === 'porta') return false; const p = b[6]; if (Math.abs(p[0] / 10 - x) > 120 || Math.abs(p[1] / 10 - z) > 120) return false; let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] / 10 > z) !== (p[j + 1] / 10 > z) && x < (p[j] - p[i]) / 10 * (z - p[i + 1] / 10) / ((p[j + 1] - p[i + 1]) / 10) + p[i] / 10) c = !c; return c; });
test('people face the way they walk', () => {
  const m = parse(new Uint8Array(inflateRawSync(readFileSync(new URL('../models/people.svm', import.meta.url))))); for (const k of ['man', 'woman', 'elder', 'girl']) { let toe = 0, heel = 0, eye = 0; const p = m[k].pos, c = m[k].col; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] < 0.06) { toe = Math.min(toe, p[i + 2]); heel = Math.max(heel, p[i + 2]); } if (p[i + 1] > 1.6 && p[i + 1] < 1.66 && c[i / 3 * 4] > 220 && c[i / 3 * 4 + 2] > 200) eye += p[i + 2]; } assert.ok(-toe > heel * 1.5, `${k}: toes ${toe}, heels ${heel}`); assert.ok(eye < 0, `${k}: the eyes look back`); }   // forward is -z
});
test('each way of moving reaches its own speed and stops', () => {
  for (const [m, lo, hi] of [['foot', 1.5, 1.9], ['bike', 3.9, 4.6], ['kick', 3.8, 4.4], ['moped', 7.4, 8.5]]) { const b = run(new Ride(w, OPEN, m), 9, (r) => { const n = w.nearestEdge(r.x, r.z); void n; return { pedal: 1 }; }); assert.ok(b.v > lo * 0.55 && b.v < hi, `${m} ${b.v}`); run(b, 4, { brake: 1 }); assert.ok(Math.abs(b.v) < 0.05, `${m} still at ${b.v}`); }
});
test('walking turns on the spot and never enters a house', () => {
  const b = new Ride(w, { x: -298, z: 5, h: 0 }, 'foot'), r = seeded(4); let s = 0; run(b, 0.6, { steer: 1 }); assert.ok(b.h > 0.8 && Math.abs(b.v) < 0.01); for (let i = 0; i < 60 * 90; i++) { if (i % 90 === 0) s = r() * 2 - 1; b.update(DT, { pedal: 1.3, steer: s }); if (i % 6 === 0) assert.ok(!inHouse(b.x, b.z), `inside at ${b.x},${b.z}`); }
});
test('the jetpack takes off, crosses the roofs without touching them, and lands softly', () => {
  const b = new Ride(w, { x: -300, z: 5, h: 1.45 }, 'jet'); run(b, 4, { up: 1 }); assert.ok(b.alt > 10, b.alt); let low = 99, over = 0; run(b, 26, (r) => { const t = w.topAt(r.x, r.z); if (t > 0) { over++; low = Math.min(low, r.y - t); } return { pedal: 1 }; }); assert.ok(over > 200 && low > 0.3, `${over} ${low}`); assert.ok(b.x > -200, `did not get far: ${b.x}`);
  const c = new Ride(w, { x: -13, z: 20, h: 0 }, 'jet'); run(c, 2, { up: 1 }); assert.ok(c.air); let v = 0; run(c, 12, (r) => { if (r.air) v = Math.min(v, r.vy); return { up: -1 }; }); assert.ok(!c.air && c.alt < 0.05); assert.ok(v > -4.4); run(c, 2, { pedal: 1 }); assert.ok(c.v > 1.2 && c.v < 2, 'walks after landing');
});
test('the jetpack stays under its ceiling, inside the map and out of the walls when low', () => {
  const b = new Ride(w, { x: -140, z: -38, h: 0.4 }, 'jet'); run(b, 1.2, { up: 1 }); const r = seeded(9); let s = 0; run(b, 60, (q, k) => { if (k % 80 === 0) s = r() * 2 - 1; const t = w.topAt(q.x, q.z); assert.ok(!(t > 3 && q.y < t - 1.4 && q.y > 3), `in a house at ${q.x},${q.z},${q.y}`); return { pedal: 0.6, steer: s }; }); const c = new Ride(w, { x: 600, z: 480, h: 2.4 }, 'jet'); run(c, 40, { up: 1, pedal: 1.3 }); assert.ok(c.y < 76 && c.x < 640 && c.z < 520 && Number.isFinite(c.x + c.y));
});
test('you cannot leave the jetpack in mid-air', () => { const b = new Ride(w, OPEN, 'jet'); run(b, 3, { up: 1 }); assert.equal(b.ride('foot'), false); assert.equal(b.mode, 'jet'); run(b, 15, { up: -1 }); assert.equal(b.ride('moped'), true); assert.deepEqual(ORDER.slice().sort(), Object.keys(MODES).sort()); });
test('motors wait behind people instead of pushing them', () => { const b = new Ride(w, OPEN, 'moped'); run(b, 3, { pedal: 1 }); const o = { x: b.x + Math.sin(b.h) * 16, z: b.z - Math.cos(b.h) * 16, r: 0.28 }; w.obstacles.push(o); let hit = 0; run(b, 4, (r) => { if (Math.hypot(r.x - o.x, r.z - o.z) < 1.2) hit = Math.max(hit, r.v); return { pedal: 1 }; }); w.obstacles.length = 0; assert.ok(hit < 1.3, `touched at ${hit}`); });
test('every guided ride can be done on foot, by scooter and by moped', () => {
  for (const m of ['kick', 'moped', 'foot']) for (const id of m === 'foot' ? ['treni'] : ['anello', 'piazze', 'acqua']) { const a = new AutoRide(w, seeded(3)), b = new Ride(w, OPEN, m); a.follow(RIDES.find((r) => r.id === id).via); const p = a.line.p; b.place({ x: p[0], z: p[1], h: Math.atan2(p[4] - p[0], -(p[5] - p[1])) }); let done = false; for (let i = 0; i < 60 * 900 && !done; i++) { const d = a.drive(b, { dt: DT }); done = d.done; b.update(DT, d); } assert.ok(done, `${m} ${id}: stuck at ${b.x.toFixed(0)},${b.z.toFixed(0)} after ${a.d.toFixed(0)}/${a.line.len.toFixed(0)} m`); }
});
test('real places have a door on a street, and room to stop in front', () => { const v = readVenues(w.town); assert.ok(v.length >= 40, v.length); assert.equal(new Set(v.map((q) => q.id)).size, v.length); let bad = []; for (const q of v) { const d = atDoor(w, q); if (w.roofAt(d.x, d.z) > 2 || Math.hypot(d.x - q.x, d.z - q.z) > 9) bad.push(q.name); } assert.ok(bad.length <= 1, bad.join()); });
