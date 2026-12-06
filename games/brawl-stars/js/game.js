/* Brawl Arena simulation. Pure state and maths: no DOM, no Three.js.
   The renderer reads this state every frame; the UI consumes `events`. */
import { BRAWLERS, byId, randomBrawler, ROSTER_IDS } from './roster.js';
import {
  getArena, collidesWall, moveWithCollision, segmentHitsWall, inBush,
  nearestFree, clampToArena
} from './arena.js';

export const MATCH_TIME = { gemgrab: 150, showdown: 150, training: 9999 };
const RESPAWN_TIME = 5;
const GEM_TARGET = 10;
const GEM_COUNTDOWN = 15;
const TAU = Math.PI * 2;
const PROJECTILE_SPEED_SCALE = 0.85;

const dist2 = (ax, az, bx, bz) => (ax - bx) ** 2 + (az - bz) ** 2;
const dist = (ax, az, bx, bz) => Math.sqrt(dist2(ax, az, bx, bz));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angleTo = (ax, az, bx, bz) => Math.atan2(bz - az, bx - ax);
const norm = (x, z) => {
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
};

function makeActor(game, brawlerId, team, x, z, isPlayer = false, dummy = false) {
  const b = byId(brawlerId);
  const id = isPlayer ? 'player' : `bot${game.nextId++}`;
  return {
    id, brawler: b.id, name: b.name, team, isPlayer, dummy,
    x, z, spawnX: x, spawnZ: z, radius: b.radius,
    hp: dummy ? 999999 : b.hp, maxHp: dummy ? 999999 : b.hp,
    ammo: b.attack.ammo, maxAmmo: b.attack.ammo, reloadTimer: 0, cooldown: 0,
    facing: team === 0 ? 0 : Math.PI, speed: b.speed,
    superCharge: isPlayer ? 0 : 25, gadgetCharges: b.gadget.charges, gadgetCooldown: 0,
    alive: true, respawnTimer: 0, invuln: 1.2, shield: 0, shieldTimer: 0,
    speedBoost: 0, speedBoostTimer: 0, damageBoost: 0, damageBoostTimer: 0,
    slow: 0, slowTimer: 0, invis: 0, overcharge: 0, phase: 0,
    cubes: 0, gems: 0, kills: 0, deaths: 0, damageDone: 0,
    hitFlash: 0, lastHitBy: null,
    ai: { think: 0, target: null, moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: false, super: false, gadget: false, strafe: Math.random() < 0.5 ? 1 : -1, goal: null }
  };
}

function teamSpawn(arena, team, index = 0) {
  if (arena.spawns.blue && arena.spawns.red) {
    const base = team === 0 ? arena.spawns.blue : arena.spawns.red;
    return { x: base.x, z: base.z + (index - 1) * 1.25 };
  }
  const points = arena.spawns.solo || [];
  return points[index % Math.max(1, points.length)] || { x: 0, z: 0 };
}

export function createGame(mode, playerBrawler, options = {}) {
  const arena = getArena(mode);
  const game = {
    mode, arena, actors: [], projectiles: [], effects: [], delayed: [],
    gems: [], pickups: [], crates: [], events: [],
    time: 0, remaining: MATCH_TIME[mode] || 150, over: false, winner: null,
    score: { blue: 0, red: 0 }, gemCountdown: 0, nextId: 0,
    mineTimer: 0, pickupTimer: 8, zone: null, player: null,
    stats: { kills: 0, damage: 0, gems: 0, cubes: 0 }
  };

  const brawler = byId(playerBrawler);
  if (mode === 'gemgrab') {
    const blueSpawn = teamSpawn(arena, 0, 0);
    const p = makeActor(game, brawler.id, 0, blueSpawn.x, blueSpawn.z, true);
    game.actors.push(p); game.player = p;
    const allyIds = ROSTER_IDS.filter((id) => id !== brawler.id);
    for (let i = 0; i < 2; i++) {
      const s = teamSpawn(arena, 0, i + 1);
      game.actors.push(makeActor(game, allyIds.splice(Math.floor(Math.random() * allyIds.length), 1)[0], 0, s.x, s.z));
    }
    const redIds = ROSTER_IDS.slice();
    for (let i = 0; i < 3; i++) {
      const s = teamSpawn(arena, 1, i);
      game.actors.push(makeActor(game, redIds.splice(Math.floor(Math.random() * redIds.length), 1)[0], 1, s.x, s.z));
    }
    for (const c of arena.crates) game.crates.push(makeCrate(game, c.x, c.z));
  } else if (mode === 'showdown') {
    const points = arena.spawns.solo;
    for (let i = 0; i < points.length; i++) {
      const isPlayer = i === 0;
      const id = isPlayer ? brawler.id : randomBrawler([brawler.id, ...game.actors.map((a) => a.brawler)]);
      const a = makeActor(game, id, isPlayer ? 0 : i + 1, points[i].x, points[i].z, isPlayer);
      game.actors.push(a);
      if (isPlayer) game.player = a;
    }
    for (const c of arena.crates) game.crates.push(makeCrate(game, c.x, c.z));
    game.zone = { x: 0, z: 0, r: 12, start: 12, min: 3, shrinkAt: 25, shrinkTime: 80 };
  } else {
    const s = arena.spawns.blue;
    const p = makeActor(game, brawler.id, 0, s.x, s.z, true);
    game.actors.push(p); game.player = p;
    for (const [x, z] of [[0, -1.8], [-4.8, 2.5], [4.8, 2.5]]) {
      const d = makeActor(game, randomBrawler([brawler.id]), 1, x, z, false, true);
      d.facing = Math.PI;
      game.actors.push(d);
    }
    for (const c of arena.crates) game.crates.push(makeCrate(game, c.x, c.z));
  }
  return game;
}

