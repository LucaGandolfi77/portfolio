/* Arena Royale 2 — player, enemy AI archetypes, movement, pickups and animations */

import * as THREE from 'three';
import { G } from './state.js';
import {
  ARCHETYPES, WEAPONS, PICKUPS, PLAYER_SPEED, PLAYER_MAX_HP, PLAYER_MAX_SHIELD,
  PICKUP_NEED, PICKUP_DIST, AMMO_NEED, DASH_COOLDOWN, DASH_TIME,
  MAX_GRENADES, MAX_MEDKITS, clamp, rand, rollWeapon, weaponStats
} from './config.js';
import { sfx, buzz } from './audio.js';
import { resolveEntity, dropWeaponAt, removeLoot, inStorm, hasLineOfSight, spawnLoot } from './world.js';
import { createCharacter, attachWeapon, animateCharacter } from './models.js';
import { showToast } from './ui.js';
import { t } from './i18n.js';
import { getAimAssist, getSkin } from './store.js';
import { emit } from './events.js';
import { damageEntity, throwGrenade } from './combat.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

/* ------------------------------------------------------------------ player */

export function makePlayer() {
  const visual = createCharacter('hero', { isPlayer: true, skin: getSkin() });
  const player = {
    isPlayer: true,
    grp: visual.root,
    pivots: visual.pivots,
    baseScale: visual.baseScale,
    animT: 0,
    speed: PLAYER_SPEED,
    pos: new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6)),
    hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP,
    shield: 0, maxShield: PLAYER_MAX_SHIELD,
    weaponSlots: [null, null], activeSlot: 0,
    weapon: 'fists', gunWeapon: null, gunLeg: false, meleeMode: false, leg: false, ammo: Infinity,
    reloadCd: 0, recoilT: 0, alive: true, aimYaw: 0, hitT: 0,
    slowT: 0, burnT: 0, burnDps: 0, burnAcc: 0, burnFromPlayer: false,
    speedT: 0, damageT: 0,
    dashCd: 0, dashT: 0, dashDir: new THREE.Vector3(),
    grenades: 0, medkits: 0,
    movingNow: false, weaponMesh: null
  };
  player.grp.position.copy(player.pos);
  G.scene.add(player.grp);
  G.player = player;
  syncActiveWeapon(player);
  return player;
}

function saveActiveSlot(p) {
  const slot = p.weaponSlots && p.weaponSlots[p.activeSlot];
  if (slot && Number.isFinite(p.ammo)) slot.ammo = p.ammo;
}

export function syncActiveWeapon(p = G.player) {
  if (!p) return;
  const slot = p.weaponSlots[p.activeSlot];
  if (slot) {
    p.gunWeapon = slot.key;
    p.gunLeg = !!slot.leg;
    p.leg = p.gunLeg;
    p.ammo = slot.ammo;
  } else {
    p.gunWeapon = null;
    p.gunLeg = false;
    p.leg = false;
    p.ammo = Infinity;
  }
  p.weapon = (p.meleeMode || !slot) ? 'fists' : slot.key;
  attachWeapon(p, p.weapon);
}

export function cycleWeapon() {
  const p = G.player;
  if (!p || !p.alive) return;
  saveActiveSlot(p);
  const guns = p.weaponSlots.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
  if (!guns.length) {
    p.meleeMode = true;
    p.weapon = 'fists';
    attachWeapon(p, 'fists');
    sfx(300, 0.06, 'square', 0.04);
    return;
  }
  if (p.meleeMode) {
    p.meleeMode = false;
    if (!guns.includes(p.activeSlot)) p.activeSlot = guns[0];
  } else {
    const idx = guns.indexOf(p.activeSlot);
    if (idx < guns.length - 1) p.activeSlot = guns[idx + 1];
    else p.meleeMode = true;
  }
  syncActiveWeapon(p);
  sfx(360, 0.06, 'square', 0.04);
}
export const toggleMelee = cycleWeapon;

