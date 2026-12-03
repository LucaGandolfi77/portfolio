/* Freestyle: spots tricks from the sim, one step at a time, and keeps a combo going. */
import { rotate, vec } from '../sim/math.js';

const UP = vec(0, 1, 0), up = vec();
const FULL = 2 * Math.PI * 0.93;
export const POINTS = { roll: 100, flip: 100, loop: 250, dive: 150, proximity: 40, gap: 120, orbit: 200 };
export const COMBO_SECONDS = 4;

export const createTricks = () => ({
  score: 0, combo: 0, since: 99, last: '', roll: 0, flip: 0, calmRoll: 0, calmFlip: 0,
  fall: 0, near: 0, angle: null, orbit: 0
});

function award(s, name) {
  s.combo = s.since < COMBO_SECONDS ? Math.min(5, s.combo + 1) : 1;
  // the same trick twice running is worth half
  s.score += Math.round(POINTS[name] * s.combo * (name === s.last && name !== 'proximity' ? 0.5 : 1));
  s.since = 0;
  s.last = name;
}

/* distance to the nearest solid surface, floor included */
function clearance(p, boxes) {
  let best = p.y;
  for (const b of boxes) {
    const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x);
    const dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y);
    const dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
    best = Math.min(best, Math.hypot(dx, dy, dz));
  }
  return best;
}

export function trackTricks(s, quad, hit, dt, { boxes, landmark }) {
  s.since += dt;
  if (s.since >= COMBO_SECONDS) s.combo = 0;
  if (hit.speed > 1.8) { s.combo = 0; s.since = 99; }
  const flat = Math.hypot(quad.vel.x, quad.vel.z);
  const speed = Math.hypot(flat, quad.vel.y);
  const upright = rotate(quad.q, UP, up).y > 0.5;
  for (const [axis, w, calm] of [['roll', quad.omega.z, 'calmRoll'], ['flip', quad.omega.x, 'calmFlip']]) {
    s[axis] += w * dt;
    s[calm] = Math.abs(w) < 1.5 ? s[calm] + dt : 0;
    if (Math.abs(s[axis]) >= FULL && upright) {
      award(s, axis === 'flip' && flat > 6 ? 'loop' : axis);
      s[axis] = 0;
    }
    if (s[calm] > 0.25) s[axis] = 0;
  }
  s.fall = quad.vel.y < -5 ? s.fall - quad.vel.y * dt : (s.fall >= 7 && award(s, 'dive'), 0);
  s.near = speed > 7 && quad.pos.y > 0.4 && clearance(quad.pos, boxes) < 1.6 ? s.near + dt : 0;
  if (s.near >= 0.4) { award(s, 'proximity'); s.near = 0; }
  if (hit.gate >= 0) award(s, 'gap');
  if (landmark && Math.hypot(quad.pos.x - landmark.x, quad.pos.z - landmark.z) < landmark.r && flat > 2) {
    const angle = Math.atan2(quad.pos.z - landmark.z, quad.pos.x - landmark.x);
    if (s.angle !== null) s.orbit += Math.atan2(Math.sin(angle - s.angle), Math.cos(angle - s.angle));
    s.angle = angle;
    if (Math.abs(s.orbit) >= 2 * Math.PI) { award(s, 'orbit'); s.orbit = 0; }
  } else { s.angle = null; s.orbit = 0; }
}
