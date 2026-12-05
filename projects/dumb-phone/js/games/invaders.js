/**
 * invaders.js — pure Space Invaders engine for the DUMB//PHONE game hub.
 *
 * A compact adaptation of games/space-invaders: formation movement, player and
 * alien bullets, lives, waves and score. Rendering is left to the phone.
 */

export const INVADERS_WIDTH = 100;
export const INVADERS_HEIGHT = 80;
export const INVADER_COLS = 8;
export const INVADER_ROWS = 5;
export const INVADER_W = 6;
export const INVADER_H = 4;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export class InvadersGame {
  constructor({ rng = Math.random } = {}) {
    this.rng = typeof rng === 'function' ? rng : Math.random;
    this.width = INVADERS_WIDTH;
    this.height = INVADERS_HEIGHT;
    this.reset();
  }

  reset() {
    this.player = { x: this.width / 2, y: this.height - 9, w: 12, h: 4 };
    this.bullets = [];
    this.alienBullets = [];
    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.direction = 1;
    this.speed = 0.7;
    this.cooldown = 0;
    this.over = false;
    this.paused = true;
    this.winner = null;
    this.lastEvent = '';
    this.spawnWave();
  }

  spawnWave() {
    this.aliens = [];
    const startX = 13;
    const startY = 11;
    for (let row = 0; row < INVADER_ROWS; row += 1) {
      for (let column = 0; column < INVADER_COLS; column += 1) {
        this.aliens.push({
          x: startX + column * (INVADER_W + 4.4),
          y: startY + row * (INVADER_H + 4),
          w: INVADER_W,
          h: INVADER_H,
          type: row,
          alive: true
        });
      }
    }
    this.direction = 1;
    this.speed = 0.62 + this.wave * 0.1;
  }

  movePlayer(direction) {
    this.player.x = clamp(this.player.x + direction * 5, this.player.w / 2, this.width - this.player.w / 2);
  }

  shoot() {
    if (this.over || this.paused || this.cooldown > 0) return false;
    this.bullets.push({ x: this.player.x, y: this.player.y - 3, vy: -4.2 });
    this.cooldown = 10;
    return true;
  }

  finish() {
    this.over = true;
    this.paused = true;
    this.winner = 'aliens';
  }

  step() {
    if (this.paused || this.over) return { event: 'idle' };
    if (this.cooldown > 0) this.cooldown -= 1;

    const alive = this.aliens.filter((alien) => alien.alive);
    let minX = Infinity;
    let maxX = -Infinity;
    for (const alien of alive) {
      alien.x += this.direction * this.speed;
      minX = Math.min(minX, alien.x);
      maxX = Math.max(maxX, alien.x + alien.w);
    }
    if (alive.length && (maxX > this.width - 4 || minX < 4)) {
      for (const alien of alive) alien.y += 4;
      this.direction *= -1;
    }
    if (alive.some((alien) => alien.y + alien.h >= this.player.y)) {
      this.finish();
      return { event: 'over', score: this.score };
    }

    if (alive.length && this.rng() < 0.04) {
      const shooter = alive[Math.floor(this.rng() * alive.length)];
      this.alienBullets.push({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h, vy: 1.7 });
    }

    for (const bullet of this.bullets) bullet.y += bullet.vy;
    this.bullets = this.bullets.filter((bullet) => bullet.y > -4);
    for (const bullet of this.bullets) {
      const hit = this.aliens.find((alien) => (
        alien.alive &&
        bullet.x >= alien.x &&
        bullet.x <= alien.x + alien.w &&
        bullet.y >= alien.y &&
        bullet.y <= alien.y + alien.h
      ));
      if (hit) {
        hit.alive = false;
        bullet.dead = true;
        this.score += 10 * this.wave;
      }
    }
    this.bullets = this.bullets.filter((bullet) => !bullet.dead);

    for (const bullet of this.alienBullets) bullet.y += bullet.vy;
    this.alienBullets = this.alienBullets.filter((bullet) => bullet.y < this.height + 5);
    for (const bullet of this.alienBullets) {
      if (
        bullet.x >= this.player.x - this.player.w / 2 &&
        bullet.x <= this.player.x + this.player.w / 2 &&
        bullet.y >= this.player.y &&
        bullet.y <= this.player.y + this.player.h
      ) {
        bullet.dead = true;
        this.lives -= 1;
        this.lastEvent = 'hit';
        if (this.lives <= 0) {
          this.finish();
          return { event: 'over', score: this.score };
        }
      }
    }
    this.alienBullets = this.alienBullets.filter((bullet) => !bullet.dead);

    if (this.aliens.every((alien) => !alien.alive)) {
      this.wave += 1;
      this.spawnWave();
      this.lastEvent = 'wave';
      return { event: 'wave', wave: this.wave, score: this.score };
    }

    return { event: 'tick' };
  }
}
