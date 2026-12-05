/** snake.js — pure Snake simulation for the feature-phone LCD. */

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

export class SnakeGame {
  constructor(options = {}) {
    this.cols = Number(options.cols) || 20;
    this.rows = Number(options.rows) || 14;
    this.rng = typeof options.rng === 'function' ? options.rng : Math.random;
    this.best = Number(options.best) || 0;
    this.reset();
  }

  reset() {
    const cx = Math.floor(this.cols / 2);
    const cy = Math.floor(this.rows / 2);
    this.snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy }
    ];
    this.direction = 'right';
    this.queue = [];
    this.score = 0;
    this.over = false;
    this.paused = false;
    this.food = this.spawnFood();
    return this;
  }

  start() {
    if (this.over) this.reset();
    this.paused = false;
    return this;
  }

  setDirection(direction) {
    if (!DIRECTIONS[direction]) return false;
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.direction;
    if (direction === last || direction === OPPOSITE[last]) return false;
    if (this.queue.length < 2) this.queue.push(direction);
    return true;
  }

  spawnFood() {
    const free = [];
    const occupied = new Set(this.snake.map((p) => `${p.x},${p.y}`));
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (!free.length) return { x: 0, y: 0 };
    return free[Math.floor(this.rng() * free.length)];
  }

  step() {
    if (this.over) return { event: 'dead', score: this.score };
    if (this.paused) return { event: 'idle', score: this.score };
    if (this.queue.length) this.direction = this.queue.shift();
    const delta = DIRECTIONS[this.direction];
    const head = { x: this.snake[0].x + delta.x, y: this.snake[0].y + delta.y };
    if (head.x < 0 || head.y < 0 || head.x >= this.cols || head.y >= this.rows) {
      this.over = true;
      this.best = Math.max(this.best, this.score);
      return { event: 'dead', score: this.score };
    }
    if (this.snake.some((part, index) => index < this.snake.length - 1 && part.x === head.x && part.y === head.y)) {
      this.over = true;
      this.best = Math.max(this.best, this.score);
      return { event: 'dead', score: this.score };
    }
    this.snake.unshift(head);
    if (head.x === this.food.x && head.y === this.food.y) {
      this.score += 10;
      this.best = Math.max(this.best, this.score);
      this.food = this.spawnFood();
      return { event: 'eat', score: this.score };
    }
    this.snake.pop();
    return { event: 'move', score: this.score };
  }
}
