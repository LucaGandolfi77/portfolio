// Open-space 3200x3200 urban club plaza with static cover AND breakable props (crates, explosive barrels, cocktail tables, planters).
import { WORLD } from './config.js';

let nextObstacleId = 1;

// Each level remixes the plaza blueprint: rotation, mirroring, prop swaps, density and extra clusters.
const LAYOUT_THEMES = [
  { shift: [0, 0], rot: 0, mirror: false, keep: 1, swap: {}, extra: {} },
  { shift: [420, 0], rot: 1, mirror: false, keep: 1, swap: { table: ['barrel', 0.5], planter: ['crate', 0.5] }, extra: { crate: 10, barrel: 6 } },
  { shift: [0, -420], rot: 2, mirror: false, keep: 1, swap: { barrel: ['planter', 0.5], crate: ['table', 0.4] }, extra: { planter: 8, table: 6 } },
  { shift: [-380, 300], rot: 3, mirror: false, keep: 1, swap: { table: ['crate', 0.8], planter: ['barrel', 0.6] }, extra: { crate: 14, barrel: 10, van: 2 } },
  { shift: [300, 380], rot: 0, mirror: true, keep: 1, swap: { planter: ['bollard', 0.6], table: ['barrel', 0.4] }, extra: { van: 4, bollard: 10, barrel: 6 } },
  { shift: [-420, -260], rot: 1, mirror: true, keep: 1, swap: { barrel: ['crate', 0.5] }, extra: { table: 8, crate: 8, planter: 6 } },
  { shift: [0, 0], rot: 2, mirror: true, keep: 0.6, swap: { crate: ['barrel', 0.3] }, extra: { barrel: 10 } },
  { shift: [260, -380], rot: 3, mirror: true, keep: 1, swap: { crate: ['table', 0.6], barrel: ['planter', 0.3] }, extra: { table: 10, planter: 8, velvet: 6 } },
];

export class ArenaWorld {
  constructor() {
    this.width = WORLD.WIDTH;
    this.height = WORLD.HEIGHT;
    this.border = WORLD.BORDER;
    this.obstacles = [];
    this.layoutIndex = 0;
    this.groundColor = '#232836';
    this.groundVersion = 0;
    this.groundPatternCanvas = this._buildGroundTile();
    this._generateLayout();
  }

  /** Rebuild the arena for a level: layout variant 0-7 and a ground tint. */
  resetLayout(layoutIndex = 0, groundColor = '#232836') {
    this.layoutIndex = layoutIndex;
    if (groundColor !== this.groundColor) {
      this.groundColor = groundColor;
      this._buildGroundTile(this.groundPatternCanvas);
      this.groundVersion++;
    }
    this._generateLayout();
  }

