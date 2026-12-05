/**
 * pong.js — pure single-player Pong engine for the DUMB//PHONE game hub.
 *
 * Coordinates are abstract units (100×66). The LCD renderer scales them to a
 * canvas; the engine only simulates paddles, ball, score and the CPU.
 */

export const PONG_WIDTH = 100;
export const PONG_HEIGHT = 66;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export class PongGame {
  constructor({ rng = Math.random, target = 5 } = {}) {
    this.rng = typeof rng === 'function' ? rng : Math.random;
    this.width = PONG_WIDTH;
    this.height = PONG_HEIGHT;
    this.target = target;
    this.paddleW = 2;
    this.paddleH = 12;
    this.paddleX = 5;
    this.player = { y: (this.height - this.paddleH) / 2 };
    this.cpu = { y: (this.height - this.paddleH) / 2 };
    this.ball = { x: this.width / 2, y: this.height / 2, vx: 0, vy: 0 };
    this.score = { player: 0, cpu: 0 };
    this.over = false;
    this.paused = true;
    this.winner = null;
    this.serve(1);
  }

  serve(direction = 1) {
    this.ball.x = this.width / 2;
    this.ball.y = this.height / 2;
    this.ball.vx = direction * (0.9 + this.rng() * 0.35);
    this.ball.vy = this.rng() * 1.4 - 0.7;
    if (Math.abs(this.ball.vy) < 0.25) this.ball.vy = 0.35;
  }

  movePlayer(delta) {
    this.player.y = clamp(this.player.y + delta, 0, this.height - this.paddleH);
  }

  finish(winner) {
    this.over = true;
    this.paused = true;
    this.winner = winner;
  }

  step(dt = 1) {
    if (this.paused || this.over) return { event: 'idle' };
    const ball = this.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y < 1) {
      ball.y = 1;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y > this.height - 1) {
      ball.y = this.height - 1;
      ball.vy = -Math.abs(ball.vy);
    }

    const cpuCenter = this.cpu.y + this.paddleH / 2;
    this.cpu.y = clamp(this.cpu.y + clamp((ball.y - cpuCenter) * 0.09, -0.55, 0.55) * dt, 0, this.height - this.paddleH);

    const playerCenter = this.player.y + this.paddleH / 2;
    if (
      ball.vx < 0 &&
      ball.x <= this.paddleX + this.paddleW + 1 &&
      ball.x >= this.paddleX - 1 &&
      ball.y >= this.player.y &&
      ball.y <= this.player.y + this.paddleH
    ) {
      ball.x = this.paddleX + this.paddleW + 1;
      ball.vx = Math.abs(ball.vx) * 1.04;
      ball.vy += ((ball.y - playerCenter) / this.paddleH) * 0.8;
    }

    if (
      ball.vx > 0 &&
      ball.x >= this.width - this.paddleX - this.paddleW - 1 &&
      ball.x <= this.width - this.paddleX + 1 &&
      ball.y >= this.cpu.y &&
      ball.y <= this.cpu.y + this.paddleH
    ) {
      ball.x = this.width - this.paddleX - this.paddleW - 1;
      ball.vx = -Math.abs(ball.vx) * 1.04;
      ball.vy += ((ball.y - (this.cpu.y + this.paddleH / 2)) / this.paddleH) * 0.8;
    }

    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 2.4) {
      ball.vx = (ball.vx / speed) * 2.4;
      ball.vy = (ball.vy / speed) * 2.4;
    }

    if (ball.x < -2) {
      this.score.cpu += 1;
      this.serve(1);
      if (this.score.cpu >= this.target) this.finish('cpu');
      return { event: 'point', who: 'cpu', over: this.over };
    }
    if (ball.x > this.width + 2) {
      this.score.player += 1;
      this.serve(-1);
      if (this.score.player >= this.target) this.finish('player');
      return { event: 'point', who: 'player', over: this.over };
    }

    return { event: 'move' };
  }
}
