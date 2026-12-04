import test from 'node:test';
import assert from 'node:assert/strict';

import { SnackAttack } from '../js/game.js';

function fixedRng(value = 0.5) {
  return () => value;
}

function fruitAt(x, y) {
  return { id: 'test', x, y, vy: 0, size: 0.03, emoji: '🍎', wobble: 0 };
}

test('start resets the run and keeps the best', () => {
  const game = new SnackAttack({ best: 120, rng: fixedRng() });
  game.score = 50;
  game.start();
  assert.equal(game.score, 0);
  assert.equal(game.lives, 3);
  assert.equal(game.running, true);
  assert.equal(game.over, false);
  assert.equal(game.best, 120);
});

test('opening the mouth catches a fruit and scores', () => {
  const game = new SnackAttack({ rng: fixedRng() }).start();
  game.fruits.push(fruitAt(0.5, 0.5));
  const events = game.update(0.016, { x: 0.5, y: 0.5 }, 0.8);
  assert.equal(game.fruits.length, 0);
  assert.equal(game.score, 10);
  assert.equal(game.combo, 1);
  assert.equal(game.caught, 1);
  assert.ok(events.some((event) => event.type === 'catch'));
});

test('a closed mouth lets the fruit fall', () => {
  const game = new SnackAttack({ rng: fixedRng() }).start();
  game.fruits.push(fruitAt(0.5, 0.5));
  game.update(0.016, { x: 0.5, y: 0.5 }, 0.1);
  assert.equal(game.fruits.length, 1);
  assert.equal(game.score, 0);
});

test('combo multiplier caps at 5x', () => {
  const game = new SnackAttack({ rng: fixedRng() }).start();
  for (let i = 0; i < 7; i += 1) {
    game.fruits.push(fruitAt(0.5, 0.5));
    game.update(0.016, { x: 0.5, y: 0.5 }, 0.8);
  }
  assert.equal(game.combo, 7);
  assert.equal(game.score, 10 + 20 + 30 + 40 + 50 + 50 + 50);
  assert.equal(game.maxCombo, 7);
});

test('three misses end the game and update the best', () => {
  const game = new SnackAttack({ best: 10, rng: fixedRng() }).start();
  game.score = 30;
  for (let i = 0; i < 3; i += 1) {
    game.fruits.push(fruitAt(0.5, 1.09));
    game.update(0.016, null, 0);
  }
  assert.equal(game.lives, 0);
  assert.equal(game.over, true);
  assert.equal(game.running, false);
  assert.equal(game.best, 30);
});

test('mouthFromLandmarks handles mirroring', () => {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  lm[13] = { x: 0.4, y: 0.6 };
  lm[14] = { x: 0.6, y: 0.8 };
  assert.deepEqual(SnackAttack.mouthFromLandmarks(lm, false), { x: 0.5, y: 0.7 });
  assert.deepEqual(SnackAttack.mouthFromLandmarks(lm, true), { x: 0.5, y: 0.7 });
  lm[13] = { x: 0.1, y: 0.2 };
  lm[14] = { x: 0.3, y: 0.4 };
  assert.equal(SnackAttack.mouthFromLandmarks(lm, true).x, 0.8);
  assert.equal(SnackAttack.mouthFromLandmarks([], true), null);
});

test('stats snapshot is useful for the HUD', () => {
  const game = new SnackAttack({ rng: fixedRng() }).start();
  game.fruits.push(fruitAt(0.5, 0.5));
  game.update(0.016, { x: 0.5, y: 0.5 }, 0.8);
  const stats = game.stats();
  assert.equal(stats.score, 10);
  assert.equal(stats.lives, 3);
  assert.equal(stats.caught, 1);
  assert.equal(stats.missed, 0);
});
