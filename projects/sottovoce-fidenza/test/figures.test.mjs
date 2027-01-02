import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { parse } from '../js/render/models.js';
import { mount } from '../js/render/props.js';
import { body, sole } from '../js/render/body.js';
import { Life, PEOPLE, SIZE, CARS, carKind } from '../js/sim/life.js';
import { loadWorld, seeded } from './helpers.mjs';
const file = (k) => parse(new Uint8Array(inflateRawSync(readFileSync(new URL(`../models/${k}.svm`, import.meta.url)))));
/* Share of the surface whose triangles turn their back to their own outward direction, seen from the axis of the model. */
const volume = (m) => { let v = 0; const p = m.pos, x = m.idx; for (let i = 0; i < x.length; i += 3) { const [a, b, c] = [x[i] * 3, x[i + 1] * 3, x[i + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return v / 6; };
test('every figure and car has a near and a lighter far model, the right way out', () => {
  const pe = file('people'), tf = file('traffic'); for (const [f, l] of [[pe, PEOPLE], [tf, CARS]]) for (const k of l) { assert.ok(f[k] && f[`${k}_far`], k); assert.ok(f[`${k}_far`].idx.length < f[k].idx.length / 3, `${k}: the far model is not light`); assert.ok(volume(f[k]) > 0, `${k} is inside out`); }
  for (const k of ['coach', 'cab']) assert.ok(volume(tf[k]) > 0, `${k} is inside out`);
});
test('wheels stand on the ground under their car', () => {
  const tf = file('traffic'); for (const k of CARS) { const e = tf.extra[k], m = mount(tf[k], tf[`wheel_${e.wheel}`], e.axle), low = [9, 9, 9, 9, 9], x = [0, 0, 0, 0, 0], from = tf[k].pos.length / 3; for (let i = 0; i < m.pos.length / 3; i++) { const w = m.dat[i * 4 + 3]; assert.equal(w > 0, i >= from, `${k}: a piece of body turns with the wheels`); if (!w) continue; low[w] = Math.min(low[w], m.pos[i * 3 + 1]); x[w] = Math.abs(m.pos[i * 3]) > Math.abs(x[w]) ? m.pos[i * 3] : x[w]; } for (const w of [1, 2, 3, 4]) { assert.ok(Math.abs(low[w]) < 0.01, `${k}: wheel ${w} at ${low[w]}`); assert.equal(Math.sign(x[w]), w % 2 ? -1 : 1); assert.ok(Math.abs(x[w]) < e.size[1] / 2 + 0.03, `${k}: wheel ${w} sticks out`); } }
});
test('the walking traveller always has a sole on the ground', () => { for (let t = 0; t < 6.28; t += 0.1) { const p = body({ mode: 'foot', crank: t, v: 1.6 }, {}, 0, 0); assert.ok(Math.abs(0.93 + p.dy + Math.min(sole(p.l, p.k), sole(p.r, p.k))) < 1e-9); } });
test('people dress for the season and the weather', () => {
  const w = loadWorld(), who = (m) => { const l = new Life(w, [], seeded(4)); l.mood(m); l.update(0.1, { x: -140, z: -38, v: 0 }); return l.a.filter((a) => a.kind !== 'car'); };
  const summer = who({ season: 'summer', hour: 'golden', weather: 'clear' }), winter = who({ season: 'winter', hour: 'noon', weather: 'clear' }), rain = who({ season: 'autumn', hour: 'noon', weather: 'rain' });
  assert.ok(summer.length && !summer.some((a) => ['coat', 'puffer', 'kid', 'signora', 'rain'].includes(a.m))); assert.ok(winter.length && !winter.some((a) => ['woman', 'girl', 'boy', 'elder'].includes(a.m)));
  for (const a of rain) assert.ok(a.m === 'rain' || (a.kind === 'walk' && a.umbrella), `${a.kind} ${a.m} gets wet`); for (const a of [...summer, ...winter, ...rain]) { assert.equal(a.size, SIZE[a.m]); assert.ok(a.look4.every((v) => v >= 0 && v < 2 ** 24) && a.look4[3] < 6); }
});
test('every kind of car turns up', () => { const s = new Set(); for (let q = 0; q < 1; q += 0.01) s.add(carKind(q)); assert.deepEqual([...s].sort(), [...CARS].sort()); });
