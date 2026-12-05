import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryGame, comboMultiplier, MEMORY_GLYPHS } from '../js/games/memory.js';

function pairIndexes(game, value) {
  return game.cards.filter((card) => card.value === value).map((card) => card.id);
}

test('seeded boards contain every pair exactly twice', () => {
  const game = new MemoryGame({ pairs: 8, seed: 42 });
  assert.equal(game.cards.length, 16);
  for (const value of MEMORY_GLYPHS.slice(0, 8)) {
    assert.equal(game.cards.filter((card) => card.value === value).length, 2);
  }
  const again = new MemoryGame({ pairs: 8, seed: 42 });
  assert.deepEqual(game.cards.map((card) => card.value), again.cards.map((card) => card.value));
});

test('matching two cards scores and increases the combo', () => {
  const game = new MemoryGame({ pairs: 4, seed: 7 });
  const [first, second] = pairIndexes(game, game.cards[0].value);
  assert.equal(game.flip(first).status, 'first');
  const result = game.flip(second);
  assert.equal(result.status, 'match');
  assert.equal(game.matched, 1);
  assert.equal(game.moves, 1);
  assert.ok(game.score > 0);
  assert.equal(game.combo, 1);
});

test('mismatches stay visible until resolved', () => {
  const game = new MemoryGame({ pairs: 4, seed: 7 });
  const first = game.cards[0];
  const second = game.cards.find((card) => card.value !== first.value);
  game.flip(first.id);
  const result = game.flip(second.id);
  assert.equal(result.status, 'miss');
  assert.equal(game.busy, true);
  assert.equal(game.misses, 1);
  assert.equal(game.cards[first.id].flipped, true);
  assert.equal(game.cards[second.id].flipped, true);
  assert.equal(game.resolveMismatch(), true);
  assert.equal(game.busy, false);
  assert.equal(game.cards[first.id].flipped, false);
  assert.equal(game.cards[second.id].flipped, false);
});

test('clearing every pair ends the game', () => {
  const game = new MemoryGame({ pairs: 4, seed: 11 });
  for (const value of new Set(game.cards.map((card) => card.value))) {
    const [first, second] = pairIndexes(game, value);
    game.flip(first);
    game.flip(second);
  }
  assert.equal(game.matched, 4);
  assert.equal(game.over, true);
  assert.equal(game.cards.every((card) => card.matched), true);
  assert.ok(game.bestCombo >= 1);
});

test('combo multiplier grows every two matches and caps at ten', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.equal(comboMultiplier(2), 2);
  assert.equal(comboMultiplier(18), 10);
  assert.equal(comboMultiplier(40), 10);
});