function makeCrate(game, x, z) {
  return { id: `crate${game.nextId++}`, x, z, hp: 900, maxHp: 900, radius: 0.6, alive: true, respawn: 0 };
}

export function updateGame(game, dt, input = {}) {
  if (game.over) return game;
  game.time += dt;
  game.remaining = Math.max(0, game.remaining - dt);

  updateZone(game, dt);
  updateActors(game, dt, input);
  updateProjectiles(game, dt);
  updateEffects(game, dt);
  updateDelayed(game, dt);
  updateCrates(game, dt);
  updatePickups(game, dt);
  updateGems(game, dt);

  if (game.mode === 'gemgrab') updateGemGrab(game, dt);
  if (game.mode === 'showdown') updateShowdown(game, dt);
  if (game.mode === 'training') {
    game.remaining = 9999;
    game.player.hp = Math.min(game.player.maxHp, game.player.hp + dt * 220);
  }

  game.score.blue = game.actors.filter((a) => a.team === 0 && !a.dummy).reduce((n, a) => n + a.gems, 0);
  game.score.red = game.actors.filter((a) => a.team === 1 && !a.dummy).reduce((n, a) => n + a.gems, 0);
  if (game.player) {
    game.stats.kills = game.player.kills;
    game.stats.damage = Math.round(game.player.damageDone);
    game.stats.gems = game.player.gems;
    game.stats.cubes = game.player.cubes;
  }
  if (game.remaining <= 0 && !game.over) {
    if (game.mode === 'gemgrab') {
      const b = game.score.blue, r = game.score.red;
      finish(game, b > r ? 0 : r > b ? 1 : null);
    } else if (game.mode === 'showdown') {
      const alive = game.actors.filter((a) => a.alive && !a.dummy);
      finish(game, alive.length === 1 ? alive[0].team : null);
    }
  }
  return game;
}

function finish(game, winner) {
  if (game.over) return;
  game.over = true;
  game.winner = winner;
  game.events.push({ type: 'gameover', winner });
}

function updateZone(game, dt) {
  if (!game.zone) return;
  const z = game.zone;
  if (game.time > z.shrinkAt) {
    const t = clamp((game.time - z.shrinkAt) / z.shrinkTime, 0, 1);
    z.r = z.start + (z.min - z.start) * t;
  }
  for (const a of game.actors) {
    if (!a.alive || a.dummy) continue;
    if (dist(a.x, a.z, z.x, z.z) > z.r) {
      damageActor(game, a, 340 * dt, null, { zone: true });
    }
  }
}

function updateActors(game, dt, input) {
  for (const a of game.actors) {
    if (!a.alive) {
      if (a.respawnTimer > 0) {
        a.respawnTimer -= dt;
        if (a.respawnTimer <= 0 && game.mode !== 'showdown') respawnActor(game, a);
      }
      continue;
    }
    if (a.dummy) {
      a.facing = Math.atan2(game.player.z - a.z, game.player.x - a.x);
      continue;
    }
    updateTimers(a, dt);
    const b = byId(a.brawler);
    let mx = 0, mz = 0, aimX = Math.cos(a.facing), aimZ = Math.sin(a.facing), attack = false, superReq = false, gadgetReq = false;
    if (a.isPlayer) {
      mx = input.moveX || 0; mz = input.moveZ || 0;
      if (input.aimActive && Math.hypot(input.aimX || 0, input.aimZ || 0) > 0.12) {
        const n = norm(input.aimX, input.aimZ); aimX = n.x; aimZ = n.z; a.facing = Math.atan2(aimZ, aimX);
      } else if (Math.hypot(mx, mz) > 0.12) {
        a.facing = Math.atan2(mz, mx);
      }
      attack = !!input.attackHeld;
      superReq = !!input.super;
      gadgetReq = !!input.gadget;
      if (input.autoAim) {
        const target = nearestEnemy(game, a, 12);
        if (target) {
          const n = norm(target.x - a.x, target.z - a.z); aimX = n.x; aimZ = n.z; a.facing = Math.atan2(aimZ, aimX);
        }
      }
    } else {
      botThink(game, a, dt);
      mx = a.ai.moveX; mz = a.ai.moveZ;
      aimX = a.ai.aimX; aimZ = a.ai.aimZ;
      attack = a.ai.attack; superReq = a.ai.super; gadgetReq = a.ai.gadget;
    }
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const speed = moveSpeed(a);
    if (mx || mz) {
      moveWithCollision(a, mx * speed * dt, mz * speed * dt, game.arena);
      if (!a.isPlayer) a.facing = Math.atan2(aimZ, aimX);
    }
    if (superReq) triggerSuper(game, a, aimX, aimZ);
    if (gadgetReq) triggerGadget(game, a);
    if (attack) tryAttack(game, a, aimX, aimZ);
    if (a.isPlayer && input.super) input.super = false;
    if (a.isPlayer && input.gadget) input.gadget = false;
    a.invuln = Math.max(0, a.invuln - dt);
    a.hitFlash = Math.max(0, a.hitFlash - dt);
  }
}

