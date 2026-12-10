/* Ship state and movement: throttle telegraph, gradual rudder, banking, altitude tiers, boiler pressure, damage-control timers. */
import { CLASSES, THROTTLE, TIER_ALT, ARENA, CLOUD_TOP, REDLINE, FIRE_DPS, SEA_Y, SEA_LIFT, stats } from './data.js';

let nextId = 1;
const _cur = { x: 0, z: 0 };
/* Ship ids feed the AI's per-ship variation, so a match must start from the same id so that one seed always plays out the same. */
export function resetIds() { nextId = 1; }
export const MIN_Y = CLOUD_TOP + 70;
export const MAX_Y = 1150;

export function createShip(o) {
  const c = CLASSES[o.cls];
  const st = stats(o.cls, o.up);
  const tier = o.tier ?? 1;
  return {
    id: nextId++, cls: o.cls, team: o.team, name: o.name || c.name, isPlayer: !!o.isPlayer, brain: o.brain || null,
    figurehead: o.figurehead || 'none', st, up: o.up || { boiler: 0, turrets: 0, tesla: 0 },
    L: c.L, W: c.W, H: c.H,
    x: o.x, z: o.z, y: c.naval ? SEA_Y + SEA_LIFT * c.H : TIER_ALT[tier], h: o.h || 0,
    speed: 0, yawRate: 0, rudder: 0, rudderCmd: 0, roll: 0, pitch: 0, vy: 0,
    throttleIdx: o.throttle ?? 1, tier, tierCmd: tier, altHold: null,
    hp: c.hp, maxHp: c.hp, alive: true, sinkT: 0,
    fireT: [0, 0], leak: 0, stall: 0, rudderJam: 0, rudderOff: 0, turretOff: [0, 0, 0],
    pressure: 0, lastFire: -99, vent: 0, ventCd: 0, redline: false, overdrive: 0, odCd: 0,
    reload: [0, 0, 0], utilCd: 0, utilT: 0, odCdT: 0,
    dcCd: 0, dcFlash: 0, patchT: 0, radarT: 0, shroudT: 0, shroudDrop: 0,
    revealedUntil: 0, spotUntil: new Float64Array(3),
    outT: 0, crashCd: 0, lastHitBy: -1, lastHitT: -99,
    ord: 'he',                                   // selected shell type
    aim: { x: 0, y: 0, z: 0, id: 0 },
    want: [false, false, false],                 // fire requests for slots 1..3
    wantDC: false, wantVent: false, wantUtil: false, wantOD: false,
    stat: { dmg: 0, kills: 0, cit: 0, fires: 0, arcs: 0, torps: 0, hits: 0, shots: 0, assists: 0 },
    heel: 0.35 / (c.maxTurn * c.knots * 1.5)
  };
}

export function throttleF(s) { return THROTTLE[s.throttleIdx].f; }

export function setThrottle(s, delta) {
  s.throttleIdx = Math.max(0, Math.min(5, s.throttleIdx + delta));
}
/* Altitude command. Pressing against a climb or dive in progress levels the ship off at its current height (flies parallel to the
 * clouds); the next press from that level heads for the next tier in that direction. */
export function setTier(s, delta) {
  if (CLASSES[s.cls].naval) return;               // ships of the sea have no altitude
  if (s.leak > 0 && delta > 0) return;           // a leaking boiler cannot climb
  const dir = Math.sign(delta);
  if (!dir) return;
  if (s.altHold != null) {                       // levelled off between tiers: go to the next tier that way
    const y = s.altHold; s.altHold = null;
    let t = dir > 0 ? 2 : 0;
    for (let i = 0; i < TIER_ALT.length; i++) {
      if (dir > 0 && TIER_ALT[i] > y + 12) { t = i; break; }
      if (dir < 0 && TIER_ALT[TIER_ALT.length - 1 - i] < y - 12) { t = TIER_ALT.length - 1 - i; break; }
    }
    s.tierCmd = t;
    return;
  }
  const diff = TIER_ALT[s.tierCmd] - s.y;
  if (Math.abs(diff) > 12 && Math.sign(diff) === -dir) {   // against the manoeuvre in progress: level off here
    s.altHold = s.y; s.vy *= 0.3;                // stop the climb or dive quickly, no long overshoot
    s.tierCmd = s.y < (TIER_ALT[0] + TIER_ALT[1]) / 2 ? 0 : s.y < (TIER_ALT[1] + TIER_ALT[2]) / 2 ? 1 : 2;
    return;
  }
  s.tierCmd = Math.max(0, Math.min(2, s.tierCmd + dir * Math.max(1, Math.abs(delta))));
}

export function maxSpeed(s) {
  let m = s.st.maxSpeed;
  if (s.redline) m *= 1.2;
  if (s.overdrive > 0) m *= 1.25;
  if (s.leak > 0) m *= 1 - 0.3 * s.leak;
  return m;
}

