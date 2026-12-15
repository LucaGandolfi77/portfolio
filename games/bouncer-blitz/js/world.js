// Open-space 3200x3200 urban club plaza / parking courtyard with offscreen tile caching & smooth collision.
import { WORLD } from './config.js';

export class ArenaWorld {
  constructor() {
    this.width = WORLD.WIDTH;
    this.height = WORLD.HEIGHT;
    this.border = WORLD.BORDER;
    this.obstacles = [];
    this.groundPatternCanvas = this._buildGroundTile();
    this._generateLayout();
  }

  /**
   * Build a seamless 256x256 weathered urban asphalt & plaza pavement tile cached offscreen for 60 FPS.
   */
  _buildGroundTile() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    // Rich twilight slate asphalt base (high contrast against brightly lit Blender sprites)
    ctx.fillStyle = '#252a38';
    ctx.fillRect(0, 0, size, size);

    // Subtle paving stone grid seams
    ctx.strokeStyle = 'rgba(13, 17, 26, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();

    // Deterministic asphalt aggregate grain
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      const bright = rand() > 0.5;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y, rand() > 0.7 ? 2 : 1, rand() > 0.7 ? 2 : 1);
    }

    // Occasional subtle crack/scuff
    ctx.strokeStyle = 'rgba(10, 13, 20, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(42, 74);
    ctx.lineTo(66, 86);
    ctx.lineTo(84, 82);
    ctx.stroke();

    return c;
  }

  _generateLayout() {
    this.obstacles = [];
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    const addBox = (kind, sprite, x, y, w, h, drawW, drawH, drawOffsetY = 0, blocksBullets = true) => {
      this.obstacles.push({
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
      });
    };

    const addCircle = (kind, sprite, x, y, r, drawW, drawH, drawOffsetY = 0, blocksBullets = true) => {
      this.obstacles.push({
        shape: 'circle',
        kind,
        sprite,
        x, y,
        r,
        drawW, drawH,
        drawOffsetY,
        blocksBullets,
        depthY: y + r * 0.6,
      });
    };

    // --- Central VIP Plaza ring of velvet-rope barriers (open wide lanes for kiting!) ---
    addBox('velvet', 'prop_velvet_h', cx, cy - 330, 128, 22, 168, 84, -18, false);
    addBox('velvet', 'prop_velvet_h', cx, cy + 330, 128, 22, 168, 84, -18, false);
    addBox('velvet', 'prop_velvet_v', cx - 350, cy, 22, 128, 84, 168, -14, false);
    addBox('velvet', 'prop_velvet_v', cx + 350, cy, 22, 128, 84, 168, -14, false);

    // Corner bollards around central plaza
    const bOff = 270;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        addCircle('bollard', 'prop_bollard', cx + sx * bOff, cy + sy * bOff, 19, 68, 68, -16, true);
      }
    }

    // --- Parked VIP Security Vans (great cover islands in the parking bays) ---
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

    // --- Tactical wooden crate clusters for kiting & cover ---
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
      addBox('crate', 'prop_crate', x, y, 64, 64, 96, 96, -12, true);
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

  /**
   * Resolve circle entity against world bounds & all obstacles with smooth sliding.
   */
  resolveCircle(entity, radius) {
    const minX = this.border + radius;
    const maxX = this.width - this.border - radius;
    const minY = this.border + radius;
    const maxY = this.height - this.border - radius;

    if (entity.x < minX) entity.x = minX;
    else if (entity.x > maxX) entity.x = maxX;
    if (entity.y < minY) entity.y = minY;
    else if (entity.y > maxY) entity.y = maxY;

    // Two iterations prevent corner wedging between adjacent obstacles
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
          // Circle vs AABB smooth push-out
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
              // Inside box center fallback: eject along shortest axis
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

  /**
   * Check if a point/bullet hits a bullet-blocking obstacle. Returns hit obstacle or null.
   */
  bulletHitsObstacle(x, y, radius = 3) {
    if (x < this.border || x > this.width - this.border || y < this.border || y > this.height - this.border) {
      return { kind: 'wall' };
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

  /**
   * Check if a spawn point is clear of obstacles.
   */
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
