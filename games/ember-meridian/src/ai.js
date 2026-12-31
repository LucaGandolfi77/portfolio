/**
 * Steering, perception and combat behaviour shared by aliens and pilots.
 * Pure simulation code: no DOM, and all randomness goes through engine.rng.
 */
import { bossAttack, dismissBrood, isBossType, resetBoss, updateBoss } from './bosses.js';
import { ALIENS } from './data.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
/** Frame-rate independent smoothing factor. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Accelerates a unit toward a wanted velocity, turns it smoothly and banks into the turn. */
export function steer(u, wantVx, wantVy, dt, { accel = 4, turn = 7, face = null } = {}) {
  const k = damp(accel, dt);
  u.vx = (u.vx || 0) + (wantVx - (u.vx || 0)) * k;
  u.vy = (u.vy || 0) + (wantVy - (u.vy || 0)) * k;
  u.x += u.vx * dt;
  u.y += u.vy * dt;
  const heading = face ?? (Math.hypot(u.vx, u.vy) > 8 ? Math.atan2(u.vy, u.vx) : u.angle);
  const diff = angleDiff(u.angle, heading);
  u.angle += diff * damp(turn, dt);
  u.bank = (u.bank || 0) + (clamp(diff * 1.4, -0.6, 0.6) - (u.bank || 0)) * damp(6, dt);
}

/** Push vector (0..~1.5 per axis) that keeps units from stacking on each other. */
export function separation(u, list, radius) {
  let x = 0;
  let y = 0;
  for (const o of list) {
    if (o === u) continue;
    const dx = u.x - o.x;
    const dy = u.y - o.y;
    if (Math.abs(dx) > radius || Math.abs(dy) > radius) continue;
    const d = Math.hypot(dx, dy);
    if (d >= radius) continue;
    if (d < 0.01) { x += 0.7; y += 0.7 * (u.id < o.id ? 1 : -1); continue; }
    const f = (1 - d / radius) / d;
    x += dx * f;
    y += dy * f;
  }
  return { x: clamp(x, -1.5, 1.5), y: clamp(y, -1.5, 1.5) };
}

function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return dist(px, py, x0 + dx * t, y0 + dy * t);
}

export function inHazard(h, x, y, pad = 0) {
  return h.kind === 'line'
    ? segDist(x, y, h.x, h.y, h.x2, h.y2) < h.r + pad
    : dist(x, y, h.x, h.y) < h.r + pad;
}

/** Unit vector that leads out of the nearest active hazard, or null when safe. */
export function hazardEscape(u, hazards) {
  for (const h of hazards) {
    if (h.ownerId === u.id || !inHazard(h, u.x, u.y, 26)) continue;
    if (h.kind === 'line') {
      const dx = h.x2 - h.x;
      const dy = h.y2 - h.y;
      const d = Math.hypot(dx, dy) || 1;
      const side = (u.x - h.x) * dy - (u.y - h.y) * dx >= 0 ? 1 : -1;
      return { x: (dy / d) * side, y: (-dx / d) * side };
    }
    const d = dist(h.x, h.y, u.x, u.y);
    if (d < 1) return { x: 1, y: 0 };
    return { x: (u.x - h.x) / d, y: (u.y - h.y) / d };
  }
  return null;
}

// --- Aliens ---

/**
 * swarm   fast, weaves around the target in groups
 * charger circles, winds up, then rams along a marked line
 * gunner  keeps its distance and fires volleys of dodgeable bolts
 * brute   slow, marks an area on the ground and shells it
 */
export const ALIEN_ROLES = {
  streuner: 'swarm', lordakia: 'swarm', protegit: 'swarm', icy: 'swarm', interceptor: 'swarm',
  saimon: 'charger', uber_saimon: 'charger', kristallin: 'charger', barracuda: 'charger',
  mordon: 'gunner', devolarium: 'gunner', saboteur: 'gunner', impulse2: 'gunner',
};
export const roleOf = (typeId) => ALIEN_ROLES[typeId] || 'brute';

