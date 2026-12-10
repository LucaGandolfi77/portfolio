// The whole battle as plain data: no rendering, no DOM, so it runs under `node --test`.
// Projectiles and events live in fixed pools; stepping the world allocates nothing.
import { BOT_NAMES, GEAR_STOP, MATCH_SECONDS } from './data.ts';
import type { ShipClass, ShipClassId } from './data.ts';
import { resolveShips, resolveTerrain } from './collision.ts';
import { makeRng } from './math.ts';
import type { Rng } from './math.ts';
import { createShip, stepShip } from './ship.ts';
import type { Ship } from './ship.ts';
import { createBotMemory, thinkBot } from './ai.ts';
import { createProjectiles, damageShip, stepProjectiles, updateGun } from './weapons.ts';
import type { Flare, Missile, Shell } from './weapons.ts';

export type EventType =
  | 'gun' | 'launch' | 'flares' | 'ciws' | 'hit' | 'missileHit' | 'splash' | 'rockHit' | 'intercept' | 'sunk' | 'collision';

export interface GameEvent {
  type: EventType;
  x: number;
  y: number;
  z: number;
  ship: number;   // the ship that acted
  other: number;  // the ship it acted on, or -1
  value: number;  // damage, mostly
}

export interface World {
  time: number;
  timeLeft: number;
  ships: Ship[];
  shells: Shell[];
  missiles: Missile[];
  flares: Flare[];
  events: GameEvent[];
  eventCount: number;
  over: boolean;
  winner: -1 | 0 | 1;   // -1 = draw
  rng: Rng;
}

export interface WorldOptions {
  seed?: number;
  playerClass?: ShipClassId;
  /** Class stats of the player after upgrades. */
  playerStats?: ShipClass;
  /** Set to false to let a bot drive the player's ship (used by tests and the attract mode). */
  humanPlayer?: boolean;
}

export function emit(w: World, type: EventType, x: number, y: number, z: number, ship: number, other = -1, value = 0): void {
  if (w.eventCount >= w.events.length) return;
  const e = w.events[w.eventCount++];
  e.type = type; e.x = x; e.y = y; e.z = z; e.ship = ship; e.other = other; e.value = value;
}

export function createWorld(options: WorldOptions = {}): World {
  const rng = makeRng(options.seed ?? 1);
  const playerClass = options.playerClass ?? 'destroyer';
  const events: GameEvent[] = [];
  for (let i = 0; i < 128; i++) events.push({ type: 'gun', x: 0, y: 0, z: 0, ship: -1, other: -1, value: 0 });

  const names = [...BOT_NAMES].sort(() => rng() - 0.5);
  const ships: Ship[] = [];
  const line: ShipClassId[] = [playerClass, 'frigate', 'destroyer'];
  const foes: ShipClassId[] = ['destroyer', 'frigate', rng() < 0.5 ? 'frigate' : 'destroyer'];
  const lanes = [0, -120, 120];
  for (let i = 0; i < 3; i++) {
    const s = createShip(i, 0, line[i], i === 0 ? 'Aurora' : names[i], lanes[i], -330 - (i ? 40 : 0), 0);
    s.bot = createBotMemory(0.55, rng);
    ships.push(s);
  }
  for (let i = 0; i < 3; i++) {
    const s = createShip(3 + i, 1, foes[i], names[3 + i], -lanes[i], 330 + (i ? 40 : 0), Math.PI);
    s.bot = createBotMemory(0.55 + i * 0.08, rng);
    ships.push(s);
  }
  const player = ships[0];
  if (options.playerStats) {
    player.cls = { ...options.playerStats };
    player.hp = player.maxHp = player.cls.hp;
  }
  if (options.humanPlayer !== false) {
    player.isPlayer = true;
    player.bot = null;
    player.gear = GEAR_STOP;
  }

  const { shells, missiles, flares } = createProjectiles();
  return {
    time: 0, timeLeft: MATCH_SECONDS, ships, shells, missiles, flares,
    events, eventCount: 0, over: false, winner: -1, rng,
  };
}

export function aliveCount(w: World, team: 0 | 1): number {
  let n = 0;
  for (const s of w.ships) if (s.team === team && s.alive) n++;
  return n;
}

/** Ships sunk BY a team. */
export function teamScore(w: World, team: 0 | 1): number {
  let n = 0;
  for (const s of w.ships) if (s.team !== team && !s.alive) n++;
  return n;
}

function healthFraction(w: World, team: 0 | 1): number {
  let hp = 0;
  let max = 0;
  for (const s of w.ships) {
    if (s.team !== team) continue;
    hp += Math.max(0, s.hp);
    max += s.maxHp;
  }
  return max ? hp / max : 0;
}

function checkEnd(w: World): void {
  const blue = aliveCount(w, 0);
  const red = aliveCount(w, 1);
  if (blue && red && w.timeLeft > 0) return;
  w.over = true;
  if (blue !== red) w.winner = blue > red ? 0 : 1;
  else {
    const diff = healthFraction(w, 0) - healthFraction(w, 1);
    w.winner = Math.abs(diff) < 0.02 ? -1 : diff > 0 ? 0 : 1;
  }
}

/** Advances the battle. Events produced by this step (and by player actions just before it) stay readable until the next `clearEvents`. */
export function stepWorld(w: World, dt: number): void {
  if (w.over) return;
  w.time += dt;
  w.timeLeft = Math.max(0, w.timeLeft - dt);

  for (const s of w.ships) {
    if (s.alive && s.bot) thinkBot(w, s, dt);
    stepShip(s, dt);
    const impact = resolveTerrain(s);
    if (s.alive && impact > 4 && s.scrape <= 0) {
      s.scrape = 1.5;
      emit(w, 'collision', s.x, 2, s.z, s.id, -1, impact * 4);
      damageShip(w, s, impact * 4, null);
    }
    if (!s.alive) continue;
    s.gunCd = Math.max(0, s.gunCd - dt);
    s.missileCd = Math.max(0, s.missileCd - dt);
    s.flareCd = Math.max(0, s.flareCd - dt);
    s.ciwsCd = Math.max(0, s.ciwsCd - dt);
    updateGun(s, dt);
  }
  for (let i = 0; i < w.ships.length; i++) {
    for (let j = i + 1; j < w.ships.length; j++) {
      const a = w.ships[i];
      const b = w.ships[j];
      if (!a.alive || !b.alive) continue;
      const impact = resolveShips(a, b);
      if (impact > 6 && a.scrape <= 0) {
        a.scrape = b.scrape = 1.5;
        emit(w, 'collision', (a.x + b.x) / 2, 2, (a.z + b.z) / 2, a.id, b.id, impact * 2);
        if (a.team !== b.team) {
          damageShip(w, a, impact * 2, b);
          damageShip(w, b, impact * 2, a);
        }
      }
    }
  }
  stepProjectiles(w, dt);
  checkEnd(w);
}

export function clearEvents(w: World): void {
  w.eventCount = 0;
}
