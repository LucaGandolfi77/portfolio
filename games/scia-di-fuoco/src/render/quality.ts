// Automatic quality scaling: watch the frame rate and trade pixels and particles for smoothness.

export interface QualityLevel { pixelRatio: number; particles: number }

export const LEVELS: QualityLevel[] = [
  { pixelRatio: 1.5, particles: 1 },
  { pixelRatio: 1.25, particles: 0.8 },
  { pixelRatio: 1.0, particles: 0.6 },
  { pixelRatio: 0.8, particles: 0.45 },
  { pixelRatio: 0.66, particles: 0.35 },
];

export class Quality {
  index = 0;
  fps = 60;
  private time = 0;
  private frames = 0;
  private good = 0;
  private drops = 0;
  private readonly onChange: (level: QualityLevel) => void;

  constructor(onChange: (level: QualityLevel) => void) {
    this.onChange = onChange;
  }

  get level(): QualityLevel {
    return LEVELS[this.index];
  }

  /** Call once per rendered frame with the real elapsed time. */
  sample(dt: number): void {
    if (dt > 0.25) return; // a hidden tab or a hitch, not the GPU
    this.time += dt;
    this.frames++;
    if (this.time < 2) return;
    this.fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (this.fps < 50 && this.index < LEVELS.length - 1) {
      this.index++;
      this.drops++;
      this.good = 0;
      this.onChange(this.level);
    } else if (this.fps > 57.5 && this.index > 0 && this.drops < 3) {
      if (++this.good >= 5) {
        this.good = 0;
        this.index--;
        this.onChange(this.level);
      }
    } else this.good = 0;
  }
}
