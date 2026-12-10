/*
 * GRIMM: Cenere e Briciole
 * Soulslike 2D ispirato alle favole oscure dei Fratelli Grimm.
 * Canvas 2D, zero dipendenze. La foresta e' un corridoio verticale con una
 * radura a sud, un'arena a nord e una Capanna di Marzapane oltre la nebbia.
 */
(() => {
  'use strict';

  const C = window.GrimmCore;
  const $ = (id) => document.getElementById(id);
  const clamp = C.clamp;
  const TAU = Math.PI * 2;

  /* ===================================================================== */
  /* 1. CANVAS, UI E DATI                                                  */
  /* ===================================================================== */
  const canvas3d = $('gameCanvas3d');
  const canvas = $('gameCanvas');
  const ctx = canvas.getContext('2d');
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (window.Grimm3D) window.Grimm3D.resize(width, height);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  const ui = {
    hud: $('hud'), titleScreen: $('titleScreen'), btnContinue: $('btnContinue'), btnNewGame: $('btnNewGame'),
    hpBar: $('hpBar'), hpBarGhost: $('hpBarGhost'), hpText: $('hpText'), staminaBar: $('staminaBar'),
    flaskCount: $('flaskCount'), crumbsCount: $('crumbsCount'), hudLevel: $('hudLevel'), zoneBadge: $('zoneBadge'),
    interactPrompt: $('interactPrompt'), bossHud: $('bossHud'), bossName: $('bossName'), bossPhaseTag: $('bossPhaseTag'),
    bossHpBar: $('bossHpBar'), bossHpGhost: $('bossHpGhost'), soulsBanner: $('soulsBanner'),
    soulsBannerText: $('soulsBannerText'), lanternModal: $('lanternModal'), lanternCrumbs: $('lanternCrumbs'),
    lanternLevel: $('lanternLevel'), lanternCost: $('lanternCost'), statVit: $('statVit'), statEnd: $('statEnd'),
    statStr: $('statStr'), btnUpVit: $('btnUpVit'), btnUpEnd: $('btnUpEnd'), btnUpStr: $('btnUpStr'),
    loreContainer: $('loreContainer'), weaponsContainer: $('weaponsContainer'), relicsContainer: $('relicsContainer'),
    bestiaryContainer: $('bestiaryContainer'),
    emberDustCount: $('emberDustCount'), baitStoneCount: $('baitStoneCount'), ngPlusBadge: $('ngPlusBadge'),
    btnBossRush: $('btnBossRush'),
    minimapCanvas: $('minimapCanvas'), btnMinimap: $('btnMinimap'),
    btnSettings: $('btnSettings'), btnTitleSettings: $('btnTitleSettings'),
    settingsModal: $('settingsModal'), btnCloseSettings: $('btnCloseSettings'),
    optMusicVol: $('optMusicVol'), optSfxVol: $('optSfxVol'), btnQuality: $('btnQuality'), btnLang: $('btnLang'),
    achievementsContainer: $('achievementsContainer'), saveSlots: $('saveSlots'),
    touchControls: $('touchControls'), btnToggleTouch: $('btnToggleTouch'),
    btnViewMode: $('btnViewMode'), titleViewModes: $('titleViewModes'),
    btnMute: $('btnMute'), btnMenu: $('btnMenu'), toast: $('toast'),
    gameModal: $('gameModal'), gmTitle: $('gmTitle'), gmBody: $('gmBody'), gmButtons: $('gmButtons')
  };

  const SAVE_KEY = 'grimm_cenere_briciole_save_v2';
  const LEGACY_SAVE_KEY = 'grimm_cenere_briciole_save_v1';
  const MUTE_KEY = 'grimm_muted';
  const VIEW_KEY = 'grimm_view_mode';
  const SETTINGS_KEY = 'grimm_settings_v1';
  const SLOT_KEY = 'grimm_active_slot';
  let viewMode = '2.5d';
  let activeSlot = Number(lsGet(SLOT_KEY)) || 1;
  const settings = Object.assign({ musicVol: 0.7, sfxVol: 0.85, highQuality: true, lang: 'it', minimap: true },
    (() => { try { return JSON.parse(lsGet(SETTINGS_KEY) || '{}'); } catch (e) { return {}; } })());
  function saveSettings() { lsSet(SETTINGS_KEY, JSON.stringify(settings)); }
  function getSaveKey(slot) { const s = slot || activeSlot; return s === 1 ? SAVE_KEY : `${SAVE_KEY}_s${s}`; }

  /* localStorage puo lanciare in modalita privata / sandbox */
  function lsGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function lsSet(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* ignore */ } }
  function lsRemove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  const LORE_ENTRIES = [
    { title: 'I. Le Briciole di Hansel', text: 'Si dice che i fratelli lasciassero briciole di pane per ritrovare la strada di casa. Ma nella Foresta Nera il pane marcisce in cenere dorata, e i corvi ne conservano il ricordo.' },
    { title: 'II. Il Cappuccio di Cenere', text: 'Tessuto con lana tinta nel sangue di rovo. Chi lo indossa non puo morire davvero: la Lanterna lo richiama sempre indietro, piu vuoto di prima.' },
    { title: 'III. Il Grande Lupo Nero', text: 'Un tempo divoro una nonna e una bambina. Da allora il suo ventre non si e mai saziato, e ora custodisce la Capanna di Marzapane come un altare d\'ossa.' },
    { title: 'IV. Miele Amaro', text: 'Distillato dagli alveari cresciuti nei tronchi cavi. Brucia la gola come brace, ma richiude le ferite piu profonde.' },
    { title: 'V. La Lanterna di Cenere', text: 'Non e un fuoco: e un patto. Ogni volta che arde, qualcuno nella foresta dimentica il proprio nome, e qualcun altro lo eredita insieme al cappuccio.' },
    { title: 'VI. La Capanna di Marzapane', text: 'Dolce solo da lontano. Le pareti sono di pane mielato, i vetri di zucchero, il forno abbastanza grande per due bambini. Nessuno ne e mai uscito sazio.' }
  ];

  /* ===================================================================== */
  /* 2. ART (sprite Blender con fallback procedurale)                       */
  /* ===================================================================== */
  const ART = {};
  const ART_FILES = {
    player: 'assets/player.webp', hound: 'assets/hound.webp', puppet: 'assets/puppet.webp',
    crow: 'assets/crow.webp', wolf: 'assets/wolf.webp', tree: 'assets/tree.webp',
    lantern: 'assets/lantern.webp', hut: 'assets/hut.webp', fern: 'assets/fern.webp',
    stone: 'assets/stone.webp', briar: 'assets/briar.webp'
  };
  function loadArt() {
    Object.keys(ART_FILES).forEach((key) => {
      const img = new Image();
      img.onload = () => { ART[key] = img; };
      img.src = ART_FILES[key];
    });
  }
  function drawArt(key, x, y, size, angle, alpha) {
    const img = ART[key];
    if (!img) return false;
    const h = size * (img.naturalHeight / Math.max(1, img.naturalWidth));
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.drawImage(img, -size / 2, -h / 2, size, h);
    ctx.restore();
    return true;
  }

  /* ===================================================================== */
  /* 3. AUDIO PROCEDURALE (Web Audio)                                       */
  /* ===================================================================== */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = lsGet(MUTE_KEY) === '1';
      this.droneNode = null;
      this.droneGain = null;
      this.droneFilter = null;
    }
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.startDrone();
    }
    setMuted(m) {
      this.muted = m;
      lsSet(MUTE_KEY, m ? '1' : '0');
      if (this.droneGain && this.ctx) this.droneGain.gain.setTargetAtTime(m ? 0 : this.droneLevel(), this.ctx.currentTime, 0.2);
    }
    droneLevel() { return (this.tension ? 0.075 : 0.035) * settings.musicVol; }
    startDrone() {
      if (!this.ctx || this.droneNode) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      gain.gain.value = this.muted ? 0 : this.droneLevel();
      osc.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      osc.start();
      this.droneNode = osc; this.droneGain = gain; this.droneFilter = filter;
    }
    setTension(on) {
      this.tension = on;
      if (!this.ctx || !this.droneFilter) return;
      const now = this.ctx.currentTime;
      this.droneFilter.frequency.setTargetAtTime(on ? 320 : 140, now, 0.6);
      this.droneGain.gain.setTargetAtTime(this.muted ? 0 : this.droneLevel(), now, 0.6);
    }
    updateMusic(dt, zone, bossActive) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.musicTimer = (this.musicTimer || 0) - dt;
      if (this.musicTimer > 0) return;
      const step = (this.musicStep = ((this.musicStep || 0) + 1) % 8);
      const now = this.ctx.currentTime;
      if (bossActive) {
        this.musicTimer = 0.28;
        const notes = [110, 130.81, 146.83, 138.59, 110, 164.81, 155.56, 130.81];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[step], now);
        g.gain.setValueAtTime(0.055 * settings.musicVol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.27);
      } else if (zone === 'clearing') {
        this.musicTimer = 0.72;
        const notes = [440, 523.25, 659.25, 587.33, 440, 523.25, 493.88, 392];
        if (step % 2 === 0 || step === 3) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(notes[step], now);
          g.gain.setValueAtTime(0.025 * settings.musicVol, now);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
          osc.connect(g); g.connect(this.ctx.destination);
          osc.start(now); osc.stop(now + 0.9);
        }
      } else {
        this.musicTimer = 0.85;
        const notes = [146.83, 174.61, 164.81, 130.81, 146.83, 196, 174.61, 138.59];
        if (step % 2 === 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(notes[step], now);
          g.gain.setValueAtTime(0.022 * settings.musicVol, now);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);
          osc.connect(g); g.connect(this.ctx.destination);
          osc.start(now); osc.stop(now + 0.95);
        }
      }
    }
    _noise(dur, gainValue, filterType, f0, f1) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * dur);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(f0, now);
      filter.frequency.exponentialRampToValueAtTime(f1, now + dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      noise.start(now);
    }
    playSwing(heavy) { this._noise(heavy ? 0.24 : 0.14, heavy ? 0.28 : 0.16, 'bandpass', heavy ? 450 : 900, heavy ? 120 : 280); }
    playHit(heavy) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(heavy ? 130 : 180, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + (heavy ? 0.22 : 0.12));
      gain.gain.setValueAtTime(heavy ? 0.35 : 0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.12));
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.25);
    }
    playParry() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [880, 1320, 1760].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.18 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.46);
      });
    }
    playDodge() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.16);
    }
    playLantern() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [330, 440, 554.37, 659.25].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = f;
        gain.gain.setValueAtTime(0.001, now + i * 0.08);
        gain.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 1.1);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(now + i * 0.08); osc.stop(now + i * 0.08 + 1.2);
      });
    }
    playBossRoar() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.linearRampToValueAtTime(62, now + 0.9);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.9);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 1.0);
    }
  }
  const sound = new SoundEngine();

  /* ===================================================================== */
  /* 4. MONDO                                                              */
  /* ===================================================================== */
  const LANTERN_POS = { x: 0, y: 920 };
  const WOODCUTTER_POS = { x: -115, y: 900 };
  const RETURN_POS = { x: 115, y: 900 };
  const FOG_GATE = { x: 0, y: -250, width: 150 };
  const ARENA_CENTER = { x: 0, y: -640, radius: 370 };
  const HUT_POS = { x: 0, y: -1010 };
  const SHORTCUT_POS = { x: 148, y: -1150 };
  const FURNACE_GATE = { x: 0, y: -1750, width: 150 };
  const FURNACE_ARENA = { x: 0, y: -2120, radius: 370 };

  const worldTrees = [];
  const worldDecor = [];

  function generateWorld() {
    worldTrees.length = 0;
    worldDecor.length = 0;
    const rand = C.mulberry32(1812);
    for (let y = 1150; y >= -240; y -= 75) {
      const halfW = y > 680 ? 310 : 210 + Math.sin(y * 0.01) * 40;
      for (const side of [-1, 1]) {
        worldTrees.push({ x: side * (halfW + 30 + rand() * 45), y: y + (rand() - 0.5) * 35, r: 26 + rand() * 18 });
        worldTrees.push({ x: side * (halfW + 95 + rand() * 60), y: y + (rand() - 0.5) * 45, r: 32 + rand() * 22 });
      }
    }
    [{ x: -95, y: 460, r: 22 }, { x: 105, y: 260, r: 24 }, { x: -85, y: 40, r: 22 }, { x: 95, y: -110, r: 20 }]
      .forEach((t) => worldTrees.push(t));
    for (let a = 0; a < TAU; a += 0.16) {
      const tx = ARENA_CENTER.x + Math.cos(a) * (ARENA_CENTER.radius + 32);
      const ty = ARENA_CENTER.y + Math.sin(a) * (ARENA_CENTER.radius + 32);
      if (ty > -300 && Math.abs(tx) < 100) continue;
      worldTrees.push({ x: tx, y: ty, r: 28 + rand() * 14 });
    }
    for (let i = 0; i < 85; i++) {
      const y = -950 + rand() * 2050;
      const x = (rand() - 0.5) * 520;
      worldDecor.push({ x, y, type: rand() > 0.7 ? 'stone' : rand() > 0.45 ? 'briar' : 'fern', size: 6 + rand() * 10 });
    }
  }

  /* ===================================================================== */
  /* 5. STATO                                                              */
  /* ===================================================================== */
  const game = {
    running: false, paused: false, time: 0, hitStop: 0, shake: 0,
    bossFightActive: false, bossDefeated: false, victoryShown: false,
    witchFightActive: false, witchDefeated: false, bossRush: false,
    bossDamagedPlayer: false, shortcutOpen: false,
    ngPlus: 0, woodcutterQuest: 0, bestiary: {}, achievements: [],
    honeyShards: [], destructibles: [], emberVents: [],
    lockedTarget: null,
    camera: { x: 0, y: 920 },
    droppedCrumbs: null,
    particles: [], bloodstains: [], projectiles: [], afterimages: [], shockwaves: [], floatingTexts: []
  };

  const player = {
    x: 0, y: 980, radius: 15, angle: -Math.PI / 2,
    level: 1, vit: 1, end: 1, str: 1, crumbs: 0,
    weapon: 'axe', unlockedWeapons: ['axe'], relic: 'none', unlockedRelics: ['none'],
    emberDust: 1, baitStone: 1, emberBuff: 0,
    hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, staminaRegenDelay: 0,
    flasks: 3, maxFlasks: 3,
    state: 'idle', stateTimer: 0, comboStep: 0, comboWindow: 0, attackHitDone: false,
    invulnTimer: 0, parryWindow: 0, dodgeDir: { x: 0, y: -1 }
  };

  let enemies = [];
  let boss = null;
  let witchBoss = null;

  function recalcPlayerStats(fullHeal) {
    player.maxHp = C.maxHp(player.vit);
    player.maxStamina = C.maxStamina(player.end);
    player.maxFlasks = 3 + game.honeyShards.filter((s) => s.collected).length;
    if (fullHeal) {
      player.hp = player.maxHp;
      player.stamina = player.maxStamina;
      player.flasks = player.maxFlasks;
    } else {
      player.hp = Math.min(player.hp, player.maxHp);
      player.stamina = Math.min(player.stamina, player.maxStamina);
    }
  }

  function unlockAchievement(id) {
    if (!C.ACHIEVEMENTS[id] || game.achievements.includes(id)) return;
    game.achievements.push(id);
    const a = C.ACHIEVEMENTS[id];
    toast((settings.lang === 'en' ? 'Feat: ' : 'Impresa: ') + (settings.lang === 'en' ? a.en : a.it));
    saveGame();
  }

  const getAttackDamage = (heavy) => C.attackDamage(player.str, heavy, player.weapon, Math.max(0, player.comboStep - 1));
  const getLevelCost = () => C.levelCost(player.level);

  /* ===================================================================== */
  /* 6. NEMICI E BOSS                                                      */
  /* ===================================================================== */
  function createEnemy(type, x, y) {
    const mult = 1 + game.ngPlus * 0.45;
    const configs = {
      hound: { name: "Segugio d'Ombra", hp: 55, speed: 150, dmg: 16, radius: 14, range: 65, crumbs: 35, color: '#2b2633' },
      puppet: { name: 'Marionetta di Legno', hp: 85, speed: 95, dmg: 24, radius: 17, range: 52, crumbs: 50, color: '#4d3a2c' },
      crow: { name: 'Corvo delle Spine', hp: 48, speed: 115, dmg: 14, radius: 13, range: 190, crumbs: 45, color: '#1b2226' },
      cinder: { name: 'Spirito della Brace', hp: 72, speed: 125, dmg: 20, radius: 14, range: 200, crumbs: 65, color: '#ff6a28' }
    };
    const c = configs[type];
    const scaledHp = Math.round(c.hp * mult);
    return {
      type, ...c, hp: scaledHp, maxHp: scaledHp, dmg: Math.round(c.dmg * mult), crumbs: Math.round(c.crumbs * mult),
      x, y, spawnX: x, spawnY: y, angle: Math.PI / 2,
      state: 'idle', stateTimer: 0, cooldown: 0.6, hitDone: false, flashTimer: 0, targetDir: { x: 0, y: 1 }
    };
  }

  function spawnEnemies() {
    const mult = 1 + game.ngPlus * 0.45;
    if (game.bossRush) {
      enemies = [];
      game.destructibles = [];
      game.emberVents = [];
    } else {
      enemies = [
        createEnemy('hound', -70, 560), createEnemy('puppet', 85, 410), createEnemy('hound', -90, 220),
        createEnemy('crow', 100, 120), createEnemy('puppet', -40, -20), createEnemy('crow', 80, -140),
        createEnemy('cinder', -80, -1240), createEnemy('puppet', 75, -1420), createEnemy('cinder', 65, -1600)
      ];
      game.destructibles = [
        { x: -155, y: 740, broken: false, crumbs: 20 },
        { x: 165, y: 520, broken: false, crumbs: 22 },
        { x: -160, y: 150, broken: false, crumbs: 25 },
        { x: 140, y: -80, broken: false, crumbs: 28 },
        { x: -135, y: -1320, broken: false, crumbs: 35 },
        { x: 130, y: -1580, broken: false, crumbs: 40 }
      ];
      game.emberVents = [
        { x: 0, y: -1320, timer: 0, phase: 'idle' },
        { x: -45, y: -1560, timer: 1.8, phase: 'idle' }
      ];
    }
    if (!game.honeyShards.length) {
      game.honeyShards = [
        { id: 'shard_forest', x: -175, y: 310, collected: false },
        { id: 'shard_furnace', x: 145, y: -1460, collected: false }
      ];
    }
    if (!game.bossDefeated) {
      const wHp = Math.round(480 * mult);
      boss = {
        type: 'wolf', name: 'IL GRANDE LUPO NERO', x: 0, y: -740, radius: 34, hp: wHp, maxHp: wHp, phase: 1,
        dmgMult: mult, state: 'idle', stateTimer: 0, cooldown: 1.0, dashCount: 0, angle: Math.PI / 2,
        targetDir: { x: 0, y: 1 }, hitDone: false, flashTimer: 0, crumbsReward: Math.round(500 * mult)
      };
    } else {
      boss = null;
    }
    if (!game.witchDefeated) {
      const wtHp = Math.round(620 * mult);
      witchBoss = {
        type: 'witch', name: 'LA STREGA DEL FORNO', x: 0, y: -2220, radius: 30, hp: wtHp, maxHp: wtHp, phase: 1,
        dmgMult: mult, state: 'idle', stateTimer: 0, cooldown: 1.1, angle: Math.PI / 2,
        targetDir: { x: 0, y: 1 }, hitDone: false, flashTimer: 0, crumbsReward: Math.round(800 * mult)
      };
    } else {
      witchBoss = null;
    }
  }

  function resolveWalkable(entity) {
    return C.resolveSpace(entity, {
      arena: ARENA_CENTER, furnaceArena: FURNACE_ARENA, gateY: FOG_GATE.y,
      bossDefeated: game.bossDefeated, bossFightActive: game.bossFightActive, blockGate: true,
      witchDefeated: game.witchDefeated, witchFightActive: game.witchFightActive, blockFurnaceGate: true,
      player, trees: worldTrees
    });
  }

  function saveGame() {
    try {
      const data = {
        v: 5, level: player.level, vit: player.vit, end: player.end, str: player.str,
        crumbs: player.crumbs, bossDefeated: game.bossDefeated, witchDefeated: game.witchDefeated,
        ngPlus: game.ngPlus, woodcutterQuest: game.woodcutterQuest,
        emberDust: player.emberDust, baitStone: player.baitStone, bestiary: game.bestiary,
        honeyShards: game.honeyShards.filter((s) => s.collected).map((s) => s.id),
        shortcutOpen: game.shortcutOpen, achievements: game.achievements,
        dropped: game.droppedCrumbs,
        weapon: player.weapon, unlockedWeapons: player.unlockedWeapons,
        relic: player.relic, unlockedRelics: player.unlockedRelics
      };
      lsSet(getSaveKey(), JSON.stringify(data));
    } catch (e) { /* storage pieno o bloccato */ }
  }

  function loadGame() {
    try {
      const raw = lsGet(getSaveKey()) || (activeSlot === 1 ? lsGet(LEGACY_SAVE_KEY) : null);
      if (!raw) return false;
      const data = C.normalizeSave(JSON.parse(raw));
      player.level = data.level; player.vit = data.vit; player.end = data.end; player.str = data.str;
      player.crumbs = data.crumbs;
      player.weapon = data.weapon; player.unlockedWeapons = data.unlockedWeapons;
      player.relic = data.relic; player.unlockedRelics = data.unlockedRelics;
      player.emberDust = data.emberDust; player.baitStone = data.baitStone;
      game.bossDefeated = data.bossDefeated;
      game.witchDefeated = data.witchDefeated;
      game.ngPlus = data.ngPlus;
      game.woodcutterQuest = data.woodcutterQuest;
      game.bestiary = data.bestiary || {};
      game.shortcutOpen = data.shortcutOpen;
      game.achievements = data.achievements || [];
      game.honeyShards = [
        { id: 'shard_forest', x: -175, y: 310, collected: data.honeyShards.includes('shard_forest') },
        { id: 'shard_furnace', x: 145, y: -1460, collected: data.honeyShards.includes('shard_furnace') }
      ];
      game.droppedCrumbs = data.dropped;
      recalcPlayerStats(true);
      return true;
    } catch (e) { return false; }
  }

  function resetNewGame(keepNgPlus) {
    if (!keepNgPlus) {
      player.level = 1; player.vit = 1; player.end = 1; player.str = 1; player.crumbs = 0;
      player.weapon = 'axe'; player.unlockedWeapons = ['axe'];
      player.relic = 'none'; player.unlockedRelics = ['none'];
      game.ngPlus = 0; game.bestiary = {}; game.woodcutterQuest = 0;
      game.achievements = []; game.shortcutOpen = false;
      game.honeyShards = [
        { id: 'shard_forest', x: -175, y: 310, collected: false },
        { id: 'shard_furnace', x: 145, y: -1460, collected: false }
      ];
      player.emberDust = 1; player.baitStone = 1;
    }
    player.emberBuff = 0;
    player.comboStep = 0; player.comboWindow = 0; player.state = 'idle';
    game.bossDefeated = false; game.bossFightActive = false;
    game.witchDefeated = false; game.witchFightActive = false;
    game.droppedCrumbs = null; game.lockedTarget = null; game.bossRush = false;
    game.victoryShown = false; game.particles.length = 0; game.bloodstains.length = 0;
    game.projectiles.length = 0; game.afterimages.length = 0; game.shockwaves.length = 0; game.floatingTexts.length = 0;
    recalcPlayerStats(true);
    saveGame();
  }

  /* ===================================================================== */
  /* 8. INPUT                                                             */
  /* ===================================================================== */
  const keys = {};
  const mouse = { x: width / 2, y: height / 2 };
  const joystick = { active: false, id: null, dx: 0, dy: 0 };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
    keys[k] = true;
    if (!game.running || game.paused) return;
    if (k === 'j') triggerLightAttack();
    if (k === 'k') triggerHeavyAttack();
    if (k === ' ' || k === 'shift') triggerDodge();
    if (k === 'q' || k === 'l') triggerParry();
    if (k === 'e') triggerHeal();
    if (k === '1') triggerEmberDust();
    if (k === '2') triggerBaitStone();
    if (k === 'f') triggerInteract();
    if (k === 'tab') toggleLockOn();
    if (k === 'v') cycleViewMode();
    if (k === 'm') toggleMinimap();
    if (k === 'escape') pauseGame();
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('mousedown', (e) => {
    if (!game.running || game.paused) return;
    sound.init();
    if (e.button === 0) triggerLightAttack();
    if (e.button === 1) { e.preventDefault(); toggleLockOn(); }
    if (e.button === 2) triggerHeavyAttack();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const joyZone = $('joystickZone');
  const joyKnob = $('joystickKnob');
  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault(); sound.init();
    const t = e.changedTouches[0];
    joystick.active = true; joystick.id = t.identifier;
    updateJoystick(t.clientX, t.clientY);
  }, { passive: false });
  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === joystick.id) updateJoystick(t.clientX, t.clientY);
  }, { passive: false });
  const endJoystick = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joystick.id) {
        joystick.active = false; joystick.dx = 0; joystick.dy = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      }
    }
  };
  joyZone.addEventListener('touchend', endJoystick);
  joyZone.addEventListener('touchcancel', endJoystick);

  function updateJoystick(cx, cy) {
    const rect = joyZone.getBoundingClientRect();
    let dx = cx - (rect.left + rect.width / 2);
    let dy = cy - (rect.top + rect.height / 2);
    const maxR = rect.width / 2 - 20;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joystick.dx = dx / maxR;
    joystick.dy = dy / maxR;
  }

  document.querySelectorAll('.touch-btn').forEach((btn) => {
    const action = btn.dataset.action;
    const fire = (e) => {
      e.preventDefault(); sound.init();
      if (!game.running || game.paused) return;
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 120);
      if (action === 'light') triggerLightAttack();
      if (action === 'heavy') triggerHeavyAttack();
      if (action === 'dodge') triggerDodge();
      if (action === 'parry') triggerParry();
      if (action === 'flask') triggerHeal();
      if (action === 'interact') triggerInteract();
    };
    btn.addEventListener('touchstart', fire, { passive: false });
    btn.addEventListener('mousedown', fire);
  });

  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) ui.touchControls.classList.remove('hidden');

  function getMoveVector() {
    let mx = 0, my = 0;
    if (keys['w'] || keys['arrowup']) my -= 1;
    if (keys['s'] || keys['arrowdown']) my += 1;
    if (keys['a'] || keys['arrowleft']) mx -= 1;
    if (keys['d'] || keys['arrowright']) mx += 1;
    if (keys['gp_x']) mx += keys['gp_x'];
    if (keys['gp_y']) my += keys['gp_y'];
    if (joystick.active) { mx = joystick.dx; my = joystick.dy; }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return { x: mx, y: my };
  }

  /* Touch devices get a light aim assist; desktop keeps mouse aim. */
  function nearestTarget(range) {
    let best = null, bd = range;
    const list = enemies.filter((e) => e.state !== 'dead');
    if (boss && game.bossFightActive && boss.state !== 'dead') list.push(boss);
    if (witchBoss && game.witchFightActive && witchBoss.state !== 'dead') list.push(witchBoss);
    for (const t of list) {
      const d = Math.hypot(t.x - player.x, t.y - player.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  function toggleLockOn() {
    if (game.lockedTarget && game.lockedTarget.state !== 'dead') {
      game.lockedTarget = null;
      return;
    }
    const target = nearestTarget(380);
    if (target) {
      game.lockedTarget = target;
      toast('Bersaglio agganciato');
    } else {
      game.lockedTarget = null;
    }
  }

  function aim() {
    if (game.lockedTarget) {
      if (game.lockedTarget.state === 'dead' ||
          Math.hypot(game.lockedTarget.x - player.x, game.lockedTarget.y - player.y) > 480) {
        game.lockedTarget = null;
      } else {
        player.angle = Math.atan2(game.lockedTarget.y - player.y, game.lockedTarget.x - player.x);
        return;
      }
    }
    if (joystick.active && Math.hypot(joystick.dx, joystick.dy) > 0.2) {
      player.angle = Math.atan2(joystick.dy, joystick.dx);
      return;
    }
    if (!ui.touchControls.classList.contains('hidden')) {
      const target = nearestTarget(180);
      if (target) player.angle = Math.atan2(target.y - player.y, target.x - player.x);
      return;
    }
    if (viewMode !== '2d' && window.Grimm3D && window.Grimm3D.ready) {
      const hit = window.Grimm3D.screenToWorld(mouse.x, mouse.y);
      if (hit) {
        player.angle = Math.atan2(hit.y - player.y, hit.x - player.x);
        return;
      }
    }
    player.angle = Math.atan2(mouse.y - height / 2 + game.camera.y - player.y, mouse.x - width / 2 + game.camera.x - player.x);
  }

  /* ===================================================================== */
  /* 9. AZIONI DEL GIOCATORE                                               */
  /* ===================================================================== */
  function spendStamina(cost) {
    if (player.stamina < cost) { toast('Vigore insufficiente'); return false; }
    player.stamina = Math.max(0, player.stamina - cost);
    player.staminaRegenDelay = 0.65;
    return true;
  }

  function triggerLightAttack() {
    if (player.state === 'dead' || player.state === 'dodge' || player.state === 'heal') return;
    if (player.state === 'attack' && player.stateTimer > 0.12) return;
    const w = C.WEAPONS[player.weapon] || C.WEAPONS.axe;
    if (!spendStamina(Math.round(16 * w.staminaMult))) return;
    aim();
    player.comboStep = player.comboWindow > 0 ? (player.comboStep % 3) + 1 : 1;
    player.comboWindow = 0.7;
    player.state = 'attack';
    player.stateTimer = player.weapon === 'shears' ? 0.23 : 0.28;
    player.attackHitDone = false;
    sound.playSwing(false);
  }

  function triggerHeavyAttack() {
    if (player.state !== 'idle') return;
    const w = C.WEAPONS[player.weapon] || C.WEAPONS.axe;
    if (!spendStamina(Math.round(32 * w.staminaMult))) return;
    aim();
    player.state = 'heavy';
    player.stateTimer = player.weapon === 'bell' ? 0.58 : 0.52;
    player.attackHitDone = false;
    sound.playSwing(true);
  }

  function triggerDodge() {
    if (player.state === 'dead' || player.state === 'dodge') return;
    if (!spendStamina(22)) return;
    const move = getMoveVector();
    if (move.x !== 0 || move.y !== 0) {
      player.dodgeDir = { x: move.x, y: move.y };
      player.angle = Math.atan2(move.y, move.x);
    } else {
      player.dodgeDir = { x: Math.cos(player.angle), y: Math.sin(player.angle) };
    }
    player.state = 'dodge';
    player.stateTimer = 0.30;
    player.invulnTimer = 0.26;
    sound.playDodge();
  }

  function triggerParry() {
    if (player.state !== 'idle') return;
    if (!spendStamina(12)) return;
    aim();
    player.state = 'parry';
    player.stateTimer = 0.36;
    player.parryWindow = 0.19;
    sound.playSwing(false);
  }

  function triggerHeal() {
    if (player.state !== 'idle') return;
    if (player.flasks <= 0) { toast('Miele esaurito: riposa alla Lanterna'); return; }
    if (player.hp >= player.maxHp) { toast('Sei gia in salute'); return; }
    player.flasks--;
    player.state = 'heal';
    player.stateTimer = 0.45;
    const healAmt = Math.round(player.maxHp * 0.5);
    player.hp = Math.min(player.maxHp, player.hp + healAmt);
    spawnParticles(player.x, player.y, '#f0c869', 18, 90);
    addFloatingText(player.x, player.y - 25, `+${healAmt}`, '#f0c869');
    sound.playLantern();
  }

  function triggerEmberDust() {
    if (player.state === 'dead') return;
    if (player.emberDust <= 0) { toast('Polvere di Brace esaurita'); return; }
    player.emberDust--;
    player.emberBuff = 15;
    spawnParticles(player.x, player.y, '#ff6a28', 22, 130);
    addFloatingText(player.x, player.y - 26, 'LAMA INFUOCATA!', '#ff8844');
    sound.playLantern();
  }

  function triggerBaitStone() {
    if (player.state === 'dead') return;
    if (player.baitStone <= 0) { toast("Pietra d'Esca esaurita"); return; }
    player.baitStone--;
    const tx = player.x + Math.cos(player.angle) * 90;
    const ty = player.y + Math.sin(player.angle) * 90;
    game.shockwaves.push({ x: tx, y: ty, r: 8, maxR: 130, speed: 320, hit: true });
    spawnParticles(tx, ty, '#e8dec8', 18, 120);
    for (const e of enemies) {
      if (e.state !== 'dead' && Math.hypot(e.x - tx, e.y - ty) < 145) {
        e.state = 'stunned';
        e.stateTimer = 2.0;
      }
    }
    addFloatingText(tx, ty - 20, 'STORDITI!', '#f0d58c');
    sound.playParry();
  }

  function triggerInteract() {
    if (player.state === 'dead') return;
    if (game.droppedCrumbs) {
      const d = Math.hypot(player.x - game.droppedCrumbs.x, player.y - game.droppedCrumbs.y);
      if (d < 65) {
        player.crumbs += game.droppedCrumbs.amount;
        showBanner('BRICIOLE RECUPERATE', '#f0d58c');
        spawnParticles(game.droppedCrumbs.x, game.droppedCrumbs.y, '#f0c869', 26, 120);
        game.droppedCrumbs = null;
        sound.playLantern();
        saveGame();
        return;
      }
    }
    if (Math.hypot(player.x - WOODCUTTER_POS.x, player.y - WOODCUTTER_POS.y) < 70) { openWoodcutterMenu(); return; }
    if (Math.hypot(player.x - LANTERN_POS.x, player.y - LANTERN_POS.y) < 75) { openLanternMenu(); return; }
    for (const s of game.honeyShards) {
      if (!s.collected && Math.hypot(player.x - s.x, player.y - s.y) < 55) {
        s.collected = true;
        recalcPlayerStats(false);
        player.flasks = player.maxFlasks;
        spawnParticles(s.x, s.y, '#ffd166', 24, 130);
        showBanner('SCHEGGIA DI MIELE', '#f0d58c');
        toast(`Fiale Massime: ${player.maxFlasks}`);
        sound.playLantern();
        saveGame();
        return;
      }
    }
    if (game.bossDefeated && Math.hypot(player.x - SHORTCUT_POS.x, player.y - SHORTCUT_POS.y) < 65) {
      if (!game.shortcutOpen) {
        game.shortcutOpen = true;
        toast('Scorciatoia sbloccata verso la Lanterna!');
        sound.playLantern();
        saveGame();
      }
      player.x = RETURN_POS.x;
      player.y = RETURN_POS.y + 40;
      toast('Teletrasportato alla Radura');
      return;
    }
    if (game.shortcutOpen && Math.hypot(player.x - RETURN_POS.x, player.y - RETURN_POS.y) < 65) {
      player.x = SHORTCUT_POS.x - 40;
      player.y = SHORTCUT_POS.y;
      toast('Teletrasportato alla Fornace');
      return;
    }
    if (!game.bossDefeated && !game.bossFightActive &&
        Math.abs(player.x - FOG_GATE.x) < 85 && Math.abs(player.y - FOG_GATE.y) < 55) {
      enterBossArena();
      return;
    }
    if (game.bossDefeated && !game.witchDefeated && !game.witchFightActive &&
        Math.abs(player.x - FURNACE_GATE.x) < 85 && Math.abs(player.y - FURNACE_GATE.y) < 55) {
      enterFurnaceArena();
    }
  }

  function enterFurnaceArena() {
    player.x = 0;
    player.y = -1820;
    game.witchFightActive = true;
    game.bossDamagedPlayer = false;
    game.victoryShown = false;
    ui.bossHud.classList.remove('hidden');
    if (witchBoss) {
      ui.bossName.textContent = witchBoss.name;
      ui.bossPhaseTag.textContent = 'FASE I';
      ui.bossPhaseTag.style.color = '#ff8844';
      ui.bossHpBar.style.width = '100%';
      ui.bossHpGhost.style.width = '100%';
    }
    sound.playBossRoar();
    sound.setTension(true);
    game.shake = 10;
  }

  function openWoodcutterMenu() {
    game.paused = true;
    if (game.woodcutterQuest === 0) {
      game.woodcutterQuest = 1;
      saveGame();
    }
    let body = '';
    const btns = [];
    if (game.bossDefeated && game.woodcutterQuest < 2) {
      game.woodcutterQuest = 2;
      player.crumbs += 120;
      player.emberDust += 2;
      saveGame();
      body = '<p>"Hai abbattuto il Grande Lupo Nero! La strada oltre la Capanna ora porta alla <strong class="text-[#ff8844]">Fornace della Strega</strong>."</p>' +
        '<p class="mt-2 text-[#f0d58c]">Ricompensa ricevuta: +120 Briciole e +2 Polvere di Brace.</p>';
    } else if (!game.bossDefeated) {
      body = '<p>"La mia vista se n\'è andata, ma sento ancora l\'ululato a nord della Capanna. Abbatti il Lupo e tornerò a forgiare braci per te."</p>';
    } else {
      body = '<p>"La Strega del Forno brucia ancora le anime nella Fornace a nord. Prendi ciò che ti serve."</p>';
    }
    btns.push({
      label: `COMPRA POLVERE DI BRACE (✦ 40) — Hai: ${player.emberDust}`,
      action: () => {
        if (player.crumbs < 40) { toast('Briciole insufficienti'); return; }
        player.crumbs -= 40; player.emberDust++; saveGame(); sound.playLantern(); openWoodcutterMenu();
      }
    });
    btns.push({
      label: `COMPRA PIETRA D'ESCA (✦ 30) — Hai: ${player.baitStone}`,
      action: () => {
        if (player.crumbs < 30) { toast('Briciole insufficienti'); return; }
        player.crumbs -= 30; player.baitStone++; saveGame(); sound.playLantern(); openWoodcutterMenu();
      }
    });
    btns.push({ label: 'CONGEDATI', primary: true, action: () => { ui.gameModal.classList.add('hidden'); game.paused = false; } });
    showGameModal('IL TAGLIALEGNA CIECO', body, btns);
  }

  function enterBossArena() {
    player.x = 0;
    player.y = -320;
    game.bossFightActive = true;
    game.bossDamagedPlayer = false;
    game.victoryShown = false;
    ui.bossHud.classList.remove('hidden');
    if (boss) {
      ui.bossName.textContent = boss.name;
      ui.bossPhaseTag.textContent = 'FASE I';
      ui.bossPhaseTag.style.color = '#c9a24b';
      ui.bossHpBar.style.width = '100%';
      ui.bossHpGhost.style.width = '100%';
    }
    sound.playBossRoar();
    sound.setTension(true);
    game.shake = 10;
  }

  /* ===================================================================== */
  /* 10. EFFETTI, BANNER E MODALI                                           */
  /* ===================================================================== */
  let toastTimer = null;
  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 2200);
  }

  function showBanner(text, color) {
    ui.soulsBannerText.textContent = text;
    ui.soulsBannerText.style.color = color || '#a81c24';
    ui.soulsBanner.classList.remove('hidden', 'souls-banner-active');
    void ui.soulsBanner.offsetWidth;
    ui.soulsBanner.classList.add('souls-banner-active');
    setTimeout(() => ui.soulsBanner.classList.add('hidden'), 3400);
  }

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const s = (0.3 + Math.random() * 0.7) * (speed || 130);
      game.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        size: 2 + Math.random() * 3.5, color, life: 0.35 + Math.random() * 0.35, maxLife: 0.7
      });
    }
  }

  function addBloodstain(x, y) {
    game.bloodstains.push({ x, y, r: 8 + Math.random() * 12, alpha: 0.55 });
    if (game.bloodstains.length > 45) game.bloodstains.shift();
  }

  function addFloatingText(x, y, text, color) {
    game.floatingTexts.push({ x, y, text, color: color || '#e8dec8', life: 0.9 });
  }

  function showGameModal(title, bodyHTML, buttons) {
    ui.gmTitle.textContent = title;
    ui.gmBody.innerHTML = bodyHTML;
    ui.gmButtons.innerHTML = '';
    (buttons || []).forEach((b) => {
      const el = document.createElement('button');
      el.className = 'grimm-btn w-full py-2.5 rounded font-cinzel text-sm tracking-widest' + (b.primary ? ' primary' : '');
      el.textContent = b.label;
      el.addEventListener('click', () => { hideGameModal(); if (b.action) b.action(); });
      ui.gmButtons.appendChild(el);
    });
    ui.gameModal.classList.remove('hidden');
    game.paused = true;
  }
  function hideGameModal() { ui.gameModal.classList.add('hidden'); }

  function pauseGame() {
    if (!game.running || game.paused) return;
    showGameModal('LA FAVOLA SI FERMA', 'La foresta trattiene il respiro. Anche le ombre aspettano.',
      [
        { label: 'RIPRENDI', primary: true, action: () => { game.paused = false; } },
        { label: 'TORNA AL TITOLO', action: toTitle },
        { label: 'NUOVA FAVOLA', action: () => { resetNewGame(); startGame(false); } }
      ]);
  }

  function openLanternMenu() {
    game.paused = true;
    recalcPlayerStats(true);
    spawnEnemies();
    sound.playLantern();
    showBanner('LANTERNA ACCESA', '#f0d58c');
    saveGame();
    updateLanternUI();
    ui.lanternModal.classList.remove('hidden');
  }

  function closeLanternMenu() {
    ui.lanternModal.classList.add('hidden');
    game.paused = false;
  }

  function updateLanternUI() {
    const cost = getLevelCost();
    ui.lanternCrumbs.textContent = `✦ ${player.crumbs} Briciole`;
    ui.lanternLevel.textContent = player.level;
    ui.lanternCost.textContent = cost;
    ui.statVit.textContent = player.vit;
    ui.statEnd.textContent = player.end;
    ui.statStr.textContent = player.str;
    const canAfford = player.crumbs >= cost;
    ui.btnUpVit.disabled = !canAfford;
    ui.btnUpEnd.disabled = !canAfford;
    ui.btnUpStr.disabled = !canAfford;
    ui.loreContainer.innerHTML = LORE_ENTRIES.map((entry) =>
      `<div class="border-b border-[#c9a24b]/15 pb-2">
        <div class="font-cinzel text-xs text-[#f0d58c] mb-0.5">${entry.title}</div>
        <p class="italic text-xs sm:text-sm text-[#e8dec8]/80">${entry.text}</p>
      </div>`).join('');
    renderArmoryUI();
  }

  function renderArmoryUI() {
    if (ui.weaponsContainer) {
      ui.weaponsContainer.innerHTML = '';
      Object.values(C.WEAPONS).forEach((w) => {
        const owned = player.unlockedWeapons.includes(w.id);
        const equipped = player.weapon === w.id;
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 bg-white/5 p-2 rounded';
        row.innerHTML = `<div><div class="font-cinzel text-xs ${equipped ? 'text-[#f0d58c]' : 'text-[#e8dec8]'}">${w.name}</div><div class="text-[11px] text-[#e8dec8]/65">${w.desc}</div></div>`;
        const btn = document.createElement('button');
        btn.className = 'grimm-btn px-2.5 py-1 rounded font-cinzel text-[11px] shrink-0' + (equipped ? ' primary' : '');
        if (equipped) {
          btn.textContent = 'IN USO';
          btn.disabled = true;
        } else if (owned) {
          btn.textContent = 'EQUIPAGGIA';
          btn.onclick = () => { player.weapon = w.id; sound.playLantern(); saveGame(); updateLanternUI(); };
        } else {
          btn.textContent = `✦ ${w.cost}`;
          btn.disabled = player.crumbs < w.cost;
          btn.onclick = () => {
            if (player.crumbs < w.cost) return;
            player.crumbs -= w.cost;
            player.unlockedWeapons.push(w.id);
            player.weapon = w.id;
            sound.playLantern();
            toast('Arma forgiata: ' + w.name);
            saveGame();
            updateLanternUI();
          };
        }
        row.appendChild(btn);
        ui.weaponsContainer.appendChild(row);
      });
    }
    if (ui.relicsContainer) {
      ui.relicsContainer.innerHTML = '';
      Object.values(C.RELICS).forEach((r) => {
        if (r.id === 'none') return;
        const owned = player.unlockedRelics.includes(r.id);
        const equipped = player.relic === r.id;
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 bg-white/5 p-2 rounded';
        row.innerHTML = `<div><div class="font-cinzel text-xs ${equipped ? 'text-[#f0d58c]' : 'text-[#e8dec8]'}">${r.name}</div><div class="text-[11px] text-[#e8dec8]/65">${r.desc}</div></div>`;
        const btn = document.createElement('button');
        btn.className = 'grimm-btn px-2.5 py-1 rounded font-cinzel text-[11px] shrink-0' + (equipped ? ' primary' : '');
        if (equipped) {
          btn.textContent = 'ATTIVA';
          btn.onclick = () => { player.relic = 'none'; saveGame(); updateLanternUI(); };
        } else if (owned) {
          btn.textContent = 'EQUIPAGGIA';
          btn.onclick = () => { player.relic = r.id; sound.playLantern(); saveGame(); updateLanternUI(); };
        } else {
          btn.textContent = `✦ ${r.cost}`;
          btn.disabled = player.crumbs < r.cost;
          btn.onclick = () => {
            if (player.crumbs < r.cost) return;
            player.crumbs -= r.cost;
            player.unlockedRelics.push(r.id);
            player.relic = r.id;
            sound.playLantern();
            toast('Reliquia ottenuta: ' + r.name);
            saveGame();
            updateLanternUI();
          };
        }
        row.appendChild(btn);
        ui.relicsContainer.appendChild(row);
      });
    }
    if (ui.bestiaryContainer) {
      ui.bestiaryContainer.innerHTML = Object.values(C.BESTIARY).map((b) => {
        const kills = game.bestiary[b.id] || 0;
        const known = kills > 0;
        return `<div class="bg-white/5 p-2 rounded border border-[#c9a24b]/15">
          <div class="flex justify-between font-cinzel text-[#f0d58c]">
            <span>${known ? b.name : '???'}</span>
            <span class="text-[#c9a24b]">${known ? '×' + kills : '0'}</span>
          </div>
          <div class="text-[11px] text-[#e8dec8]/65 mt-0.5">${known ? b.desc : 'Sconfiggi questa creatura per sbloccare la voce.'}</div>
        </div>`;
      }).join('');
    }
  }

  function levelUpStat(stat) {
    const cost = getLevelCost();
    if (player.crumbs < cost) return;
    player.crumbs -= cost;
    player.level++;
    player[stat]++;
    recalcPlayerStats(true);
    sound.playLantern();
    toast('Ascensione: ' + stat.toUpperCase() + ' potenziato');
    saveGame();
    updateLanternUI();
  }

  ui.btnUpVit.addEventListener('click', () => levelUpStat('vit'));
  ui.btnUpEnd.addEventListener('click', () => levelUpStat('end'));
  ui.btnUpStr.addEventListener('click', () => levelUpStat('str'));
  $('btnCloseLantern').addEventListener('click', closeLanternMenu);
  $('btnLeaveLantern').addEventListener('click', closeLanternMenu);

  /* ===================================================================== */
  /* 11. DANNI, MORTE, VITTORIA                                            */
  /* ===================================================================== */
  function damagePlayer(amount, attacker) {
    if (player.invulnTimer > 0 || player.state === 'dead') return;
    if (player.state === 'parry') {
      if (player.parryWindow > 0) {
        sound.playParry();
        game.hitStop = 0.09;
        game.shake = 7;
        spawnParticles(player.x + Math.cos(player.angle) * 18, player.y + Math.sin(player.angle) * 18, '#fff0b3', 24, 190);
        addFloatingText(player.x, player.y - 28, 'DEFLESSO!', '#f0d58c');
        if (player.relic === 'wolf_tooth') {
          player.stamina = Math.min(player.maxStamina, player.stamina + 28);
          addFloatingText(player.x, player.y - 44, '+28 VIGORE', '#74b566');
        }
        if (attacker && attacker !== boss) { attacker.state = 'stunned'; attacker.stateTimer = 1.6; }
        return;
      }
      amount = Math.round(amount * 0.35);
      player.stamina = Math.max(0, player.stamina - 18);
      sound.playHit(false);
      spawnParticles(player.x, player.y, '#c9a24b', 10, 100);
    } else {
      sound.playHit(true);
    }
    player.hp = Math.max(0, player.hp - amount);
    if (game.bossFightActive || game.witchFightActive) game.bossDamagedPlayer = true;
    player.invulnTimer = 0.4;
    game.shake = 9;
    spawnParticles(player.x, player.y, '#a81c24', 16, 150);
    addBloodstain(player.x, player.y);
    addFloatingText(player.x, player.y - 24, `-${amount}`, '#e64952');
    if (player.hp <= 0) handlePlayerDeath();
  }

  function handlePlayerDeath() {
    player.state = 'dead';
    player.stateTimer = 3.2;
    if (player.crumbs > 0) {
      game.droppedCrumbs = { x: player.x, y: player.y, amount: player.crumbs };
      player.crumbs = 0;
    }
    showBanner('SEI MORTO', '#a81c24');
    sound.playBossRoar();
    saveGame();
  }

  function respawnAtLantern() {
    player.x = LANTERN_POS.x;
    player.y = LANTERN_POS.y + 60;
    player.state = 'idle';
    player.stateTimer = 0;
    player.comboStep = 0;
    player.comboWindow = 0;
    recalcPlayerStats(true);
    game.bossFightActive = false;
    game.victoryShown = false;
    ui.bossHud.classList.add('hidden');
    sound.setTension(false);
    spawnEnemies();
  }

  function showVictory(isWitch) {
    if (game.victoryShown) return;
    game.victoryShown = true;
    showBanner(isWitch ? 'FORNACE SPENTA' : 'BESTIA ABBATTUTA', '#f0d58c');
    if (!isWitch && !game.bossRush) {
      setTimeout(() => {
        showGameModal('IL GRANDE LUPO È CADUTO',
          '<p>Il Lupo giace come giaceva la nonna: con gli occhi aperti e niente dentro.</p>' +
          '<p class="mt-2 text-[#ff8844]">Oltre la Capanna di Marzapane si è aperto il passaggio verso <strong>La Fornace della Strega</strong>!</p>' +
          '<p class="mt-2 text-[#c9a24b]">Puoi proseguire a nord per affrontare la Strega del Forno, oppure tornare dal Taglialegna Cieco alla Lanterna.</p>',
          [
            { label: 'PROSEGUI NELLA FORESTA', primary: true, action: () => { ui.gameModal.classList.add('hidden'); game.paused = false; } },
            { label: 'TORNA AL TITOLO', action: toTitle }
          ]);
      }, 1800);
      return;
    }
    setTimeout(() => {
      const hasThird = game.woodcutterQuest >= 2;
      const btns = [
        { label: 'FINALE I: SPEGNI LA FORNACE (Cenere Quieta)', primary: true, action: () => showEndingDetail(1) },
        { label: 'FINALE II: RIACCENDI LE BRACI (Signora del Forno)', action: () => showEndingDetail(2) }
      ];
      if (hasThird) {
        btns.push({ label: 'FINALE III: SPEZZA IL PATTO (Oltre la Fiaba)', action: () => showEndingDetail(3) });
      }
      showGameModal(game.bossRush ? 'SFIDA DEI GUARDIANI COMPIUTA' : 'SCEGLI IL DESTINO DELLA FORESTA',
        '<p>Le braci della Strega tremano davanti a te. Il fuoco della Fornace attende una sola parola.</p>' +
        (hasThird ? '<p class="mt-2 text-[#f0d58c]">Il patto del Taglialegna Cieco ti offre una terza via.</p>' : ''),
        btns);
    }, 1800);
  }

  function showEndingDetail(endingId) {
    const texts = {
      1: { title: 'FINALE I — CENERE QUIETA', body: '<p>Soffi sulle ultime braci. La Foresta Nera si addormenta sotto una neve silenziosa, e la Lanterna resta accesa come unico faro.</p>' },
      2: { title: 'FINALE II — SIGNORA DEL FORNO', body: '<p>Raccolta la fiamma della Strega nel tuo cappuccio, la Fornace torna a ruggire. Un nuovo guardiano veglia sulla Capanna di Marzapane.</p>' },
      3: { title: 'FINALE III — OLTRE LA FIABA', body: '<p>Spezzi la Lanterna e il Forno insieme al Taglialegna. Per la prima volta, le ombre dei Fratelli Grimm si dissolvono all\'alba.</p>' }
    };
    const e = texts[endingId] || texts[1];
    showGameModal(e.title,
      e.body + '<p class="mt-2 text-[#c9a24b]">Puoi iniziare una <strong>Favola Oscura II (New Game+)</strong> conservando livello, armi e reliquie.</p>',
      [
        { label: `FAVOLA OSCURA II (NG+${game.ngPlus + 1})`, primary: true, action: () => { game.ngPlus++; unlockAchievement('ng_plus'); resetNewGame(true); startGame(true); } },
        { label: 'NUOVA FAVOLA (DA ZERO)', action: () => { resetNewGame(false); startGame(false); } },
        { label: 'TORNA AL TITOLO', action: toTitle }
      ]);
  }

  /* ===================================================================== */
  /* 12. UPDATE                                                            */
  /* ===================================================================== */
  function update(dt) {
    if (!game.running || game.paused) return;
    game.time += dt;
    if (player.emberBuff > 0) player.emberBuff = Math.max(0, player.emberBuff - dt);
    pollGamepad();
    const zone = player.y > 680 ? 'clearing' : 'forest';
    sound.updateMusic(dt, zone, game.bossFightActive || game.witchFightActive);
    if (game.hitStop > 0) { game.hitStop -= dt; return; }
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 28);
    updatePlayer(dt);
    updateEnemies(dt);
    updateBoss(dt);
    updateWitchBoss(dt);
    updateHazards(dt);
    updateProjectiles(dt);
    updateEffects(dt);
    updateCamera(dt);
    updateHUD();
  }

  function updatePlayer(dt) {
    if (player.invulnTimer > 0) player.invulnTimer -= dt;
    if (player.comboWindow > 0) player.comboWindow -= dt;
    if (player.parryWindow > 0) player.parryWindow -= dt;
    if (player.staminaRegenDelay > 0) player.staminaRegenDelay -= dt;
    else if (player.state === 'idle') player.stamina = Math.min(player.maxStamina, player.stamina + 34 * dt);

    if (player.state === 'dead') {
      player.stateTimer -= dt;
      if (player.stateTimer <= 0) respawnAtLantern();
      return;
    }

    if (player.state === 'idle') {
      const move = getMoveVector();
      player.x += move.x * 185 * dt;
      player.y += move.y * 185 * dt;
      if (Math.hypot(move.x, move.y) > 0.1) player.angle = Math.atan2(move.y, move.x);
    } else if (player.state === 'dodge') {
      player.stateTimer -= dt;
      player.x += player.dodgeDir.x * 390 * dt;
      player.y += player.dodgeDir.y * 390 * dt;
      if (Math.random() < 0.6) game.afterimages.push({ x: player.x, y: player.y, alpha: 0.45 });
      if (player.stateTimer <= 0) player.state = 'idle';
    } else if (player.state === 'attack' || player.state === 'heavy') {
      player.stateTimer -= dt;
      const isHeavy = player.state === 'heavy';
      if (player.stateTimer > (isHeavy ? 0.22 : 0.12)) {
        const step = isHeavy ? 65 : 95;
        player.x += Math.cos(player.angle) * step * dt;
        player.y += Math.sin(player.angle) * step * dt;
      }
      const hitTime = isHeavy ? 0.24 : 0.14;
      if (!player.attackHitDone && player.stateTimer <= hitTime) {
        player.attackHitDone = true;
        performPlayerHitCheck(isHeavy);
      }
      if (player.stateTimer <= 0) player.state = 'idle';
    } else if (player.state === 'parry' || player.state === 'heal') {
      player.stateTimer -= dt;
      if (player.stateTimer <= 0) player.state = 'idle';
    }
    resolveWalkable(player);
  }

  function performPlayerHitCheck(isHeavy) {
    const w = C.WEAPONS[player.weapon] || C.WEAPONS.axe;
    const finisher = !isHeavy && player.comboStep === 3;
    const range = isHeavy ? w.range + 12 : (finisher ? w.range + 14 : w.range);
    const arc = isHeavy ? w.arc + 0.25 : (finisher ? w.arc + 0.55 : w.arc);
    let baseDmg = Math.round(getAttackDamage(isHeavy) * (finisher ? 1.25 : 1));
    if (player.emberBuff > 0) baseDmg = Math.round(baseDmg * 1.35);
    if (player.weapon === 'bell' && isHeavy) {
      game.shockwaves.push({ x: player.x + Math.cos(player.angle) * 28, y: player.y + Math.sin(player.angle) * 28, r: 10, maxR: 88, speed: 260, hit: true });
    }
    for (const cr of game.destructibles) {
      if (cr.broken) continue;
      if (Math.hypot(cr.x - player.x, cr.y - player.y) <= range + 22) {
        cr.broken = true;
        player.crumbs += cr.crumbs;
        spawnParticles(cr.x, cr.y, '#c9a24b', 14, 130);
        addFloatingText(cr.x, cr.y - 20, `+${cr.crumbs} ✦`, '#f0d58c');
        sound.playHit(false);
      }
    }
    const targets = enemies.slice();
    if (boss && game.bossFightActive && boss.state !== 'dead') targets.push(boss);
    if (witchBoss && game.witchFightActive && witchBoss.state !== 'dead') targets.push(witchBoss);
    for (const t of targets) {
      if (t.state === 'dead') continue;
      const dx = t.x - player.x, dy = t.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + t.radius) continue;
      let diff = Math.atan2(dy, dx) - player.angle;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      if (Math.abs(diff) > arc) continue;

      const isRiposte = t.state === 'stunned' && dist < 78;
      const dmg = isRiposte ? Math.round(baseDmg * w.riposteMult) : baseDmg;
      t.hp -= dmg;
      t.flashTimer = 0.16;
      if (isRiposte) {
        t.state = 'chase';
        sound.playParry();
        game.hitStop = 0.11;
        game.shake = 12;
        spawnParticles(t.x, t.y, '#ffe599', 28, 210);
        addFloatingText(t.x, t.y - 42, 'COLPO CRITICO!', '#ffe599');
        addFloatingText(t.x, t.y - 22, `-${dmg}`, '#ff4455');
        unlockAchievement('first_parry');
        if (player.relic === 'mirror_shard') {
          player.hp = Math.min(player.maxHp, player.hp + 10);
          addFloatingText(player.x, player.y - 26, '+10 HP', '#74b566');
        }
      } else {
        sound.playHit(isHeavy);
        game.hitStop = isHeavy ? 0.065 : 0.03;
        game.shake = isHeavy ? 8 : 4;
        spawnParticles(t.x, t.y, '#a81c24', isHeavy ? 20 : 12, 160);
        addFloatingText(t.x, t.y - 25, `${dmg}`, isHeavy ? '#f0c869' : '#e8dec8');
        if (isHeavy && t !== boss) { t.state = 'stunned'; t.stateTimer = 0.65; }
      }
      addBloodstain(t.x, t.y);

      if (t.hp <= 0) {
        t.hp = 0;
        t.state = 'dead';
        if (game.lockedTarget === t) game.lockedTarget = null;
        if (t.type) game.bestiary[t.type] = (game.bestiary[t.type] || 0) + 1;
        if (Object.keys(C.BESTIARY).every((k) => (game.bestiary[k] || 0) > 0)) {
          unlockAchievement('full_bestiary');
        }
        const baseCrumbs = t.crumbs || t.crumbsReward || 30;
        const gained = player.relic === 'gold_crumb' ? Math.round(baseCrumbs * 1.3) : baseCrumbs;
        player.crumbs += gained;
        if (player.relic === 'mirror_shard' && !isRiposte) {
          player.hp = Math.min(player.maxHp, player.hp + 10);
        }
        spawnParticles(t.x, t.y, '#f0c869', 22, 140);
        if (t === boss) {
          game.bossDefeated = true;
          game.bossFightActive = false;
          ui.bossHud.classList.add('hidden');
          sound.setTension(false);
          sound.playLantern();
          unlockAchievement('wolf_slayer');
          if (!game.bossDamagedPlayer) unlockAchievement('no_hit_boss');
          saveGame();
          if (game.bossRush && witchBoss && witchBoss.state !== 'dead') {
            toast('Prossimo Guardiano: La Strega del Forno!');
            setTimeout(() => { if (game.running) enterFurnaceArena(); }, 1600);
          } else {
            showVictory(false);
          }
        } else if (t === witchBoss) {
          game.witchDefeated = true;
          game.witchFightActive = false;
          ui.bossHud.classList.add('hidden');
          sound.setTension(false);
          sound.playLantern();
          unlockAchievement('witch_slayer');
          if (!game.bossDamagedPlayer) unlockAchievement('no_hit_boss');
          saveGame();
          showVictory(true);
        }
      }
    }
  }

  function updateEnemies(dt) {
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.cooldown > 0) e.cooldown -= dt;
      const dx = player.x - e.x, dy = player.y - e.y;
      const dist = Math.hypot(dx, dy);

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
        continue;
      }
      if (e.state === 'idle') {
        if (dist < 260 && player.state !== 'dead') e.state = 'chase';
      } else if (e.state === 'chase') {
        if (dist > 380 || player.state === 'dead') { e.state = 'idle'; continue; }
        e.angle = Math.atan2(dy, dx);
        if (dist > e.range * 0.85) {
          e.x += Math.cos(e.angle) * e.speed * dt;
          e.y += Math.sin(e.angle) * e.speed * dt;
        } else if (e.cooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = e.type === 'hound' ? 0.36 : 0.5;
          e.targetDir = { x: dx / (dist || 1), y: dy / (dist || 1) };
          e.hitDone = false;
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.25;
          if (e.type === 'crow' || e.type === 'cinder') {
            const spd = e.type === 'cinder' ? 300 : 260;
            game.projectiles.push({ x: e.x, y: e.y, vx: e.targetDir.x * spd, vy: e.targetDir.y * spd, dmg: e.dmg, radius: 6, life: 1.5 });
            e.hitDone = true;
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.type === 'hound') {
          e.x += e.targetDir.x * 290 * dt;
          e.y += e.targetDir.y * 290 * dt;
        }
        if (!e.hitDone && dist < e.radius + player.radius + 26) {
          e.hitDone = true;
          damagePlayer(e.dmg, e);
        }
        if (e.stateTimer <= 0) { e.state = 'chase'; e.cooldown = 1.1; }
      }
      /* durante il duello col Lupo i servi restano fuori dall'arena */
      if (game.bossFightActive && e.y < FOG_GATE.y + e.radius) e.y = FOG_GATE.y + e.radius;
      resolveWalkable(e);
    }
  }

  function updateBoss(dt) {
    if (!boss || !game.bossFightActive || boss.state === 'dead') return;
    if (boss.flashTimer > 0) boss.flashTimer -= dt;
    if (boss.cooldown > 0) boss.cooldown -= dt;

    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      boss.state = 'howl';
      boss.stateTimer = 0.85;
      ui.bossPhaseTag.textContent = 'FASE II — FURIA NERA';
      ui.bossPhaseTag.style.color = '#e64952';
      sound.playBossRoar();
      game.shake = 12;
      game.shockwaves.push({ x: boss.x, y: boss.y, r: 20, maxR: 250, dmg: 26, hit: false });
      return;
    }

    const dx = player.x - boss.x, dy = player.y - boss.y;
    const dist = Math.hypot(dx, dy);

    if (boss.state === 'stunned') {
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) boss.state = 'chase';
      return;
    }

    if (boss.state === 'idle' || boss.state === 'chase') {
      boss.angle = Math.atan2(dy, dx);
      const speed = boss.phase === 2 ? 155 : 120;
      if (dist > 75) { boss.x += Math.cos(boss.angle) * speed * dt; boss.y += Math.sin(boss.angle) * speed * dt; }
      if (boss.cooldown <= 0 && player.state !== 'dead') {
        const roll = Math.random();
        boss.targetDir = { x: dx / (dist || 1), y: dy / (dist || 1) };
        boss.hitDone = false;
        if (boss.phase === 2 && roll < 0.35) {
          boss.state = 'howl'; boss.stateTimer = 0.75;
          sound.playBossRoar();
          game.shockwaves.push({ x: boss.x, y: boss.y, r: 20, maxR: 230, dmg: 24, hit: false });
        } else if (boss.phase === 2 && roll < 0.7) {
          boss.state = 'telegraph'; boss.stateTimer = 0.42; boss.dashCount = 3;
        } else if (dist < 110) {
          boss.state = 'bite'; boss.stateTimer = 0.48;
        } else {
          boss.state = 'telegraph'; boss.stateTimer = 0.52; boss.dashCount = 1;
        }
      }
    } else if (boss.state === 'telegraph') {
      boss.stateTimer -= dt;
      boss.angle = Math.atan2(dy, dx);
      boss.targetDir = { x: dx / (dist || 1), y: dy / (dist || 1) };
      if (boss.stateTimer <= 0) {
        boss.state = 'lunge'; boss.stateTimer = 0.32; boss.hitDone = false;
        sound.playSwing(true);
      }
    } else if (boss.state === 'lunge') {
      boss.stateTimer -= dt;
      const speed = boss.phase === 2 ? 460 : 380;
      boss.x += boss.targetDir.x * speed * dt;
      boss.y += boss.targetDir.y * speed * dt;
      if (Math.random() < 0.5) game.afterimages.push({ x: boss.x, y: boss.y, alpha: 0.35, r: boss.radius });
      if (!boss.hitDone && dist < boss.radius + player.radius + 16) {
        boss.hitDone = true;
        damagePlayer(boss.phase === 2 ? 28 : 22, boss);
      }
      if (boss.stateTimer <= 0) {
        boss.dashCount--;
        if (boss.dashCount > 0) { boss.state = 'telegraph'; boss.stateTimer = 0.24; }
        else { boss.state = 'chase'; boss.cooldown = boss.phase === 2 ? 0.9 : 1.35; }
      }
    } else if (boss.state === 'bite') {
      boss.stateTimer -= dt;
      if (!boss.hitDone && boss.stateTimer < 0.22 && dist < boss.radius + player.radius + 32) {
        boss.hitDone = true;
        damagePlayer(25, boss);
      }
      if (boss.stateTimer <= 0) { boss.state = 'chase'; boss.cooldown = 1.0; }
    } else if (boss.state === 'howl') {
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) { boss.state = 'chase'; boss.cooldown = 1.25; }
    }
    resolveWalkable(boss);
  }

  function updateWitchBoss(dt) {
    if (!witchBoss || !game.witchFightActive || witchBoss.state === 'dead') return;
    if (witchBoss.flashTimer > 0) witchBoss.flashTimer -= dt;
    if (witchBoss.cooldown > 0) witchBoss.cooldown -= dt;

    if (witchBoss.phase === 1 && witchBoss.hp <= witchBoss.maxHp * 0.5) {
      witchBoss.phase = 2;
      witchBoss.state = 'nova';
      witchBoss.stateTimer = 0.85;
      ui.bossPhaseTag.textContent = 'FASE II — FORNO INFERNALE';
      ui.bossPhaseTag.style.color = '#ff4455';
      sound.playBossRoar();
      game.shake = 12;
      game.shockwaves.push({ x: witchBoss.x, y: witchBoss.y, r: 20, maxR: 260, dmg: 28, hit: false });
      enemies.push(createEnemy('cinder', witchBoss.x - 110, witchBoss.y + 80));
      return;
    }

    const dx = player.x - witchBoss.x, dy = player.y - witchBoss.y;
    const dist = Math.hypot(dx, dy);
    witchBoss.angle = Math.atan2(dy, dx);

    if (witchBoss.state === 'stunned') {
      witchBoss.stateTimer -= dt;
      if (witchBoss.stateTimer <= 0) witchBoss.state = 'chase';
      return;
    }

    if (witchBoss.state === 'idle' || witchBoss.state === 'chase') {
      const speed = witchBoss.phase === 2 ? 110 : 82;
      if (dist > 170) {
        witchBoss.x += Math.cos(witchBoss.angle) * speed * dt;
        witchBoss.y += Math.sin(witchBoss.angle) * speed * dt;
      } else if (dist < 110) {
        witchBoss.x -= Math.cos(witchBoss.angle) * speed * 0.8 * dt;
        witchBoss.y -= Math.sin(witchBoss.angle) * speed * 0.8 * dt;
      }
      if (witchBoss.cooldown <= 0 && player.state !== 'dead') {
        witchBoss.state = 'windup';
        witchBoss.stateTimer = witchBoss.phase === 2 ? 0.45 : 0.6;
        witchBoss.attackKind = Math.random() < 0.35 ? 'nova' : 'volley';
      }
    } else if (witchBoss.state === 'windup') {
      witchBoss.stateTimer -= dt;
      if (witchBoss.stateTimer <= 0) {
        if (witchBoss.attackKind === 'nova') {
          witchBoss.state = 'nova';
          witchBoss.stateTimer = 0.55;
          game.shockwaves.push({ x: witchBoss.x, y: witchBoss.y, r: 16, maxR: 220, dmg: 26, hit: false });
          sound.playBossRoar();
        } else {
          witchBoss.state = 'chase';
          witchBoss.cooldown = witchBoss.phase === 2 ? 1.05 : 1.45;
          const count = witchBoss.phase === 2 ? 3 : 2;
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.28;
            const a = witchBoss.angle + spread;
            game.projectiles.push({
              x: witchBoss.x, y: witchBoss.y,
              vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
              dmg: Math.round(20 * witchBoss.dmgMult), radius: 8, life: 1.8
            });
          }
          sound.playSwing(true);
        }
      }
    } else if (witchBoss.state === 'nova') {
      witchBoss.stateTimer -= dt;
      if (witchBoss.stateTimer <= 0) { witchBoss.state = 'chase'; witchBoss.cooldown = 1.3; }
    }
    resolveWalkable(witchBoss);
  }

  let prevPadButtons = [];
  function pollGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads && pads[0];
    if (!gp) return;
    const ax = Math.abs(gp.axes[0] || 0) > 0.2 ? gp.axes[0] : 0;
    const ay = Math.abs(gp.axes[1] || 0) > 0.2 ? gp.axes[1] : 0;
    keys['gp_x'] = ax; keys['gp_y'] = ay;
    const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
    if (Math.hypot(rx, ry) > 0.35 && !game.lockedTarget) {
      player.angle = Math.atan2(ry, rx);
    }
    const pressed = (idx) => gp.buttons[idx] && gp.buttons[idx].pressed && !prevPadButtons[idx];
    if (pressed(0)) triggerDodge();
    if (pressed(2)) triggerLightAttack();
    if (pressed(3)) triggerHeavyAttack();
    if (pressed(4)) triggerParry();
    if (pressed(5) || pressed(11)) toggleLockOn();
    if (pressed(1)) triggerInteract();
    if (pressed(12)) triggerHeal();
    prevPadButtons = gp.buttons.map((b) => !!b.pressed);
  }

  function updateHazards(dt) {
    // Ember vents in Furnace
    for (const v of game.emberVents) {
      v.timer = (v.timer + dt) % 4.0;
      v.phase = v.timer > 3.1 ? 'erupt' : (v.timer > 2.2 ? 'warn' : 'idle');
      if (v.phase === 'erupt' && Math.hypot(player.x - v.x, player.y - v.y) < 34) {
        damagePlayer(14);
      }
    }
    // Briar slow
    let inBriar = false;
    for (const d of worldDecor) {
      if (d.type === 'briar' && Math.hypot(player.x - d.x, player.y - d.y) < d.size + 8) {
        inBriar = true;
        break;
      }
    }
    if (inBriar && player.state === 'idle' && (player.vx || player.vy)) {
      player.x -= (player.vx || 0) * dt * 0.32;
      player.y -= (player.vy || 0) * dt * 0.32;
    }
  }

  function updateProjectiles(dt) {
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      const p = game.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (Math.hypot(p.x - player.x, p.y - player.y) < p.radius + player.radius) {
        damagePlayer(p.dmg);
        game.projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0) game.projectiles.splice(i, 1);
    }
  }

  function updateEffects(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }
    for (let i = game.afterimages.length - 1; i >= 0; i--) {
      game.afterimages[i].alpha -= dt * 1.8;
      if (game.afterimages[i].alpha <= 0) game.afterimages.splice(i, 1);
    }
    for (let i = game.shockwaves.length - 1; i >= 0; i--) {
      const sw = game.shockwaves[i];
      sw.r += 340 * dt;
      const dist = Math.hypot(player.x - sw.x, player.y - sw.y);
      if (!sw.hit && Math.abs(dist - sw.r) < 22) { sw.hit = true; damagePlayer(sw.dmg); }
      if (sw.r >= sw.maxR) game.shockwaves.splice(i, 1);
    }
    for (let i = game.floatingTexts.length - 1; i >= 0; i--) {
      const ft = game.floatingTexts[i];
      ft.y -= 35 * dt;
      ft.life -= dt;
      if (ft.life <= 0) game.floatingTexts.splice(i, 1);
    }
  }

  function updateCamera(dt) {
    const k = 1 - Math.exp(-7 * dt);
    let tx = player.x;
    let ty = player.y;
    if (game.lockedTarget && game.lockedTarget.state !== 'dead') {
      tx = C.lerp(player.x, game.lockedTarget.x, 0.22);
      ty = C.lerp(player.y, game.lockedTarget.y, 0.22);
    }
    game.camera.x += (tx - game.camera.x) * k;
    game.camera.y += (ty - game.camera.y) * k;
  }

  function updateHUD() {
    const hpPct = (player.hp / player.maxHp) * 100;
    ui.hpBar.style.width = `${hpPct}%`;
    ui.hpBarGhost.style.width = `${hpPct}%`;
    ui.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    ui.staminaBar.style.width = `${(player.stamina / player.maxStamina) * 100}%`;
    ui.flaskCount.textContent = player.flasks;
    if (ui.emberDustCount) ui.emberDustCount.textContent = player.emberDust;
    if (ui.baitStoneCount) ui.baitStoneCount.textContent = player.baitStone;
    ui.crumbsCount.textContent = player.crumbs;
    ui.hudLevel.textContent = `LV. ${player.level}`;
    if (ui.ngPlusBadge) {
      ui.ngPlusBadge.classList.toggle('hidden', game.ngPlus <= 0);
      ui.ngPlusBadge.textContent = `NG+${game.ngPlus}`;
    }

    if (player.y > 680) ui.zoneBadge.textContent = 'RADURA DELLA LANTERNA';
    else if (player.y > -250) ui.zoneBadge.textContent = 'IL SENTIERO DEI ROVI';
    else if (player.y > -1000) ui.zoneBadge.textContent = 'CAPANNA DI MARZAPANE';
    else ui.zoneBadge.textContent = 'LA FORNACE DELLA STREGA';

    if (boss && game.bossFightActive) {
      const bPct = Math.max(0, (boss.hp / boss.maxHp) * 100);
      ui.bossHpBar.style.width = `${bPct}%`;
      ui.bossHpGhost.style.width = `${bPct}%`;
    } else if (witchBoss && game.witchFightActive) {
      const wPct = Math.max(0, (witchBoss.hp / witchBoss.maxHp) * 100);
      ui.bossHpBar.style.width = `${wPct}%`;
      ui.bossHpGhost.style.width = `${wPct}%`;
    }

    let prompt = '';
    if (game.droppedCrumbs && Math.hypot(player.x - game.droppedCrumbs.x, player.y - game.droppedCrumbs.y) < 65) {
      prompt = `[F] RECUPERA ${game.droppedCrumbs.amount} BRICIOLE`;
    } else if (Math.hypot(player.x - WOODCUTTER_POS.x, player.y - WOODCUTTER_POS.y) < 70) {
      prompt = '[F] PARLA COL TAGLIALEGNA CIECO';
    } else if (Math.hypot(player.x - LANTERN_POS.x, player.y - LANTERN_POS.y) < 75) {
      prompt = '[F] RIPOSA ALLA LANTERNA';
    } else if (game.honeyShards.some((s) => !s.collected && Math.hypot(player.x - s.x, player.y - s.y) < 55)) {
      prompt = '[F] RACCOGLI SCHEGGIA DI MIELE';
    } else if (game.bossDefeated && Math.hypot(player.x - SHORTCUT_POS.x, player.y - SHORTCUT_POS.y) < 65) {
      prompt = game.shortcutOpen ? '[F] TORNA ALLA RADURA' : '[F] APRI SCORCIATOIA';
    } else if (game.shortcutOpen && Math.hypot(player.x - RETURN_POS.x, player.y - RETURN_POS.y) < 65) {
      prompt = '[F] VAI ALLA FORNACE';
    } else if (!game.bossDefeated && !game.bossFightActive && Math.abs(player.x - FOG_GATE.x) < 85 && Math.abs(player.y - FOG_GATE.y) < 55) {
      prompt = '[F] ATTRAVERSA LA NEBBIA';
    } else if (game.bossDefeated && !game.witchDefeated && !game.witchFightActive && Math.abs(player.x - FURNACE_GATE.x) < 85 && Math.abs(player.y - FURNACE_GATE.y) < 55) {
      prompt = '[F] ENTRA NELLA FORNACE';
    }
    if (prompt) { ui.interactPrompt.textContent = prompt; ui.interactPrompt.classList.remove('hidden'); }
    else ui.interactPrompt.classList.add('hidden');
  }

  /* ===================================================================== */
  /* 13. RENDER                                                            */
  /* ===================================================================== */
  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (viewMode !== '2d' && window.Grimm3D && !window.Grimm3D.failed) {
      window.Grimm3D.render({
        time: game.time,
        camera: game.camera,
        shake: game.shake,
        player,
        enemies,
        boss,
        witchBoss,
        trees: worldTrees,
        decor: worldDecor,
        lanternPos: LANTERN_POS,
        woodcutterPos: WOODCUTTER_POS,
        shortcutPos: SHORTCUT_POS,
        returnPos: RETURN_POS,
        shortcutOpen: game.shortcutOpen,
        honeyShards: game.honeyShards,
        destructibles: game.destructibles,
        emberVents: game.emberVents,
        hutPos: HUT_POS,
        fogGate: FOG_GATE,
        bossDefeated: game.bossDefeated,
        bossFightActive: game.bossFightActive,
        witchDefeated: game.witchDefeated,
        witchFightActive: game.witchFightActive,
        droppedCrumbs: game.droppedCrumbs,
        lockedTarget: game.lockedTarget,
        shockwaves: game.shockwaves,
        projectiles: game.projectiles,
        afterimages: game.afterimages,
        particles: game.particles
      });
      if (window.Grimm3D.ready) {
        ctx.clearRect(0, 0, width, height);
        render3DOverlay();
        drawMinimap();
        return;
      }
    }

    ctx.fillStyle = '#0a0c0b';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    const sx = (Math.random() - 0.5) * game.shake;
    const sy = (Math.random() - 0.5) * game.shake;
    ctx.translate(width / 2 - game.camera.x + sx, height / 2 - game.camera.y + sy);

    drawWorldGround();
    drawBloodstains();
    if (LANTERN_POS.y <= player.y) drawLantern();
    if (HUT_POS.y <= player.y) drawHut();
    drawFogGate();
    drawDroppedCrumbs();

    drawTreesBehind();
    if (game.lockedTarget && game.lockedTarget.state !== 'dead') {
      ctx.save();
      ctx.strokeStyle = '#f0c869';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(game.lockedTarget.x, game.lockedTarget.y, game.lockedTarget.radius + 12, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    drawAfterimages();
    drawShockwaves();
    drawEnemies();
    drawBoss();
    drawPlayer();
    drawProjectiles();
    drawTreesAhead();
    if (LANTERN_POS.y > player.y) drawLantern();
    if (HUT_POS.y > player.y) drawHut();
    drawParticles();
    drawFloatingTexts();

    ctx.restore();
    drawAtmosphereOverlay();
    drawMinimap();
  }

  function drawMinimap() {
    const mc = ui.minimapCanvas;
    if (!mc || !settings.minimap || !game.running) return;
    const mctx = mc.getContext('2d');
    const mw = mc.width, mh = mc.height;
    mctx.clearRect(0, 0, mw, mh);
    const mapX = (wx) => mw / 2 + wx * 0.11;
    const mapY = (wy) => (wy + 2550) * (mh / 3750);
    // Corridor & arenas
    mctx.fillStyle = 'rgba(40, 52, 42, 0.7)';
    mctx.fillRect(mapX(-210), mapY(-250), 420 * 0.11, 1400 * (mh / 3750));
    mctx.fillStyle = 'rgba(55, 36, 36, 0.7)';
    mctx.fillRect(mapX(-175), mapY(-1750), 350 * 0.11, 750 * (mh / 3750));
    mctx.beginPath(); mctx.arc(mapX(0), mapY(-640), 370 * 0.11, 0, TAU); mctx.fill();
    mctx.beginPath(); mctx.arc(mapX(0), mapY(-2120), 370 * 0.11, 0, TAU); mctx.fill();
    // Lantern & Shards & Crumbs
    mctx.fillStyle = '#ffb45a';
    mctx.beginPath(); mctx.arc(mapX(LANTERN_POS.x), mapY(LANTERN_POS.y), 3.5, 0, TAU); mctx.fill();
    for (const s of game.honeyShards) {
      if (s.collected) continue;
      mctx.fillStyle = '#ffd166';
      mctx.fillRect(mapX(s.x) - 2, mapY(s.y) - 2, 4, 4);
    }
    if (game.droppedCrumbs) {
      mctx.fillStyle = '#fff0a0';
      mctx.beginPath(); mctx.arc(mapX(game.droppedCrumbs.x), mapY(game.droppedCrumbs.y), 3, 0, TAU); mctx.fill();
    }
    // Enemies
    mctx.fillStyle = '#e64952';
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      mctx.fillRect(mapX(e.x) - 1.5, mapY(e.y) - 1.5, 3, 3);
    }
    // Player
    mctx.fillStyle = '#ffffff';
    mctx.beginPath(); mctx.arc(mapX(player.x), mapY(player.y), 3.5, 0, TAU); mctx.fill();
  }

  function toggleMinimap() {
    settings.minimap = !settings.minimap;
    saveSettings();
    if (ui.minimapCanvas) ui.minimapCanvas.classList.toggle('hidden', !settings.minimap);
    toast(settings.minimap ? 'Minimappa attivata' : 'Minimappa nascosta');
  }

  function drawWorldGround() {
    ctx.fillStyle = '#151d17';
    ctx.beginPath(); ctx.ellipse(0, 920, 320, 230, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(201, 162, 75, 0.22)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(LANTERN_POS.x, LANTERN_POS.y, 70, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#121814';
    ctx.fillRect(-230, -250, 460, 950);
    ctx.strokeStyle = 'rgba(232, 222, 200, 0.06)'; ctx.lineWidth = 65; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 920);
    for (let y = 850; y >= -250; y -= 60) ctx.lineTo(Math.sin(y * 0.01) * 40, y);
    ctx.stroke();
    ctx.fillStyle = '#161318';
    ctx.beginPath(); ctx.arc(ARENA_CENTER.x, ARENA_CENTER.y, ARENA_CENTER.radius, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(168, 28, 36, 0.25)'; ctx.lineWidth = 4; ctx.stroke();

    for (const d of worldDecor) {
      const key = d.type === 'stone' ? 'stone' : d.type === 'briar' ? 'briar' : 'fern';
      if (drawArt(key, d.x, d.y, d.size * 2.6, 0, 0.55)) continue;
      ctx.fillStyle = d.type === 'stone' ? 'rgba(160, 155, 145, 0.16)' : 'rgba(28, 45, 32, 0.45)';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, TAU); ctx.fill();
    }
  }

  function drawHut() {
    const y = HUT_POS.y;
    if (!drawArt('hut', HUT_POS.x, y, 210)) {
      ctx.fillStyle = '#1c1518'; ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 1.5;
      ctx.fillRect(-75, y - 35, 150, 75); ctx.strokeRect(-75, y - 35, 150, 75);
      ctx.fillStyle = 'rgba(240, 180, 70, 0.75)';
      ctx.fillRect(-45, y - 10, 22, 22); ctx.fillRect(23, y - 10, 22, 22);
    }
  }

  function drawBloodstains() {
    for (const b of game.bloodstains) {
      ctx.fillStyle = `rgba(120, 16, 22, ${b.alpha})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
    }
  }

  function drawLantern() {
    const flicker = Math.sin(game.time * 9) * 14 + Math.cos(game.time * 15) * 6;
    const grad = ctx.createRadialGradient(LANTERN_POS.x, LANTERN_POS.y, 6, LANTERN_POS.x, LANTERN_POS.y, 175 + flicker);
    grad.addColorStop(0, 'rgba(255, 210, 110, 0.55)');
    grad.addColorStop(0.4, 'rgba(201, 140, 50, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(LANTERN_POS.x, LANTERN_POS.y, 190, 0, TAU); ctx.fill();
    if (drawArt('lantern', LANTERN_POS.x, LANTERN_POS.y, 96)) return;
    ctx.fillStyle = '#2c282e'; ctx.fillRect(LANTERN_POS.x - 4, LANTERN_POS.y - 26, 8, 28);
    ctx.fillStyle = '#ffe299'; ctx.beginPath(); ctx.arc(LANTERN_POS.x, LANTERN_POS.y - 26, 7, 0, TAU); ctx.fill();
  }

  function drawFogGate() {
    if (game.bossDefeated) return;
    const pulse = 0.55 + Math.sin(game.time * 3) * 0.18;
    const grad = ctx.createLinearGradient(0, FOG_GATE.y - 18, 0, FOG_GATE.y + 18);
    grad.addColorStop(0, 'rgba(220, 215, 200, 0)');
    grad.addColorStop(0.5, `rgba(225, 218, 200, ${pulse})`);
    grad.addColorStop(1, 'rgba(220, 215, 200, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(FOG_GATE.x - FOG_GATE.width / 2, FOG_GATE.y - 18, FOG_GATE.width, 36);
  }

  function drawDroppedCrumbs() {
    if (!game.droppedCrumbs) return;
    const { x, y } = game.droppedCrumbs;
    const glow = 24 + Math.sin(game.time * 6) * 6;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, glow);
    grad.addColorStop(0, 'rgba(255, 230, 140, 0.95)');
    grad.addColorStop(1, 'rgba(201, 162, 75, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, glow, 0, TAU); ctx.fill();
  }

  function drawAfterimages() {
    for (const a of game.afterimages) {
      ctx.fillStyle = `rgba(168, 28, 36, ${a.alpha})`;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r || player.radius, 0, TAU); ctx.fill();
    }
  }

  function drawShockwaves() {
    for (const sw of game.shockwaves) {
      ctx.strokeStyle = `rgba(190, 35, 45, ${1 - sw.r / sw.maxR})`;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, TAU); ctx.stroke();
    }
  }

  function drawPlayer() {
    if (player.state === 'dead') return;
    const pGlow = ctx.createRadialGradient(player.x, player.y, 4, player.x, player.y, 110);
    pGlow.addColorStop(0, 'rgba(232, 222, 200, 0.14)');
    pGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pGlow;
    ctx.beginPath(); ctx.arc(player.x, player.y, 110, 0, TAU); ctx.fill();

    if (player.state === 'attack' || player.state === 'heavy') {
      const heavy = player.state === 'heavy';
      ctx.strokeStyle = heavy ? 'rgba(240, 200, 105, 0.85)' : 'rgba(232, 222, 200, 0.8)';
      ctx.lineWidth = heavy ? 8 : 5;
      ctx.beginPath(); ctx.arc(player.x, player.y, heavy ? 54 : 42, player.angle - 1.1, player.angle + 1.1); ctx.stroke();
    }
    if (player.state === 'parry') {
      ctx.strokeStyle = player.parryWindow > 0 ? '#ffe599' : '#c9a24b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(player.x, player.y, 24, player.angle - 0.9, player.angle + 0.9); ctx.stroke();
    }

    ctx.save();
    ctx.globalAlpha = player.invulnTimer > 0 && Math.floor(game.time * 25) % 2 === 0 ? 0.35 : 1;
    const ok = drawArt('player', player.x, player.y, 52, player.angle);
    if (!ok) {
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      ctx.fillStyle = '#a81c24';
      ctx.beginPath(); ctx.arc(0, 0, player.radius, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e8dec8'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#d8d2c5'; ctx.fillRect(10, -2.5, 18, 5);
    }
    ctx.restore();
  }

  function drawEnemies() {
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      if (e.state === 'windup') {
        ctx.strokeStyle = 'rgba(230, 73, 82, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 7, 0, TAU); ctx.stroke();
      }
      const ok = drawArt(e.type, e.x, e.y, e.radius * 3.4, e.angle, e.flashTimer > 0 ? 0.5 : 1);
      if (!ok) {
        ctx.save(); ctx.translate(e.x, e.y);
        ctx.fillStyle = e.flashTimer > 0 ? '#ffffff' : (e.state === 'stunned' ? '#c9a24b' : e.color);
        ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#0c0b0e'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#e64952';
        ctx.beginPath();
        ctx.arc(Math.cos(e.angle) * 6 - 3, Math.sin(e.angle) * 6, 2.2, 0, TAU);
        ctx.arc(Math.cos(e.angle) * 6 + 3, Math.sin(e.angle) * 6, 2.2, 0, TAU);
        ctx.fill(); ctx.restore();
      }
      if (e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(e.x - 18, e.y - e.radius - 14, 36, 5);
        ctx.fillStyle = '#a81c24';
        ctx.fillRect(e.x - 18, e.y - e.radius - 14, 36 * Math.max(0, e.hp / e.maxHp), 5);
      }
    }
  }

  function drawBoss() {
    if (!boss || boss.state === 'dead') return;
    if (boss.phase === 2) {
      const aura = ctx.createRadialGradient(boss.x, boss.y, 10, boss.x, boss.y, 80);
      aura.addColorStop(0, 'rgba(168, 28, 36, 0.5)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(boss.x, boss.y, 80, 0, TAU); ctx.fill();
    }
    if (boss.state === 'telegraph') {
      ctx.strokeStyle = '#e64952'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(boss.x, boss.y, boss.radius + 12, 0, TAU); ctx.stroke();
    }
    const ok = drawArt('wolf', boss.x, boss.y, 150, boss.angle, boss.flashTimer > 0 ? 0.55 : 1);
    if (!ok) {
      ctx.save(); ctx.translate(boss.x, boss.y);
      ctx.fillStyle = boss.flashTimer > 0 ? '#ffffff' : (boss.state === 'stunned' ? '#c9a24b' : '#121016');
      ctx.beginPath(); ctx.arc(0, 0, boss.radius, 0, TAU); ctx.fill();
      ctx.strokeStyle = boss.phase === 2 ? '#a81c24' : '#c9a24b'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#ff2a36';
      const ex = Math.cos(boss.angle) * 14, ey = Math.sin(boss.angle) * 14;
      ctx.beginPath(); ctx.arc(ex - 6, ey, 4, 0, TAU); ctx.arc(ex + 6, ey, 4, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function drawProjectiles() {
    for (const p of game.projectiles) {
      ctx.fillStyle = '#c9a24b';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, TAU); ctx.fill();
    }
  }

  function drawTree(t) {
    if (drawArt('tree', t.x, t.y, t.r * 3.1, 0, 0.95)) return;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath(); ctx.arc(t.x + 6, t.y + 8, t.r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0e1712';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1b2b22'; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawTreesBehind() {
    for (const t of worldTrees) if (t.y <= player.y) drawTree(t);
  }
  function drawTreesAhead() {
    for (const t of worldTrees) if (t.y > player.y) drawTree(t);
  }

  function drawParticles() {
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawCrumbsCompass();
  }

  function drawCrumbsCompass() {
    if (!game.droppedCrumbs) return;
    const dx = game.droppedCrumbs.x - player.x;
    const dy = game.droppedCrumbs.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 160) return;
    const a = Math.atan2(dy, dx);
    const r = Math.min(width, height) * 0.34;
    const cx = width / 2 + Math.cos(a) * r;
    const cy = height / 2 + Math.sin(a) * r;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(240, 200, 105, 0.85)';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFloatingTexts() {
    ctx.font = 'bold 15px Cinzel, serif';
    ctx.textAlign = 'center';
    for (const ft of game.floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    drawCrumbsCompass();
  }

  function drawCrumbsCompass() {
    if (!game.droppedCrumbs) return;
    const dx = game.droppedCrumbs.x - player.x;
    const dy = game.droppedCrumbs.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 160) return;
    const a = Math.atan2(dy, dx);
    const r = Math.min(width, height) * 0.34;
    const cx = width / 2 + Math.cos(a) * r;
    const cy = height / 2 + Math.sin(a) * r;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(240, 200, 105, 0.85)';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawAtmosphereOverlay() {
    ctx.fillStyle = 'rgba(232, 222, 200, 0.25)';
    for (let i = 0; i < 24; i++) {
      const ax = (i * 197 + game.time * 18) % width;
      const ay = (i * 131 + game.time * 12) % height;
      ctx.fillRect(ax, ay, 2, 2);
    }
    const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.28, width / 2, height / 2, Math.max(width, height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 5, 8, 0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  function render3DOverlay() {
    const g3d = window.Grimm3D;
    // Projected enemy HP bars
    for (const e of enemies) {
      if (e.state === 'dead' || e.hp >= e.maxHp) continue;
      const pos = g3d.worldToScreen(e.x, 58, e.y, width, height);
      if (!pos || !pos.visible) continue;
      const bw = 42;
      const bx = pos.x - bw / 2;
      const by = pos.y;
      ctx.fillStyle = 'rgba(10, 8, 12, 0.8)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#c92a34';
      ctx.fillRect(bx + 1, by + 1, Math.max(0, (bw - 2) * (e.hp / e.maxHp)), 3);
    }
    // Projected floating combat texts
    ctx.font = 'bold 15px Cinzel, serif';
    ctx.textAlign = 'center';
    for (const ft of game.floatingTexts) {
      const pos = g3d.worldToScreen(ft.x, 48, ft.y, width, height);
      if (!pos || !pos.visible) continue;
      ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillText(ft.text, pos.x + 1, pos.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y);
    }
    ctx.globalAlpha = 1;
    drawCrumbsCompass();
  }

  function drawCrumbsCompass() {
    if (!game.droppedCrumbs) return;
    const dx = game.droppedCrumbs.x - player.x;
    const dy = game.droppedCrumbs.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 160) return;
    const a = Math.atan2(dy, dx);
    const r = Math.min(width, height) * 0.34;
    const cx = width / 2 + Math.cos(a) * r;
    const cy = height / 2 + Math.sin(a) * r;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(240, 200, 105, 0.85)';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ===================================================================== */
  /* 14. AVVIO, UI, LOOP                                                   */
  /* ===================================================================== */
  function startGame(isContinue) {
    sound.init();
    generateWorld();
    if (isContinue && loadGame()) { /* ripristinato */ }
    else { resetNewGame(); }
    player.x = LANTERN_POS.x;
    player.y = LANTERN_POS.y + 60;
    player.state = 'idle';
    game.camera.x = player.x;
    game.camera.y = player.y;
    game.bossFightActive = false;
    game.victoryShown = false;
    ui.bossHud.classList.add('hidden');
    spawnEnemies();
    ui.titleScreen.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    game.running = true;
    game.paused = false;
    showBanner('FORESTA NERA', '#e8dec8');
  }

  function toTitle() {
    game.running = false;
    game.paused = false;
    saveGame();
    ui.hud.classList.add('hidden');
    ui.gameModal.classList.add('hidden');
    ui.lanternModal.classList.add('hidden');
    ui.titleScreen.classList.remove('hidden');
    if (lsGet(SAVE_KEY) || lsGet(LEGACY_SAVE_KEY)) ui.btnContinue.classList.remove('hidden');
  }

  function setViewMode(mode, announce) {
    if (!['2.5d', '3d', '2d'].includes(mode)) mode = '2.5d';
    viewMode = mode;
    lsSet(VIEW_KEY, mode);
    const use3d = mode !== '2d' && window.Grimm3D && !window.Grimm3D.failed;
    if (canvas3d) canvas3d.classList.toggle('hidden', !use3d);
    canvas.classList.toggle('overlay-3d', use3d);
    if (use3d) {
      window.Grimm3D.init();
      window.Grimm3D.setMode(mode);
      window.Grimm3D.resize(width, height);
    }
    if (ui.btnViewMode) {
      ui.btnViewMode.textContent = mode.toUpperCase();
    }
    if (ui.titleViewModes) {
      ui.titleViewModes.querySelectorAll('[data-view]').forEach((btn) => {
        btn.classList.toggle('primary', btn.dataset.view === mode);
      });
    }
    if (announce) {
      const label = mode === '2.5d' ? '2.5D Diorama' : mode === '3d' ? '3D Profonda' : '2D Classica';
      toast('Visuale: ' + label);
    }
  }

  function cycleViewMode() {
    const order = ['2.5d', '3d', '2d'];
    const next = order[(order.indexOf(viewMode) + 1) % order.length];
    setViewMode(next, true);
  }

  if (lsGet(SAVE_KEY) || lsGet(LEGACY_SAVE_KEY)) {
    ui.btnContinue.classList.remove('hidden');
    if (ui.btnBossRush) ui.btnBossRush.classList.remove('hidden');
  }
  ui.btnContinue.addEventListener('click', () => startGame(true));
  ui.btnNewGame.addEventListener('click', () => startGame(false));
  if (ui.btnBossRush) {
    ui.btnBossRush.addEventListener('click', () => {
      startGame(true);
      game.bossRush = true;
      game.bossDefeated = false;
      game.witchDefeated = false;
      spawnEnemies();
      enterBossArena();
      showBanner('SFIDA DEI GUARDIANI', '#ff8844');
    });
  }
  ui.btnToggleTouch.addEventListener('click', () => ui.touchControls.classList.toggle('hidden'));
  if (ui.btnViewMode) ui.btnViewMode.addEventListener('click', cycleViewMode);
  if (ui.titleViewModes) {
    ui.titleViewModes.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setViewMode(btn.dataset.view, false));
    });
  }
  ui.btnMute.addEventListener('click', () => {
    sound.init();
    sound.setMuted(!sound.muted);
    ui.btnMute.textContent = sound.muted ? '🔇' : '🔊';
  });
  ui.btnMute.textContent = sound.muted ? '🔇' : '🔊';
  ui.btnMenu.addEventListener('click', pauseGame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
  window.addEventListener('pagehide', saveGame);

  let lastTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function renderAchievements() {
    if (!ui.achievementsContainer) return;
    const isEn = settings.lang === 'en';
    ui.achievementsContainer.innerHTML = Object.values(C.ACHIEVEMENTS).map((a) => {
      const done = game.achievements.includes(a.id);
      return `<div class="p-2 rounded border ${done ? 'border-[#c9a24b]/60 bg-[#c9a24b]/10' : 'border-white/10 bg-white/5 opacity-60'}">
        <div class="font-cinzel ${done ? 'text-[#f0d58c]' : 'text-[#e8dec8]'}">${done ? '★ ' : '☆ '}${isEn ? a.en : a.it}</div>
        <div class="text-[11px] text-[#e8dec8]/70 mt-0.5">${isEn ? a.descEn : a.descIt}</div>
      </div>`;
    }).join('');
  }

  function applyLanguage() {
    const isEn = settings.lang === 'en';
    if (ui.btnLang) ui.btnLang.textContent = isEn ? 'EN' : 'IT';
    if (ui.btnContinue) ui.btnContinue.textContent = isEn ? 'CONTINUE TALE' : 'CONTINUA FAVOLA';
    if (ui.btnNewGame) ui.btnNewGame.textContent = isEn ? 'NEW TALE' : 'NUOVA FAVOLA';
    if (ui.btnBossRush) ui.btnBossRush.textContent = isEn ? 'GUARDIAN RUSH' : 'SFIDA DEI GUARDIANI';
    if (ui.btnQuality) ui.btnQuality.textContent = settings.highQuality ? (isEn ? 'HIGH' : 'ALTA') : (isEn ? 'FAST' : 'PRESTAZIONI');
  }

  function openSettingsModal() {
    if (game.running) game.paused = true;
    if (ui.optMusicVol) ui.optMusicVol.value = Math.round(settings.musicVol * 100);
    if (ui.optSfxVol) ui.optSfxVol.value = Math.round(settings.sfxVol * 100);
    applyLanguage();
    renderAchievements();
    if (ui.settingsModal) ui.settingsModal.classList.remove('hidden');
  }

  function selectSlot(slot) {
    activeSlot = slot;
    lsSet(SLOT_KEY, String(slot));
    if (ui.saveSlots) {
      ui.saveSlots.querySelectorAll('[data-slot]').forEach((b) => {
        b.classList.toggle('primary', Number(b.dataset.slot) === slot);
      });
    }
    const hasSave = !!(lsGet(getSaveKey(slot)) || (slot === 1 && lsGet(LEGACY_SAVE_KEY)));
    ui.btnContinue.classList.toggle('hidden', !hasSave);
    if (ui.btnBossRush) ui.btnBossRush.classList.toggle('hidden', !hasSave);
  }

  if (ui.btnMinimap) ui.btnMinimap.addEventListener('click', toggleMinimap);
  if (ui.minimapCanvas) ui.minimapCanvas.classList.toggle('hidden', !settings.minimap);
  if (ui.btnSettings) ui.btnSettings.addEventListener('click', openSettingsModal);
  if (ui.btnTitleSettings) ui.btnTitleSettings.addEventListener('click', openSettingsModal);
  if (ui.btnCloseSettings) {
    ui.btnCloseSettings.addEventListener('click', () => {
      ui.settingsModal.classList.add('hidden');
      if (game.running) game.paused = false;
    });
  }
  if (ui.optMusicVol) {
    ui.optMusicVol.addEventListener('input', (e) => {
      settings.musicVol = Number(e.target.value) / 100;
      saveSettings();
      if (sound.droneGain && sound.ctx) sound.droneGain.gain.setTargetAtTime(sound.muted ? 0 : sound.droneLevel(), sound.ctx.currentTime, 0.1);
    });
  }
  if (ui.optSfxVol) {
    ui.optSfxVol.addEventListener('input', (e) => { settings.sfxVol = Number(e.target.value) / 100; saveSettings(); });
  }
  if (ui.btnQuality) {
    ui.btnQuality.addEventListener('click', () => {
      settings.highQuality = !settings.highQuality;
      saveSettings();
      if (window.Grimm3D) window.Grimm3D.setQuality(settings.highQuality);
      applyLanguage();
    });
  }
  if (ui.btnLang) {
    ui.btnLang.addEventListener('click', () => {
      settings.lang = settings.lang === 'it' ? 'en' : 'it';
      saveSettings();
      applyLanguage();
      renderAchievements();
    });
  }
  if (ui.saveSlots) {
    ui.saveSlots.querySelectorAll('[data-slot]').forEach((b) => {
      b.addEventListener('click', () => selectSlot(Number(b.dataset.slot)));
    });
  }

  loadArt();
  generateWorld();
  ui.btnMute.textContent = sound.muted ? '🔇' : '🔊';
  selectSlot(activeSlot);
  applyLanguage();
  setViewMode(lsGet(VIEW_KEY) || '2.5d', false);
  if (window.Grimm3D) window.Grimm3D.setQuality(settings.highQuality);

  if (location.search.indexOf('debug') >= 0) {
    window.__grimm = {
      game: () => game, player, enemies: () => enemies, boss: () => boss,
      startGame, resetNewGame, spawnEnemies, enterBossArena, damagePlayer, showVictory,
      saveGame, loadGame, resolveWalkable,
      step: (dt, n) => { for (let i = 0; i < (n || 1); i++) update(dt || 1 / 60); }
    };
  }

  requestAnimationFrame(gameLoop);
})();
