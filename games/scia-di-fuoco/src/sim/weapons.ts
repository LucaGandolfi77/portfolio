import {
  GRAVITY, GUN_MIN_RANGE, GUN_RANGE, LOCK_CONE, LOCK_TIME, MISSILE_BOOST, MISSILE_RANGE, MISSILE_SPEED,
  MISSILE_TURN, SHELL_SPEED,
} from './data.ts';
import { solveElevation } from './ballistics.ts';
import { lineOfSight, terrainHeight } from './collision.ts';
import { approach, bearing, clamp, wrapAngle } from './math.ts';
import { hitsHull } from './ship.ts';
import type { Ship } from './ship.ts';
import { emit } from './world.ts';
import type { World } from './world.ts';

export interface Shell {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  owner: number;
  damage: number;
  life: number;
}

export interface Missile {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  owner: number;
  target: number;     // ship id
  decoy: number;      // flare index being chased, or -1
  damage: number;
  age: number;
  seenFlares: number; // last flare salvo this missile already rolled against
}

export interface Flare {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  owner: number;
  life: number;
}

export function createProjectiles(): { shells: Shell[]; missiles: Missile[]; flares: Flare[] } {
  const shells: Shell[] = [];
  const missiles: Missile[] = [];
  const flares: Flare[] = [];
  for (let i = 0; i < 96; i++) shells.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: 0, damage: 0, life: 0 });
  for (let i = 0; i < 24; i++) missiles.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: 0, target: 0, decoy: -1, damage: 0, age: 0, seenFlares: -1 });
  for (let i = 0; i < 48; i++) flares.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: 0, life: 0 });
  return { shells, missiles, flares };
}

export function damageShip(w: World, victim: Ship, amount: number, attacker: Ship | null): void {
  if (!victim.alive || amount <= 0) return;
  const dealt = Math.min(victim.hp, amount);
  victim.hp -= dealt;
  if (attacker && attacker.team !== victim.team) attacker.damageDealt += dealt;
  if (victim.hp <= 0.5) {
    victim.hp = 0;
    victim.alive = false;
    victim.lockTarget = -1;
    victim.lock = 0;
    if (attacker && attacker.team !== victim.team) attacker.kills++;
    emit(w, 'sunk', victim.x, 3, victim.z, attacker ? attacker.id : -1, victim.id);
  }
}

// ------------------------------------------------------------------- main gun

/** World position of the turret trunnion. */
export function turretX(s: Ship): number { return s.x + Math.sin(s.heading) * s.cls.turretZ; }
export function turretZ(s: Ship): number { return s.z + Math.cos(s.heading) * s.cls.turretZ; }

/** Trains the turret and elevates the barrel towards the ship's aim point. */
export function updateGun(s: Ship, dt: number): void {
  const tx = turretX(s);
  const tz = turretZ(s);
  const want = wrapAngle(bearing(tx, tz, s.aimX, s.aimZ) - s.heading);
  const diff = wrapAngle(want - s.turretYaw);
  s.turretYaw = wrapAngle(s.turretYaw + clamp(diff, -2.2 * dt, 2.2 * dt));
  const d = clamp(Math.hypot(s.aimX - tx, s.aimZ - tz), GUN_MIN_RANGE, GUN_RANGE);
  s.barrelElev = approach(s.barrelElev, solveElevation(d, 1 - (s.cls.deckY + 1)), 1.2 * dt);
}

export function turretError(s: Ship): number {
  return Math.abs(wrapAngle(bearing(turretX(s), turretZ(s), s.aimX, s.aimZ) - s.heading - s.turretYaw));
}

export function fireGun(w: World, s: Ship): boolean {
  if (!s.alive || s.gunCd > 0) return false;
  const shell = w.shells.find((p) => !p.active);
  if (!shell) return false;
  const tx = turretX(s);
  const tz = turretZ(s);
  const y0 = s.cls.deckY + 1;
  const d = clamp(Math.hypot(s.aimX - tx, s.aimZ - tz), GUN_MIN_RANGE, GUN_RANGE);
  // The shell leaves along the turret, so a gun still swinging round misses.
  const yaw = s.heading + s.turretYaw + (w.rng() - 0.5) * 0.008;
  const elev = solveElevation(d * (1 + (w.rng() - 0.5) * 0.02), 1 - y0);
  const h = Math.cos(elev) * SHELL_SPEED;
  shell.active = true;
  shell.x = tx; shell.y = y0; shell.z = tz;
  shell.vx = Math.sin(yaw) * h; shell.vy = Math.sin(elev) * SHELL_SPEED; shell.vz = Math.cos(yaw) * h;
  shell.owner = s.id;
  shell.damage = s.cls.gunDamage;
  shell.life = 9;
  s.gunCd = s.cls.gunReload;
  emit(w, 'gun', tx + Math.sin(yaw) * 5, y0 + 0.5, tz + Math.cos(yaw) * 5, s.id);
  return true;
}

// ------------------------------------------------------------------- missiles

