import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Ride } from '../js/sim/ride.js';
import { Life, CARS } from '../js/sim/life.js';
import { SPEC, Garage } from '../js/sim/drive.js';
import { furnish } from '../js/sim/furnish.js';
import { parse } from '../js/render/models.js';
import { loadWorld, seeded } from './helpers.mjs';
const w = loadWorld(), set = furnish(w), DT = 1 / 60, OPEN = { x: -1159, z: -445, h: -1.0 }, run = (b, s, i) => { for (let k = 0; k < s * 60; k++) b.update(DT, typeof i === 'function' ? i(b, k) : i); return b; };
const at = (kind, p = OPEN) => { const b = new Ride(w, p); b.board(kind, p, [0.5, 0.1, 0.1]); w.obstacles.length = 0; return b; };
/* the long straight of the Via Emilia, where the road is asphalt and free */
const ROAD = (() => { for (const e of w.edges) { const p = e.p; if (!/secondary|primary|tertiary/.test(e.r.k)) continue; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz); if (l < 130) continue; let ok = true; for (let d = 0; d < l; d += 3) if (w.push({ x: p[i] + dx * d / l, z: p[i + 1] + dz * d / l }, 1.6)) { ok = false; break; } if (ok) return { x: p[i] + dx * 4 / l, z: p[i + 1] + dz * 4 / l, h: Math.atan2(dx, -dz), l }; } } })();
test('every shape of car has its own numbers, and they match the models', () => {
  const x = parse(new Uint8Array(inflateRawSync(readFileSync(new URL('../models/traffic.svm', import.meta.url))))).extra; assert.deepEqual(Object.keys(SPEC), CARS);
  for (const k of CARS) { const S = SPEC[k], e = x[k]; assert.ok(Math.abs(S.len - e.size[0]) < 0.01 && Math.abs(S.wide - e.size[1]) < 0.01 && Math.abs(S.wb - (e.axle[1] - e.axle[0])) < 0.01 && Math.abs(S.r - e.axle[2]) < 0.001, k); }
});
test('a car pulls away, brakes, and goes backwards', () => {
  assert.ok(ROAD, 'no straight road'); for (const k of CARS) { const b = at(k, ROAD); run(b, 6, { pedal: 1 }); assert.ok(b.v > SPEC[k].cruise * 0.85 && b.v < SPEC[k].cruise * 1.02, `${k} ${b.v}`); const d = b.dist; run(b, 3, { brake: 1 }); assert.equal(b.v, 0); assert.ok(b.dist - d < 16, `${k} stops in ${b.dist - d}`); const { x, z, h } = b; run(b, 2, { brake: 0.8, back: true }); assert.ok((b.x - x) * Math.sin(h) - (b.z - z) * Math.cos(h) < -2, `${k} does not reverse`); run(b, 7, {}); assert.equal(b.v, 0); }
});
test('steering grips, the handbrake slides and then the tyres take hold again', () => {
  const b = at('small', ROAD); run(b, 4, { pedal: 1 }); let slip = 0; run(b, 0.8, (c) => { slip = Math.max(slip, Math.abs(c.slip)); return { pedal: 0.7, steer: 1 }; }); assert.ok(slip < 0.8, `slides by itself ${slip}`);
  const c = at('small', ROAD); run(c, 4, { pedal: 1 }); const h = c.h; slip = 0; run(c, 0.7, (q) => { slip = Math.max(slip, Math.abs(q.slip)); return { steer: 1, hand: true }; }); assert.ok(slip > 2, `no slide ${slip}`); assert.ok(Math.sin(c.h - h) > 0.4, 'turns right'); run(c, 1.6, {}); assert.ok(Math.abs(c.slip) < 0.3, `still sliding ${c.slip}`);
});
test('walls stop a car without letting it through, whatever you do', () => {
  const r = seeded(9), inside = (b) => { const K = b.k; return [K.arm, 0, -K.arm].some((d) => w.roofAt(b.x + Math.sin(b.h) * d, b.z - Math.cos(b.h) * d) > 3 && w.hit(b.x, b.z, b.x + Math.sin(b.h) * d * 1.01, b.z - Math.cos(b.h) * d * 1.01)); };
  let crash = 0; for (let n = 0; n < 24; n++) { const e = w.edges.filter((q) => q.r.w > 5 && q.len > 30)[Math.floor(r() * 300)], p = { x: (e.p[0] + e.p[2]) / 2, z: (e.p[1] + e.p[3]) / 2, h: Math.atan2(e.p[2] - e.p[0], -(e.p[3] - e.p[1])) }, b = at(CARS[n % 6], p); let s = 0, hand = false; for (let i = 0; i < 1200; i++) { if (i % 40 === 0) { s = r() * 2 - 1; hand = r() < 0.2; } b.update(DT, { pedal: 1.3, steer: s, hand }); crash += b.events.filter((q) => q.t === 'crash').length; b.events.length = 0; assert.ok(Number.isFinite(b.x + b.z + b.v + b.slip + b.h) && Math.hypot(b.v, b.slip) < 31); assert.ok(!inside(b), `through a wall at ${b.x} ${b.z}`); } } assert.ok(crash > 5, 'never met a wall');
});
test('the car stops for somebody standing in the way', () => {
  for (const k of CARS) { const b = at(k, ROAD), o = { x: b.x + Math.sin(b.h) * 90, z: b.z - Math.cos(b.h) * 90, r: 0.28, who: true }; w.obstacles.push(o); let near = 99; run(b, 14, (c) => { const K = c.k, q = Math.max(-K.arm, Math.min(K.arm, (o.x - c.x) * Math.sin(c.h) - (o.z - c.z) * Math.cos(c.h))); near = Math.min(near, Math.hypot(o.x - c.x - Math.sin(c.h) * q, o.z - c.z + Math.cos(c.h) * q) - K.rad - o.r); return { pedal: 1.3 }; }); w.obstacles.length = 0; assert.ok(near > 0.05 && near < 2, `${k} ${near}`); assert.ok(b.v < 0.3); }
});
test('wild driving among people touches nobody, and they step aside', () => {
  const r = seeded(5), L = new Life(w, [], r); L.mood({}); const b = at('saloon', { x: -8, z: 14, h: 0 }); let s = 0, hand = false, hop = 0, worst = 99, far = 0; for (let i = 0; i < 60 * 150; i++) { if (i % 50 === 0) { s = (r() * 2 - 1) * 0.8; hand = r() < 0.15; } const v = Math.hypot(b.v, b.slip); b.update(DT, { pedal: b.v < 1 && i % 400 > 300 ? 0 : 1, back: b.v < 1 && i % 400 > 300, steer: s, hand }); L.update(DT, b); far = Math.max(far, b.dist);
    for (const a of L.a) if (a.kind !== 'car') { if (a.hop) hop++; const q = Math.max(-b.k.arm, Math.min(b.k.arm, (a.x - b.x) * Math.sin(b.h) - (a.z - b.z) * Math.cos(b.h))); worst = Math.min(worst, Math.hypot(a.x - b.x - Math.sin(b.h) * q, a.z - b.z + Math.cos(b.h) * q) - b.k.rad); } void v; } assert.ok(hop > 0, 'nobody moved'); assert.ok(worst > 0.25, `closest ${worst}`); assert.ok(far > 150, `stuck after ${far}`); w.obstacles.length = 0;
});
test('a parked car is taken, its place is free, and it stays where you leave it', () => {
  const G = new Garage(w, set.things), all = CARS.flatMap((k) => (set.things[k] || []).map((o) => ({ k, o }))); assert.ok(all.length > 100); let n = 0; for (const { k, o } of all.slice(0, 200).filter((_, i) => i % 4 === 0)) { if (!set.things[k].includes(o)) continue;
    const d = SPEC[k].rad + 0.5, b = new Ride(w, { x: o.x + Math.cos(o.yaw) * d, z: o.z - Math.sin(o.yaw) * d, h: 0 }, 'foot'), t = G.near(b.x, b.z); assert.ok(t, 'not within reach'); const { x, z } = t.o, total = set.things[t.k].length; G.take(b, t); assert.equal(b.mode, 'car'); assert.equal(b.kind, t.k); assert.ok(Math.hypot(b.x - x, b.z - z) < 1e-9); assert.equal(set.things[t.k].length, total - 1); assert.ok(!w.pushStatic({ x, z }, 0.05), 'its place is still solid'); assert.ok(Math.abs(Math.sin(b.h + t.o.yaw)) < 1e-6);
    run(b, 1, { pedal: 0.6 }); run(b, 1.5, { brake: 1 }); const c = { x: b.x, z: b.z }; G.leave(b); n++; assert.equal(b.mode, 'foot'); assert.ok(w.pushStatic({ ...c }, 0.05), 'the car left is not solid'); assert.ok(!w.pushStatic({ x: b.x, z: b.z }, 0.25), `standing inside something at ${b.x} ${b.z}`); assert.ok(w.roofAt(b.x, b.z) < 3 || w.clear(c.x, c.z, b.x, b.z)); assert.ok(G.near(b.x, b.z), 'cannot get in again'); } assert.ok(n > 20);
});
test('bumping a car shoves it, stops its driver for a moment, and does not weld the two together', () => {
  const L = new Life(w, [], seeded(3)); L.mood({}); L.crowd = 0; let a = null; for (let i = 0; i < 400 && !a; i++) a = L.spawn('car', ROAD.x, ROAD.z, 20, 110); assert.ok(a); L.full = true; const b = at('small', { x: a.x - Math.sin(a.h) * 9, z: a.z + Math.cos(a.h) * 9, h: a.h }); b.v = 12; let stun = 0, crash = 0; for (let i = 0; i < 60 * 3; i++) { L.a = [a]; L.update(DT, b); b.update(DT, { pedal: 1 }); crash += b.events.filter((e) => e.t === 'crash').length; b.events.length = 0; stun = Math.max(stun, a.stun || 0); } assert.ok(stun > 1 && crash > 0 && crash < 6, `${stun} ${crash}`);
  const d = b.dist, e = a.d; for (let i = 0; i < 60 * 6; i++) { L.a = [a]; L.update(DT, b); b.update(DT, { pedal: 1 }); } assert.ok(b.dist - d > 8, `jammed: ${b.dist - d}`); void e; w.obstacles.length = 0;
});
test('the body leans out of the bend, dips when braking and settles', () => {
  for (const k of CARS) { const b = at(k, ROAD); let up = 0; run(b, 3, (c) => { up = Math.max(up, c.nose); return { pedal: 1 }; }); assert.ok(up > 0.01 && up < 0.05, `${k} squat ${up}`); let t = 0; run(b, 0.7, (c) => { t = Math.max(t, c.tilt); return { pedal: 0.6, steer: 1 }; }); assert.ok(t > 0.02 && t < 0.1, `${k} lean ${t}`); let d = 0; run(b, 2, (c) => { d = Math.min(d, c.nose); return { brake: 1 }; }); assert.ok(d < -0.015 && d > -0.09, `${k} dive ${d}`); run(b, 2, {}); assert.ok(Math.abs(b.tilt) + Math.abs(b.nose) < 0.004, `${k} never rests`); }
});
