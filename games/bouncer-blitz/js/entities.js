// Player (melee + gun arsenal with found ammo), Lucone crews with distinct behaviours, and Pickups.
import { PLAYER_CFG, WEAPONS, WEAPON_ORDER, ENEMY_TYPES, PICKUP_TYPES, WORLD } from './config.js';
import {
  emptyMods, isGun, magSizeFor, maxReserveFor, reloadFromReserve, addAmmo as addAmmoRule,
  bestMelee, damageTaken, enemyStats,
} from './balance.js';

let nextEnemyId = 1;

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * Math.min(1, t);
}

function angleDiff(a, b) {
  return Math.abs(((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
}

export class Player {
  constructor() {
    this.mods = emptyMods();
    this.difficultyId = 'normal';
    this.reset();
  }

  reset(mods = null) {
    this.mods = mods || emptyMods();
    this.x = WORLD.WIDTH * 0.5;
    this.y = WORLD.HEIGHT * 0.5;
    this.vx = 0;
    this.vy = 0;
    this.radius = PLAYER_CFG.RADIUS;
    this.maxHp = PLAYER_CFG.MAX_HP + this.mods.maxHpBonus;
    this.hp = this.maxHp;
    this.aimAngle = 0;
    this.targetAimAngle = 0;
    this.moveSpeed = 0;
    this.runPhase = 0;

    // Arsenal: melee weapons are infinite; guns keep a magazine plus a reserve found in the level.
    this.owned = ['bat'];
    this.mags = {};
    this.reserves = {};
    this.weaponId = 'bat';
    this.autoSwitchedFrom = null;
    this.events = [];

    this.swingTimer = 0;
    this.swingDuration = 0.22;
    this.swingSide = 1; // Alternates +1 / -1 for dynamic left-right combos!
    this.slashEffect = null; // { angle, range, arc, side, life, maxLife, color, edge, weaponId, style }

    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = 1.2;
    this.fireTimer = 0;
    this.spread = 0.045;
    this.recoilTimer = 0;
    this.muzzleTimer = 0;
    this.muzzleAngle = 0;

    // Dash / dodge roll
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.ghosts = [];
    this.ghostSpawnTimer = 0;
    this.shieldHp = 0;

    // Temporary pickup buffs (seconds left)
    this.buffs = {
      overdrive: 0,
      piercing: 0,
      speed: 0,
      shield: 0,
      magnet: 0,
      double: 0,
      slowmo: 0,
    };
  }

  get weapon() {
    return WEAPONS[this.weaponId];
  }

  /** Rounds in the current gun's magazine (0 for melee). */
  get ammo() {
    return this.mags[this.weaponId] || 0;
  }

  set ammo(v) {
    if (isGun(this.weaponId)) this.mags[this.weaponId] = Math.max(0, v);
  }

  get reserve() {
    return this.reserves[this.weaponId] || 0;
  }

  get magSize() {
    return magSizeFor(this.weaponId, this.mods);
  }

  get dashCooldownMax() {
    return PLAYER_CFG.DASH_COOLDOWN * (1 - this.mods.dashCut);
  }

  totalAmmo(id) {
    if (!isGun(id)) return Infinity;
    return (this.mags[id] || 0) + (this.reserves[id] || 0);
  }

  hasWeapon(id) {
    return this.owned.includes(id);
  }

  ownedGuns() {
    return this.owned.filter((id) => isGun(id));
  }

  /** Add a weapon to the arsenal. Guns arrive with one magazine and a small starting reserve. */
  giveWeapon(id, equip = true) {
    const w = WEAPONS[id];
    if (!w) return false;
    const isNew = !this.owned.includes(id);
    if (isNew) {
      this.owned.push(id);
      this.owned.sort((a, b) => WEAPON_ORDER.indexOf(a) - WEAPON_ORDER.indexOf(b));
      if (w.kind === 'gun') {
        this.mags[id] = magSizeFor(id, this.mods);
        this.reserves[id] = Math.min(maxReserveFor(id, this.mods), (this.reserves[id] || 0) + w.startReserve);
      }
    } else if (w.kind === 'gun') {
      // Already owned: a weapon crate counts as a fat ammo box.
      this.addAmmo(id, w.ammoPerPickup * 2);
    }
    if (equip) this.setWeapon(id);
    return isNew;
  }

  /** Ammo found in the level goes to the reserve. Returns rounds actually added. */
  addAmmo(id, amount) {
    if (!isGun(id)) return 0;
    const res = addAmmoRule(this.reserves[id] || 0, amount, maxReserveFor(id, this.mods));
    this.reserves[id] = res.reserve;
    if (res.added > 0 && this.hasWeapon(id)) {
      if (this.autoSwitchedFrom === id && this.weapon.kind === 'melee') {
        this.autoSwitchedFrom = null;
        this.setWeapon(id);
      }
      if (this.weaponId === id && this.ammo <= 0 && !this.reloading) {
        this.reloading = true;
        this.reloadDuration = this.weapon.reloadTime * (1 - this.mods.reloadCut);
        this.reloadTimer = this.reloadDuration;
      }
    }
    return res.added;
  }

  setWeapon(id) {
    if (!WEAPONS[id] || !this.owned.includes(id) || this.weaponId === id) return false;
    this.weaponId = id;
    this.reloading = false;
    this.fireTimer = 0.08;
    this.swingTimer = 0;
    if (isGun(id)) this.spread = WEAPONS[id].baseSpread;
    return true;
  }

  /** Pick a weapon by slot/id if it is usable (melee always, guns only with ammo left). */
  selectWeapon(id) {
    if (!this.owned.includes(id)) return false;
    if (isGun(id) && this.totalAmmo(id) <= 0) {
      this.events.push({ type: 'noammo', weaponId: id });
      return false;
    }
    if (this.setWeapon(id)) {
      this.autoSwitchedFrom = null;
      return true;
    }
    return false;
  }

  cycleWeapon(dir = 1) {
    const usable = this.owned.filter((id) => !isGun(id) || this.totalAmmo(id) > 0);
    if (usable.length < 2) return false;
    let idx = usable.indexOf(this.weaponId);
    if (idx < 0) idx = 0;
    const next = usable[(idx + (dir >= 0 ? 1 : -1) + usable.length) % usable.length];
    return this.selectWeapon(next);
  }

  /** Current gun is completely dry: switch to another loaded gun, else the best melee weapon. */
  _handleEmpty() {
    const dry = this.weaponId;
    const other = this.owned.filter((id) => id !== dry && isGun(id) && this.totalAmmo(id) > 0);
    const fallback = other.length ? other[other.length - 1] : bestMelee(this.owned);
    this.setWeapon(fallback);
    this.autoSwitchedFrom = dry;
    this.events.push({ type: 'empty', weaponId: dry, fallback });
  }

  startReload(audio) {
    if (this.weapon.kind !== 'gun') return false;
    if (this.reloading || this.ammo >= this.magSize) return false;
    if (this.reserve <= 0) {
      if (this.ammo <= 0) this._handleEmpty();
      return false;
    }
    this.reloading = true;
    this.reloadDuration = this.weapon.reloadTime * (1 - this.mods.reloadCut);
    this.reloadTimer = this.reloadDuration;
    if (audio) audio.playReloadStart();
    return true;
  }

  /** Overdrive pickup: instant reload from the reserve (it no longer creates free ammo). */
  instantReload() {
    if (!isGun(this.weaponId)) return;
    const r = reloadFromReserve(this.ammo, this.reserve, this.magSize);
    this.mags[this.weaponId] = r.mag;
    this.reserves[this.weaponId] = r.reserve;
    this.reloading = false;
  }

  tryDash(moveX, moveY, audio, particles) {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    const mag = Math.hypot(moveX, moveY);
    if (mag > 0.15) {
      this.dashDirX = moveX / mag;
      this.dashDirY = moveY / mag;
    } else {
      this.dashDirX = Math.cos(this.aimAngle);
      this.dashDirY = Math.sin(this.aimAngle);
    }
    this.dashTimer = PLAYER_CFG.DASH_DURATION;
    this.dashCooldown = this.dashCooldownMax;
    this.invulnTimer = Math.max(this.invulnTimer, PLAYER_CFG.DASH_IFRAMES);
    this.ghostSpawnTimer = 0;
    audio.playDash();
    particles.burst(this.x, this.y + 8, 10, '#38bdf8', 70, 190, 3, 6, 0.25);
    return true;
  }

  takeDamage(amount, kbX, kbY, audio, particles, addShake) {
    if (this.invulnTimer > 0 || this.hp <= 0) return false;
    let dmg = damageTaken(amount, this.mods);
    if (this.buffs.shield > 0 && this.shieldHp > 0) {
      const absorbed = Math.min(this.shieldHp, dmg);
      this.shieldHp -= absorbed;
      dmg -= absorbed;
      if (this.shieldHp <= 0) this.buffs.shield = 0;
      particles.spawnRing(this.x, this.y, 70, '#60a5fa', 0.25);
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = PLAYER_CFG.HIT_IFRAMES;
    this.hitFlashTimer = dmg > 0 ? 0.22 : 0.08;
    this.vx += kbX;
    this.vy += kbY;
    if (dmg > 0) {
      audio.playPlayerDamage();
      addShake(11);
      particles.burst(this.x, this.y, 12, '#ff4d6d', 110, 260, 3, 6, 0.30);
    } else {
      audio.playHit(false);
      addShake(4);
    }
    return true;
  }

  damageMult(kind) {
    const base = kind === 'melee' ? 1 + this.mods.meleeDmg : 1 + this.mods.gunDmg;
    return base * (this.buffs.double > 0 ? 2 : 1);
  }

  rollCrit() {
    return Math.random() < this.mods.crit;
  }

  update(dt, input, world, bullets, shells, particles, audio, addShake, enemies, onEnemyKO, onObstacleHit) {
    if (this.fireTimer > 0) this.fireTimer -= dt;
    if (this.recoilTimer > 0) this.recoilTimer -= dt;
    if (this.muzzleTimer > 0) this.muzzleTimer -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;

    if (this.slashEffect) {
      this.slashEffect.life -= dt;
      if (this.slashEffect.life <= 0) this.slashEffect = null;
    }

    for (const k of Object.keys(this.buffs)) {
      if (this.buffs[k] > 0) this.buffs[k] = Math.max(0, this.buffs[k] - dt);
    }
    if (this.buffs.shield <= 0) this.shieldHp = 0;

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const r = reloadFromReserve(this.ammo, this.reserve, this.magSize);
        this.mags[this.weaponId] = r.mag;
        this.reserves[this.weaponId] = r.reserve;
        audio.playReloadFinish();
      }
    }

    if (isGun(this.weaponId)) {
      this.spread = Math.max(this.weapon.baseSpread, this.spread - PLAYER_CFG.SPREAD_RECOVERY * dt);
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }

    const sel = input.consumeWeaponSelect ? input.consumeWeaponSelect() : null;
    if (sel) {
      if (sel.cycle) this.cycleWeapon(sel.cycle);
      else if (sel.slot) {
        const id = this.owned.find((wid) => WEAPONS[wid].slot === sel.slot);
        if (id) this.selectWeapon(id);
      }
    }
    if (input.consumeReload()) {
      this.startReload(audio);
    }
    if (input.consumeDash()) {
      this.tryDash(input.moveX, input.moveY, audio, particles);
    }

    const speedMult = (this.buffs.speed > 0 ? PLAYER_CFG.SPEED_BUFF_MULT : 1.0) * (1 + this.mods.speedBonus);
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * PLAYER_CFG.DASH_SPEED;
      this.vy = this.dashDirY * PLAYER_CFG.DASH_SPEED;
      this.ghostSpawnTimer -= dt;
      if (this.ghostSpawnTimer <= 0) {
        this.ghostSpawnTimer = 0.036;
        this.ghosts.push({ x: this.x, y: this.y, angle: this.aimAngle, life: 0.22, maxLife: 0.22 });
      }
    } else {
      const targetVx = input.moveX * PLAYER_CFG.BASE_SPEED * speedMult;
      const targetVy = input.moveY * PLAYER_CFG.BASE_SPEED * speedMult;
      const accel = Math.min(1, dt * 16);
      this.vx += (targetVx - this.vx) * accel;
      this.vy += (targetVy - this.vy) * accel;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    world.resolveCircle(this, this.radius);

    this.moveSpeed = Math.hypot(this.vx, this.vy);
    if (this.moveSpeed > 25) {
      this.runPhase += dt * (this.moveSpeed / 46);
    }

    // Aiming (Manual OR smart Auto-Aim for both melee and guns)
    let wantsAttack = input.firing;
    const isMelee = this.weapon.kind === 'melee';
    if (input.aimActive) {
      this.targetAimAngle = input.aimAngle;
    } else if (input.autoAim) {
      const gunRange = isMelee ? 0 : this.weapon.speed * this.weapon.life * 0.85;
      const maxRange = isMelee ? this.weapon.range + 42 : Math.min(560, gunRange);
      const target = this._findAutoAimTarget(enemies, maxRange);
      if (target) {
        this.targetAimAngle = Math.atan2(target.y - this.y, target.x - this.x);
        wantsAttack = true;
      } else {
        const lookTarget = this._findAutoAimTarget(enemies, 480);
        if (lookTarget) {
          this.targetAimAngle = Math.atan2(lookTarget.y - this.y, lookTarget.x - this.x);
        } else if (Math.hypot(input.moveX, input.moveY) > 0.2) {
          this.targetAimAngle = Math.atan2(input.moveY, input.moveX);
        }
      }
    } else if (Math.hypot(input.moveX, input.moveY) > 0.25) {
      this.targetAimAngle = Math.atan2(input.moveY, input.moveX);
    }

    this.aimAngle = lerpAngle(this.aimAngle, this.targetAimAngle, dt * 22);

    if (wantsAttack && this.dashTimer <= 0) {
      if (isMelee) {
        if (this.fireTimer <= 0) {
          this._performMeleeSwing(enemies, world, particles, audio, addShake, onEnemyKO, onObstacleHit);
        }
      } else if (!this.reloading) {
        if (this.ammo <= 0) {
          this.startReload(audio);
        } else if (this.fireTimer <= 0) {
          this._fireGun(bullets, shells, particles, audio, addShake);
        }
      }
    }
  }

  _findAutoAimTarget(enemies, maxRange) {
    let best = null;
    let bestDistSq = maxRange * maxRange;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const dx = e.x - this.x;
      const dy = e.y - this.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }
    return best;
  }

  _performMeleeSwing(enemies, world, particles, audio, addShake, onEnemyKO, onObstacleHit) {
    const w = this.weapon;
    const overdrive = this.buffs.overdrive > 0;
    const powerBuff = this.buffs.piercing > 0;
    const dmgMult = (overdrive ? 1.25 : 1.0) * (powerBuff ? 1.45 : 1.0) * this.damageMult('melee');
    const range = w.range * (powerBuff ? 1.18 : 1.0);

    this.swingSide = -this.swingSide;
    this.swingDuration = w.swingDuration;
    this.swingTimer = w.swingDuration;
    this.fireTimer = w.interval * (overdrive ? 0.65 : 1.0);

    this.vx += Math.cos(this.aimAngle) * w.lungeBoost;
    this.vy += Math.sin(this.aimAngle) * w.lungeBoost;

    this.slashEffect = {
      angle: this.aimAngle,
      range,
      arc: w.arc,
      side: this.swingSide,
      life: w.swingDuration,
      maxLife: w.swingDuration,
      color: powerBuff ? '#22d3ee' : w.slashColor,
      edge: powerBuff ? '#38bdf8' : w.slashEdge,
      weaponId: w.id,
      style: w.slashStyle,
    };

    let hitCount = 0;
    const halfArc = w.arc * 0.5;
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - this.x;
      const dy = e.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;

      const angToE = Math.atan2(dy, dx);
      if (dist > e.radius + 14 && angleDiff(this.aimAngle, angToE) > halfArc) continue;

      hitCount++;
      const dirX = dist > 0.01 ? dx / dist : Math.cos(this.aimAngle);
      const dirY = dist > 0.01 ? dy / dist : Math.sin(this.aimAngle);
      const crit = this.rollCrit();
      const killed = e.takeDamage(w.damage * dmgMult * (crit ? 2 : 1), dirX, dirY, w.knockback);

      particles.burst(
        e.x - dirX * e.radius * 0.4,
        e.y - dirY * e.radius * 0.4,
        w.slashStyle === 'blade' ? 9 : 7,
        crit ? '#f472b6' : (w.slashStyle === 'blade' ? '#38bdf8' : '#fde047'),
        110, 290, 3, 6, 0.26
      );

      if (killed && onEnemyKO) {
        onEnemyKO(e, j, dirX, dirY, addShake);
      }
    }

    // Also smash breakable environment objects (crates, barrels, cocktail tables, planters) in melee arc!
    if (onObstacleHit && world && world.obstacles) {
      const obsSnapshot = world.obstacles.slice();
      for (let i = 0; i < obsSnapshot.length; i++) {
        const ob = obsSnapshot[i];
        if (!ob.destructible) continue;
        const obR = ob.shape === 'circle' ? ob.r : Math.max(ob.hw, ob.hh);
        const dx = ob.x - this.x;
        const dy = ob.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > range + obR + 10) continue;
        const angToOb = Math.atan2(dy, dx);
        if (dist > obR + 18 && angleDiff(this.aimAngle, angToOb) > halfArc + 0.15) continue;
        hitCount++;
        onObstacleHit(ob, w.damage * dmgMult, addShake);
      }
    }

    if (w.slashStyle === 'blade') {
      audio.playKatanaSlash(hitCount > 0);
    } else {
      audio.playBatSwing(hitCount > 0);
    }
    addShake(hitCount > 0 ? (w.slashStyle === 'blunt' ? 5.5 : 4.2) : 1.4);
  }

  _fireGun(bullets, shells, particles, audio, addShake) {
    const w = this.weapon;
    const overdrive = this.buffs.overdrive > 0;
    const piercing = this.buffs.piercing > 0;
    const dmg = w.damage * (overdrive ? 1.15 : 1.0) * this.damageMult('gun');
    const muzzleX = this.x + Math.cos(this.aimAngle) * PLAYER_CFG.MUZZLE_OFFSET;
    const muzzleY = this.y - 12 + Math.sin(this.aimAngle) * PLAYER_CFG.MUZZLE_OFFSET;

    let lastAngle = this.aimAngle;
    for (let i = 0; i < w.pellets; i++) {
      let shotAngle;
      if (w.pellets > 1) {
        // Shotgun: an even fan with a little jitter so every blast covers the cone.
        const t = w.pellets === 1 ? 0 : (i / (w.pellets - 1)) - 0.5;
        shotAngle = this.aimAngle + t * w.baseSpread + (Math.random() - 0.5) * 0.05;
      } else {
        shotAngle = this.aimAngle + (Math.random() - 0.5) * 2 * this.spread;
      }
      lastAngle = shotAngle;
      const speedJitter = w.pellets > 1 ? 0.85 + Math.random() * 0.3 : 1;
      const crit = this.rollCrit();
      bullets.spawn(
        muzzleX,
        muzzleY,
        shotAngle,
        w.speed * speedJitter * (piercing ? 1.15 : 1.0),
        dmg * (crit ? 2 : 1),
        w.knockback,
        (piercing ? 3 : 0) + w.pierce,
        overdrive,
        {
          life: w.life * (w.tracer === 'flame' ? 0.8 + Math.random() * 0.4 : 1),
          tracer: piercing && w.tracer !== 'flame' && w.tracer !== 'grenade' ? 'cyan' : w.tracer,
          splash: w.splashRadius ? { radius: w.splashRadius, damage: w.splashDamage * this.damageMult('gun'), knockback: w.splashKnockback } : null,
          burn: w.burn ? { time: w.burn, dps: 16 * this.damageMult('gun') } : null,
          crit,
        }
      );
    }

    if (w.tracer !== 'flame' && w.tracer !== 'grenade') {
      const breechX = this.x + Math.cos(this.aimAngle) * 10;
      const breechY = this.y - 10 + Math.sin(this.aimAngle) * 10;
      shells.spawn(breechX, breechY, this.aimAngle);
    }

    particles.spawn(
      muzzleX,
      muzzleY,
      Math.cos(lastAngle) * 180 + (Math.random() - 0.5) * 60,
      Math.sin(lastAngle) * 180 + (Math.random() - 0.5) * 60,
      w.tracer === 'flame' ? 5 : 3.2,
      w.tracer === 'flame' ? '#f97316' : (piercing ? '#22d3ee' : '#fde047'),
      0.11,
      0.85,
      'spark'
    );

    this.mags[this.weaponId] = this.ammo - 1;
    this.fireTimer = w.interval * (overdrive ? PLAYER_CFG.OVERDRIVE_FIRE_MULT : 1.0);
    this.spread = Math.min(w.maxSpread, this.spread + w.spreadPerShot);
    this.recoilTimer = w.tracer === 'flame' ? 0.03 : 0.085;
    this.muzzleTimer = w.tracer === 'flame' ? 0.03 : 0.048;
    this.muzzleAngle = lastAngle;

    const kick = w.id === 'shotgun' ? 70 : (w.id === 'revolver' ? 55 : 18);
    this.vx -= Math.cos(this.aimAngle) * kick;
    this.vy -= Math.sin(this.aimAngle) * kick;
    addShake((overdrive ? 1.3 : 1) * w.shake);
    if (audio.playGunShot) audio.playGunShot(w.sound, overdrive, piercing);
    else audio.playAKShot(overdrive, piercing);

    if (this.ammo <= 0) {
      this.startReload(audio);
    }
  }

  getSpriteKey() {
    return this.weapon.spriteKey;
  }

  getSpriteFrame() {
    if (this.weapon.kind === 'melee') {
      if (this.swingTimer > 0) {
        return this.swingSide > 0 ? 4 : 5;
      }
      if (this.moveSpeed < 22) return 0;
      return Math.floor(this.runPhase) % 4;
    }
    if (this.reloading) return 5;
    if (this.recoilTimer > 0) return 4;
    if (this.moveSpeed < 22) return 0;
    return Math.floor(this.runPhase) % 4;
  }
}