/**
 * Automatic lock-on: the enemy closest to the middle of the view cone, in range and not hidden by rock,
 * fills the lock meter in LOCK_TIME seconds.
 */
export function updateLock(w: World, s: Ship, viewYaw: number, dt: number): void {
  let best = -1;
  let bestAngle = LOCK_CONE;
  for (const t of w.ships) {
    if (!t.alive || t.team === s.team) continue;
    const d = Math.hypot(t.x - s.x, t.z - s.z);
    if (d > MISSILE_RANGE) continue;
    let angle = Math.abs(wrapAngle(bearing(s.x, s.z, t.x, t.z) - viewYaw));
    if (t.id === s.lockTarget) angle *= 0.7; // stickiness
    if (angle < bestAngle && lineOfSight(s.x, s.z, t.x, t.z)) {
      bestAngle = angle;
      best = t.id;
    }
  }
  if (best !== s.lockTarget) {
    s.lockTarget = best;
    s.lock = 0;
  }
  if (best >= 0) s.lock = Math.min(1, s.lock + dt / LOCK_TIME);
}

export function fireMissiles(w: World, s: Ship): boolean {
  if (!s.alive || s.missileCd > 0 || s.lockTarget < 0 || s.lock < 1) return false;
  const target = w.ships[s.lockTarget];
  if (!target || !target.alive) return false;
  let launched = 0;
  for (const m of w.missiles) {
    if (launched >= s.cls.salvo) break;
    if (m.active) continue;
    const along = s.cls.length * 0.22 - launched * 1.6;
    const side = launched % 2 ? 1 : -1;
    m.active = true;
    m.x = s.x + Math.sin(s.heading) * along + Math.cos(s.heading) * side;
    m.z = s.z + Math.cos(s.heading) * along - Math.sin(s.heading) * side;
    m.y = s.cls.deckY + 1;
    m.vx = side * Math.cos(s.heading) * 2.5;
    m.vz = -side * Math.sin(s.heading) * 2.5;
    m.vy = 14;
    m.owner = s.id;
    m.target = target.id;
    m.decoy = -1;
    m.damage = s.cls.missileDamage;
    m.age = -launched * 0.22; // ripple fire
    m.seenFlares = -1;
    launched++;
    emit(w, 'launch', m.x, m.y, m.z, s.id, target.id);
  }
  if (!launched) return false;
  s.missileCd = s.cls.missileReload;
  s.vlsNext = (s.vlsNext + launched) % 8;
  return true;
}

/** Number of live missiles homing on a ship, and the distance of the nearest. */
export function incomingMissile(w: World, s: Ship): number {
  let nearest = Infinity;
  for (const m of w.missiles) {
    if (!m.active || m.target !== s.id || m.decoy >= 0) continue;
    nearest = Math.min(nearest, Math.hypot(m.x - s.x, m.z - s.z));
  }
  return nearest;
}

// ------------------------------------------------------------------- flares

export function deployFlares(w: World, s: Ship): boolean {
  if (!s.alive || s.flareCd > 0) return false;
  let made = 0;
  const salvo: number[] = [];
  for (let i = 0; i < w.flares.length && made < 8; i++) {
    const f = w.flares[i];
    if (f.active) continue;
    const side = made % 2 ? 1 : -1;
    const spread = 0.5 + Math.floor(made / 2) * 0.45;
    const yaw = s.heading + side * spread * 1.6;
    const speed = 16 + w.rng() * 8;
    f.active = true;
    f.x = s.x; f.y = s.cls.deckY + 3; f.z = s.z;
    f.vx = Math.sin(yaw) * speed;
    f.vz = Math.cos(yaw) * speed;
    f.vy = 12 + w.rng() * 7;
    f.owner = s.id;
    f.life = 4.2;
    salvo.push(i);
    made++;
  }
  if (!made) return false;
  s.flareCd = s.cls.flareReload;
  // Each missile already homing on this ship may be seduced by the decoys.
  for (const m of w.missiles) {
    if (!m.active || m.target !== s.id || m.decoy >= 0) continue;
    if (Math.hypot(m.x - s.x, m.z - s.z) > 260) continue;
    if (w.rng() < 0.82) m.decoy = salvo[Math.floor(w.rng() * salvo.length)];
  }
  emit(w, 'flares', s.x, s.cls.deckY + 3, s.z, s.id);
  return true;
}

// ------------------------------------------------------------------- stepping

