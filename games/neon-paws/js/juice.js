/* Squash and stretch: a damped spring that returns to 1. punch(j, sx, sy) sets an instant squash (sx wide, sy tall) and stepJuice eases it back
   with a small overshoot, so a landing goes flat-wide then bounces tall before it settles. Pure. */
export function createJuice() { return { sx: 1, sy: 1, vx: 0, vy: 0, k: 260, c: 13 }; }
export function punch(j, sx, sy) { j.sx = sx; j.sy = sy; j.vx = j.vy = 0; return j; }
export function stepJuice(j, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;                      // sub-steps keep the spring stable on slow frames
  for (let i = 0; i < n; i++) {
    j.vx += ((1 - j.sx) * j.k - j.vx * j.c) * h; j.vy += ((1 - j.sy) * j.k - j.vy * j.c) * h;
    j.sx += j.vx * h; j.sy += j.vy * h;
  }
  return j;
}
/** True while there is still something to see. */
export const active = (j) => Math.abs(j.sx - 1) + Math.abs(j.sy - 1) + Math.abs(j.vx) + Math.abs(j.vy) > 0.004;
/** Applies the squash to a Three object (feet stay on the ground because the model origin is at the feet); volume stays roughly the same. */
export function apply(j, obj, base = 1) { obj.scale.set(base * j.sx, base * j.sy, base * j.sx); }
