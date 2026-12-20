// Core game director: 8 levels x 3 waves, arsenal with found ammo, between-wave upgrades, 6 difficulties, 2.5D & 3D modes.
import { WORLD, PLAYER_CFG, WEAPONS, WEAPON_ORDER, ENEMY_TYPES, PICKUP_TYPES, STORAGE_KEYS } from './config.js';
import {
  DIFFICULTIES, DEFAULT_DIFFICULTY, getDifficulty, LEVELS, levelForWave, enemyPoolForLevel,
  waveEnemyCount, maxConcurrentEnemies, eliteChance, rollDrop, pickAmmoWeapon, ammoPickupAmount,
  worldAmmoInterval, emptyMods, applyUpgrade, rollUpgradeChoices, powerupDuration, isGun,
} from './balance.js';
import { ArenaWorld } from './world.js';
import { BulletPool, ShellPool, ParticlePool, FloatingTextPool, ComicFXPool } from './pools.js';
import { Player, Enemy, Pickup } from './entities.js';
import { InputManager } from './input.js';
import { Camera, Renderer } from './renderer.js';
import { Renderer3D } from './renderer3d.js';
import { QUALITY_PRESETS, detectDeviceQuality, AdaptiveQualityMonitor } from './quality.js';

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

    const glCtx = this.renderer3d.renderer ? this.renderer3d.renderer.getContext() : null;
    this.deviceQualityInfo = detectDeviceQuality(glCtx);
    const savedQuality = localStorage.getItem(STORAGE_KEYS.QUALITY_MODE);
    this.qualityPref = ['auto', 'low', 'medium', 'high'].includes(savedQuality) ? savedQuality : 'auto';
    this.qualityTier = this.qualityPref === 'auto' ? this.deviceQualityInfo.tier : this.qualityPref;
    this.qualityMonitor = new AdaptiveQualityMonitor();

    const savedDiff = localStorage.getItem(STORAGE_KEYS.DIFFICULTY);
    this.difficultyId = DIFFICULTIES.some((d) => d.id === savedDiff) ? savedDiff : DEFAULT_DIFFICULTY;
    this.records = this._loadRecords();

    this.player = new Player();
    this.bullets = new BulletPool(220);
    this.enemyShots = new BulletPool(60);
    this.shells = new ShellPool(110);
    this.particles = new ParticlePool(340);
    this.texts = new FloatingTextPool(48);
    this.comics = new ComicFXPool(36);
    this.hitStopTimer = 0;

    this.enemies = [];
    this.koBodies = [];
    this.pickups = [];

    this.mode = 'menu';
    this.time = 0;
    this.lastFrameTs = 0;
    this.rafId = null;

    this.score = 0;
    this.highScore = this.records[this.difficultyId].best;
    this.kills = 0;
    this.mods = emptyMods();
    this.upgradeChoices = [];
    this.worldAmmoTimer = 0;
    this.levelInfo = levelForWave(1);
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.waveEnemiesRemaining = 0;
    this.spawnTimer = 0;
    this.waveClearDelay = 0;

    this._hudSyncTimer = 0;
    this._applyQualityTier(this.qualityTier, false);
    this._setupAttractDemo();
  }

  _loadRecords() {
    let data = {};
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECORDS) || '{}') || {}; } catch (_) { data = {}; }
    const out = {};
    for (const d of DIFFICULTIES) {
      const r = data[d.id] || {};
      out[d.id] = { best: Number(r.best) || 0, bestWave: Number(r.bestWave) || 0 };
    }
    // Carry the old single high score over to NORMAL.
    const legacy = Number(localStorage.getItem(STORAGE_KEYS.HIGH_SCORE) || 0);
    if (legacy > out.normal.best) out.normal.best = legacy;
    return out;
  }

  _saveRecords() {
    const rec = this.records[this.difficultyId];
    if (this.score > rec.best) rec.best = this.score;
    if (this.wave > rec.bestWave) rec.bestWave = this.wave;
    this.highScore = rec.best;
    try { localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(this.records)); } catch (_) {}
  }

  setDifficulty(id) {
    if (!DIFFICULTIES.some((d) => d.id === id)) return;
    this.difficultyId = id;
    this.highScore = this.records[id].best;
    try { localStorage.setItem(STORAGE_KEYS.DIFFICULTY, id); } catch (_) {}
  }

  get difficulty() {
    return getDifficulty(this.difficultyId);
  }

  setQualityPreference(pref) {
    if (!['auto', 'low', 'medium', 'high'].includes(pref)) return;
    this.qualityPref = pref;
    try { localStorage.setItem(STORAGE_KEYS.QUALITY_MODE, pref); } catch (_) {}
    this.qualityMonitor.reset();
    const targetTier = pref === 'auto' ? this.deviceQualityInfo.tier : pref;
    this._applyQualityTier(targetTier, true);
  }

  _applyQualityTier(tier, notify = true) {
    const preset = QUALITY_PRESETS[tier] || QUALITY_PRESETS.medium;
    this.qualityTier = preset.id;
    this.particles.densityScale = preset.particleScale;
    this.renderer.setQuality(preset, this.camera);
    this.renderer3d.setQuality(preset);
    if (notify && this.ui && typeof this.ui.onQualityChange === 'function') {
      this.ui.onQualityChange({
        pref: this.qualityPref,
        tier: this.qualityTier,
        preset,
        detected: this.deviceQualityInfo,
      });
    }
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
    this.player.giveWeapon('katana');
    this.world.resetLayout(0, LEVELS[0].ground);
    this.enemies = [];
    this.koBodies = [];
    this.pickups = [];
    this.bullets.clear();
    this.enemyShots.clear();
    this.shells.clear();
    this.particles.clear();
    this.texts.clear();
    this.comics.clear();

    // Showcase Vitto surrounded by the Lucone crews.
    const variants = ['classic', 'chef', 'biker', 'samurai', 'master', 'vip', 'tracksuit', 'titan', 'boss', 'enforcer'];
    for (let i = 0; i < variants.length; i++) {
      const ang = (i / variants.length) * Math.PI * 2;
      const dist = variants[i] === 'boss' ? 315 : 255 + (i % 2) * 70;
      const e = new Enemy(variants[i], this.player.x + Math.cos(ang) * dist, this.player.y + Math.sin(ang) * dist, {});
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
    this.mods = emptyMods();
    this.player.reset(this.mods); // Starts with Tier 1: BASEBALL BAT!
    this.player.difficultyId = this.difficultyId;
    this.player.aimAngle = -Math.PI * 0.5;
    this.player.targetAimAngle = -Math.PI * 0.5;
    this.input.tpsYaw = -Math.PI * 0.5;
    this.input.setPlaying(true);
    this.input.resetAll();
    this.world.resetLayout(0, LEVELS[0].ground);
    this.bullets.clear();
    this.enemyShots.clear();
    this.shells.clear();
    this.particles.clear();
    this.texts.clear();
    this.comics.clear();
    this.hitStopTimer = 0;
    this.enemies = [];
    this.koBodies = [];
    this.pickups = [];

    this.score = 0;
    this.highScore = this.records[this.difficultyId].best;
    this.kills = 0;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.waveClearDelay = 0;
    this.worldAmmoTimer = worldAmmoInterval(this.difficultyId);
    this.upgradeChoices = [];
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

  _checkWeaponUpgrade(forceByWave = false) {
    let upgradedTo = null;
    const p = this.player;
    if (!p.hasWeapon('katana') && (this.kills >= WEAPONS.katana.unlockKills || (forceByWave && this.wave >= 2))) {
      p.giveWeapon('katana', p.weapon.kind === 'melee');
      upgradedTo = WEAPONS.katana;
    } else if (!p.hasWeapon('ak47') && (this.kills >= WEAPONS.ak47.unlockKills || (forceByWave && this.wave >= 3))) {
      p.giveWeapon('ak47');
      upgradedTo = WEAPONS.ak47;
    }

    if (upgradedTo) {
      this._announceWeapon(upgradedTo, upgradedTo.id === 'katana' ? 'RAZOR WIDE SLASH UNLOCKED' : 'LIMITED AMMO: PICK UP AMMO BOXES TO KEEP FIRING');
    }
  }

  _announceWeapon(w, sub) {
    this.audio.playWeaponUpgrade();
    this.particles.spawnRing(this.player.x, this.player.y, 130, '#38bdf8', 0.45);
    this.particles.burst(this.player.x, this.player.y, 20, '#facc15', 110, 290, 3.5, 7, 0.40);
    this.texts.spawn(this.player.x, this.player.y - 52, `${w.name} UNLOCKED!`, '#38bdf8', 20, 1.35);
    this.ui.onWaveBanner(`NEW WEAPON: ${w.name}!`, sub || `${w.magSize}-ROUND MAG • KEY ${w.slot}`, true);
    this._syncHud(true);
  }

  _beginWave(waveNum) {
    this.wave = waveNum;
    const info = levelForWave(waveNum);
    const prevLevel = this.levelInfo;
    this.levelInfo = info;
    const lvl = info.level;

    // New district: rebuild the arena, recentre the player, hand out the level's supply drop.
    if (info.isFirstWaveOfLevel && waveNum > 1) {
      const changedLayout = !prevLevel || prevLevel.layout !== info.layout || prevLevel.levelNumber !== info.levelNumber;
      if (changedLayout) {
        this.world.resetLayout(info.layout, lvl.ground);
        this.player.x = WORLD.WIDTH * 0.5;
        this.player.y = WORLD.HEIGHT * 0.5;
        this.player.vx = 0;
        this.player.vy = 0;
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        this.koBodies = [];
        this.pickups = this.pickups.filter((pk) => this.world.isPointClear(pk.x, pk.y, 16));
      }
      if (!info.endless && lvl.unlock && !this.player.hasWeapon(lvl.unlock)) {
        this.pickups.push(new Pickup('weapon', this.player.x + 150, this.player.y - 40, { weaponId: lvl.unlock, life: 45 }));
      }
    }

    this._checkWeaponUpgrade(true);

    const isBossWave = info.isBossWave;
    this.waveEnemiesRemaining = waveEnemyCount(waveNum, this.difficultyId);
    this.spawnTimer = 0.45;
    this.audio.playWaveStart(isBossWave);

    const levelTag = info.endless ? `OVERTIME ${info.levelNumber - LEVELS.length}` : `LEVEL ${info.levelNumber}`;
    let title;
    let sub;
    if (info.isFirstWaveOfLevel) {
      title = `${levelTag}: ${info.endless ? 'NO WAY OUT' : lvl.name}`;
      sub = waveNum === 1 ? 'VITTO WITH BASEBALL BAT — KO 8 FOR KATANA!' : (info.endless ? 'Endless waves, everything gets tougher' : lvl.sub);
    } else if (isBossWave) {
      const bossName = ENEMY_TYPES[lvl.boss].name.toUpperCase();
      title = `${levelTag} • BOSS WAVE`;
      sub = `${bossName} INCOMING!`;
    } else {
      title = `${levelTag} • WAVE ${info.waveInLevel}/3`;
      sub = 'GIANT LUCONE HORDE APPROACHING';
    }
    this.ui.onWaveBanner(title, sub, isBossWave || info.isFirstWaveOfLevel);

    if (isBossWave) {
      const boss = this._spawnEnemy(lvl.boss, null, lvl.boss !== 'boss');
      boss.isLevelBoss = true;
      if (info.levelNumber >= 6) {
        // Late districts bring an escort titan.
        this._spawnEnemy('titan');
        this.waveEnemiesRemaining = Math.max(1, this.waveEnemiesRemaining - 1);
      }
    }

    if (this.player.ownedGuns().length) this._spawnWorldAmmo();
  }

  _pickEnemyTypeForWave() {
    const info = this.levelInfo || levelForWave(this.wave);
    const pool = enemyPoolForLevel(info.endless ? LEVELS.length - 1 : info.levelIndex);
    const fresh = info.endless ? [] : info.level.newEnemies;
    const weights = {};
    for (const t of pool) {
      let w = BASE_SPAWN_WEIGHT[t] || 12;
      if (t === 'classic') w = Math.max(8, 36 - this.wave * 2);
      if (fresh.includes(t)) w *= 1.6; // the district's new crew shows up a lot
      weights[t] = w;
    }
    let total = 0;
    for (const k in weights) total += weights[k];
    let r = Math.random() * total;
    for (const k in weights) {
      r -= weights[k];
      if (r <= 0) return k;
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

      if (Math.hypot(x - this.player.x, y - this.player.y) < 320) continue;
      if (this.world.isPointClear(x, y, radius)) {
        return { x, y };
      }
    }
    const fallbackX = this.player.x < WORLD.WIDTH * 0.5 ? WORLD.WIDTH - 240 : 240;
    const fallbackY = this.player.y < WORLD.HEIGHT * 0.5 ? WORLD.HEIGHT - 240 : 240;
    return { x: fallbackX, y: fallbackY };
  }

  _spawnEnemy(typeKey, forcedPoint = null, forceElite = false) {
    const cfg = ENEMY_TYPES[typeKey];
    const elite = forceElite || (!cfg.isBoss && Math.random() < eliteChance(this.wave, this.difficultyId));
    const pt = forcedPoint || this._findOffscreenSpawnPoint(cfg.radius * (elite ? 1.15 : 1));
    const enemy = new Enemy(typeKey, pt.x, pt.y, { wave: this.wave, difficultyId: this.difficultyId, elite });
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

  _dropContext(source) {
    const p = this.player;
    const guns = p.ownedGuns();
    let lowAmmoGun = null;
    for (const id of guns) {
      if (p.totalAmmo(id) <= WEAPONS[id].magSize) { lowAmmoGun = id; break; }
    }
    const locked = WEAPON_ORDER.filter((id) => isGun(id) && !p.hasWeapon(id) && id !== 'ak47');
    return {
      source,
      difficultyId: this.difficultyId,
      hpRatio: p.hp / p.maxHp,
      ownedGuns: guns,
      lowAmmoGun,
      lockedGuns: locked,
      ammoFind: this.mods.ammoFind,
    };
  }

  _spawnDrop(drop, x, y) {
    if (!drop) return;
    this.pickups.push(new Pickup(drop.type, x, y, { weaponId: drop.weaponId || null }));
  }

  _maybeDropPickup(enemy) {
    let source = 'enemy';
    if (enemy.cfg.isBoss || enemy.isLevelBoss) source = 'boss';
    else if (enemy.elite) source = 'elite';
    else if (enemy.type === 'vip' || enemy.type === 'titan' || enemy.type === 'riot' || enemy.type === 'medic') source = 'heavy';
    this._spawnDrop(rollDrop(this._dropContext(source)), enemy.x, enemy.y);
    // Bosses always leave an ammo box too when you carry guns.
    if (source === 'boss' && this.player.ownedGuns().length) {
      this.pickups.push(new Pickup('ammo', enemy.x + 50, enemy.y, { weaponId: pickAmmoWeapon(this._dropContext('boss')) }));
    }
  }

  /** Ammo caches lying around the level: found by exploring, not just by killing. */
  _spawnWorldAmmo() {
    const existing = this.pickups.filter((pk) => pk.worldCache).length;
    if (existing >= 3) return;
    for (let attempt = 0; attempt < 24; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 260 + Math.random() * 560;
      const x = this.player.x + Math.cos(ang) * dist;
      const y = this.player.y + Math.sin(ang) * dist;
      if (!this.world.isPointClear(x, y, 30)) continue;
      const weaponId = pickAmmoWeapon(this._dropContext('prop'));
      this.pickups.push(new Pickup('ammo', x, y, { weaponId, life: 30, worldCache: true }));
      return;
    }
  }

  _loop(ts) {
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    const rawDt = (ts - this.lastFrameTs) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    if (this.mode === 'playing' && this.qualityPref === 'auto') {
      const nextTier = this.qualityMonitor.sample(rawDt, this.qualityTier);
      if (nextTier && nextTier !== this.qualityTier) {
        this._applyQualityTier(nextTier, true);
      }
    }
    this.lastFrameTs = ts;
    this.time += dt;

    if (this.mode === 'menu') {
      this._updateAttract(dt);
    } else if (this.mode === 'playing') {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= dt;
        this.comics.update(dt * 0.45);
      } else {
        this._updatePlaying(dt);
      }
    }

    const renderState = {
      mode: this.mode,
      enemyShots: this.enemyShots,
      ammoTarget: this._nearestAmmo(),
      player: this.player,
      enemies: this.enemies,
      koBodies: this.koBodies,
      pickups: this.pickups,
      bullets: this.bullets,
      shells: this.shells,
      particles: this.particles,
      texts: this.texts,
      comics: this.comics,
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
    // Cycle preview weapon every 3.5s on the Start Screen!
    const previewCycle = ['bat', 'katana', 'ak47'][Math.floor(t / 3.5) % 3];
    if (this.player.weaponId !== previewCycle) this.player.weaponId = previewCycle;

    this.player.x = cx + Math.cos(t * 0.55) * 110;
    this.player.y = cy + Math.sin(t * 0.55) * 85;
    this.player.moveSpeed = 190;
    this.player.runPhase += dt * 4.5;
    this.player.aimAngle = t * 1.05;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const orbit = t * 0.42 + (i / this.enemies.length) * Math.PI * 2;
      const dist = e.type === 'boss' ? 295 : 235 + Math.sin(t * 1.4 + i) * 40;
      e.x = cx + Math.cos(orbit) * dist;
      e.y = cy + Math.sin(orbit) * dist;
      e.angle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      e.runPhase += dt * 5.2;
    }

    this.camera.update(dt, this.player.x, this.player.y, this.player.aimAngle, 20);
  }

  _updatePlaying(dt) {
    const addShake = (amt) => this.camera.addShake(amt);
    const onKO = (e, idx, dx, dy, shakeFn) => this._handleEnemyKO(e, idx, dx, dy, shakeFn);
    const onObsHit = (ob, dmg, shakeFn) => this._hitObstacle(ob, dmg, shakeFn);

    this.world.update(dt);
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
      this.enemies,
      onKO,
      onObsHit
    );

    this._drainPlayerEvents();

    const maxConcurrent = maxConcurrentEnemies(this.wave, this.difficultyId);
    if (this.waveEnemiesRemaining > 0 && this.enemies.length < maxConcurrent) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnPackOrUnit();
        const baseInterval = Math.max(0.3, 1.18 - this.wave * 0.05) / Math.min(1.25, this.difficulty.count);
        this.spawnTimer = baseInterval * (0.75 + Math.random() * 0.5);
      }
    } else if (this.waveEnemiesRemaining <= 0 && this.enemies.length === 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 1.45) {
        this.waveClearDelay = 0;
        this._openUpgradeScreen();
        return;
      }
    }

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    if (this.player.ownedGuns().length) {
      this.worldAmmoTimer -= dt;
      if (this.worldAmmoTimer <= 0) {
        this.worldAmmoTimer = worldAmmoInterval(this.difficultyId);
        this._spawnWorldAmmo();
      }
    }

    this._updateBullets(dt, addShake);

    // Slow-mo power-up: the Lucone (and their bottles) move at under half speed.
    const enemyDt = this.player.buffs.slowmo > 0 ? dt * 0.42 : dt;
    const hooks = this._enemyHooks || (this._enemyHooks = {
      enemyShot: (x, y, ang, speed, dmg) => {
        this.enemyShots.spawn(x, y, ang, speed, dmg, 220, 0, false, { life: 1.6, tracer: 'bottle' });
      },
      explode: (e) => this._explodeBomber(e, true, addShake),
      heal: (e) => {
        this.texts.spawn(e.x, e.y - 60, 'HEAL!', '#22c55e', 15, 0.7);
      },
    });
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].update(enemyDt, this.player, this.enemies, this.world, this.audio, this.particles, addShake, hooks);
    }
    // Enemies that died outside a direct hit (burning, self-detonated firecrackers).
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp > 0) continue;
      if (e.selfDestruct) {
        this.enemies.splice(i, 1);
      } else {
        this._handleEnemyKO(e, i, 0, -1, addShake);
      }
    }
    this._updateEnemyShots(enemyDt, addShake);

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
      const reach = this.player.buffs.magnet > 0 ? PLAYER_CFG.MAGNET_REACH : PLAYER_CFG.PICKUP_REACH * (1 + this.mods.reachBonus);
      if (dist < reach && dist > 1) {
        const pull = this.player.buffs.magnet > 0 ? 520 : 260;
        pk.x += (dx / dist) * pull * dt;
        pk.y += (dy / dist) * pull * dt;
      }
      if (dist < this.player.radius + pk.radius + 6) {
        if (this._collectPickup(pk) !== false) this.pickups.splice(i, 1);
      }
    }

    this.shells.update(dt);
    this.particles.update(dt);
    this.texts.update(dt);
    this.comics.update(dt);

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
        if (b.splash) this._splashBlast(b.x, b.y, b.splash, addShake);
        b.active = false;
        continue;
      }

      const obsHit = this.world.bulletHitsObstacle(b.x, b.y, 3);
      if (obsHit) {
        if (b.splash) {
          this._splashBlast(b.prevX, b.prevY, b.splash, addShake);
          b.active = false;
          continue;
        }
        if (b.tracer === 'flame') {
          if (obsHit.destructible && Math.random() < 0.25) this._hitObstacle(obsHit, b.damage * 2, addShake);
          b.active = false;
          continue;
        }
        if (obsHit.destructible) {
          this._hitObstacle(obsHit, b.damage, addShake);
        } else {
          const sparkColor = obsHit.kind === 'crate' ? '#d97706' : '#fde047';
          this.particles.burst(b.x, b.y, 5, sparkColor, 70, 210, 2, 4, 0.22);
        }
        b.active = false;
        continue;
      }

      const bDirX = Math.cos(b.angle);
      const bDirY = Math.sin(b.angle);
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (!e || b.hitIds.has(e.id)) continue;

        const hitR = e.radius + 7;
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        const midX = (b.x + b.prevX) * 0.5;
        const midY = (b.y + b.prevY) * 0.5;
        const mdx = e.x - midX;
        const mdy = e.y - midY;

        if (dx * dx + dy * dy <= hitR * hitR || mdx * mdx + mdy * mdy <= hitR * hitR) {
          b.hitIds.add(e.id);
          if (b.splash) {
            this._splashBlast(b.x, b.y, b.splash, addShake);
            b.active = false;
            break;
          }
          if (b.burn) e.ignite(b.burn.time, b.burn.dps);
          const killed = e.takeDamage(b.damage, bDirX, bDirY, b.knockback);
          if (b.tracer !== 'flame') {
            this.particles.burst(b.x, b.y, 5, b.crit ? '#f472b6' : (b.pierce > 0 ? '#22d3ee' : '#fde047'), 90, 240, 2.5, 5, 0.22);
          }
          if (b.crit && Math.random() < 0.5) this.texts.spawn(e.x, e.y - 50, 'CRIT!', '#f472b6', 14, 0.5);

          if (killed) {
            this._handleEnemyKO(e, j, bDirX, bDirY, addShake);
          } else {
            this.audio.playHit(e.cfg.isBoss || e.type === 'vip' || e.type === 'titan');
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

  _updateEnemyShots(dt, addShake) {
    const p = this.player;
    for (const b of this.enemyShots.items) {
      if (!b.active) continue;
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.spin += dt * 14;
      const ob = this.world.bulletHitsObstacle(b.x, b.y, 4);
      if (b.life <= 0 || ob) {
        this.particles.burst(b.x, b.y, 6, '#86efac', 60, 180, 2, 4, 0.25);
        b.active = false;
        continue;
      }
      if (Math.hypot(p.x - b.x, p.y - b.y) < p.radius + 10) {
        const ang = Math.atan2(b.vy, b.vx);
        p.takeDamage(b.damage, Math.cos(ang) * 220, Math.sin(ang) * 220, this.audio, this.particles, addShake);
        this.audio.playGlassBreak();
        this.particles.burst(b.x, b.y, 10, '#86efac', 80, 220, 2, 5, 0.3);
        b.active = false;
      }
    }
  }

  /** Generic blast: grenades, the BOMB power-up, firecrackers. */
  _blast(x, y, radius, damage, knockback, addShake, opts = {}) {
    this.particles.spawnRing(x, y, radius, opts.color || '#f97316', 0.45);
    this.particles.burst(x, y, 22, opts.color2 || '#fb923c', 140, 380, 4, 9, 0.4);
    addShake(opts.shake || 10);
    this.audio.playBarrelExplosion();
    for (let j = this.enemies.length - 1; j >= 0; j--) {
      const e = this.enemies[j];
      if (!e || e === opts.skip) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + e.radius) continue;
      const nx = dist > 0.01 ? dx / dist : 1;
      const ny = dist > 0.01 ? dy / dist : 0;
      const falloff = 1 - Math.min(0.6, dist / (radius + e.radius));
      const killed = e.takeDamage(damage * falloff * (opts.enemyMult ?? 1), nx, ny, knockback * falloff);
      if (killed && !opts.deferKills) this._handleEnemyKO(e, j, nx, ny, addShake);
    }
    if (opts.hurtPlayer) {
      const p = this.player;
      const pd = Math.hypot(p.x - x, p.y - y);
      if (pd < radius + p.radius * 0.5) {
        const nx = (p.x - x) / (pd || 1);
        const ny = (p.y - y) / (pd || 1);
        p.takeDamage(opts.playerDamage, nx * 420, ny * 420, this.audio, this.particles, addShake);
      }
    }
    if (opts.breakProps !== false) {
      const nearby = this.world.obstacles.filter((o) => o.destructible && Math.hypot(o.x - x, o.y - y) < radius * 0.8);
      for (const o of nearby) this._hitObstacle(o, damage * 0.6, addShake);
    }
  }

  _splashBlast(x, y, splash, addShake) {
    this._blast(x, y, splash.radius, splash.damage, splash.knockback, addShake, { color: '#facc15', shake: 8 });
    this.comics.spawn({ x, y: y - 20, kind: 'break', word: 'BOOM!', subText: '', fill: '#f97316', inner: '#fde047', accent: '#ef4444', spikes: 12, radius: 46, maxLife: 0.6 });
  }

  _explodeBomber(e, selfDetonated, addShake) {
    // Self-detonation hurts Vitto; a firecracker you knock out first only hurts other Lucone.
    // Kills are deferred so the enemy list is never spliced while enemies are updating.
    this._blast(e.x, e.y, e.cfg.blastRadius, e.damage * 2.2, 460, addShake, {
      skip: e, hurtPlayer: selfDetonated, playerDamage: e.damage, color: '#ef4444', color2: '#fde047', shake: 12, enemyMult: 1, deferKills: selfDetonated,
    });
    this.comics.spawn({ x: e.x, y: e.y - 30, kind: 'break', word: 'BANG!!', subText: '', fill: '#ef4444', inner: '#fde047', accent: '#f97316', spikes: 13, radius: 54, maxLife: 0.7 });
  }

  _drainPlayerEvents() {
    const p = this.player;
    while (p.events.length) {
      const ev = p.events.shift();
      const w = WEAPONS[ev.weaponId];
      if (ev.type === 'empty') {
        this.texts.spawn(p.x, p.y - 64, `${w.shortName} EMPTY!`, '#fb7185', 18, 1.2);
        this.texts.spawn(p.x, p.y - 40, 'FIND AMMO BOXES', '#facc15', 13, 1.4);
        this.audio.playReloadStart();
      } else if (ev.type === 'noammo') {
        this.texts.spawn(p.x, p.y - 56, `NO ${w.shortName} AMMO`, '#fb7185', 15, 0.9);
      }
    }
  }

  _nearestAmmo() {
    let best = null;
    let bd = Infinity;
    for (const pk of this.pickups) {
      if (pk.type !== 'ammo' && pk.type !== 'weapon') continue;
      const d = Math.hypot(pk.x - this.player.x, pk.y - this.player.y);
      if (d < bd) { bd = d; best = pk; }
    }
    return best;
  }

  // ---- Between-wave upgrades ----
  _openUpgradeScreen() {
    this.upgradeChoices = rollUpgradeChoices(this.mods);
    if (!this.upgradeChoices.length) {
      this._beginWave(this.wave + 1);
      return;
    }
    this.mode = 'upgrade';
    this.input.setPlaying(false);
    this.input.resetAll();
    this._syncHud(true);
    const info = levelForWave(this.wave);
    this.ui.onUpgradeChoices(this.upgradeChoices, this.mods, {
      clearedWave: this.wave,
      levelCleared: info.isBossWave,
      levelName: info.endless ? 'OVERTIME' : info.level.name,
      nextLevel: info.isBossWave ? levelForWave(this.wave + 1) : null,
    });
    this.ui.onStateChange(this.mode);
  }

  chooseUpgrade(id) {
    if (this.mode !== 'upgrade') return;
    if (!this.upgradeChoices.some((u) => u.id === id)) return;
    const before = this.mods.maxHpBonus;
    applyUpgrade(this.mods, id);
    const p = this.player;
    if (this.mods.maxHpBonus > before) {
      const gain = this.mods.maxHpBonus - before;
      p.maxHp += gain;
      p.hp = Math.min(p.maxHp, p.hp + gain);
    }
    // Bigger magazines / pouches take effect on the next reload; caps grow right away.
    this.upgradeChoices = [];
    this.mode = 'playing';
    this.input.setPlaying(true);
    this.lastFrameTs = performance.now();
    this.ui.onStateChange(this.mode);
    this._beginWave(this.wave + 1);
    this._syncHud(true);
  }

  _hitObstacle(ob, damage, addShake) {
    if (!ob || !ob.destructible) return;
    const broke = this.world.damageObstacle(ob, damage);
    this.particles.burstDebris(ob.x, ob.y, broke ? 16 : 4, ob.debrisColors, 100, broke ? 340 : 180);

    if (!broke) {
      this.audio.playHit(ob.kind === 'barrel');
      addShake(1.8);
      return;
    }

    this.score += ob.scoreBonus;
    if (this.score > this.highScore) this.highScore = this.score;

    if (ob.explosive) {
      this.audio.playBarrelExplosion();
      addShake(15);
      this.hitStopTimer = 0.028;
      this.particles.spawnRing(ob.x, ob.y, 195, '#f97316', 0.45);
      this.particles.spawnRing(ob.x, ob.y, 120, '#fde047', 0.30);
      this.particles.burst(ob.x, ob.y, 26, '#fb923c', 140, 400, 4, 9, 0.42);
      this.comics.spawn({
        x: ob.x,
        y: ob.y - 26,
        kind: 'break',
        word: 'KABOOM!!',
        subText: `+${ob.scoreBonus}`,
        fill: '#ef4444',
        inner: '#fde047',
        accent: '#f97316',
        spikes: 14,
        radius: 64,
        maxLife: 0.95,
      });

      const blastR = 195;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (!e) continue;
        const dx = e.x - ob.x;
        const dy = e.y - ob.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= blastR + e.radius) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : 0;
          const falloff = 1 - Math.min(0.6, dist / (blastR + e.radius));
          const killed = e.takeDamage(185 * falloff, nx, ny, 560 * falloff);
          if (killed) this._handleEnemyKO(e, j, nx, ny, addShake);
        }
      }
      const nearby = this.world.obstacles.filter((other) => other.destructible && Math.hypot(other.x - ob.x, other.y - ob.y) < blastR * 0.85);
      for (const other of nearby) {
        this._hitObstacle(other, 95, addShake);
      }
    } else {
      if (ob.kind === 'table') this.audio.playGlassBreak();
      else this.audio.playWoodBreak();
      addShake(4.8);
      const fillCol = ob.kind === 'table' ? '#38bdf8' : (ob.kind === 'planter' ? '#4ade80' : '#f59e0b');
      const innerCol = ob.kind === 'table' ? '#e0f2fe' : (ob.kind === 'planter' ? '#dcfce7' : '#fef3c7');
      this.comics.spawn({
        x: ob.x,
        y: ob.y - 22,
        kind: 'break',
        word: ob.comicWord,
        subText: `+${ob.scoreBonus}`,
        fill: fillCol,
        inner: innerCol,
        accent: fillCol,
        spikes: 10,
        radius: 44,
        maxLife: 0.72,
      });
    }

    if (Math.random() < ob.dropChance / 0.40) {
      this._spawnDrop(rollDrop(this._dropContext('prop')), ob.x, ob.y);
    }
  }

  _handleEnemyKO(e, index, dirX, dirY, addShake) {
    // Look the enemy up again: chain explosions can reshuffle the list mid-loop.
    const idx = this.enemies[index] === e ? index : this.enemies.indexOf(e);
    if (idx < 0) return;
    this.enemies.splice(idx, 1);
    this.kills += 1;

    this.combo = Math.min(12, this.comboTimer > 0 ? this.combo + 1 : 1);
    this.comboTimer = 3.2;

    const gained = Math.round(e.scoreValue * (1 + (this.combo - 1) * 0.2));
    this.score += gained;
    if (this.score > this.highScore) this.highScore = this.score;
    if (this.mods.lifesteal > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.mods.lifesteal);
    if (e.type === 'bomber' && !e.selfDestruct) this._explodeBomber(e, false, addShake);

    this.koBodies.push({
      sheet: e.cfg.sheet,
      x: e.x,
      y: e.y,
      vx: dirX * (e.cfg.isBoss ? 190 : 300),
      vy: dirY * (e.cfg.isBoss ? 190 : 300),
      angle: e.angle,
      spin: 0,
      vspin: (Math.random() > 0.5 ? 1 : -1) * (e.cfg.isBoss ? 3.0 : 5.5),
      drawSize: e.cfg.drawSize * e.drawScale,
      tint: e.cfg.tint || null,
      life: e.cfg.isBoss ? 2.5 : 1.5,
    });
    if (this.koBodies.length > 26) this.koBodies.shift();

    this.audio.playKO(e.cfg.isBoss);
    addShake(e.cfg.isBoss ? 15 : 4.6);
    this.particles.burst(e.x, e.y, e.cfg.isBoss ? 28 : 12, e.cfg.accent, 110, 320, 3.5, 7, 0.36);

    const wId = this.player.weaponId;
    const batWords = ['BONK!', 'WHACK!', 'POW!', 'HOMERUN!'];
    const katWords = ['SLASH!', 'SHING!', 'SLICED!', 'ZAP!'];
    const gunWords = ['BLAM!', 'BOOM!', 'BAM!', 'K.O.!'];
    const pickWord = (arr) => arr[Math.floor(Math.random() * arr.length)];

    if (e.cfg.isBoss) {
      this.hitStopTimer = 0.045;
      this.particles.spawnRing(e.x, e.y, 195, '#2dd4bf', 0.50);
      this.comics.spawn({
        x: e.x,
        y: e.y - 42,
        kind: 'ko',
        word: 'MEGA K.O.!!',
        subText: `${e.cfg.name} +${gained}`,
        fill: '#2dd4bf',
        inner: '#ccfbf1',
        accent: '#0d9488',
        spikes: 15,
        radius: 74,
        maxLife: 1.25,
      });
    } else if (e.type === 'titan') {
      this.hitStopTimer = 0.025;
      this.particles.spawnRing(e.x, e.y, 130, '#c084fc', 0.40);
      this.comics.spawn({
        x: e.x,
        y: e.y - 34,
        kind: 'ko',
        word: 'CRUSHED!',
        subText: `+${gained}${this.combo >= 2 ? ` x${this.combo}` : ''}`,
        fill: '#a855f7',
        inner: '#f3e8ff',
        accent: '#facc15',
        spikes: 13,
        radius: 60,
        maxLife: 0.98,
      });
    } else {
      const word = wId === 'bat' ? pickWord(batWords) : (wId === 'katana' ? pickWord(katWords) : (wId === 'flamer' ? 'TOASTED!' : pickWord(gunWords)));
      const fill = wId === 'katana' ? '#22d3ee' : (this.combo >= 4 ? '#f97316' : '#facc15');
      const inner = wId === 'katana' ? '#e0f2fe' : '#fef9c3';
      const accent = wId === 'katana' ? '#0284c7' : '#ef4444';
      this.comics.spawn({
        x: e.x,
        y: e.y - 28,
        kind: 'ko',
        word,
        subText: `+${gained}${this.combo >= 2 ? ` x${this.combo}` : ''}`,
        fill,
        inner,
        accent,
        spikes: this.combo >= 4 ? 13 : 10,
        radius: this.combo >= 5 ? 54 : 46,
        maxLife: 0.80,
      });
    }

    this._maybeDropPickup(e);
    this._checkWeaponUpgrade(false);
  }

  _collectPickup(pk) {
    const p = this.player;
    // A weapon or ammo box for a full gun is left on the ground.
    if (pk.type === 'ammo' && pk.weaponId && p.hasWeapon(pk.weaponId)) {
      const before = p.reserves[pk.weaponId] || 0;
      const amount = ammoPickupAmount(pk.weaponId, this.difficultyId, this.mods);
      const added = p.addAmmo(pk.weaponId, amount);
      if (added <= 0 && before > 0) return false;
    }

    this.audio.playPickup();
    this.particles.burst(pk.x, pk.y, 16, pk.cfg.color, 90, 250, 3, 6.5, 0.34);
    this.particles.spawnRing(pk.x, pk.y, 74, pk.cfg.color, 0.34);

    const w = pk.weaponId ? WEAPONS[pk.weaponId] : null;
    const comicPick = {
      medkit: { word: '+35 HP!', sub: 'HEALED ♥', fill: '#f43f5e', inner: '#ffe4e6' },
      overdrive: { word: 'OVERDRIVE!!', sub: 'MAX SPEED FIRE ⚡', fill: '#f97316', inner: '#ffedd5' },
      piercing: { word: 'POWER UP!!', sub: 'PIERCING FORCE ✦', fill: '#06b6d4', inner: '#cffafe' },
      speed: { word: 'ZOOM!!', sub: 'TURBO BOOST 💨', fill: '#22c55e', inner: '#dcfce7' },
      shield: { word: 'SHIELD!!', sub: `ABSORBS ${PLAYER_CFG.SHIELD_HP} DMG`, fill: '#3b82f6', inner: '#dbeafe' },
      magnet: { word: 'MAGNET!!', sub: 'PICKUPS FLY TO YOU', fill: '#d946ef', inner: '#fae8ff' },
      double: { word: 'x2 DAMAGE!!', sub: 'HIT TWICE AS HARD', fill: '#ef4444', inner: '#fee2e2' },
      slowmo: { word: 'SLOW-MO!!', sub: 'LUCONE IN SLOW MOTION', fill: '#6366f1', inner: '#e0e7ff' },
      bomb: { word: 'KABOOM!!', sub: 'AREA BLAST', fill: '#ef4444', inner: '#fde047' },
      ammo: { word: w ? `+${w.shortName} AMMO` : '+AMMO', sub: w && !p.hasWeapon(w.id) ? 'STORED FOR LATER' : 'RESERVE REFILLED', fill: '#ca8a04', inner: '#fef9c3' },
      weapon: { word: w ? `${w.shortName}!!` : 'NEW GUN!!', sub: w ? `KEY ${w.slot}` : '', fill: '#0ea5e9', inner: '#e0f2fe' },
    }[pk.type] || { word: pk.cfg.label, sub: '', fill: pk.cfg.color, inner: '#ffffff' };

    this.comics.spawn({
      x: p.x,
      y: p.y - 46,
      kind: 'pickup',
      word: comicPick.word,
      subText: comicPick.sub,
      fill: comicPick.fill,
      inner: comicPick.inner,
      accent: comicPick.fill,
      radius: 46,
      maxLife: 0.96,
    });

    const dur = (type) => powerupDuration(type, this.mods);
    switch (pk.type) {
      case 'medkit': p.hp = Math.min(p.maxHp, p.hp + 35); break;
      case 'overdrive':
        p.buffs.overdrive = dur('overdrive');
        p.instantReload();
        break;
      case 'piercing': p.buffs.piercing = dur('piercing'); break;
      case 'speed': p.buffs.speed = dur('speed'); break;
      case 'shield':
        p.buffs.shield = dur('shield');
        p.shieldHp = PLAYER_CFG.SHIELD_HP;
        break;
      case 'magnet': p.buffs.magnet = dur('magnet'); break;
      case 'double': p.buffs.double = dur('double'); break;
      case 'slowmo': p.buffs.slowmo = dur('slowmo'); break;
      case 'bomb':
        this._blast(p.x, p.y, 340, 260 * p.damageMult('gun'), 700, (a) => this.camera.addShake(a), { color: '#fb923c', shake: 16 });
        break;
      case 'ammo':
        if (pk.weaponId && !p.hasWeapon(pk.weaponId)) {
          // Ammo for a gun you do not have yet is kept for when you find it.
          p.addAmmo(pk.weaponId, ammoPickupAmount(pk.weaponId, this.difficultyId, this.mods));
        }
        break;
      case 'weapon':
        if (w) {
          const isNew = p.giveWeapon(w.id);
          if (isNew) this._announceWeapon(w);
        }
        break;
      default: break;
    }
    this._syncHud(true);
    return true;
  }

  _triggerGameOver() {
    this.mode = 'gameover';
    this.input.setPlaying(false);
    this.input.resetAll();
    this._saveRecords();
    this._syncHud(true);
    const info = levelForWave(this.wave);
    this.ui.onGameOver({
      score: this.score,
      highScore: this.highScore,
      kills: this.kills,
      wave: this.wave,
      level: info.levelNumber,
      levelName: info.endless ? 'OVERTIME' : info.level.name,
      difficulty: this.difficulty.name,
    });
    this.ui.onStateChange(this.mode);
  }

  _syncHud() {
    const boss = this.enemies.find((e) => e.isLevelBoss) || this.enemies.find((e) => e.cfg.isBoss) || null;
    const p = this.player;
    const w = p.weapon;
    const info = this.levelInfo || levelForWave(this.wave);
    let nextUnlock = null;
    if (!p.hasWeapon('katana')) nextUnlock = WEAPONS.katana;
    else if (!p.hasWeapon('ak47')) nextUnlock = WEAPONS.ak47;
    const prevKills = nextUnlock === WEAPONS.ak47 ? WEAPONS.katana.unlockKills : 0;
    this.ui.onHudUpdate({
      hp: p.hp,
      maxHp: p.maxHp,
      shieldHp: p.buffs.shield > 0 ? p.shieldHp : 0,
      weaponId: w.id,
      weaponName: w.name,
      weaponShort: w.shortName,
      weaponKind: w.kind,
      slashStyle: w.slashStyle || null,
      nextWeaponName: nextUnlock ? nextUnlock.shortName : null,
      upgradeProgress: nextUnlock ? Math.min(1, (this.kills - prevKills) / Math.max(1, nextUnlock.unlockKills - prevKills)) : 1,
      killsToNext: nextUnlock ? Math.max(0, nextUnlock.unlockKills - this.kills) : 0,
      ammo: p.ammo,
      reserve: p.reserve,
      magSize: p.magSize,
      reloading: p.reloading,
      reloadProgress: p.reloading ? 1 - Math.max(0, p.reloadTimer / Math.max(0.01, p.reloadDuration)) : 1,
      arsenal: p.owned.map((id) => ({
        id,
        slot: WEAPONS[id].slot,
        short: WEAPONS[id].shortName,
        gun: isGun(id),
        total: isGun(id) ? p.totalAmmo(id) : -1,
        active: id === p.weaponId,
      })),
      dashProgress: 1 - Math.max(0, p.dashCooldown / p.dashCooldownMax),
      score: this.score,
      highScore: this.highScore,
      kills: this.kills,
      wave: this.wave,
      level: info.levelNumber,
      waveInLevel: info.waveInLevel,
      endless: info.endless,
      combo: this.combo,
      buffs: p.buffs,
      difficulty: this.difficulty,
      boss: boss ? { name: boss.cfg.name + (boss.elite && !boss.cfg.isBoss ? ' (ELITE)' : ''), hp: boss.hp, maxHp: boss.maxHp } : null,
    });
  }

  // ---- Debug / test helpers (only exposed with ?debug in the URL) ----
  debugJumpToWave(wave) {
    if (this.mode !== 'playing') this.startGame();
    this.enemies = [];
    this.waveEnemiesRemaining = 0;
    this.kills = Math.max(this.kills, 20);
    this._checkWeaponUpgrade(false);
    this._checkWeaponUpgrade(false);
    this._beginWave(wave);
  }

  debugGiveAll() {
    for (const id of WEAPON_ORDER) this.player.giveWeapon(id, false);
    this._syncHud(true);
  }
}

const BASE_SPAWN_WEIGHT = {
  classic: 30, enforcer: 24, chef: 22, biker: 20, samurai: 18, master: 18, vip: 15, titan: 9,
  tracksuit: 18, sprinter: 16, thrower: 14, bomber: 12, riot: 11, medic: 8,
};