export function swapWeaponSlot() {
  const p = G.player;
  if (!p || !p.alive) return;
  const other = 1 - p.activeSlot;
  if (!p.weaponSlots[other]) return;
  saveActiveSlot(p);
  p.activeSlot = other;
  p.meleeMode = false;
  syncActiveWeapon(p);
  sfx(420, 0.06, 'square', 0.04);
}

export function selectSlot(index) {
  const p = G.player;
  if (!p || !p.alive) return;
  const slot = p.weaponSlots && p.weaponSlots[index];
  if (!slot) return;
  saveActiveSlot(p);
  p.activeSlot = index;
  p.meleeMode = false;
  syncActiveWeapon(p);
  sfx(420, 0.06, 'square', 0.04);
}

/* ------------------------------------------------------------------ bots */

export function makeBot(i, archetype = 'runner') {
  const arch = ARCHETYPES[archetype] || ARCHETYPES.runner;
  const diff = G.diff;
  const a = (i / Math.max(1, 18)) * Math.PI * 2 + rand(-0.4, 0.4);
  const r = rand(52, 108);
  const weapon = arch.weapons.includes('fists') && Math.random() < 0.35
    ? 'fists'
    : arch.weapons[Math.floor(Math.random() * arch.weapons.length)];
  const leg = Math.random() < 0.12;
  const visual = createCharacter(archetype, { isPlayer: false });
  const hp = Math.round(arch.hp * (diff.botHp || 1));
  const bot = {
    isPlayer: false,
    archetype,
    arch,
    nameKey: arch.key,
    icon: arch.icon,
    boss: !!arch.boss,
    grp: visual.root,
    pivots: visual.pivots,
    baseScale: visual.baseScale,
    animT: rand(0, 4),
    pos: new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r),
    hp, maxHp: hp,
    shield: arch.shield ? Math.round(arch.shield * (diff.botHp || 1)) : 0,
    maxShield: arch.shield ? Math.round(arch.shield * (diff.botHp || 1)) : 0,
    gunWeapon: weapon, weapon, gunLeg: leg, leg,
    ammo: weapon === 'fists' ? Infinity : WEAPONS[weapon].ammo,
    dmgMul: (arch.dmgMul || 1) * (diff.botDmg || 1),
    speed: arch.speed * (diff.botSpeed || 1),
    react: diff.react || 1,
    spreadMul: diff.spread || 1,
    reloadCd: rand(0.3, 1.2) * (diff.react || 1),
    recoilT: 0, pickupProg: 0, alive: true,
    aimYaw: rand(0, Math.PI * 2),
    hitT: 0, slowT: 0, burnT: 0, burnDps: 0, burnAcc: 0, burnFromPlayer: false,
    state: 'roam', stateT: 0, strafeT: rand(0.8, 2.4), strafe: Math.random() < 0.5 ? 1 : -1,
    wanderT: 0, wanderTarget: new THREE.Vector3(),
    lastSeen: new THREE.Vector3(),
    scanT: rand(0, 0.4), lootTarget: null,
    grenadeCd: rand(2.2, 4.2) * (diff.react || 1),
    enraged: false, movingNow: false, barEl: null, weaponMesh: null
  };
  bot.lastSeen.copy(bot.pos);
  bot.grp.position.copy(bot.pos);
  attachWeapon(bot, bot.weapon);
  G.scene.add(bot.grp);
  return bot;
}

/* ------------------------------------------------------------------ visuals & aim */

export function applyEntityVisual(e) {
  if (!e || !e.grp) return;
  e.grp.position.copy(e.pos);
  e.grp.rotation.y = e.aimYaw;
  if (e.recoilT > 0) {
    const k = (e.recoilT / 0.09) * 0.22;
    e.grp.position.x -= Math.sin(e.aimYaw) * k;
    e.grp.position.z -= Math.cos(e.aimYaw) * k;
  }
  const base = e.baseScale || _ONE;
  const pulse = e.hitT > 0 ? 1.1 : 1;
  e.grp.scale.set(base.x * pulse, base.y * pulse, base.z * pulse);
}
const _ONE = new THREE.Vector3(1, 1, 1);