function updateTimers(a, dt) {
  a.cooldown = Math.max(0, a.cooldown - dt);
  a.gadgetCooldown = Math.max(0, a.gadgetCooldown - dt);
  if (a.ammo < a.maxAmmo) {
    a.reloadTimer -= dt;
    if (a.reloadTimer <= 0) {
      a.ammo++;
      a.reloadTimer = a.ammo < a.maxAmmo ? byId(a.brawler).attack.reload : 0;
    }
  }
  for (const k of ['shieldTimer', 'speedBoostTimer', 'damageBoostTimer', 'slowTimer', 'invis', 'overcharge', 'phase']) {
    if (a[k] > 0) {
      a[k] = Math.max(0, a[k] - dt);
      if (a[k] === 0) {
        if (k === 'shieldTimer') a.shield = 0;
        if (k === 'speedBoostTimer') a.speedBoost = 0;
        if (k === 'damageBoostTimer') a.damageBoost = 0;
        if (k === 'slowTimer') a.slow = 0;
      }
    }
  }
}

export function moveSpeed(a) {
  const b = byId(a.brawler);
  let s = b.speed;
  if (a.speedBoost) s *= 1 + a.speedBoost;
  if (a.slow) s *= 1 - a.slow;
  if (b.star.type === 'momentum' && a.hp >= a.maxHp * 0.99) s *= 1 + b.star.speed;
  return s;
}

export function tryAttack(game, a, aimX, aimZ) {
  const b = byId(a.brawler);
  if (a.cooldown > 0 || a.ammo <= 0) return false;
  const atk = b.attack;
  a.ammo--;
  a.reloadTimer = atk.reload;
  a.cooldown = atk.cooldown;
  const aim = norm(aimX || Math.cos(a.facing), aimZ || Math.sin(a.facing));
  let targetX = a.x + aim.x * atk.range, targetZ = a.z + aim.z * atk.range;
  if (atk.type === 'lob') {
    const enemy = nearestEnemy(game, a, atk.range);
    if (enemy) { targetX = enemy.x; targetZ = enemy.z; }
  }
  const over = a.overcharge > 0;
  const phase = a.phase > 0;
  if (over) a.overcharge = 0;
  if (phase) a.phase = 0;
  const count = over ? Math.max(3, atk.count || 1) : (atk.count || 1);
  const spread = over ? 0.42 : (atk.spread || 0);
  for (let i = 0; i < count; i++) {
    const off = count > 1 ? (i - (count - 1) / 2) * (spread / Math.max(1, count - 1)) : 0;
    spawnProjectile(game, a, {
      angle: Math.atan2(aim.z, aim.x) + off,
      damage: atk.damage,
      range: atk.range,
      speed: atk.speed,
      radius: atk.radius || 0.14,
      type: atk.type,
      color: atk.color,
      bounce: atk.bounce || 0,
      pierce: atk.type === 'pierce' || atk.type === 'beam',
      support: atk.type === 'beam',
      heal: atk.heal || 0,
      explodeRadius: atk.type === 'lob' || atk.type === 'bounce' ? atk.radius : 0,
      slow: atk.slow || 0,
      slowTime: atk.slowTime || 0,
      phase,
      over,
      targetX,
      targetZ
    });
  }
  game.events.push({ type: 'shoot', x: a.x, z: a.z, color: b.color, brawler: b.id, ownerId: a.id, isPlayer: a.isPlayer });
  return true;
}

function spawnProjectile(game, owner, opts) {
  const b = byId(owner.brawler);
  const ang = opts.angle;
  const dir = { x: Math.cos(ang), z: Math.sin(ang) };
  const speed = Math.max(0.1, opts.speed) * PROJECTILE_SPEED_SCALE;
  const p = {
    id: `p${game.nextId++}`, ownerId: owner.id, team: owner.team, brawler: b.id,
    x: owner.x + dir.x * 0.55, z: owner.z + dir.z * 0.55,
    vx: dir.x, vz: dir.z, speed, damage: opts.damage, radius: opts.radius,
    life: opts.range / speed, maxLife: opts.range / speed,
    type: opts.type, color: opts.color, pierce: !!opts.pierce, bounce: opts.bounce || 0,
    explodeRadius: opts.explodeRadius || 0, support: !!opts.support, heal: opts.heal || 0,
    slow: opts.slow || 0, slowTime: opts.slowTime || 0, phase: !!opts.phase,
    hit: new Set(), alive: true, t: 0, arc: 0, targetX: 0, targetZ: 0, startX: 0, startZ: 0
  };
  if (opts.type === 'lob') {
    p.startX = p.x; p.startZ = p.z;
    p.targetX = opts.targetX ?? owner.x + dir.x * opts.range;
    p.targetZ = opts.targetZ ?? owner.z + dir.z * opts.range;
    p.duration = Math.max(0.45, (opts.range / 10) / PROJECTILE_SPEED_SCALE);
    p.arc = 2.1;
    p.life = p.duration;
  }
  game.projectiles.push(p);
}

