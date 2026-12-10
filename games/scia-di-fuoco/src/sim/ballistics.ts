import { GRAVITY, SHELL_SPEED } from './data.ts';

/** Low-arc elevation that lands a shell `d` metres away and `dy` metres higher. */
export function solveElevation(d: number, dy: number): number {
  const v2 = SHELL_SPEED * SHELL_SPEED;
  const root = v2 * v2 - GRAVITY * (GRAVITY * d * d + 2 * dy * v2);
  if (root < 0 || d < 1e-3) return Math.PI / 4;
  return Math.atan((v2 - Math.sqrt(root)) / (GRAVITY * d));
}

export function flightTime(d: number, dy = 0): number {
  return d / (SHELL_SPEED * Math.cos(solveElevation(d, dy)));
}

export interface Point2 { x: number; z: number }

/**
 * Where to aim so that a shell fired now meets a target moving at constant velocity.
 * Writes into `out` (no allocation) and returns the flight time.
 */
export function leadPoint(fromX: number, fromZ: number, tx: number, tz: number, vx: number, vz: number, out: Point2): number {
  let t = 0;
  for (let i = 0; i < 4; i++) {
    out.x = tx + vx * t;
    out.z = tz + vz * t;
    t = flightTime(Math.hypot(out.x - fromX, out.z - fromZ));
  }
  out.x = tx + vx * t;
  out.z = tz + vz * t;
  return t;
}
