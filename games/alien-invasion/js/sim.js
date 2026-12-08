import { BIOPOD_POS, getChapter, getSectorAt } from './world_map.js';
import { POWERUP_TYPES } from './campaign.js';
import { QUESTS, computeStats, xpForNextLevel } from './state.js';

const ENEMY_TYPES = {
  Scientist:     { hp: 30,   speed: 3.1, meat: 7,   dna: 0,   xp: 12,  weight: 1, hostile: false, range: 0,   dmg: 0,  fireRate: 0,   radius: 0.45 },
  Guard:         { hp: 65,   speed: 2.6, meat: 14,  dna: 1,   xp: 22,  weight: 2, hostile: true,  range: 8.5, dmg: 9,  fireRate: 1.6, radius: 0.50 },
  Hazmat:        { hp: 85,   speed: 2.8, meat: 19,  dna: 3,   xp: 28,  weight: 2, hostile: false, range: 0,   dmg: 0,  fireRate: 0,   radius: 0.48 },
  EliteSniper:   { hp: 170,  speed: 3.0, meat: 36,  dna: 7,   xp: 52,  weight: 3, hostile: true,  range: 12,  dmg: 18, fireRate: 1.3, radius: 0.55 },
  BossMech:      { hp: 950,  speed: 2.1, meat: 250, dna: 45,  xp: 300, weight: 6, hostile: true,  range: 14,  dmg: 24, fireRate: 1.1, radius: 1.25, isBoss: true },
  CryoWarden:    { hp: 1600, speed: 2.3, meat: 480, dna: 85,  xp: 520, weight: 6, hostile: true,  range: 15,  dmg: 32, fireRate: 0.95,radius: 1.35, isBoss: true },
  OmegaSentinel: { hp: 2800, speed: 2.5, meat: 900, dna: 160, xp: 900, weight: 8, hostile: true,  range: 16,  dmg: 42, fireRate: 0.85,radius: 1.45, isBoss: true }
};

let nextId = 1;

export function createSim(save, events) {
  const stats = computeStats(save);
  const chapter = getChapter(save.chapter || 1);
  const sim = {
    save,
    stats,
    chapter,
    events,
    time: 0,
    powerupSpawnTimer: 6.0,
    activePowerups: {},
    player: {
      x: 0,
      z: 3.2,
      vx: 0,
      vz: 0,
      yaw: 0,
      hp: stats.maxHp,
      cargoMeat: 0,
      cargoDna: 0,
      cargoCount: 0,
      dashCd: 0,
      dashTime: 0,
      invuln: 0,
      depositTimer: 0
    },
    drone: { x: 1.5, z: 2.0, angle: 0, targetId: null },
    enemies: [],
    projectiles: [],
    pickups: [],
    powerups: [],
    tethers: [],
    respawnQueue: []
  };

  populateChapter(sim);
  return sim;
}

export function populateChapter(sim) {
  sim.enemies = [];
  sim.projectiles = [];
  sim.pickups = [];
  sim.powerups = [];
  sim.tethers = [];
  sim.respawnQueue = [];
  for (const zone of sim.chapter.spawns) {
    for (let i = 0; i < zone.count; i++) {
      spawnEnemy(sim, zone);
    }
  }
  spawnRandomPowerup(sim);
}

export function switchChapter(sim, chapterId) {
  sim.save.chapter = chapterId;
  sim.chapter = getChapter(chapterId);
  sim.player.x = 0;
  sim.player.z = 3.2;
  sim.player.cargoCount = 0;
  sim.player.cargoMeat = 0;
  sim.player.cargoDna = 0;
  sim.player.hp = sim.stats.maxHp;
  populateChapter(sim);
  sim.events.onChapterChange?.(sim.chapter);
}

function randRange(a, b) {
  return a + Math.random() * (b - a);
}

function spawnEnemy(sim, zone) {
  const cfg = ENEMY_TYPES[zone.kind];
  sim.enemies.push({
    id: nextId++,
    kind: zone.kind,
    zone,
    x: randRange(zone.minX, zone.maxX),
    z: randRange(zone.minZ, zone.maxZ),
    vx: 0,
    vz: 0,
    yaw: Math.random() * Math.PI * 2,
    hp: cfg.hp,
    maxHp: cfg.hp,
    fireCd: randRange(0.4, 1.5),
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: randRange(1, 3),
    hitFlash: 0
  });
}

