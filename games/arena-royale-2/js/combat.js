/* Arena Royale 2 — weapons, projectiles, explosions, pickups and match outcomes */

import * as THREE from 'three';
import { G, aliveBots } from './state.js';
import {
  MAP_HALF, WEAPONS, PICKUPS, LOOT_WEIGHTS, weaponStats, rand, rollWeapon, isLongRangeWeapon
} from './config.js';
import { spawnLoot, removeLoot, inStorm } from './world.js';
import { sfx, buzz } from './audio.js';
import {
  spawnParticle, poof, explosionRing, addShake,
  spawnDamageNumber, killFeed, damageDirection, flashHit, startConfetti, toast
} from './effects.js';
import { showEnd, updateStreakUI, updateRecordsUI } from './ui.js';
import { recordMatch, stats } from './store.js';
import { t } from './i18n.js';
import { emit } from './events.js';
import { createProp } from './models.js';

const UP_VEC = new THREE.Vector3(0, 0, 1);
const STREAK_KEYS = { 2: 'kill1', 3: 'kill2', 4: 'kill3', 5: 'kill4' };
const STREAK_ICONS = { 2: '⚡', 3: '🔥', 4: '☠️', 5: '👑' };

const GEO_SMALL = new THREE.SphereGeometry(0.13, 6, 5);
const GEO_STD = new THREE.SphereGeometry(0.2, 6, 5);
const GEO_BIG = new THREE.SphereGeometry(0.34, 8, 6);
for (const g of [GEO_SMALL, GEO_STD, GEO_BIG]) g.userData.shared = true;
const projMats = new Map();
function projMaterial(color) {
  let mat = projMats.get(color);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color });
    mat.userData.shared = true;
    projMats.set(color, mat);
  }
  return mat;
}

export function matchAccuracy() {
  return G.matchShots > 0 ? Math.round((G.matchHits / G.matchShots) * 100) : 0;
}

function entityDamageMul(entity, fromPlayer) {
  const w = WEAPONS[entity.weapon] || WEAPONS.fists;
  if (fromPlayer) {
    let mul = 1;
    if (G.legendT > 0) mul *= 3;
    if (G.player && G.player.damageT > 0) mul *= 1.35;
    return mul;
  }
  return entity.dmgMul || 1;
}

export function fireEntity(entity, dirX, dirZ, fromPlayer) {
  const w = WEAPONS[entity.weapon] || WEAPONS.fists;
  const st = weaponStats(w, entity.leg);
  if (fromPlayer) entity.reloadCd = w.reload;
  else entity.reloadCd = Math.max(entity.reloadCd || 0, Math.max(w.reload, 0.18) * (entity.react || 1));
  entity.recoilT = 0.09;
  const dmgMul = entityDamageMul(entity, fromPlayer);
  const weaponKey = entity.weapon;

  if (w.melee) {
    const base = Math.atan2(dirX, dirZ);
    const targets = fromPlayer ? G.bots : [G.player];
    let hitAny = false;
    for (const target of targets) {
      if (!target || !target.alive) continue;
      const dx = target.pos.x - entity.pos.x, dz = target.pos.z - entity.pos.z;
      if (Math.hypot(dx, dz) > w.range) continue;
      let ang = Math.atan2(dx, dz) - base;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) < 1.4) {
        damageEntity(target, rand(st.dmgMin, st.dmgMax) * dmgMul, fromPlayer, false, false, entity.pos,
          { weaponKey, longRange: false, headshot: false });
        hitAny = true;
      }
    }
    if (hitAny) { sfx(180, 0.12, 'square', 0.05); buzz(10); }
    return;
  }

  if (entity.ammo <= 0) {
    if (fromPlayer && Math.random() < 0.25) toast(t('noAmmo'), 700);
    sfx(120, 0.1, 'square', 0.04);
    return;
  }
  entity.ammo--;
  if (fromPlayer) {
    G.matchShots++;
    const p = G.player;
    if (p && p.weaponSlots && p.weaponSlots[p.activeSlot]) p.weaponSlots[p.activeSlot].ammo = entity.ammo;
  }

  const base = Math.atan2(dirX, dirZ);
  const color = w.explosive ? 0xffa050 : w.flame ? 0xff7a3a : w.color;
  const geo = w.explosive ? GEO_BIG : w.flame ? GEO_SMALL : GEO_STD;
  for (let i = 0; i < w.pellets; i++) {
    let ang = base;
    if (w.pellets > 1) ang += (i / (w.pellets - 1) - 0.5) * w.spread * 2;
    else ang += (Math.random() - 0.5) * w.spread * 2;
    const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    const mesh = new THREE.Mesh(geo, projMaterial(color));
    const p = {
      grp: mesh,
      pos: entity.pos.clone().addScaledVector(dir, 1.1),
      vel: dir.clone().multiplyScalar(w.projSpeed),
      dmg: rand(st.dmgMin, st.dmgMax) * dmgMul,
      fromPlayer, head: !!w.head, explosive: !!w.explosive, flame: !!w.flame,
      blastRadius: w.blastRadius || 3.6,
      pierce: w.pierce || 0, hitIds: [],
      burn: w.burn || 0, slow: w.slow || 0,
      weaponKey, longRange: !!w.longRange || isLongRangeWeapon(weaponKey),
      traveled: 0, range: w.range, owner: entity, stretch: !w.explosive && !w.flame
    };
    p.pos.y = w.head ? 1.32 : 0.9;
    mesh.position.copy(p.pos);
    G.scene.add(mesh);
    G.projectiles.push(p);
  }
  sfx(fromPlayer ? 620 : 340, 0.08, 'square', fromPlayer ? 0.03 : 0.02);
  if (w.explosive) sfx(90, 0.25, 'sawtooth', 0.06);
  const gx = entity.pos.x + Math.sin(base) * 1.2;
  const gz = entity.pos.z + Math.cos(base) * 1.2;
  spawnParticle(gx, 0.9, gz, 0, 0, 0, w.flame ? 0xff7a3a : 0xffe27a, 0.07, w.explosive ? 0.11 : 0.07, false);
  if (fromPlayer) {
    sfx(240, 0.05, 'square', 0.02);
    addShake(w.explosive ? 0.5 : 0.12);
  }
}