const ROLE_SPEED = { swarm: 2.7, charger: 2.1, gunner: 2.4, brute: 1.9 };
export const alienSpeed = (def) => Math.min(185, Math.round(def.speed * ROLE_SPEED[roleOf(def.id)]));

const beamColor = (def) => (def.isUmbral ? '#22d3ee' : def.splitsIcy || def.slows ? '#7dd3fc' : '#f43f5e');

/** Where the target will be after `t` seconds, slightly under-led so sharp turns win. */
const predict = (t, time) => ({ x: t.x + (t.vx || 0) * time * 0.85, y: t.y + (t.vy || 0) * time * 0.85 });

export function alertPack(engine, a, radius = 460) {
  for (const o of engine.state.aliens) {
    if (o === a || o.mode === 'fight' || o.ownerCubikonId) continue;
    const mate = a.packId && o.packId === a.packId;
    if (mate || (o.typeId === a.typeId && dist(a.x, a.y, o.x, o.y) < radius)) {
      o.mode = 'fight';
      o.loseT = 0;
    }
  }
}

function pickTarget(engine, a, playerVisible, forced) {
  const s = engine.state;
  const p = s.player;
  const dP = dist(a.x, a.y, p.x, p.y);
  // Raiders go for the convoy; the pilot draws them off by shooting or coming close
  const ward = a.prey && s.pilots.find((o) => o.id === a.prey);
  if (ward && !(playerVisible && (a.angryT > 0 || dP < 200))) {
    return { x: ward.x, y: ward.y, vx: ward.vx, vy: ward.vy, d: dist(a.x, a.y, ward.x, ward.y), ref: ward };
  }
  const reach = a.mode === 'fight' || a.mode === 'flee' ? 950 : a.aggro;
  const provoked = (a.lastHitTimer ?? 99) < 0.5 && !a.foeId;
  let best = null;
  if (playerVisible && (forced || dP < reach || (provoked && dP < 1200))) {
    best = { x: p.x, y: p.y, vx: p.vx, vy: p.vy, d: dP, isPlayer: true };
  }
  if (a.foeId) {
    const foe = s.pilots.find((o) => o.id === a.foeId);
    const dF = foe ? dist(a.x, a.y, foe.x, foe.y) : Infinity;
    if (!foe || dF > 760 || foe.cloakTimer > 0) a.foeId = null;
    else if (!best || dF < best.d * 0.7) best = { x: foe.x, y: foe.y, vx: foe.vx, vy: foe.vy, d: dF, ref: foe };
  }
  return best;
}

