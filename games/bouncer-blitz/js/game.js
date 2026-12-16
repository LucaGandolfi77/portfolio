// Core game director: 60 FPS loop supporting BOTH Top-Down 2.5D and 3D Third-Person (Blender GLB) modes!
import { WORLD, PLAYER_CFG, ENEMY_TYPES, PICKUP_TYPES, STORAGE_KEYS } from './config.js';
import { ArenaWorld } from './world.js';
import { BulletPool, ShellPool, ParticlePool, FloatingTextPool } from './pools.js';
import { Player, Enemy, Pickup } from './entities.js';
import { InputManager } from './input.js';
import { Camera, Renderer } from './renderer.js';
import { Renderer3D } from './renderer3d.js';

export class Game {
  constructor(canvas, glCanvas, assets, audio, uiCallbacks) {
    this.canvas = canvas;
    this.glCanvas = glCanvas;
    this.assets = assets;
    this.audio = audio;
    this.ui = uiCallbacks;

    this.world = new ArenaWorld();
    this.camera = new Camera();
    this.renderer = new Renderer(canvas, assets, this.world);
    this.renderer3d = new Renderer3D(glCanvas, canvas, this.world);
    this.input = new InputManager(canvas, this.camera);

    const savedMode = localStorage.getItem(STORAGE_KEYS.VIEW_MODE);
    this.viewMode = savedMode === 'tps3d' ? 'tps3d' : 'topdown';

    this.player = new Player();
    this.bullets = new BulletPool(180);
    this.shells = new ShellPool(110);
    this.particles = new ParticlePool(280);
    this.texts = new FloatingTextPool(48);

    this.enemies = [];
    this.koBodies = [];
    this.pickups = [];

    this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.time = 0;
    this.lastFrameTs = 0;
    this.rafId = null;

    // Score, Wave & Combo state
    this.score = 0;
    this.highScore = Number(localStorage.getItem(STORAGE_KEYS.HIGH_SCORE) || 0);
    this.kills = 0;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.waveEnemiesRemaining = 0;
    this.spawnTimer = 0;
    this.waveClearDelay = 0;

    this._hudSyncTimer = 0;
    this._setupAttractDemo();
  }

  async load3DModels(onProgress) {
    return this.renderer3d.loadModels(onProgress);
  }

  setViewMode(mode) {
    this.viewMode = mode === 'tps3d' ? 'tps3d' : 'topdown';
    try { localStorage.setItem(STORAGE_KEYS.VIEW_MODE, this.viewMode); } catch (_) {}
    this.input.setViewMode(this.viewMode);
    this.glCanvas.classList.toggle('hidden', this.viewMode !== 'tps3d');
    this._resizeAll();
  }

  _resizeAll() {
    this.renderer.resize(this.camera);
    this.renderer3d.resize();
  }