function spawnRandomPowerup(sim, x = null, z = null) {
  if (sim.powerups.length >= 4) return;
  const ptype = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  const b = sim.chapter.bounds;
  sim.powerups.push({
    id: nextId++,
    typeId: ptype.id,
    color: ptype.color,
    x: x !== null ? x : randRange(b.minX + 6, Math.min(b.maxX - 8, 50)),
    z: z !== null ? z : randRange(b.minZ + 5, b.maxZ - 5),
    age: 0
  });
}

export function refreshStats(sim) {
  const prevMax = sim.stats.maxHp;
  sim.stats = computeStats(sim.save);
  if (sim.stats.maxHp > prevMax) {
    sim.player.hp += (sim.stats.maxHp - prevMax);
  }
  sim.player.hp = Math.min(sim.player.hp, sim.stats.maxHp);
}

export function triggerDash(sim) {
  if (sim.player.dashCd > 0) return false;
  sim.player.dashCd = sim.stats.dashCdMax;
  sim.player.dashTime = 0.24;
  sim.player.invuln = 0.35;
  sim.events.onDash?.();
  return true;
}

function resolveObstacles(chapter, x, z, r, level) {
  const b = chapter.bounds;
  let nx = Math.max(b.minX + r, Math.min(b.maxX - r, x));
  let nz = Math.max(b.minZ + r, Math.min(b.maxZ - r, z));

  for (const g of chapter.gates) {
    if (level < g.unlockLevel && nx + r > g.x - 0.6 && x <= g.x) {
      nx = g.x - 0.6 - r;
    }
  }

  for (const ob of chapter.obstacles) {
    const cx = Math.max(ob.x - ob.hx, Math.min(ob.x + ob.hx, nx));
    const cz = Math.max(ob.z - ob.hz, Math.min(ob.z + ob.hz, nz));
    const dx = nx - cx;
    const dz = nz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2) || 0.001;
      const push = r - d;
      nx += (dx / d) * push;
      nz += (dz / d) * push;
    }
  }
  return { x: nx, z: nz };
}

function grantXp(sim, amount) {
  sim.save.xp += Math.round(amount * sim.stats.xpMult);
  let need = xpForNextLevel(sim.save.level);
  while (sim.save.xp >= need) {
    sim.save.xp -= need;
    sim.save.level += 1;
    sim.save.ep = (sim.save.ep || 0) + 1;
    refreshStats(sim);
    sim.player.hp = sim.stats.maxHp;
    updateQuest(sim, 'level', sim.save.level, true);
    sim.events.onLevelUp?.(sim.save.level);
    need = xpForNextLevel(sim.save.level);
  }
}

function updateQuest(sim, type, value, absolute = false) {
  const q = QUESTS[sim.save.questIndex];
  if (!q || q.type !== type) return;
  sim.save.questProgress = absolute ? value : sim.save.questProgress + value;
  if (sim.save.questProgress >= q.target) {
    sim.save.meat += q.rewardMeat;
    sim.save.dna += q.rewardDna;
    sim.events.onQuestComplete?.(q);
    if (sim.save.questIndex < QUESTS.length - 1) {
      sim.save.questIndex += 1;
      sim.save.questProgress = 0;
      const nextQ = QUESTS[sim.save.questIndex];
      if (nextQ.type === 'level') sim.save.questProgress = sim.save.level;
    }
  }
}