function updateProjectiles(game, dt) {
  for (const p of game.projectiles) {
    if (!p.alive) continue;
    if (p.type === 'lob') {
      p.t += dt;
      const t = clamp(p.t / p.duration, 0, 1);
      p.x = p.startX + (p.targetX - p.startX) * t;
      p.z = p.startZ + (p.targetZ - p.startZ) * t;
      p.arc = Math.sin(Math.PI * t) * 2.1;
      if (t >= 1) {
        explode(game, p.x, p.z, p.explodeRadius || 1.5, p.damage, p.ownerId, p.team, p);
        p.alive = false;
      }
      continue;
    }
    const nx = p.x + p.vx * p.speed * dt;
    const nz = p.z + p.vz * p.speed * dt;
    p.life -= dt;
    if (p.life <= 0) {
      if (p.explodeRadius) explode(game, p.x, p.z, p.explodeRadius, p.damage, p.ownerId, p.team, p);
      p.alive = false;
      continue;
    }
    if (!p.phase && collidesWall(nx, nz, p.radius, game.arena)) {
      if (p.bounce > 0) {
        p.bounce--;
        if (collidesWall(nx, p.z, p.radius, game.arena)) p.vx *= -1;
        if (collidesWall(p.x, nz, p.radius, game.arena)) p.vz *= -1;
        if (p.bounce === 0) {
          explode(game, p.x, p.z, p.explodeRadius || 1.2, p.damage, p.ownerId, p.team, p);
          p.alive = false;
        }
        continue;
      }
      if (p.explodeRadius) explode(game, p.x, p.z, p.explodeRadius, p.damage, p.ownerId, p.team, p);
      p.alive = false;
      continue;
    }
    p.x = nx; p.z = nz;
    for (const a of game.actors) {
      if (!a.alive || a.dummy || a.id === p.ownerId || p.hit.has(a.id)) continue;
      if (dist2(p.x, p.z, a.x, a.z) > (a.radius + p.radius) ** 2) continue;
      if (a.team === p.team) {
        if (p.support) {
          healActor(a, p.heal);
          p.hit.add(a.id);
          if (!p.pierce) { p.alive = false; break; }
        }
        continue;
      }
      p.hit.add(a.id);
      if (p.explodeRadius) {
        explode(game, p.x, p.z, p.explodeRadius, p.damage, p.ownerId, p.team, p);
        p.alive = false;
      } else {
        damageActor(game, a, p.damage, p.ownerId, { projectile: p });
        addSuperCharge(game, p.ownerId, 16);
        if (p.slow) applySlow(a, p.slow, slowTimeFor(game, p.ownerId, p.slowTime));
        if (!p.pierce) { p.alive = false; break; }
      }
    }
  }
  game.projectiles = game.projectiles.filter((p) => p.alive);
}

function explode(game, x, z, radius, damage, ownerId, team, source) {
  game.effects.push({ type: 'blast', x, z, r: radius, time: 0, duration: 0.35, color: source?.color || '#ffcf6a' });
  for (const a of game.actors) {
    if (!a.alive || a.dummy || a.team === team) continue;
    if (dist(x, z, a.x, a.z) <= radius + a.radius) {
      damageActor(game, a, damage, ownerId, { explosion: true });
      addSuperCharge(game, ownerId, 18);
      if (source?.slow) applySlow(a, source.slow, slowTimeFor(game, ownerId, source.slowTime));
    }
  }
  for (const c of game.crates) {
    if (!c.alive) continue;
    if (dist(x, z, c.x, c.z) <= radius + c.radius) damageCrate(game, c, damage);
  }
  const owner = game.actors.find((a) => a.id === ownerId);
  if (owner && byId(owner.brawler).star.type === 'chainReaction') {
    game.effects.push({ type: 'burn', x, z, r: radius, time: 0, duration: 2.4, damage: 180, team, ownerId, color: '#ff7a3a', tick: 0 });
  }
}

function applySlow(a, amount, time) {
  a.slow = Math.max(a.slow, amount);
  a.slowTimer = Math.max(a.slowTimer, time);
}

function slowTimeFor(game, ownerId, base) {
  const owner = game.actors.find((a) => a.id === ownerId);
  if (!owner) return base;
  const b = byId(owner.brawler);
  return b.star.type === 'riptide' ? base * (1 + b.star.bonus) : base;
}

export function damageActor(game, target, amount, ownerId, opts = {}) {
  if (!target.alive) return 0;
  if (target.dummy) {
    target.hp = Math.max(1, target.hp - amount);
    target.hitFlash = 0.12;
    target.lastHitBy = ownerId;
    return amount;
  }
  if (target.invuln > 0 && !opts.zone) return 0;
  const owner = game.actors.find((a) => a.id === ownerId);
  let dmg = amount;
  if (owner) {
    const ob = byId(owner.brawler);
    if (owner.damageBoost) dmg *= 1 + owner.damageBoost;
    if (owner.cubeDamage) dmg *= 1 + owner.cubeDamage;
    if (ob.star.type === 'predator' && target.hp < target.maxHp * 0.5) dmg *= 1 + ob.star.bonus;
    if (ob.star.type === 'deadeye' && dist(owner.x, owner.z, target.x, target.z) > ob.star.range) dmg *= 1 + ob.star.bonus;
    owner.damageDone += dmg;
  }
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
    if (target.shield <= 0) target.shieldTimer = 0;
  }
  target.hp -= dmg;
  target.hitFlash = 0.12;
  target.lastHitBy = ownerId;
  if (target.isPlayer) game.events.push({ type: 'hurt', amount: Math.round(dmg) });
  if (target.hp <= 0) killActor(game, target, owner);
  return dmg;
}

