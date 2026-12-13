/* The ring course: a seeded chain of golden rings, always a few ahead of the bird. Deterministic per seed, so it can be tested.
 * A ring is "missed" when it is left well behind; the course simply carries on, so you can never get stuck. */
import { clamp, lerp, mulberry32, wrapAngle } from './util.js';
import { groundY, WORLD_R, MAX_Y } from './terrain.js';

export const RING_R = 2.2;           // radius of the ring model (units)
export const AHEAD = 5;              // rings generated ahead of the target
export const MISS_BEHIND = 150;      // metres behind the player before a ring counts as missed
export const MISS_ANY = 320;

export const ringScale = (d) => lerp(1.15, 0.78, d);      // rings shrink as the run gets harder (first ones are generous)

export function createCourse(seed = 1, x = 0, y = 95, z = 0, heading = 0) {
  const c = { seed, rng: null, pts: [], next: 0, collected: 0, missed: 0, events: [] };
  return resetCourse(c, seed, x, y, z, heading);
}

export function resetCourse(c, seed, x = 0, y = 95, z = 0, heading = 0) {
  c.seed = seed; c.rng = mulberry32(seed); c.pts.length = 0; c.next = 0; c.collected = 0; c.missed = 0; c.events.length = 0;
  c.pts.push({ x, y, z, heading, d: 0, scale: ringScale(0), got: false, gone: false });     // pts[0] = the take-off point (not a ring)
  c.next = 1;
  ensure(c, 1);
  // the first ring is dead ahead, level, and close: you always get the first one
  const r = c.pts[1];
  r.x = x + Math.sin(heading) * 70; r.z = z + Math.cos(heading) * 70; r.y = y - 4; r.heading = heading;
  ensure(c, c.next + AHEAD);
  return c;
}

function gen(c, k) {
  const prev = c.pts[k - 1], rng = c.rng;
  const d = clamp((k - 1) / 36, 0, 1);
  const maxTurn = lerp(0.45, 0.85, d);
  let h = prev.heading + (rng() * 2 - 1) * maxTurn;
  const dist = Math.hypot(prev.x, prev.z);
  if (dist > WORLD_R * 0.7) {                                    // keep the chain inside the world
    const toCentre = Math.atan2(-prev.x, -prev.z);
    h += wrapAngle(toCentre - h) * clamp((dist - WORLD_R * 0.7) / (WORLD_R * 0.2), 0, 1);
  }
  const gap = lerp(70, 115, rng()) * (1 + 0.3 * d);
  const x = prev.x + Math.sin(h) * gap, z = prev.z + Math.cos(h) * gap;
  const gnd = groundY(x, z);
  const minY = Math.max(gnd + lerp(18, 9, d), 26), maxY = Math.min(MAX_Y - 14, gnd + 95);
  const y = clamp(prev.y + (rng() * 2 - 1) * lerp(28, 55, d), minY, Math.max(minY + 1, maxY));
  c.pts.push({ x, y, z, heading: h, d, scale: ringScale(d), got: false, gone: false });
}

export function ensure(c, n) { while (c.pts.length <= n) gen(c, c.pts.length); }

export const targetRing = (c) => c.pts[c.next];

/**
 * Update against the bird position. Returns the (reused) list of events: {type:'got'|'miss', ring, index}.
 * `got` rings count when the bird comes within 1.55 x the ring radius (forgiving, like the 0.1.0 collider).
 */
export function updateCourse(c, bx, by, bz, yaw) {
  const ev = c.events; ev.length = 0;
  ensure(c, c.next + AHEAD);
  // the target and the one after it can both be collected (cutting a corner)
  for (let k = c.next; k < c.next + 2; k++) {
    const r = c.pts[k];
    if (!r || r.got || r.gone) continue;
    const dx = r.x - bx, dy = r.y - by, dz = r.z - bz;
    const rad = RING_R * r.scale * 1.55;
    if (dx * dx + dy * dy + dz * dz < rad * rad) {
      r.got = true; c.collected++;
      ev.push({ type: 'got', ring: r, index: k });
    }
  }
  while (c.pts[c.next] && (c.pts[c.next].got || c.pts[c.next].gone)) c.next++;
  const t = c.pts[c.next];
  if (t) {
    const dx = t.x - bx, dz = t.z - bz, dist = Math.hypot(dx, dz);
    const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if ((ahead < 0 && dist > MISS_BEHIND) || dist > MISS_ANY) {
      t.gone = true; c.missed++;
      ev.push({ type: 'miss', ring: t, index: c.next });
      c.next++;
    }
  }
  ensure(c, c.next + AHEAD);
  return ev;
}
