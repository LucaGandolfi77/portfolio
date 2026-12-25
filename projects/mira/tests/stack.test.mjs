import test from 'node:test';
import assert from 'node:assert/strict';

import { parseRecipe, buildRecipe, recipeUrl, stackTitle, isDefaultRecipe, sameRecipe, effectFrom } from '../js/stack.js';

test('recipe: default, valid values and fallbacks', () => {
  const empty = parseRecipe('');
  assert.deepEqual(empty, { lens: 'none', intensity: 1, mirror: true });
  const valid = parseRecipe('?lens=dog&intensity=0.42&mirror=0');
  assert.deepEqual(valid, { lens: 'dog', intensity: 0.42, mirror: false });
  assert.equal(parseRecipe('?lens=nope&intensity=9').lens, 'none');
  assert.equal(parseRecipe('?lens=nope&intensity=9').intensity, 1);
});

test('recipe: one effect — filters and stickers are effects too', () => {
  assert.equal(parseRecipe('?lens=vangogh').lens, 'vangogh');
  assert.equal(parseRecipe('?lens=crown').lens, 'crown');
  assert.equal(buildRecipe({ lens: 'cyber', intensity: 0.5 }), 'lens=cyber&intensity=0.5');
  assert.equal(buildRecipe({ lens: 'dog', intensity: 0.5 }), 'lens=dog', 'intensity only matters for filters');
});

test('recipe: 0.6.0 stacked links still open, with one effect', () => {
  assert.equal(parseRecipe('?lens=cat&look=cyber&stickers=crown').lens, 'cat', 'the lens wins');
  assert.equal(parseRecipe('?look=cyber&stickers=crown').lens, 'cyber', 'then the look');
  assert.equal(parseRecipe('?stickers=bogus,crown,glasses').lens, 'crown', 'then the first valid sticker');
  assert.equal(effectFrom({ lens: 'none', look: 'none', stickers: [] }), 'none');
  assert.equal(effectFrom({ look: 'none', stickers: ['halo'] }), 'halo');
});

test('recipe: build and round-trip', () => {
  const recipe = { lens: 'sepia', intensity: 0.5, mirror: false };
  const parsed = parseRecipe(buildRecipe(recipe));
  assert.deepEqual(parsed, recipe);
  assert.equal(sameRecipe(recipe, parsed), true);
});

test('recipe: clean camera produces an empty query', () => {
  const clean = { lens: 'none', intensity: 1, mirror: true };
  assert.equal(buildRecipe(clean), '');
  assert.equal(recipeUrl('https://example.test/mira/', clean), 'https://example.test/mira/');
  assert.equal(isDefaultRecipe(clean), true);
  assert.equal(isDefaultRecipe({ ...clean, lens: 'dog' }), false);
});

test('recipe: human title', () => {
  assert.equal(stackTitle({ lens: 'none' }), 'No effect');
  assert.equal(stackTitle({ lens: 'dog' }), 'Doggo');
  assert.equal(stackTitle(parseRecipe('?lens=cat&look=cyber')), 'Kitty');
  assert.equal(stackTitle({ lens: 'vangogh' }), 'Van Gogh');
});

test('recipe: intensity is clamped to 0..1', () => {
  assert.equal(parseRecipe('?intensity=-1').intensity, 0);
  assert.equal(parseRecipe('?intensity=2').intensity, 1);
  assert.equal(parseRecipe('?intensity=abc').intensity, 1);
});
