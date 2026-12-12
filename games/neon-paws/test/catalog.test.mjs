import test from 'node:test';
import assert from 'node:assert/strict';
import { CATS, CAT_IDS, keyOf, catsFound, foundCount, yearText } from '../js/catalog.js';
import { catPortrait, silhouette } from '../js/catalogart.js';
import { wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

test('ten cats from myth and books, all public domain, every text in both languages, a portrait each', () => {
  assert.equal(CATS.length, 10); assert.equal(new Set(CAT_IDS).size, 10);
  for (const c of CATS) { assert.ok(c.year < 1925, c.id); for (const l of ['en', 'it']) for (const f of ['name', 'src', 'text', 'hint']) { const s = STRINGS[l][keyOf[f](c.id)]; assert.ok(s && s.length > 2, `${l} ${c.id} ${f}`); if (f === 'text') assert.ok(s.length <= 170, `${l} ${c.id} text is short`); }
    const svg = catPortrait(c.id); assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>') && !svg.includes('NaN') && !svg.includes('undefined'), c.id); }
  assert.ok(silhouette.startsWith('<svg')); for (const k of ['title', 'intro', 'open', 'help', 'count', 'locked', 'words']) for (const l of ['en', 'it']) assert.ok(STRINGS[l]['cats.' + k], `${l} cats.${k}`);
  assert.equal(yearText(-1000), '1000 BC'); assert.equal(yearText(-1000, 'it'), '1000 a.C.'); assert.equal(yearText(850), '9th c.'); assert.equal(yearText(1865), '1865');
});
test('cats turn up through play: Bastet is always there, the rest follow what you do', () => {
  assert.deepEqual(catsFound({}), ['bastet']); assert.deepEqual(catsFound(null), ['bastet']);
  assert.ok(catsFound({ dreams: ['a', 'b', 'c'] }).includes('pangur') && !catsFound({ dreams: ['a', 'b'] }).includes('pangur')); assert.ok(catsFound({ dreams: ['alley'] }).includes('poe'));
  assert.ok(catsFound({ letters: 1 }).includes('montaigne')); assert.ok(catsFound({ riddleList: ['boots'] }).includes('puss')); assert.ok(catsFound({ riddleList: ['cheshire'] }).includes('cheshire')); assert.ok(!catsFound({ riddleList: ['boots'] }).includes('cheshire'));
  assert.ok(catsFound({ cookies: 3 }).includes('hodge') && !catsFound({ cookies: 2 }).includes('hodge')); assert.ok(catsFound({ collars: ['ink'] }).includes('murr')); assert.ok(catsFound({ tea: 1 }).includes('dinah')); assert.ok(catsFound({ case: { solved: true } }).includes('tobermory'));
  const all = { dreams: ['a', 'b', 'c', 'alley'], letters: 2, riddleList: ['boots', 'cheshire'], cookies: 5, collars: ['ink'], tea: 2, case: { solved: true } }; assert.equal(foundCount(all), 10);
});
test('meeting five cats (and looking) brings two words for the fridge', () => { assert.ok(!wordsOwned({}).includes('legend') && wordsOwned({ catsSeen: true }).includes('legend') && wordsOwned({ catsSeen: true }).includes('whisker')); });
