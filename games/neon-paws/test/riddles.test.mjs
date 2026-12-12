import test from 'node:test';
import assert from 'node:assert/strict';
import { RIDDLES, RIDDLE_IDS, CHOICES, cleanSolved, nextRiddle, isRight, answer, hasWreath, qKey, choiceKey, whyKey } from '../js/riddles.js';
import { hatsOwned, cleanHat } from '../js/extras.js';
import { wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

test('twelve riddles, three choices each, texts in both languages, answers spread over the positions', () => {
  assert.equal(RIDDLES.length, 12); assert.equal(new Set(RIDDLE_IDS).size, 12);
  for (const r of RIDDLES) { assert.ok(r.ok >= 0 && r.ok < CHOICES, r.id); for (const l of ['en', 'it']) { assert.ok(STRINGS[l][qKey(r.id)].endsWith('?'), `${l} ${r.id} is a question`); for (let i = 0; i < CHOICES; i++) assert.ok(STRINGS[l][choiceKey(r.id, i)], `${l} ${r.id} ${i}`); assert.ok(STRINGS[l][whyKey(r.id)].length > 30, `${l} ${r.id} why`); } }
  assert.equal(new Set(RIDDLES.map((r) => r.ok)).size, CHOICES, 'the right answer is not always in the same place');
  for (const k of ['riddle.title', 'riddle.intro', 'riddle.open', 'riddle.ask', 'riddle.next', 'riddle.count', 'riddle.miss', 'riddle.right', 'riddle.all', 'riddle.words', 'hat.laurel']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('answering: a wrong choice costs nothing, a right one is kept once, the next riddle is the first unsolved', () => {
  assert.equal(nextRiddle([]), 'sphinx'); assert.ok(isRight('sphinx', 1) && !isRight('sphinx', 0) && !isRight('nope', 0));
  const w = answer([], 'sphinx', 0); assert.deepEqual(w, { solved: [], right: false, fresh: false });
  const a = answer([], 'sphinx', 1); assert.deepEqual(a, { solved: ['sphinx'], right: true, fresh: true }); assert.equal(nextRiddle(a.solved), 'nobody');
  const again = answer(a.solved, 'sphinx', 1); assert.ok(again.right && !again.fresh && again.solved.length === 1);
  const frozen = Object.freeze(['sphinx']); assert.equal(answer(frozen, 'nobody', 0).solved.length, 2);
  const all = RIDDLES.map((r) => r.id); assert.ok(hasWreath(all) && !hasWreath(all.slice(1))); assert.ok(all.includes(nextRiddle(all, 5)) && nextRiddle(all, 0) !== nextRiddle(all, 1));
  assert.deepEqual(cleanSolved(['sphinx', 'sphinx', 'x', 3]), ['sphinx']); assert.deepEqual(cleanSolved(null), []);
});
test('three riddles unlock two fridge words, all of them a laurel wreath', () => {
  assert.ok(!wordsOwned({ riddles: 2 }).includes('sphinx') && wordsOwned({ riddles: 3 }).includes('sphinx') && wordsOwned({ riddles: 3 }).includes('riddle'));
  const base = { chapter: 'rooftop', flags: {}, collars: [] }; assert.ok(!hatsOwned({ ...base, riddles: 11 }).includes('laurel')); assert.equal(cleanHat('laurel', { ...base, riddles: 12 }), 'laurel');
});