export function healActor(target, amount) {
  if (!target.alive || target.dummy) return;
  target.hp = Math.min(target.maxHp, target.hp + amount);
}

function addSuperCharge(game, ownerId, amount) {
  const owner = game.actors.find((a) => a.id === ownerId);
  if (!owner) return;
  const b = byId(owner.brawler);
  owner.superCharge = Math.min(100, owner.superCharge + amount);
  if (b.star.type === 'guidingLight') {
    for (const a of game.actors) {
      if (a.team === owner.team && a.id !== owner.id && a.alive && dist(a.x, a.z, owner.x, owner.z) < b.star.radius) {
        a.superCharge = Math.min(100, a.superCharge + amount * b.star.bonus);
      }
    }
  }
}

function killActor(game, target, killer) {
  target.alive = false;
  target.hp = 0;
  target.deaths++;
  if (killer) killer.kills++;
  if (game.mode === 'gemgrab') {
    game.gems = game.gems.filter((g) => g.carrier !== target.id);
    for (let i = 0; i < target.gems; i++) {
      const a = (i / Math.max(1, target.gems)) * TAU;
      game.gems.push({ id: `g${game.nextId++}`, x: target.x + Math.cos(a) * 0.6, z: target.z + Math.sin(a) * 0.6, carrier: null, bob: Math.random() * TAU });
    }
    target.gems = 0;
    target.respawnTimer = RESPAWN_TIME;
  } else if (game.mode === 'showdown') {
    for (let i = 0; i < target.cubes; i++) {
      const a = (i / Math.max(1, target.cubes)) * TAU;
      game.pickups.push({ id: `u${game.nextId++}`, type: 'cube', x: target.x + Math.cos(a) * 0.7, z: target.z + Math.sin(a) * 0.7, time: 0, life: 999 });
    }
    target.cubes = 0;
    target.respawnTimer = 0;
  } else {
    target.respawnTimer = 2.5;
  }
  game.effects.push({ type: 'death', x: target.x, z: target.z, r: target.radius, time: 0, duration: 0.7, color: byId(target.brawler).color });
  game.events.push({ type: 'kill', killer: killer?.name || 'Zone', victim: target.name, team: target.team, isPlayer: target.isPlayer || killer?.isPlayer });
}

function respawnActor(game, a) {
  const idx = game.actors.filter((x) => x.team === a.team).indexOf(a);
  const s = teamSpawn(game.arena, a.team, Math.max(0, idx));
  const p = nearestFree(s.x, s.z, game.arena, a.radius);
  a.x = p.x; a.z = p.z; a.spawnX = p.x; a.spawnZ = p.z;
  a.hp = a.maxHp; a.ammo = a.maxAmmo; a.reloadTimer = 0; a.cooldown = 0;
  a.superCharge = 0; a.gadgetCharges = byId(a.brawler).gadget.charges;
  a.shield = 0; a.shieldTimer = 0; a.slow = 0; a.slowTimer = 0;
  a.speedBoost = 0; a.speedBoostTimer = 0; a.damageBoost = 0; a.damageBoostTimer = 0;
  a.invis = 0; a.overcharge = 0; a.phase = 0;
  a.alive = true; a.invuln = 1.2; a.respawnTimer = 0;
  game.events.push({ type: 'respawn', id: a.id, isPlayer: a.isPlayer });
}

export function triggerSuper(game, a, aimX = Math.cos(a.facing), aimZ = Math.sin(a.facing)) {
  if (a.superCharge < 100 || !a.alive) return false;
  const b = byId(a.brawler), s = b.super;
  a.superCharge = 0;
  const aim = norm(aimX, aimZ);
  if (s.type === 'dash' || s.type === 'shadowDash') {
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nx = a.x + aim.x * s.distance * t;
      const nz = a.z + aim.z * s.distance * t;
      if (collidesWall(nx, nz, a.radius, game.arena)) break;
      a.x = nx; a.z = nz;
      for (const e of game.actors) {
        if (!e.alive || e.dummy || e.team === a.team) continue;
        if (dist(a.x, a.z, e.x, e.z) < s.radius + e.radius) {
          damageActor(game, e, s.damage, a.id, { super: true });
          const n = norm(e.x - a.x, e.z - a.z);
          moveWithCollision(e, n.x * s.knockback, n.z * s.knockback, game.arena);
        }
      }
      for (const c of game.crates) if (c.alive && dist(a.x, a.z, c.x, c.z) < s.radius + c.radius) damageCrate(game, c, s.damage);
    }
    if (s.type === 'shadowDash') a.invis = 1.2;
    game.effects.push({ type: 'dash', x: a.x, z: a.z, r: s.radius, time: 0, duration: 0.35, color: s.color, angle: Math.atan2(aim.z, aim.x) });
  } else if (s.type === 'healZone') {
    game.effects.push({ type: 'heal', x: a.x, z: a.z, r: s.radius, time: 0, duration: s.duration, heal: s.heal, speed: s.speed, team: a.team, color: s.color });
  } else if (s.type === 'wave') {
    game.effects.push({ type: 'wave', x: a.x, z: a.z, r: 0.6, maxR: s.radius, time: 0, duration: 0.9, damage: s.damage, slow: s.slow, slowTime: s.slowTime, team: a.team, ownerId: a.id, color: s.color, hit: new Set() });
  } else if (s.type === 'barrage') {
    const tx = a.x + aim.x * Math.min(9, s.range || 8), tz = a.z + aim.z * Math.min(9, s.range || 8);
    for (let i = 0; i < s.count; i++) {
      const off = (i - (s.count - 1) / 2) * 0.7;
      game.delayed.push({ x: tx - aim.z * off, z: tz + aim.x * off, delay: i * s.delay, damage: s.damage, radius: s.radius, ownerId: a.id, team: a.team, color: s.color });
    }
  } else if (s.type === 'rail') {
    const end = { x: a.x + aim.x * s.range, z: a.z + aim.z * s.range };
    for (const e of game.actors) {
      if (!e.alive || e.dummy || e.team === a.team) continue;
      if (pointLineDist(e.x, e.z, a.x, a.z, end.x, end.z) < 0.65 + e.radius) damageActor(game, e, s.damage, a.id, { super: true });
    }
    for (const c of game.crates) if (c.alive && pointLineDist(c.x, c.z, a.x, a.z, end.x, end.z) < 0.65 + c.radius) damageCrate(game, c, s.damage);
    game.effects.push({ type: 'rail', x: a.x, z: a.z, x2: end.x, z2: end.z, time: 0, duration: 0.35, color: s.color });
  }
  game.events.push({ type: 'super', x: a.x, z: a.z, brawler: a.brawler, color: s.color, ownerId: a.id, isPlayer: a.isPlayer });
  return true;
}