export function throwGrenade(entity, dirX, dirZ, fromPlayer) {
  if (G.phase !== 'playing') return;
  let grp = createProp('Prop_Grenade');
  if (grp) {
    grp.scale.multiplyScalar(0.9);
  } else {
    grp = new THREE.Mesh(GEO_SMALL, projMaterial(0x9bff6b));
  }
  const p = {
    grp,
    pos: new THREE.Vector3(entity.pos.x + dirX * 0.9, 1.1, entity.pos.z + dirZ * 0.9),
    vel: new THREE.Vector3(dirX * 12, 5.4, dirZ * 12),
    dmg: 55 * (entityDamageMul(entity, fromPlayer)),
    fromPlayer,
    grenade: true, fuse: 1.25, explosive: true, blastRadius: 3.8,
    pierce: 0, hitIds: [], traveled: 0, range: 999, owner: entity,
    weaponKey: 'grenade', longRange: false, burn: 0, slow: 0, stretch: false
  };
  grp.position.copy(p.pos);
  G.scene.add(grp);
  G.projectiles.push(p);
  sfx(260, 0.1, 'square', 0.04);
}

export function explode(x, z, dmg, fromPlayer, radius = 3.6, opts = {}) {
  const targetBots = fromPlayer || opts.hurtBots;
  const targetPlayer = !fromPlayer || opts.hurtPlayer;
  if (targetBots) {
    for (const bot of G.bots) {
      if (!bot.alive) continue;
      const d = Math.hypot(bot.pos.x - x, bot.pos.z - z);
      if (d < radius) {
        const f = d < 1.4 ? 1 : 1 - ((d - 1.4) / Math.max(0.1, radius - 1.4)) * 0.6;
        damageEntity(bot, dmg * f, true, false, false, { x, y: 0, z },
          { weaponKey: opts.weaponKey || 'explosion', longRange: false });
      }
    }
  }
  if (targetPlayer && G.player && G.player.alive) {
    const d = Math.hypot(G.player.pos.x - x, G.player.pos.z - z);
    if (d < radius) {
      const f = d < 1.4 ? 1 : 1 - ((d - 1.4) / Math.max(0.1, radius - 1.4)) * 0.6;
      damageEntity(G.player, dmg * f, false, false, false, { x, y: 0, z },
        { weaponKey: opts.weaponKey || 'explosion', longRange: false });
    }
  }
  for (const c of [...G.crates]) {
    if (Math.hypot(c.x - x, c.z - z) < radius * 0.75) {
      c.hp -= dmg;
      if (c.hp <= 0) breakCrate(c, fromPlayer);
    }
  }
  for (const b of [...G.barrels]) {
    if (b.exploded) continue;
    if (Math.hypot(b.x - x, b.z - z) < radius * 0.9) detonateBarrel(b, b.lastFromPlayer ?? fromPlayer);
  }
  explosionRing(x, z);
  poof(x, 0.6, z, 0xffa050, 12);
  addShake(fromPlayer ? 0.55 : 0.35);
  sfx(70, 0.5, 'sawtooth', 0.07);
  buzz(25);
}