export function updateAim() {
  const p = G.player;
  if (!p) return;
  const { joyAim, mouseX, mouseY, mouseUsed } = G.input;
  if (joyAim.active) {
    const d = Math.hypot(joyAim.dx, joyAim.dy);
    if (d > 0.12) {
      let ax = joyAim.dx, az = joyAim.dy;
      if (getAimAssist()) {
        // Soft touch aim assist: bend toward the closest visible enemy.
        let best = null, bestScore = Infinity;
        for (const bot of G.bots) {
          if (!bot.alive) continue;
          const dx = bot.pos.x - p.pos.x, dz = bot.pos.z - p.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1 || dist > 17) continue;
          const dot = (dx * ax + dz * az) / (dist * Math.hypot(ax, az) || 1);
          if (dot < 0.86) continue;
          const score = dist * (2 - dot);
          if (score < bestScore) { bestScore = score; best = { x: dx / dist, z: dz / dist }; }
        }
        if (best) {
          ax = ax * 0.72 + best.x * 0.28;
          az = az * 0.72 + best.z * 0.28;
        }
      }
      G.aimDir.set(ax, 0, az).normalize();
    }
  } else if (mouseUsed && G.camera) {
    const rect = G.renderer.domElement.getBoundingClientRect();
    const nx = ((mouseX - rect.left) / rect.width) * 2 - 1;
    const ny = -((mouseY - rect.top) / rect.height) * 2 + 1;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(nx, ny), G.camera);
    const hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) {
      const d = new THREE.Vector3(hit.x - p.pos.x, 0, hit.z - p.pos.z);
      if (d.lengthSq() > 0.01) G.aimDir.copy(d).normalize();
    }
  }
}

export function applyPickup(entity, item) {
  const p = entity;
  if (item.kind === 'ammo') {
    if (p.weaponSlots) {
      const slot = p.weaponSlots[p.activeSlot];
      if (!slot) { if (entity === G.player) showToast('needWeapon', 1000); return false; }
      const w = WEAPONS[slot.key];
      const gain = w.ammoPickup || 20;
      const before = slot.ammo;
      slot.ammo = Math.min(w.ammo, slot.ammo + gain);
      p.ammo = slot.ammo;
      if (entity === G.player) showToast('ammo +' + (slot.ammo - before), 900);
    } else if (p.gunWeapon) {
      const w = WEAPONS[p.gunWeapon];
      p.ammo = Math.min(w.ammo, p.ammo + (w.ammoPickup || 20));
    } else return false;
    sfx(500, 0.1, 'square', 0.05);
    return true;
  }
  if (item.kind === 'weapon') {
    if (!p.weaponSlots) {
      p.gunWeapon = item.weapon;
      p.weapon = item.weapon;
      p.gunLeg = !!item.leg;
      p.ammo = WEAPONS[item.weapon].ammo;
      attachWeapon(p, p.weapon);
      return true;
    }
    const key = item.weapon;
    const leg = !!item.leg;
    const w = WEAPONS[key];
    saveActiveSlot(p);
    const same = p.weaponSlots.findIndex(s => s && s.key === key && s.leg === leg);
    if (same >= 0) {
      p.weaponSlots[same].ammo = w.ammo;
      if (p.activeSlot === same) { p.ammo = w.ammo; }
    } else {
      let slotIdx = p.weaponSlots.findIndex(s => !s);
      if (slotIdx < 0) {
        slotIdx = p.activeSlot;
        const old = p.weaponSlots[slotIdx];
        if (old) spawnLoot('weapon', old.key, old.leg, p.pos.x + rand(-1.4, 1.4), p.pos.z + rand(-1.4, 1.4), 1.1);
        p.weaponSlots[slotIdx] = { key, leg, ammo: w.ammo };
      } else {
        p.weaponSlots[slotIdx] = { key, leg, ammo: w.ammo };
      }
      p.activeSlot = slotIdx;
      p.meleeMode = false;
    }
    syncActiveWeapon(p);
    if (entity === G.player) {
      showToast(t('newWeapon') + ' · ' + w.name + (leg ? ' ★' : ''), 1200);
      emit('pickupWeapon', { weapon: key, leg, isPlayer: true });
    }
    sfx(420, 0.12, 'square', 0.06);
    return true;
  }
  if (item.kind === 'medkit') {
    if (p.medkits != null) {
      if (p.medkits >= MAX_MEDKITS && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 40);
        if (entity === G.player) showToast('pickupMedkit', 900);
      } else {
        p.medkits = Math.min(MAX_MEDKITS, (p.medkits || 0) + 1);
        if (entity === G.player) showToast('pickupMedkit', 900);
      }
    } else {
      p.hp = Math.min(p.maxHp, p.hp + 40);
    }
    if (entity === G.player) { sfx(660, 0.12, 'sine', 0.05); emit('pickupItem', { kind: 'medkit' }); }
    return true;
  }
  if (item.kind === 'shield') {
    if (p.maxShield != null) p.shield = Math.min(p.maxShield, (p.shield || 0) + 40);
    if (entity === G.player) { showToast('pickupShield', 900); sfx(720, 0.14, 'sine', 0.05); emit('pickupItem', { kind: 'shield' }); }
    return true;
  }
  if (item.kind === 'adrenaline') {
    p.speedT = Math.max(p.speedT || 0, 8);
    if (entity === G.player) { showToast('pickupAdrenaline', 900); sfx(760, 0.12, 'square', 0.05); emit('pickupItem', { kind: 'adrenaline' }); }
    return true;
  }
  if (item.kind === 'overclock') {
    p.damageT = Math.max(p.damageT || 0, 10);
    if (entity === G.player) { showToast('pickupOverclock', 900); sfx(820, 0.14, 'sawtooth', 0.05); emit('pickupItem', { kind: 'overclock' }); }
    return true;
  }
  if (item.kind === 'grenade') {
    p.grenades = Math.min(MAX_GRENADES, (p.grenades || 0) + 1);
    if (entity === G.player) { showToast('pickupGrenade', 900); sfx(520, 0.1, 'square', 0.05); emit('pickupItem', { kind: 'grenade' }); }
    return true;
  }
  return false;
}

