import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mulberry32, shuffle, judgePour, toastMultiplier, foamOvershoot,
  pairPoints, memoryTimeBonus, bestGrid, photoPoints,
  catchPoints, catchMultiplier, SERVE_EVERY, SERVE_BONUS
} from '../games/scoring.js';

test('seeded shuffle is deterministic and keeps every item', () => {
  const a = shuffle([1, 2, 3, 4, 5, 6], mulberry32(7));
  const b = shuffle([1, 2, 3, 4, 5, 6], mulberry32(7));
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), [1, 2, 3, 4, 5, 6]);
});

test('BRINDISI grades pours by distance to the gold line', () => {
  assert.equal(judgePour(0.72, 0.72).grade, 'perfect');
  assert.equal(judgePour(0.745, 0.72).grade, 'perfect');
  assert.equal(judgePour(0.78, 0.72).grade, 'good');
  assert.equal(judgePour(0.62, 0.72).grade, 'ok');
  assert.equal(judgePour(0.3, 0.72).grade, 'miss');
  assert.deepEqual(judgePour(1.04, 0.72).grade, 'spill');
  assert.equal(judgePour(1.04, 0.72).points, 0);
  assert.equal(judgePour(NaN, 0.7).grade, 'miss');
  assert.equal(toastMultiplier(0), 1);
  assert.equal(toastMultiplier(1), 1);
  assert.equal(toastMultiplier(3), 1.5);
  assert.equal(toastMultiplier(20), 2);
  assert.ok(foamOvershoot(0.5) > foamOvershoot(0.3));
  assert.equal(foamOvershoot(-1), 0);
});

test('SCAMBIO DI REGALI pair streaks, time bonus and grid fit', () => {
  assert.equal(pairPoints(1), 100);
  assert.equal(pairPoints(3), 200);
  assert.equal(pairPoints(99), 300);
  assert.equal(memoryTimeBonus(12.7), 120);
  assert.equal(memoryTimeBonus(-3), 0);
  const portrait = bestGrid(12, 350, 600);
  assert.equal(portrait.cols * portrait.rows, 12);
  assert.ok(portrait.rows > portrait.cols, 'portrait uses more rows');
  const landscape = bestGrid(12, 800, 280);
  assert.ok(landscape.cols > landscape.rows, 'landscape uses more columns');
  assert.equal(bestGrid(16, 400, 400).cols, 4);
});

test('FOTO DI GRUPPO rewards everyone ready', () => {
  assert.equal(photoPoints(0, 5), 0);
  assert.equal(photoPoints(3, 5), 300);
  assert.equal(photoPoints(5, 5), 1000);
  assert.equal(photoPoints(9, 5), 1000);
});

test('TORTELLI AL VOLO values, combo multiplier and serving', () => {
  assert.equal(catchMultiplier(0), 1);
  assert.equal(catchMultiplier(6), 2);
  assert.equal(catchMultiplier(60), 3);
  assert.equal(catchPoints('tortelli', 0), 25);
  assert.equal(catchPoints('gift', 12), 300);
  assert.equal(catchPoints('bottle', 3), 0);
  assert.equal(SERVE_EVERY, 8);
  assert.equal(SERVE_BONUS, 150);
});
