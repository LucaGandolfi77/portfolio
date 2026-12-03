/* Swing detection and classification. PURE: no DOM, no camera. Input is one racket-hand sample at a time
   in body space (see body.js); output is a swing event once the swing has peaked.

   sample: { t (ms), x, y (body space, y up), vis (0..1), noseY (body space) }
   event:  { side: 'forehand'|'backhand', spin: 'topspin'|'slice'|'flat', kind: 'drive'|'smash'|'lob'|'drop',
             power (0.3..1.4), ratio (peak / sRef, unclamped), powerShot, peakSpeed, tPeak (ms), tEnd (ms),
             x, y (hand position at the peak), dir {x, y} (unit vector around the peak), nose }
   Speeds are in shoulder-widths per second. `tPeak` is the moment of contact for the hit-window logic. */

export const DEFAULTS = {
  sRef: 7,            // reference swing speed (sw/s); replaced by the practice swing of the calibration
  startRatio: 0.3,    // a swing starts when speed > startRatio * sRef
  endRatio: 0.5,      // ...and ends when speed falls below endRatio * peak
  speedWindowMs: 60,  // backward difference window for the speed estimate
  maxSwingMs: 900,
  cooldownMs: 250,
  dirWindowMs: 60,    // direction is measured over peak +/- this
  lostMs: 150,        // visibility gap that aborts a swing in progress
  dropRatio: 0.4,     // below this (relative to sRef) it is a drop shot
  lobRatio: 0.55,     // below this with a strong upward direction it is a lob
  spinDir: 0.35       // |unit dir y| above this is topspin / slice
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class SwingDetector {
  constructor(opts = {}) {
    this.o = { ...DEFAULTS, ...opts };
    this.handedness = opts.handedness || 'right';
    this.reset();
  }
  setReference(sRef) { this.o.sRef = clamp(sRef, 3, 14); }
  setHandedness(h) { this.handedness = h === 'left' ? 'left' : 'right'; this.reset(); }
  reset() { this.buf = []; this.state = 'idle'; this.sw = null; this.count = 0; this.coolUntil = -Infinity; this.lastT = null; this.speed = 0; }

  /** Current speed in sw/s (for the live meter). */
  get currentSpeed() { return this.speed; }

  /** @returns {object|null} a swing event when one has just completed */
  push(s) {
    if (s.vis < 0.5) { this._lost(s.t); return null; }
    if (this.lastT !== null && s.t - this.lastT > this.o.lostMs) { this.state = 'idle'; this.count = 0; this.buf = []; }
    this.lastT = s.t;
    const e = { t: s.t, tc: s.t, x: s.x, y: s.y, noseY: s.noseY, speed: 0 };
    // backward difference over ~speedWindowMs
    let j = -1;
    for (let i = this.buf.length - 1; i >= 0; i--) {
      if (s.t - this.buf[i].t >= this.o.speedWindowMs * 0.66) { j = i; break; }
    }
    if (j >= 0 && s.t - this.buf[j].t <= this.o.speedWindowMs * 2.2) {
      const p = this.buf[j];
      e.speed = Math.hypot(s.x - p.x, s.y - p.y) / ((s.t - p.t) / 1000);
      e.tc = (s.t + p.t) / 2;   // the estimate belongs to the middle of its window: no systematic lag in tPeak
    }
    this.buf.push(e);
    while (this.buf.length && s.t - this.buf[0].t > 1500) this.buf.shift();
    this.speed = e.speed;

    const start = this.o.startRatio * this.o.sRef;
    if (this.state === 'idle') {
      if (s.t < this.coolUntil) { this.count = 0; return null; }
      this.count = e.speed >= start ? this.count + 1 : 0;
      if (this.count >= 2) {
        const first = this.buf[this.buf.length - 2];
        this.state = 'swing';
        this.sw = { t0: first.t, peak: e.speed, tPeak: e.tc };
      }
      return null;
    }
    // swinging
    if (e.speed > this.sw.peak) { this.sw.peak = e.speed; this.sw.tPeak = e.tc; }
    const over = s.t - this.sw.t0 > this.o.maxSwingMs;
    const slowed = e.speed < this.o.endRatio * this.sw.peak && s.t - this.sw.tPeak >= 30;
    if (over || slowed) return this._finish(s.t);
    return null;
  }

  /** The input ended (finger lifted): finish a swing in progress instead of waiting for it to slow down. */
  flush(t) {
    const ev = this.state === 'swing' && this.buf.length > 2 ? this._finish(t) : null;
    this.state = 'idle'; this.count = 0; this.buf = []; this.lastT = null; this.speed = 0;
    return ev;
  }

  _lost(t) {
    if (this.state === 'swing' && this.lastT !== null && t - this.lastT > this.o.lostMs) { this.state = 'idle'; this.count = 0; }
  }

  _finish(tEnd) {
    const o = this.o, sw = this.sw;
    this.state = 'idle'; this.count = 0; this.coolUntil = tEnd + o.cooldownMs;
    const near = (t) => this.buf.reduce((b, p) => (Math.abs(p.t - t) < Math.abs(b.t - t) ? p : b), this.buf[0]);
    const peakP = near(sw.tPeak), a = near(sw.tPeak - o.dirWindowMs), b = near(sw.tPeak + o.dirWindowMs);
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const ratio = sw.peak / o.sRef;
    const rel = this.handedness === 'right' ? peakP.x : -peakP.x;
    const side = rel > 0 ? 'forehand' : 'backhand';
    const smash = typeof peakP.noseY === 'number' && peakP.y > peakP.noseY;
    let kind = 'drive';
    if (smash) kind = 'smash';
    else if (ratio < o.dropRatio) kind = 'drop';
    else if (ratio < o.lobRatio && dy > 0.5) kind = 'lob';
    let spin = dy > o.spinDir ? 'topspin' : dy < -o.spinDir ? 'slice' : 'flat';
    if (kind === 'smash' || kind === 'lob') spin = 'flat';
    if (kind === 'drop') spin = 'slice';
    const power = clamp(ratio, 0.3, 1.4);
    return {
      side, spin, kind, power, ratio, powerShot: power > 1.2, peakSpeed: sw.peak,
      tPeak: sw.tPeak, tEnd, x: peakP.x, y: peakP.y, dir: { x: dx, y: dy }, nose: peakP.noseY
    };
  }
}
