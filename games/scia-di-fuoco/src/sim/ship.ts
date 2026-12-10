import { GEARS, GEAR_STOP, SHIP_CLASSES } from './data.ts';
import type { ShipClass, ShipClassId } from './data.ts';
import { approach, clamp, wrapAngle } from './math.ts';

export interface BotMemory {
  skill: number;
  targetId: number;
  think: number;
  side: number;
  heading: number;     // desired course
  errX: number;
  errZ: number;
  errT: number;
  missileDelay: number;
  flareDelay: number;  // < 0 = no threat being reacted to
  stuck: number;
  backing: number;
}

export interface Ship {
  id: number;
  team: 0 | 1;
  name: string;
  isPlayer: boolean;
  cls: ShipClass;       // class stats, already including upgrades
  x: number;
  z: number;
  heading: number;
  speed: number;        // m/s along the bow, negative when going astern
  yawRate: number;
  gear: number;         // index into GEARS
  rudder: number;       // blade position -1 (port) .. 1 (starboard)
  rudderInput: number;  // where the helm is being pushed
  roll: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  sunk: number;         // seconds since it started sinking
  aimX: number;
  aimZ: number;
  turretYaw: number;    // relative to the bow
  barrelElev: number;
  gunCd: number;
  missileCd: number;
  flareCd: number;
  ciwsCd: number;
  vlsNext: number;
  lockTarget: number;   // ship id or -1
  lock: number;         // 0..1
  damageDealt: number;
  kills: number;
  scrape: number;       // cooldown for collision damage
  bot: BotMemory | null;
}

export function createShip(id: number, team: 0 | 1, classId: ShipClassId, name: string, x: number, z: number, heading: number): Ship {
  const cls = { ...SHIP_CLASSES[classId] };
  return {
    id, team, name, isPlayer: false, cls,
    x, z, heading, speed: 0, yawRate: 0, gear: GEAR_STOP, rudder: 0, rudderInput: 0, roll: 0,
    hp: cls.hp, maxHp: cls.hp, alive: true, sunk: 0,
    aimX: x + Math.sin(heading) * 200, aimZ: z + Math.cos(heading) * 200,
    turretYaw: 0, barrelElev: 0.05,
    gunCd: 1, missileCd: 4, flareCd: 0, ciwsCd: 0, vlsNext: 0,
    lockTarget: -1, lock: 0, damageDealt: 0, kills: 0, scrape: 0, bot: null,
  };
}

/** Naval handling: slow engine response, a rudder that takes time to move, and a hull that keeps turning. */
export function stepShip(s: Ship, dt: number): void {
  const c = s.cls;
  const helm = s.alive ? clamp(s.rudderInput, -1, 1) : 0;
  s.rudder = approach(s.rudder, helm, c.rudderRate * dt);

  const want = s.alive ? GEARS[s.gear] * c.maxSpeed : 0;
  const slowing = Math.abs(want) < Math.abs(s.speed) || want * s.speed < 0;
  s.speed = approach(s.speed, want, c.accel * (slowing ? 0.85 : 1) * (s.alive ? 1 : 1.5) * dt);

  // The rudder only bites when water flows past it.
  const flow = clamp(Math.abs(s.speed) / (c.maxSpeed * 0.45), 0, 1) * Math.sign(s.speed);
  const wantYaw = -s.rudder * c.turnRate * flow;
  s.yawRate += (wantYaw - s.yawRate) * (1 - Math.exp(-dt * 1.4));
  s.heading = wrapAngle(s.heading + s.yawRate * dt);
  s.speed *= 1 - Math.abs(s.yawRate) * 0.16 * dt;

  s.x += Math.sin(s.heading) * s.speed * dt;
  s.z += Math.cos(s.heading) * s.speed * dt;

  // Heel outwards in a turn.
  const wantRoll = clamp(s.yawRate * s.speed * 0.028, -0.13, 0.13);
  s.roll += (wantRoll - s.roll) * (1 - Math.exp(-dt * 2.2));

  if (s.scrape > 0) s.scrape -= dt;
  if (!s.alive) s.sunk += dt;
}

/** True when a world point is inside the ship's hull volume (a little generous, for thumbs). */
export function hitsHull(s: Ship, x: number, y: number, z: number, margin = 1.2): boolean {
  if (y < -2 || y > s.cls.deckY + 6) return false;
  const dx = x - s.x;
  const dz = z - s.z;
  const sin = Math.sin(s.heading);
  const cos = Math.cos(s.heading);
  const along = dx * sin + dz * cos;
  const across = dx * cos - dz * sin;
  return Math.abs(along) <= s.cls.length / 2 + margin && Math.abs(across) <= s.cls.beam / 2 + margin;
}