function devourEnemy(sim, e) {
  const cfg = ENEMY_TYPES[e.kind];
  const p = sim.player;
  const st = sim.stats;
  const dbl = sim.activePowerups.double > 0 ? 2 : 1;
  const meatGain = Math.round(cfg.meat * st.yieldMult * dbl);
  const dnaGain = Math.round(cfg.dna * st.yieldMult * dbl);

  if (st.vampHeal > 0) {
    p.hp = Math.min(st.maxHp, p.hp + st.vampHeal);
  }

  const hasRoom = p.cargoCount < st.capacity;
  if (hasRoom) {
    const addWeight = Math.min(cfg.weight, st.capacity - p.cargoCount);
    p.cargoCount += addWeight;
    p.cargoMeat += meatGain;
    p.cargoDna += dnaGain;
    sim.events.onPopup?.(e.x, e.z, `+${meatGain}🥩` + (dnaGain ? ` +${dnaGain}🧬` : ''), '#fff3d6');
  } else {
    sim.pickups.push({ id: nextId++, x: e.x, z: e.z, meat: meatGain, dna: dnaGain, age: 0 });
    sim.events.onPopup?.(e.x, e.z, 'CARGO FULL!', '#ffd86b');
  }

  sim.save.totalDevoured += 1;
  grantXp(sim, cfg.xp);
  updateQuest(sim, 'devour', 1);

  if (cfg.hostile && Math.random() < 0.25) {
    spawnRandomPowerup(sim, e.x, e.z);
  }

  if (cfg.isBoss) {
    sim.save.bossKills += 1;
    updateQuest(sim, 'boss', 1);
    const ch = sim.chapter;
    if (!sim.save.clearedChapters.includes(ch.id)) {
      sim.save.clearedChapters.push(ch.id);
      sim.save.meat += ch.rewardMeat;
      sim.save.dna += ch.rewardDna;
      sim.save.ep = (sim.save.ep || 0) + ch.rewardEp;
    }
    sim.events.onBossDefeated?.(ch);
  }
  sim.events.onDevour?.(e);

  sim.respawnQueue.push({
    zone: e.zone,
    timer: cfg.isBoss ? 25.0 : 5.5
  });
}

