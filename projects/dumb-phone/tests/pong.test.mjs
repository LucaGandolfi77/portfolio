import test from 'node:test';
import assert from 'node:assert/strict';
import { PongGame, PONG_WIDTH, PONG_HEIGHT } from '../js/games/pong.js';

test('new pong game starts paused with a centered ball and no score', () => {
  const game = new PongGame({ rng: () => 0.5 });
  assert.equal(game.width, PONG_WIDTH);
  assert.equal(game.height, PONG_HEIGHT);
  assert.equal(game.score.player, 0);
  assert.equal(game.score.cpu, 0);
  assert.equal(game.paused, true);
  assert.equal(game.ball.x, PONG_WIDTH / 2);
  assert.notEqual(game.ball.vx, 0);
});

test('player paddle is clamped inside the field', () => {
  const game = new PongGame();
  game.movePlayer(-999);
  assert.equal(game.player.y, 0);
  game.movePlayer(999);
  assert.equal(game.player.y, PONG_HEIGHT - game.paddleH);
});

test('a ball crossing the right edge scores for the player', () => {
  const game = new PongGame({ rng: () => 0.5 });
  game.paused = false;
  game.ball.x = PONG_WIDTH + 3;
  game.ball.y = 30;
  game.ball.vx = 1;
  game.ball.vy = 0;
  const result = game.step();
  assert.equal(result.who, 'player');
  assert.equal(game.score.player, 1);
});

test('a ball crossing the left edge scores for the CPU', () => {
  const game = new PongGame({ rng: () => 0.5 });
  game.paused = false;
  game.ball.x = -3;
  game.ball.y = 30;
  game.ball.vx = -1;
  game.ball.vy = 0;
  const result = game.step();
  assert.equal(result.who, 'cpu');
  assert.equal(game.score.cpu, 1);
});

test('the player paddle bounces the ball back', () => {
  const game = new PongGame({ rng: () => 0.5 });
  game.paused = false;
  game.player.y = 25;
  game.ball.x = 6;
  game.ball.y = 31;
  game.ball.vx = -1;
  game.ball.vy = 0;
  game.step();
  assert.ok(game.ball.vx > 0);
});

test('reaching the target ends the game', () => {
  const game = new PongGame({ rng: () => 0.5, target: 3 });
  game.paused = false;
  game.score.player = 2;
  game.ball.x = PONG_WIDTH + 3;
  game.ball.y = 30;
  game.ball.vx = 1;
  game.ball.vy = 0;
  const result = game.step();
  assert.equal(result.over, true);
  assert.equal(game.over, true);
  assert.equal(game.winner, 'player');
});
