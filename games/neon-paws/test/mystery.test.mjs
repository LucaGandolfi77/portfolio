import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUES, CLUE_IDS, SUSPECTS, SOLUTION, CLEARED_BY, NEED_CLUES, cluesFound, accuse, cleanCase } from '../js/mystery.js';
import { hatsOwned, cleanHat } from '../js/extras.js';
import { wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

test('six clues, four suspects, one culprit, and every text exists in both languages', () => {
  assert.equal(CLUES.length, 6); assert.deepEqual(SUSPECTS, ['dune', 'crumb', 'kitten', 'dot']); assert.equal(SOLUTION, 'kitten');
  for (const [s, c] of Object.entries(CLEARED_BY)) { assert.ok(SUSPECTS.includes(s) && s !== SOLUTION && CLUE_IDS.includes(c), s); }
  assert.equal(Object.keys(CLEARED_BY).length, SUSPECTS.length - 1, 'every innocent suspect can be cleared');
  const keys = ['case.title', 'case.teaser', 'case.open', 'case.intro', 'case.ready', 'case.closed', 'case.count', 'case.who', 'case.clue.unknown', 'case.more', 'case.right', 'case.quote', 'case.words', 'hat.deerstalker', ...CLUE_IDS.map((c) => 'case.clue.' + c), ...SUSPECTS.map((s) => 'case.say.' + s), ...Object.keys(CLEARED_BY).map((s) => 'case.alibi.' + s)];
  for (const k of keys) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('clues come from play: collars, the kitten, a friend', () => {
  assert.deepEqual(cluesFound({}), []); assert.deepEqual(cluesFound({ collars: ['daisy', 'crust'], flags: { kitten: true }, friends: { dune: 8 } }).sort(), ['hairs', 'nap', 'print', 'threads']);
  assert.deepEqual(cluesFound({ collars: ['ink', 'ripple', 'moon'] }), ['ink', 'ripple']); assert.deepEqual(cluesFound({ friends: { dune: 0.3 } }), []);
});
test('accusing: too early, a wrong guess clears with a clue you have (or says look further), the kitten is right', () => {
  const few = { collars: ['daisy'], flags: { kitten: true } }; assert.deepEqual(accuse(few, 'kitten'), { result: 'early', clue: null });
  const snap = { collars: ['daisy', 'crust', 'ink'], flags: { kitten: true }, friends: {} };                                  // threads, hairs, print, ink
  assert.equal(cluesFound(snap).length, NEED_CLUES); assert.deepEqual(accuse(snap, 'crumb'), { result: 'wrong', clue: 'print' }); assert.deepEqual(accuse(snap, 'dune'), { result: 'wrong', clue: null }, 'no clue for Dune yet');
  assert.deepEqual(accuse(snap, 'dot'), { result: 'wrong', clue: null }); assert.deepEqual(accuse(snap, 'kitten'), { result: 'right', clue: null }); assert.equal(accuse(snap, 'banana').result, 'early');
  assert.deepEqual(cleanCase(null), { solved: false, tries: 0 }); assert.deepEqual(cleanCase({ solved: 1, tries: -4 }), { solved: true, tries: 0 }); assert.equal(cleanCase({ tries: 1e9 }).tries, 999);
});
test('solving the case brings a detective cap and two words, and nothing before', () => {
  const base = { chapter: 'rooftop', flags: {}, collars: [] }; assert.ok(!hatsOwned(base).includes('deerstalker')); assert.equal(cleanHat('deerstalker', base), null);
  const done = { ...base, case: { solved: true } }; assert.ok(hatsOwned(done).includes('deerstalker')); assert.equal(cleanHat('deerstalker', done), 'deerstalker');
  assert.equal(wordsOwned(done).length, wordsOwned(base).length + 2); assert.ok(wordsOwned(done).includes('clue'));
});