export function collectLoot(item) {
  const p = G.player;
  removeLoot(item);
  const supply = item.supply;
  const picked = applyPickup(p, item);
  if (picked && supply) {
    p.shield = Math.min(p.maxShield, p.shield + 25);
    p.medkits = Math.min(MAX_MEDKITS, p.medkits + 1);
    showToast('supplyCollected', 1400);
    emit('supplyCollected', { weapon: item.weapon || null });
  }
}

/* ------------------------------------------------------------------ status effects */

function tickStatus(entity, dt, isPlayer) {
  if (entity.hitT > 0) entity.hitT -= dt;
  if (entity.recoilT > 0) entity.recoilT -= dt;
  if (entity.reloadCd > 0) entity.reloadCd -= dt;
  if (entity.slowT > 0) entity.slowT = Math.max(0, entity.slowT - dt);
  if (entity.speedT > 0) entity.speedT = Math.max(0, entity.speedT - dt);
  if (entity.damageT > 0) entity.damageT = Math.max(0, entity.damageT - dt);
  if (entity.burnT > 0 && entity.alive) {
    entity.burnT -= dt;
    entity.burnAcc = (entity.burnAcc || 0) + dt;
    while (entity.burnAcc >= 0.5 && entity.burnT > -0.5) {
      entity.burnAcc -= 0.5;
      if (entity.alive) damageEntity(entity, (entity.burnDps || 2) * 0.5, !!entity.burnFromPlayer, false, true);
    }
  }
}

/* ------------------------------------------------------------------ secrets & pickups */

function checkSecrets(p) {
  for (const secret of G.secrets) {
    if (secret.found) continue;
    const d = Math.hypot(p.pos.x - secret.x, p.pos.z - secret.z);
    if (d > secret.r) continue;
    if (secret.id === 'duck') {
      secret.found = true;
      if (secret.grp && secret.grp.parent) secret.grp.parent.remove(secret.grp);
      showToast('secretDuck', 2200);
      sfx(880, 0.4, 'sine', 0.07);
      emit('secret', { id: 'duck' });
    } else if (secret.id === 'monolith' && d < 2.0) {
      secret.found = true;
      showToast('secretMonolith', 2400);
      spawnLoot('weapon', 'plasma', true, secret.x - 2.2, secret.z + 1.2, 0.9);
      spawnLoot('shield', null, false, secret.x + 2.2, secret.z + 1.2, 0.4);
      sfx(120, 0.7, 'sawtooth', 0.06);
      emit('secret', { id: 'monolith' });
    }
  }
}

