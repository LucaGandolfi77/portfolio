/* Fan gates of the Vent Tower. Pure and clock-driven: a fan is {period, on, phase, x, y, z, hx, hz, h}; it spins for `on` seconds of every
   `period`, with a short warning (spin-up) before it starts. `off` (the breaker thrown) stops every fan for good. */
export const WARN = 0.6;
const cyc = (fan, t) => { const c = (t + fan.phase) % fan.period; return c < 0 ? c + fan.period : c; };
export const fanOn = (fan, t, off = false) => !off && cyc(fan, t) < fan.on;
/** 0..1 while the blades are about to start (the last WARN seconds of the quiet part). */
export function fanWarn(fan, t, off = false) { if (off || fanOn(fan, t)) return 0; const left = fan.period - cyc(fan, t); return left < WARN ? 1 - left / WARN : 0; }
/** Seconds until the blades are quiet / spinning again (0 when already so). */
export const nextOff = (fan, t) => (cyc(fan, t) < fan.on ? fan.on - cyc(fan, t) : 0);
export const nextOn = (fan, t) => (cyc(fan, t) < fan.on ? 0 : fan.period - cyc(fan, t));
/** Is the cat inside a spinning gate? */
export function fanHit(fan, cat, t, off = false, r = 0.12) {
  if (!fanOn(fan, t, off)) return false;
  return Math.abs(cat.x - fan.x) < fan.hx + r && Math.abs(cat.z - fan.z) < fan.hz + r && cat.y > fan.y - 0.3 && cat.y < fan.y + fan.h;
}
/** Blade spin speed (rad/s): spins up over the warning, full while on, a coast-down just after. */
export function fanSpeed(fan, t, off = false) { return fanOn(fan, t, off) ? 14 : fanWarn(fan, t, off) * 4; }
/** The quiet window is long enough to cross the gate: the level test uses this. */
export const crossTime = (fan, speed = 1.15) => (2 * Math.max(fan.hx, fan.hz) + 0.7) / speed;
