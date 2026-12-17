// Open-space 3200x3200 urban club plaza with static cover AND breakable props (crates, explosive barrels, cocktail tables, planters).
import { WORLD } from './config.js';

let nextObstacleId = 1;

export class ArenaWorld {
  constructor() {
    this.width = WORLD.WIDTH;
    this.height = WORLD.HEIGHT;
    this.border = WORLD.BORDER;
    this.obstacles = [];
    this.groundPatternCanvas = this._buildGroundTile();
    this._generateLayout();
  }

  resetLayout() {
    this._generateLayout();
  }

  /**
   * Build a seamless high-res 512x512 weathered urban asphalt & plaza pavement tile cached offscreen for 60 FPS.
   */
  _buildGroundTile() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#232836';
    ctx.fillRect(0, 0, size, size);

    // Architectural concrete/asphalt slab seams
    ctx.strokeStyle = 'rgba(11, 15, 24, 0.50)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();

    // Fine realistic asphalt mineral aggregate grain
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      const r = rand();
      ctx.fillStyle = r > 0.55
        ? 'rgba(255,255,255,0.042)'
        : (r > 0.2 ? 'rgba(0,0,0,0.12)' : 'rgba(130,150,185,0.04)');
      const sz = r > 0.82 ? 2 : 1;
      ctx.fillRect(x, y, sz, sz);
    }

    // Subtle weathered asphalt fractures
    ctx.strokeStyle = 'rgba(8, 10, 16, 0.30)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(64, 130); ctx.lineTo(104, 152); ctx.lineTo(140, 144);
    ctx.moveTo(320, 380); ctx.lineTo(356, 368); ctx.lineTo(382, 390);
    ctx.stroke();

    return c;
  }

  _generateLayout() {
    this.obstacles = [];
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    const addBox = (kind, sprite, x, y, w, h, drawW, drawH, drawOffsetY = 0, blocksBullets = true, breakCfg = null) => {
      this.obstacles.push({
        id: nextObstacleId++,
        shape: 'box',
        kind,
        sprite,
        x, y,
        hw: w * 0.5,
        hh: h * 0.5,
        drawW, drawH,
        drawOffsetY,
        blocksBullets,
        depthY: y + h * 0.5,
        destructible: Boolean(breakCfg),
        hp: breakCfg ? breakCfg.hp : 0,
        maxHp: breakCfg ? breakCfg.hp : 0,
        explosive: Boolean(breakCfg && breakCfg.explosive),
        dropChance: breakCfg ? breakCfg.dropChance : 0,
        scoreBonus: breakCfg ? breakCfg.score : 0,
        debrisColors: breakCfg ? breakCfg.colors : [],
        comicWord: breakCfg ? breakCfg.word : 'SMASH!',
        hitFlash: 0,
        shakeTimer: 0,
      });
    };

    const addCircle = (kind, sprite, x, y, r, drawW, drawH, drawOffsetY = 0, blocksBullets = true, breakCfg = null) => {
      this.obstacles.push({
        id: nextObstacleId++,
        shape: 'circle',
        kind,
        sprite,
        x, y,
        r,
        drawW, drawH,
        drawOffsetY,
        blocksBullets,
        depthY: y + r * 0.6,
        destructible: Boolean(breakCfg),
        hp: breakCfg ? breakCfg.hp : 0,
        maxHp: breakCfg ? breakCfg.hp : 0,
        explosive: Boolean(breakCfg && breakCfg.explosive),
        dropChance: breakCfg ? breakCfg.dropChance : 0,
        scoreBonus: breakCfg ? breakCfg.score : 0,
        debrisColors: breakCfg ? breakCfg.colors : [],
        comicWord: breakCfg ? breakCfg.word : 'SMASH!',
        hitFlash: 0,
        shakeTimer: 0,
      });
    };

    const BREAK_CRATE = { hp: 80, dropChance: 0.42, score: 60, colors: ['#b45309', '#d97706', '#78350f', '#fde68a'], word: 'CRACK!' };
    const BREAK_BARREL = { hp: 52, explosive: true, dropChance: 0.25, score: 120, colors: ['#ef4444', '#f97316', '#facc15', '#334155'], word: 'KABOOM!!' };
    const BREAK_TABLE = { hp: 44, dropChance: 0.34, score: 85, colors: ['#38bdf8', '#22c55e', '#92400e', '#e2e8f0'], word: 'CRASH!' };
    const BREAK_PLANTER = { hp: 58, dropChance: 0.36, score: 75, colors: ['#c2410c', '#ea580c', '#16a34a', '#4ade80'], word: 'SHATTER!' };

    // --- Central VIP Plaza ring of velvet-rope barriers ---
    addBox('velvet', 'prop_velvet_h', cx, cy - 330, 128, 22, 168, 84, -18, false);
    addBox('velvet', 'prop_velvet_h', cx, cy + 330, 128, 22, 168, 84, -18, false);
    addBox('velvet', 'prop_velvet_v', cx - 350, cy, 22, 128, 84, 168, -14, false);
    addBox('velvet', 'prop_velvet_v', cx + 350, cy, 22, 128, 84, 168, -14, false);

    // Corner concrete bollards around central plaza
    const bOff = 270;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        addCircle('bollard', 'prop_bollard', cx + sx * bOff, cy + sy * bOff, 19, 68, 68, -16, true);
      }
    }

    // --- Breakable VIP Terrace Planters & Cocktail Tables right around the central courtyard! ---
    const tables = [
      [cx - 175, cy - 175], [cx + 175, cy - 175],
      [cx - 175, cy + 175], [cx + 175, cy + 175],
      [cx - 640, cy - 110], [cx + 640, cy + 110],
      [cx - 120, cy - 520], [cx + 120, cy + 520],
    ];
    for (const [x, y] of tables) {
      addCircle('table', 'prop_table', x, y, 26, 92, 92, -18, true, BREAK_TABLE);
    }

    const planters = [
      [cx - 340, cy - 180], [cx + 340, cy - 180],
      [cx - 340, cy + 180], [cx + 340, cy + 180],
      [cx - 880, cy - 260], [cx + 880, cy + 260],
      [cx - 260, cy - 860], [cx + 260, cy + 860],
    ];
    for (const [x, y] of planters) {
      addCircle('planter', 'prop_planter', x, y, 27, 98, 98, -20, true, BREAK_PLANTER);
    }

    // --- Breakable Explosive Red Barrels (chain-reaction tactical fun!) ---
    const barrels = [
      [cx + 165, cy - 295], [cx - 165, cy + 295],
      [cx - 520, cy - 360], [cx + 520, cy + 360],
      [cx + 520, cy - 380], [cx - 520, cy + 380],
      [cx - 940, cy - 420], [cx + 940, cy + 420],
      [cx - 180, cy - 760], [cx + 180, cy + 760],
      [cx - 860, cy + 120], [cx + 860, cy - 120],
    ];
    for (const [x, y] of barrels) {
      addCircle('barrel', 'prop_barrel', x, y, 22, 82, 82, -16, true, BREAK_BARREL);
    }

    // --- Parked VIP Security Vans (indestructible heavy cover islands) ---
    const vans = [
      { x: cx - 780, y: cy - 560, v: false },
      { x: cx + 780, y: cy - 560, v: false },
      { x: cx - 780, y: cy + 560, v: false },
      { x: cx + 780, y: cy + 560, v: false },
      { x: cx - 1120, y: cy, v: true },
      { x: cx + 1120, y: cy, v: true },
      { x: cx, y: cy - 980, v: false },
      { x: cx, y: cy + 980, v: false },
    ];
    for (const van of vans) {
      if (van.v) {
        addBox('van', 'prop_van_v', van.x, van.y, 102, 182, 146, 232, -18, true);
      } else {
        addBox('van', 'prop_van_h', van.x, van.y, 182, 102, 232, 146, -18, true);
      }
    }

    // --- Breakable Wooden Supply Crates (smash for wood splinters & pickups!) ---
    const crates = [
      [cx - 560, cy - 220], [cx - 486, cy - 220],
      [cx + 560, cy + 220], [cx + 486, cy + 220],
      [cx + 540, cy - 260],
      [cx - 540, cy + 260],
      [cx - 340, cy - 720], [cx - 266, cy - 720],
      [cx + 340, cy + 720], [cx + 266, cy + 720],
      [cx + 380, cy - 760],
      [cx - 380, cy + 760],
      [cx - 1020, cy - 920], [cx - 946, cy - 920],
      [cx + 1020, cy - 920],
      [cx - 1020, cy + 920],
      [cx + 1020, cy + 920], [cx + 946, cy + 920],
      [cx - 1220, cy - 380], [cx + 1220, cy + 380],
    ];
    for (const [x, y] of crates) {
      addBox('crate', 'prop_crate', x, y, 64, 64, 96, 96, -12, true, BREAK_CRATE);
    }

    // --- Outer courtyard velvet-rope queues & concrete bollards ---
    const extraVelvets = [
      { x: cx - 780, y: cy, v: true },
      { x: cx + 780, y: cy, v: true },
      { x: cx, y: cy - 640, v: false },
      { x: cx, y: cy + 640, v: false },
    ];
    for (const vb of extraVelvets) {
      if (vb.v) {
        addBox('velvet', 'prop_velvet_v', vb.x, vb.y, 22, 128, 84, 168, -14, false);
      } else {
        addBox('velvet', 'prop_velvet_h', vb.x, vb.y, 128, 22, 168, 84, -18, false);
      }
    }

    const outerBollards = [
      [cx - 1180, cy - 640], [cx + 1180, cy - 640],
      [cx - 1180, cy + 640], [cx + 1180, cy + 640],
      [cx - 640, cy - 1140], [cx + 640, cy - 1140],
      [cx - 640, cy + 1140], [cx + 640, cy + 1140],
      [cx - 200, cy - 1240], [cx + 200, cy - 1240],
      [cx - 200, cy + 1240], [cx + 200, cy + 1240],
    ];
    for (const [x, y] of outerBollards) {
      addCircle('bollard', 'prop_bollard', x, y, 19, 68, 68, -16, true);
    }
  }

  update(dt) {
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (ob.hitFlash > 0) ob.hitFlash = Math.max(0, ob.hitFlash - dt);
      if (ob.shakeTimer > 0) ob.shakeTimer = Math.max(0, ob.shakeTimer - dt);
    }
  }

  /**
   * Damage a breakable obstacle. Returns true if it broke and was removed from world.obstacles.
   */
  damageObstacle(ob, amount) {
    if (!ob || !ob.destructible) return false;
    ob.hp -= amount;
    ob.hitFlash = 0.12;
    ob.shakeTimer = 0.16;
    if (ob.hp <= 0) {
      const idx = this.obstacles.indexOf(ob);
      if (idx !== -1) this.obstacles.splice(idx, 1);
      return true;
    }
    return false;
  }

  resolveCircle(entity, radius) {
    const minX = this.border + radius;
    const maxX = this.width - this.border - radius;
    const minY = this.border + radius;
    const maxY = this.height - this.border - radius;

    if (entity.x < minX) entity.x = minX;
    else if (entity.x > maxX) entity.x = maxX;
    if (entity.y < minY) entity.y = minY;
    else if (entity.y > maxY) entity.y = maxY;

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.obstacles.length; i++) {
        const ob = this.obstacles[i];
        if (ob.shape === 'circle') {
          const dx = entity.x - ob.x;
          const dy = entity.y - ob.y;
          const minDist = radius + ob.r;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.0001;
            const push = minDist - dist;
            entity.x += (dx / dist) * push;
            entity.y += (dy / dist) * push;
          }
        } else {
          const closestX = Math.max(ob.x - ob.hw, Math.min(entity.x, ob.x + ob.hw));
          const closestY = Math.max(ob.y - ob.hh, Math.min(entity.y, ob.y + ob.hh));
          const dx = entity.x - closestX;
          const dy = entity.y - closestY;
          const distSq = dx * dx + dy * dy;
          if (distSq < radius * radius) {
            if (distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              const push = radius - dist;
              entity.x += (dx / dist) * push;
              entity.y += (dy / dist) * push;
            } else {
              const penX = ob.hw + radius - Math.abs(entity.x - ob.x);
              const penY = ob.hh + radius - Math.abs(entity.y - ob.y);
              if (penX < penY) {
                entity.x += entity.x < ob.x ? -penX : penX;
              } else {
                entity.y += entity.y < ob.y ? -penY : penY;
              }
            }
          }
        }
      }
    }
  }

  bulletHitsObstacle(x, y, radius = 3) {
    if (x < this.border || x > this.width - this.border || y < this.border || y > this.height - this.border) {
      return { kind: 'wall', destructible: false };
    }
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (!ob.blocksBullets) continue;
      if (ob.shape === 'circle') {
        const dx = x - ob.x;
        const dy = y - ob.y;
        const r = ob.r + radius;
        if (dx * dx + dy * dy <= r * r) return ob;
      } else {
        if (
          x >= ob.x - ob.hw - radius &&
          x <= ob.x + ob.hw + radius &&
          y >= ob.y - ob.hh - radius &&
          y <= ob.y + ob.hh + radius
        ) {
          return ob;
        }
      }
    }
    return null;
  }

  isPointClear(x, y, radius) {
    if (x < this.border + radius || x > this.width - this.border - radius ||
        y < this.border + radius || y > this.height - this.border - radius) {
      return false;
    }
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (ob.shape === 'circle') {
        const dx = x - ob.x;
        const dy = y - ob.y;
        const minD = radius + ob.r + 10;
        if (dx * dx + dy * dy < minD * minD) return false;
      } else {
        if (
          x >= ob.x - ob.hw - radius - 10 &&
          x <= ob.x + ob.hw + radius + 10 &&
          y >= ob.y - ob.hh - radius - 10 &&
          y <= ob.y + ob.hh + radius + 10
        ) {
          return false;
        }
      }
    }
    return true;
  }
}
