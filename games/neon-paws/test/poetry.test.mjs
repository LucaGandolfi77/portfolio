import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, BREAK, MAX_WORDS, MAX_BREAKS, wordsOwned, cleanPoem, addWord, removeAt, poemText, scatter, wordOf } from '../js/poetry.js';
import { DREAMS } from '../js/dreams.js';
import { SKY_IDS } from '../js/sky.js';
import { COLLARS } from '../js/collars.js';
import { STRINGS } from '../js/strings.js';

test('every word has both languages, unique ids, and every unlock is a real dream or collar', () => {
  assert.equal(new Set(WORDS.map((x) => x.id)).size, WORDS.length); assert.ok(WORDS.length >= 50);
  const dreams = new Set(DREAMS.map((d) => d.id));
  for (const x of WORDS) { assert.ok(x.en && x.it, x.id); if (x.need) assert.ok(x.need.startsWith('collar:') ? COLLARS[x.need.slice(7)] : x.need === 'concert' || x.need === 'case' || x.need === 'cookies' || x.need === 'riddles' || x.need === 'sill' || x.need === 'letters' || x.need === 'tea' || x.need === 'cats' || x.need === 'memory' ? true : x.need.startsWith('star:') ? SKY_IDS.includes(x.need.slice(5)) : dreams.has(x.need), x.id + ' needs ' + x.need); }
  for (const k of ['nook.fridge', 'nook.fridge.open', 'fridge.help', 'fridge.empty', 'fridge.take', 'fridge.paw', 'fridge.break', 'fridge.clear', 'fridge.copy', 'fridge.copied']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('words unlock with dreams and with collars', () => {
  const base = wordsOwned({}); assert.ok(base.length >= 20 && !base.includes('rabbit') && !base.includes('bread'));
  const more = wordsOwned({ dreams: ['alley', 'cafe'], collars: ['crust'] }); assert.ok(more.includes('rabbit') && more.includes('nap') && more.includes('bread') && !more.includes('book'));
  assert.equal(more.length, base.length + 3 + 3 + 2);
});
test('a poem: only owned words once each, no leading or doubled breaks, limits kept, never mutates', () => {
  const snap = { dreams: ['alley'] }, src = Object.freeze([BREAK, 'moon', 'moon', 'rabbit', 'book', BREAK, BREAK, 'sleep', BREAK, 'tea', BREAK, 'warm', BREAK, 'home', 'nope']);
  assert.deepEqual(cleanPoem(src, snap), ['moon', 'rabbit', BREAK, 'sleep', BREAK, 'tea', BREAK, 'warm', 'home'], 'book is not owned yet, doubles dropped, three breaks at most (the fourth is skipped), \'nope\' is no word');
  assert.equal(cleanPoem(null, snap).length, 0); assert.deepEqual(cleanPoem(['moon', BREAK], snap), ['moon', BREAK], 'a break at the end stays while you write the next line'); assert.equal(poemText(['moon', BREAK], 'en'), 'moon', 'but the text never ends with an empty line');
  const all = wordsOwned({ dreams: DREAMS.map((d) => d.id), collars: Object.keys(COLLARS) }); assert.equal(cleanPoem(all, {}).length <= MAX_WORDS, true);
  const p = addWord(['moon'], 'sleep', snap); assert.deepEqual(p, ['moon', 'sleep']); assert.deepEqual(addWord(p, 'sleep', snap), p, 'a magnet is used once'); assert.deepEqual(removeAt(p, 0, snap), ['sleep']);
  assert.ok(MAX_BREAKS === 3);
});
test('poemText in both languages and scatter is seeded, leaves out used words', () => {
  const snap = { dreams: ['rooftop'] }, poem = ['night', BREAK, 'infinite', 'silence'];
  assert.equal(poemText(poem, 'en'), 'night\ninfinite silence'); assert.equal(poemText(poem, 'it'), 'notte\ninfinito silenzio'); assert.equal(poemText([], 'en'), '');
  const a = scatter(snap, poem, 5), b = scatter(snap, poem, 5), c = scatter(snap, poem, 6);
  assert.deepEqual(a, b); assert.notDeepEqual(a.map((m) => m.id), c.map((m) => m.id)); assert.ok(!a.some((m) => ['night', 'infinite', 'silence'].includes(m.id)));
  assert.equal(a.length, wordsOwned(snap).length - 3); assert.ok(a.every((m) => Math.abs(m.rot) <= 6)); assert.equal(wordOf('moon').it, 'luna'); assert.equal(wordOf('zzz'), null);
});
