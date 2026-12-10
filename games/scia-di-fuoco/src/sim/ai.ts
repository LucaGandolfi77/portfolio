// Bot captains: pick a target, hold a fighting distance broadside on, steer around rock,
// shoot with lead (and human-sized error), launch missiles on a lock and answer missiles with flares.
import { ARENA_RADIUS, GUN_RANGE, ISLANDS, MISSILE_RANGE } from './data.ts';
import { leadPoint } from './ballistics.ts';
import type { Point2 } from './ballistics.ts';
import { lineOfSight } from './collision.ts';
import { bearing, clamp, wrapAngle } from './math.ts';
import type { Rng } from './math.ts';
import type { BotMemory, Ship } from './ship.ts';
import { deployFlares, fireGun, fireMissiles, incomingMissile, turretError, updateLock } from './weapons.ts';
import type { World } from './world.ts';

export const KEEP_MIN = 140;
export const KEEP_MAX = 270;

const lead: Point2 = { x: 0, z: 0 };

export function createBotMemory(skill: number, rng: Rng): BotMemory {
  return {
    skill, targetId: -1, think: rng() * 0.3, side: rng() < 0.5 ? -1 : 1, heading: 0,
    errX: 0, errZ: 0, errT: 0, missileDelay: 2 + rng() * 3, flareDelay: -1, stuck: 0, backing: 0,
  };
}

/** True when sailing `look` metres on this course keeps clear of rock and the arena edge. */
export function courseIsClear(x: number, z: number, heading: number, look = 165): boolean {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  for (const island of ISLANDS) {
    const dx = island.x - x;
    const dz = island.z - z;
    const along = clamp(dx * sin + dz * cos, 0, look);
    const ex = dx - sin * along;
    const ez = dz - cos * along;
    const keep = island.r + 38;
    if (ex * ex + ez * ez < keep * keep) {
      // Already inside the keep-out ring: any course that leads away is fine.
      if (Math.hypot(dx, dz) < keep && dx * sin + dz * cos < 0) continue;
      return false;
    }
  }
  const fx = x + sin * look;
  const fz = z + cos * look;
  const limit = ARENA_RADIUS - 40;
  if (fx * fx + fz * fz > limit * limit && fx * fx + fz * fz > x * x + z * z) return false;
  return true;
}

/** The clear course closest to the wanted one, preferring the given turning side. */
export function avoidIslands(x: number, z: number, want: number, side: number): number {
  if (courseIsClear(x, z, want)) return want;
  for (let k = 1; k <= 12; k++) {
    const a = k * 0.26;
    if (courseIsClear(x, z, want + a * side)) return wrapAngle(want + a * side);
    if (courseIsClear(x, z, want - a * side)) return wrapAngle(want - a * side);
  }
  return bearing(x, z, 0, 0);
}

function pickTarget(w: World, s: Ship): number {
  let best = -1;
  let bestScore = Infinity;
  for (const t of w.ships) {
    if (!t.alive || t.team === s.team) continue;
    let score = Math.hypot(t.x - s.x, t.z - s.z) * (0.65 + 0.35 * (t.hp / t.maxHp));
    if (!lineOfSight(s.x, s.z, t.x, t.z)) score += 160;
    if (t.id === s.bot!.targetId) score *= 0.82;
    if (score < bestScore) {
      bestScore = score;
      best = t.id;
    }
  }
  return best;
}

/** Course that closes, opens or circles the target depending on the distance. */
export function engagementCourse(s: Ship, tx: number, tz: number, side: number): number {
  const to = bearing(s.x, s.z, tx, tz);
  const d = Math.hypot(tx - s.x, tz - s.z);
  if (d > KEEP_MAX) return to;
  if (d < KEEP_MIN) return wrapAngle(to + side * 2.45);
  return wrapAngle(to + side * 1.45);
}

export function thinkBot(w: World, s: Ship, dt: number): void {
  const b = s.bot!;
  b.think -= dt;
  b.errT -= dt;
  if (b.think <= 0) {
    b.think = 0.25;
    b.targetId = pickTarget(w, s);
    const t = b.targetId >= 0 ? w.ships[b.targetId] : null;
    const want = t ? engagementCourse(s, t.x, t.z, b.side) : bearing(s.x, s.z, 0, 0);
    if (!courseIsClear(s.x, s.z, want) && w.rng() < 0.04) b.side = -b.side;
    b.heading = avoidIslands(s.x, s.z, want, b.side);
  }

  // Un-stick: if the engines push but the ship does not move, back off for a few seconds.
  if (b.backing > 0) {
    b.backing -= dt;
    s.gear = 0;
    s.rudderInput = b.side;
  } else {
    if (s.gear > 2 && Math.abs(s.speed) < 2.5) b.stuck += dt;
    else b.stuck = Math.max(0, b.stuck - dt);
    if (b.stuck > 5) {
      b.stuck = 0;
      b.backing = 4;
    }
    const err = wrapAngle(b.heading - s.heading);
    s.rudderInput = clamp(-err * 2.2 + s.yawRate * 1.6, -1, 1);
    s.gear = Math.abs(err) > 1.6 ? 3 : 4;
  }

  // Flares against incoming missiles, after a human reaction time.
  const threat = incomingMissile(w, s);
  if (threat < 170 && s.flareCd <= 0) {
    if (b.flareDelay < 0) b.flareDelay = (w.rng() < b.skill + 0.2 ? 0.3 + w.rng() * 0.8 : 99);
    b.flareDelay -= dt;
    if (b.flareDelay <= 0) {
      deployFlares(w, s);
      b.flareDelay = -1;
    }
  } else if (threat === Infinity) b.flareDelay = -1;

  const t = b.targetId >= 0 ? w.ships[b.targetId] : null;
  if (!t || !t.alive) {
    s.lockTarget = -1;
    s.lock = 0;
    return;
  }
  const d = Math.hypot(t.x - s.x, t.z - s.z);
  leadPoint(s.x, s.z, t.x, t.z, Math.sin(t.heading) * t.speed, Math.cos(t.heading) * t.speed, lead);
  if (b.errT <= 0) {
    b.errT = 1 + w.rng();
    const spread = d * 0.085 * (1.25 - b.skill);
    b.errX = (w.rng() - 0.5) * 2 * spread;
    b.errZ = (w.rng() - 0.5) * 2 * spread;
  }
  s.aimX = lead.x + b.errX;
  s.aimZ = lead.z + b.errZ;

  // Missiles need a lock; between salvos the gun does the work.
  updateLock(w, s, bearing(s.x, s.z, t.x, t.z), dt);
  if (s.missileCd <= 0 && s.lock >= 1 && d < MISSILE_RANGE * 0.95) {
    b.missileDelay -= dt;
    if (b.missileDelay <= 0 && fireMissiles(w, s)) b.missileDelay = 1.5 + w.rng() * 5 * (1.2 - b.skill);
  }
  if (d < GUN_RANGE && turretError(s) < 0.04 && s.gunCd <= 0 && lineOfSight(s.x, s.z, t.x, t.z)) {
    if (fireGun(w, s)) s.gunCd *= 1.25 + (1 - b.skill) * 0.6; // bots load a bit slower than a player
  }
}