/* Boiler: salvos and overdrive build pressure; 80-99 is Redline; 100 blows the valve. */
export function addPressure(w, s, amount) {
  if (CLASSES[s.cls].naval) return;               // steam plants of the fleet do not blow their valves
  s.pressure += amount * s.st.pressureMul;
  s.lastFire = w.time;
  if (s.pressure >= 100 && s.stall <= 0) {
    s.pressure = 45;
    s.stall = 4.5;
    s.revealedUntil = w.time + 7;
    s.redline = false;
    w.events.push({ t: 'blowout', id: s.id, x: s.x, y: s.y, z: s.z });
  }
}

export function ventNow(w, s) {
  if (s.ventCd > 0 || s.vent > 0 || s.pressure < 8) return false;
  s.vent = 1.5; s.ventCd = 4;
  s.revealedUntil = Math.max(s.revealedUntil, w.time + 3);
  w.events.push({ t: 'vent', id: s.id, x: s.x, y: s.y, z: s.z });
  return true;
}

export function stepShip(w, s, dt) {
  const c = CLASSES[s.cls];
  if (!s.alive) {
    s.sinkT += dt;
    if (c.naval) {                                 // a stricken ship settles by the head or stern, heels over and slips under
      s.y -= (1.6 + s.sinkT * 0.9) * dt;
      s.speed *= 1 - 0.14 * dt;
      s.x += Math.sin(s.h) * s.speed * dt; s.z += Math.cos(s.h) * s.speed * dt;
      s.pitch += ((s.id % 3 ? 0.16 : -0.1) * Math.min(1, s.sinkT / 6) - s.pitch) * 0.4 * dt;
      s.roll += ((s.id % 2 ? 1 : -1) * 0.55 * Math.min(1, s.sinkT / 8) - s.roll) * 0.3 * dt;
      return;
    }
    s.y -= (30 + s.sinkT * 70) * dt;
    s.speed *= 1 - 0.3 * dt;
    s.x += Math.sin(s.h) * s.speed * dt; s.z += Math.cos(s.h) * s.speed * dt;
    s.pitch += (0.5 - s.pitch) * dt; s.roll += (0.4 - s.roll) * dt * 0.5;
    return;
  }
  const t = w.time;
  // --- timers
  for (let i = 0; i < 3; i++) { if (s.reload[i] > 0) s.reload[i] -= dt; if (s.turretOff[i] > 0) s.turretOff[i] -= dt; }
  if (s.stall > 0) s.stall -= dt;
  if (s.rudderJam > 0) s.rudderJam -= dt;
  if (s.rudderOff > 0) s.rudderOff -= dt;
  if (s.dcCd > 0) s.dcCd -= dt;
  if (s.dcFlash > 0) s.dcFlash -= dt;
  if (s.ventCd > 0) s.ventCd -= dt;
  if (s.odCdT > 0) s.odCdT -= dt;
  if (s.utilCd > 0) s.utilCd -= dt;
  if (s.crashCd > 0) s.crashCd -= dt;
  if (s.radarT > 0) s.radarT -= dt;
  if (s.shroudT > 0) {
    s.shroudT -= dt; s.shroudDrop -= dt;
    if (s.shroudDrop <= 0) { s.shroudDrop = 0.55; w.addSmoke(s.x - Math.sin(s.h) * s.L * 0.3, s.y, s.z - Math.cos(s.h) * s.L * 0.3, 150, 34); }
  }
  if (s.overdrive > 0) { s.overdrive -= dt; addPressure(w, s, 8 * dt); }
  if (s.patchT > 0) { s.patchT -= dt; s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.18 / 6 * dt); }

  // --- boiler
  if (s.vent > 0) { s.vent -= dt; s.pressure -= 36 * dt; }
  if (t - s.lastFire > 2.5 && s.overdrive <= 0) s.pressure -= (2.2 + 0.02 * s.pressure) * s.st.coolMul * dt;
  if (s.pressure < 0) s.pressure = 0;
  if (s.pressure >= 100 && s.stall <= 0) addPressure(w, s, 0);
  s.redline = s.pressure >= REDLINE && s.pressure < 100;

  // --- fires
  for (let i = 0; i < 2; i++) {
    if (s.fireT[i] > 0) {
      s.fireT[i] -= dt;
      s.hp -= s.maxHp * FIRE_DPS * dt;
      if (s.hp <= 0) { w.kill(s, w.byId(s.lastHitBy)); return; }
    }
  }
  if (s.hp <= 0) { w.kill(s, null); return; }

  // --- throttle -> speed (inertia: accelerate toward the telegraph step)
  const base = s.st.maxSpeed;
  const mx = maxSpeed(s);
  const f = s.stall > 0 ? 0 : THROTTLE[s.throttleIdx].f;
  const target = f * mx;
  const acc = c.accel * base * (target > s.speed || target < 0 ? 1 : 1.5) * (s.redline ? 1.2 : 1);
  const dv = target - s.speed;
  s.speed += Math.max(-acc * dt, Math.min(acc * dt, dv));

  // --- rudder shift (lock to lock takes rudderTime seconds) and turning
  if (s.rudderJam <= 0 && s.rudderOff <= 0) {
    const rate = 2 / c.rudderTime;
    const dr = s.rudderCmd - s.rudder;
    s.rudder += Math.max(-rate * dt, Math.min(rate * dt, dr));
  }
  const sf = Math.min(1, Math.abs(s.speed) / base * 1.25);
  const dir = s.speed >= 0 ? 1 : -1;
  const yawTarget = s.rudder * c.maxTurn * Math.sqrt(sf) * dir;
  s.yawRate += (yawTarget - s.yawRate) * (1 - Math.exp(-dt / c.yawLag));
  s.h -= s.yawRate * dt;                          // positive yaw = turn right = heading decreases
  const rollTarget = Math.max(-0.5, Math.min(0.5, s.yawRate * s.speed * s.heel));
  s.roll += (rollTarget - s.roll) * (1 - Math.exp(-dt / 0.35));

  if (c.naval) {
    // --- the sea: no altitude (the swell is added by the renderer); the bow lifts a little under way
    s.y = SEA_Y + SEA_LIFT * c.H; s.vy = 0; s.tier = 1; s.tierCmd = 1; s.altHold = null;
    s.pitch += (0.025 * Math.max(0, s.speed) / (s.st.maxSpeed + 1) - s.pitch) * (1 - Math.exp(-dt / 0.8));
  } else {
  // --- altitude tiers
  const ty = s.altHold != null ? s.altHold : TIER_ALT[s.tierCmd];
  let vyT = Math.max(-c.climb, Math.min(c.climb, (ty - s.y) * 0.9));
  if (s.leak > 0) vyT = Math.min(vyT * 0.4, 0) - 16 * s.leak;
  s.vy += (vyT - s.vy) * (1 - Math.exp(-dt / 0.8));
  s.y += s.vy * dt;
  if (s.y < MIN_Y) { s.y = MIN_Y; if (s.vy < 0) s.vy = 0; }
  if (s.y > MAX_Y) s.y = MAX_Y;
  // tier follows actual altitude (for detection and range)
  s.tier = s.y < (TIER_ALT[0] + TIER_ALT[1]) / 2 ? 0 : s.y < (TIER_ALT[1] + TIER_ALT[2]) / 2 ? 1 : 2;
  s.pitch += (Math.max(-0.35, Math.min(0.35, s.vy / (Math.abs(s.speed) + 40))) - s.pitch) * (1 - Math.exp(-dt / 0.5));
  }

  // --- integrate
  s.x += Math.sin(s.h) * s.speed * dt;
  s.z += Math.cos(s.h) * s.speed * dt;
  if (w.windV || w.vortex) { w.current(s.x, s.z, _cur); s.x += _cur.x * dt; s.z += _cur.z * dt; }

  // --- arena edge
  if (Math.abs(s.x) > ARENA || Math.abs(s.z) > ARENA) {
    s.outT += dt;
    if (s.outT > 8) { s.hp -= s.maxHp * 0.03 * dt; if (s.hp <= 0) w.kill(s, null); }
  } else s.outT = 0;

  // --- islands (a column from bottom to top; flying under or over is safe)
  for (let i = 0; i < w.islands.length; i++) {
    const o = w.islands[i];
    if (s.y + s.H * 0.5 < o.bottom || s.y - s.H * 0.4 > o.top) continue;
    const dx = s.x - o.x, dz = s.z - o.z;
    const d = Math.hypot(dx, dz), lim = o.r * 0.85 + s.L * 0.28;
    if (d < lim) {
      const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
      s.x = o.x + nx * lim; s.z = o.z + nz * lim;
      if (s.crashCd <= 0) {
        s.crashCd = 2.2;
        const hit = Math.abs(s.speed) / base;
        w.damage(s, s.maxHp * 0.03 * hit + 20, null, 'crash');
        w.events.push({ t: 'crash', id: s.id, x: s.x, y: s.y, z: s.z });
      }
      if ((Math.sin(s.h) * nx + Math.cos(s.h) * nz) * s.speed < 0) s.speed *= 0.5;      // only the way into the rock is blocked
    }
  }
}

/* Soft separation between ships at the same altitude. */
export function separate(ships) {
  for (let i = 0; i < ships.length; i++) {
    const a = ships[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < ships.length; j++) {
      const b = ships[j];
      if (!b.alive || Math.abs(a.y - b.y) > 60) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const lim = (a.L + b.L) * 0.3;
      const d2 = dx * dx + dz * dz;
      if (d2 < lim * lim && d2 > 1e-4) {
        const d = Math.sqrt(d2), push = (lim - d) * 0.5;
        a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push;
        a.speed *= 0.995; b.speed *= 0.995;
      }
    }
  }
}