export class Enemy {
  /**
   * @param {string} typeKey
   * @param {number} x
   * @param {number} y
   * @param {{wave?: number, difficultyId?: string, elite?: boolean}} opts
   */
  constructor(typeKey, x, y, opts = {}) {
    const cfg = ENEMY_TYPES[typeKey];
    const wave = opts.wave || 1;
    const elite = Boolean(opts.elite);
    const stats = enemyStats(typeKey, wave, opts.difficultyId || 'normal', elite);
    this.id = nextEnemyId++;
    this.type = typeKey;
    this.cfg = cfg;
    this.elite = elite;
    this.isLevelBoss = false;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.kbX = 0;
    this.kbY = 0;
    this.radius = stats.radius;
    this.drawScale = elite ? 1.12 : 1;
    this.maxHp = stats.hp;
    this.hp = this.maxHp;
    this.damage = stats.damage;
    this.speed = stats.speed;
    this.scoreValue = stats.score;
    this.angle = 0;
    this.runPhase = Math.random() * 4;
    this.hitFlashTimer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0.35 + Math.random() * 0.3;
    this.age = Math.random() * 10;

    this.lungeState = 'none';
    this.lungeTimer = 0;
    this.lungeCooldown = (cfg.lungeCooldown || 3.0) * (0.5 + Math.random() * 0.5);
    this.lungeDirX = 0;
    this.lungeDirY = 0;
    this.lungeHitPlayer = false;

    // Behaviour state
    this.throwTimer = (cfg.throwCooldown || 2) * (0.5 + Math.random() * 0.6);
    this.healTimer = (cfg.healCooldown || 2) * (0.4 + Math.random() * 0.6);
    this.fuseTimer = 0;
    this.selfDestruct = false;
    this.burnTimer = 0;
    this.burnDps = 0;
    this.blockFlash = 0;
    this.healPulse = 0;

    this.flankSign = Math.random() > 0.5 ? 1 : -1;
    this.flankWeight = typeKey === 'tracksuit' ? 0.35 : (typeKey === 'enforcer' ? 0.18 : 0.08);
  }

