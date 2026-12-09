/* Pure geometry and ballistics helpers: aim solving, swept hit tests against a ship's hull box, line of sight. */
import { GRAVITY } from './data.js';

export const hull = { t: 0, face: 0, nx: 0, ny: 0, nz: 0, lx: 0, ly: 0, lz: 0, dx: 0, dy: 0, dz: 0 };
export const aim = { vx: 0, vy: 0, vz: 0, t: 0, reach: true };

/* Low-arc launch velocity from (sx,sy,sz) to (tx,ty,tz). Falls back to 45 degrees when out of reach. */
export function solveAim(sx, sy, sz, tx, ty, tz, speed, g = GRAVITY) {
  const dx = tx - sx, dz = tz - sz, dy = ty - sy;
  const d = Math.hypot(dx, dz) || 1e-6;
  const v2 = speed * speed;
  const disc = v2 * v2 - g * (g * d * d + 2 * dy * v2);
  let ang;
  if (disc < 0) { ang = Math.PI / 4; aim.reach = false; } else {
    ang = Math.atan((v2 - Math.sqrt(disc)) / (g * d));
    aim.reach = true;
  }
  const h = Math.cos(ang) * speed;
  aim.vx = dx / d * h; aim.vz = dz / d * h; aim.vy = Math.sin(ang) * speed;
  aim.t = d / h;
  return aim;
}

/* Swept segment (world) vs the hull box of `s`. Fills `hull`; returns true on entry. */
export function segmentHull(s, x0, y0, z0, x1, y1, z1) {
  const c = Math.cos(s.h), n = Math.sin(s.h);
  const ax = x0 - s.x, az = z0 - s.z, bx = x1 - s.x, bz = z1 - s.z;
  const p0x = ax * c - az * n, p0z = ax * n + az * c, p0y = y0 - s.y;
  const p1x = bx * c - bz * n, p1z = bx * n + bz * c, p1y = y1 - s.y;
  const hx = s.W / 2, hz = s.L / 2, ylo = -0.4 * s.H, yhi = 0.6 * s.H;
  const dx = p1x - p0x, dy = p1y - p0y, dz = p1z - p0z;
  let t0 = 0, t1 = 1, face = -1, sign = 0, axis = -1;
  for (let a = 0; a < 3; a++) {
    const p = a === 0 ? p0x : a === 1 ? p0y : p0z;
    const d = a === 0 ? dx : a === 1 ? dy : dz;
    const lo = a === 0 ? -hx : a === 1 ? ylo : -hz;
    const hi = a === 0 ? hx : a === 1 ? yhi : hz;
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let ta = (lo - p) / d, tb = (hi - p) / d, sg = -1;
    if (ta > tb) { const q = ta; ta = tb; tb = q; sg = 1; }
    if (ta > t0) { t0 = ta; axis = a; sign = sg; }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return false;
  }
  hull.t = t0;
  hull.lx = p0x + dx * t0; hull.ly = p0y + dy * t0; hull.lz = p0z + dz * t0;
  const len = Math.hypot(dx, dy, dz) || 1;
  hull.dx = dx / len; hull.dy = dy / len; hull.dz = dz / len;
  hull.nx = hull.ny = hull.nz = 0;
  if (axis < 0) { hull.face = 0; hull.nx = 1; return true; }          // started inside
  if (axis === 0) { hull.face = 0; hull.nx = sign; }                   // belt
  else if (axis === 2) { hull.face = 1; hull.nz = sign; }              // bow / stern
  else { hull.face = sign > 0 ? 2 : 3; hull.ny = sign; }               // deck / keel
  return true;
}

/* Is the world point inside a ship's box inflated by `pad` (torpedoes, arcs)? */
export function insideHull(s, x, y, z, pad) {
  const c = Math.cos(s.h), n = Math.sin(s.h);
  const ax = x - s.x, az = z - s.z;
  const lx = ax * c - az * n, lz = ax * n + az * c, ly = y - s.y;
  return Math.abs(lx) <= s.W / 2 + pad && Math.abs(lz) <= s.L / 2 + pad && ly >= -0.4 * s.H - pad && ly <= 0.6 * s.H + pad;
}

/* Does the segment pass through an island column or a smoke cloud? */
export function losBlocked(w, x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dz = z1 - z0, dy = y1 - y0;
  const l2 = dx * dx + dz * dz + dy * dy || 1;
  for (let i = 0; i < w.islands.length; i++) {
    const o = w.islands[i];
    const hx = dx * dx + dz * dz || 1;
    let t = ((o.x - x0) * dx + (o.z - z0) * dz) / hx;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = x0 + dx * t - o.x, pz = z0 + dz * t - o.z;
    if (px * px + pz * pz < o.r * o.r * 0.8) {
      const y = y0 + dy * t;
      if (y > o.bottom && y < o.top) return true;
    }
  }
  for (let i = 0; i < w.smokes.length; i++) {
    const o = w.smokes[i];
    if (o.life <= 0) continue;
    let t = ((o.x - x0) * dx + (o.y - y0) * dy + (o.z - z0) * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = x0 + dx * t - o.x, py = y0 + dy * t - o.y, pz = z0 + dz * t - o.z;
    if (px * px + py * py + pz * pz < o.r * o.r) return true;
  }
  return false;
}

export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
