// High-contrast 2.5D angled top-down Canvas renderer using Blender 3D sprite sheets & props.
import { WORLD, PLAYER_CFG } from './config.js';
import { angleToDirIndex } from './assets.js';
import { drawComicBurst } from './pools.js';
import { QUALITY_PRESETS } from './quality.js';

export class Camera {
  constructor() {
    this.x = WORLD.WIDTH * 0.5;
    this.y = WORLD.HEIGHT * 0.5;
    this.viewW = 800;
    this.viewH = 600;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  addShake(amount) {
    this.shake = Math.min(18, this.shake + amount);
  }

  update(dt, targetX, targetY, aimAngle, lookAhead = 52) {
    const desiredX = targetX + Math.cos(aimAngle) * lookAhead;
    const desiredY = targetY + Math.sin(aimAngle) * lookAhead;
    const smooth = Math.min(1, dt * 7.5);
    this.x += (desiredX - this.x) * smooth;
    this.y += (desiredY - this.y) * smooth;

    // Keep camera smoothly bounded inside the 3200x3200 arena
    const halfW = this.viewW * 0.5;
    const halfH = this.viewH * 0.5;
    if (this.viewW < WORLD.WIDTH) {
      this.x = Math.max(halfW, Math.min(WORLD.WIDTH - halfW, this.x));
    } else {
      this.x = WORLD.WIDTH * 0.5;
    }
    if (this.viewH < WORLD.HEIGHT) {
      this.y = Math.max(halfH, Math.min(WORLD.HEIGHT - halfH, this.y));
    } else {
      this.y = WORLD.HEIGHT * 0.5;
    }

    if (this.shake > 0.05) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shake;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shake;
      this.shake *= Math.pow(0.80, dt * 60);
    } else {
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}

export class Renderer {
  constructor(canvas, assets, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.world = world;
    this.groundPattern = null;
    this.renderQueue = [];
    this.quality = QUALITY_PRESETS.medium;
    this.dpr = 1;
    this.width = 800;
    this.height = 600;
  }

  setQuality(preset, camera) {
    if (!preset) return;
    this.quality = preset;
    if (camera) this.resize(camera);
  }

  resize(camera) {
    this.dpr = Math.min(this.quality ? this.quality.dprCap2d : 1.5, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = this.quality && this.quality.id === 'low' ? 'low' : 'high';
    camera.viewW = this.width;
    camera.viewH = this.height;
    this.groundPattern = this.ctx.createPattern(this.world.groundPatternCanvas, 'repeat');
  }

  draw(state, camera, input, time) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const camLeft = camera.x - this.width * 0.5 + camera.shakeX;
    const camTop = camera.y - this.height * 0.5 + camera.shakeY;

    ctx.save();
    ctx.translate(-camLeft, -camTop);

    // 1. Ground & urban plaza street markings
    this._drawGround(ctx, camLeft, camTop);

    // 2. Ground-layer decals: brass shell casings & KO tumbling bodies
    this._drawShells(ctx, state.shells);
    this._drawKOBodies(ctx, state.koBodies);

    // 3. Shockwave & telegraphed lunge danger lines on ground
    this._drawLungeTelegraphs(ctx, state.enemies, time);
    this._drawGroundRings(ctx, state.particles);

    // 4. Depth-sorted (Y-sorted) 2.5D entities: obstacles, pickups, enemies, player
    this._drawDepthSorted(ctx, state, camLeft, camTop, time);

    // 5. High-contrast bullets, tracers, sparks, comic-book bursts & floating texts
    this._drawBullets(ctx, state.bullets);
    this._drawParticles(ctx, state.particles);
    this._drawComicFX(ctx, state.comics);
    this._drawFloatingText(ctx, state.texts);

    ctx.restore();

    // 6. Screen-space overlays: edge threat indicators, player vignette, floating touch joysticks
    this._drawOffscreenIndicators(ctx, state.enemies, camera);
    if (state.player.hitFlashTimer > 0) {
      this._drawDamageVignette(ctx, state.player.hitFlashTimer / 0.22);
    }
    if (state.mode === 'playing') {
      this._drawTouchJoysticks(ctx, input);
    }
  }

  _drawGround(ctx, camLeft, camTop) {
    const viewR = camLeft + this.width;
    const viewB = camTop + this.height;

    // Fill visible asphalt tile area
    ctx.fillStyle = this.groundPattern || '#252a38';
    ctx.fillRect(camLeft - 8, camTop - 8, this.width + 16, this.height + 16);

    const cx = WORLD.WIDTH * 0.5;
    const cy = WORLD.HEIGHT * 0.5;

    // Central VIP Club Courtyard emblem & red carpet approach
    ctx.save();
    // Plaza octagon pad
    ctx.fillStyle = '#2d3446';
    ctx.beginPath();
    ctx.arc(cx, cy, 310, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.26)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Subtle neon ring inside courtyard
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 245, 0, Math.PI * 2);
    ctx.stroke();

    // VIP Red Carpet runners (North/South & East/West avenues)
    ctx.fillStyle = 'rgba(185, 28, 46, 0.42)';
    ctx.fillRect(cx - 54, cy - 305, 108, 610);
    ctx.fillRect(cx - 305, cy - 54, 610, 108);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 50, cy - 305, 100, 610);
    ctx.strokeRect(cx - 305, cy - 50, 610, 100);

    // Street lane dashed markings across outer parking courtyard
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
    ctx.lineWidth = 5;
    ctx.setLineDash([34, 28]);
    ctx.beginPath();
    ctx.moveTo(WORLD.BORDER + 40, cy);
    ctx.lineTo(cx - 340, cy);
    ctx.moveTo(cx + 340, cy);
    ctx.lineTo(WORLD.WIDTH - WORLD.BORDER - 40, cy);
    ctx.moveTo(cx, WORLD.BORDER + 40);
    ctx.lineTo(cx, cy - 340);
    ctx.moveTo(cx, cy + 340);
    ctx.lineTo(cx, WORLD.HEIGHT - WORLD.BORDER - 40);
    ctx.stroke();
    ctx.setLineDash([]);

    // Parking bay boxes in the four outer quadrants
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.lineWidth = 4;
    const bays = [
      [cx - 920, cy - 660, 280, 200],
      [cx + 640, cy - 660, 280, 200],
      [cx - 920, cy + 460, 280, 200],
      [cx + 640, cy + 460, 280, 200],
    ];
    for (const [bx, by, bw, bh] of bays) {
      if (bx + bw < camLeft || bx > viewR || by + bh < camTop || by > viewB) continue;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // Perimeter curb & hazard border
    const b = WORLD.BORDER;
    ctx.fillStyle = '#121622';
    ctx.fillRect(0, 0, WORLD.WIDTH, b);
    ctx.fillRect(0, WORLD.HEIGHT - b, WORLD.WIDTH, b);
    ctx.fillRect(0, 0, b, WORLD.HEIGHT);
    ctx.fillRect(WORLD.WIDTH - b, 0, b, WORLD.HEIGHT);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.strokeRect(b, b, WORLD.WIDTH - b * 2, WORLD.HEIGHT - b * 2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([22, 22]);
    ctx.strokeRect(b, b, WORLD.WIDTH - b * 2, WORLD.HEIGHT - b * 2);
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawShells(ctx, shells) {
    ctx.save();
    for (let i = 0; i < shells.items.length; i++) {
      const s = shells.items[i];
      if (!s.active) continue;
      const alpha = Math.min(1, s.life * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x, s.y - s.z * 0.6);
      ctx.rotate(s.rot);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3.5, -1.6, 7, 3.2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.5, -1.2, 3, 1.4);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawKOBodies(ctx, koBodies) {
    for (let i = 0; i < koBodies.length; i++) {
      const body = koBodies[i];
      const sheet = this.assets.get(body.sheet);
      if (!sheet) continue;
      const dirIdx = angleToDirIndex(body.angle, sheet.dirs);
      const sx = 5 * sheet.cellW; // Frame 5 = dramatic KO tumble pose
      const sy = dirIdx * sheet.cellH;
      const alpha = Math.min(1, body.life / 0.55);

      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.translate(body.x, body.y);
      // Elliptical shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 12, body.drawSize * 0.34, body.drawSize * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(body.spin);
      ctx.drawImage(
        sheet.img,
        sx, sy, sheet.cellW, sheet.cellH,
        -body.drawSize * 0.5, -body.drawSize * 0.5, body.drawSize, body.drawSize
      );
      ctx.restore();
    }
  }

  _drawLungeTelegraphs(ctx, enemies, time) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.lungeState !== 'windup') continue;
      const progress = 1 - Math.max(0, e.lungeTimer / e.cfg.lungeWindup);
      const len = e.cfg.lungeSpeed * e.cfg.lungeDuration;
      const ex = e.x + e.lungeDirX * len;
      const ey = e.y + e.lungeDirY * len;

      ctx.save();
      // Glowing danger lane
      const dangerRgb = e.cfg.isBoss ? '45, 212, 191' : (e.type === 'titan' ? '192, 132, 252' : '244, 63, 94');
      ctx.strokeStyle = `rgba(${dangerRgb}, ${0.32 + progress * 0.55})`;
      ctx.lineWidth = e.cfg.isBoss ? 40 : (e.type === 'titan' ? 28 : 20);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Crisp inner charge arrow
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -time * 180;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      // Boss / Titan shockwave landing circle telegraph
      if (e.cfg.shockwaveRadius) {
        ctx.fillStyle = `rgba(${dangerRgb}, ${0.14 + progress * 0.24})`;
        ctx.strokeStyle = e.cfg.shockwaveColor || '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex, ey, e.cfg.shockwaveRadius * (0.45 + 0.55 * progress), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawGroundRings(ctx, particles) {
    for (let i = 0; i < particles.items.length; i++) {
      const p = particles.items[i];
      if (!p.active || p.kind !== 'ring') continue;
      const t = 1 - p.life / p.maxLife;
      const r = p.size + (p.vx - p.size) * (1 - Math.pow(1 - t, 2));
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(2, 10 * (1 - t));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawDepthSorted(ctx, state, camLeft, camTop, time) {
    const queue = this.renderQueue;
    queue.length = 0;

    const pad = 210;
    const minX = camLeft - pad;
    const maxX = camLeft + this.width + pad;
    const minY = camTop - pad;
    const maxY = camTop + this.height + pad;

    // Obstacles
    for (let i = 0; i < this.world.obstacles.length; i++) {
      const ob = this.world.obstacles[i];
      if (ob.x < minX || ob.x > maxX || ob.y < minY || ob.y > maxY) continue;
      queue.push({ kind: 'obstacle', depthY: ob.depthY, ref: ob });
    }

    // Pickups
    for (let i = 0; i < state.pickups.length; i++) {
      const pk = state.pickups[i];
      if (pk.x < minX || pk.x > maxX || pk.y < minY || pk.y > maxY) continue;
      queue.push({ kind: 'pickup', depthY: pk.y, ref: pk });
    }

    // Enemies
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;
      queue.push({ kind: 'enemy', depthY: e.y + e.radius * 0.5, ref: e });
    }

    // Player
    queue.push({ kind: 'player', depthY: state.player.y + state.player.radius * 0.5, ref: state.player });

    queue.sort((a, b) => a.depthY - b.depthY);

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (item.kind === 'obstacle') this._drawObstacle(ctx, item.ref);
      else if (item.kind === 'pickup') this._drawPickup(ctx, item.ref, time);
      else if (item.kind === 'enemy') this._drawEnemy(ctx, item.ref);
      else if (item.kind === 'player') this._drawPlayer(ctx, item.ref, time);
    }
  }

  _drawObstacle(ctx, ob) {
    const asset = this.assets.get(ob.sprite);
    if (!asset) return;
    const jx = ob.shakeTimer > 0 ? (Math.random() - 0.5) * 7 : 0;
    const jy = ob.shakeTimer > 0 ? (Math.random() - 0.5) * 5 : 0;

    // Soft grounded shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    if (ob.shape === 'circle') {
      ctx.ellipse(ob.x + 5, ob.y + 8, ob.r * 1.25, ob.r * 0.72, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(ob.x + 6, ob.y + ob.hh * 0.35 + 8, ob.hw * 1.06, ob.hh * 0.85, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    const dx = ob.x - ob.drawW * 0.5 + jx;
    const dy = ob.y - ob.drawH * 0.5 + ob.drawOffsetY + jy;
    ctx.drawImage(asset.img, dx, dy, ob.drawW, ob.drawH);

    // Hit-flash white silhouette on breakable objects
    if (ob.hitFlash > 0 && asset.flash) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, ob.hitFlash * 8);
      ctx.drawImage(asset.flash, dx, dy, ob.drawW, ob.drawH);
      ctx.restore();
    }

    // Subtle damage bar when a breakable prop has been cracked
    if (ob.destructible && ob.hp < ob.maxHp) {
      const bw = 38;
      const bh = 4;
      const bx = ob.x - bw * 0.5;
      const by = dy + 4;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.8)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = ob.explosive ? '#f97316' : '#facc15';
      ctx.fillRect(bx, by, bw * Math.max(0, ob.hp / ob.maxHp), bh);
    }
  }

  _drawPickup(ctx, pk, time) {
    const sheet = this.assets.get('pickups');
    if (!sheet) return;
    const pulse = 0.85 + Math.sin(time * 5.5 + pk.bobPhase) * 0.18;
    const bob = Math.sin(time * 4.5 + pk.bobPhase) * 5;
    const blink = pk.life < 3.0 && Math.floor(pk.life * 10) % 2 === 0;
    if (blink) return;

    ctx.save();
    // Pulsing neon ground aura
    const grad = ctx.createRadialGradient(pk.x, pk.y + 6, 4, pk.x, pk.y + 6, 36 * pulse);
    grad.addColorStop(0, pk.cfg.glow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pk.x, pk.y + 6, 36 * pulse, 0, Math.PI * 2);
    ctx.fill();

    const size = 56;
    ctx.drawImage(
      sheet.img,
      pk.cfg.spriteIdx * sheet.cellW, 0, sheet.cellW, sheet.cellH,
      pk.x - size * 0.5, pk.y - size * 0.5 - 8 + bob, size, size
    );
    ctx.restore();
  }

  _drawEnemy(ctx, e) {
    const sheet = this.assets.get(e.cfg.sheet);
    if (!sheet) return;

    const dirIdx = angleToDirIndex(e.angle, sheet.dirs);
    const frameIdx = e.getSpriteFrame();
    const sx = frameIdx * sheet.cellW;
    const sy = dirIdx * sheet.cellH;
    const size = e.cfg.drawSize;

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.radius * 0.45, e.radius * 1.15, e.radius * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boss menacing aura ring (Snorlax teal) or Titan purple-gold aura
    if (e.cfg.isBoss || e.type === 'titan') {
      ctx.strokeStyle = e.cfg.isBoss ? 'rgba(45, 212, 191, 0.65)' : 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = e.cfg.isBoss ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.45, e.radius * 1.32, e.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const drawX = e.x - size * 0.5;
    const drawY = e.y - size * 0.58;

    ctx.drawImage(sheet.img, sx, sy, sheet.cellW, sheet.cellH, drawX, drawY, size, size);

    // Crisp white hit-flash silhouette overlay on bullet impact
    if (e.hitFlashTimer > 0 && sheet.flash) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, e.hitFlashTimer * 9);
      ctx.drawImage(sheet.flash, sx, sy, sheet.cellW, sheet.cellH, drawX, drawY, size, size);
      ctx.restore();
    }

    // Compact floating HP bar when damaged (non-boss; boss has top HUD bar)
    if (!e.cfg.isBoss && e.hp < e.maxHp) {
      const bw = Math.max(36, e.radius * 1.45);
      const bh = 5;
      const bx = e.x - bw * 0.5;
      const by = drawY + 6;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.8)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = e.cfg.accent;
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }

  _drawPlayer(ctx, p, time) {
    const sheet = this.assets.get(p.getSpriteKey()) || this.assets.get('player');
    if (!sheet) return;
    const size = 104;

    // Dash afterimage ghost trail
    for (let i = 0; i < p.ghosts.length; i++) {
      const g = p.ghosts[i];
      const gDir = angleToDirIndex(g.angle, sheet.dirs);
      ctx.save();
      ctx.globalAlpha = (g.life / g.maxLife) * 0.38;
      ctx.drawImage(
        sheet.img,
        0, gDir * sheet.cellH, sheet.cellW, sheet.cellH,
        g.x - size * 0.5, g.y - size * 0.56, size, size
      );
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle buff aura rings around player feet
    if (p.buffs.overdrive > 0 || p.buffs.piercing > 0 || p.buffs.speed > 0) {
      const ringColor = p.buffs.overdrive > 0 ? '#ff9f1c' : (p.buffs.piercing > 0 ? '#22d3ee' : '#4ade80');
      ctx.save();
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.65 + Math.sin(time * 10) * 0.2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 30, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Weapon aim indicator: subtle melee reach arc OR AK-47 laser sight
    ctx.save();
    if (p.weapon.kind === 'melee') {
      ctx.strokeStyle = p.weaponId === 'katana' ? 'rgba(34, 211, 238, 0.22)' : 'rgba(253, 230, 138, 0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, p.weapon.range * 0.85, p.aimAngle - p.weapon.arc * 0.4, p.aimAngle + p.weapon.arc * 0.4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = p.buffs.piercing > 0 ? 'rgba(34, 211, 238, 0.26)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.aimAngle) * 32, p.y - 10 + Math.sin(p.aimAngle) * 32);
      ctx.lineTo(p.x + Math.cos(p.aimAngle) * 185, p.y - 10 + Math.sin(p.aimAngle) * 185);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Draw Blender protagonist sprite (Bat / Katana / AK-47)
    const dirIdx = angleToDirIndex(p.aimAngle, sheet.dirs);
    const frameIdx = p.getSpriteFrame();
    const blinkInvuln = p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(time * 24) % 2 === 0;

    ctx.save();
    if (blinkInvuln) ctx.globalAlpha = 0.55;
    ctx.drawImage(
      sheet.img,
      frameIdx * sheet.cellW, dirIdx * sheet.cellH, sheet.cellW, sheet.cellH,
      p.x - size * 0.5, p.y - size * 0.56, size, size
    );
    ctx.restore();

    // Crisp sweeping melee slash arc (Baseball Bat / Katana!)
    if (p.slashEffect) {
      const sl = p.slashEffect;
      const t = 1 - Math.max(0, sl.life / sl.maxLife);
      const alpha = (1 - t) * 0.92;
      const half = sl.arc * 0.5;
      const startA = sl.angle - half * sl.side;
      const endA = sl.angle + half * sl.side;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sl.edge;
      ctx.lineWidth = sl.weaponId === 'katana' ? 14 * (1 - t * 0.5) : 20 * (1 - t * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, sl.range * (0.72 + t * 0.16), Math.min(startA, endA), Math.max(startA, endA));
      ctx.stroke();

      ctx.strokeStyle = sl.color;
      ctx.lineWidth = sl.weaponId === 'katana' ? 5 : 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, sl.range * (0.78 + t * 0.16), Math.min(startA, endA), Math.max(startA, endA));
      ctx.stroke();
      ctx.restore();
    }

    // Crisp dynamic AK-47 muzzle flash right at barrel tip!
    if (p.muzzleTimer > 0) {
      const mx = p.x + Math.cos(p.aimAngle) * (PLAYER_CFG.MUZZLE_OFFSET + 4);
      const my = p.y - 12 + Math.sin(p.aimAngle) * (PLAYER_CFG.MUZZLE_OFFSET + 4);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(p.muzzleAngle);
      // Outer orange/cyan star glow
      ctx.fillStyle = p.buffs.piercing > 0 ? 'rgba(34, 211, 238, 0.85)' : 'rgba(251, 146, 60, 0.88)';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(5, 7);
      ctx.lineTo(9, 13);
      ctx.lineTo(0, 5);
      ctx.lineTo(-6, 8);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, -8);
      ctx.lineTo(0, -5);
      ctx.lineTo(9, -13);
      ctx.lineTo(5, -7);
      ctx.closePath();
      ctx.fill();
      // White-hot inner flash
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(6, 0, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // In-world visual reload progress arc directly above the player!
    if (p.reloading) {
      const prog = 1 - Math.max(0, p.reloadTimer / PLAYER_CFG.RELOAD_TIME);
      const rx = p.x;
      const ry = p.y - 52;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 15, 28, 0.82)';
      ctx.fillRect(rx - 22, ry - 4, 44, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(rx - 20, ry - 2, 40 * prog, 4);
      ctx.restore();
    }
  }

  _drawBullets(ctx, bullets) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < bullets.items.length; i++) {
      const b = bullets.items[i];
      if (!b.active) continue;
      const isPierce = b.pierce > 0;
      const tailLen = isPierce ? 34 : 24;
      const tx = b.x - Math.cos(b.angle) * tailLen;
      const ty = b.y - Math.sin(b.angle) * tailLen;

      // Glowing outer tracer
      ctx.strokeStyle = isPierce ? 'rgba(34, 211, 238, 0.72)' : (b.overdrive ? 'rgba(255, 130, 20, 0.75)' : 'rgba(251, 191, 36, 0.65)');
      ctx.lineWidth = isPierce ? 6 : 4.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // White-hot core slug
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(b.x - Math.cos(b.angle) * 10, b.y - Math.sin(b.angle) * 10);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    for (let i = 0; i < particles.items.length; i++) {
      const p = particles.items[i];
      if (!p.active || p.kind === 'ring') continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.kind === 'debris') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.6;
        const w = p.size * 1.6;
        const h = p.size * 0.9;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawComicFX(ctx, comics) {
    if (!comics) return;
    for (let i = 0; i < comics.items.length; i++) {
      const fx = comics.items[i];
      if (!fx.active) continue;
      drawComicBurst(ctx, fx, fx.x, fx.y, 1.0);
    }
  }

  _drawFloatingText(ctx, texts) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < texts.items.length; i++) {
      const t = texts.items[i];
      if (!t.active) continue;
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${t.size}px system-ui, -apple-system, sans-serif`;
      ctx.strokeStyle = 'rgba(8, 11, 20, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  _drawOffscreenIndicators(ctx, enemies, camera) {
    const hw = this.width * 0.5;
    const hh = this.height * 0.5;
    const margin = 34;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const sx = e.x - camera.x + hw;
      const sy = e.y - camera.y + hh;
      if (sx >= 10 && sx <= this.width - 10 && sy >= 10 && sy <= this.height - 10) continue;
      // Show indicators for Boss always, plus closest few offscreen threats
      if (!e.cfg.isBoss && i > 6) continue;

      const ang = Math.atan2(sy - hh, sx - hw);
      const ix = Math.max(margin, Math.min(this.width - margin, hw + Math.cos(ang) * (hw - margin)));
      const iy = Math.max(margin + 46, Math.min(this.height - margin - 46, hh + Math.sin(ang) * (hh - margin)));

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = e.cfg.isBoss ? '#f59e0b' : 'rgba(244, 63, 94, 0.78)';
      ctx.beginPath();
      const s = e.cfg.isBoss ? 12 : 7;
      ctx.moveTo(s, 0);
      ctx.lineTo(-s * 0.8, -s * 0.7);
      ctx.lineTo(-s * 0.8, s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawDamageVignette(ctx, intensity) {
    const grad = ctx.createRadialGradient(
      this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.28,
      this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.72
    );
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(1, `rgba(220, 38, 38, ${0.46 * intensity})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawTouchJoysticks(ctx, input) {
    const drawJoy = (joy, color) => {
      if (joy.id === null) return;
      ctx.save();
      // Outer base ring
      ctx.beginPath();
      ctx.arc(joy.originX, joy.originY, input.maxJoyRadius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = color;
      ctx.stroke();

      // Inner thumb knob
      ctx.beginPath();
      ctx.arc(joy.x, joy.y, 24, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    };

    drawJoy(input.leftJoy, 'rgba(56, 189, 248, 0.75)');
    drawJoy(input.rightJoy, 'rgba(251, 146, 60, 0.80)');
  }
}
