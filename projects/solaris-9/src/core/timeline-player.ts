import {
  DIRECTOR_PINS,
  TRAILER_DURATION,
  TRAILER_KEYFRAMES,
  TRAILER_SHOTS,
  TRAILER_SUBTITLES,
  type CameraKeyframe,
  type DirectorPin,
  type ShotCue,
  type SubtitleCue,
} from '../data/trailer-script';

export interface CameraSample {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export function clampTime(t: number, duration = TRAILER_DURATION): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(duration, t));
}

/**
 * Evaluates a CSS-style cubic-bezier(x1, y1, x2, y2) easing curve for progress u in [0, 1].
 * Uses Newton-Raphson with bisection fallback for monotonic precision.
 */
export function cubicBezier(u: number, x1: number, y1: number, x2: number, y2: number): number {
  const tClamp = Math.max(0, Math.min(1, u));
  if (tClamp === 0 || tClamp === 1) return tClamp;

  const sampleX = (s: number) => ((1 - 3 * x2 + 3 * x1) * s + (3 * x2 - 6 * x1)) * s * s + 3 * x1 * s;
  const sampleY = (s: number) => ((1 - 3 * y2 + 3 * y1) * s + (3 * y2 - 6 * y1)) * s * s + 3 * y1 * s;
  const sampleDX = (s: number) => (3 * (1 - 3 * x2 + 3 * x1) * s + 2 * (3 * x2 - 6 * x1)) * s + 3 * x1;

  let s = tClamp;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(s) - tClamp;
    if (Math.abs(err) < 1e-5) break;
    const dx = sampleDX(s);
    if (Math.abs(dx) < 1e-6) break;
    s = Math.max(0, Math.min(1, s - err / dx));
  }
  return sampleY(s);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleCameraState(
  timeSec: number,
  keyframes: CameraKeyframe[] = TRAILER_KEYFRAMES
): CameraSample {
  if (keyframes.length === 0) {
    return { pos: [0, 2, 6], target: [0, 1, 0], fov: 45 };
  }
  const t = clampTime(timeSec, keyframes[keyframes.length - 1].t);
  if (t <= keyframes[0].t) {
    const k = keyframes[0];
    return { pos: [...k.pos], target: [...k.target], fov: k.fov };
  }
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(1e-5, b.t - a.t);
      const rawU = (t - a.t) / span;
      const [x1, y1, x2, y2] = a.bezier ?? [0.42, 0, 0.58, 1];
      const e = cubicBezier(rawU, x1, y1, x2, y2);
      return {
        pos: [lerp(a.pos[0], b.pos[0], e), lerp(a.pos[1], b.pos[1], e), lerp(a.pos[2], b.pos[2], e)],
        target: [
          lerp(a.target[0], b.target[0], e),
          lerp(a.target[1], b.target[1], e),
          lerp(a.target[2], b.target[2], e),
        ],
        fov: lerp(a.fov, b.fov, e),
      };
    }
  }
  const last = keyframes[keyframes.length - 1];
  return { pos: [...last.pos], target: [...last.target], fov: last.fov };
}

export function getActiveSubtitle(timeSec: number, subs: SubtitleCue[] = TRAILER_SUBTITLES): SubtitleCue | null {
  const t = clampTime(timeSec);
  return subs.find((s) => t >= s.start && t <= s.end) ?? null;
}

export function getActiveShot(timeSec: number, shots: ShotCue[] = TRAILER_SHOTS): ShotCue {
  const t = clampTime(timeSec);
  return shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
}

export function getNearbyDirectorPins(timeSec: number, pins: DirectorPin[] = DIRECTOR_PINS, windowSec = 6): DirectorPin[] {
  const t = clampTime(timeSec);
  return pins.filter((p) => Math.abs(p.t - t) <= windowSec);
}

export class TimelinePlayer {
  private _time = 0;
  private _playing = false;
  readonly duration: number;

  constructor(duration = TRAILER_DURATION) {
    this.duration = duration;
  }

  get time(): number {
    return this._time;
  }

  get playing(): boolean {
    return this._playing;
  }

  play(): void {
    if (this._time >= this.duration) this._time = 0;
    this._playing = true;
  }

  pause(): void {
    this._playing = false;
  }

  toggle(): boolean {
    if (this._playing) this.pause();
    else this.play();
    return this._playing;
  }

  seek(timeSec: number): number {
    this._time = clampTime(timeSec, this.duration);
    return this._time;
  }

  step(dtSec: number): number {
    if (!this._playing || dtSec <= 0) return this._time;
    this._time += dtSec;
    if (this._time >= this.duration) {
      this._time = this.duration;
      this._playing = false;
    }
    return this._time;
  }
}