function stepShells(w: World, dt: number): void {
  for (const p of w.shells) {
    if (!p.active) continue;
    // Sub-steps so a fast shell cannot jump over a narrow hull.
    const n = Math.max(1, Math.ceil((SHELL_SPEED * dt) / 2.5));
    const h = dt / n;
    for (let i = 0; i < n && p.active; i++) {
      p.vy -= GRAVITY * h;
      p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
      for (const s of w.ships) {
        if (s.id === p.owner || !s.alive || s.team === w.ships[p.owner].team) continue;
        if (Math.abs(s.x - p.x) > 40 || Math.abs(s.z - p.z) > 40) continue;
        if (!hitsHull(s, p.x, p.y, p.z)) continue;
        p.active = false;
        emit(w, 'hit', p.x, p.y, p.z, p.owner, s.id, p.damage);
        damageShip(w, s, p.damage, w.ships[p.owner]);
        break;
      }
      if (!p.active) break;
      if (p.y < terrainHeight(p.x, p.z)) {
        p.active = false;
        emit(w, 'rockHit', p.x, p.y, p.z, p.owner);
      } else if (p.y < 0) {
        p.active = false;
        emit(w, 'splash', p.x, 0, p.z, p.owner);
      }
    }
    p.life -= dt;
    if (p.life <= 0) p.active = false;
  }
}

function stepMissiles(w: World, dt: number): void {
  for (const m of w.missiles) {
    if (!m.active) continue;
    m.age += dt;
    if (m.age < 0) continue;
    const target = w.ships[m.target];
    if (m.age < MISSILE_BOOST) {
      // Vertical launch.
      m.vy += 38 * dt;
    } else {
      let tx = target.x;
      let ty = 2.5;
      let tz = target.z;
      if (m.decoy >= 0) {
        const f = w.flares[m.decoy];
        if (!f.active) {
          m.active = false;
          emit(w, 'intercept', m.x, m.y, m.z, target.id, -1);
          continue;
        }
        tx = f.x; ty = f.y; tz = f.z;
        if (Math.hypot(tx - m.x, ty - m.y, tz - m.z) < 6) {
          m.active = false;
          f.active = false;
          emit(w, 'intercept', m.x, m.y, m.z, target.id, -1);
          continue;
        }
      }
      const flat = Math.hypot(tx - m.x, tz - m.z);
      // Cruise high over the sea, then dive on the target.
      if (flat > 70 && m.decoy < 0) {
        // Climb over rock lying ahead; a late climb can still end on the cliff.
        const speedNow = Math.hypot(m.vx, m.vz) || 1;
        const ahead = terrainHeight(m.x + (m.vx / speedNow) * 45, m.z + (m.vz / speedNow) * 45);
        ty = Math.max(24, ahead ? ahead + 22 : 0);
      }
      const dx = tx - m.x;
      const dy = ty - m.y;
      const dz = tz - m.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      let speed = Math.hypot(m.vx, m.vy, m.vz) || 1;
      let ux = m.vx / speed;
      let uy = m.vy / speed;
      let uz = m.vz / speed;
      // Rotate the velocity towards the target at a limited rate (more agile as it closes in).
      const turn = Math.min(1, (MISSILE_TURN * (d < 60 ? 2.2 : 1) * dt) / Math.max(0.001, Math.acos(clamp((ux * dx + uy * dy + uz * dz) / d, -1, 1))));
      ux += (dx / d - ux) * turn;
      uy += (dy / d - uy) * turn;
      uz += (dz / d - uz) * turn;
      const len = Math.hypot(ux, uy, uz) || 1;
      speed = approach(speed, MISSILE_SPEED, 60 * dt);
      m.vx = (ux / len) * speed;
      m.vy = (uy / len) * speed;
      m.vz = (uz / len) * speed;
    }
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;

    if (m.decoy < 0 && target.alive && m.age > MISSILE_BOOST && hitsHull(target, m.x, m.y, m.z, 1.8)) {
      m.active = false;
      emit(w, 'missileHit', m.x, m.y, m.z, m.owner, target.id, m.damage);
      damageShip(w, target, m.damage, w.ships[m.owner]);
      continue;
    }
    // Close-in weapon: one burst at an incoming missile.
    if (m.decoy < 0 && target.alive && target.ciwsCd <= 0 && m.age > MISSILE_BOOST
      && Math.hypot(m.x - target.x, m.y - 4, m.z - target.z) < 55) {
      target.ciwsCd = 5;
      emit(w, 'ciws', m.x, m.y, m.z, target.id);
      if (w.rng() < target.cls.ciwsChance) {
        m.active = false;
        emit(w, 'intercept', m.x, m.y, m.z, target.id, -1);
        continue;
      }
    }
    if (m.y < terrainHeight(m.x, m.z)) {
      m.active = false;
      emit(w, 'rockHit', m.x, m.y, m.z, m.owner);
    } else if (m.y < 0 || m.age > 11 || (!target.alive && m.decoy < 0 && m.age > 4)) {
      m.active = false;
      emit(w, 'splash', m.x, Math.max(0, m.y), m.z, m.owner);
    }
  }
}

function stepFlares(w: World, dt: number): void {
  for (const f of w.flares) {
    if (!f.active) continue;
    f.life -= dt;
    f.vx *= 1 - 1.1 * dt;
    f.vz *= 1 - 1.1 * dt;
    f.vy = Math.max(-3.5, f.vy - 14 * dt);
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    if (f.life <= 0 || f.y < 0) f.active = false;
  }
}

export function stepProjectiles(w: World, dt: number): void {
  stepShells(w, dt);
  stepFlares(w, dt);
  stepMissiles(w, dt);
}