  /**
   * Build a seamless high-res 512x512 weathered urban asphalt & plaza pavement tile cached offscreen for 60 FPS.
   */
  _buildGroundTile(existing = null) {
    const size = 512;
    const c = existing || document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = this.groundColor || '#232836';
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

    const place = (spec) => {
      const { kind, x, y, v } = spec;
      if (kind === 'velvet') {
        if (v) addBox('velvet', 'prop_velvet_v', x, y, 22, 128, 84, 168, -14, false);
        else addBox('velvet', 'prop_velvet_h', x, y, 128, 22, 168, 84, -18, false);
      } else if (kind === 'bollard') addCircle('bollard', 'prop_bollard', x, y, 19, 68, 68, -16, true);
      else if (kind === 'table') addCircle('table', 'prop_table', x, y, 26, 92, 92, -18, true, BREAK_TABLE);
      else if (kind === 'planter') addCircle('planter', 'prop_planter', x, y, 27, 98, 98, -20, true, BREAK_PLANTER);
      else if (kind === 'barrel') addCircle('barrel', 'prop_barrel', x, y, 22, 82, 82, -16, true, BREAK_BARREL);
      else if (kind === 'crate') addBox('crate', 'prop_crate', x, y, 64, 64, 96, 96, -12, true, BREAK_CRATE);
      else if (kind === 'van') {
        if (v) addBox('van', 'prop_van_v', x, y, 102, 182, 146, 232, -18, true);
        else addBox('van', 'prop_van_h', x, y, 182, 102, 232, 146, -18, true);
      }
    };

    // Base club-plaza blueprint (level 1 uses it as is; later districts remix it).
    const specs = [];
    const add = (kind, list, v = false) => { for (const [x, y] of list) specs.push({ kind, x, y, v }); };
    add('velvet', [[cx, cy - 330], [cx, cy + 330]]);
    add('velvet', [[cx - 350, cy], [cx + 350, cy]], true);
    const bOff = 270;
    add('bollard', [[cx - bOff, cy - bOff], [cx + bOff, cy - bOff], [cx - bOff, cy + bOff], [cx + bOff, cy + bOff]]);
    add('table', [
      [cx - 175, cy - 175], [cx + 175, cy - 175], [cx - 175, cy + 175], [cx + 175, cy + 175],
      [cx - 640, cy - 110], [cx + 640, cy + 110], [cx - 120, cy - 520], [cx + 120, cy + 520],
    ]);
    add('planter', [
      [cx - 340, cy - 180], [cx + 340, cy - 180], [cx - 340, cy + 180], [cx + 340, cy + 180],
      [cx - 880, cy - 260], [cx + 880, cy + 260], [cx - 260, cy - 860], [cx + 260, cy + 860],
    ]);
    add('barrel', [
      [cx + 165, cy - 295], [cx - 165, cy + 295], [cx - 520, cy - 360], [cx + 520, cy + 360],
      [cx + 520, cy - 380], [cx - 520, cy + 380], [cx - 940, cy - 420], [cx + 940, cy + 420],
      [cx - 180, cy - 760], [cx + 180, cy + 760], [cx - 860, cy + 120], [cx + 860, cy - 120],
    ]);
    add('van', [[cx - 780, cy - 560], [cx + 780, cy - 560], [cx - 780, cy + 560], [cx + 780, cy + 560], [cx, cy - 980], [cx, cy + 980]]);
    add('van', [[cx - 1120, cy], [cx + 1120, cy]], true);
    add('crate', [
      [cx - 560, cy - 220], [cx - 486, cy - 220], [cx + 560, cy + 220], [cx + 486, cy + 220],
      [cx + 540, cy - 260], [cx - 540, cy + 260], [cx - 340, cy - 720], [cx - 266, cy - 720],
      [cx + 340, cy + 720], [cx + 266, cy + 720], [cx + 380, cy - 760], [cx - 380, cy + 760],
      [cx - 1020, cy - 920], [cx - 946, cy - 920], [cx + 1020, cy - 920], [cx - 1020, cy + 920],
      [cx + 1020, cy + 920], [cx + 946, cy + 920], [cx - 1220, cy - 380], [cx + 1220, cy + 380],
    ]);
    add('velvet', [[cx - 780, cy], [cx + 780, cy]], true);
    add('velvet', [[cx, cy - 640], [cx, cy + 640]]);
    add('bollard', [
      [cx - 1180, cy - 640], [cx + 1180, cy - 640], [cx - 1180, cy + 640], [cx + 1180, cy + 640],
      [cx - 640, cy - 1140], [cx + 640, cy - 1140], [cx - 640, cy + 1140], [cx + 640, cy + 1140],
      [cx - 200, cy - 1240], [cx + 200, cy - 1240], [cx - 200, cy + 1240], [cx + 200, cy + 1240],
    ]);

    const theme = LAYOUT_THEMES[this.layoutIndex % LAYOUT_THEMES.length];
    let seed = 7919 * (this.layoutIndex + 1);
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (const spec of specs) {
      // Rotate / mirror the blueprint around the plaza centre so each district reads differently.
      let dx = spec.x - cx;
      let dy = spec.y - cy;
      if (theme.mirror) dx = -dx;
      let v = spec.v;
      for (let r = 0; r < theme.rot; r++) {
        const t = dx;
        dx = -dy;
        dy = t;
        v = !v;
      }
      const out = { kind: spec.kind, x: cx + dx + theme.shift[0], y: cy + dy + theme.shift[1], v };
      // Keep the spawn point in the middle of the arena clear.
      if (Math.hypot(out.x - cx, out.y - cy) < (out.kind === 'van' ? 200 : 120)) continue;
      const edge = this.border + (out.kind === 'van' ? 140 : 60);
      if (out.x < edge || out.x > this.width - edge || out.y < edge || out.y > this.height - edge) continue;
      const swap = theme.swap[spec.kind];
      if (swap && rand() < swap[1]) out.kind = swap[0];
      if (out.kind !== 'velvet' && out.kind !== 'van' && rand() > theme.keep) continue;
      place(out);
    }

    // District-specific extra props, kept away from the spawn point in the middle.
    for (const [kind, count] of Object.entries(theme.extra)) {
      let placed = 0;
      for (let attempt = 0; attempt < count * 30 && placed < count; attempt++) {
        const x = this.border + 160 + rand() * (this.width - 2 * this.border - 320);
        const y = this.border + 160 + rand() * (this.height - 2 * this.border - 320);
        if (Math.hypot(x - cx, y - cy) < 300) continue;
        if (!this.isPointClear(x, y, kind === 'van' ? 150 : 70)) continue;
        place({ kind, x, y, v: rand() < 0.5 });
        placed++;
        // Crates and barrels come in little clusters.
        if ((kind === 'crate' || kind === 'barrel') && placed < count && this.isPointClear(x + 74, y, 40)) {
          place({ kind, x: x + 74, y, v: false });
          placed++;
        }
      }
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
