import test from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES, TOTAL, MAX_HERBS, STEEP_SECONDS, recipeKey, herbsOwned, emptyTea, cleanTea, toggleHerb, brew, foundCount, partsOf, keys_ } from '../js/tea.js';
import { KINDS } from '../js/sill.js';
import { wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

const sill = { pots: [null, null, null, null], picked: { daisy: 2, mint: 1, tulip: 5 } };
test('sixteen recipes: plain, five singles, ten pairs, each herb has its words in both languages', () => {
  assert.equal(TOTAL, 16); assert.equal(new Set(RECIPES).size, 16); assert.ok(RECIPES.includes('') && RECIPES.includes('daisy') && RECIPES.includes('daisy+tulip') && !RECIPES.includes('tulip+daisy'));
  for (const k of KINDS) for (const l of ['en', 'it']) for (const f of [keys_.adj, keys_.note, keys_.mood]) assert.ok(STRINGS[l][f(k)], `${l} ${f(k)}`);
  for (const k of ['tea.title', 'tea.intro', 'tea.open', 'tea.help', 'tea.nonherb', 'tea.pick', 'tea.steep', 'tea.sip', 'tea.steeping', 'tea.sipped', 'tea.new', 'tea.again', 'tea.count', 'tea.plain', 'tea.name.1', 'tea.name.2', 'tea.text.0', 'tea.text.1', 'tea.text.2', 'tea.words']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
  assert.ok(STEEP_SECONDS >= 10 && STEEP_SECONDS <= 30); assert.equal(MAX_HERBS, 2);
});
test('a recipe is the same whatever order you pick in, at most two herbs, unknown things ignored', () => {
  assert.equal(recipeKey(['tulip', 'daisy']), 'daisy+tulip'); assert.equal(recipeKey(['mint']), 'mint'); assert.equal(recipeKey([]), ''); assert.equal(recipeKey(['daisy', 'daisy', 'cactus']), 'daisy'); assert.equal(recipeKey(['tulip', 'mint', 'daisy']), 'daisy+mint');
  assert.deepEqual(partsOf('daisy+tulip'), ['daisy', 'tulip']); assert.deepEqual(partsOf(''), []); assert.equal(recipeKey(null), '');
});
test('you can use the herbs of the flowers you have picked, and choosing is gentle: a third pick pushes out the first', () => {
  assert.deepEqual(herbsOwned(sill), ['daisy', 'mint', 'tulip']); assert.deepEqual(herbsOwned(null), []);
  assert.deepEqual(toggleHerb([], 'lavender', sill), [], 'not picked yet'); assert.deepEqual(toggleHerb([], 'mint', sill), ['mint']); assert.deepEqual(toggleHerb(['mint'], 'mint', sill), []);
  assert.deepEqual(toggleHerb(['daisy', 'mint'], 'tulip', sill), ['mint', 'tulip']); assert.deepEqual(toggleHerb('x', 'daisy', sill), ['daisy']);
});
test('brewing finds recipes once, counts sips, leaves out herbs you do not own and never mutates', () => {
  const a = brew(emptyTea(), [], sill); assert.deepEqual(a, { tea: { found: [''], sips: 1 }, key: '', fresh: true });
  const b = brew(a.tea, ['tulip', 'daisy'], sill); assert.ok(b.fresh && b.key === 'daisy+tulip' && b.tea.sips === 2); const again = brew(b.tea, ['daisy', 'tulip'], sill); assert.ok(!again.fresh && again.tea.found.length === 2 && again.tea.sips === 3);
  assert.equal(brew(emptyTea(), ['lavender', 'mint'], sill).key, 'mint', 'lavender is left out'); assert.equal(brew(emptyTea(), ['lavender'], sill).key, ''); assert.deepEqual(a.tea, { found: [''], sips: 1 });
  assert.equal(foundCount(b.tea), 2); assert.deepEqual(cleanTea({ found: ['', '', 'daisy+tulip', 'tulip+daisy', 5], sips: -3 }), { found: ['', 'daisy+tulip'], sips: 0 }); assert.deepEqual(cleanTea(null), emptyTea());
  assert.ok(!wordsOwned({ tea: 5 }).includes('steam') && wordsOwned({ tea: 6 }).includes('steam') && wordsOwned({ tea: 6 }).includes('cup'));
});