export function updateAlien(engine, a, dt, m, bounds, playerVisible) {
  const s = engine.state;
  const def = ALIENS[a.typeId] || ALIENS.streuner;
  const role = roleOf(a.typeId);
  const forced = !!(m.isGate || a.isRoyaleBot || a.ambush || a.mission);
  a.phase = (a.phase ?? engine.rng() * 6.28) + dt;
  if (a.homeX == null) { a.homeX = a.x; a.homeY = a.y; }

  // A committed ram ignores everything else
  if (a.dashT > 0) {
    a.dashT -= dt;
    steer(a, Math.cos(a.dashAng) * 640, Math.sin(a.dashAng) * 640, dt, { accel: 14, turn: 14 });
    keepInside(a, bounds);
    return;
  }

  const t = a.mode === 'return' && (a.lastHitTimer ?? 99) > 0.5 ? null : pickTarget(engine, a, playerVisible, forced);
  if (t && a.mode !== 'fight' && a.mode !== 'flee') {
    a.mode = 'fight';
    a.specialCd = 1.4 + engine.rng() * 2.2;
    alertPack(engine, a);
  }

  const sep = separation(a, s.aliens, a.size * 1.7 + 50);
  if (!t) {
    if (a.mode === 'fight' || a.mode === 'flee') {
      a.mode = 'return';
      if (def.isBoss) dismissBrood(engine, a);
    }
    idleAlien(engine, a, dt, sep);
    keepInside(a, bounds);
    return;
  }

  // Leash: aliens give up long chases instead of following across the sector
  if (!forced && dist(a.x, a.y, a.homeX, a.homeY) > (def.isBoss ? 1300 : 1700)) {
    a.mode = 'return';
    a.foeId = null;
    return;
  }

  const toT = Math.atan2(t.y - a.y, t.x - a.x);
  const spd = a.speed * (a.enraged ? 1.25 : 1);

  // Wounded swarmers break off once, regroup, then come back
  if (role === 'swarm' && !a.elite && !m.isGate && !a.fled && a.hp < a.maxHp * 0.22) {
    a.fled = true;
    a.mode = 'flee';
    a.fleeT = 2.4;
  }
  if (a.mode === 'flee') {
    a.fleeT -= dt;
    if (a.fleeT <= 0) a.mode = 'fight';
    const zig = toT + Math.PI + Math.sin(a.phase * 5) * 0.6;
    steer(a, Math.cos(zig) * spd * 1.35, Math.sin(zig) * spd * 1.35, dt, { accel: 5 });
    keepInside(a, bounds);
    return;
  }

  if (def.isBoss) updateBoss(engine, a, t, dt);
  else if (!a.enraged && a.elite && a.hp < a.maxHp * 0.35) {
    a.enraged = true;
    engine.emit('impact', { x: a.x, y: a.y, radius: 200, color: '#f43f5e' });
  }

  // --- Movement: blend of closing in / backing off, circling and spacing ---
  a.orbitDir = a.orbitDir || (engine.rng() < 0.5 ? 1 : -1);
  let ideal = 200;
  let circle = 0.6;
  if (role === 'swarm') { ideal = 170 + Math.sin(a.phase * 1.8) * 65; circle = 1; }
  else if (role === 'charger') { ideal = 235; circle = 0.75; }
  else if (role === 'gunner') { ideal = 245; circle = 0.55; }
  else { ideal = 190; circle = 0.35; }

  if (a.windT > 0) {
    // Winding up a ram: nearly still, nose on the marked line
    a.windT -= dt;
    steer(a, 0, 0, dt, { accel: 7, face: a.dashAng, turn: 12 });
    if (a.windT <= 0) a.dashT = 0.62;
    return;
  }
  const err = clamp((t.d - ideal) / 90, -1, 1);
  const tang = toT + (Math.PI / 2) * a.orbitDir;
  const mix = circle * (1 - Math.abs(err) * 0.55);
  steer(
    a,
    (Math.cos(toT) * err + Math.cos(tang) * mix + sep.x) * spd,
    (Math.sin(toT) * err + Math.sin(tang) * mix + sep.y) * spd,
    dt,
    { accel: role === 'brute' ? 2.2 : 4.2, turn: role === 'brute' ? 4 : 8, face: t.d < 420 ? toT : null }
  );
  if (keepInside(a, bounds)) a.orbitDir *= -1;

  // --- Weapons ---
  if (t.d <= a.range && a.fireCd <= 0) {
    a.fireCd = (role === 'swarm' ? 1.05 : 1.35) * (a.enraged ? 0.75 : 1);
    a.attackAnim = 0.4;
    engine.shootAt(a, t, a.dmg * 0.8, beamColor(def));
    if (def.slows && t.isPlayer) s.slowTimer = Math.max(s.slowTimer, 1.6);
  }

  a.specialCd = (a.specialCd ?? 3) - dt;
  if (a.specialCd > 0 || t.d > 520) return;
  const haste = a.enraged ? 0.62 : 1;
  if (isBossType(a.typeId)) {
    a.attackAnim = 0.6;
    a.specialCd = bossAttack(engine, a, t);
  } else if (role === 'charger') {
    a.specialCd = (5 + engine.rng() * 2.5) * haste;
    const aim = predict(t, 0.5);
    a.dashAng = Math.atan2(aim.y - a.y, aim.x - a.x);
    a.windT = 0.75;
    engine.addHazard({
      kind: 'line', x: a.x, y: a.y, x2: a.x + Math.cos(a.dashAng) * 400, y2: a.y + Math.sin(a.dashAng) * 400,
      r: 34, dur: 0.95, dmg: a.dmg * 2, color: '#fb923c', ownerId: a.id,
    });
  } else if (role === 'gunner') {
    a.specialCd = (3.1 + engine.rng() * 1.2) * haste;
    a.attackAnim = 0.5;
    const speed = 340;
    const aim = predict(t, t.d / speed);
    const base = Math.atan2(aim.y - a.y, aim.x - a.x);
    const n = a.elite || def.isUmbral ? 5 : 3;
    for (let i = 0; i < n; i++) {
      engine.addBolt(a, base + (i - (n - 1) / 2) * 0.17, speed, a.dmg * 0.75, def.isUmbral ? '#22d3ee' : '#a3e635');
    }
  } else if (role === 'brute') {
    a.specialCd = 5.4 * haste;
    a.attackAnim = 0.6;
    const n = a.elite || def.isUber ? 2 : 1;
    for (let i = 0; i < n; i++) {
      // First shell on the predicted position, the others cut off the way out
      const aim = predict(t, 0.6 + i * 0.5);
      const off = i === 0 ? 0 : 120;
      const ang = engine.rng() * Math.PI * 2;
      engine.addHazard({
        kind: 'circle', x: aim.x + Math.cos(ang) * off, y: aim.y + Math.sin(ang) * off,
        r: 105, dur: 1.15 + i * 0.28, dmg: a.dmg * 1.6, color: def.isUmbral ? '#22d3ee' : def.splitsIcy ? '#7dd3fc' : '#f43f5e', ownerId: a.id,
      });
    }
  } else {
    a.specialCd = 4 + engine.rng() * 3;
    a.orbitDir *= -1; // swarmers break the circle at irregular times
  }
}

