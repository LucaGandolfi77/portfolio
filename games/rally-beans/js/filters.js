/* One-Euro filter (Casiez et al. 2012): heavy smoothing when the signal is slow, little lag when it is fast.
   Pure module, no DOM. Parameters are unit-dependent: here the signal is in image-normalised
   coordinates (0..1 per frame width/height), so a fast swing is ~1-3 units/second. */

const alpha = (cutoff, dt) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class OneEuro {
  constructor({ minCutoff = 1.2, beta = 6, dCutoff = 1 } = {}) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.reset();
  }
  reset() { this.x = null; this.dx = 0; this.t = null; }
  /** @param {number} v value  @param {number} t time in seconds */
  filter(v, t) {
    if (this.x === null || this.t === null || t <= this.t) { this.x = v; this.t = t; this.dx = 0; return v; }
    const dt = t - this.t;
    const rawDx = (v - this.x) / dt;
    this.dx += alpha(this.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (v - this.x);
    this.t = t;
    return this.x;
  }
}

/** Smooths x and y of a fixed set of landmark indices; visibility is passed through. */
export class LandmarkSmoother {
  constructor(indices, opts) {
    this.indices = indices;
    this.fx = new Map(indices.map((i) => [i, new OneEuro(opts)]));
    this.fy = new Map(indices.map((i) => [i, new OneEuro(opts)]));
  }
  reset() { this.fx.forEach((f) => f.reset()); this.fy.forEach((f) => f.reset()); }
  /** @returns a new landmark array (same length); indices not listed are copied unchanged. */
  apply(landmarks, tSeconds) {
    const out = landmarks.map((p) => ({ ...p }));
    for (const i of this.indices) {
      const p = landmarks[i];
      if (!p) continue;
      if ((p.visibility ?? 1) < 0.3) { this.fx.get(i).reset(); this.fy.get(i).reset(); continue; }
      out[i].x = this.fx.get(i).filter(p.x, tSeconds);
      out[i].y = this.fy.get(i).filter(p.y, tSeconds);
    }
    return out;
  }
}
