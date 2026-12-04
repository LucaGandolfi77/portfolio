/* Ball physics for beach volley: gravity, quadratic air drag, the net (tape, body, cord), the antennas and the sand.
   Pure: no DOM, no Three. Game coordinates: x right, y up, z towards the home side; the net stands on z = 0.
   The court is 8 x 16 m (x in [-4, 4], z in [-8, 8]); the net is 1 m tall with its top at `net` (2.43 m by default). */
export const GRAV = 9.81, R = 0.105, DRAG = 0.028;
export const COURT = { hw: 4, hl: 8, net: 2.43 };
const SUB = 1 / 240;

export function createBall(p = [0, 1, 0], v = [0, 0, 0]) { return { p: [...p], v: [...v], spin: 0, landed: false, crossed: 0 }; }
export const cloneBall = (b) => ({ ...b, p: [...b.p], v: [...b.v] });

function sub(b, h) {
  const [vx, vy, vz] = b.v, s = Math.hypot(vx, vy, vz), k = DRAG * s;
  b.v[0] -= k * vx * h; b.v[1] -= (GRAV + k * vy) * h; b.v[2] -= k * vz * h;
  b.p[0] += b.v[0] * h; b.p[1] += b.v[1] * h; b.p[2] += b.v[2] * h;
}

/** Advances the ball by dt seconds. Returns the events of this step, in order: {type: 'cord'|'net'|'antenna'|'outside'|'under'|'over'|'land', p}. */
export function stepBall(b, dt, court = COURT) {
  const ev = [];
  if (b.landed) return ev;
  let left = Math.min(dt, 0.1);
  while (left > 1e-9) {
    const h = Math.min(SUB, left); left -= h;
    const z0 = b.p[2], y0 = b.p[1], x0 = b.p[0];
    sub(b, h);
    const z1 = b.p[2];
    if ((z0 > 0) !== (z1 > 0) && z0 !== z1) {                       // crossed the plane of the net this sub-step
      const f = z0 / (z0 - z1), y = y0 + (b.p[1] - y0) * f, x = x0 + (b.p[0] - x0) * f, ax = Math.abs(x), dir = Math.sign(z1 - z0);
      if (ax <= court.hw && y <= court.net + R && y >= court.net - 1 - R) {
        if (y >= court.net - R * 0.5) {                               // the white tape: a net cord, the ball pops up and goes on, slower
          b.v[2] *= 0.35; b.v[1] = Math.abs(b.v[1]) * 0.25 + 0.9; b.v[0] *= 0.6; ev.push({ type: 'cord', p: [x, y, 0] });
          b.crossed = dir;
        } else {                                                      // the mesh: it drops back on the side it came from
          b.p[2] = -dir * (R + 0.01); b.v[2] = -b.v[2] * 0.15; b.v[0] *= 0.4; b.v[1] = Math.min(b.v[1], 0) * 0.3; ev.push({ type: 'net', p: [x, y, 0] });
        }
      } else if (ax > court.hw && ax <= court.hw + 0.04 && y <= court.net + 0.8 && y >= court.net - 1) {
        b.p[2] = -dir * (R + 0.01); b.v[2] = -b.v[2] * 0.3; ev.push({ type: 'antenna', p: [x, y, 0] });
      } else {
        b.crossed = dir;
        ev.push({ type: y < court.net - 1 ? 'under' : ax > court.hw ? 'outside' : 'over', p: [x, y, 0] });
      }
    }
    if (b.p[1] <= R) { b.p[1] = R; b.landed = true; ev.push({ type: 'land', p: [...b.p] }); b.v = [0, 0, 0]; break; }
  }
  b.spin += dt;
  return ev;
}

/** Simulates a copy of the ball until it comes DOWN through height y (or lands). Returns {t, p, v, events} or null. */
export function predict(b, y = R, { maxT = 8, court = COURT } = {}) {
  const c = cloneBall(b); let t = 0; const events = [];
  while (t < maxT) {
    const py = c.p[1], pp = [...c.p];
    const ev = stepBall(c, 1 / 120, court); t += 1 / 120; events.push(...ev);
    if (c.v[1] <= 0 && py >= y && c.p[1] <= y) {
      const f = (py - y) / ((py - c.p[1]) || 1);
      return { t: t - (1 - f) / 120, p: [pp[0] + (c.p[0] - pp[0]) * f, y, pp[2] + (c.p[2] - pp[2]) * f], v: [...c.v], events };
    }
    if (c.landed) return y <= R + 1e-6 ? { t, p: [...c.p], v: [0, 0, 0], events } : null;
  }
  return null;
}

/** Highest point the ball will reach from now (ignores the net). */
/** When (seconds from now) and where a flying ball passes the plane of the net (z = 0), ignoring the net itself. null if it never does. */
export function netCross(b, { maxT = 4 } = {}) {
  const c = cloneBall(b); let t = 0;
  while (t < maxT && !c.landed) {
    const z0 = c.p[2], p0 = [...c.p]; sub(c, 1 / 240); t += 1 / 240;
    if ((z0 > 0) !== (c.p[2] > 0) && z0 !== c.p[2]) { const f = z0 / (z0 - c.p[2]); return { t: t - (1 - f) / 240, p: [p0[0] + (c.p[0] - p0[0]) * f, p0[1] + (c.p[1] - p0[1]) * f, 0], v: [...c.v] }; }
    if (c.p[1] <= R) break;
  }
  return null;
}
export function apexOf(b) { const c = cloneBall(b); let top = c.p[1]; for (let i = 0; i < 1200 && c.v[1] > 0; i++) { sub(c, SUB); top = Math.max(top, c.p[1]); } return top; }

/** Initial velocity that sends a ball from `from` up to about `apex` and down through `to` (x, y, z) despite drag.
 *  A few shooting iterations on top of the drag-free answer. Returns {v, t} (t = flight time to `to`). */
export function aim(from, to, apex) {
  apex = Math.max(apex, from[1] + 0.05, to[1] + 0.05);
  const g = GRAV, up = Math.sqrt(2 * g * (apex - from[1])), tu = up / g, td = Math.sqrt(2 * (apex - to[1]) / g);
  let T = tu + td, v = [(to[0] - from[0]) / T, up, (to[2] - from[2]) / T];
  let best = null;
  for (let i = 0; i < 12; i++) {
    const b = createBall(from, v), r = predict(b, to[1], { court: { hw: 99, hl: 99, net: -99 } });
    if (!r) { v[1] *= 1.05; continue; }
    best = { v: [...v], t: r.t };
    const top = apexOf(createBall(from, v));
    const ex = to[0] - r.p[0], ez = to[2] - r.p[2], ey = apex - top;
    if (Math.abs(ex) < 0.01 && Math.abs(ez) < 0.01 && Math.abs(ey) < 0.03) break;
    v[0] += ex / r.t; v[2] += ez / r.t; v[1] = Math.max(0.5, v[1] + (ey * g) / Math.max(1, v[1]));            // d(apex)/d(vy) ~ vy/g
  }
  return best || { v, t: T };
}

/** Is a ball landing at (x, z) in the half court `side` (+1 home, -1 away)? A ball touching the tape is in. */
export function inCourt(x, z, side, court = COURT) {
  return Math.abs(x) <= court.hw + R && side * z >= -R && side * z <= court.hl + R;
}
export const sideOf = (z) => (z >= 0 ? 1 : -1);
