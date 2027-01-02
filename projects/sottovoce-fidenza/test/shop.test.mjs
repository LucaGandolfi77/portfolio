import test from 'node:test';
import assert from 'node:assert/strict';
import { GOODS, KINDS, HORNS, choose, worn, tidy } from '../js/data/shop.js';
import { T } from '../js/data/strings.js';
const fresh = (purse) => ({ purse, own: [], wear: {} });
test('buying takes the price once, and never leaves a debt', () => {
  for (const g of GOODS) { const s = fresh(g.price - 1); assert.equal(choose(s, g.kind, g.id), 'poor'); assert.deepEqual(s, fresh(g.price - 1)); s.purse = g.price + 3; assert.equal(choose(s, g.kind, g.id), 'bought'); assert.equal(s.purse, 3); assert.equal(worn(s, g.kind), g); assert.equal(choose(s, g.kind, null), 'worn'); assert.equal(worn(s, g.kind), null); assert.equal(choose(s, g.kind, g.id), 'worn'); assert.equal(s.purse, 3); assert.equal(s.own.length, 1); }
  assert.equal(choose(fresh(999), 'coat', 'car.sky'), 'no');
});
test('an old or broken save keeps only what exists and is owned', () => {
  for (const bad of [{}, { own: 'x', wear: 3 }, { own: [null, 'coat.gone'], wear: [] }]) assert.deepEqual(tidy({ ...bad }), { own: [], wear: {} });
  assert.deepEqual(tidy({ own: ['car.sky', 'car.sky'], wear: { car: 'car.sky', coat: 'coat.navy', ride: 'car.sky' } }), { own: ['car.sky'], wear: { car: 'car.sky' } });
});
test('everything has a name in both languages, and every horn its notes', () => { for (const l of ['it', 'en']) { for (const k of KINDS) assert.ok(T[l].shopKinds[k]); for (const g of GOODS) assert.ok(T[l].goods[g.name], `${l} ${g.name}`); } for (const g of GOODS) if (g.kind === 'horn') assert.ok(HORNS[g.name].length); });
