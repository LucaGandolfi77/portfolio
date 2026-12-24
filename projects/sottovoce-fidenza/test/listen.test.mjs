import test from 'node:test';
import assert from 'node:assert/strict';
import { Listen } from '../js/sim/listen.js';
import { SPOTS } from '../js/data/spots.js';
import { T } from '../js/data/strings.js';
import { PLACES, RIDES } from '../js/data/places.js';
import { MAKE } from '../js/audio/synth.js';
import { loadWorld } from './helpers.mjs';
const HOURS = Object.keys(T.it.hours), SEASONS = Object.keys(T.it.seasons), WEATHERS = Object.keys(T.it.weathers), duomo = SPOTS[0];
const run = (l, b, s) => { let o; for (let i = 0; i < s * 30; i++) o = l.update(1 / 30, b); return o; };
test('the slower you go, the more you hear', () => {
  const at = { x: duomo.x, z: duomo.z, h: 0 }, heard = [6, 4, 2.5, 1.2, 0].map((v) => run(new Listen(), { ...at, v }, 8).att);
  for (let i = 1; i < heard.length; i++) assert.ok(heard[i] >= heard[i - 1], heard.join()); assert.ok(heard[0] < 0.02 && heard[4] > 0.98);
});
test('stopping tells a story once, riding away closes it, coming back tells another', () => {
  const l = new Listen(), b = { x: duomo.x, z: duomo.z, h: 0, v: 0 }; l.mood({ hour: 'golden', season: 'summer', weather: 'clear' }); run(l, b, 1); assert.equal(l.line, null); run(l, b, 2); const first = l.line.text; assert.ok(first.it && first.en); run(l, b, 20); assert.equal(l.line.text, first);
  b.v = 3; run(l, b, 1); assert.equal(l.line, null); b.x += 90; run(l, b, 1); b.x -= 90; b.v = 0; run(l, b, 3); assert.notEqual(l.line.text, first);
});
test('stories fit the hour, the season and the weather', () => {
  for (const hour of HOURS) for (const season of SEASONS) for (const weather of WEATHERS) { const l = new Listen(); l.mood({ hour, season, weather }); for (const s of SPOTS) { const p = l.pick(s); if (!p?.when) continue; assert.ok(!p.when.h || p.when.h.includes(hour)); assert.ok(!p.when.s || p.when.s.includes(season)); assert.ok(!p.when.w || p.when.w.includes(weather)); } }
});
test('every spot can be reached, has a sound and both languages', () => {
  const w = loadWorld(); for (const s of SPOTS) { assert.ok(MAKE[s.snd], s.snd); const e = w.nearestEdge(s.x, s.z); assert.ok(e && e.d < s.r + 9 && w.roofAt(s.x, s.z) < 0.5, `${s.id} is ${e?.d.toFixed(1)} m from a street`); for (const l of s.lines) assert.ok(l.it.length > 20 && l.en.length > 20 && l.it.length < 190, l.it); }
});
test('Italian and English have the same words to say', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [p + k]).sort(); assert.deepEqual(keys(T.it), keys(T.en));
  for (const L of [T.it, T.en]) { for (const p of PLACES) assert.ok(L.places[p.id] && L.placeNotes[p.id]); for (const r of RIDES) assert.equal(L.ridesT[r.id].length, 2); }
});
test('every sound is clean: no NaN, no clipping, no silence', () => {
  for (const [k, f] of Object.entries(MAKE)) { const b = f(); let m = 0, e = 0; for (const v of b) { if (!Number.isFinite(v)) assert.fail(k); m = Math.max(m, Math.abs(v)); e += v * v; } assert.ok(m <= 0.81 && Math.sqrt(e / b.length) > 0.01, `${k} ${m}`); }
});
