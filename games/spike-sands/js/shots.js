/* From a touch to a ball: where it should go (a target on the sand or in the air) and how high it flies, given the kind of touch,
   its timing band, the gesture and the athlete's stats. The real physics (ball.js) then decides if it is in, out or in the net. Pure. */
import { QUALITY } from './timing.js';
import { aim, createBall, predict } from './ball.js';

export const SETTER_Z = 2.4;        // where a dig is aimed (m from the net)
export const ATTACK_Z = 0.9;        // where a set is aimed
const BAD = new Set(['net', 'antenna', 'under']);
/** A random point around `to`, up to `spread` metres away. */
function around(to, spread, rand) { const a = rand() * Math.PI * 2, d = spread * (0.4 + 0.6 * rand()); return [to[0] + Math.cos(a) * d, to[1], to[2] + Math.sin(a) * d]; }
/** Raises the apex until the ball clears the net and the antennas (the flattest valid arc). */
export function clearApex(from, to, apex) {
  for (let i = 0; i < 16; i++) {
    const pr = predict(createBall(from, aim(from, to, apex).v), to[1]);
    if (pr && !pr.events.some((e) => BAD.has(e.type))) return apex;
    apex += 0.2;
  }
  return apex;
}
export const lateral = (dir) => (dir && /left/.test(dir) ? -1 : dir && /right/.test(dir) ? 1 : 0);

/** The depth (m from the net) in [lo, hi] at width x that is farthest from the defenders. far: -1 / +1, the half the ball goes to. */
export function openDepth(foes, x, far, lo, hi) {
  let best = lo, bd = -1;
  for (let k = 0; k < 8; k++) { const z = lo + ((hi - lo) * k) / 7, d = Math.min(...foes.map((f) => Math.hypot(f[0] - x, f[1] - far * z))); if (d > bd) { bd = d; best = z; } }
  return best;
}
/** The fire spike: the straightest, fastest flight from `from` to `to` that still clears the net. Returns the velocity. */
export function fireVelocity(from, to) {
  for (let T = 0.46; T < 1; T += 0.03) {
    const v = [(to[0] - from[0]) / T * 1.09, (to[1] - from[1]) / T + 4.905 * T, (to[2] - from[2]) / T * 1.09], pr = predict(createBall(from, v), to[1]);
    if (pr && !pr.events.some((e) => BAD.has(e.type) || e.type === 'cord')) return v;
  }
  return aim(from, to, clearApex(from, to, from[1] + 0.1)).v;
}

/** kind: serve | dig | set | spike | shot. dir: left | right | up | ... in WORLD x. side: +1 / -1 of the team that hits.
 *  aimAt: the spot a dig or a set is meant for. Returns {to, apex}; the caller turns it into a velocity with aim(). */
export function shotFor({ kind, band, dir = null, from, side, stats = {}, rand, aimAt = null, foes = null }) {
  const q = QUALITY[band] || QUALITY.weak, far = -side, power = stats.power || 3, lat = lateral(dir);
  let to, apex, cross = true;
  /** The depth (m from the net) in [lo, hi] that is farthest from the defenders: the athlete reads the open court. */
  const depth = (x, lo, hi) => {
    if (!foes) return far * (lo + rand() * (hi - lo));
    return far * (openDepth(foes, x, far, lo, hi) + (rand() - 0.5) * 0.4);
  };
  if (kind === 'serve') { to = [lat * 2.3 + (rand() - 0.5) * 1.2, 0.3, far * (3.2 + rand() * 4.2)]; apex = 4.9 - 0.2 * power; }
  else if (kind === 'serve_jump') { to = [lat * 2.6 + (rand() - 0.5) * 1.6, 0.3, far * (3.5 + rand() * 4.4)]; apex = 3.9 - 0.15 * power; }
  else if (kind === 'spike') { to = [lat * 3.0 + (rand() - 0.5) * 0.6, 0.3, depth(lat * 3.0, 2.4, 6.6)]; apex = from[1] + 0.1 + (5 - power) * 0.06 + (1 - q.power) * 2; }
  else if (kind === 'shot') { to = [lat * 2.4 + (rand() - 0.5) * 0.6, 0.3, depth(lat * 2.4, 1.0, 2.8)]; apex = from[1] + 0.55; }
  else if (kind === 'dig') { cross = false; to = [...aimAt]; apex = 4.5 * q.apex; }
  else { cross = false; to = [...aimAt]; apex = dir === 'up' ? 6.2 : 4.8; }                     // set (a swipe up sets it higher)
  to = around(to, q.spread * (kind === 'set' ? 0.9 : kind === 'serve_jump' ? 1.4 : 1), rand);
  if (!cross) to[2] = side * Math.max(0.6, Math.abs(to[2]));                                    // a dig or a set stays on its own side
  if (cross && band !== 'miss') apex = clearApex(from, to, apex);
  return { to, apex };
}

/** The side (world x: left | center | right) of the open court, farthest from the defenders; ai.js uses it to read the game. */
export function openSide(foes, side) {
  let best = 'center', bd = -1;
  for (const [name, x] of [['left', -3], ['center', 0], ['right', 3]]) {
    const d = Math.min(...foes.map((f) => Math.min(...[2, 4, 6].map((z) => Math.hypot(f[0] - x, f[1] + side * z))))); const m = Math.max(...[2, 4, 6].map((z) => Math.min(...foes.map((f) => Math.hypot(f[0] - x, f[1] + side * z)))));
    if (m > bd) { bd = m; best = name; } void d;
  }
  return best;
}
