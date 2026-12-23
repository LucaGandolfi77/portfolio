/* The patient's breath: the heart of the game. The field moves with it, it can
   be held on request, and every still second is paid in oxygen. */
import { clamp, smooth } from './geom.js';

// Default cycle: 34% in, 36% out, and the rest is the natural pause.

export class Breath {
  constructor({ period = 4.6, amp = 1, canHold = true, drop = 1, clumsy = 0, song = null, inn = .34, out = .36 } = {}, rng) {
    Object.assign(this, { period, amp, canHold, drop, clumsy, song, inn, out, rng });
    this.ph = .72; this.v = 0; this.o2 = 98; this.held = false; this.holdT = 0; this.total = 0;
    this.gasp = 0; this.cool = 0; this.cycle = 0; this.low = 98; this.freeze = 0; this.scale = 1;
  }
  /** Seconds until the next inhale, when the chest is resting; otherwise 0. */
  get quiet() { return this.held ? 9 : this.ph > this.inn + this.out && !this.gasp ? (1 - this.ph) * this.period : 0; }
  get still() { return this.held || this.quiet > 0; }
  request() {
    if (!this.canHold || this.held || this.cool > 0 || this.gasp > 0) return false;
    this.held = true; this.holdT = 0; this.freeze = this.v; return true;
  }
  release() { if (!this.held) return false; this.held = false; this.cool = .8; this.ph = .0; return true; }
  step(dt, emit, load = 0) {
    this.cool = Math.max(0, this.cool - dt);
    if (this.held) {
      this.holdT += dt; this.total += dt;
      this.freeze *= Math.exp(-dt * 7);
      this.v = this.freeze;
      this.o2 -= dt * this.drop * (this.holdT < .7 ? .6 : 1.9 + this.holdT * .10);
      if (this.o2 < 80) { this.held = false; this.gasp = 1; this.ph = 0; this.cool = 3.2; emit('gasp'); }
    } else {
      const speed = this.gasp > 0 ? 1.9 : 1;
      const before = this.ph;
      this.ph += dt / this.period * speed;
      if (before < .02 && this.ph >= .02) emit('inhale', { v: this.scale });
      if (before < this.inn && this.ph >= this.inn) emit('exhale', { v: this.scale });
      if (this.ph >= 1) {
        this.ph -= 1; this.cycle++;
        this.gasp = Math.max(0, this.gasp - .5);
        // an inexperienced hand on the bag: uneven breaths
        this.scale = this.clumsy ? 1 + (this.rng() - .5) * this.clumsy : 1;
      }
      const p = this.ph, IN = this.inn, OUT = this.out;
      const s = p < IN ? smooth(p / IN) : p < IN + OUT ? 1 - smooth((p - IN) / OUT) : 0;
      this.v = s * this.scale * (1 + this.gasp * .9);
      this.o2 = clamp(this.o2 + dt * (this.gasp ? 1.6 : 3.4) * (1 - load), 60, 98);
    }
    this.low = Math.min(this.low, this.o2);
  }
}