function pointLineDist(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const l2 = dx * dx + dz * dz;
  if (!l2) return dist(px, pz, x1, z1);
  let t = ((px - x1) * dx + (pz - z1) * dz) / l2;
  t = clamp(t, 0, 1);
  return dist(px, pz, x1 + dx * t, z1 + dz * t);
}

export function triggerGadget(game, a) {
  const b = byId(a.brawler), g = b.gadget;
  if (a.gadgetCharges <= 0 || a.gadgetCooldown > 0 || !a.alive) return false;
  a.gadgetCharges--;
  a.gadgetCooldown = 0.8;
  if (g.type === 'secondWind') {
    healActor(a, a.maxHp * g.heal);
    a.shield = a.maxHp * g.shield;
    a.shieldTimer = 4;
  } else if (g.type === 'smoke') {
    a.invis = g.invis;
  } else if (g.type === 'cleanse') {
    a.slow = 0; a.slowTimer = 0;
    a.shield = a.maxHp * g.shield;
    a.shieldTimer = 3;
  } else if (g.type === 'undertow') {
    for (const e of game.actors) {
      if (!e.alive || e.dummy || e.team === a.team) continue;
      if (dist(a.x, a.z, e.x, e.z) < g.radius) {
        const n = norm(a.x - e.x, a.z - e.z);
        moveWithCollision(e, n.x * g.pull, n.z * g.pull, game.arena);
        applySlow(e, 0.35, slowTimeFor(game, a.id, 1.5));
      }
    }
    game.effects.push({ type: 'pull', x: a.x, z: a.z, r: g.radius, time: 0, duration: 0.35, color: b.color });
  } else if (g.type === 'overcharge') {
    a.overcharge = 5;
  } else if (g.type === 'phase') {
    a.phase = 5;
  }
  game.events.push({ type: 'gadget', x: a.x, z: a.z, brawler: a.brawler, color: b.color, ownerId: a.id, isPlayer: a.isPlayer });
  return true;
}

function updateEffects(game, dt) {
  for (const e of game.effects) {
    e.time += dt;
    if (e.type === 'heal') {
      for (const a of game.actors) {
        if (a.alive && a.team === e.team && dist(a.x, a.z, e.x, e.z) < e.r) {
          healActor(a, e.heal * dt);
          a.speedBoost = Math.max(a.speedBoost, e.speed);
          a.speedBoostTimer = Math.max(a.speedBoostTimer, 0.2);
        }
      }
    } else if (e.type === 'wave') {
      const t = clamp(e.time / e.duration, 0, 1);
      e.r = 0.6 + (e.maxR - 0.6) * t;
      for (const a of game.actors) {
        if (!a.alive || a.dummy || a.team === e.team || e.hit.has(a.id)) continue;
        if (dist(a.x, a.z, e.x, e.z) < e.r) {
          e.hit.add(a.id);
          damageActor(game, a, e.damage, e.ownerId, { super: true });
          applySlow(a, e.slow, slowTimeFor(game, e.ownerId, e.slowTime));
        }
      }
    } else if (e.type === 'burn') {
      e.tick -= dt;
      if (e.tick <= 0) {
        e.tick = 0.4;
        for (const a of game.actors) {
          if (a.alive && !a.dummy && a.team !== e.team && dist(a.x, a.z, e.x, e.z) < e.r) damageActor(game, a, e.damage * 0.4, e.ownerId, { burn: true });
        }
      }
    }
  }
  game.effects = game.effects.filter((e) => e.time < e.duration);
}

function updateDelayed(game, dt) {
  for (const d of game.delayed) {
    d.delay -= dt;
    if (d.delay <= 0) {
      explode(game, d.x, d.z, d.radius, d.damage, d.ownerId, d.team, { color: d.color });
      d.done = true;
    }
  }
  game.delayed = game.delayed.filter((d) => !d.done);
}