function idleAlien(engine, a, dt, sep) {
  if (a.mode === 'return') {
    const d = dist(a.x, a.y, a.homeX, a.homeY);
    if (d < 160) {
      a.mode = 'idle';
      if (isBossType(a.typeId)) resetBoss(a);
    }
    a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.06 * dt);
    a.shield = Math.min(a.maxShield, a.shield + a.maxShield * 0.1 * dt);
    const ang = Math.atan2(a.homeY - a.y, a.homeX - a.x);
    steer(a, Math.cos(ang) * a.speed, Math.sin(ang) * a.speed, dt);
    return;
  }
  // Patrol: drift between random points around home
  if (!a.wander || a.wander.t <= 0) {
    const ang = engine.rng() * Math.PI * 2;
    const r = 40 + engine.rng() * 190;
    a.wander = { x: a.homeX + Math.cos(ang) * r, y: a.homeY + Math.sin(ang) * r, t: 3 + engine.rng() * 4 };
  }
  a.wander.t -= dt;
  const d = dist(a.x, a.y, a.wander.x, a.wander.y);
  const ang = Math.atan2(a.wander.y - a.y, a.wander.x - a.x);
  const sp = a.speed * 0.4 * clamp(d / 60, 0, 1);
  steer(a, Math.cos(ang) * sp + sep.x * a.speed * 0.5, Math.sin(ang) * sp + sep.y * a.speed * 0.5, dt, { accel: 2, turn: 3 });
}

function keepInside(u, bounds) {
  const x = clamp(u.x, 120, bounds.width - 120);
  const y = clamp(u.y, 120, bounds.height - 120);
  const hit = x !== u.x || y !== u.y;
  if (x !== u.x) u.vx = 0;
  if (y !== u.y) u.vy = 0;
  u.x = x;
  u.y = y;
  return hit;
}

