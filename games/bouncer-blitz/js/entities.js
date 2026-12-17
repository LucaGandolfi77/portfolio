// Player (Bat -> Katana -> AK-47), 6 Bouncer variants (incl. Armored Titan!) + Snorlax Final Boss, and Pickups.
import { PLAYER_CFG, WEAPONS, ENEMY_TYPES, PICKUP_TYPES, WORLD } from './config.js';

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
    this.reset();
  }

  reset() {
    this.x = WORLD.WIDTH * 0.5;
    this.y = WORLD.HEIGHT * 0.5;
    this.vx = 0;
    this.vy = 0;
    this.radius = PLAYER_CFG.RADIUS;
    this.hp = PLAYER_CFG.MAX_HP;
    this.maxHp = PLAYER_CFG.MAX_HP;
    this.aimAngle = 0;
    this.targetAimAngle = 0;
    this.moveSpeed = 0;
    this.runPhase = 0;

    // Weapon Progression: 'bat' -> 'katana' -> 'ak47'
    this.weaponId = 'bat';
    this.swingTimer = 0;
    this.swingDuration = 0.22;
    this.swingSide = 1; // Alternates +1 / -1 for dynamic left-right combos!
    this.slashEffect = null; // { angle, range, arc, side, life, maxLife, color, edge, weaponId }

    // AK-47 gun state
    this.ammo = PLAYER_CFG.MAG_SIZE;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireTimer = 0;
    this.spread = PLAYER_CFG.BASE_SPREAD;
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

    // Temporary pickup buffs
    this.buffs = {
      overdrive: 0,
      piercing: 0,
      speed: 0,
    };
  }

  get weapon() {
    return WEAPONS[this.weaponId];
  }

  setWeapon(id) {
    if (!WEAPONS[id] || this.weaponId === id) return false;
    this.weaponId = id;
    this.reloading = false;
    this.fireTimer = 0;
    this.swingTimer = 0;
    if (id === 'ak47') {
      this.ammo = PLAYER_CFG.MAG_SIZE;
    }
    return true;
  }

  startReload(audio) {
    if (this.weapon.kind !== 'gun') return false;
    if (this.reloading || this.ammo >= PLAYER_CFG.MAG_SIZE) return false;
    this.reloading = true;
    this.reloadTimer = PLAYER_CFG.RELOAD_TIME;
    audio.playReloadStart();
    return true;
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
    this.dashCooldown = PLAYER_CFG.DASH_COOLDOWN;
    this.invulnTimer = Math.max(this.invulnTimer, PLAYER_CFG.DASH_IFRAMES);
    this.ghostSpawnTimer = 0;
    audio.playDash();
    particles.burst(this.x, this.y + 8, 10, '#38bdf8', 70, 190, 3, 6, 0.25);
    return true;
  }

  takeDamage(amount, kbX, kbY, audio, particles, addShake) {
    if (this.invulnTimer > 0 || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = PLAYER_CFG.HIT_IFRAMES;
    this.hitFlashTimer = 0.22;
    this.vx += kbX;
    this.vy += kbY;
    audio.playPlayerDamage();
    addShake(11);
    particles.burst(this.x, this.y, 12, '#ff4d6d', 110, 260, 3, 6, 0.30);
    return true;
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

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = PLAYER_CFG.MAG_SIZE;
        audio.playReloadFinish();
      }
    }

    this.spread = Math.max(PLAYER_CFG.BASE_SPREAD, this.spread - PLAYER_CFG.SPREAD_RECOVERY * dt);

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }

    if (input.consumeReload()) {
      this.startReload(audio);
    }
    if (input.consumeDash()) {
      this.tryDash(input.moveX, input.moveY, audio, particles);
    }

    const speedMult = this.buffs.speed > 0 ? PLAYER_CFG.SPEED_BUFF_MULT : 1.0;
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

    // Aiming (Manual OR smart Auto-Aim for both Melee and AK-47!)
    let wantsAttack = input.firing;
    const isMelee = this.weapon.kind === 'melee';
    if (input.aimActive) {
      this.targetAimAngle = input.aimAngle;
    } else if (input.autoAim) {
      const maxRange = isMelee ? this.weapon.range + 42 : 560;
      const target = this._findAutoAimTarget(enemies, maxRange);
      if (target) {
        this.targetAimAngle = Math.atan2(target.y - this.y, target.x - this.x);
        wantsAttack = true;
      } else {
        // Still orient smoothly toward nearest visible enemy in 3D/2D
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

    // Execute Weapon Attack (Bat / Katana melee sweep OR AK-47 full-auto!)
    if (wantsAttack && this.dashTimer <= 0) {
      if (isMelee) {
        if (this.fireTimer <= 0) {
          this._performMeleeSwing(enemies, world, particles, audio, addShake, onEnemyKO, onObstacleHit);
        }
      } else if (!this.reloading) {
        if (this.ammo <= 0) {
          this.startReload(audio);
        } else if (this.fireTimer <= 0) {
          this._fireAKShot(bullets, shells, particles, audio, addShake);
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
    const dmgMult = (overdrive ? 1.25 : 1.0) * (powerBuff ? 1.45 : 1.0);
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
    };

    let hitCount = 0;
    const halfArc = w.arc * 0.5;
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      const dx = e.x - this.x;
      const dy = e.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;

      const angToE = Math.atan2(dy, dx);
      if (dist > e.radius + 14 && angleDiff(this.aimAngle, angToE) > halfArc) continue;

      hitCount++;
      const dirX = dist > 0.01 ? dx / dist : Math.cos(this.aimAngle);
      const dirY = dist > 0.01 ? dy / dist : Math.sin(this.aimAngle);
      const killed = e.takeDamage(w.damage * dmgMult, dirX, dirY, w.knockback);

      particles.burst(
        e.x - dirX * e.radius * 0.4,
        e.y - dirY * e.radius * 0.4,
        w.id === 'katana' ? 9 : 7,
        w.id === 'katana' ? '#38bdf8' : '#fde047',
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

    if (w.id === 'katana') {
      audio.playKatanaSlash(hitCount > 0);
    } else {
      audio.playBatSwing(hitCount > 0);
    }
    addShake(hitCount > 0 ? (w.id === 'bat' ? 5.5 : 4.2) : 1.4);
  }

  _fireAKShot(bullets, shells, particles, audio, addShake) {
    const overdrive = this.buffs.overdrive > 0;
    const piercing = this.buffs.piercing > 0;

    const jitter = (Math.random() - 0.5) * 2 * this.spread;
    const shotAngle = this.aimAngle + jitter;
    const muzzleX = this.x + Math.cos(this.aimAngle) * PLAYER_CFG.MUZZLE_OFFSET;
    const muzzleY = this.y - 12 + Math.sin(this.aimAngle) * PLAYER_CFG.MUZZLE_OFFSET;

    bullets.spawn(
      muzzleX,
      muzzleY,
      shotAngle,
      PLAYER_CFG.BULLET_SPEED * (piercing ? 1.15 : 1.0),
      PLAYER_CFG.BULLET_DAMAGE * (overdrive ? 1.15 : 1.0),
      PLAYER_CFG.BULLET_KNOCKBACK,
      piercing ? 3 : 0,
      overdrive
    );

    const breechX = this.x + Math.cos(this.aimAngle) * 10;
    const breechY = this.y - 10 + Math.sin(this.aimAngle) * 10;
    shells.spawn(breechX, breechY, this.aimAngle);

    particles.spawn(
      muzzleX,
      muzzleY,
      Math.cos(shotAngle) * 180 + (Math.random() - 0.5) * 60,
      Math.sin(shotAngle) * 180 + (Math.random() - 0.5) * 60,
      3.2,
      piercing ? '#22d3ee' : '#fde047',
      0.11,
      0.85,
      'spark'
    );

    this.ammo -= 1;
    this.fireTimer = PLAYER_CFG.FIRE_INTERVAL * (overdrive ? PLAYER_CFG.OVERDRIVE_FIRE_MULT : 1.0);
    this.spread = Math.min(PLAYER_CFG.MAX_SPREAD, this.spread + PLAYER_CFG.SPREAD_PER_SHOT);
    this.recoilTimer = 0.085;
    this.muzzleTimer = 0.048;
    this.muzzleAngle = shotAngle;

    this.vx -= Math.cos(this.aimAngle) * 18;
    this.vy -= Math.sin(this.aimAngle) * 18;
    addShake(overdrive ? 2.6 : 2.0);
    audio.playAKShot(overdrive, piercing);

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
  constructor(typeKey, x, y, waveScale = 1.0) {
    const cfg = ENEMY_TYPES[typeKey];
    this.id = nextEnemyId++;
    this.type = typeKey;
    this.cfg = cfg;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.kbX = 0;
    this.kbY = 0;
    this.radius = cfg.radius;
    this.maxHp = Math.round(cfg.hp * waveScale);
    this.hp = this.maxHp;
    this.speed = cfg.speed * Math.min(1.28, 1 + (waveScale - 1) * 0.25);
    this.angle = 0;
    this.runPhase = Math.random() * 4;
    this.hitFlashTimer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0.35 + Math.random() * 0.3;

    this.lungeState = 'none';
    this.lungeTimer = 0;
    this.lungeCooldown = (cfg.lungeCooldown || 3.0) * (0.5 + Math.random() * 0.5);
    this.lungeDirX = 0;
    this.lungeDirY = 0;
    this.lungeHitPlayer = false;

    this.flankSign = Math.random() > 0.5 ? 1 : -1;
    this.flankWeight = typeKey === 'tracksuit' ? 0.35 : (typeKey === 'enforcer' ? 0.18 : 0.08);
  }

  takeDamage(amount, dirX, dirY, knockback) {
    this.hp -= amount;
    this.hitFlashTimer = 0.10;
    const kb = knockback * (1 - this.cfg.kbResist);
    this.kbX += dirX * kb;
    this.kbY += dirY * kb;
    return this.hp <= 0;
  }

  update(dt, player, enemies, world, audio, particles, addShake) {
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
    if (this.attackTimer > 0) this.attackTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.lungeCooldown > 0) this.lungeCooldown -= dt;

    const toPx = player.x - this.x;
    const toPy = player.y - this.y;
    const dist = Math.hypot(toPx, toPy) || 0.001;
    const dirX = toPx / dist;
    const dirY = toPy / dist;

    const kbDecay = Math.pow(0.84, dt * 60);
    this.kbX *= kbDecay;
    this.kbY *= kbDecay;

    // Telegraphed special lunges (Karate Master flying kick, Titan Golden Gauntlet smash, Snorlax Body Slam!)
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
          player.takeDamage(
            this.cfg.damage * 1.15,
            this.lungeDirX * 360,
            this.lungeDirY * 360,
            audio,
            particles,
            addShake
          );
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
              player.takeDamage(this.cfg.damage, sdx * 420, sdy * 420, audio, particles, addShake);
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

    this.angle = lerpAngle(this.angle, Math.atan2(dirY, dirX), dt * 11);
    this.runPhase += dt * (this.speed / 28);

    if (dist <= this.cfg.attackRange + player.radius * 0.5 && this.attackCooldown <= 0) {
      this.attackTimer = 0.26;
      this.attackCooldown = this.cfg.attackCooldown;
      this.kbX += dirX * 120;
      this.kbY += dirY * 120;
      player.takeDamage(this.cfg.damage, dirX * 260, dirY * 260, audio, particles, addShake);
    }
  }

  getSpriteFrame() {
    if (this.attackTimer > 0 || this.lungeState === 'dash') return 4;
    return Math.floor(this.runPhase) % 4;
  }
}

export class Pickup {
  constructor(typeKey, x, y) {
    this.type = typeKey;
    this.cfg = PICKUP_TYPES[typeKey];
    this.x = x;
    this.y = y;
    this.radius = 24;
    this.life = 16.0;
    this.bobPhase = Math.random() * Math.PI * 2;
  }
}
