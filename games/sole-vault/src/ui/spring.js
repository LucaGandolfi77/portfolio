/* Damped springs for UI and 3D motion. When motion is reduced, springs snap. */

export const motion = { reduced: false };

export class Spring {
  constructor(value = 0, { stiffness = 170, damping = 18 } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.k = stiffness;
    this.d = damping;
  }

  set(v) { this.value = this.target = v; this.velocity = 0; return this; }
  to(v) { this.target = v; return this; }
  kick(v) { this.velocity += v; return this; }

  step(dt) {
    if (motion.reduced) { this.value = this.target; this.velocity = 0; return this.value; }
    let t = Math.min(dt, 0.05);
    while (t > 0) {                              // sub-steps keep stiff springs stable
      const h = Math.min(t, 1 / 120);
      const a = -this.k * (this.value - this.target) - this.d * this.velocity;
      this.velocity += a * h;
      this.value += this.velocity * h;
      t -= h;
    }
    return this.value;
  }

  get settled() { return Math.abs(this.value - this.target) < 1e-3 && Math.abs(this.velocity) < 1e-3; }
}

/** Animates a DOM property with a spring until settled. Returns a cancel function. */
export function springDom(from, to, apply, opts) {
  const s = new Spring(from, opts).to(to);
  let raf = 0;
  let last = performance.now();
  const tick = (now) => {
    const v = s.step((now - last) / 1000);
    last = now;
    apply(v);
    if (!s.settled) raf = requestAnimationFrame(tick);
    else apply(to);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
