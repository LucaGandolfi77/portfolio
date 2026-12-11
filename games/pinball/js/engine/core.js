import { TABLES } from '../config.js';
import { GAME_MODES } from '../config.js';
import { MULT_STEPS, multiplier, formatScore, highKey } from './scoring.js';

export function bootPinball(options = {}) {

  /* ============================== UTILS ============================== */
  class Vector {
    constructor(x, y) { this.x = x || 0; this.y = y || 0; }
    add(v) { return new Vector(this.x + v.x, this.y + v.y); }
    sub(v) { return new Vector(this.x - v.x, this.y - v.y); }
    mult(s) { return new Vector(this.x * s, this.y * s); }
    mag() { return Math.hypot(this.x, this.y); }
    norm() { const m = this.mag(); return m === 0 ? new Vector(0, 0) : this.mult(1 / m); }
    dot(v) { return this.x * v.x + this.y * v.y; }
    perp() { return new Vector(-this.y, this.x); }
    dist(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
    clampLen(max) {
      const m = this.mag();
      if (m > max) return this.mult(max / m);
      return new Vector(this.x, this.y);
    }
    clone() { return new Vector(this.x, this.y); }
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ============================== 3D BLENDER ASSETS ============================== */
  const SPRITES = {};
  const ASSET_LIST = [
    ['ball_chrome', 'assets/ball_chrome.png'],
    ['ball_gold', 'assets/ball_gold.png'],
    ['ball_plasma', 'assets/ball_plasma.png'],
    ['ball_emerald', 'assets/ball_emerald.png'],
    ['bumper_neon', 'assets/bumper_neon.png'],
    ['bumper_gold', 'assets/bumper_gold.png'],
    ['bumper_magma', 'assets/bumper_magma.png'],
    ['bumper_sakura', 'assets/bumper_sakura.png'],
    ['bumper_cyber', 'assets/bumper_cyber.png'],
    ['bumper_ice', 'assets/bumper_ice.png'],
    ['flipper_3d', 'assets/flipper_3d.png'],
    ['star_3d', 'assets/star_3d.png'],
    ['portal_3d', 'assets/portal_3d.png'],
    ['cannon_3d', 'assets/cannon_3d.png'],
    ['vortex_3d', 'assets/vortex_3d.png'],
    ['boss_3d', 'assets/boss_3d.png'],
    ['board_space', 'assets/board_space.webp'],
    ['board_rome', 'assets/board_rome.webp'],
    ['board_egypt', 'assets/board_egypt.webp'],
    ['board_vikings', 'assets/board_vikings.webp'],
    ['board_nautilus', 'assets/board_nautilus.webp'],
    ['board_gothic', 'assets/board_gothic.webp'],
    ['board_cinema', 'assets/board_cinema.webp'],
    ['board_jungle', 'assets/board_jungle.webp'],
    ['board_cyber', 'assets/board_cyber.webp'],
    ['board_olympus', 'assets/board_olympus.webp']
  ];
  if (typeof Image !== 'undefined') {
    for (const [key, src] of ASSET_LIST) {
      const img = new Image();
      img.onload = () => {
        if (key.startsWith('board_') && T() && T().board === key && bgCanvas) rebuildBackground();
      };
      img.src = src;
      SPRITES[key] = img;
    }
  }
  function spriteReady(key) {
    const img = SPRITES[key];
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  /* ============================== AUDIO ============================== */
  let actx = null, muted = false;
  try { muted = localStorage.getItem('pb_muted') === '1'; } catch (e) {}
  function ensureAudio() {
    if (!actx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
      } catch (e) {}
    }
    if (actx && actx.state === 'suspended') actx.resume();
  }
  function tone(freq, dur, type, vol, delay, freqEnd) {
    if (!actx || muted) return;
    try {
      const t0 = actx.currentTime + (delay || 0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) {}
  }
  function noiseHit(dur, vol, fFrom, fTo, delay) {
    if (!actx || muted) return;
    try {
      if (!noiseHit.buf || noiseHit.bufCtx !== actx) {
        noiseHit.buf = actx.createBuffer(1, actx.sampleRate * 0.4 | 0, actx.sampleRate);
        const d = noiseHit.buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        noiseHit.bufCtx = actx;
      }
      const t0 = actx.currentTime + (delay || 0);
      const src = actx.createBufferSource();
      src.buffer = noiseHit.buf;
      const f = actx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 1;
      f.frequency.setValueAtTime(fFrom, t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, fTo), t0 + dur);
      const g = actx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(actx.destination);
      src.start(t0); src.stop(t0 + dur + 0.05);
    } catch (e) {}
  }
  const SFX = {
    flipper() { tone(95, 0.055, 'square', 0.09, 0, 60); },
    bumper(combo) { tone(300 + combo * 90, 0.09, 'triangle', 0.13, 0, (300 + combo * 90) * 1.5); noiseHit(0.05, 0.05, 2200, 900); },
    sling() { tone(170, 0.07, 'square', 0.11, 0, 110); noiseHit(0.06, 0.07, 1600, 600); },
    target() { tone(540, 0.08, 'triangle', 0.11, 0, 700); },
    launch(p) { noiseHit(0.28 + p * 0.2, 0.12, 400 + p * 500, 3200); tone(140 + p * 130, 0.3, 'sawtooth', 0.07, 0, 480 + p * 420); },
    warp() { tone(880, 0.16, 'sine', 0.1, 0, 220); tone(220, 0.16, 'sine', 0.09, 0.1, 990); },
    cannon() { noiseHit(0.22, 0.16, 900, 180); tone(150, 0.22, 'sawtooth', 0.13, 0, 50); },
    boost() { tone(380, 0.18, 'sawtooth', 0.09, 0, 1280); },
    lightning() { noiseHit(0.25, 0.14, 3400, 600); [880, 1174, 1568].forEach((n, i) => tone(n, 0.09, 'sawtooth', 0.09, i * 0.04)); },
    rewind() { tone(320, 0.24, 'sine', 0.11, 0, 1100); tone(640, 0.18, 'triangle', 0.09, 0.08, 1400); },
    bossHit() { tone(210, 0.11, 'square', 0.12, 0, 95); noiseHit(0.08, 0.09, 1400, 350); },
    jackpot() { [523, 659, 784, 1046].forEach((n, i) => tone(n, 0.14, 'square', 0.1, i * 0.08)); tone(1318, 0.4, 'sine', 0.1, 0.34); },
    skillshot() { [784, 988, 1318].forEach((n, i) => tone(n, 0.12, 'sine', 0.12, i * 0.07)); },
    multiball() { [392, 523, 659].forEach((n, i) => tone(n, 0.16, 'sawtooth', 0.08, i * 0.09)); },
    ability() { [440, 554, 659, 880].forEach((n, i) => tone(n, 0.12, 'triangle', 0.11, i * 0.05)); },
    nudge() { noiseHit(0.08, 0.09, 320, 140); tone(85, 0.08, 'triangle', 0.08, 0, 55); },
    tilt() { tone(160, 0.35, 'sawtooth', 0.12, 0, 80); },
    drain() { tone(300, 0.4, 'sawtooth', 0.11, 0, 70); },
    saved() { tone(660, 0.12, 'sine', 0.1); tone(880, 0.16, 'sine', 0.1, 0.1); },
    spinner() { tone(720, 0.05, 'square', 0.06, 0, 900); }
  };

  /* ============================== STATE ============================== */
  let canvas, ctx, bgCanvas, bgCtx;
  let width = 420, height = 720, dpr = 1;
  let worldW = 420, worldH = 720;

  const SUBSTEPS = 4;
  const GRAVITY = 0.21, FRICTION = 0.9992, WALL_REST = 0.55, MAX_SPEED = 22;
  const FLIPPER_SPEED = 0.32;

  let score = 0, lives = 3, best = 0;
  let frame = 0, state = 'attract'; // attract | playing | gameover
  let paused = false;
  let shakeMag = 0;

  // Game modes: classic | timeattack | multiball | suddendeath | lowgrav | bossrush
  let gameMode = 'classic';
  let modeTimer = 0; // frames left in timeattack
  let bossLevel = 1;

  // Camera for GIANT tables (follows ball from far away)
  const cam = { x: 0, y: 0, zoom: 1, targetZoom: 1 };

  try { best = parseInt(localStorage.getItem('pb_high') || '0', 10) || 0; } catch (e) {}

  let multIdx = 0;
  const mult = () => multiplier(multIdx);

  let balls = [];
  let walls = [], bumpers = [], slings = [], targets = [], leds = [];
  let upperFlippers = [], wells = [], boosters = [], spinners = [];
  let portals = null, star = null, cannon = null, boss = null;
  let particles = [], shockwaves = [], floats = [], lightningArcs = [];

  // bonus & ability logic
  let bumperHits = 0, jackpotLit = false;
  let comboCount = 0, comboUntil = 0;
  let skillWindow = 0, skillBumperIdx = 0;
  let charge = 0, charging = false;
  let ledFlashColor = null, ledFlashUntil = 0;

  // nudge / tilt
  let tiltMeter = 0, tiltUntil = 0;

  const keys = { left: false, right: false };
  const C = { cyan: '#00e5ff', magenta: '#ff2bd6', gold: '#ffd166', green: '#57ff9a', red: '#ff4d5e', purple: '#b78bff' };

  /* ============================== TABLES ============================== */
  let tableIdx = 0;
  const T = () => TABLES[tableIdx];
  const M = () => GAME_MODES.find(m => m.id === gameMode) || GAME_MODES[0];

  let tstate = { starHits: 0, rageHits: 0, rageUntil: 0, special: null, abilityCharge: 0, abilityUntil: 0, abilityType: null };

  // AUTO / AI
  const auto = { on: false, target: 0.78 };

  const flippers = {
    left:  { pivot: new Vector(), length: 60, restAngle: 0.42, activeAngle: -0.55, angle: 0.42, angVel: 0, side: -1 },
    right: { pivot: new Vector(), length: 60, restAngle: Math.PI - 0.42, activeAngle: Math.PI + 0.55, angle: Math.PI - 0.42, angVel: 0, side: 1 }
  };

  function flipperY() { return worldH * 0.855; }
  function baseBallRadius() { return Math.max(8, worldW * 0.021); }
  function maxBallsAllowed() { return gameMode === 'multiball' ? 5 : 3; }

  /* ============================== LEVEL ============================== */
  function archYat(x) {
    const r = worldW / 2, cx = worldW / 2, cy = worldW / 2;
    const dx = Math.min(Math.abs(x - cx), r - 1);
    return cy - Math.sqrt(r * r - dx * dx);
  }

  function buildLevel() {
    const tab = T();
    worldW = tab.giant ? width * tab.giant.wScale : width;
    worldH = tab.giant ? height * tab.giant.hScale : height;
    const W = worldW, H = worldH;

    walls = []; bumpers = []; slings = []; targets = []; leds = [];
    upperFlippers = []; wells = []; boosters = []; spinners = [];
    particles = []; shockwaves = []; floats = []; lightningArcs = [];
    cannon = null; boss = null;

    tstate.special = tab.special ? {
      x: W * tab.special.x, y: H * tab.special.y, r: Math.max(12, W * tab.special.r),
      cool: 0, flash: 0, hits: 0
    } : null;

    // --- Primary Flippers ---
    const gap = W * 0.155, fy = flipperY(), len = Math.max(46, W * 0.125);
    flippers.left.pivot = new Vector(W / 2 - gap, fy);
    flippers.right.pivot = new Vector(W / 2 + gap, fy);
    flippers.left.length = len; flippers.right.length = len;

    // --- Upper / Mid-Playfield Flippers ---
    if (Array.isArray(tab.upperFlippers)) {
      upperFlippers = tab.upperFlippers.map(uf => {
        const isL = uf.side < 0;
        const rest = isL ? 0.42 : Math.PI - 0.42;
        const active = isL ? -0.55 : Math.PI + 0.55;
        return {
          pivot: new Vector(W * uf.x, H * uf.y),
          length: Math.max(36, W * uf.len),
          restAngle: rest, activeAngle: active, angle: rest, angVel: 0, side: uf.side
        };
      });
    }

    // --- Arch (upper semicircle) ---
    const r = W / 2, cx = W / 2, cy = W / 2, steps = 28;
    for (let i = 0; i < steps; i++) {
      const a1 = Math.PI + Math.PI * i / steps, a2 = Math.PI + Math.PI * (i + 1) / steps;
      walls.push({
        p1: new Vector(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r),
        p2: new Vector(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r),
        soft: true, color: tab.palette.wall
      });
    }

    // --- Orbital launch channel ---
    const rIn = r - Math.max(38, W * 0.095);
    const chSteps = 22, aStart = -0.07, aEnd = -Math.PI * 0.86;
    for (let i = 0; i < chSteps; i++) {
      const a1 = aStart + (aEnd - aStart) * i / chSteps;
      const a2 = aStart + (aEnd - aStart) * (i + 1) / chSteps;
      walls.push({
        p1: new Vector(cx + Math.cos(a1) * rIn, cy + Math.sin(a1) * rIn),
        p2: new Vector(cx + Math.cos(a2) * rIn, cy + Math.sin(a2) * rIn),
        color: tab.palette.soft, soft: true
      });
    }

    // --- Lane divider ---
    const mouthX = cx + Math.cos(aStart) * rIn;
    const mouthY = cy + Math.sin(aStart) * rIn;
    walls.push({ p1: new Vector(mouthX, mouthY), p2: new Vector(mouthX, H * 0.9), color: tab.palette.wall });
    walls.push({
      p1: new Vector(mouthX, mouthY - 2), p2: new Vector(W, mouthY + W * 0.03),
      oneWay: true, color: 'rgba(255,255,255,0.14)'
    });

    // --- Left & Right walls + inlane guides ---
    walls.push({ p1: new Vector(0, cy), p2: new Vector(0, H * 0.76) });
    walls.push({ p1: new Vector(0, H * 0.76), p2: flippers.left.pivot, color: tab.palette.wall });
    walls.push({ p1: new Vector(W, archYat(W)), p2: new Vector(W, H) });
    walls.push({ p1: new Vector(mouthX, H * 0.76), p2: flippers.right.pivot, color: tab.palette.wall });

    // --- Giant table extra guide rails ---
    if (tab.giant) {
      walls.push({ p1: new Vector(W * 0.06, H * 0.32), p2: new Vector(W * 0.20, H * 0.37), color: tab.palette.soft, soft: true });
      walls.push({ p1: new Vector(mouthX - W * 0.05, H * 0.32), p2: new Vector(W * 0.76, H * 0.37), color: tab.palette.soft, soft: true });
      walls.push({ p1: new Vector(W * 0.04, H * 0.56), p2: new Vector(W * 0.16, H * 0.61), color: tab.palette.wall });
      walls.push({ p1: new Vector(mouthX - W * 0.03, H * 0.56), p2: new Vector(W * 0.78, H * 0.61), color: tab.palette.wall });
    }

    // --- Slingshots ---
    slings.push({ p1: new Vector(W * 0.175, H * 0.745), p2: new Vector(W * 0.27, H * 0.81), flash: 0 });
    slings.push({ p1: new Vector(W * 0.805, H * 0.745), p2: new Vector(W * 0.71, H * 0.81), flash: 0 });

    // --- Pop bumpers ---
    bumpers = tab.bumpers.map(b => mkBumper(W * b[0], H * b[1], W * b[2], b[3]));

    // --- Drop target bank (supports row, arc, v, diagL, diagR) ---
    const letters = tab.targets.letters.split('');
    const x0 = tab.targets.x0 !== undefined ? tab.targets.x0 : 0.25;
    const x1 = tab.targets.x1 !== undefined ? tab.targets.x1 : 0.71;
    const layout = tab.targets.layout || 'row';
    targets = letters.map((ch, i) => {
      const u = letters.length === 1 ? 0.5 : i / (letters.length - 1);
      const tx = W * (x0 + (x1 - x0) * u);
      let dy = 0;
      if (layout === 'arc') dy = -Math.sin(u * Math.PI) * 0.045;
      else if (layout === 'v') dy = Math.abs(u - 0.5) * -0.08;
      else if (layout === 'diagL') dy = (u - 0.5) * 0.07;
      else if (layout === 'diagR') dy = (0.5 - u) * 0.07;
      return {
        pos: new Vector(tx, H * (tab.targets.y + dy)),
        r: W * tab.targets.r,
        up: true,
        riseAt: 0,
        letter: ch,
        lit: false,
        flash: 0
      };
    });

    // --- Star / Orb ---
    star = { pos: new Vector(W * tab.star.x, H * tab.star.y), r: W * tab.star.r, flash: 0, color: tab.star.color, points: tab.star.points };

    // --- Portals ---
    portals = tab.portals ? {
      entry: { pos: new Vector(W * tab.portals.entry[0], H * tab.portals.entry[1]), r: W * 0.046, cool: 0, color: tab.portals.color },
      exit: { pos: new Vector(W * tab.portals.exit[0], H * tab.portals.exit[1]), r: W * 0.046, cool: 0, color: tab.portals.color }
    } : null;

    // --- Spinners (primary + optional dual) ---
    spinners.push({ pivot: new Vector(W * tab.spinner.x, H * tab.spinner.y), length: W * tab.spinner.len, angle: 0.6, dir: 1, speed: 0.028, flash: 0, color: tab.spinner.color });
    if (tab.extraSpinner) {
      spinners.push({ pivot: new Vector(W * tab.extraSpinner.x, H * tab.extraSpinner.y), length: W * tab.extraSpinner.len, angle: -0.6, dir: -1, speed: 0.032, flash: 0, color: tab.extraSpinner.color });
    }

    // --- Gravity Wells / Whirlpools ---
    if (Array.isArray(tab.wells)) {
      wells = tab.wells.map(wl => ({
        pos: new Vector(W * wl.x, H * wl.y), r: W * wl.r,
        strength: wl.strength || 0.34, color: wl.color || tab.palette.accent, cool: 0
      }));
    }

    // --- Speed Boost Pads ---
    if (Array.isArray(tab.boosters)) {
      boosters = tab.boosters.map(bo => ({
        pos: new Vector(W * bo.x, H * bo.y), r: W * bo.r,
        vx: bo.vx, vy: bo.vy, color: bo.color || tab.palette.accent, cool: 0, flash: 0
      }));
    }

    // --- 3D Rotating Ball Cannon ---
    if (tab.cannon) {
      const isLeft = tab.cannon.x < 0.5;
      cannon = {
        pos: new Vector(W * tab.cannon.x, H * tab.cannon.y),
        r: Math.max(16, W * tab.cannon.r),
        angle: isLeft ? -0.9 : -2.2,
        minAngle: isLeft ? -1.4 : -2.7,
        maxAngle: isLeft ? -0.35 : -1.75,
        dir: 1,
        captured: null,
        holdFrames: 0,
        cool: 0,
        recoil: 0
      };
    }

    // --- Armored 3D Boss Core (from table config OR Boss Rush mode!) ---
    const bossCfg = tab.boss || (gameMode === 'bossrush'
      ? { x: 0.48, y: tab.giant ? 0.30 : 0.54, r: tab.giant ? 0.042 : 0.050, hp: 5, range: 0.25, bonus: 20000, name: 'CORE BOSS' }
      : null);
    if (bossCfg) {
      const scaledHp = bossCfg.hp + (bossLevel - 1) * 2;
      boss = {
        baseX: W * bossCfg.x, x: W * bossCfg.x, y: H * bossCfg.y,
        r: Math.max(15, W * bossCfg.r), range: W * bossCfg.range,
        hp: scaledHp, maxHp: scaledHp, bonus: bossCfg.bonus * bossLevel,
        name: bossCfg.name, cool: 0, flash: 0, respawnAt: 0
      };
    }

    // --- LED strips ---
    const nArch = 24;
    for (let i = 0; i <= nArch; i++) {
      const a = Math.PI + Math.PI * i / nArch;
      leds.push({ x: cx + Math.cos(a) * (r - W * 0.028), y: cy + Math.sin(a) * (r - W * 0.028), i });
    }
    for (let i = 0; i < 11; i++) leds.push({ x: W * 0.02, y: H * (0.36 + i * 0.036), i: nArch + 1 + i });
    for (let i = 0; i < 11; i++) leds.push({ x: W * 0.98, y: H * (0.36 + i * 0.036), i: nArch + 12 + i });

    resetBallToLane();
    walls.forEach((w, i) => { w.tag = i; });
    resetCamera();
  }

  function mkBumper(x, y, rad, color) {
    return { pos: new Vector(x, y), radius: rad, base: rad, pulse: 0, color, score: 150 };
  }

  function resetCamera() {
    if (T().giant) {
      cam.zoom = 0.76;
      cam.targetZoom = 0.76;
      cam.x = clamp(worldW * 0.5 - (width / cam.zoom) * 0.5, 0, Math.max(0, worldW - width / cam.zoom));
      cam.y = clamp(worldH - (height / cam.zoom), 0, Math.max(0, worldH - height / cam.zoom));
    } else {
      cam.zoom = 1;
      cam.targetZoom = 1;
      cam.x = 0;
      cam.y = 0;
    }
  }

  /* ============================== BALL ============================== */
  function makeBall(x, y) {
    return {
      pos: new Vector(x, y),
      vel: new Vector(0, 0),
      radius: baseBallRadius(),
      trail: [],
      stillFor: 0,
      anchorPos: new Vector(x, y),
      stuckFrames: 0,
      capturedByCannon: false
    };
  }

  function resetBallToLane() {
    const b = makeBall(worldW * 0.942, worldH * 0.86);
    b.inLane = true;
    balls.push(b);
    charge = 0; charging = false;
  }

  function unstickBall() {
    if (state !== 'playing' || paused) return;
    ensureAudio();
    if (cannon && cannon.captured) fireCannon();
    const active = balls.filter(b => !b.inLane);
    if (active.length === 0) return;
    for (const b of active) {
      b.inLane = true;
      b.capturedByCannon = false;
      b.pos = new Vector(worldW * 0.942, worldH * 0.86);
      b.vel = new Vector(0, 0);
      b.trail.length = 0;
      b.stillFor = 0;
      b.stuckFrames = 0;
      b.anchorPos = b.pos.clone();
    }
    charge = 0; charging = false;
    SFX.saved();
    floatText('BALL RESET', worldW * 0.5, worldH * 0.55, C.cyan, true);
  }

  function spawnFromPortal() {
    if (portals) {
      const e = portals.exit;
      const b = makeBall(e.pos.x, e.pos.y + e.r + 12);
      b.vel = new Vector(rnd(-2.5, -1), rnd(1.5, 3));
      balls.push(b);
      return;
    }
    const b = makeBall(worldW * 0.5 + rnd(-18, 18), worldH * 0.14);
    b.vel = new Vector(rnd(-1.5, 1.5), 1.4);
    balls.push(b);
  }

  /* ============================== GAME FLOW ============================== */
  function bestKey() { return highKey(T().id); }
  function loadBest() {
    try {
      const v = parseInt(localStorage.getItem(bestKey()) || '0', 10) || 0;
      if (v > 0) return v;
      if (T().id === 'space') return parseInt(localStorage.getItem('pb_high') || '0', 10) || 0;
      return 0;
    } catch (e) { return 0; }
  }

  function startGame() {
    ensureAudio();
    score = 0;
    lives = gameMode === 'suddendeath' ? 1 : (gameMode === 'timeattack' ? 99 : 3);
    multIdx = gameMode === 'suddendeath' ? 2 : 0; // ×3 start on Sudden Death
    modeTimer = gameMode === 'timeattack' ? 120 * 60 : 0; // 2:00 at 60fps
    bossLevel = 1;
    bumperHits = 0; jackpotLit = false; comboCount = 0;
    tiltMeter = 0; tiltUntil = 0;
    tstate = { starHits: 0, rageHits: 0, rageUntil: 0, special: null, abilityCharge: 0, abilityUntil: 0, abilityType: null };
    balls = [];
    best = loadBest();
    rebuildBackground();
    buildLevel();
    state = 'playing'; paused = false;
    const ss = document.getElementById('startScreen');
    ss.classList.remove('on');
    ss.classList.add('hidden');
    const gos = document.getElementById('gameOverScreen');
    gos.classList.remove('on');
    gos.classList.add('hidden');

    if (gameMode === 'multiball') {
      // Launch 2 extra balls immediately into the action!
      spawnFromPortal();
      spawnFromPortal();
      floatText('MULTIBALL CHAOS!', worldW * 0.5, worldH * 0.34, C.magenta, true);
      SFX.multiball();
    } else if (gameMode === 'bossrush') {
      floatText('BOSS RUSH · LV.1', worldW * 0.5, worldH * 0.34, C.red, true);
    } else if (gameMode === 'suddendeath') {
      floatText('SUDDEN DEATH ×3!', worldW * 0.5, worldH * 0.34, C.red, true);
    }
    updateHUD();
  }

  function gameOver() {
    state = 'gameover';
    {const D=window.__depth;if(D){const good=score>50000;D.campaign.result(good?'win':'loss');D.meta.record('run');if(good)D.meta.record('score');}}
    SFX.drain();
    const isRecord = score > best;
    if (isRecord) {
      best = score;
      try { localStorage.setItem(bestKey(), String(best)); } catch (e) {}
    }
    document.getElementById('finalScore').textContent = formatScore(score);
    document.getElementById('finalBest').textContent = formatScore(best);
    document.getElementById('newRecord').classList.toggle('hidden', !isRecord);
    document.getElementById('gameOverScreen').classList.remove('hidden');
    updateHUD();
  }

  function togglePause(force) {
    if (state !== 'playing') return;
    paused = force !== undefined ? force : !paused;
    document.getElementById('pauseScreen').classList.toggle('hidden', !paused);
  }

  /* ============================== ABILITIES, CANNON & NUDGE ============================== */
  function abilityActive(type) {
    return frame < tstate.abilityUntil && tstate.abilityType === type;
  }

  function triggerLightningChain(name) {
    SFX.lightning();
    shakeMag = Math.max(shakeMag, 8);
    ledFlash(C.cyan, 80);
    const origin = new Vector(worldW * 0.5, worldH * 0.08);
    let total = 0;
    for (const bp of bumpers) {
      bp.pulse = 1.2;
      lightningArcs.push({ p1: origin, p2: bp.pos.clone(), life: 28, color: C.cyan });
      sparks(bp.pos.x, bp.pos.y, C.cyan, 10, 6);
      shockwave(bp.pos.x, bp.pos.y, C.cyan, bp.radius * 3.2);
      total += 1200 * mult();
    }
    for (const t of targets) {
      if (t.up) {
        lightningArcs.push({ p1: origin, p2: t.pos.clone(), life: 24, color: C.gold });
        total += 800 * mult();
      }
    }
    addScore(total);
    floatText(name + ' +' + formatScore(total), worldW * 0.5, worldH * 0.30, C.cyan, true);
  }

  function chargeAbility(amount) {
    const ab = T().ability;
    if (!ab || frame < tstate.abilityUntil) return;
    tstate.abilityCharge += amount;
    if (tstate.abilityCharge >= ab.chargeNeeded) {
      tstate.abilityCharge = 0;
      tstate.abilityType = ab.type;
      tstate.abilityUntil = frame + ab.duration;
      if (ab.type === 'lightning') {
        triggerLightningChain(ab.name);
      } else {
        floatText(ab.name + '!', worldW * 0.5, worldH * 0.36, C.gold, true);
        SFX.ability();
        ledFlash(C.gold, 70);
        shakeMag = Math.max(shakeMag, 5);
        if (ab.type === 'frenzy') spawnMultiball(ab.name + '!');
      }
    }
  }

  function fireCannon() {
    if (!cannon || !cannon.captured) return;
    const b = cannon.captured;
    cannon.captured = null;
    cannon.cool = frame + 95;
    cannon.recoil = 10;
    b.capturedByCannon = false;
    const dir = new Vector(Math.cos(cannon.angle), Math.sin(cannon.angle));
    b.pos = cannon.pos.add(dir.mult(cannon.r + b.radius + 4));
    b.vel = dir.mult(17.5);
    b.stuckFrames = 0;
    b.anchorPos = b.pos.clone();
    addScore(1500 * mult());
    floatText('CANNON BLAST! +1,500', cannon.pos.x, cannon.pos.y - 24, C.gold, true);
    SFX.cannon();
    sparks(b.pos.x, b.pos.y, C.gold, 18, 7);
    shockwave(cannon.pos.x, cannon.pos.y, C.gold, worldW * 0.22);
    shakeMag = Math.max(shakeMag, 6);
  }

  function nudgeTable(dir) {
    if (state !== 'playing' || paused || frame < tiltUntil) return;
    ensureAudio();
    tiltMeter += 1.0;
    shakeMag = Math.max(shakeMag, 5);
    SFX.nudge();
    if (tiltMeter >= 3.2) {
      tiltUntil = frame + 180;
      tiltMeter = 0;
      keys.left = false; keys.right = false;
      SFX.tilt();
      floatText('TILT!', worldW * 0.5, worldH * 0.65, C.red, true);
      ledFlash(C.red, 90);
      return;
    }
    for (const b of balls) {
      if (b.inLane || b.capturedByCannon) continue;
      b.vel.x += dir * 2.1;
      b.vel.y -= 1.4;
      b.vel = b.vel.clampLen(MAX_SPEED);
    }
    floatText('NUDGE', worldW * 0.5, worldH * 0.72, C.cyan);
  }

  /* ============================== INPUT ============================== */
  function beginCharge() {
    if (auto.on) return;
    if (state !== 'playing' || paused) return;
    if (cannon && cannon.captured) { fireCannon(); return; }
    const waiting = balls.find(b => b.inLane);
    if (!waiting) return;
    charging = true;
    ensureAudio();
  }
  function releaseCharge() {
    if (auto.on) return;
    if (!charging) return;
    charging = false;
    const waiting = balls.find(b => b.inLane);
    const p = Math.max(0.15, charge);
    charge = 0;
    if (!waiting) return;
    waiting.inLane = false;
    const launchBoost = T().giant ? Math.max(1.48, Math.sqrt(worldH / 720)) : 1.0;
    waiting.vel = new Vector(0, -(8.8 + p * 13.0) * launchBoost);
    skillWindow = 360;
    skillBumperIdx = (Math.random() * bumpers.length) | 0;
    armSave();
    SFX.launch(p);
  }

  function bindInput() {
    const isLeftKey = code => code === 'ArrowLeft' || code === 'KeyZ' || code === 'KeyA';
    const isRightKey = code => code === 'ArrowRight' || code === 'KeyM' || code === 'KeyD' || code === 'Slash';
    const isPlungerKey = code => code === 'Space' || code === 'Enter' || code === 'ArrowDown' || code === 'KeyS';

    document.addEventListener('keydown', e => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
      if (frame >= tiltUntil) {
        if (isLeftKey(e.code)) { keys.left = true; if (cannon && cannon.captured && !e.repeat) fireCannon(); }
        if (isRightKey(e.code)) { keys.right = true; if (cannon && cannon.captured && !e.repeat) fireCannon(); }
      }
      if (isPlungerKey(e.code) && !e.repeat) beginCharge();
      if ((e.code === 'ShiftLeft' || e.code === 'KeyQ') && !e.repeat) nudgeTable(-1);
      if ((e.code === 'ShiftRight' || e.code === 'KeyE') && !e.repeat) nudgeTable(1);
      if (e.code === 'KeyW' && !e.repeat) nudgeTable(0);
      if (e.code === 'KeyP') togglePause();
      if (e.code === 'KeyN') toggleMute();
    });
    document.addEventListener('keyup', e => {
      if (isLeftKey(e.code)) keys.left = false;
      if (isRightKey(e.code)) keys.right = false;
      if (isPlungerKey(e.code)) releaseCharge();
    });
    window.addEventListener('blur', () => {
      keys.left = false;
      keys.right = false;
      charging = false;
      activePointers.clear();
    });

    const activePointers = new Map();
    const syncPointerFlippers = () => {
      if (frame < tiltUntil) { keys.left = false; keys.right = false; return; }
      let l = false, r = false;
      for (const p of activePointers.values()) {
        if (p.role === 'left') l = true;
        else if (p.role === 'right') r = true;
      }
      keys.left = l;
      keys.right = r;
    };
    canvas.addEventListener('pointerdown', e => {
      if (state !== 'playing' || paused) return;
      ensureAudio();
      if (cannon && cannon.captured) { fireCannon(); return; }
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const waiting = balls.some(b => b.inLane);
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      if (waiting && nx >= 0.82) {
        activePointers.set(e.pointerId, { role: 'plunger', startY: e.clientY });
        beginCharge();
      } else if (nx < 0.5) {
        activePointers.set(e.pointerId, { role: 'left' });
        syncPointerFlippers();
      } else {
        activePointers.set(e.pointerId, { role: 'right' });
        syncPointerFlippers();
      }
    });
    canvas.addEventListener('pointermove', e => {
      const p = activePointers.get(e.pointerId);
      if (!p || p.role !== 'plunger' || !charging) return;
      const rect = canvas.getBoundingClientRect();
      const dy = e.clientY - p.startY;
      if (dy > 4) {
        const dragCharge = Math.min(1, dy / Math.max(48, rect.height * 0.16));
        if (dragCharge > charge) charge = dragCharge;
      }
    });
    const endCanvasPointer = e => {
      const p = activePointers.get(e.pointerId);
      if (!p) return;
      activePointers.delete(e.pointerId);
      if (p.role === 'plunger') releaseCharge();
      else syncPointerFlippers();
    };
    canvas.addEventListener('pointerup', endCanvasPointer);
    canvas.addEventListener('pointercancel', endCanvasPointer);

    const lz = document.getElementById('leftZone');
    const rz = document.getElementById('rightZone');
    const pb = document.getElementById('plungerBtn');
    const nb = document.getElementById('nudgeBtn');
    const tOn = (k) => (e) => { e.preventDefault(); if (cannon && cannon.captured) fireCannon(); else if (frame >= tiltUntil) keys[k] = true; };
    const tOff = (k) => (e) => { e.preventDefault(); keys[k] = false; };
    lz.addEventListener('touchstart', tOn('left'), { passive: false });
    lz.addEventListener('touchend', tOff('left'));
    lz.addEventListener('touchcancel', tOff('left'));
    rz.addEventListener('touchstart', tOn('right'), { passive: false });
    rz.addEventListener('touchend', tOff('right'));
    rz.addEventListener('touchcancel', tOff('right'));
    pb.addEventListener('touchstart', (e) => { e.preventDefault(); beginCharge(); }, { passive: false });
    pb.addEventListener('touchend', (e) => { e.preventDefault(); releaseCharge(); }, { passive: false });
    pb.addEventListener('touchcancel', () => releaseCharge());
    pb.addEventListener('mousedown', beginCharge);
    pb.addEventListener('mouseup', releaseCharge);
    pb.addEventListener('mouseleave', () => { if (charging) releaseCharge(); });
    if (nb) nb.addEventListener('click', () => nudgeTable(Math.random() < 0.5 ? -1 : 1));

    document.getElementById('pauseScreen').addEventListener('click', () => togglePause(false));
    document.getElementById('startBtn').addEventListener('click', startGame);
    document.getElementById('restartBtn').addEventListener('click', startGame);
    document.getElementById('resetBtn').addEventListener('click', () => startGame());
    const trb = document.getElementById('topResetBtn');
    if (trb) trb.addEventListener('click', () => startGame());
    const ub = document.getElementById('unstickBtn');
    if (ub) ub.addEventListener('click', unstickBall);
    document.getElementById('prevTable').addEventListener('click', () => changeTable(-1));
    document.getElementById('nextTable').addEventListener('click', () => changeTable(1));
    const ab = document.getElementById('autoBtn');
    ab.addEventListener('click', () => {
      setAuto(!auto.on);
      ensureAudio();
    });

    const mb = document.getElementById('muteBtn');
    mb.addEventListener('click', toggleMute);
    updateMuteUI();
    document.addEventListener('pointerdown', ensureAudio, { once: true });
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('pb_muted', muted ? '1' : '0'); } catch (e) {}
    updateMuteUI();
    if (!muted) { ensureAudio(); tone(340, 0.05, 'square', 0.05); }
  }
  function updateMuteUI() {
    document.getElementById('muteBtn').classList.toggle('muted', muted);
  }

  /* ============================== SCORING / EVENTS ============================== */
  function addScore(points) { score += points; updateHUD(); }
  function addBonusTime(seconds) {
    if (gameMode !== 'timeattack') return;
    modeTimer += seconds * 60;
    floatText('+' + seconds + 's TIME!', worldW * 0.5, worldH * 0.22, C.green, true);
  }

  function floatText(txt, x, y, color, big) {
    floats.push({ txt, x, y, color: color || '#fff', life: big ? 80 : 55, big: !!big });
    if (floats.length > 14) floats.shift();
  }

  function shockwave(x, y, color, maxR) {
    shockwaves.push({ x, y, r: 4, vr: maxR / 14, alpha: 1, color });
  }

  function sparks(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(1, power || 5);
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: rnd(16, 34), maxLife: 34, color, size: rnd(1.5, 3.2) });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }

  function advanceMult() {
    if (multIdx < MULT_STEPS.length - 1) {
      multIdx++;
      floatText('MULTIPLIER ×' + mult(), worldW * 0.5, worldH * 0.42, C.gold, true);
      SFX.saved();
      updateHUD();
    }
  }

  function spawnMultiball(reason) {
    if (balls.length >= maxBallsAllowed()) return;
    spawnFromPortal();
    floatText(reason || 'MULTIBALL!', worldW * 0.5, worldH * 0.33, C.magenta, true);
    SFX.multiball();
    ledFlash(C.magenta, 70);
    shakeMag = Math.max(shakeMag, 7);
  }

  function ledFlash(color, frames) {
    ledFlashColor = color;
    ledFlashUntil = frame + frames;
  }

  /* ============================== COLLISION HELPERS ============================== */
  function collideSegmentBall(b, p1, p2, opts) {
    opts = opts || {};
    const seg = p2.sub(p1), len = seg.mag();
    if (len === 0) return null;
    const u = seg.norm();
    const toB = b.pos.sub(p1);
    const proj = toB.dot(u);
    if (proj < -b.radius || proj > len + b.radius) return null;
    const closest = p1.add(u.mult(Math.max(0, Math.min(len, proj))));
    const dVec = b.pos.sub(closest);
    const dist = dVec.mag();
    if (dist >= b.radius + (opts.pad || 0)) return null;

    const n = dist === 0 ? u.perp().norm() : dVec.norm();
    if (opts.oneWay && b.vel.y <= 0) return null;

    let sv = new Vector(0, 0);
    if (opts.omega) sv = u.perp().mult(opts.omega * proj);

    const rel = b.vel.sub(sv);
    const vn = rel.dot(n);
    if (vn < 0) {
      const rest = opts.rest !== undefined ? opts.rest : WALL_REST;
      b.vel = rel.sub(n.mult(vn * (1 + rest))).add(sv);
    }
    if (opts.kick) b.vel = b.vel.add(n.mult(opts.kick));

    b.pos = closest.add(n.mult(b.radius + 1.2));
    b.vel = b.vel.clampLen(MAX_SPEED);
    return n;
  }

  function collideCircleBall(b, cpos, cradius, rest) {
    const dVec = b.pos.sub(cpos);
    const dist = dVec.mag();
    if (dist >= b.radius + cradius) return null;
    const n = dist === 0 ? new Vector(0, -1) : dVec.norm();
    b.pos = cpos.add(n.mult(b.radius + cradius + 0.8));
    const vn = b.vel.dot(n);
    if (vn < 0) b.vel = b.vel.sub(n.mult(vn * (1 + rest)));
    return n;
  }

  /* ============================== UPDATE ============================== */
  function updateCamera() {
    if (!T().giant) {
      cam.x = 0; cam.y = 0; cam.zoom = 1;
      return;
    }
    const active = balls.filter(b => !b.inLane);
    let focusX = worldW * 0.5, focusY = worldH * 0.85;
    if (active.length > 0) {
      focusX = active.reduce((s, b) => s + b.pos.x, 0) / active.length;
      focusY = active.reduce((s, b) => s + b.pos.y, 0) / active.length;
    } else if (balls.length > 0) {
      focusX = balls[0].pos.x;
      focusY = balls[0].pos.y;
    }
    const nearFlippers = focusY > worldH * 0.72;
    cam.targetZoom = nearFlippers ? 0.88 : 0.70;
    cam.zoom = lerp(cam.zoom, cam.targetZoom, 0.05);

    const viewW = width / cam.zoom;
    const viewH = height / cam.zoom;
    const tx = clamp(focusX - viewW * 0.5, 0, Math.max(0, worldW - viewW));
    const ty = clamp(focusY - viewH * 0.48, 0, Math.max(0, worldH - viewH));
    cam.x = lerp(cam.x, tx, 0.12);
    cam.y = lerp(cam.y, ty, 0.12);
  }

  function update() {
    frame++;
    if (tiltMeter > 0) tiltMeter = Math.max(0, tiltMeter - 0.008);

    for (const sp of spinners) {
      sp.angle += sp.dir * sp.speed;
      if (sp.angle > 0.85) { sp.angle = 0.85; sp.dir = -1; }
      if (sp.angle < -0.85) { sp.angle = -0.85; sp.dir = 1; }
    }

    if (cannon) {
      cannon.angle += cannon.dir * (cannon.captured ? 0.045 : 0.018);
      if (cannon.angle > cannon.maxAngle) { cannon.angle = cannon.maxAngle; cannon.dir = -1; }
      if (cannon.angle < cannon.minAngle) { cannon.angle = cannon.minAngle; cannon.dir = 1; }
      if (cannon.recoil > 0) cannon.recoil *= 0.82;
    }

    if (state !== 'playing' || paused) { decayFx(); return; }

    // Time Attack clock
    if (gameMode === 'timeattack') {
      modeTimer--;
      if (modeTimer <= 0) { modeTimer = 0; gameOver(); return; }
      if (frame % 15 === 0) updateHUD();
    }

    if (charging && balls.some(b => b.inLane)) {
      charge = Math.min(1, charge + 0.022);
    }

    if (skillWindow > 0) skillWindow--;
    if (comboUntil > 0 && frame > comboUntil) comboCount = 0;

    if (tstate.special && T().special.type === 'ghost' && frame > tstate.special.cool) {
      const sp = tstate.special;
      sp.x = worldW * T().special.x + Math.sin(frame * 0.007) * worldW * T().special.range;
    }

    // Armored Boss movement & respawn
    if (boss) {
      if (boss.hp <= 0 && boss.respawnAt > 0 && frame >= boss.respawnAt) {
        bossLevel++;
        const baseCfg = T().boss || { hp: 5, bonus: 20000 };
        boss.maxHp = baseCfg.hp + (bossLevel - 1) * 2;
        boss.hp = boss.maxHp;
        boss.bonus = baseCfg.bonus * bossLevel;
        boss.respawnAt = 0;
        floatText(boss.name + ' LV.' + bossLevel + '!', boss.x, boss.y - boss.r - 16, C.red, true);
      }
      if (boss.hp > 0) {
        boss.x = boss.baseX + Math.sin(frame * (0.008 + bossLevel * 0.0015)) * boss.range;
        if (boss.flash > 0) boss.flash--;
      }
    }

    // Cannon hold timer
    if (cannon && cannon.captured) {
      cannon.captured.pos = cannon.pos.clone();
      cannon.captured.vel = new Vector(0, 0);
      cannon.holdFrames++;
      if (cannon.holdFrames > (auto.on ? 38 : 78)) fireCannon();
    }

    if (auto.on) { aiPlunger(); aiFlippers(); }

    const tilted = frame < tiltUntil;
    updateFlipper(flippers.left, tilted ? false : keys.left);
    updateFlipper(flippers.right, tilted ? false : keys.right);
    for (const uf of upperFlippers) {
      updateFlipper(uf, tilted ? false : (uf.side < 0 ? keys.left : keys.right));
    }

    const timeScale = abilityActive('slowmo') ? 0.60 : 1.0;
    const gravScale = (abilityActive('lowgrav') ? 0.45 : 1.0) * (gameMode === 'lowgrav' ? 0.55 : 1.0);
    const giantOn = abilityActive('giant');
    const magnetOn = abilityActive('magnet');
    const targetR = baseBallRadius() * (giantOn ? 1.45 : 1.0);

    for (const b of balls) {
      b.radius = lerp(b.radius, targetR, 0.15);
    }

    for (let s = 0; s < SUBSTEPS; s++) {
      for (const b of balls) {
        if (b.inLane || b.capturedByCannon) continue;
        b.vel.y += (GRAVITY * gravScale * timeScale) / SUBSTEPS;

        // Gravity wells / whirlpools
        for (const wl of wells) {
          const toW = wl.pos.sub(b.pos);
          const d = toW.mag();
          if (d > 8 && d < wl.r * 2.1) {
            const dir = toW.mult(1 / d);
            const pull = wl.strength * (1 - d / (wl.r * 2.1));
            const swirl = new Vector(-dir.y, dir.x).mult(pull * 0.72);
            b.vel = b.vel.add(dir.mult(pull / SUBSTEPS)).add(swirl.mult(1 / SUBSTEPS));
            if (d < wl.r * 0.55 && frame > wl.cool) {
              wl.cool = frame + 48;
              b.vel = b.vel.add(swirl.norm().mult(5.5)).clampLen(MAX_SPEED);
              addScore(600 * mult());
              floatText('VORTEX SLING +600', wl.pos.x, wl.pos.y - wl.r * 0.6, wl.color);
              SFX.warp();
              sparks(b.pos.x, b.pos.y, wl.color, 10, 4);
            }
          }
        }

        if (magnetOn && b.pos.y > worldH * 0.65 && b.pos.y < worldH * 0.92) {
          const targetX = b.pos.x < worldW * 0.5 ? flippers.left.pivot.x + 15 : flippers.right.pivot.x - 15;
          b.vel.x += ((targetX - b.pos.x) * 0.0028 * timeScale) / SUBSTEPS;
        }
        b.vel.x *= FRICTION;
        b.vel.y *= FRICTION;
        b.pos.x += (b.vel.x * timeScale) / SUBSTEPS;
        b.pos.y += (b.vel.y * timeScale) / SUBSTEPS;
      }
      for (const b of balls) {
        if (b.inLane || b.capturedByCannon) continue;
        resolveCollisions(b);
      }
      // Ball-to-ball elastic collisions
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.inLane || a.capturedByCannon) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.inLane || b.capturedByCannon) continue;
          const dVec = b.pos.sub(a.pos);
          const d = dVec.mag();
          const minD = a.radius + b.radius;
          if (d > 0 && d < minD) {
            const n = dVec.mult(1 / d);
            const overlap = (minD - d) * 0.5;
            a.pos = a.pos.sub(n.mult(overlap));
            b.pos = b.pos.add(n.mult(overlap));
            const relV = b.vel.sub(a.vel).dot(n);
            if (relV < 0) {
              const imp = n.mult(relV * 0.92);
              a.vel = a.vel.add(imp);
              b.vel = b.vel.sub(imp);
            }
          }
        }
      }
    }

    for (const b of balls) {
      if (b.inLane || b.capturedByCannon) continue;
      b.trail.push(b.pos.clone());
      if (b.trail.length > 12) b.trail.shift();

      // Time Rewind ability rescues draining balls before they drop out!
      if (abilityActive('rewind') && b.pos.y > worldH * 0.93 && b.vel.y > 0) {
        b.pos = new Vector(worldW * 0.5 + rnd(-worldW * 0.15, worldW * 0.15), worldH * 0.34);
        b.vel = new Vector(rnd(-3, 3), -4);
        b.trail.length = 0;
        SFX.rewind();
        floatText('TIME REWIND!', worldW * 0.5, worldH * 0.55, C.cyan, true);
        shockwave(b.pos.x, b.pos.y, C.cyan, worldW * 0.25);
        continue;
      }

      if (b.pos.dist(b.anchorPos) < b.radius * 0.9 || b.vel.mag() < 0.7) {
        b.stuckFrames++;
      } else {
        b.anchorPos = b.pos.clone();
        b.stuckFrames = 0;
      }
      if (b.stuckFrames > 90) {
        if (b.pos.x > worldW * 0.88) {
          if (b.pos.y > worldH * 0.45) {
            b.inLane = true;
            b.pos = new Vector(worldW * 0.942, worldH * 0.86);
            b.vel = new Vector(0, 0);
            b.trail.length = 0;
          } else {
            b.pos.x = worldW * 0.78;
            b.vel = new Vector(-5, 2);
          }
        } else {
          b.pos.x = lerp(b.pos.x, worldW * 0.5, 0.22);
          b.pos.y = Math.max(worldW * 0.25, b.pos.y - b.radius * 1.6);
          b.vel = new Vector(rnd(-4.5, 4.5), -7);
        }
        b.anchorPos = b.pos.clone();
        b.stuckFrames = 0;
        b.stillFor = 0;
        sparks(b.pos.x, b.pos.y, C.cyan, 10, 4);
      }
      if (b.pos.x > worldW * 0.89 && b.pos.y > worldH * 0.80 && b.vel.y >= -0.3 && Math.abs(b.vel.y) < 2.2) {
        b.inLane = true;
        b.pos = new Vector(worldW * 0.942, worldH * 0.86);
        b.vel = new Vector(0, 0);
        b.trail.length = 0;
      }
    }

    handleDrains();
    updateCamera();

    for (const t of targets) {
      if (!t.up && frame > t.riseAt) { t.up = true; t.flash = 8; }
    }
    for (const bp of bumpers) bp.pulse *= 0.88;
    for (const sl of slings) sl.flash = Math.max(0, sl.flash - 1);
    for (const bo of boosters) bo.flash = Math.max(0, bo.flash - 1);

    decayFx();
  }

  function decayFx() {
    for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life--; }
    particles = particles.filter(p => p.life > 0);
    for (const w of shockwaves) { w.r += w.vr; w.alpha -= 0.055; }
    shockwaves = shockwaves.filter(w => w.alpha > 0);
    for (const f of floats) { f.y -= 0.9; f.life--; }
    floats = floats.filter(f => f.life > 0);
    for (const a of lightningArcs) a.life--;
    lightningArcs = lightningArcs.filter(a => a.life > 0);
    shakeMag *= 0.86;
    if (shakeMag < 0.2) shakeMag = 0;
    if (star) star.flash = Math.max(0, star.flash - 1);
  }

  function updateFlipper(f, pressed) {
    const target = pressed ? f.activeAngle : f.restAngle;
    const prev = f.angle;
    const diff = target - f.angle;
    f.angle += diff * FLIPPER_SPEED;
    f.angVel = (f.angle - prev);
  }

  /* ============================== AI (AUTO) ============================== */
  function aiPlunger() {
    const lane = balls.find(b => b.inLane);
    if (!lane) { charging = false; return; }
    if (!charging) { charging = true; charge = 0; }
    else if (charge >= auto.target) {
      charging = false;
      const p = Math.max(0.15, charge);
      charge = 0;
      lane.inLane = false;
      const launchBoost = T().giant ? Math.max(1.48, Math.sqrt(worldH / 720)) : 1.0;
      lane.vel = new Vector(0, -(8.8 + p * 13.0) * launchBoost);
      skillWindow = 360;
      skillBumperIdx = (Math.random() * bumpers.length) | 0;
      armSave();
      SFX.launch(p);
    }
  }

  function aiFlippers() {
    for (const side of ['left', 'right']) {
      const sideSign = side === 'left' ? -1 : 1;
      const group = [side === 'left' ? flippers.left : flippers.right, ...upperFlippers.filter(u => u.side === sideSign)];
      let act = false;
      for (const f of group) {
        const tipX = f.pivot.x + Math.cos(f.angle) * f.length;
        const tipY = f.pivot.y + Math.sin(f.angle) * f.length;
        for (const b of balls) {
          if (b.inLane || b.capturedByCannon) continue;
          if (b.pos.y < f.pivot.y - 170 || b.pos.y > f.pivot.y + 70) continue;
          if (side === 'left' ? b.pos.x > worldW * 0.54 : b.pos.x < worldW * 0.46) continue;
          const d = b.pos.dist(new Vector(tipX, tipY));
          if (d < 185 && (b.vel.y > 0.25 || d < 95)) { act = true; break; }
        }
        if (act) break;
      }
      keys[side] = act;
    }
  }

  function setAuto(on) {
    auto.on = !!on;
    document.getElementById('autoBtn').classList.toggle('on', auto.on);
    if (auto.on && state !== 'playing') startGame();
  }

  function resolveCollisions(b) {
    for (const w of walls) {
      collideSegmentBall(b, w.p1, w.p2, { oneWay: w.oneWay, rest: w.soft ? 0.76 : WALL_REST, tag: w.tag });
    }

    // Center Deflector Shield ability
    if (abilityActive('shield')) {
      const shieldPos = new Vector(worldW * 0.5, flipperY() + baseBallRadius() * 1.4);
      const n = collideCircleBall(b, shieldPos, baseBallRadius() * 1.5, 0.85);
      if (n) {
        b.vel = b.vel.add(n.mult(5.5)).clampLen(MAX_SPEED);
        SFX.saved();
        sparks(shieldPos.x, shieldPos.y, C.cyan, 10, 4);
      }
    }

    // Speed Boost Pads
    for (const bo of boosters) {
      if (frame > bo.cool && b.pos.dist(bo.pos) < bo.r + b.radius) {
        bo.cool = frame + 28;
        bo.flash = 14;
        b.vel = new Vector(bo.vx, bo.vy).clampLen(MAX_SPEED);
        addScore(500 * mult());
        floatText('TURBO +500', bo.pos.x, bo.pos.y - 16, bo.color);
        SFX.boost();
        sparks(bo.pos.x, bo.pos.y, bo.color, 12, 6);
      }
    }

    // 3D Ball Cannon capture
    if (cannon && !cannon.captured && frame > cannon.cool) {
      if (b.pos.dist(cannon.pos) < cannon.r + b.radius * 0.4) {
        cannon.captured = b;
        cannon.holdFrames = 0;
        b.capturedByCannon = true;
        b.vel = new Vector(0, 0);
        SFX.saved();
        floatText('CANNON LOCKED!', cannon.pos.x, cannon.pos.y - 24, C.gold, true);
        return;
      }
    }

    // Armored 3D Boss Core
    if (boss && boss.hp > 0) {
      const n = collideCircleBall(b, new Vector(boss.x, boss.y), boss.r, 0.75);
      if (n) {
        b.vel = b.vel.add(n.mult(5.8)).clampLen(MAX_SPEED);
        if (frame > boss.cool) {
          boss.cool = frame + 16;
          boss.flash = 10;
          boss.hp--;
          chargeAbility(1.5);
          if (boss.hp <= 0) {
            const jp = boss.bonus * mult();
            addScore(jp);
            addBonusTime(8);
            floatText(boss.name + ' DEFEATED +' + formatScore(jp), boss.x, boss.y - boss.r - 18, C.gold, true);
            SFX.jackpot();
            sparks(boss.x, boss.y, C.gold, 28, 8);
            shockwave(boss.x, boss.y, C.gold, worldW * 0.42);
            ledFlash(C.gold, 90);
            shakeMag = Math.max(shakeMag, 10);
            advanceMult();
            spawnMultiball('BOSS MULTIBALL!');
            boss.respawnAt = frame + 360;
          } else {
            const hitPts = 1500 * mult();
            addScore(hitPts);
            floatText(boss.name + ' -1 HP', boss.x, boss.y - boss.r - 12, C.red);
            SFX.bossHit();
            sparks(boss.x, boss.y, C.red, 14, 6);
            shakeMag = Math.max(shakeMag, 4);
          }
        }
      }
    }

    bumpers.forEach((bp, bi) => {
      const n = collideCircleBall(b, bp.pos, bp.radius + bp.pulse * bp.base * 0.25, 0.4);
      if (n) {
        b.vel = b.vel.add(n.mult(6.8)).clampLen(MAX_SPEED);
        bp.pulse = 1;
        bumperHit(bp, bi);
      }
    });

    {
      const n = collideCircleBall(b, star.pos, star.r, 0.5);
      if (n) {
        b.vel = b.vel.add(n.mult(4.5));
        star.flash = 10;
        const frenzyMult = abilityActive('frenzy') ? 2 : 1;
        const pts = star.points * mult() * frenzyMult;
        addScore(pts);
        floatText('+' + formatScore(pts), star.pos.x, star.pos.y - 14, star.color);
        SFX.target();
        sparks(star.pos.x, star.pos.y, C.gold, 14, 6);
        chargeAbility(2);
        const tab = T();
        if (tab.star.trigger > 0) {
          tstate.starHits++;
          if (tstate.starHits >= tab.star.trigger) {
            tstate.starHits = 0;
            const jp = tab.star.jackpot * mult() * frenzyMult;
            addScore(jp);
            addBonusTime(8);
            floatText(tab.star.jackpotName + ' +' + formatScore(jp), worldW * 0.5, worldH * 0.28, C.gold, true);
            SFX.jackpot();
            ledFlash(C.gold, 90);
            shockwave(star.pos.x, star.pos.y, C.gold, worldW * 0.34);
            advanceMult();
            spawnMultiball('MULTIBALL!');
          }
        }
      }
    }

    for (const t of targets) {
      if (!t.up) continue;
      const n = collideCircleBall(b, t.pos, t.r, 0.4);
      if (n) {
        b.vel = b.vel.add(n.mult(3.2));
        t.up = false;
        t.riseAt = frame + 620;
        t.flash = 10;
        const litIdx = targets.filter(x => !x.up).length;
        const frenzyMult = abilityActive('frenzy') ? 2 : 1;
        const pts = 500 * litIdx * mult() * frenzyMult;
        addScore(pts);
        floatText(t.letter + ' +' + formatScore(pts), t.pos.x, t.pos.y - 16, C.green);
        SFX.target();
        sparks(t.pos.x, t.pos.y, C.green, 12, 5);
        chargeAbility(1.5);
        if (targets.every(x => !x.up)) {
          const jp = 25000 * mult() * frenzyMult;
          addScore(jp);
          addBonusTime(8);
          floatText(T().bankName + ' +' + formatScore(jp), worldW * 0.5, worldH * 0.4, C.magenta, true);
          SFX.jackpot();
          ledFlash(C.magenta, 90);
          shakeMag = Math.max(shakeMag, 9);
          shockwave(worldW * 0.43, worldH * 0.47, C.magenta, worldW * 0.4);
          advanceMult();
          targets.forEach(x => { x.riseAt = frame + 90; x.lit = true; setTimeout(() => { x.lit = false; }, 2600); });
          spawnMultiball('MULTIBALL!');
        }
      }
    }

    for (const sl of slings) {
      const seg = sl.p2.sub(sl.p1), u = seg.norm();
      const toB = b.pos.sub(sl.p1);
      const proj = toB.dot(u);
      if (proj < 0 || proj > seg.mag()) continue;
      const closest = sl.p1.add(u.mult(proj));
      if (b.pos.dist(closest) < b.radius + 2) {
        const n = b.pos.sub(closest).norm();
        if (b.vel.dot(n) < 0) {
          b.vel = b.vel.sub(n.mult(b.vel.dot(n) * 1.6)).add(n.mult(4.6)).clampLen(MAX_SPEED);
          b.pos = closest.add(n.mult(b.radius + 2.5));
          sl.flash = 9;
          addScore(75 * mult());
          floatText('+75', closest.x, closest.y - 10, C.red);
          SFX.sling();
          sparks(closest.x, closest.y, C.red, 8, 4);
          shakeMag = Math.max(shakeMag, 2.5);
        }
      }
    }

    if (portals) for (const [from, to] of [[portals.entry, portals.exit], [portals.exit, portals.entry]]) {
      if (frame < from.cool) continue;
      if (b.pos.dist(from.pos) < from.r - b.radius * 0.2) {
        const exitDir = new Vector(rnd(-1.6, 1.6), rnd(-0.5, 2.2)).norm();
        sparks(from.pos.x, from.pos.y, from.color, 16, 5);
        b.pos = to.pos.add(exitDir.mult(to.r + b.radius + 2));
        b.vel = exitDir.mult(Math.max(5, b.vel.mag()));
        from.cool = frame + 55;
        to.cool = frame + 55;
        addScore(500 * mult());
        floatText('WARP +500', to.pos.x, to.pos.y - 16, from.color);
        SFX.warp();
        sparks(to.pos.x, to.pos.y, to.color, 16, 5);
        shockwave(to.pos.x, to.pos.y, to.color, worldW * 0.14);
      }
    }

    for (const sp of spinners) {
      const tipDir = new Vector(Math.cos(sp.angle), Math.sin(sp.angle));
      const p2 = sp.pivot.add(tipDir.mult(sp.length));
      const hit = collideSegmentBall(b, sp.pivot, p2, { rest: 0.85, omega: sp.dir * sp.speed, pad: 3 });
      if (hit) {
        addScore(100 * mult());
        SFX.spinner();
        sparks((sp.pivot.x + p2.x) / 2, (sp.pivot.y + p2.y) / 2, sp.color || C.purple, 6, 4);
        sp.flash = 6;
      }
      if (sp.flash > 0) sp.flash--;
    }

    if (tstate.special) {
      const sp = tstate.special;
      const spec = T().special;
      if (spec.type === 'ghost') {
        if (frame > sp.cool) {
          const n = collideCircleBall(b, new Vector(sp.x, sp.y), sp.r, 0.4);
          if (n) {
            sp.cool = frame + 520; sp.flash = 14;
            const pts = spec.bonus * mult();
            addScore(pts);
            floatText(spec.name + ' +' + formatScore(pts), sp.x, sp.y - sp.r - 12, C.gold, true);
            SFX.jackpot();
            sparks(sp.x, sp.y, C.red, 18, 7);
            shockwave(sp.x, sp.y, C.red, worldW * 0.24);
            ledFlash(C.red, 60);
          }
        }
      } else if (spec.type === 'koi') {
        if (frame > sp.cool) {
          const n = collideCircleBall(b, new Vector(sp.x, sp.y), sp.r, 0.75);
          if (n) {
            sp.cool = frame + 70;
            sp.hits++;
            if (sp.hits >= 3) {
              sp.hits = 0;
              const jp = spec.jackpot * mult();
              addScore(jp);
              floatText(spec.jackpotName + ' +' + formatScore(jp), sp.x, sp.y - sp.r - 14, C.cyan, true);
              SFX.multiball();
              ledFlash(C.cyan, 70);
              shockwave(sp.x, sp.y, C.cyan, worldW * 0.28);
              advanceMult();
            } else {
              const pts = spec.bonus * mult();
              addScore(pts);
              floatText('PLOP +' + formatScore(pts), sp.x, sp.y - sp.r - 10, C.cyan);
              SFX.target();
              sparks(sp.x, sp.y, C.cyan, 8, 4);
            }
          }
        }
      }
    }

    flipperCollision(b, flippers.left);
    flipperCollision(b, flippers.right);
    for (const uf of upperFlippers) flipperCollision(b, uf);
  }

  function bumperHit(bp, bi) {
    if (skillWindow > 0 && bi === skillBumperIdx) {
      skillWindow = 0;
      const pts = 10000 * mult();
      addScore(pts);
      floatText('SKILL SHOT +' + formatScore(pts), bp.pos.x, bp.pos.y - 26, C.gold, true);
      SFX.skillshot();
      advanceMult();
      ledFlash(C.gold, 80);
      shockwave(bp.pos.x, bp.pos.y, C.gold, worldW * 0.26);
    }
    comboCount = Math.min(comboCount + 1, 5);
    comboUntil = frame + 120;
    const rageOn = frame < tstate.rageUntil;
    const frenzyMult = abilityActive('frenzy') ? 2 : 1;
    const pts = bp.score * comboCount * mult() * (rageOn ? 2 : 1) * frenzyMult;
    addScore(pts);
    if (comboCount >= 2) floatText('COMBO ×' + comboCount + '  +' + formatScore(pts), bp.pos.x, bp.pos.y - 18, comboCount >= 4 ? C.gold : C.cyan, comboCount >= 4);
    else floatText('+' + formatScore(pts), bp.pos.x, bp.pos.y - 14, C.cyan);
    SFX.bumper(comboCount);
    sparks(bp.pos.x, bp.pos.y, bp.color, 10, 5);
    shockwave(bp.pos.x, bp.pos.y, bp.color, bp.radius * 3);
    shakeMag = Math.max(shakeMag, comboCount * 0.8);
    chargeAbility(1);

    if (T().rageCount > 0 && frame > tstate.rageUntil) {
      tstate.rageHits++;
      if (tstate.rageHits >= T().rageCount) {
        tstate.rageHits = 0;
        tstate.rageUntil = frame + 320;
        addScore(5000 * mult());
        floatText(T().rageName + ' ×2!', worldW * 0.5, worldH * 0.3, C.gold, true);
        SFX.multiball();
        ledFlash(C.gold, 60);
        shockwave(bp.pos.x, bp.pos.y, C.gold, worldW * 0.3);
      }
    }

    if (jackpotLit) {
      jackpotLit = false;
      const jp = 20000 * mult() * frenzyMult;
      addScore(jp);
      addBonusTime(8);
      floatText('BUMPER JACKPOT +' + formatScore(jp), worldW * 0.47, worldH * 0.25, C.gold, true);
      SFX.jackpot();
      ledFlash(C.gold, 90);
      shockwave(bp.pos.x, bp.pos.y, C.gold, worldW * 0.3);
      shakeMag = Math.max(shakeMag, 9);
      bumperHits = 0;
    } else {
      bumperHits++;
      if (bumperHits >= 12) {
        jackpotLit = true;
        floatText('BUMPER JACKPOT LIT!', worldW * 0.47, worldH * 0.25, C.gold, true);
        ledFlash(C.gold, 50);
      }
    }
  }

  function flipperCollision(b, f) {
    const tip = new Vector(
      f.pivot.x + Math.cos(f.angle) * f.length,
      f.pivot.y + Math.sin(f.angle) * f.length
    );
    const n = collideSegmentBall(b, f.pivot, tip, { rest: 0.5, omega: f.angVel, pad: 5 });
    if (n) {
      const snap = Math.abs(f.angVel);
      if (snap > 0.06) {
        b.vel = b.vel.add(n.mult(snap * 15)).clampLen(MAX_SPEED);
      }
      SFX.flipper();
    }
  }

  function handleDrains() {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (b.inLane || b.capturedByCannon) continue;
      if (b.pos.y > worldH + 40) {
        balls.splice(i, 1);
        const savedNow = skillSaveActive() || gameMode === 'timeattack';
        if (savedNow) {
          if (balls.length === 0) {
            resetBallToLane();
            if (gameMode !== 'timeattack') armSave();
          } else {
            spawnFromPortal();
          }
          if (gameMode !== 'timeattack') {
            floatText('BALL SAVED', worldW * 0.5, worldH * 0.55, C.green, true);
            SFX.saved();
            ledFlash(C.green, 50);
          }
        } else if (balls.length === 0) {
          if (auto.on) {
            floatText('AI SAVE', worldW * 0.5, worldH * 0.55, C.green, true);
            SFX.saved();
            ledFlash(C.green, 50);
            resetBallToLane();
          } else {
            lives--;
            multIdx = gameMode === 'suddendeath' ? 2 : 0;
            comboCount = 0;
            updateHUD();
            if (lives <= 0) { gameOver(); return; }
            floatText('BALL LOST', worldW * 0.5, worldH * 0.55, C.red, true);
            resetBallToLane();
          }
        }
      }
    }
  }

  let saveUntil = 0;
  function armSave() {
    if (gameMode === 'suddendeath') { saveUntil = 0; return; }
    saveUntil = frame + 480;
  }
  function skillSaveActive() { return frame < saveUntil; }

  /* ============================== DRAW ============================== */
  function rebuildBackground() {
    const tab = T();
    const bw = tab.giant ? width * tab.giant.wScale : width;
    const bh = tab.giant ? height * tab.giant.hScale : height;
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = Math.ceil(bw * dpr);
    bgCanvas.height = Math.ceil(bh * dpr);
    bgCtx = bgCanvas.getContext('2d');
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = tab.palette;
    const g = bgCtx.createLinearGradient(0, 0, 0, bh);
    g.addColorStop(0, pal.bg[0]);
    g.addColorStop(0.5, pal.bg[1]);
    g.addColorStop(1, pal.bg[2]);
    bgCtx.fillStyle = g;
    bgCtx.fillRect(0, 0, bw, bh);

    // Draw bespoke 3D Blender sculpted playfield board if loaded!
    if (tab.board && spriteReady(tab.board)) {
      bgCtx.save();
      bgCtx.globalAlpha = 0.62;
      bgCtx.drawImage(SPRITES[tab.board], 0, 0, bw, bh);
      bgCtx.restore();
      // Subtle vignette for crisp high-contrast neon gameplay elements
      const vig = bgCtx.createRadialGradient(bw * 0.5, bh * 0.45, bw * 0.15, bw * 0.5, bh * 0.5, bh * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0.10)');
      vig.addColorStop(1, 'rgba(3,4,14,0.52)');
      bgCtx.fillStyle = vig;
      bgCtx.fillRect(0, 0, bw, bh);
    }

    const neb = (x, y, rr, col) => {
      const ng = bgCtx.createRadialGradient(x, y, 0, x, y, rr);
      ng.addColorStop(0, col);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      bgCtx.fillStyle = ng;
      bgCtx.fillRect(0, 0, bw, bh);
    };
    pal.neb.forEach(n => neb(bw * n[1], bh * n[2], bw * n[3], n[0]));
  }

  function drawBackground(t) {
    ctx.drawImage(bgCanvas, 0, 0, worldW, worldH);

    if (!drawBackground.stars) {
      drawBackground.stars = [];
      for (let i = 0; i < 80; i++) {
        drawBackground.stars.push({ x: Math.random(), y: Math.random(), s: rnd(0.5, 2.2), ph: rnd(0, 6.3), sp: rnd(0.0004, 0.0016) });
      }
    }
    const isMatrix = T().id === 'matrix';
    for (const st of drawBackground.stars) {
      st.y += st.sp * (isMatrix ? 3.5 : 1);
      if (st.y > 1) st.y -= 1;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.002 + st.ph));
      ctx.globalAlpha = tw * (isMatrix ? 0.65 : 0.7);
      ctx.fillStyle = isMatrix ? '#22c55e' : (st.s > 1.6 ? '#cfe9ff' : '#8fa8c9');
      ctx.fillRect(st.x * worldW, st.y * worldH, st.s, isMatrix ? st.s * 6 : st.s);
    }
    ctx.globalAlpha = 1;
  }

  function neonLine(p1, p2, color, coreWidth, glowWidth) {
    ctx.lineCap = 'round';
    ctx.shadowBlur = 12;
    ctx.shadowColor = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = glowWidth || 5;
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, (coreWidth || 2));
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawWalls() {
    const wallCol = T().palette.wall;
    for (const w of walls) neonLine(w.p1, w.p2, w.color || wallCol, 1.6, w.oneWay ? 2.5 : 4);
  }

  function ledModeInfo() {
    if (frame < ledFlashUntil) return { mode: 'flash', color: ledFlashColor };
    const danger = state === 'playing' && balls.some(b => !b.inLane && b.pos.y > flipperY() - 14);
    if (danger) return { mode: 'alarm' };
    if (state !== 'playing') return { mode: 'rainbow' };
    return { mode: 'chase' };
  }

  function drawLEDs(t) {
    const info = ledModeInfo();
    for (const d of leds) {
      let col = null;
      if (info.mode === 'flash') col = info.color;
      else if (info.mode === 'alarm') col = (Math.floor(t / 90) % 2 === d.i % 2) ? C.red : 'rgba(255,77,94,0.14)';
      else if (info.mode === 'rainbow') col = 'hsl(' + ((t * 0.06 + d.i * 14) % 360) + ',100%,60%)';
      else col = (((d.i - Math.floor(t * 0.02)) % 9 + 9) % 9 < 2) ? C.cyan : 'rgba(0,229,255,0.13)';
      ctx.fillStyle = col;
      if (col[0] !== 'r' || col.indexOf('rgba') !== 0) { ctx.shadowBlur = 7; ctx.shadowColor = col; }
      ctx.beginPath();
      ctx.arc(d.x, d.y, Math.max(1.6, worldW * 0.005), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function drawWells(t) {
    const hasSpr = spriteReady('vortex_3d');
    for (const wl of wells) {
      ctx.save();
      ctx.translate(wl.pos.x, wl.pos.y);
      ctx.rotate(t * 0.0025);
      ctx.globalAlpha = 0.85;
      if (hasSpr) {
        const sz = wl.r * 2.4;
        ctx.drawImage(SPRITES.vortex_3d, -sz / 2, -sz / 2, sz, sz);
      } else {
        ctx.strokeStyle = wl.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.arc(0, 0, wl.r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  function drawBoosters(t) {
    for (const bo of boosters) {
      const ang = Math.atan2(bo.vy, bo.vx);
      ctx.save();
      ctx.translate(bo.pos.x, bo.pos.y);
      ctx.rotate(ang);
      ctx.shadowBlur = bo.flash > 0 ? 18 : 10;
      ctx.shadowColor = bo.color;
      ctx.strokeStyle = bo.flash > 0 ? '#ffffff' : bo.color;
      ctx.lineWidth = 2.6;
      const pulse = (t * 0.005) % 1;
      for (let i = -1; i <= 1; i++) {
        const ox = i * bo.r * 0.45 + (pulse - 0.5) * bo.r * 0.35;
        ctx.beginPath();
        ctx.moveTo(ox - bo.r * 0.25, -bo.r * 0.45);
        ctx.lineTo(ox + bo.r * 0.22, 0);
        ctx.lineTo(ox - bo.r * 0.25, bo.r * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawCannon() {
    if (!cannon) return;
    ctx.save();
    ctx.translate(cannon.pos.x, cannon.pos.y);
    ctx.rotate(cannon.angle);
    if (cannon.captured) {
      // Aiming laser line!
      ctx.save();
      ctx.strokeStyle = 'rgba(255,209,102,0.85)';
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cannon.r, 0); ctx.lineTo(worldW * 0.55, 0); ctx.stroke();
      ctx.restore();
    }
    const offset = -cannon.recoil * 0.6;
    if (spriteReady('cannon_3d')) {
      const sz = cannon.r * 2.7;
      ctx.shadowBlur = cannon.captured ? 18 : 10;
      ctx.shadowColor = C.gold;
      ctx.drawImage(SPRITES.cannon_3d, -sz * 0.42 + offset, -sz * 0.5, sz, sz);
    } else {
      ctx.fillStyle = C.gold;
      ctx.beginPath(); ctx.arc(0, 0, cannon.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoss(t) {
    if (!boss || boss.hp <= 0) return;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(t * 0.0018);
    ctx.shadowBlur = boss.flash > 0 ? 24 : 14;
    ctx.shadowColor = boss.flash > 0 ? '#ffffff' : C.red;
    if (spriteReady('boss_3d')) {
      const sz = boss.r * 2.45;
      ctx.drawImage(SPRITES.boss_3d, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.fillStyle = C.red;
      ctx.beginPath(); ctx.arc(0, 0, boss.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Boss HP bar & label
    const bw = boss.r * 2.2, bh = 5;
    const bx = boss.x - bw / 2, by = boss.y - boss.r - 12;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    roundRect(bx - 1, by - 1, bw + 2, bh + 2, 3); ctx.fill();
    ctx.fillStyle = C.red;
    roundRect(bx, by, Math.max(3, bw * (boss.hp / boss.maxHp)), bh, 2); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '800 ' + Math.max(8, worldW * 0.022) + 'px Orbitron, monospace';
    ctx.fillStyle = C.gold;
    ctx.fillText(boss.name + (bossLevel > 1 ? ' LV.' + bossLevel : ''), boss.x, by - 4);
  }

  function drawInserts() {
    const accent = T().palette.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const x = t.pos.x, y = t.pos.y - t.r - worldH * 0.022;
      const size = Math.max(11, worldW * 0.044);
      ctx.font = '900 ' + size + 'px Orbitron, monospace';
      if (t.lit || !t.up) {
        ctx.shadowBlur = 14; ctx.shadowColor = accent;
        ctx.fillStyle = t.lit ? C.gold : '#ffd6f4';
      } else {
        ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.22)';
      }
      ctx.fillText(t.letter, x, y);
      ctx.shadowBlur = 0;
    }
  }

  function drawTargets() {
    for (const t of targets) {
      if (!t.up) continue;
      const wSeg = t.r * 2.1, hSeg = t.r * 0.9;
      ctx.save();
      ctx.translate(t.pos.x, t.pos.y);
      ctx.shadowBlur = 10; ctx.shadowColor = C.green;
      ctx.fillStyle = t.flash > 0 ? '#ffffff' : C.green;
      roundRect(-wSeg / 2, -hSeg / 2, wSeg, hSeg, hSeg / 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      roundRect(-wSeg / 2 + 2, -hSeg / 2 + 2, wSeg - 4, 2.4, 1.2); ctx.fill();
      ctx.restore();
      if (t.flash > 0) t.flash--;
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBumpers(t) {
    const style = T().bumperStyle || 'neon';
    const sprKey = 'bumper_' + (jackpotLit ? 'gold' : style);
    const useSprite = spriteReady(sprKey);

    for (let bIdx = 0; bIdx < bumpers.length; bIdx++) {
      const bp = bumpers[bIdx];
      const isSkill = skillWindow > 0 && state === 'playing' && bIdx === skillBumperIdx;
      const rr = bp.radius * (1 + bp.pulse * 0.22);

      if (isSkill) {
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -t * 0.03;
        ctx.strokeStyle = C.gold; ctx.lineWidth = 2.4;
        ctx.shadowBlur = 14; ctx.shadowColor = C.gold;
        ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr + 8, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (useSprite) {
        const size = rr * 2.35;
        ctx.save();
        ctx.shadowBlur = 12 + bp.pulse * 22;
        ctx.shadowColor = isSkill ? C.gold : bp.color;
        ctx.drawImage(SPRITES[sprKey], bp.pos.x - size / 2, bp.pos.y - size / 2, size, size);
        ctx.restore();
      } else {
        ctx.shadowBlur = (16 + bp.pulse * 22) + (isSkill ? 14 : 0);
        ctx.shadowColor = isSkill ? C.gold : bp.color;
        ctx.strokeStyle = isSkill ? C.gold : bp.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = bp.color;
        ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr * 0.8, 0, Math.PI * 2); ctx.fill();
      }

      const ph = (t * 0.003 + bp.pos.x * 0.01) % 1;
      ctx.globalAlpha = (1 - ph) * 0.45;
      ctx.strokeStyle = jackpotLit ? C.gold : bp.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr * (0.95 + ph * 0.45), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      if (bp.pulse > 0.02) bp.pulse *= 0.94;
    }
  }

  function drawStar(t) {
    const s = star;
    const isSkill = skillWindow > 0 && state === 'playing';
    const pulse = isSkill ? 1 + 0.18 * Math.sin(t * 0.02) : 1;
    const col = isSkill ? C.gold : (s.color || C.cyan);
    ctx.save();
    ctx.translate(s.pos.x, s.pos.y);
    ctx.rotate(t * 0.0012);
    ctx.shadowBlur = isSkill ? 20 : 12;
    ctx.shadowColor = col;
    if (spriteReady('star_3d')) {
      const sz = s.r * pulse * 2.5;
      ctx.drawImage(SPRITES.star_3d, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.fillStyle = s.flash > 0 ? '#ffffff' : 'rgba(255,255,255,0.12)';
      starPath(s.r * pulse); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.shadowBlur = 0;

    const tab = T();
    if (tab.star.trigger > 0) {
      for (let i = 0; i < tab.star.trigger; i++) {
        const a = -Math.PI / 2 + (i - (tab.star.trigger - 1) / 2) * 0.55;
        const px = s.pos.x + Math.cos(a) * (s.r * 1.8);
        const py = s.pos.y + Math.sin(a) * (s.r * 1.8) - 14;
        ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = i < tstate.starHits ? C.gold : 'rgba(255,255,255,0.18)';
        ctx.fill();
      }
    }
  }

  function starPath(rr) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? rr : rr * 0.45;
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawPortals(t) {
    if (!portals) return;
    const spin = t * 0.004;
    const hasSprite = spriteReady('portal_3d');
    [[portals.entry, 1], [portals.exit, -1]].forEach(([p, dirn]) => {
      ctx.save();
      ctx.translate(p.pos.x, p.pos.y);
      ctx.rotate(dirn * spin);
      ctx.shadowBlur = 14; ctx.shadowColor = p.color;
      if (hasSprite) {
        const sz = p.r * 2.4;
        ctx.drawImage(SPRITES.portal_3d, -sz / 2, -sz / 2, sz, sz);
      } else {
        ctx.strokeStyle = p.color; ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });
  }

  function drawSpinners() {
    for (const sp of spinners) {
      const tip = new Vector(sp.pivot.x + Math.cos(sp.angle) * sp.length, sp.pivot.y + Math.sin(sp.angle) * sp.length);
      const tail = new Vector(sp.pivot.x - Math.cos(sp.angle) * sp.length * 0.25, sp.pivot.y - Math.sin(sp.angle) * sp.length * 0.25);
      neonLine(tail, tip, sp.flash > 0 ? '#ffffff' : (sp.color || C.purple), 2, 5);
      ctx.shadowBlur = 8; ctx.shadowColor = sp.color || C.purple;
      ctx.fillStyle = '#221540';
      ctx.beginPath(); ctx.arc(sp.pivot.x, sp.pivot.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = sp.color || C.purple; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  function drawSlings() {
    for (const sl of slings) {
      neonLine(sl.p1, sl.p2, sl.flash > 0 ? '#ffffff' : C.red, 1.6, 4);
      if (sl.flash > 0) sl.flash--;
    }
  }

  function drawShield() {
    if (!abilityActive('shield')) return;
    const x = worldW * 0.5, y = flipperY() + baseBallRadius() * 1.4;
    const r = baseBallRadius() * 1.5;
    ctx.save();
    ctx.shadowBlur = 18; ctx.shadowColor = C.cyan;
    ctx.fillStyle = 'rgba(0,229,255,0.45)';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawFlippers() {
    const flipperCol = T().palette.flipper;
    const hasSprite = spriteReady('flipper_3d');
    const allF = [flippers.left, flippers.right, ...upperFlippers];
    allF.forEach(f => {
      if (hasSprite) {
        const drawW = f.length * 1.6;
        const drawH = f.length * 0.6;
        ctx.save();
        ctx.translate(f.pivot.x, f.pivot.y);
        ctx.rotate(f.angle);
        ctx.shadowBlur = 14; ctx.shadowColor = flipperCol;
        ctx.drawImage(SPRITES.flipper_3d, -drawW * 0.234375, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      } else {
        const tip = new Vector(f.pivot.x + Math.cos(f.angle) * f.length, f.pivot.y + Math.sin(f.angle) * f.length);
        ctx.lineCap = 'round';
        ctx.shadowBlur = 12; ctx.shadowColor = flipperCol;
        ctx.strokeStyle = flipperCol; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(f.pivot.x, f.pivot.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
        ctx.shadowBlur = 0;
      }
    });
  }

  function drawPlunger() {
    const lx = worldW * 0.942;
    const top = worldH * 0.9, bot = worldH * 0.985;
    ctx.fillStyle = 'rgba(255,77,94,0.12)';
    roundRect(lx - worldW * 0.045, top, worldW * 0.09, bot - top, 6);
    ctx.fill();
    const segs = 8;
    const filled = Math.round(charge * segs);
    for (let i = 0; i < segs; i++) {
      const sy = bot - (i + 1) * ((bot - top) / segs) + 1.5;
      const on = i < filled;
      const col = i < segs * 0.4 ? C.green : (i < segs * 0.75 ? C.gold : C.red);
      ctx.fillStyle = on ? col : 'rgba(255,255,255,0.08)';
      if (on) { ctx.shadowBlur = 8; ctx.shadowColor = col; }
      roundRect(lx - worldW * 0.036, sy, worldW * 0.072, (bot - top) / segs - 3, 2.5);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    if (state === 'playing' && balls.some(b => b.inLane) && !charging && !auto.on) {
      const pulse = 0.5 + 0.5 * Math.sin(frame * 0.14);
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.45 * pulse;
      ctx.fillStyle = C.cyan; ctx.textAlign = 'center';
      ctx.font = '800 ' + Math.max(10, worldW * 0.032) + 'px Orbitron, monospace';
      ctx.fillText('▲', lx, top - 8 - pulse * 4);
      ctx.restore();
    }
  }

  function drawBallSaveLed() {
    if (!(skillSaveActive() && state === 'playing')) return;
    if (Math.floor(frame / 14) % 2 !== 0) return;
    const x = worldW * 0.5, y = worldH * 0.915;
    ctx.font = '700 ' + Math.max(10, worldW * 0.03) + 'px Orbitron, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowBlur = 12; ctx.shadowColor = C.green;
    ctx.fillStyle = C.green;
    ctx.fillText('BALL SAVE', x, y - 6);
    ctx.shadowBlur = 0;
  }

  function drawMultLadder() {
    const x = worldW * 0.055;
    const startY = worldH * 0.56;
    ctx.textAlign = 'right';
    for (let i = 1; i < MULT_STEPS.length; i++) {
      const y = startY - i * worldH * 0.035;
      const on = multIdx >= i;
      ctx.font = '700 ' + Math.max(9, worldW * 0.025) + 'px Orbitron, monospace';
      ctx.fillStyle = on ? C.gold : 'rgba(255,209,102,0.18)';
      if (on) { ctx.shadowBlur = 9; ctx.shadowColor = C.gold; }
      ctx.fillText('×' + MULT_STEPS[i], x, y);
      ctx.shadowBlur = 0;
    }
  }

  function drawBalls() {
    const style = abilityActive('giant') ? 'gold' : (T().ballStyle || 'chrome');
    const ballKey = 'ball_' + style;
    const hasSprite = spriteReady(ballKey);

    for (const b of balls) {
      if (b.capturedByCannon) continue;
      if (!b.inLane) {
        const trailCol = abilityActive('frenzy') ? C.gold : T().palette.trail;
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < b.trail.length; i++) {
          const a = (i + 1) / b.trail.length;
          ctx.globalAlpha = a * 0.28;
          ctx.fillStyle = trailCol;
          ctx.beginPath(); ctx.arc(b.trail[i].x, b.trail[i].y, b.radius * a * 0.85, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      if (hasSprite) {
        const sz = b.radius * 2.25;
        ctx.save();
        ctx.shadowBlur = 10; ctx.shadowColor = T().palette.trail;
        ctx.drawImage(SPRITES[ballKey], b.pos.x - sz / 2, b.pos.y - sz / 2, sz, sz);
        ctx.restore();
      } else {
        const g = ctx.createRadialGradient(b.pos.x - b.radius * 0.35, b.pos.y - b.radius * 0.4, b.radius * 0.15, b.pos.x, b.pos.y, b.radius);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#cfd8ea'); g.addColorStop(1, '#39435c');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawLightningArcs() {
    for (const a of lightningArcs) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, a.life / 12);
      ctx.shadowBlur = 18; ctx.shadowColor = a.color;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(a.p1.x, a.p1.y);
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        ctx.lineTo(lerp(a.p1.x, a.p2.x, t) + rnd(-12, 12), lerp(a.p1.y, a.p2.y, t) + rnd(-12, 12));
      }
      ctx.lineTo(a.p2.x, a.p2.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    for (const w of shockwaves) {
      ctx.globalAlpha = Math.max(0, w.alpha) * 0.7;
      ctx.strokeStyle = w.color; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life / 22);
      ctx.font = (f.big ? '800 ' + Math.max(14, worldW * 0.046) + 'px' : '700 ' + Math.max(10, worldW * 0.030) + 'px') + ' Orbitron, monospace';
      ctx.shadowBlur = f.big ? 16 : 8; ctx.shadowColor = f.color;
      ctx.fillStyle = f.color;
      ctx.fillText(f.txt, f.x, f.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }

  function drawSpecial(t) {
    if (!tstate.special) return;
    const sp = tstate.special;
    const spec = T().special;
    if (spec.type === 'ghost') {
      const ready = frame > sp.cool;
      const x = sp.x, y = sp.y, rr = sp.r;
      ctx.save();
      ctx.globalAlpha = ready ? 1 : 0.35;
      ctx.shadowBlur = ready ? 18 : 6; ctx.shadowColor = ready ? C.gold : C.red;
      ctx.fillStyle = ready ? 'rgba(255,77,94,0.85)' : 'rgba(255,77,94,0.35)';
      ctx.beginPath();
      ctx.arc(x, y - rr * 0.15, rr * 0.85, 0, Math.PI);
      for (let i = 0; i < 4; i++) {
        const wx = x - rr * 0.85 + (i * 2 + 1) * rr * 0.425;
        ctx.lineTo(wx, y + rr * 0.4 - Math.abs(Math.sin(i * 1.7)) * rr * 0.35);
      }
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x - rr * 0.32, y - rr * 0.32, rr * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + rr * 0.32, y - rr * 0.32, rr * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a0a12';
      ctx.beginPath(); ctx.arc(x - rr * 0.32, y - rr * 0.30, rr * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + rr * 0.32, y - rr * 0.30, rr * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.font = '700 ' + Math.max(8, worldW * 0.024) + 'px Orbitron, monospace';
      ctx.fillStyle = ready ? C.gold : 'rgba(255,255,255,0.35)';
      ctx.fillText(ready ? spec.name : 'ESCAPED...', x, y + rr + 14);
    } else if (spec.type === 'koi') {
      const x = sp.x, y = sp.y, rr = sp.r;
      ctx.save();
      ctx.shadowBlur = 14; ctx.shadowColor = C.cyan;
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      const gg = ctx.createRadialGradient(x, y, 0, x, y, rr);
      gg.addColorStop(0, 'rgba(90,200,255,0.5)'); gg.addColorStop(1, 'rgba(10,60,120,0.25)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(x, y, rr * 0.86, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const px = x - rr * 0.8 + i * rr * 0.8;
        ctx.beginPath(); ctx.arc(px, y - rr - 12, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = i < sp.hits ? C.cyan : 'rgba(255,255,255,0.18)';
        ctx.fill();
      }
    }
  }

  function drawTableTitle(t) {
    if (state === 'playing') return;
    const tab = T();
    ctx.textAlign = 'center';
    ctx.font = '800 ' + Math.max(9, worldW * 0.032) + 'px Orbitron, monospace';
    ctx.shadowBlur = 10; ctx.shadowColor = tab.palette.accent;
    ctx.fillStyle = tab.palette.accent;
    ctx.globalAlpha = 0.42 + 0.14 * Math.sin(t * 0.002);
    ctx.fillText(tab.name, worldW * 0.5, worldH * 0.088);
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  function drawScreenOverlays() {
    const ab = T().ability;
    if (ab && state === 'playing') {
      const active = frame < tstate.abilityUntil;
      const pct = active ? (tstate.abilityUntil - frame) / ab.duration : Math.min(1, tstate.abilityCharge / ab.chargeNeeded);
      const bw = Math.min(120, width * 0.34), bh = 6;
      const bx = width * 0.5 - bw * 0.5, by = 62;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      roundRect(bx - 4, by - 13, bw + 8, bh + 18, 6); ctx.fill();
      ctx.font = '700 8px Orbitron, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = active ? C.gold : 'rgba(255,255,255,0.7)';
      ctx.fillText(active ? ab.name + ' ACTIVE' : ab.name, width * 0.5, by - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      roundRect(bx, by, bw, bh, 3); ctx.fill();
      ctx.fillStyle = active ? C.gold : C.cyan;
      if (pct > 0) { roundRect(bx, by, Math.max(4, bw * pct), bh, 3); ctx.fill(); }
      ctx.restore();
    }

    // Mini-map for GIANT tables
    if (T().giant && state === 'playing') {
      const mw = 44, mh = Math.round(mw * (worldH / worldW));
      const mx = 12, my = 86;
      ctx.save();
      ctx.fillStyle = 'rgba(5,8,22,0.74)';
      ctx.strokeStyle = 'rgba(0,229,255,0.45)'; ctx.lineWidth = 1;
      roundRect(mx, my, mw, mh, 6); ctx.fill(); ctx.stroke();
      const vx = mx + (cam.x / worldW) * mw;
      const vy = my + (cam.y / worldH) * mh;
      const vw = Math.min(mw, (width / cam.zoom / worldW) * mw);
      const vh = Math.min(mh, (height / cam.zoom / worldH) * mh);
      ctx.strokeStyle = 'rgba(255,209,102,0.8)';
      ctx.strokeRect(vx, vy, vw, vh);
      for (const b of balls) {
        ctx.fillStyle = C.cyan;
        ctx.beginPath(); ctx.arc(mx + (b.pos.x / worldW) * mw, my + (b.pos.y / worldH) * mh, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function draw(t) {
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    if (shakeMag > 0) ctx.translate(rnd(-shakeMag, shakeMag), rnd(-shakeMag, shakeMag));

    ctx.save();
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    drawBackground(t);
    drawTableTitle(t);
    drawWells(t);
    drawBoosters(t);
    drawWalls();
    drawLEDs(t);
    drawInserts();
    drawTargets();
    drawBumpers(t);
    drawStar(t);
    drawPortals(t);
    drawSpinners();
    drawSlings();
    drawCannon();
    drawBoss(t);
    drawShield();
    drawSpecial(t);
    drawPlunger();
    drawMultLadder();
    drawBallSaveLed();
    drawBalls();
    drawFlippers();
    drawLightningArcs();
    drawParticles();

    ctx.restore();
    drawScreenOverlays();
    ctx.restore();
  }

  /* ============================== HUD / RESIZE ============================== */
  function formatClock(frames) {
    const s = Math.max(0, Math.ceil(frames / 60));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function updateHUD() {
    document.getElementById('score').textContent = formatScore(score);
    document.getElementById('multVal').textContent = mult();
    document.getElementById('balls').textContent = gameMode === 'timeattack' ? formatClock(modeTimer) : lives;
    document.getElementById('bestVal').textContent = formatScore(best);
    document.getElementById('tableChip').textContent = T().icon + ' ' + T().id.toUpperCase() + (gameMode !== 'classic' ? ' · ' + M().icon : '');
  }

  function updateStartScreen() {
    const tab = T();
    document.getElementById('tableName').textContent = `${tab.icon} ${tab.name}`;
    document.getElementById('tableTag').textContent = `${tab.category ? tab.category.toUpperCase() + ' · ' : ''}${tab.tag}`;
    document.getElementById('titleAccent').textContent = tab.name;
    document.getElementById('tableLead').textContent = tab.ability
      ? `${tab.tag}. Ability: ${tab.ability.name}.`
      : tab.tag;
    const feat = document.getElementById('tableFeat');
    feat.innerHTML = '';
    tab.features.forEach(f => {
      const span = document.createElement('span');
      span.textContent = f;
      feat.appendChild(span);
    });
    const dots = document.getElementById('tableDots');
    dots.innerHTML = '';
    TABLES.forEach((t, i) => {
      const d = document.createElement('span');
      d.className = 'table-dot ' + t.id + (i === tableIdx ? ' on' : '');
      d.title = t.name;
      d.onclick = () => selectTable(i);
      dots.appendChild(d);
    });
    best = loadBest();
    updateHUD();
  }

  function selectTable(idx) {
    tableIdx = ((idx % TABLES.length) + TABLES.length) % TABLES.length;
    updateStartScreen();
    if (state === 'playing') startGame();
    else {
      rebuildBackground();
      buildLevel();
      if (state === 'gameover') {
        document.getElementById('gameOverScreen').classList.add('hidden');
        document.getElementById('startScreen').classList.remove('hidden');
        document.getElementById('startScreen').classList.add('on');
        state = 'attract';
      }
    }
  }

  function changeTable(dir) {
    selectTable(tableIdx + dir);
  }

  function setMode(modeId) {
    if (!GAME_MODES.some(m => m.id === modeId)) return;
    gameMode = modeId;
    updateHUD();
    if (state === 'playing') startGame();
  }

  function resize() {
    const container = document.getElementById('container');
    const availH = container.clientHeight - 28;
    const availW = container.clientWidth - 20;
    if (availH < 40 || availW < 40) return;
    let h = availH;
    let w = h * 0.6;
    if (w > availW) { w = availW; h = w / 0.6; }
    const oldWorldW = worldW, oldWorldH = worldH;

    dpr = Math.min(window.devicePixelRatio || 1, window.__pinQuality === 'low' ? 1.25 : 2);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    width = w; height = h;
    const tab = T();
    worldW = tab.giant ? width * tab.giant.wScale : width;
    worldH = tab.giant ? height * tab.giant.hScale : height;

    const sx = worldW / oldWorldW, sy = worldH / oldWorldH;
    for (const b of balls) {
      b.pos.x *= sx; b.pos.y *= sy;
      b.trail.forEach(p => { p.x *= sx; p.y *= sy; });
    }

    rebuildBackground();
    buildLevelKeepState();
  }

  function buildLevelKeepState() {
    const litLetters = targets.map(t => ({ up: t.up, lit: t.lit }));
    const keepJackpot = jackpotLit, keepHits = bumperHits, keepSkill = skillWindow;
    const keepTstate = tstate;
    const oldBalls = balls;
    buildLevel();
    jackpotLit = keepJackpot; bumperHits = keepHits; skillWindow = keepSkill;
    balls = oldBalls;
    targets.forEach((t, i) => { if (litLetters[i]) { t.up = litLetters[i].up; t.lit = litLetters[i].lit; } });
    tstate = keepTstate;
    if (T().special) {
      const prev = keepTstate.special || { hits: 0, cool: 0, flash: 0 };
      tstate.special = {
        x: worldW * T().special.x, y: worldH * T().special.y,
        r: Math.max(12, worldW * T().special.r),
        cool: prev.cool, flash: prev.flash, hits: prev.hits
      };
    }
  }

  /* ============================== LOOP ============================== */
  function loop(t) {
    update();
    draw(t || 0);
    requestAnimationFrame(loop);
  }

  /* ============================== BOOT ============================== */
  function initEngine() {
    canvas = document.getElementById('pin');
    ctx = canvas.getContext('2d');
    bindInput();
    resize();
    updateStartScreen();
    window.addEventListener('resize', resize);
    const container = document.getElementById('container');
    if (container && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => resize()).observe(container);
    }
    requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') window.addEventListener('load', initEngine);
  else initEngine();

  window.__pinDebug = {
    startGame: startGame,
    update: update,
    releaseCharge: releaseCharge,
    beginCharge: beginCharge,
    keys: keys,
    setAuto: setAuto,
    aiFlippers: aiFlippers,
    aiPlunger: aiPlunger,
    changeTable: changeTable,
    selectTable: selectTable,
    setMode: setMode,
    nudgeTable: nudgeTable,
    unstickBall: unstickBall,
    expireSave: function () { saveUntil = 0; },
    get auto() { return auto.on; },
    get tableIdx() { return tableIdx; },
    get table() { return T(); },
    get mode() { return gameMode; },
    get tstate() { return tstate; },
    get state() { return state; },
    get balls() { return balls; },
    get scoreVal() { return score; },
    get multIdx() { return multIdx; },
    get cam() { return { ...cam }; },
    geometry: function () {
      return {
        walls: walls.length, bumpers: bumpers.length, targets: targets.length,
        leds: leds.length, slings: slings.length, worldW, worldH,
        upperFlippers: upperFlippers.length, wells: wells.length,
        boosters: boosters.length, cannon: !!cannon, boss: !!boss,
        spinner: spinners[0] && { x: spinners[0].pivot.x, y: spinners[0].pivot.y, len: spinners[0].length },
        portals: portals && !!portals.entry && !!portals.exit,
        star: star && { x: star.pos.x, y: star.pos.y },
        flipL: flippers.left.pivot.clone(), flipR: flippers.right.pivot.clone()
      };
    }
  };
}