  init() {
    this.setViewMode(this.viewMode);
    window.addEventListener('resize', () => this._resizeAll());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this._resizeAll(), 120);
    });
    this.lastFrameTs = performance.now();
    this._loop(this.lastFrameTs);
  }

  _setupAttractDemo() {
    this.player.reset();
    this.enemies = [];
    this.koBodies = [];
    this.pickups = [];
    this.bullets.clear();
    this.shells.clear();
    this.particles.clear();
    this.texts.clear();

    const variants = ['classic', 'enforcer', 'master', 'vip', 'tracksuit'];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const dist = 250 + (i % 2) * 85;
      const e = new Enemy(variants[i % variants.length], this.player.x + Math.cos(ang) * dist, this.player.y + Math.sin(ang) * dist, 1.0);
      e.angle = ang + Math.PI;
      this.enemies.push(e);
    }
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
  }

  returnToMenu() {
    this.mode = 'menu';
    this.input.setPlaying(false);
    this.input.resetAll();
    this._setupAttractDemo();
    this.ui.onStateChange(this.mode);
  }

  startGame() {
    this.audio.unlock();
    this.mode = 'playing';
    this.player.reset();
    this.player.aimAngle = -Math.PI * 0.5;
    this.player.targetAimAngle = -Math.PI * 0.5;
    this.input.tpsYaw = -Math.PI * 0.5;
    this.input.setPlaying(true);
    this.input.resetAll();
    this.bullets.clear();
    this.shells.clear();
    this.particles.clear();
    this.texts.clear();
    this.enemies = [];
    this.koBodies = [];
    this.pickups = [];

    this.score = 0;
    this.kills = 0;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.waveClearDelay = 0;
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;

    this._beginWave(1);
    this.ui.onStateChange(this.mode);
    this._syncHud(true);
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.input.setPlaying(false);
      this.input.resetAll();
      this.ui.onStateChange(this.mode);
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.input.setPlaying(true);
      this.lastFrameTs = performance.now();
      this.ui.onStateChange(this.mode);
    }
  }

  _beginWave(waveNum) {
    this.wave = waveNum;
    const isBossWave = waveNum % 5 === 0;
    this.waveEnemiesRemaining = 8 + waveNum * 4 + (isBossWave ? 3 : 0);
    this.spawnTimer = 0.45;
    this.audio.playWaveStart(isBossWave);

    this.ui.onWaveBanner(
      isBossWave ? `WAVE ${waveNum} — BOSS INCOMING!` : `WAVE ${waveNum}`,
      isBossWave ? 'GRANDMASTER HEAD BOUNCER' : 'BOUNCER HORDE APPROACHING',
      isBossWave
    );

    if (isBossWave) {
      this._spawnEnemy('boss');
    }
  }

  _pickEnemyTypeForWave() {
    const w = this.wave;
    const pool = [];
    pool.push({ type: 'classic', weight: Math.max(18, 46 - w * 3) });
    pool.push({ type: 'enforcer', weight: 24 + Math.min(18, w * 2) });
    if (w >= 2) pool.push({ type: 'master', weight: 16 + Math.min(16, w * 2) });
    if (w >= 2) pool.push({ type: 'vip', weight: 14 + Math.min(18, w * 2) });
    if (w >= 3) pool.push({ type: 'tracksuit', weight: 18 + Math.min(16, w * 2) });

    let total = 0;
    for (const p of pool) total += p.weight;
    let r = Math.random() * total;
    for (const p of pool) {
      r -= p.weight;
      if (r <= 0) return p.type;
    }
    return 'classic';
  }

  _findOffscreenSpawnPoint(radius) {
    const halfW = this.camera.viewW * 0.5 + 95;
    const halfH = this.camera.viewH * 0.5 + 95;

    for (let attempt = 0; attempt < 20; attempt++) {
      let x = this.player.x;
      let y = this.player.y;

      if (this.viewMode === 'tps3d') {
        // Spawn around a perimeter ring 380–620px from player, biased toward front cone for immediate 3D action
        const spreadAng = (Math.random() - 0.5) * Math.PI * 1.25;
        const ang = this.player.aimAngle + spreadAng;
        const dist = 380 + Math.random() * 240;
        x += Math.cos(ang) * dist;
        y += Math.sin(ang) * dist;
      } else {
        const side = Math.floor(Math.random() * 4);
        x = this.camera.x;
        y = this.camera.y;
        if (side === 0) {
          x += (Math.random() * 2 - 1) * halfW;
          y -= halfH + Math.random() * 140;
        } else if (side === 1) {
          x += (Math.random() * 2 - 1) * halfW;
          y += halfH + Math.random() * 140;
        } else if (side === 2) {
          x -= halfW + Math.random() * 140;
          y += (Math.random() * 2 - 1) * halfH;
        } else {
          x += halfW + Math.random() * 140;
          y += (Math.random() * 2 - 1) * halfH;
        }
      }

      x = Math.max(WORLD.BORDER + radius + 16, Math.min(WORLD.WIDTH - WORLD.BORDER - radius - 16, x));
      y = Math.max(WORLD.BORDER + radius + 16, Math.min(WORLD.HEIGHT - WORLD.BORDER - radius - 16, y));

      if (Math.hypot(x - this.player.x, y - this.player.y) < 340) continue;
      if (this.world.isPointClear(x, y, radius)) {
        return { x, y };
      }
    }
    const fallbackX = this.player.x < WORLD.WIDTH * 0.5 ? WORLD.WIDTH - 240 : 240;
    const fallbackY = this.player.y < WORLD.HEIGHT * 0.5 ? WORLD.HEIGHT - 240 : 240;
    return { x: fallbackX, y: fallbackY };
  }

  _spawnEnemy(typeKey, forcedPoint = null) {
    const cfg = ENEMY_TYPES[typeKey];
    const waveScale = 1 + (this.wave - 1) * 0.11;
    const pt = forcedPoint || this._findOffscreenSpawnPoint(cfg.radius);
    const enemy = new Enemy(typeKey, pt.x, pt.y, waveScale);
    this.enemies.push(enemy);
    return enemy;
  }

  _spawnPackOrUnit() {
    const typeKey = this._pickEnemyTypeForWave();
    if (typeKey === 'tracksuit' && this.waveEnemiesRemaining >= 3) {
      const count = Math.min(4, this.waveEnemiesRemaining);
      const anchor = this._findOffscreenSpawnPoint(34);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const px = anchor.x + Math.cos(ang) * 48;
        const py = anchor.y + Math.sin(ang) * 48;
        const pt = this.world.isPointClear(px, py, 28) ? { x: px, y: py } : anchor;
        const e = this._spawnEnemy('tracksuit', pt);
        e.flankSign = i % 2 === 0 ? 1 : -1;
      }
      this.waveEnemiesRemaining -= count;
    } else {
      this._spawnEnemy(typeKey);
      this.waveEnemiesRemaining -= 1;
    }
  }

  _maybeDropPickup(enemy) {
    const chance = enemy.cfg.isBoss ? 1.0 : (enemy.type === 'vip' ? 0.32 : 0.14);
    if (Math.random() > chance) return;

    const lowHp = this.player.hp < this.player.maxHp * 0.7;
    const roll = Math.random();
    let kind = 'overdrive';
    if (roll < (lowHp ? 0.45 : 0.28)) kind = 'medkit';
    else if (roll < (lowHp ? 0.65 : 0.54)) kind = 'overdrive';
    else if (roll < (lowHp ? 0.84 : 0.78)) kind = 'piercing';
    else kind = 'speed';

    this.pickups.push(new Pickup(kind, enemy.x, enemy.y));
  }

  _loop(ts) {
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrameTs) / 1000));
    this.lastFrameTs = ts;
    this.time += dt;

    if (this.mode === 'menu') {
      this._updateAttract(dt);
    } else if (this.mode === 'playing') {
      this._updatePlaying(dt);
    }

    const renderState = {
      mode: this.mode,
      player: this.player,
      enemies: this.enemies,
      koBodies: this.koBodies,
      pickups: this.pickups,
      bullets: this.bullets,
      shells: this.shells,
      particles: this.particles,
      texts: this.texts,
    };

    if (this.viewMode === 'tps3d' && this.renderer3d.loaded) {
      this.renderer3d.draw(renderState, this.camera, this.input, this.time, dt);
    } else {
      this.renderer.draw(renderState, this.camera, this.input, this.time);
    }
  }

  _updateAttract(dt) {
    const t = this.time;
    const cx = WORLD.WIDTH * 0.5;
    const cy = WORLD.HEIGHT * 0.5;
    this.player.x = cx + Math.cos(t * 0.55) * 110;
    this.player.y = cy + Math.sin(t * 0.55) * 85;
    this.player.moveSpeed = 190;
    this.player.runPhase += dt * 4.5;
    this.player.aimAngle = t * 1.05;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const orbit = t * 0.42 + (i / this.enemies.length) * Math.PI * 2;
      const dist = 240 + Math.sin(t * 1.4 + i) * 40;
      e.x = cx + Math.cos(orbit) * dist;
      e.y = cy + Math.sin(orbit) * dist;
      e.angle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      e.runPhase += dt * 5.2;
    }

    this.camera.update(dt, this.player.x, this.player.y, this.player.aimAngle, 20);
  }

  _updatePlaying(dt) {
    const addShake = (amt) => this.camera.addShake(amt);

    this.input.update(this.player, dt);
    this.player.update(
      dt,
      this.input,
      this.world,
      this.bullets,
      this.shells,
      this.particles,
      this.audio,
      addShake,
      this.enemies
    );

    const maxConcurrent = Math.min(34, 10 + this.wave * 3);
    if (this.waveEnemiesRemaining > 0 && this.enemies.length < maxConcurrent) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnPackOrUnit();
        const baseInterval = Math.max(0.32, 1.18 - this.wave * 0.075);
        this.spawnTimer = baseInterval * (0.75 + Math.random() * 0.5);
      }
    } else if (this.waveEnemiesRemaining <= 0 && this.enemies.length === 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 1.45) {
        this.waveClearDelay = 0;
        this._beginWave(this.wave + 1);
      }
    }

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    this._updateBullets(dt, addShake);

    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].update(dt, this.player, this.enemies, this.world, this.audio, this.particles, addShake);
    }

    for (let i = this.koBodies.length - 1; i >= 0; i--) {
      const b = this.koBodies[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.koBodies.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const damp = Math.pow(0.86, dt * 60);
      b.vx *= damp;
      b.vy *= damp;
      b.spin += b.vspin * dt;
      b.vspin *= damp;
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      const dx = this.player.x - pk.x;
      const dy = this.player.y - pk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 110 && dist > 1) {
        pk.x += (dx / dist) * 260 * dt;
        pk.y += (dy / dist) * 260 * dt;
      }
      if (dist < this.player.radius + pk.radius + 6) {
        this._collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }

    this.shells.update(dt);
    this.particles.update(dt);
    this.texts.update(dt);

    this.camera.update(dt, this.player.x, this.player.y, this.player.aimAngle, 58);

    if (this.player.hp <= 0) {
      this._triggerGameOver();
      return;
    }

    this._hudSyncTimer -= dt;
    if (this._hudSyncTimer <= 0) {
      this._hudSyncTimer = 0.05;
      this._syncHud(false);
    }
  }

  _updateBullets(dt, addShake) {
    const items = this.bullets.items;
    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      if (!b.active) continue;

      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (b.life <= 0) {
        b.active = false;
        continue;
      }

      const obsHit = this.world.bulletHitsObstacle(b.x, b.y, 3);
      if (obsHit) {
        const sparkColor = obsHit.kind === 'crate' ? '#d97706' : '#fde047';
        this.particles.burst(b.x, b.y, 5, sparkColor, 70, 210, 2, 4, 0.22);
        b.active = false;
        continue;
      }

      const bDirX = Math.cos(b.angle);
      const bDirY = Math.sin(b.angle);
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (b.hitIds.has(e.id)) continue;

        const hitR = e.radius + 7;
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        const midX = (b.x + b.prevX) * 0.5;
        const midY = (b.y + b.prevY) * 0.5;
        const mdx = e.x - midX;
        const mdy = e.y - midY;

        if (dx * dx + dy * dy <= hitR * hitR || mdx * mdx + mdy * mdy <= hitR * hitR) {
          b.hitIds.add(e.id);
          const killed = e.takeDamage(b.damage, bDirX, bDirY, b.knockback);
          this.particles.burst(b.x, b.y, 5, b.pierce > 0 ? '#22d3ee' : '#fde047', 90, 240, 2.5, 5, 0.22);

          if (killed) {
            this._handleEnemyKO(e, j, bDirX, bDirY, addShake);
          } else {
            this.audio.playHit(e.cfg.isBoss || e.type === 'vip');
          }

          if (b.pierce > 0) {
            b.pierce -= 1;
          } else {
            b.active = false;
            break;
          }
        }
      }
    }
  }

  _handleEnemyKO(e, index, dirX, dirY, addShake) {
    this.enemies.splice(index, 1);
    this.kills += 1;

    this.combo = Math.min(12, this.comboTimer > 0 ? this.combo + 1 : 1);
    this.comboTimer = 3.2;

    const gained = Math.round(e.cfg.score * (1 + (this.combo - 1) * 0.2));
    this.score += gained;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try { localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, String(this.highScore)); } catch (_) {}
    }

    this.koBodies.push({
      sheet: e.cfg.sheet,
      x: e.x,
      y: e.y,
      vx: dirX * (e.cfg.isBoss ? 190 : 280),
      vy: dirY * (e.cfg.isBoss ? 190 : 280),
      angle: e.angle,
      spin: 0,
      vspin: (Math.random() > 0.5 ? 1 : -1) * (e.cfg.isBoss ? 3.2 : 5.5),
      drawSize: e.cfg.drawSize,
      life: e.cfg.isBoss ? 2.4 : 1.5,
    });
    if (this.koBodies.length > 26) this.koBodies.shift();

    this.audio.playKO(e.cfg.isBoss);
    addShake(e.cfg.isBoss ? 14 : 4.2);
    this.particles.burst(e.x, e.y, e.cfg.isBoss ? 26 : 11, e.cfg.accent, 110, 320, 3.5, 7, 0.36);
    if (e.cfg.isBoss) {
      this.particles.spawnRing(e.x, e.y, 175, '#f59e0b', 0.45);
      this.texts.spawn(e.x, e.y - 36, `BOSS KO! +${gained}`, '#fbbf24', 22, 1.25);
    } else {
      const label = this.combo >= 3 ? `+${gained} x${this.combo}` : `+${gained}`;
      this.texts.spawn(e.x, e.y - 24, label, this.combo >= 4 ? '#38bdf8' : '#fef08a', this.combo >= 4 ? 17 : 14, 0.78);
    }

    this._maybeDropPickup(e);
  }

  _collectPickup(pk) {
    this.audio.playPickup();
    this.particles.burst(pk.x, pk.y, 14, pk.cfg.color, 90, 230, 3, 6, 0.32);
    this.particles.spawnRing(pk.x, pk.y, 64, pk.cfg.color, 0.30);
    this.texts.spawn(this.player.x, this.player.y - 44, pk.cfg.label, pk.cfg.color, 18, 1.0);

    if (pk.type === 'medkit') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
    } else if (pk.type === 'overdrive') {
      this.player.buffs.overdrive = PICKUP_TYPES.overdrive.duration;
      this.player.ammo = PLAYER_CFG.MAG_SIZE;
      this.player.reloading = false;
    } else if (pk.type === 'piercing') {
      this.player.buffs.piercing = PICKUP_TYPES.piercing.duration;
    } else if (pk.type === 'speed') {
      this.player.buffs.speed = PICKUP_TYPES.speed.duration;
    }
    this._syncHud(true);
  }

  _triggerGameOver() {
    this.mode = 'gameover';
    this.input.setPlaying(false);
    this.input.resetAll();
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try { localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, String(this.highScore)); } catch (_) {}
    }
    this._syncHud(true);
    this.ui.onGameOver({
      score: this.score,
      highScore: this.highScore,
      kills: this.kills,
      wave: this.wave,
    });
    this.ui.onStateChange(this.mode);
  }

  _syncHud() {
    const boss = this.enemies.find((e) => e.cfg.isBoss) || null;
    this.ui.onHudUpdate({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      ammo: this.player.ammo,
      magSize: PLAYER_CFG.MAG_SIZE,
      reloading: this.player.reloading,
      reloadProgress: this.player.reloading ? 1 - Math.max(0, this.player.reloadTimer / PLAYER_CFG.RELOAD_TIME) : 1,
      dashProgress: 1 - Math.max(0, this.player.dashCooldown / PLAYER_CFG.DASH_COOLDOWN),
      score: this.score,
      highScore: this.highScore,
      kills: this.kills,
      wave: this.wave,
      combo: this.combo,
      buffs: this.player.buffs,
      boss: boss ? { name: boss.cfg.name, hp: boss.hp, maxHp: boss.maxHp } : null,
    });
  }
}