export function detonateBarrel(barrel, fromPlayer = false) {
  if (!barrel || barrel.exploded) return;
  barrel.exploded = true;
  const idx = G.barrels.indexOf(barrel);
  if (idx >= 0) G.barrels.splice(idx, 1);
  if (barrel.grp && barrel.grp.parent) barrel.grp.parent.remove(barrel.grp);
  poof(barrel.x, 0.8, barrel.z, 0xff9a3a, 10);
  emit('barrelExplode', { x: barrel.x, z: barrel.z, isPlayer: !!fromPlayer });
  explode(barrel.x, barrel.z, 65, fromPlayer, 4.1, { hurtPlayer: true, weaponKey: 'barrel' });
}

export function breakCrate(crate, byPlayer = true) {
  if (!crate || crate.broken) return;
  crate.broken = true;
  const idx = G.crates.indexOf(crate);
  if (idx >= 0) G.crates.splice(idx, 1);
  poof(crate.x, 0.8, crate.z, 0xa8713a, 9);
  const r = Math.random();
  if (r < 0.35) spawnLoot('ammo', null, false, crate.x, crate.z, 0.35);
  else if (r < 0.6) spawnLoot('weapon', rollWeapon(LOOT_WEIGHTS), Math.random() < 0.25, crate.x, crate.z, 0.45);
  else if (r < 0.86) {
    const kind = ['medkit', 'shield', 'adrenaline', 'overclock', 'grenade'][Math.floor(Math.random() * 5)];
    spawnLoot(kind, null, false, crate.x, crate.z, 0.35);
  } else spawnLoot('ammo', null, false, crate.x + 0.8, crate.z, 0.35);
  if (crate.grp && crate.grp.parent) crate.grp.parent.remove(crate.grp);
  emit('crateBreak', { isPlayer: !!byPlayer });
}

export function damageEntity(entity, amount, fromPlayer, headshot, quiet, sourcePos, opts = {}) {
  if (!entity || !entity.alive) return;
  let remaining = amount;
  if (entity.shield > 0) {
    const absorbed = Math.min(entity.shield, remaining);
    entity.shield -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0 && !quiet && sourcePos) spawnDamageNumber(entity, Math.round(absorbed), entity === G.player, false);
    if (remaining <= 0.001) {
      entity.hitT = 0.08;
      if (entity === G.player) {
        flashHit();
        addShake(0.18);
        if (sourcePos) damageDirection(sourcePos, entity.pos);
      }
      return;
    }
  }
  entity.hp -= remaining;
  entity.hitT = 0.12;
  if (entity === G.player) {
    sfx(240, 0.1, 'sawtooth', 0.05);
    if (!quiet) {
      buzz(15);
      flashHit();
      addShake(0.35);
      if (sourcePos) damageDirection(sourcePos, entity.pos);
      G.streak = 0;
      updateStreakUI();
      spawnDamageNumber(entity, Math.round(remaining), true, false);
    }
  } else if (!quiet) {
    spawnDamageNumber(entity, Math.round(remaining), false, !!headshot);
  }
  if (entity.hp <= 0) {
    entity.alive = false;
    entity.hp = 0;
    if (entity === G.player) onPlayerDeath();
    else onBotDeath(entity, fromPlayer, sourcePos, { ...opts, headshot: !!headshot });
  }
}

export function onPlayerDeath() {
  if (G.phase !== 'playing') return;
  G.phase = 'over';
  const place = aliveBots() + 1;
  recordMatchResult({ won: false, place });
  showEnd({ won: false, place });
  emit('playerDeath', { place });
  sfx(140, 0.5, 'sawtooth', 0.06);
  buzz([60, 40, 80]);
}

const DROP_BY_ARCH = {
  runner: 'adrenaline', bruiser: 'medkit', sniper: 'ammo', bomber: 'grenade', warden: 'shield', captain: 'medkit'
};

