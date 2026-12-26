// Countdown based on a deadline, in milliseconds throughout, with a clock that
// tests can replace. (0.1.0 subtracted 100 ms per tick from a value in seconds.)
export class Countdown {
  constructor(ms, { now = () => performance.now() } = {}) { this.total = ms; this.now = now; this.left = ms; this.started = null; }
  start() { if (this.started === null) this.started = this.now(); return this; }
  pause() { if (this.started !== null) { this.left = this.remaining(); this.started = null; } }
  remaining() { return Math.max(0, this.started === null ? this.left : this.left - (this.now() - this.started)); }
  ratio() { return this.total ? this.remaining() / this.total : 0; }
  get expired() { return this.remaining() <= 0; }
}
