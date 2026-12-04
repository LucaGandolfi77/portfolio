/**
 * game.js — Snack Attack, the merged Fruit Eater / Hand Tracker mini-game.
 *
 * Pure simulation: coordinates are normalized 0–1, so the same logic can be
 * driven by a mouth, a fingertip or a pose later. No DOM, no globals.
 */

const FRUIT_EMOJI = ['🍎', '🍌', '🍇', '🍊', '🍓', '🍒', '🍑', '🍍', '🥝', '🍉'];

export class SnackAttack {
  constructor(options = {}) {
    this.rng = typeof options.rng === 'function' ? options.rng : Math.random;
    this.best = Number(options.best) || 0;
    this.maxLives = Number(options.maxLives) || 3;
    this.spawnEvery = Number(options.spawnEvery) || 0.72;
    this.catchRadius = Number(options.catchRadius) || 0.075;
    this.reset();
  }

  reset() {
    this.fruits = [];
    this.score = 0;
    this.lives = this.maxLives;
    this.combo = 0;
    this.maxCombo = 0;
    this.elapsed = 0;
    this.spawnTimer = 0.35;
    this.running = false;
    this.over = false;
    this.caught = 0;
    this.missed = 0;
  }

  start() {
    this.reset();
    this.running = true;
    return this;
  }

  setBest(value) {
    this.best = Math.max(this.best, Number(value) || 0);
  }

  spawn() {
    const size = 0.045 + this.rng() * 0.025;
    const fruit = {
      id: `${this.elapsed.toFixed(2)}-${this.fruits.length}-${Math.floor(this.rng() * 1e6)}`,
      x: 0.12 + this.rng() * 0.76,
      y: -0.08,
      vy: 0.19 + this.rng() * 0.13 + Math.min(0.2, this.elapsed * 0.006),
      size,
      emoji: FRUIT_EMOJI[Math.floor(this.rng() * FRUIT_EMOJI.length)],
      wobble: this.rng() * Math.PI * 2
    };
    this.fruits.push(fruit);
    return fruit;
  }

  update(dt, mouth, jawOpen) {
    const events = [];
    if (!this.running || this.over) return events;
    const step = Math.max(0, Math.min(0.08, Number(dt) || 0));
    this.elapsed += step;
    this.spawnTimer -= step;
    while (this.spawnTimer <= 0) {
      events.push({ type: 'spawn', fruit: this.spawn() });
      this.spawnTimer += Math.max(0.34, this.spawnEvery - this.elapsed * 0.012);
    }

    const canCatch = mouth && Number(jawOpen) > 0.32;
    for (let i = this.fruits.length - 1; i >= 0; i -= 1) {
      const fruit = this.fruits[i];
      fruit.y += fruit.vy * step;
      fruit.wobble += step * 4;
      if (canCatch) {
        const dx = fruit.x - mouth.x;
        const dy = fruit.y - mouth.y;
        const radius = this.catchRadius + fruit.size;
        if (dx * dx + dy * dy < radius * radius) {
          this.fruits.splice(i, 1);
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.caught += 1;
          this.score += 10 * Math.min(this.combo, 5);
          events.push({ type: 'catch', fruit, score: this.score, combo: this.combo });
          continue;
        }
      }
      if (fruit.y > 1.08) {
        this.fruits.splice(i, 1);
        this.lives -= 1;
        this.combo = 0;
        this.missed += 1;
        events.push({ type: 'miss', fruit });
        if (this.lives <= 0) {
          this.over = true;
          this.running = false;
          this.best = Math.max(this.best, this.score);
          events.push({ type: 'over', score: this.score, best: this.best });
        }
      }
    }
    return events;
  }

  /** Mouth / fingertip position, normalized to the visible frame. */
  static mouthFromLandmarks(landmarks, mirror = true) {
    if (!landmarks || !landmarks[13] || !landmarks[14]) return null;
    const x = (landmarks[13].x + landmarks[14].x) / 2;
    const y = (landmarks[13].y + landmarks[14].y) / 2;
    return { x: mirror ? 1 - x : x, y };
  }

  stats() {
    return {
      score: this.score,
      best: this.best,
      lives: this.lives,
      combo: this.combo,
      maxCombo: this.maxCombo,
      caught: this.caught,
      missed: this.missed,
      elapsed: this.elapsed
    };
  }
}