export function onBotDeath(bot, fromPlayer, sourcePos, opts = {}) {
  if (bot.grp && bot.grp.parent) bot.grp.parent.remove(bot.grp);
  const color = (bot.arch && bot.arch.color) || 0xff6b5e;
  poof(bot.pos.x, 0.7, bot.pos.z, color, bot.boss ? 28 : 12);
  if (bot.barEl && bot.barEl.parentNode) bot.barEl.parentNode.removeChild(bot.barEl);
  bot.barEl = null;

  const dist = sourcePos && G.player ? Math.hypot(bot.pos.x - G.player.pos.x, bot.pos.z - G.player.pos.z) : 0;
  const longRange = opts.longRange || (opts.weaponKey && isLongRangeWeapon(opts.weaponKey)) || false;
  if (fromPlayer) {
    G.kills++;
    G.streak++;
    stats.maxStreak = Math.max(stats.maxStreak, G.streak);
    updateStreakUI();
    const icon = STREAK_ICONS[Math.min(G.streak, 5)] || '👑';
    if (G.streak >= 2) toast(`${icon} ${t(STREAK_KEYS[Math.min(G.streak, 5)] || 'kill4')} (${G.streak})`, 1200);
    killFeed(`🎯 ${t('eliminations')} +1${bot.boss ? ' · 👑 ' + t('enemyCaptain') : ''}`, 'player');
    sfx(300, 0.2, 'sawtooth', 0.06);
    buzz(30);
    emit('kill', {
      archetype: bot.archetype, boss: !!bot.boss, weaponKey: opts.weaponKey || G.player.weapon,
      longRange, headshot: !!opts.headshot, distance: dist, isPlayer: true
    });
    if (bot.boss) {
      emit('bossKill', { archetype: 'captain' });
      emit('secret', { id: 'captain' });
    }
  }
  // Loot drops.
  if (bot.gunWeapon && bot.gunWeapon !== 'fists') {
    spawnLoot('weapon', bot.gunWeapon, bot.leg, bot.pos.x, bot.pos.z, 1.2);
  }
  const extra = DROP_BY_ARCH[bot.archetype];
  if (extra === 'ammo') spawnLoot('ammo', null, false, bot.pos.x + 0.8, bot.pos.z + 0.4, 0.6);
  else if (extra) spawnLoot(extra, null, false, bot.pos.x + 0.8, bot.pos.z + 0.4, 0.6);
  if (bot.boss) {
    spawnLoot('weapon', 'plasma', true, bot.pos.x - 1.2, bot.pos.z, 1.8);
    spawnLoot('weapon', 'minigun', true, bot.pos.x + 1.2, bot.pos.z, 1.8);
    spawnLoot('shield', null, false, bot.pos.x, bot.pos.z + 1.2, 0.6);
  }

  if (G.phase !== 'playing') return;
  if (aliveBots() === 0) {
    G.phase = 'victory';
    emit('win', {
      difficulty: G.diffId, legendUsed: G.legendUsed, kills: G.kills,
      time: Math.round(G.matchTime), bossKilled: G.bots.some(b => b.boss && !b.alive)
    });
    recordMatchResult({ won: true, place: 1 });
    showEnd({ won: true, place: 1 });
    toast('victory', 2500);
    sfx(520, 0.4, 'square', 0.06);
    buzz([80, 60, 80, 60, 120]);
    G.timeScale = 0.35;
    setTimeout(() => { G.timeScale = 1; }, 1100);
    startConfetti();
  }
}