function pickupLabel(item) {
  if (item.kind === 'ammo') return t('ammo');
  if (item.kind === 'weapon') return WEAPONS[item.weapon].name;
  const def = PICKUPS[item.kind];
  return def ? t(def.key) : item.kind;
}

export function updateLootPickup(dt, onCollect) {
  let best = null, bestD = PICKUP_DIST;
  for (const it of G.loot) {
    if (it.readyT > 0) { it.readyT = Math.max(0, it.readyT - dt); continue; }
    const d = Math.hypot(G.player.pos.x - it.pos.x, G.player.pos.z - it.pos.z);
    if (d < bestD) { bestD = d; best = it; }
    if (d < PICKUP_DIST) it.prog = Math.min(it.need, it.prog + dt);
    else if (it.prog > 0) it.prog = Math.max(0, it.prog - dt * 2);
  }
  onCollect(best, bestD);
  return best;
}

/* ------------------------------------------------------------------ player update */

export function updatePlayer(dt, fireFn) {
  const p = G.player;
  if (!p || !p.alive || G.phase !== 'playing') return;
  tickStatus(p, dt, true);

  p.dashCd = Math.max(0, p.dashCd - dt);
  p.dashT = Math.max(0, p.dashT - dt);

  const { joyMove, keys, actions } = G.input;
  let mx = joyMove.dx, mz = joyMove.dy;
  if (keys.up) mz = -1;
  if (keys.down) mz = 1;
  if (keys.left) mx = -1;
  if (keys.right) mx = 1;
  const ml = Math.hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }

  if (actions.dash && p.dashCd <= 0) {
    p.dashCd = DASH_COOLDOWN;
    p.dashT = DASH_TIME;
    if (ml > 0.15) p.dashDir.set(mx / Math.max(1, ml), 0, mz / Math.max(1, ml));
    else p.dashDir.copy(G.aimDir);
    sfx(300, 0.15, 'sawtooth', 0.05);
    emit('dash', { isPlayer: true });
  }
  if (actions.grenade) {
    if (p.grenades > 0) {
      p.grenades--;
      throwGrenade(p, G.aimDir.x, G.aimDir.z, true);
      sfx(220, 0.18, 'square', 0.05);
    } else showToast('noGrenades', 900);
  }
  if (actions.medkit) {
    if (p.medkits > 0 && p.hp < p.maxHp) {
      p.medkits--;
      p.hp = Math.min(p.maxHp, p.hp + 45);
      showToast('medkitUsed', 900);
      sfx(660, 0.2, 'sine', 0.05);
    } else if (p.hp >= p.maxHp) showToast('fullHp', 800);
    else showToast('noMedkits', 900);
  }
  if (actions.swap) swapWeaponSlot();
  for (const key of Object.keys(actions)) actions[key] = false;

  const slowMul = p.slowT > 0 ? 0.55 : 1;
  const buffMul = p.speedT > 0 ? 1.35 : 1;
  let moved = false;
  if (p.dashT > 0) {
    p.pos.addScaledVector(p.dashDir, PLAYER_SPEED * 2.8 * dt);
    resolveEntity(p, 0.5);
    moved = true;
  } else if (ml > 0.15) {
    p.pos.x += mx * PLAYER_SPEED * slowMul * buffMul * dt;
    p.pos.z += mz * PLAYER_SPEED * slowMul * buffMul * dt;
    resolveEntity(p, 0.5);
    moved = true;
  }

  updateAim();
  p.aimYaw = Math.atan2(G.aimDir.x, G.aimDir.z);
  if ((G.input.joyAim.active || G.input.mouseDown) && p.reloadCd <= 0) {
    fireFn(p, G.aimDir.x, G.aimDir.z, true);
  }

  updateLootPickup(dt, (best) => {
    const bar = document.getElementById('pickupBar');
    const fill = document.getElementById('pickupFill');
    const label = document.getElementById('pickupLabel');
    if (best && best.readyT <= 0) {
      bar?.classList.remove('hidden');
      const ratio = Math.min(1, best.prog / best.need);
      if (fill) fill.style.width = Math.round(ratio * 100) + '%';
      if (label) label.textContent = `${t('collecting')} ${pickupLabel(best)} ${Math.round(ratio * 100)}%`;
      if (best.prog >= best.need) {
        collectLoot(best);
        bar?.classList.add('hidden');
      }
    } else if (!best) bar?.classList.add('hidden');
  });

  checkSecrets(p);
  animateCharacter(p, dt, moved, p.dashT > 0 ? 2 : 1);
  applyEntityVisual(p);
}

