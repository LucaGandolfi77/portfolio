/* Controls, source-agnostic. Three sources feed one Controller: the arms (MediaPipe pose), a finger drag, the keyboard.
 * Everything here is pure (no DOM) so the mapping can be unit-tested with fake landmarks.
 * Output axes: climb +1 = up, yaw +1 = right (as seen on screen), roll +1 = right wing down, dive = boolean. */
import { clamp, damp } from './util.js';

export const LS = 11, RS = 12, LE = 13, RE = 14, LW = 15, RW = 16;   // MediaPipe pose landmark indices (left/right of the subject)

/**
 * Arms -> targets. `p` is the landmark array ({x,y,visibility}, x/y in 0..1 of the camera image, NOT mirrored).
 * The preview is mirrored, so x is mirrored here too: gestures match what you see on screen.
 * Writes into `out` {climb,yaw,roll,dive} and returns the number of arms seen (0..2).
 */
export function poseToTargets(p, opts, out) {
  out.climb = 0; out.yaw = 0; out.roll = 0; out.dive = false;
  if (!p) return 0;
  const arms = [];
  for (const [sh, wr] of [[LS, LW], [RS, RW]]) {
    const s = p[sh], w = p[wr];
    if (!s || !w || (w.visibility ?? 1) < 0.4 || (s.visibility ?? 1) < 0.4) continue;
    arms.push({ up: clamp((s.y - w.y) * 2.6, -1, 1), lat: clamp(((1 - s.x) - (1 - w.x)) * 3.0, -1, 1), x: 1 - w.x, y: w.y });
  }
  if (!arms.length) return 0;
  const k = opts && Number.isFinite(opts.sensitivity) ? opts.sensitivity : 1;
  let up = 0, lat = 0;
  for (const a of arms) { up += a.up; lat += a.lat; }
  out.climb = clamp((opts && opts.invClimb ? -1 : 1) * (up / arms.length) * k, -1, 1);
  out.yaw = clamp((opts && opts.invYaw ? -1 : 1) * (lat / arms.length) * k, -1, 1);
  if (arms.length === 2) {
    // one arm up and one down -> bank towards the lowered arm (arms[0] = left shoulder side as seen in the mirror)
    out.roll = clamp((opts && opts.invRoll ? -1 : 1) * clamp((arms[1].y - arms[0].y) * 3.4, -1, 1) * k, -1, 1);
    out.dive = Math.hypot(arms[0].x - arms[1].x, (arms[0].y - arms[1].y) * 1.4) < 0.14;
  }
  return arms.length;
}

/** Keyboard state -> targets. keys: a Set of KeyboardEvent.code values. Banks automatically into the turn. */
export function keysToTargets(keys, opts, out) {
  const has = (...c) => c.some((k) => keys.has(k));
  const up = has('ArrowUp', 'KeyW') ? 1 : 0, down = has('ArrowDown', 'KeyS') ? 1 : 0;
  const right = has('ArrowRight', 'KeyD') ? 1 : 0, left = has('ArrowLeft', 'KeyA') ? 1 : 0;
  out.climb = (up - down) * (opts && opts.invClimb ? -1 : 1);
  out.yaw = (right - left) * (opts && opts.invYaw ? -1 : 1);
  out.roll = out.yaw * 0.9 * (opts && opts.invRoll ? -1 : 1);
  out.dive = has('Space', 'ShiftLeft', 'ShiftRight');
  return up + down + right + left + (out.dive ? 1 : 0);
}

/** Finger drag (dx,dy in px from the touch start) -> targets. A drag of `reach` px is full deflection; a small dead zone avoids jitter. */
export function stickToTargets(dx, dy, reach, dive, opts, out) {
  const dead = 0.08, k = opts && Number.isFinite(opts.sensitivity) ? opts.sensitivity : 1;
  const sh = (v) => { const a = Math.abs(v); return a < dead ? 0 : Math.sign(v) * clamp(((a - dead) / (1 - dead)) * k, 0, 1); };
  out.yaw = sh(dx / reach) * (opts && opts.invYaw ? -1 : 1);
  out.climb = sh(-dy / reach) * (opts && opts.invClimb ? -1 : 1);       // finger up = climb
  out.roll = out.yaw * 0.9 * (opts && opts.invRoll ? -1 : 1);
  out.dive = !!dive;
  return 1;
}

export const POSE_FRESH = 0.5;       // seconds: a pose older than this is considered lost

/** Merges the sources and smooths them. Pose beats finger beats keyboard; losing the pose eases everything back to level. */
export class Controller {
  constructor() {
    this.climb = 0; this.yaw = 0; this.roll = 0; this.dive = false; this.source = 'none'; this.arms = 0;
    this.t = 0; this.poseAt = -99;
    this.pose = { climb: 0, yaw: 0, roll: 0, dive: false };
    this.stick = { climb: 0, yaw: 0, roll: 0, dive: false, on: false };
    this.keys = { climb: 0, yaw: 0, roll: 0, dive: false, on: false };
  }
  setPose(targets, arms) { if (arms > 0) { Object.assign(this.pose, targets); this.poseAt = this.t; } this.arms = arms; }
  setStick(targets, on) { Object.assign(this.stick, targets); this.stick.on = on; }
  setKeys(targets, on) { Object.assign(this.keys, targets); this.keys.on = on; }
  reset() { this.climb = this.yaw = this.roll = 0; this.dive = false; this.stick.on = false; this.keys.on = false; this.poseAt = -99; this.arms = 0; }
  update(dt) {
    this.t += dt;
    const poseLive = this.t - this.poseAt < POSE_FRESH;
    if (!poseLive) this.arms = 0;
    let src = null;
    if (poseLive) { src = this.pose; this.source = 'pose'; }
    else if (this.stick.on) { src = this.stick; this.source = 'touch'; }
    else if (this.keys.on) { src = this.keys; this.source = 'keys'; }
    else this.source = 'none';
    const tc = src ? src.climb : 0, ty = src ? src.yaw : 0, tr = src ? src.roll : 0;
    const rate = src ? (this.source === 'pose' ? 5 : 9) : 4;
    this.climb = damp(this.climb, tc, rate, dt);
    this.yaw = damp(this.yaw, ty, rate, dt);
    this.roll = damp(this.roll, tr, rate + 1, dt);
    this.dive = src ? !!src.dive : false;
    return this;
  }
}