// --- Pilots ---

/** Below this level enemy pilots leave the player alone unless attacked first. */
export const NOVICE_LEVEL = 5;

/** Re-evaluates a pilot's target a few times per second, with a reaction delay and some loyalty. */
export function choosePilotTarget(engine, pl, dt, ctx) {
  const s = engine.state;
  const p = s.player;
  pl.provokedT = Math.max(0, (pl.provokedT || 0) - dt);
  pl.thinkCd = (pl.thinkCd || 0) - dt;
  if (pl.thinkCd <= 0) {
    pl.thinkCd = pl.isPro ? 0.22 : 0.5;
    const range = ctx.isJackpot ? 9999 : pl.skirmish ? 1100 : pl.isPro ? 780 : 580;
    let bestId = null;
    let bestScore = Infinity;
    // Beginners, and anyone busy with the story, are left alone until they shoot first
    const spared = !(pl.provokedT > 0) && !ctx.m.isGate && !ctx.isJackpot && ((s.level < NOVICE_LEVEL && s.wanted < 2) || engine.storyTruce());
    if (ctx.playerTargetable && !ctx.isAlly && !spared) {
      const d = dist(pl.x, pl.y, p.x, p.y);
      if (d < range || (s.wanted >= 2 && d < 950)) {
        // Enemies do not all pile on the player: a fourth attacker looks elsewhere first
        const crowd = pl.tgtId === 'player' ? 0 : ctx.onPlayer;
        bestScore = d * (0.65 + 0.35 * clamp(p.hp / (ctx.playerMaxHp || 4000), 0, 1)) * (crowd >= 3 ? 2.2 : 1) * (pl.tgtId === 'player' ? 0.75 : 1);
        bestId = 'player';
      }
    }
    for (const o of s.pilots) {
      if (o === pl || o.ward || (!ctx.isFfa && o.faction === pl.faction) || o.cloakTimer > 0) continue;
      const d = dist(pl.x, pl.y, o.x, o.y);
      if (d > range || engine.isInPeaceZone(o.x, o.y, o.faction, ctx.m)) continue;
      let score = d * (0.6 + 0.4 * (o.hp / o.maxHp));
      if (pl.tgtId === o.id) score *= 0.75;
      score *= 1 - 0.12 * Math.min(2, ctx.focus.get(o.id) || 0); // squads concentrate fire
      if (ctx.isAlly && s.targetId === o.id) score *= 0.4;
      if (score < bestScore) { bestScore = score; bestId = o.id; }
    }
    pl.tgtId = bestId;
  }
  if (!pl.tgtId) return null;
  if (pl.tgtId === 'player') {
    if (!ctx.playerTargetable) return null;
    return { isPlayer: true, x: p.x, y: p.y, vx: p.vx, vy: p.vy, hp: p.hp, shield: p.shield, d: dist(pl.x, pl.y, p.x, p.y) };
  }
  const ref = s.pilots.find((o) => o.id === pl.tgtId);
  if (!ref || ref.cloakTimer > 0) { pl.tgtId = null; pl.thinkCd = 0; return null; }
  return { isPlayer: false, ref, x: ref.x, y: ref.y, vx: ref.vx, vy: ref.vy, hp: ref.hp, shield: ref.shield, d: dist(pl.x, pl.y, ref.x, ref.y) };
}