function updateCrates(game, dt) {
  for (const c of game.crates) {
    if (c.alive) continue;
    c.respawn -= dt;
    if (c.respawn <= 0) {
      c.alive = true; c.hp = c.maxHp;
    }
  }
}

function damageCrate(game, c, dmg) {
  if (!c.alive) return;
  c.hp -= dmg;
  game.effects.push({ type: 'hit', x: c.x, z: c.z, r: c.radius, time: 0, duration: 0.2, color: '#ffcf6a' });
  if (c.hp <= 0) {
    c.alive = false;
    c.respawn = game.mode === 'training' ? 2 : 16;
    const roll = Math.random();
    if (game.mode === 'showdown' || roll < 0.45) {
      game.pickups.push({ id: `u${game.nextId++}`, type: 'cube', x: c.x, z: c.z, time: 0, life: 999 });
    } else if (roll < 0.75) {
      game.pickups.push({ id: `u${game.nextId++}`, type: 'health', x: c.x, z: c.z, time: 0, life: 22 });
    } else {
      game.pickups.push({ id: `u${game.nextId++}`, type: ['shield', 'speed', 'damage'][Math.floor(Math.random() * 3)], x: c.x, z: c.z, time: 0, life: 22 });
    }
  }
}

function updatePickups(game, dt) {
  for (const p of game.pickups) {
    p.time += dt; p.life -= dt;
    if (p.life <= 0) { p.dead = true; continue; }
    for (const a of game.actors) {
      if (!a.alive || a.dummy) continue;
      if (dist(a.x, a.z, p.x, p.z) < a.radius + 0.55) {
        collectPickup(game, a, p);
        p.dead = true;
        break;
      }
    }
  }
  game.pickups = game.pickups.filter((p) => !p.dead);

  if (game.mode === 'gemgrab') {
    game.pickupTimer -= dt;
    if (game.pickupTimer <= 0) {
      game.pickupTimer = 18;
      const spots = game.arena.pickupSpots;
      if (spots.length) {
        const s = spots[Math.floor(Math.random() * spots.length)];
        const types = ['health', 'shield', 'speed', 'damage'];
        game.pickups.push({ id: `u${game.nextId++}`, type: types[Math.floor(Math.random() * types.length)], x: s.x, z: s.z, time: 0, life: 26 });
      }
    }
  }
}

function collectPickup(game, a, p) {
  if (p.type === 'cube') {
    a.cubes++;
    a.cubeDamage = (a.cubeDamage || 0) + 0.1;
    a.maxHp += 400;
    a.hp += 400;
    game.events.push({ type: 'cube', isPlayer: a.isPlayer });
  } else if (p.type === 'health') {
    healActor(a, a.maxHp * 0.32);
  } else if (p.type === 'shield') {
    a.shield = Math.max(a.shield, a.maxHp * 0.3); a.shieldTimer = 5;
  } else if (p.type === 'speed') {
    a.speedBoost = 0.3; a.speedBoostTimer = 6;
  } else if (p.type === 'damage') {
    a.damageBoost = 0.25; a.damageBoostTimer = 7;
  }
  game.events.push({ type: 'pickup', pickup: p.type, isPlayer: a.isPlayer, x: p.x, z: p.z });
}

function updateGems(game, dt) {
  if (game.mode !== 'gemgrab') return;
  game.mineTimer -= dt;
  if (game.mineTimer <= 0 && game.gems.filter((g) => !g.carrier).length < 12) {
    game.mineTimer = 2.4;
    const a = Math.random() * TAU, r = 0.35 + Math.random() * 0.5;
    game.gems.push({ id: `g${game.nextId++}`, x: game.arena.mine.x + Math.cos(a) * r, z: game.arena.mine.z + Math.sin(a) * r, carrier: null, bob: Math.random() * TAU });
  }
  for (const g of game.gems) {
    if (g.carrier) continue;
    for (const a of game.actors) {
      if (!a.alive || a.dummy) continue;
      if (dist(a.x, a.z, g.x, g.z) < a.radius + 0.45) {
        g.carrier = a.id;
        a.gems++;
        game.events.push({ type: 'gem', isPlayer: a.isPlayer, team: a.team });
        break;
      }
    }
  }
  for (const a of game.actors) {
    if (!a.alive) continue;
    for (const g of game.gems) if (g.carrier === a.id) { g.x = a.x; g.z = a.z; }
  }
}

function updateGemGrab(game, dt) {
  const b = game.score.blue, r = game.score.red;
  if (b >= GEM_TARGET || r >= GEM_TARGET) {
    game.gemCountdown += dt;
    if (game.gemCountdown >= GEM_COUNTDOWN) finish(game, b >= GEM_TARGET ? 0 : 1);
  } else {
    game.gemCountdown = 0;
  }
}

function updateShowdown(game, dt) {
  if (!game.player) return;
  const alive = game.actors.filter((a) => a.alive && !a.dummy);
  if (!game.player.alive) {
    game.loseTimer = (game.loseTimer || 0) + dt;
    if (game.loseTimer > 1.8) finish(game, null);
  } else if (alive.length === 1 && alive[0].id === game.player.id) {
    finish(game, 0);
  }
}

