/* Where athletes stand and how they run to the ball. Pure. Athletes face the net: the home team looks towards -z.
   A clip meets the ball at a fixed offset from the feet (`contacts` measured in Blender): forward f, side x, height y. */
export const RUN = 4.4;          // m/s for a speed stat of 3
export const REACT = 0.12;       // reaction time before the first step (s)
export const speedOf = (speed = 3) => RUN * (0.82 + 0.06 * Math.max(1, Math.min(5, speed)));

/** The spot where the athlete must stand so that the clip `c` meets a ball at point p. facing = -1 (home, looks to -z) or +1. */
export function spotFor(p, c, facing = -1) {
  return [p[0] - (c.x || 0) * -facing, p[2] - facing * c.f];
}
/** One step of running towards a spot (x, z). Returns the new position and whether it arrived. */
export function moveToward(pos, spot, speed, dt) {
  const dx = spot[0] - pos[0], dz = spot[1] - pos[1], d = Math.hypot(dx, dz), s = speed * dt;
  if (d <= s || d < 1e-6) return { pos: [spot[0], spot[1]], arrived: true, dir: d > 1e-6 ? [dx / d, dz / d] : [0, 0] };
  return { pos: [pos[0] + (dx / d) * s, pos[1] + (dz / d) * s], arrived: false, dir: [dx / d, dz / d] };
}
/** Can an athlete at `pos` reach `spot` before `t` seconds have passed? Returns the leftover gap (m) after running. */
export function gapAt(pos, spot, t, speed, react = REACT) {
  const d = Math.hypot(spot[0] - pos[0], spot[1] - pos[1]);
  return Math.max(0, d - Math.max(0, t - react) * speed);
}
/** Which clip to use to dig a ball: a normal dig if the athlete gets there, a dive if the remaining gap fits the dive's
 *  longer reach, else nothing. `contacts` comes from players.glb. */
export function chooseDig(pos, p, t, speed, contacts, facing = -1, react = REACT) {   // -> {clip, spot, face?}
  const dig = contacts.dig, dive = contacts.dive;
  const s1 = spotFor(p, dig, facing), g1 = gapAt(pos, s1, t - dig.t, speed, react);
  if (g1 < 0.05) return { clip: 'dig', spot: s1 };
  // a dive is thrown straight at the ball, so its long reach works in any direction
  const dx = p[0] - pos[0], dz = p[2] - pos[1], d = Math.hypot(dx, dz) || 1, s2 = [p[0] - (dx / d) * dive.f, p[2] - (dz / d) * dive.f];
  if (gapAt(pos, s2, t - dive.t, speed, react) < 0.05) return { clip: 'dive', spot: s2, face: [dx / d, dz / d] };
  return { clip: null, spot: s1 };
}
/** The inverse of spotFor: where the clip meets the ball when the athlete stands at `spot`. */
export function contactPoint(spot, c, facing = -1) { return [spot[0] + (c.x || 0) * -facing, c.y, spot[1] + facing * c.f]; }
/** How long (s) an athlete stays on the spot after starting each one-shot clip (frames / 30 x 0.92). */
export const DUR = { dig: 0.74, dive: 0.92, set: 0.74, jump_set: 0.92, spike: 0.92, shot: 0.92, block: 0.92, serve_float: 1.1, serve_jump: 1.22 };