/* ------------------------------------------------------------------ bot AI */

function nearestLoot(bot, kinds, maxDist = 32) {
  let best = null, bestD = maxDist;
  for (const it of G.loot) {
    if (it.supply && it.readyT > 0) continue;
    if (!kinds.includes(it.kind)) continue;
    if (it.kind === 'weapon' && bot.weapon !== 'fists') {
      // Only upgrade to a different or legendary gun.
      if (!it.leg && it.weapon === bot.weapon) continue;
    }
    const d = Math.hypot(it.pos.x - bot.pos.x, it.pos.z - bot.pos.z);
    if (d < bestD) { bestD = d; best = it; }
  }
  return best;
}

export function updateBot(bot, dt, fireFn) {
  if (!bot.alive || G.phase !== 'playing' || !G.player) return;
  tickStatus(bot, dt, false);
  if (!bot.alive) return;

  const diff = G.diff;
  const arch = bot.arch;
  if (bot.weapon === 'fists' && bot.gunWeapon && bot.gunWeapon !== 'fists' && (bot.ammo || 0) > 0) {
    bot.weapon = bot.gunWeapon;
    attachWeapon(bot, bot.weapon);
  }
  const w = WEAPONS[bot.weapon] || WEAPONS.fists;
  const p = G.player;
  const toPlayer = _v1.subVectors(p.pos, bot.pos);
  const dist = Math.hypot(toPlayer.x, toPlayer.z) || 1;
  const nx = toPlayer.x / dist, nz = toPlayer.z / dist;
  // Line of sight is throttled: it is the heaviest AI query and stale by <0.15s is fine.
  bot.losT = (bot.losT ?? 0) - dt;
  if (bot.losT <= 0) {
    bot.losT = 0.14 * (G.diff ? G.diff.react || 1 : 1);
    bot.los = !!(p.alive && hasLineOfSight(bot.pos.x, bot.pos.z, p.pos.x, p.pos.z));
  }
  const los = !!bot.los;
  if (los) bot.lastSeen.copy(p.pos);

  const lowAmmo = bot.ammo <= 0 && !w.melee;
  const lowHp = bot.hp < bot.maxHp * 0.35;
  const lowShield = bot.maxShield > 0 && bot.shield <= 0 && bot.hp < bot.maxHp * 0.8;
  const bossEnraged = bot.boss && bot.hp < bot.maxHp * 0.5;
  if (bossEnraged && !bot.enraged) {
    bot.enraged = true;
    bot.speed *= 1.2;
    showToast('bossEnraged', 1400);
  }
  if (bot.stateT > 0) bot.stateT -= dt;
  bot.strafeT -= dt;
  if (bot.strafeT <= 0) { bot.strafe *= -1; bot.strafeT = rand(0.9, 2.4); }
  bot.grenadeCd -= dt;
  bot.scanT -= dt;

  // Decide loot needs (throttled scan).
  if (bot.scanT <= 0) {
    bot.scanT = 0.35;
    const kinds = [];
    if (lowAmmo) kinds.push('ammo', 'weapon');
    if (bot.weapon === 'fists' && !lowAmmo) kinds.push('weapon');
    if (lowHp) kinds.push('medkit');
    if (lowShield) kinds.push('shield');
    bot.lootTarget = kinds.length ? nearestLoot(bot, kinds, bot.boss ? 18 : 28) : null;
  }
  if (bot.lootTarget && !G.loot.includes(bot.lootTarget)) bot.lootTarget = null;

  let mx = 0, mz = 0;
  let aimX = nx, aimZ = nz;
  let moving = false;

  // 1. Storm avoidance always wins.
  const outside = inStorm(bot.pos);
  const stormRadius = Math.hypot(bot.pos.x - G.storm.cx, bot.pos.z - G.storm.cz);
  const stormEdge = G.storm.state === 'shrink' ? G.storm.targetR * 0.9 : G.storm.r * 0.92;
  if (outside || (stormRadius > stormEdge && G.storm.state === 'shrink')) {
    const dx = G.storm.cx - bot.pos.x, dz = G.storm.cz - bot.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    mx = dx / d; mz = dz / d;
    aimX = mx; aimZ = mz;
    moving = true;
  } else if (bot.lootTarget) {
    // 2. Go grab needed loot.
    const lt = bot.lootTarget;
    const dx = lt.pos.x - bot.pos.x, dz = lt.pos.z - bot.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < PICKUP_DIST * 0.85) {
      const picked = applyPickup(bot, lt);
      removeLoot(lt);
      bot.lootTarget = null;
      if (picked) sfx(420, 0.06, 'square', 0.02);
    } else {
      mx = dx / d; mz = dz / d;
      aimX = mx; aimZ = mz;
      moving = true;
      if (los && dist < w.range && bot.reloadCd <= 0 && !lowAmmo) {
        // still shoot while moving
      }
    }
  } else if (lowHp && !bot.boss && los && dist < 7 && !lowAmmo) {
    // 3. Retreat when hurt.
    mx = -nx + (-nz) * bot.strafe * 0.5;
    mz = -nz + (nx) * bot.strafe * 0.5;
    moving = true;
    aimX = nx; aimZ = nz;
  } else {
    // 4. Archetype behavior.
    let desired = arch.preferred || 8;
    if (bot.boss) desired = 8;
    const behavior = arch.behavior;
    const hasLos = los;
    if (behavior === 'sniper') {
      if (!hasLos) {
        const lx = bot.lastSeen.x - bot.pos.x, lz = bot.lastSeen.z - bot.pos.z;
        const ld = Math.hypot(lx, lz) || 1;
        mx = lx / ld; mz = lz / ld; moving = true;
      } else if (dist < desired - 3) {
        mx = -nx; mz = -nz; moving = true;
      } else {
        // strafe in place at range
        mx = -nz * bot.strafe * 0.85; mz = nx * bot.strafe * 0.85; moving = true;
      }
      if (dist > desired + 6 && hasLos) { mx += nx * 0.4; mz += nz * 0.4; moving = true; }
    } else if (behavior === 'rush') {
      mx = nx; mz = nz;
      if (dist < desired) { mx = -nz * bot.strafe + nx * 0.3; mz = nx * bot.strafe + nz * 0.3; }
      moving = true;
    } else if (behavior === 'tank') {
      mx = nx; mz = nz;
      if (dist < desired - 1) { mx = -nz * bot.strafe * 0.4; mz = nx * bot.strafe * 0.4; }
      moving = true;
    } else if (behavior === 'bomber') {
      if (!hasLos) { mx = nx; mz = nz; moving = true; }
      else if (dist < desired - 2) { mx = -nx - nz * bot.strafe * 0.5; mz = -nz + nx * bot.strafe * 0.5; moving = true; }
      else if (dist > desired + 3) { mx = nx; mz = nz; moving = true; }
      else { mx = -nz * bot.strafe * 0.8; mz = nx * bot.strafe * 0.8; moving = true; }
      if (hasLos && dist > 4 && dist < 15 && bot.grenadeCd <= 0) {
        throwGrenade(bot, nx, nz, false);
        bot.grenadeCd = rand(3.2, 5.2) * bot.react;
      }
    } else if (behavior === 'boss') {
      mx = nx; mz = nz;
      if (dist < desired) { mx = -nz * bot.strafe + nx * 0.2; mz = nx * bot.strafe + nz * 0.2; }
      if (hasLos && dist > 4 && dist < 15 && bot.grenadeCd <= 0) {
        throwGrenade(bot, nx, nz, false);
        bot.grenadeCd = rand(3.2, 4.6) * bot.react;
      }
      moving = true;
    } else if (behavior === 'warden') {
      if (!hasLos) { mx = nx; mz = nz; moving = true; }
      else if (dist < desired - 3) { mx = -nx; mz = -nz; moving = true; }
      else { mx = -nz * bot.strafe * 0.7 + nx * (dist > desired + 3 ? 0.6 : 0); mz = nx * bot.strafe * 0.7 + nz * (dist > desired + 3 ? 0.6 : 0); moving = true; }
    }
    // Avoidance from nearby bots.
    for (const other of G.bots) {
      if (other === bot || !other.alive) continue;
      const dx = bot.pos.x - other.pos.x, dz = bot.pos.z - other.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.01 && d2 < 6.25) {
        const d = Math.sqrt(d2);
        mx += (dx / d) * 0.8; mz += (dz / d) * 0.8;
      }
    }
    if (!moving && arch.behavior === 'sniper' && !hasLos) {
      bot.wanderT -= dt;
      if (bot.wanderT <= 0) {
        bot.wanderT = rand(2, 4);
        const a = rand(0, Math.PI * 2);
        bot.wanderTarget.set(bot.pos.x + Math.cos(a) * 8, 0, bot.pos.z + Math.sin(a) * 8);
      }
      const wx = bot.wanderTarget.x - bot.pos.x, wz = bot.wanderTarget.z - bot.pos.z;
      const wd = Math.hypot(wx, wz) || 1;
      mx = wx / wd; mz = wz / wd; moving = true;
    }
    if (!moving && bot.arch.behavior === 'roam') {
      mx = nx; mz = nz; moving = true;
    }
    if (los) { aimX = nx; aimZ = nz; }
  }

  // Normalize movement vector and step.
  const mlen = Math.hypot(mx, mz);
  if (mlen > 0.01 && moving) {
    mx /= mlen; mz /= mlen;
    const speed = bot.speed * (bot.slowT > 0 ? 0.55 : 1) * (bot.enraged ? 1.15 : 1);
    bot.pos.x += mx * speed * dt;
    bot.pos.z += mz * speed * dt;
    resolveEntity(bot, 0.55);
  }

  // Aim and shoot.
  if (los) { aimX = nx; aimZ = nz; }
  const aimAngle = Math.atan2(aimX, aimZ);
  bot.aimYaw = aimAngle;

  if (lowAmmo) {
    if (dist < 4.6 && bot.reloadCd <= 0) {
      if (bot.weapon !== 'fists') { bot.weapon = 'fists'; attachWeapon(bot, 'fists'); }
      bot.reloadCd = WEAPONS.fists.reload * Math.max(0.5, bot.react);
      fireFn(bot, nx, nz, false);
    }
  } else if (los && dist < w.range && bot.reloadCd <= 0 && !outside) {
    const reaction = Math.max(0.18, Math.max(w.reload, 0.2) * bot.react);
    bot.reloadCd = reaction;
    const maxSpread = (w.spread || 0.02) * bot.spreadMul * (1 + (dist < 5 ? 0.15 : 0));
    const ang = Math.atan2(nx, nz) + rand(-maxSpread, maxSpread);
    fireFn(bot, Math.sin(ang), Math.cos(ang), false);
  }

  // Warden shield regen slowly while alive and not taking damage recently.
  if (bot.maxShield > 0 && bot.shield < bot.maxShield && bot.hitT <= 0) {
    bot.shield = Math.min(bot.maxShield, bot.shield + 2.5 * dt);
  }

  animateCharacter(bot, dt, moving && mlen > 0.01, bot.enraged ? 1.3 : 1);
  applyEntityVisual(bot);
}
