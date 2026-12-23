// Befriending by drawing: the player traces the creature's outline before it slips away.
// Pure logic, in page coordinates (0..1), so it runs and is tested without a screen.
import { clamp } from './rng.js';

const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};

export class Drawing {
  /** o: { outline, limit, tol, odds(accuracy) } */
  constructor(o) {
    this.pts = o.outline;
    this.n = o.outline.length;
    this.limit = this.left = o.limit;
    this.tol = o.tol;
    this.oddsFn = o.odds;
    // start from the lowest-left point: the creature's own feet
    this.start = this.pts.reduce((b, p, i) => (p[1] - p[0] * 0.35 > this.pts[b][1] - this.pts[b][0] * 0.35 ? i : b), 0);
    this.dir = 0;
    this.done = 0;
    this.err = 0;
    this.samples = 0;
    this.phase = 'trace';
    this.beat = 0;
    this.beatT = 0;
    this.pen = null;
    this.line = [];
    this.goal = Math.round(this.n * 0.94);
  }

  at(k) { return this.pts[(((this.start + k * (this.dir || 1)) % this.n) + this.n) % this.n]; }
  get progress() { return clamp(this.done / this.goal, 0, 1); }
  get accuracy() { return this.samples ? clamp(1 - (this.err / this.samples) / (this.tol * 0.62), 0, 1) : 1; }
  get next() { return this.at(this.done + 1); }

  /** Pen position, or null when the finger is up. Returns true when the line advanced. */
  move(x, y) {
    if (this.phase !== 'trace') return false;
    const prev = this.pen, p = [x, y];
    this.pen = p;
    if (!this.dir) {
      if (Math.hypot(x - this.pts[this.start][0], y - this.pts[this.start][1]) > this.tol * 1.7 && !this.line.length) return false;
      if (!this.line.length) this.line.push(p);
      for (const d of [1, -1]) {
        const q = this.pts[(this.start + d + this.n) % this.n];
        if (Math.hypot(x - q[0], y - q[1]) < this.tol * 0.8) { this.dir = d; break; }
      }
      if (!this.dir) return false;
    }
    // a fast finger leaves gaps between events: walk along the stroke
    const from = prev || p, steps = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / 0.012));
    let adv = false;
    for (let s = 1; s <= steps; s++) {
      const q = [from[0] + (x - from[0]) * s / steps, from[1] + (y - from[1]) * s / steps];
      const d = Math.min(segDist(q, this.at(this.done), this.at(this.done + 1)), this.done ? segDist(q, this.at(this.done - 1), this.at(this.done)) : 9);
      this.err += Math.min(d, this.tol * 1.6);
      this.samples++;
      for (let look = 3; look >= 1; look--) {
        const t = this.at(this.done + look);
        if (Math.hypot(q[0] - t[0], q[1] - t[1]) < this.tol) { this.done += look; adv = true; break; }
      }
      if (this.done >= this.goal) break;
    }
    this.line.push(p);
    if (this.done >= this.goal) this.finish();
    return adv;
  }

  lift() { this.pen = null; }

  finish() {
    this.phase = 'hold';
    this.odds = this.oddsFn(this.accuracy);
    this.beatT = 0;
  }

  /** Returns null, 'beat', 'won' or 'lost'. */
  step(dt, rng) {
    if (this.phase === 'trace') {
      this.left -= dt;
      if (this.left <= 0) { this.phase = 'lost'; return 'lost'; }
    } else if (this.phase === 'hold') {
      this.beatT += dt;
      if (this.beatT >= 0.72) {
        this.beatT = 0;
        this.beat++;
        if (rng.next() > Math.pow(this.odds, 1 / 3)) { this.phase = 'lost'; return 'lost'; }
        if (this.beat >= 3) { this.phase = 'won'; return 'won'; }
        return 'beat';
      }
    }
    return null;
  }
}