  /** dirX/dirY is the direction the hit travels (from attacker into this enemy). */
  takeDamage(amount, dirX, dirY, knockback) {
    let dmg = amount;
    if (this.cfg.behavior === 'shield') {
      // Riot shield faces the player: hits arriving from the front are mostly blocked.
      const fx = Math.cos(this.angle);
      const fy = Math.sin(this.angle);
      const facingDot = -(dirX * fx + dirY * fy);
      if (facingDot > Math.cos(this.cfg.shieldArc)) {
        dmg *= 1 - this.cfg.shieldBlock;
        this.blockFlash = 0.12;
        knockback *= 0.35;
      }
    }
    this.hp -= dmg;
    this.hitFlashTimer = 0.10;
    const kb = knockback * (1 - this.cfg.kbResist);
    this.kbX += dirX * kb;
    this.kbY += dirY * kb;
    return this.hp <= 0;
  }

  ignite(time, dps) {
    this.burnTimer = Math.max(this.burnTimer, time);
    this.burnDps = Math.max(this.burnDps, dps);
  }

  /**
   * hooks: { enemyShot(x, y, angle, speed, damage), explode(enemy), heal(enemy, targets) }
   */
  update(dt, player, enemies, world, audio, particles, addShake, hooks = null) {
    if (this.hp <= 0) return;
    this.age += dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
    if (this.attackTimer > 0) this.attackTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.lungeCooldown > 0) this.lungeCooldown -= dt;
    if (this.blockFlash > 0) this.blockFlash -= dt;
    if (this.healPulse > 0) this.healPulse -= dt;

    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.hp -= this.burnDps * dt;
      if (Math.random() < dt * 14) particles.spawn(this.x + (Math.random() - 0.5) * this.radius, this.y - 10, 0, -60, 3, '#f97316', 0.3, 0.9, 'spark');
      if (this.hp <= 0) return;
    }

    const toPx = player.x - this.x;
    const toPy = player.y - this.y;
    const dist = Math.hypot(toPx, toPy) || 0.001;
    const dirX = toPx / dist;
    const dirY = toPy / dist;

    const kbDecay = Math.pow(0.84, dt * 60);
    this.kbX *= kbDecay;
    this.kbY *= kbDecay;

    const behavior = this.cfg.behavior;

    // Firecracker: arm the fuse when close, then blow up.
    if (behavior === 'bomber') {
      if (this.fuseTimer > 0) {
        this.fuseTimer -= dt;
        this.vx *= 0.8;
        this.vy *= 0.8;
        this.hitFlashTimer = Math.floor(this.fuseTimer * 16) % 2 === 0 ? 0.05 : 0;
        if (this.fuseTimer <= 0) {
          this.selfDestruct = true;
          this.hp = 0;
          if (hooks && hooks.explode) hooks.explode(this);
        }
        return;
      }
      if (dist < this.cfg.attackRange + player.radius) {
        this.fuseTimer = this.cfg.fuse;
        audio.playLungeWhoosh();
        return;
      }
    }

    // Telegraphed special lunges (flying kick, iron gauntlet smash, colossus body slam)
    if (this.cfg.lungeSpeed) {
      if (this.lungeState === 'windup') {
        this.lungeTimer -= dt;
        if (this.lungeTimer > this.cfg.lungeWindup * 0.45) {
          this.lungeDirX = dirX;
          this.lungeDirY = dirY;
          this.angle = Math.atan2(dirY, dirX);
        }
        this.vx *= 0.85;
        this.vy *= 0.85;
        if (this.lungeTimer <= 0) {
          this.lungeState = 'dash';
          this.lungeTimer = this.cfg.lungeDuration;
          this.attackTimer = this.cfg.lungeDuration + 0.14;
          this.lungeHitPlayer = false;
          audio.playLungeWhoosh();
          particles.burst(this.x, this.y + 8, this.cfg.isBoss ? 16 : 8, this.cfg.accent, 80, 210, 3, 6, 0.25);
        }
      } else if (this.lungeState === 'dash') {
        this.lungeTimer -= dt;
        this.vx = this.lungeDirX * this.cfg.lungeSpeed;
        this.vy = this.lungeDirY * this.cfg.lungeSpeed;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        world.resolveCircle(this, this.radius);

        const hitDist = this.radius + player.radius + 10;
        if (!this.lungeHitPlayer && Math.hypot(player.x - this.x, player.y - this.y) < hitDist) {
          this.lungeHitPlayer = true;
          player.takeDamage(this.damage * 1.15, this.lungeDirX * 360, this.lungeDirY * 360, audio, particles, addShake);
        }

        if (this.lungeTimer <= 0) {
          this.lungeState = 'none';
          this.lungeCooldown = this.cfg.lungeCooldown;
          if (this.cfg.shockwaveRadius) {
            const ringCol = this.cfg.shockwaveColor || '#f59e0b';
            audio.playShockwave();
            addShake(this.cfg.isBoss ? 14 : 9);
            particles.spawnRing(this.x, this.y, this.cfg.shockwaveRadius, ringCol, 0.42);
            particles.burst(this.x, this.y, this.cfg.isBoss ? 20 : 14, ringCol, 140, 320, 4, 8, 0.36);
            const pDist = Math.hypot(player.x - this.x, player.y - this.y);
            if (pDist < this.cfg.shockwaveRadius + player.radius * 0.5) {
              const sdx = (player.x - this.x) / (pDist || 1);
              const sdy = (player.y - this.y) / (pDist || 1);
              player.takeDamage(this.damage, sdx * 420, sdy * 420, audio, particles, addShake);
            }
          }
        }
        return;
      } else if (
        this.lungeCooldown <= 0 &&
        dist >= this.cfg.lungeMinDist &&
        dist <= this.cfg.lungeMaxDist
      ) {
        this.lungeState = 'windup';
        this.lungeTimer = this.cfg.lungeWindup;
        this.lungeDirX = dirX;
        this.lungeDirY = dirY;
        this.angle = Math.atan2(dirY, dirX);
        return;
      }
    }

    const perpX = -dirY * this.flankSign;
    const perpY = dirX * this.flankSign;
    const flankFade = Math.min(1, Math.max(0, (dist - 100) / 260)) * this.flankWeight;

    let steerX = dirX + perpX * flankFade;
    let steerY = dirY + perpY * flankFade;

    if (behavior === 'zigzag') {
      const wob = Math.sin(this.age * 7 + this.id) * 0.95;
      steerX = dirX + perpX * wob;
      steerY = dirY + perpY * wob;
    } else if (behavior === 'ranged' || behavior === 'healer') {
      // Keep a distance band: back off when too close, circle-strafe inside the band.
      if (dist < this.cfg.keepMin) {
        steerX = -dirX + perpX * 0.4;
        steerY = -dirY + perpY * 0.4;
      } else if (dist <= this.cfg.keepMax) {
        steerX = perpX * 0.85 + dirX * 0.1;
        steerY = perpY * 0.85 + dirY * 0.1;
      }
    }

    if (behavior === 'ranged') {
      this.throwTimer -= dt;
      if (this.throwTimer <= 0 && dist <= this.cfg.keepMax + 120) {
        this.throwTimer = this.cfg.throwCooldown * (0.8 + Math.random() * 0.4);
        this.attackTimer = 0.3;
        // Lead the target a little so strafing in a straight line is not free.
        const lead = Math.min(0.5, dist / this.cfg.projectileSpeed);
        const tx = player.x + player.vx * lead * 0.6;
        const ty = player.y + player.vy * lead * 0.6;
        const ang = Math.atan2(ty - this.y, tx - this.x) + (Math.random() - 0.5) * 0.12;
        if (hooks && hooks.enemyShot) hooks.enemyShot(this.x, this.y - 10, ang, this.cfg.projectileSpeed, this.damage);
      }
    } else if (behavior === 'healer') {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = this.cfg.healCooldown;
        let healed = 0;
        for (let i = 0; i < enemies.length; i++) {
          const o = enemies[i];
          if (o.hp >= o.maxHp || o.hp <= 0) continue;
          if (Math.hypot(o.x - this.x, o.y - this.y) > this.cfg.healRadius) continue;
          const amt = o.maxHp * this.cfg.healPct * (o.cfg.isBoss ? 0.4 : 1);
          o.hp = Math.min(o.maxHp, o.hp + amt);
          o.healPulse = 0.5;
          healed++;
        }
        this.healPulse = 0.6;
        particles.spawnRing(this.x, this.y, this.cfg.healRadius, '#22c55e', 0.5);
        if (healed && hooks && hooks.heal) hooks.heal(this, healed);
      }
    }

    let sepX = 0;
    let sepY = 0;
    const sepRadius = this.radius * 2.2;
    const sepSq = sepRadius * sepRadius;
    for (let i = 0; i < enemies.length; i++) {
      const other = enemies[i];
      if (other === this) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < sepSq) {
        const d = Math.sqrt(d2);
        const push = (sepRadius - d) / sepRadius;
        sepX += (dx / d) * push * 1.4;
        sepY += (dy / d) * push * 1.4;
      }
    }

    steerX += sepX;
    steerY += sepY;
    const sMag = Math.hypot(steerX, steerY) || 1;
    steerX /= sMag;
    steerY /= sMag;

    const prevX = this.x;
    const prevY = this.y;
    this.vx = steerX * this.speed + this.kbX;
    this.vy = steerY * this.speed + this.kbY;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    world.resolveCircle(this, this.radius);

    const moved = Math.hypot(this.x - prevX, this.y - prevY);
    if (moved < this.speed * dt * 0.25 && dist > this.cfg.attackRange) {
      this.x += perpX * this.speed * 0.7 * dt;
      this.y += perpY * this.speed * 0.7 * dt;
      world.resolveCircle(this, this.radius);
    }

    // Everyone faces the player (the riot shield depends on it).
    this.angle = lerpAngle(this.angle, Math.atan2(dirY, dirX), dt * (behavior === 'shield' ? 5 : 11));
    this.runPhase += dt * (this.speed / 28);

    if (dist <= this.cfg.attackRange + player.radius * 0.5 && this.attackCooldown <= 0) {
      this.attackTimer = 0.26;
      this.attackCooldown = this.cfg.attackCooldown;
      this.kbX += dirX * 120;
      this.kbY += dirY * 120;
      player.takeDamage(this.damage, dirX * 260, dirY * 260, audio, particles, addShake);
    }
  }

  getSpriteFrame() {
    if (this.attackTimer > 0 || this.lungeState === 'dash') return 4;
    return Math.floor(this.runPhase) % 4;
  }
}

export class Pickup {
  constructor(typeKey, x, y, opts = {}) {
    this.type = typeKey;
    this.cfg = PICKUP_TYPES[typeKey];
    this.x = x;
    this.y = y;
    this.radius = 24;
    this.life = opts.life || 16.0;
    this.maxLife = this.life;
    this.weaponId = opts.weaponId || null;
    this.worldCache = Boolean(opts.worldCache);
    this.bobPhase = Math.random() * Math.PI * 2;
  }
}