export function stepSim(sim, inputVec, dt) {
  sim.time += dt;
  const p = sim.player;
  const st = sim.stats;

  // Tick active powerups
  for (const k of Object.keys(sim.activePowerups)) {
    sim.activePowerups[k] -= dt;
    if (sim.activePowerups[k] <= 0) delete sim.activePowerups[k];
  }

  // Periodic powerup spawn
  sim.powerupSpawnTimer -= dt;
  if (sim.powerupSpawnTimer <= 0) {
    sim.powerupSpawnTimer = 14.0;
    spawnRandomPowerup(sim);
  }

  p.dashCd = Math.max(0, p.dashCd - dt);
  p.dashTime = Math.max(0, p.dashTime - dt);
  p.invuln = Math.max(0, p.invuln - dt);

  const frenzy = sim.activePowerups.frenzy > 0;
  const magnet = sim.activePowerups.magnet > 0;
  const effDps = st.dps * (frenzy ? 2.0 : 1.0);
  const effRadius = st.radius + (magnet ? 4.0 : 0);
  const effSpeed = st.speed * (frenzy ? 1.35 : 1.0) * (p.dashTime > 0 ? 2.6 : 1.0);

  const mag = Math.hypot(inputVec.x, inputVec.y);
  if (mag > 0.05) {
    p.vx = (inputVec.x / mag) * effSpeed * Math.min(1, mag);
    p.vz = (inputVec.y / mag) * effSpeed * Math.min(1, mag);
    p.yaw = Math.atan2(p.vx, p.vz);
  } else {
    p.vx *= Math.pow(0.001, dt);
    p.vz *= Math.pow(0.001, dt);
  }

  const resolved = resolveObstacles(sim.chapter, p.x + p.vx * dt, p.z + p.vz * dt, 0.72 * st.scale, sim.save.level);
  p.x = resolved.x;
  p.z = resolved.z;

  // Power-Up Orb Collection
  for (let i = sim.powerups.length - 1; i >= 0; i--) {
    const pw = sim.powerups[i];
    pw.age += dt;
    if (Math.hypot(pw.x - p.x, pw.z - p.z) < 1.5 * st.scale) {
      const cfg = POWERUP_TYPES.find((t) => t.id === pw.typeId);
      sim.activePowerups[pw.typeId] = (cfg?.duration || 10) * st.powerupMult;
      sim.powerups.splice(i, 1);
      sim.events.onPowerup?.(cfg);
    } else if (pw.age > 45) {
      sim.powerups.splice(i, 1);
    }
  }

  // Bio-Pod Extraction & Healing
  const distPod = Math.hypot(p.x - BIOPOD_POS.x, p.z - BIOPOD_POS.z);
  if (distPod <= BIOPOD_POS.radius) {
    p.hp = Math.min(st.maxHp, p.hp + 55 * dt);
    if (p.cargoCount > 0 || p.cargoMeat > 0 || p.cargoDna > 0) {
      p.depositTimer += dt;
      if (p.depositTimer >= 0.08) {
        p.depositTimer = 0;
        const m = p.cargoMeat;
        const d = p.cargoDna;
        sim.save.meat += m;
        sim.save.dna += d;
        p.cargoMeat = 0;
        p.cargoDna = 0;
        p.cargoCount = 0;
        sim.events.onDeposit?.(m, d);
      }
    }
  } else {
    p.hp = Math.min(st.maxHp, p.hp + st.regen * dt);
  }

  // Pickups magnet
  const magRange = magnet ? effRadius * 1.4 : effRadius * 0.75;
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    pk.age += dt;
    const d = Math.hypot(pk.x - p.x, pk.z - p.z);
    if (d < magRange && p.cargoCount < st.capacity) {
      pk.x += (p.x - pk.x) * Math.min(1, 9 * dt);
      pk.z += (p.z - pk.z) * Math.min(1, 9 * dt);
      if (d < 1.0) {
        p.cargoCount = Math.min(st.capacity, p.cargoCount + 1);
        p.cargoMeat += pk.meat;
        p.cargoDna += pk.dna;
        sim.pickups.splice(i, 1);
      }
    } else if (pk.age > 35) {
      sim.pickups.splice(i, 1);
    }
  }

  // Multi-Tentacle Auto-Capture
  const candidates = [];
  for (const e of sim.enemies) {
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d <= effRadius + ENEMY_TYPES[e.kind].radius) {
      candidates.push({ e, d });
    }
  }
  candidates.sort((a, b) => a.d - b.d);
  const targets = candidates.slice(0, st.tentacles);

  sim.tethers = [];
  for (const e of sim.enemies) e.hitFlash = Math.max(0, e.hitFlash - dt);

  for (const { e, d } of targets) {
    const cfg = ENEMY_TYPES[e.kind];
    if (p.cargoCount >= st.capacity && !cfg.hostile) continue;
    e.hp -= effDps * dt;
    e.hitFlash = 0.12;
    sim.tethers.push({ enemyId: e.id, x: e.x, z: e.z, ratio: Math.max(0, e.hp / e.maxHp) });

    if (!cfg.isBoss && d > 1.1) {
      const pull = Math.min(d - 1.0, 2.2 * dt);
      e.x += ((p.x - e.x) / d) * pull;
      e.z += ((p.z - e.z) / d) * pull;
    }

    if (e.hp <= 0) {
      const idx = sim.enemies.indexOf(e);
      if (idx >= 0) sim.enemies.splice(idx, 1);
      devourEnemy(sim, e);
    }
  }

  // Scavenger Drone
  if (st.droneLevel > 0) {
    const dr = sim.drone;
    dr.angle += dt * 1.8;
    let target = sim.enemies.find((e) => e.id === dr.targetId);
    if (!target) {
      let bestD = 14;
      for (const e of sim.enemies) {
        if (ENEMY_TYPES[e.kind].isBoss) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bestD) { bestD = d; target = e; }
      }
      dr.targetId = target ? target.id : null;
    }
    if (target) {
      const dx = target.x - dr.x;
      const dz = target.z - dr.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 1.2) {
        dr.x += (dx / d) * 8.0 * dt;
        dr.z += (dz / d) * 8.0 * dt;
      } else {
        target.hp -= (12 + st.droneLevel * 9) * st.droneMult * dt;
        target.hitFlash = 0.1;
        if (target.hp <= 0) {
          const idx = sim.enemies.indexOf(target);
          if (idx >= 0) sim.enemies.splice(idx, 1);
          const cfg = ENEMY_TYPES[target.kind];
          sim.save.meat += cfg.meat;
          sim.save.dna += cfg.dna;
          sim.events.onPopup?.(target.x, target.z, `🛸 +${cfg.meat}🥩`, '#ffffff');
          sim.respawnQueue.push({ zone: target.zone, timer: 5.5 });
          dr.targetId = null;
        }
      }
    } else {
      const tx = p.x + Math.cos(dr.angle) * 2.1;
      const tz = p.z + Math.sin(dr.angle) * 2.1;
      dr.x += (tx - dr.x) * Math.min(1, 5 * dt);
      dr.z += (tz - dr.z) * Math.min(1, 5 * dt);
    }
  }

  // Enemy AI
  for (const e of sim.enemies) {
    const cfg = ENEMY_TYPES[e.kind];
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.001;

    if (!cfg.hostile && dist < 6.5) {
      e.vx = -(dx / dist) * cfg.speed;
      e.vz = -(dz / dist) * cfg.speed;
      e.yaw = Math.atan2(e.vx, e.vz);
    } else if (cfg.hostile && dist < cfg.range + 2.5) {
      e.yaw = Math.atan2(dx, dz);
      if (dist > cfg.range * 0.65) {
        e.vx = (dx / dist) * cfg.speed * 0.7;
        e.vz = (dz / dist) * cfg.speed * 0.7;
      } else {
        e.vx = 0;
        e.vz = 0;
      }
      e.fireCd -= dt;
      if (e.fireCd <= 0 && dist <= cfg.range) {
        e.fireCd = cfg.fireRate;
        const speed = cfg.isBoss ? 12.0 : 9.5;
        if (cfg.isBoss) {
          for (const spread of (-0.24, 0, 0.24)) {
            const ang = Math.atan2(dx, dz) + spread;
            sim.projectiles.push({
              x: e.x, z: e.z,
              vx: Math.sin(ang) * speed,
              vz: Math.cos(ang) * speed,
              dmg: cfg.dmg, life: 2.3, isBoss: true
            });
          }
        } else {
          sim.projectiles.push({
            x: e.x, z: e.z,
            vx: (dx / dist) * speed,
            vz: (dz / dist) * speed,
            dmg: cfg.dmg, life: 1.8, isBoss: false
          });
        }
        sim.events.onEnemyShoot?.(cfg.isBoss);
      }
    } else {
      e.wanderTimer -= dt;
      if (e.wanderTimer <= 0) {
        e.wanderTimer = randRange(1.5, 3.5);
        e.wanderAngle = Math.random() * Math.PI * 2;
      }
      e.vx = Math.sin(e.wanderAngle) * cfg.speed * 0.45;
      e.vz = Math.cos(e.wanderAngle) * cfg.speed * 0.45;
      e.yaw = e.wanderAngle;
    }

    const rpos = resolveObstacles(sim.chapter, e.x + e.vx * dt, e.z + e.vz * dt, cfg.radius, 99);
    e.x = Math.max(e.zone.minX, Math.min(e.zone.maxX, rpos.x));
    e.z = Math.max(e.zone.minZ, Math.min(e.zone.maxZ, rpos.z));
  }

  // Projectiles
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const pr = sim.projectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    if (pr.life <= 0) {
      sim.projectiles.splice(i, 1);
      continue;
    }
    const d = Math.hypot(pr.x - p.x, pr.z - p.z);
    if (d < 0.75 * st.scale) {
      sim.projectiles.splice(i, 1);
      if (p.invuln <= 0) {
        const dmg = sim.activePowerups.shield > 0 ? pr.dmg * 0.25 : pr.dmg;
        p.hp -= dmg;
        sim.events.onPlayerHit?.(dmg);
        if (p.hp <= 0) {
          p.hp = st.maxHp;
          p.x = BIOPOD_POS.x;
          p.z = BIOPOD_POS.z + 2.5;
          p.cargoCount = 0;
          p.cargoMeat = 0;
          p.cargoDna = 0;
          sim.events.onRespawn?.();
        }
      }
    }
  }

  // Respawn queue
  for (let i = sim.respawnQueue.length - 1; i >= 0; i--) {
    sim.respawnQueue[i].timer -= dt;
    if (sim.respawnQueue[i].timer <= 0) {
      const item = sim.respawnQueue.splice(i, 1)[0];
      spawnEnemy(sim, item.zone);
    }
  }
}

export function getBossState(sim) {
  return sim.enemies.find((e) => ENEMY_TYPES[e.kind]?.isBoss) || null;
}

export function getCurrentSector(sim) {
  return getSectorAt(sim.chapter, sim.player.x);
}
