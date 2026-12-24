/**
 * Fixed-timestep accumulator. The simulation always advances in equal steps
 * (1/60 s by default), whatever the display refresh rate, so timing cues feel
 * the same at 30, 60 or 120 Hz. `advance` returns the interpolation factor
 * (0..1) between the previous and the current simulation state.
 */
export class FixedStepper {
  private acc = 0;
  /** Number of steps run by the last `advance` call. */
  lastSteps = 0;
  constructor(readonly step = 1 / 60, readonly maxFrame = 0.25) {}

  advance(frameDt: number, run: (dt: number, first: boolean) => void): number {
    this.acc += Math.min(this.maxFrame, Math.max(0, frameDt));
    let n = 0;
    while (this.acc >= this.step - 1e-9) {
      run(this.step, n === 0);
      this.acc -= this.step;
      n++;
    }
    this.lastSteps = n;
    return Math.max(0, Math.min(1, this.acc / this.step));
  }

  reset() { this.acc = 0; this.lastSteps = 0; }
}

/**
 * Tracks frame times and suggests a render quality level: 2 = full
 * resolution, 1 = half resolution and fewer particles. It only steps down
 * after a sustained slowdown and only steps up after a long smooth period.
 */
export class QualityGovernor {
  level: 1 | 2 = 2;
  private avg = 16.7;
  private slowFor = 0;
  private fastFor = 0;
  constructor(public mode: 'auto' | 'high' | 'low' = 'auto') {}

  sample(frameMs: number, dtSec: number): boolean {
    if (this.mode !== 'auto') {
      const want = this.mode === 'high' ? 2 : 1;
      const changed = want !== this.level;
      this.level = want;
      return changed;
    }
    if (frameMs > 250) return false; // ignore resume-from-background gaps
    this.avg += (frameMs - this.avg) * 0.05;
    if (this.avg > 24) { this.slowFor += dtSec; this.fastFor = 0; }
    else if (this.avg < 17.5) { this.fastFor += dtSec; this.slowFor = 0; }
    else { this.slowFor = 0; this.fastFor = 0; }
    if (this.level === 2 && this.slowFor > 2) { this.level = 1; this.slowFor = 0; return true; }
    if (this.level === 1 && this.fastFor > 8) { this.level = 2; this.fastFor = 0; return true; }
    return false;
  }
}