/** Combat flying: keeps weapon distance, circles, dodges marked areas, retreats to friends to repair. */
export function flyPilotCombat(engine, pl, t, spd, dt, ctx) {
  const s = engine.state;
  const toT = Math.atan2(t.y - pl.y, t.x - pl.x);
  const sep = separation(pl, [...s.pilots, s.player], 95);

  if (!ctx.isJackpot && !pl.retreatT && !pl.recovering && pl.hp < pl.maxHp * 0.26) pl.retreatT = 5.5;
  if (pl.retreatT > 0 || pl.cloakTimer > 0) {
    pl.retreatT = Math.max(0, (pl.retreatT || 0) - dt);
    if (pl.retreatT === 0) pl.recovering = true; // fight on until healed above half
    let ax = -Math.cos(toT);
    let ay = -Math.sin(toT);
    const haven = nearestHaven(engine, pl, ctx);
    if (haven) {
      const ang = Math.atan2(haven.y - pl.y, haven.x - pl.x);
      ax = ax * 0.55 + Math.cos(ang) * 0.75;
      ay = ay * 0.55 + Math.sin(ang) * 0.75;
    }
    const weave = Math.sin((pl.orbitSwapCd || 0) * 5) * 0.35;
    const h = Math.atan2(ay, ax) + weave;
    steer(pl, Math.cos(h) * spd * 1.1, Math.sin(h) * spd * 1.1, dt, { accel: 5 });
    if (pl.inCombatTimer < 2) pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.05 * dt);
    return;
  }
  if (pl.recovering && pl.hp > pl.maxHp * 0.5) pl.recovering = false;

  const esc = hazardEscape(pl, s.hazards);
  if (esc && (pl.isPro || pl.orbitDir > 0)) {
    steer(pl, esc.x * spd * 1.2, esc.y * spd * 1.2, dt, { accel: 9, face: toT });
    return;
  }
  const ideal = pl.isPro ? 262 : 215;
  const err = clamp((t.d - ideal) / 80, -1, 1);
  const tang = toT + (Math.PI / 2) * pl.orbitDir;
  const mix = 0.95 * (1 - Math.max(0, err) * 0.65);
  let vx = Math.cos(toT) * err + Math.cos(tang) * mix;
  let vy = Math.sin(toT) * err + Math.sin(tang) * mix;
  const len = Math.max(1, Math.hypot(vx, vy));
  vx = vx / len + sep.x * 0.6;
  vy = vy / len + sep.y * 0.6;
  steer(pl, vx * spd, vy * spd, dt, { accel: pl.isPro ? 5.5 : 3.6, turn: 9, face: t.d < 430 ? toT : null });
}

function nearestHaven(engine, pl, ctx) {
  let best = null;
  let bd = 1600;
  const consider = (x, y, w) => {
    const d = dist(pl.x, pl.y, x, y) * w;
    if (d < bd) { bd = d; best = { x, y }; }
  };
  if (ctx.m.station && ctx.m.faction === pl.faction) consider(ctx.m.station.x, ctx.m.station.y, 0.7);
  for (const o of engine.state.pilots) {
    if (o !== pl && o.faction === pl.faction && o.hp > o.maxHp * 0.5) consider(o.x, o.y, 1);
  }
  return best;
}

/** Travel between random patrol points instead of flying in a straight line until a wall. */
export function patrolPilot(engine, pl, spd, dt, bounds) {
  if (!pl.patrol || pl.patrol.t <= 0 || dist(pl.x, pl.y, pl.patrol.x, pl.patrol.y) < 90) {
    const ang = pl.angle + (engine.rng() - 0.5) * 2.4;
    const r = 700 + engine.rng() * 900;
    let x = pl.x + Math.cos(ang) * r;
    let y = pl.y + Math.sin(ang) * r;
    if (x < 250 || x > bounds.width - 250) x = bounds.width * (0.2 + engine.rng() * 0.6);
    if (y < 250 || y > bounds.height - 250) y = bounds.height * (0.2 + engine.rng() * 0.6);
    pl.patrol = { x, y, t: 14 };
  }
  pl.patrol.t -= dt;
  const ang = Math.atan2(pl.patrol.y - pl.y, pl.patrol.x - pl.x);
  steer(pl, Math.cos(ang) * spd * 0.7, Math.sin(ang) * spd * 0.7, dt, { accel: 2, turn: 3 });
}

export { keepInside };
