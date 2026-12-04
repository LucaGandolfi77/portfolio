import test from 'node:test';
import assert from 'node:assert/strict';

import { parseRecipe, buildRecipe, recipeUrl, stackTitle, isDefaultRecipe, sameRecipe } from '../js/stack.js';
import { findLens } from '../js/lenses.js';
import { findLook } from '../js/looks.js';

test('recipe: default, valid values and fallbacks', () => {
  const empty = parseRecipe('');
  assert.equal(empty.lens, 'none');
  assert.equal(empty.look, 'none');
  assert.equal(empty.intensity, 1);
  assert.deepEqual(empty.stickers, []);
  assert.equal(empty.mirror, true);

  const valid = parseRecipe('?lens=dog&look=vangogh&intensity=0.42&stickers=crown,glasses,bogus&mirror=0');
  assert.equal(valid.lens, 'dog');
  assert.equal(valid.look, 'vangogh');
  assert.equal(valid.intensity, 0.42);
  assert.deepEqual(valid.stickers, ['crown', 'glasses']);
  assert.equal(valid.mirror, false);

  const fallback = parseRecipe('?lens=nope&look=nope&intensity=9');
  assert.equal(fallback.lens, findLens('none').id);
  assert.equal(fallback.look, findLook('none').id);
  assert.equal(fallback.intensity, 1);
});

test('recipe: build and round-trip', () => {
  const recipe = { lens: 'cat', look: 'cyber', intensity: 0.5, stickers: ['crown', 'bogus'], mirror: false };
  const query = buildRecipe(recipe);
  const parsed = parseRecipe(query);
  assert.equal(parsed.lens, 'cat');
  assert.equal(parsed.look, 'cyber');
  assert.equal(parsed.intensity, 0.5);
  assert.deepEqual(parsed.stickers, ['crown']);
  assert.equal(parsed.mirror, false);
  assert.equal(sameRecipe(recipe, parsed), true);
});

test('recipe: clean stack produces an empty query', () => {
  const clean = { lens: 'none', look: 'none', intensity: 1, stickers: [], mirror: true };
  assert.equal(buildRecipe(clean), '');
  assert.equal(recipeUrl('https://example.test/mira/', clean), 'https://example.test/mira/');
  assert.equal(isDefaultRecipe(clean), true);
  assert.equal(isDefaultRecipe({ ...clean, lens: 'dog' }), false);
});

test('recipe: human title', () => {
  assert.equal(stackTitle({ lens: 'none', look: 'none' }), 'Clean camera');
  assert.equal(stackTitle({ lens: 'dog', look: 'none' }), 'Doggo');
  assert.equal(stackTitle({ lens: 'dog', look: 'vangogh' }), 'Doggo + Van Gogh');
  assert.equal(stackTitle(parseRecipe('?lens=cat&look=cyber')), 'Kitty + Cyberpunk');
});

test('recipe: intensity is clamped to 0..1', () => {
  assert.equal(parseRecipe('?intensity=-1').intensity, 0);
  assert.equal(parseRecipe('?intensity=2').intensity, 1);
  assert.equal(parseRecipe('?intensity=abc').intensity, 1);
});
