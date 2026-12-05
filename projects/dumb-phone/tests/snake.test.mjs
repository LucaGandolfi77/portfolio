import test from 'node:test';
import assert from 'node:assert/strict';
import { SnakeGame } from '../js/snake.js';

test('reset creates a three-part snake and food outside it', () => {
  const game = new SnakeGame({ rng: () => 0 });
  assert.equal(game.snake.length, 3);
  assert.equal(game.over, false);
  const occupied = new Set(game.snake.map((part) => `${part.x},${part.y}`));
  assert.equal(occupied.has(`${game.food.x},${game.food.y}`), false);
});

test('direction cannot reverse', () => {
  const game = new SnakeGame();
  assert.equal(game.setDirection('left'), false);
  assert.equal(game.setDirection('up'), true);
  assert.equal(game.setDirection('down'), false);
  game.step();
  assert.equal(game.snake[0].x, 10);
  assert.equal(game.snake[0].y, 6);
});

test('eating grows the snake and scores', () => {
  const game = new SnakeGame();
  const head = game.snake[0];
  game.food = { x: head.x + 1, y: head.y };
  const result = game.step();
  assert.equal(result.event, 'eat');
  assert.equal(game.score, 10);
  assert.equal(game.snake.length, 4);
  assert.equal(game.best, 10);
});

test('walls and self collisions end the game', () => {
  const game = new SnakeGame();
  game.food = { x: 0, y: 0 };
  game.snake = [{ x: 19, y: 5 }, { x: 18, y: 5 }, { x: 17, y: 5 }];
  game.direction = 'right';
  assert.equal(game.step().event, 'dead');
  const game2 = new SnakeGame();
  game2.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 4 }];
  game2.direction = 'up';
  game2.setDirection('left');
  game2.step();
  assert.equal(game2.over, true);
});

test('pause and start', () => {
  const game = new SnakeGame();
  game.paused = true;
  game.food = { x: 1, y: 1 };
  assert.equal(game.step().event, 'idle');
  game.start();
  assert.equal(game.paused, false);
});
