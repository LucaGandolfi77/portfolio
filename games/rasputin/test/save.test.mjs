/** A saved game must survive reloads at any moment, and a broken file must never stop the game. */
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { clean, fresh, newRun, load, save, buy, price, equip, maxUp, unlocked, KEY } from '../src/app/run.js';
import { PLACES } from '../src/data/places.js'; import { DIFF } from '../src/data/arms.js';
const fake = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
const back = (r) => clean(JSON.parse(JSON.stringify({ ...fresh(), run: r }))).run;
test('what is written is what is read, at every stage of the story', () => {
  const f = fake(), s = fresh(); s.opt.lefty = true; s.ends = ['no'];
  for (let place = 0; place < PLACES.length; place++) for (const stage of ['start', 'fight', 'after', 'hub', 'end']) {
    if (stage === 'hub' && place === PLACES.length - 1 || stage === 'end' && place < PLACES.length - 1) continue;
    s.run = { ...newRun('difficile'), place, stage, zone: stage === 'fight' ? 2 : 0, gold: 87, refusals: 4, deaths: 3, choice: { chiave: 'carica' }, learned: true, t: 1234.5 }; assert.ok(save(s, f)); assert.deepEqual(load(f), s, `${place} ${stage}`);
  }
});
test('things taken in the workshop are still there after a reload', () => { const r = { ...newRun(), place: 1, stage: 'hub' }; assert.ok(unlocked(r, 'obelisco')); assert.ok(equip(r, 'obelisco')); assert.ok(equip(r, 'fulmine')); assert.deepEqual(back(r).arms, r.arms); assert.deepEqual(back(r).spells, r.spells); assert.ok(!equip(r, 'uova'), 'not yet'); });
test('nonsense becomes something playable', () => {
  for (const bad of [null, 3, 'x', [], {}, { v: 99 }, { v: 1, run: { diff: 'boh' } }, { v: 1, opt: { music: 'loud', lang: 'xx', quality: 'ultra' }, ends: 5, best: 7 }]) { const c = clean(bad); assert.equal(c.v, 1); assert.equal(c.opt.quality, 'auto'); assert.equal(c.opt.music, 0.7); assert.equal(c.run, null); }
  const r = back({ diff: 'normale', place: 77, zone: -4, arms: ['uova', 'cannone', 'uova'], spells: 'fuoco', up: { olga: 50, zzz: 2 }, gold: 1e12, refusals: NaN, refusalsLeft: 40, cap: 9999, stage: 'mare', choice: { a: 1, chiave: 'tieni' } });
  assert.equal(r.place, 4); assert.equal(r.zone, 0); assert.equal(r.arms.length, 2); assert.equal(new Set(r.arms).size, 2); assert.equal(r.spells.length, 3); assert.equal(r.up.olga, 3); assert.ok(!('zzz' in r.up)); assert.ok(r.gold < 1e5); assert.ok(r.refusalsLeft <= DIFF.normale.refusals + 1); assert.equal(r.stage, 'start'); assert.deepEqual(r.choice, { chiave: 'tieni' });
});
test('no storage is not a crash', () => { const no = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }; assert.deepEqual(load(no), fresh()); assert.equal(save(fresh(), no), false); const f = fake(); f.setItem(KEY, '{"v":1,"ru'); assert.deepEqual(load(f), fresh()); });
test('the workshop never gives credit', () => { const r = newRun(); r.gold = price(r, 'olga') - 1; assert.ok(!buy(r, 'olga')); r.gold = 9999; let n = 0; while (buy(r, 'olga')) n++; assert.equal(n, maxUp('olga')); assert.equal(price(r, 'olga'), null); assert.ok(r.gold >= 0); });
test('an enemy is explained once, and nonsense in that list is dropped', () => { assert.deepEqual(clean({ ...fresh(), met: ['campanaro', 'boh', 3] }).met, ['campanaro']); const o = fresh(); delete o.met; assert.deepEqual(clean(o).met, []); });