export function nearestEnemy(game, a, maxDist = 99) {
  let best = null, bd = maxDist * maxDist;
  for (const e of game.actors) {
    if (!e.alive || e.dummy || e.team === a.team || e.id === a.id) continue;
    const d = dist2(a.x, a.z, e.x, e.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function nearestGem(game, a, maxDist = 14) {
  let best = null, bd = maxDist * maxDist;
  for (const g of game.gems) {
    if (g.carrier) continue;
    const d = dist2(a.x, a.z, g.x, g.z);
    if (d < bd) { bd = d; best = g; }
  }
  return best;
}

function nearestPickup(game, a, maxDist = 10) {
  let best = null, bd = maxDist * maxDist;
  for (const p of game.pickups) {
    const d = dist2(a.x, a.z, p.x, p.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function botThink(game, a, dt) {
  a.ai.think -= dt;
  if (a.ai.think > 0) return;
  a.ai.think = 0.12 + Math.random() * 0.12;
  const b = byId(a.brawler);
  const enemy = nearestEnemy(game, a, 12);
  const low = a.hp < a.maxHp * 0.32;
  let goal = null;
  let move = { x: 0, z: 0 };
  let attack = false, useSuper = false, useGadget = false;

  if (low && game.mode !== 'training') {
    const spawn = game.mode === 'showdown' ? { x: a.spawnX, z: a.spawnZ } : teamSpawn(game.arena, a.team, 1);
    goal = spawn;
    const n = norm(spawn.x - a.x, spawn.z - a.z);
    move = { x: n.x, z: n.z };
    if (a.gadgetCharges > 0) useGadget = true;
    if (enemy && dist(a.x, a.z, enemy.x, enemy.z) < 4) attack = true;
  } else if (game.mode === 'gemgrab') {
    const gem = nearestGem(game, a, 10);
    const teamGems = game.actors.filter((x) => x.team === a.team).reduce((n, x) => n + x.gems, 0);
    if (gem && (teamGems < GEM_TARGET || a.gems < 3)) goal = gem;
    else if (teamGems >= GEM_TARGET) {
      // protect the carrier: stay between the carrier and the enemy spawn
      const carrier = game.actors.filter((x) => x.team === a.team && x.gems > 0).sort((x, y) => y.gems - x.gems)[0];
      if (carrier) goal = { x: carrier.x + (a.team === 0 ? -2 : 2), z: carrier.z };
    } else goal = game.arena.mine;
    if (enemy && dist(a.x, a.z, enemy.x, enemy.z) < b.attack.range + 1.5) {
      goal = enemy;
      attack = true;
    }
  } else if (game.mode === 'showdown') {
    const pickup = nearestPickup(game, a, 8);
    if (pickup) goal = pickup;
    else {
      const crate = game.crates.filter((c) => c.alive).sort((c1, c2) => dist2(a.x, a.z, c1.x, c1.z) - dist2(a.x, a.z, c2.x, c2.z))[0];
      if (crate && (!enemy || dist(a.x, a.z, enemy.x, enemy.z) > 5)) goal = crate;
    }
    if (enemy && dist(a.x, a.z, enemy.x, enemy.z) < b.attack.range + 2) {
      goal = enemy;
      attack = true;
    }
  } else {
    goal = enemy;
    attack = !!enemy;
  }

  if (goal) {
    const d = dist(a.x, a.z, goal.x, goal.z);
    const n = d > 0.001 ? norm(goal.x - a.x, goal.z - a.z) : { x: 0, z: 0 };
    const desired = b.attack.type === 'lob' ? b.attack.range * 0.8 : b.attack.range * 0.7;
    if (enemy && goal === enemy && d < desired * 0.75) {
      move = { x: -n.x * 0.7 - n.z * a.ai.strafe * 0.6, z: -n.z * 0.7 + n.x * a.ai.strafe * 0.6 };
    } else if (d > (enemy ? desired : 0.9)) {
      move = { x: n.x + n.z * a.ai.strafe * 0.28, z: n.z - n.x * a.ai.strafe * 0.28 };
    }
    if (enemy) {
      const n2 = norm(enemy.x - a.x, enemy.z - a.z);
      a.ai.aimX = n2.x; a.ai.aimZ = n2.z;
      if (d < b.attack.range + 0.5 && (b.attack.type === 'lob' || !segmentHitsWall(a.x, a.z, enemy.x, enemy.z, game.arena))) attack = true;
      if (a.superCharge >= 100 && d < 9) useSuper = true;
    } else {
      a.ai.aimX = n.x; a.ai.aimZ = n.z;
      if (goal && goal.hp !== undefined && d < b.attack.range && !segmentHitsWall(a.x, a.z, goal.x, goal.z, game.arena)) attack = true;
    }
    if (a.ai.strafeTimer === undefined) a.ai.strafeTimer = 1 + Math.random() * 2;
    a.ai.strafeTimer -= dt;
    if (a.ai.strafeTimer <= 0) { a.ai.strafe *= -1; a.ai.strafeTimer = 1 + Math.random() * 2; }
  }
  if (a.gadgetCharges > 0 && enemy && dist(a.x, a.z, enemy.x, enemy.z) < 3.2) useGadget = true;
  a.ai.moveX = move.x; a.ai.moveZ = move.z;
  a.ai.attack = attack; a.ai.super = useSuper; a.ai.gadget = useGadget;
}

export function actorAt(game, x, z, pad = 0) {
  for (const a of game.actors) if (a.alive && dist(a.x, a.z, x, z) < a.radius + pad) return a;
  return null;
}

export function isHidden(a, game) {
  return a.invis > 0 || (inBush(a.x, a.z, game.arena) && !a.isPlayer);
}
