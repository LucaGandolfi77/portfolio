import test from 'node:test';
import assert from 'node:assert/strict';
import { InvadersGame, INVADERS_WIDTH, INVADER_COLS, INVADER_ROWS } from '../js/games/invaders.js';

const quietRandom = () => 0.99;

test('new invader game has a full formation and three lives', () => {
  const game = new InvadersGame({ rng: quietRandom });
  assert.equal(game.aliens.length, INVADER_COLS * INVADER_ROWS);
  assert.equal(game.lives, 3);
  assert.equal(game.wave, 1);
  assert.equal(game.over, false);
  assert.equal(game.paused, true);
});

test('player movement is clamped to the field', () => {
  const game = new InvadersGame({ rng: quietRandom });
  for (let index = 0; index < 40; index += 1) game.movePlayer(-1);
  assert.equal(game.player.x, game.player.w / 2);
  for (let index = 0; index < 80; index += 1) game.movePlayer(1);
  assert.equal(game.player.x, INVADERS_WIDTH - game.player.w / 2);
});

test('shooting spawns a bullet and respects the cooldown', () => {
  const game = new InvadersGame({ rng: quietRandom });
  game.paused = false;
  assert.equal(game.shoot(), true);
  assert.equal(game.bullets.length, 1);
  assert.equal(game.shoot(), false);
  game.step();
  assert.ok(game.cooldown >= 0);
});

test('a player bullet destroys an alien and scores', () => {
  const game = new InvadersGame({ rng: quietRandom });
  game.paused = false;
  const alien = game.aliens[0];
  game.bullets = [{ x: alien.x + 3, y: alien.y + 5, vy: -4.2 }];
  game.step();
  assert.equal(game.aliens[0].alive, false);
  assert.equal(game.score, 10);
});

test('an alien bullet removes a life', () => {
  const game = new InvadersGame({ rng: quietRandom });
  game.paused = false;
  game.alienBullets = [{ x: game.player.x, y: game.player.y - 0.5, vy: 1.7 }];
  game.step();
  assert.equal(game.lives, 2);
});

test('the formation reaching the player ends the game', () => {
  const game = new InvadersGame({ rng: quietRandom });
  game.paused = false;
  game.aliens[0].y = game.player.y;
  const result = game.step();
  assert.equal(result.event, 'over');
  assert.equal(game.over, true);
  assert.equal(game.winner, 'aliens');
});

test('clearing a wave starts the next one', () => {
  const game = new InvadersGame({ rng: quietRandom });
  game.paused = false;
  game.aliens.forEach((alien, index) => { alien.alive = index === 0; });
  const alien = game.aliens[0];
  game.bullets = [{ x: alien.x + 3, y: alien.y + 5, vy: -4.2 }];
  const result = game.step();
  assert.equal(result.event, 'wave');
  assert.equal(game.wave, 2);
  assert.equal(game.aliens.length, INVADER_COLS * INVADER_ROWS);
  assert.equal(game.aliens.every((item) => item.alive), true);
});
