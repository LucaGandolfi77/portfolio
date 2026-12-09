/* Automatic quality scaling: watches the frame time and steps pixel ratio, cloud octaves and particle density. */
export const LEVELS = [
  { pr: 0.6, oct: 2, fx: 0.35, mist: false },
  { pr: 0.8, oct: 3, fx: 0.55, mist: false },
  { pr: 1.0, oct: 4, fx: 0.8, mist: true },
  { pr: 1.5, oct: 5, fx: 1.0, mist: true }
];

export class Quality {
  constructor(start = 2) {
    this.level = start; this.ema = 16.6; this.slow = 0; this.fast = 0; this.cool = 0; this.locked = false;
    this.cap = Math.min(window.devicePixelRatio || 1, 2);
  }
  get q() { return LEVELS[this.level]; }
  get pixelRatio() { return Math.max(0.5, Math.min(this.cap, this.q.pr * this.cap)); }
  /* returns true when the level changed */
  tick(ms) {
    if (this.locked) return false;
    this.ema += (Math.min(ms, 100) - this.ema) * 0.05;
    if (this.cool > 0) { this.cool -= ms / 1000; return false; }
    if (this.ema > 24) { this.slow += ms / 1000; this.fast = 0; } else if (this.ema < 14.5) { this.fast += ms / 1000; this.slow = 0; } else { this.slow = this.fast = 0; }
    if (this.slow > 2 && this.level > 0) { this.level--; this.slow = 0; this.cool = 3; return true; }
    if (this.fast > 10 && this.level < LEVELS.length - 1) { this.level++; this.fast = 0; this.cool = 8; return true; }
    return false;
  }
}
