import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as L from '../src/logic.js';
import { TEXT } from '../src/text.js';
const here = new URL('..', import.meta.url);

test('a whole evening, step by step, for every recipe', () => {
  for (const recipe of Object.keys(L.RECIPES)) {
    const s = L.fresh({ recipe });
    assert.equal(L.advance(s), false, 'nothing done, nothing skipped');
    for (const step of ['knead', 'roll']) { assert.equal(L.STEPS[s.step], step); for (let i = 0; i < 4; i++) L.work(s, 0.25); assert.equal(L.progress(s), 1); assert.ok(L.advance(s)); assert.equal(s.work, 0); }
    for (let i = 0; i < L.PIECES; i++) { assert.ok(L.fill(s, i)); assert.equal(L.fill(s, i), false, 'twice does not count'); }
    assert.equal(L.fill(s, 99), false); assert.ok(L.advance(s));
    assert.equal(L.cut(s, 0), false, 'fold first'); s.folded = true; for (let i = 0; i < L.PIECES; i++) assert.ok(L.cut(s, i)); assert.ok(L.advance(s));
    assert.equal(L.advance(s), false); s.cooked = L.drain(true, 12); assert.ok(L.advance(s));
    assert.ok(L.serve(s, '2026-12-26')); assert.equal(L.serve(s, '2026-12-26'), false); assert.equal(s.book[recipe].times, 1); assert.equal(L.advance(s), false);
    const again = L.fresh(s); assert.equal(again.book[recipe].times, 1); assert.equal(again.step, 0); assert.equal(again.served, false);
  }
});
test('cooking never fails: too early waits, later is only softer', () => {
  assert.equal(L.drain(false, 0), null); assert.equal(L.drain(true, 0), 'firm'); assert.equal(L.drain(true, L.SOFT_AFTER[0]), 'right'); assert.equal(L.drain(true, 36000), 'soft');
});
test('supper is eaten one piece at a time, and saves from before 2.1 find a full plate', () => {
  const s = L.normalise({ v: 2, step: 5, cooked: 'right', cheese: 1, served: true }); assert.equal(s.eaten.length, L.PORTION); assert.equal(s.eaten.some(Boolean), false);
  assert.ok(L.eat(s, 3)); assert.equal(L.eat(s, 3), false, 'twice does not count'); assert.equal(L.eat(s, 99), false); assert.equal(L.empty(s), false);
  assert.deepEqual(L.normalise(JSON.parse(JSON.stringify(s))), s); for (let i = 0; i < L.PORTION; i++) L.eat(s, i); assert.ok(L.empty(s)); assert.equal(L.empty(L.fresh(s)), false, 'a new evening starts with a full plate');
  assert.equal(L.eat(L.fresh(), 0), false, 'not before supper'); for (const eaten of [null, 'x', 7, {}]) assert.equal(L.normalise({ v: 2, step: 5, served: true, eaten }).eaten.some(Boolean), false);
  assert.equal(L.normalise({ v: 2, step: 5, served: false, eaten: Array(9).fill(true) }).eaten.some(Boolean), false);
});
test('work accepts any number and never goes back', () => {
  const s = L.fresh(); L.work(s, 0.4); L.work(s, -1); L.work(s, NaN); assert.equal(s.work, 0.4); L.work(s, 9); assert.equal(s.work, 1);
});
test('saves of 1.0 and 1.1 are still read, at every step and move', () => {
  for (let step = 0; step < 6; step++) for (let n = 0; n < 6; n++) for (const folded of [undefined, false, true]) for (const sound of [true, false]) {
    const moves = [...Array(n).keys()], s = L.normalise({ step, moves, sound, folded });
    assert.equal(s.step, step); assert.equal(s.sound, sound); assert.equal(s.open, true); assert.equal(L.complete(s) && !(step === 4), false, `step ${step} with ${n} moves must stay playable`);
    if (step === 3) assert.equal(s.folded, folded === undefined ? n > 0 : folded); if (step === 2) assert.ok(s.filled.filter(Boolean).length <= n);
  }
});
test('a save survives the round trip and is still legible to 1.1', () => {
  const s = L.normalise({ step: 3, moves: [0, 1, 2], sound: false, folded: true }); s.recipe = 'erbetta'; s.cloth = 'pois'; const back = L.normalise(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back, s); assert.ok(Array.isArray(back.moves) && back.step < 6);
});
test('closed between a finished step and the next, the game reopens on something to do', () => {
  const full = [true, true, true, true, true];
  for (const [step, more] of [[0, { work: 1 }], [1, { work: 1 }], [2, { filled: full }], [3, { folded: true, cut: full }], [4, { cooked: 'soft' }]]) {
    const s = L.normalise({ v: 2, step, ...more }); assert.equal(s.step, step + 1); assert.equal(L.complete(s), false);
  }
});
test('broken saves become a new evening and keep what can be kept', () => {
  for (const bad of [null, 7, 'x', [], {}, { step: 42 }, { step: 1.5 }, { step: -1 }, { v: 2, step: 'a' }]) assert.equal(L.normalise(bad).step, 0);
  const s = L.normalise({ v: 2, step: 5, cloth: 'seta', plate: 3, pot: null, recipe: 'pizza', cooked: 'burnt', cheese: 1e9, book: { parma: { times: 2, last: { day: '<b>' } }, x: { times: 1 } } });
  assert.deepEqual([s.cloth, s.plate, s.pot, s.recipe, s.cooked, s.cheese], ['quadri', 'filo', 'rame', 'parma', 'right', 1]); assert.deepEqual(Object.keys(s.book), ['parma']); assert.equal(s.book.parma.last.day, null);
  assert.equal(L.normalise({ step: 42, sound: false }).sound, false);
});
test('Italian and English say the same things', () => {
  const shape = (o) => (typeof o === 'object' ? Array.isArray(o) ? o.length : Object.fromEntries(Object.keys(o).sort().map((k) => [k, shape(o[k])])) : typeof o); assert.deepEqual(shape(TEXT.it), shape(TEXT.en));
  for (const T of Object.values(TEXT)) { assert.equal(T.steps.length, L.STEPS.length); for (const id of Object.keys(L.RECIPES)) assert.ok(T.recipes[id]); for (const c of L.CLOTHS) assert.ok(T.clothName[c]); for (const c of L.PLATES) assert.ok(T.plateName[c]); for (const c of L.POTS) assert.ok(T.potName[c]); for (const c of L.COOKED) assert.ok(T.cooked[c]); }
});
test('everything the offline copy lists exists, and everything needed is listed', () => {
  const list = JSON.parse(readFileSync(new URL('sw.js', here), 'utf8').match(/const files\s*=\s*(\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  for (const f of list) assert.ok(f === './' || existsSync(new URL(f, here)), f);
  for (const d of ['src', 'models', 'art', 'vendor']) for (const f of readdirSync(new URL(d, here))) if (!f.endsWith('.txt')) assert.ok(list.includes(`${d}/${f}`), `${d}/${f} is missing from sw.js`);
});