export function updateProjectiles(dt) {
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i];
    let dead = false;
    if (p.grenade) {
      p.fuse -= dt;
      p.vel.y -= 16 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y <= 0.35) {
        p.pos.y = 0.35;
        if (p.vel.y < 0) p.vel.y = 0;
        p.vel.x *= 0.55; p.vel.z *= 0.55;
      }
      p.grp.position.copy(p.pos);
      p.grp.rotation.x += dt * 8;
      p.grp.rotation.z += dt * 5;
      if (p.fuse <= 0) {
        if (p.grp.parent) p.grp.parent.remove(p.grp);
        explode(p.pos.x, p.pos.z, p.dmg, p.fromPlayer, p.blastRadius, { weaponKey: 'grenade' });
        G.projectiles.splice(i, 1);
        continue;
      }
    } else {
      const step = p.vel.clone().multiplyScalar(dt);
      p.pos.add(step);
      p.traveled += step.length();
      p.grp.position.copy(p.pos);
      if (p.stretch) {
        p.grp.quaternion.setFromUnitVectors(UP_VEC, p.vel.clone().normalize());
        p.grp.scale.set(0.55, 0.55, p.flame ? 1.6 : 2.4);
      }
      if (Math.abs(p.pos.x) > MAP_HALF || Math.abs(p.pos.z) > MAP_HALF) dead = true;
      if (p.traveled > p.range) dead = true;
    }

    if (!dead && !p.grenade) {
      for (const o of G.rocks) {
        const dx = Math.max(Math.abs(p.pos.x - o.x) - o.half, 0);
        const dz = Math.max(Math.abs(p.pos.z - o.z) - o.half, 0);
        if (dx * dx + dz * dz < 0.22) { dead = true; break; }
      }
    }
    if (!dead && !p.grenade) {
      for (const tr of G.trees) {
        if ((p.pos.x - tr.x) ** 2 + (p.pos.z - tr.z) ** 2 < (tr.r + 0.25) ** 2) { dead = true; break; }
      }
    }
    if (!dead && !p.grenade) {
      for (const c of [...G.crates]) {
        if (c.broken) continue;
        const dx = Math.max(Math.abs(p.pos.x - c.x) - c.half, 0);
        const dz = Math.max(Math.abs(p.pos.z - c.z) - c.half, 0);
        if (dx * dx + dz * dz < 0.25) {
          c.hp -= p.dmg;
          sfx(260, 0.08, 'triangle', 0.04);
          if (c.hp <= 0) breakCrate(c, p.fromPlayer);
          dead = true;
          break;
        }
      }
    }
    if (!dead && !p.grenade) {
      for (const b of [...G.barrels]) {
        if (b.exploded) continue;
        const dx = Math.max(Math.abs(p.pos.x - b.x) - b.half, 0);
        const dz = Math.max(Math.abs(p.pos.z - b.z) - b.half, 0);
        if (dx * dx + dz * dz < 0.25) {
          b.hp -= p.dmg;
          b.lastFromPlayer = p.fromPlayer;
          if (b.hp <= 0) detonateBarrel(b, p.fromPlayer);
          dead = true;
          break;
        }
      }
    }
    if (!dead && !p.grenade && p.fromPlayer) {
      for (const b of G.bots) {
        if (!b.alive || p.hitIds.includes(b)) continue;
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
        if (d < (p.head ? 0.6 : 0.82)) {
          G.matchHits++;
          damageEntity(b, p.head ? p.dmg * 2 : p.dmg, true, !!p.head, false, p.pos,
            { weaponKey: p.weaponKey, longRange: p.longRange });
          if (b.alive) {
            if (p.burn) { b.burnT = Math.max(b.burnT || 0, 2.4); b.burnDps = p.burn; b.burnFromPlayer = true; }
            if (p.slow) b.slowT = Math.max(b.slowT || 0, p.slow);
          }
          if (p.pierce > 0) { p.pierce--; p.hitIds.push(b); }
          else { dead = true; break; }
        }
      }
    }
    if (!dead && !p.grenade && !p.fromPlayer && G.player && G.player.alive) {
      const d = Math.hypot(G.player.pos.x - p.pos.x, G.player.pos.z - p.pos.z);
      if (d < (p.head ? 0.52 : 0.74)) {
        damageEntity(G.player, p.head ? p.dmg * 2 : p.dmg, false, !!p.head, false, p.pos,
          { weaponKey: p.weaponKey, longRange: p.longRange });
        if (G.player.alive) {
          if (p.burn) { G.player.burnT = Math.max(G.player.burnT || 0, 1.8); G.player.burnDps = p.burn; G.player.burnFromPlayer = false; }
          if (p.slow) G.player.slowT = Math.max(G.player.slowT || 0, p.slow * 0.7);
        }
        dead = true;
      }
    }
    if (dead) {
      if (p.grp.parent) p.grp.parent.remove(p.grp);
      if (p.explosive && !p.grenade) {
        explode(p.pos.x, p.pos.z, p.dmg, p.fromPlayer, p.blastRadius, {
          weaponKey: p.weaponKey,
          hurtPlayer: !p.fromPlayer
        });
      } else if (p.flame) {
        poof(p.pos.x, p.pos.y, p.pos.z, 0xff7a3a, 2);
      }
      G.projectiles.splice(i, 1);
    }
  }
}

export function recordMatchResult({ won, place, abandoned = false }) {
  if (G.recorded) return G.lastResult;
  const safePlace = Math.max(1, Math.round(Number(place) || 1));
  const diff = G.diff || { xpMul: 1 };
  const xp = Math.round(((won ? 140 : 30) + G.kills * 15 + (G.legendUsed ? 40 : 0)) * (diff.xpMul || 1));
  const result = recordMatch({ place: safePlace, kills: G.kills, won, difficulty: G.diffId, xp });
  G.recorded = true;
  G.lastResult = { xp, result, won, place: safePlace, abandoned };
  updateRecordsUI();
  emit('matchEnd', { won, place: safePlace, abandoned, xp, xpResult: result, difficulty: G.diffId, kills: G.kills });
  return G.lastResult;
}
