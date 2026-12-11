/**
 * Syncro Roller Cup — 60fps Retina HiDPI Arena Rink Canvas Renderer
 * Composites real Blender 5.3 Cycles renders:
 * - Portrait varnished maple parquet arena (`rink_parquet.png`)
 * - 4 distinct 3D synchronized roller skater models + twizzle spin sprite
 * - Dynamic glowing formation choreography guide paths, wheel trails, spotlights,
 *   Push/Balance live diagnostic indicators, direct touch hit-testing, and celebratory FX!
 */

import { getFormationGuides } from './formations.js';

const IMAGE_PATHS = {
  rink:          './assets/renders/rink_parquet.png',
  skater_gold:   './assets/renders/skater_gold.png',
  skater_rose:   './assets/renders/skater_rose.png',
  skater_aqua:   './assets/renders/skater_aqua.png',
  skater_violet: './assets/renders/skater_violet.png',
  skater_spin:   './assets/renders/skater_spin.png',
};

export class RinkRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.images = {};
    this.loadedCount = 0;
    this.width = 360;
    this.height = 420;
    this.dpr = 1;
    this.rinkRect = { x: 0, y: 0, w: 360, h: 420, cx: 180, cy: 210, rx: 140, ry: 170 };
    this.trails = new Map(); // skaterId -> [{x,y}]
    this.time = 0;
    this._loadImages();
  }

  _loadImages() {
    for (const [key, src] of Object.entries(IMAGE_PATHS)) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images[key] = img;
        this.loadedCount += 1;
      };
      img.src = src;
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Compute fitted rink bounding box preserving parquet aspect nicely
    const padX = Math.max(8, this.width * 0.04);
    const padY = Math.max(6, this.height * 0.03);
    const availW = this.width - padX * 2;
    const availH = this.height - padY * 2;
    const targetAspect = 900 / 1080; // 0.8333 portrait rink
    let rw = availW;
    let rh = rw / targetAspect;
    if (rh > availH) {
      rh = availH;
      rw = rh * targetAspect;
    }
    const x = (this.width - rw) * 0.5;
    const y = (this.height - rh) * 0.5;
    this.rinkRect = {
      x,
      y,
      w: rw,
      h: rh,
      cx: x + rw * 0.5,
      cy: y + rh * 0.5,
      rx: rw * 0.37,
      ry: rh * 0.39,
    };
  }

  /** Map normalized rink coords [-1..1] to canvas pixels */
  toScreen(nx, ny) {
    return {
      x: this.rinkRect.cx + nx * this.rinkRect.rx,
      y: this.rinkRect.cy + ny * this.rinkRect.ry,
    };
  }

  /** Hit-test tap/click on canvas to find closest skater within generous iOS touch radius */
  hitTestSkater(clientX, clientY, skaters) {
    if (!skaters || !skaters.length) return null;
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best = null;
    let bestDist = 42; // generous 42px iOS touch target
    for (const s of skaters) {
      const pos = this.toScreen(s.x, s.y);
      const d = Math.hypot(pos.x - px, (pos.y - 8) - py);
      // Slight priority bonus if skater has an active Push/Balance alert!
      const eff = s.need ? d * 0.78 : d;
      if (eff < bestDist) {
        bestDist = eff;
        best = s;
      }
    }
    return best;
  }

  clearTrails() {
    this.trails.clear();
  }

  render(round, compTint = 'rgba(245, 185, 66, 0.08)', dt = 0.016) {
    this.time += dt;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const rr = this.rinkRect;

    // 1. Draw Blender-rendered varnished maple parquet competition rink
    const rinkImg = this.images.rink;
    if (rinkImg && rinkImg.complete && rinkImg.naturalWidth > 0) {
      ctx.save();
      this._roundRectPath(ctx, rr.x, rr.y, rr.w, rr.h, 22);
      ctx.clip();
      ctx.drawImage(rinkImg, rr.x, rr.y, rr.w, rr.h);
      // Venue atmosphere tint wash
      ctx.fillStyle = compTint;
      ctx.fillRect(rr.x, rr.y, rr.w, rr.h);
      ctx.restore();
    } else {
      // Fallback stylized wood floor while loading
      ctx.save();
      this._roundRectPath(ctx, rr.x, rr.y, rr.w, rr.h, 22);
      ctx.fillStyle = '#734222';
      ctx.fill();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Subtle moving overhead arena spotlight beams
    this._drawSpotlights(ctx, rr, round ? round.pulseActiveTimer > 0 : false);

    if (!round) return;

    // 2. Draw glowing choreography formation guide lines on the hardwood floor
    const guides = getFormationGuides(round.figure.id, round.skaters);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = round.pulseActiveTimer > 0
      ? 'rgba(255, 224, 102, 0.65)'
      : 'rgba(255, 240, 200, 0.24)';
    ctx.lineWidth = round.pulseActiveTimer > 0 ? 3.2 : 1.8;
    ctx.setLineDash([6, 6]);
    for (const poly of guides) {
      if (poly.length < 2) continue;
      ctx.beginPath();
      poly.forEach((pt, idx) => {
        const sp = this.toScreen(pt.x, pt.y);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
    }
    ctx.restore();

    // 3. Record & draw silky quad-wheel floor ribbons
    for (const s of round.skaters) {
      const sp = this.toScreen(s.x, s.y);
      let arr = this.trails.get(s.id);
      if (!arr) {
        arr = [];
        this.trails.set(s.id, arr);
      }
      arr.push({ x: sp.x, y: sp.y });
      if (arr.length > 10) arr.shift();

      if (arr.length > 2) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < arr.length; i++) {
          if (i === 0) ctx.moveTo(arr[i].x, arr[i].y);
          else ctx.lineTo(arr[i].x, arr[i].y);
        }
        ctx.strokeStyle = s.need === 'push'
          ? 'rgba(255, 166, 43, 0.55)'
          : s.need === 'balance'
            ? 'rgba(45, 224, 255, 0.55)'
            : round.pulseActiveTimer > 0
              ? 'rgba(255, 224, 102, 0.55)'
              : 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = s.need ? 3.2 : 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Sync Pulse expanding golden arena shockwave
    if (round.pulseActiveTimer > 0) {
      const waveT = (3.2 - round.pulseActiveTimer) % 1.1;
      const rad = waveT * rr.w * 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rr.cx, rr.cy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 224, 102, ${Math.max(0, 0.85 - waveT * 0.75)})`;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Depth-sort all 16 girls by Y so foreground skaters cleanly overlap background skaters
    const sorted = [...round.skaters].sort((a, b) => a.y - b.y);
    const spriteSize = Math.max(38, Math.min(58, rr.w * 0.145));

    for (const s of sorted) {
      this._drawSkater(ctx, s, spriteSize, s.id === round.selectedSkaterId, round.pulseActiveTimer > 0);
    }

    // 6. Draw Sparkle Particles
    for (const pt of round.particles) {
      const sp = this.toScreen(pt.x, pt.y);
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Draw Floating Score / Cue Popups
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of round.popups) {
      const sp = this.toScreen(pop.x, pop.y);
      const alpha = Math.min(1, pop.life / (pop.maxLife * 0.5));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '800 13px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(10, 7, 22, 0.88)';
      ctx.strokeText(pop.text, sp.x, sp.y - 24);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sp.x, sp.y - 24);
    }
    ctx.restore();
  }

  _drawSkater(ctx, s, size, isSelected, pulseActive) {
    const pos = this.toScreen(s.x, s.y);
    const ghost = this.toScreen(s.targetX, s.targetY);

    // If lagging (needs PUSH), draw subtle target ghost ring + dashed pull vector!
    if (s.need === 'push') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 178, 56, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(ghost.x, ghost.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Floor contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(12, 6, 22, 0.36)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 4, size * 0.28, size * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Selection or Active Need glowing ground halo!
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
    if (s.need) {
      const urgentFrac = Math.min(1, s.needTimer / s.needWindow);
      const col = s.need === 'push' ? '#ff9f1c' : '#22e3ff';
      const ringR = size * (0.34 + pulse * 0.08);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + 2, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Countdown urgency arc around skater feet!
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + 2, ringR + 4, -Math.PI * 0.5, -Math.PI * 0.5 + (1 - urgentFrac) * Math.PI * 2);
      ctx.strokeStyle = urgentFrac > 0.72 ? '#ff4d6d' : col;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else if (isSelected) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + 2, size * 0.34, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (pulseActive) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + 2, size * 0.32, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw Blender 3D Skater Sprite (sways visibly when off-balance, spins on twizzles!)
    const imgKey = s.spinning ? 'skater_spin' : s.sprite;
    const img = this.images[imgKey] || this.images.skater_gold;

    ctx.translate(pos.x, pos.y - size * 0.24);
    if (s.need === 'balance') {
      const tilt = Math.sin(s.wobblePhase * 1.15) * 0.28;
      ctx.rotate(tilt);
    } else if (s.spinning) {
      ctx.scale(Math.cos(this.time * 12) >= 0 ? 1 : -1, 1);
    } else if (Math.cos(s.angle) < -0.2) {
      // Gently mirror sprite horizontally when gliding left
      ctx.scale(-1, 1);
    }

    if (s.feedbackType === 'good' || s.feedbackType === 'pulse') {
      const popScale = 1 + 0.14 * (s.feedbackTimer / 0.85);
      ctx.scale(popScale, popScale);
    }

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -size * 0.5, -size * 0.52, size, size);
    } else {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Compact Bib Number chip right at her feet
    ctx.save();
    ctx.font = '700 9px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const badgeY = pos.y + 11;
    ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(13, 10, 28, 0.80)';
    this._roundRectPath(ctx, pos.x - 10, badgeY - 6, 20, 12, 5);
    ctx.fill();
    ctx.fillStyle = isSelected ? '#0d0a1c' : '#f4f2ff';
    ctx.fillText(s.num, pos.x, badgeY + 0.5);

    // Floating Unmistakable Need Pill above head (PUSH = Amber / BALANCE = Cyan)
    if (s.need) {
      const isPush = s.need === 'push';
      const pillW = 46;
      const pillH = 16;
      const py = pos.y - size * 0.72 - Math.sin(this.time * 9) * 2.5;
      ctx.fillStyle = isPush ? '#ff9f1c' : '#18d8f0';
      ctx.shadowColor = isPush ? 'rgba(255,159,28,0.85)' : 'rgba(24,216,240,0.85)';
      ctx.shadowBlur = 10;
      this._roundRectPath(ctx, pos.x - pillW * 0.5, py - pillH * 0.5, pillW, pillH, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0c0818';
      ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(isPush ? '⚡PUSH' : '⚖️BAL', pos.x, py + 0.5);
    }
    ctx.restore();
  }

  _drawSpotlights(ctx, rr, intense) {
    ctx.save();
    this._roundRectPath(ctx, rr.x, rr.y, rr.w, rr.h, 22);
    ctx.clip();
    const s1x = rr.cx + Math.sin(this.time * 0.7) * rr.w * 0.25;
    const s1y = rr.cy + Math.cos(this.time * 0.55) * rr.h * 0.25;
    const grad = ctx.createRadialGradient(s1x, s1y, 8, s1x, s1y, rr.w * 0.55);
    grad.addColorStop(0, intense ? 'rgba(255, 228, 120, 0.22)' : 'rgba(255, 240, 210, 0.11)');
    grad.addColorStop(1, 'rgba(255, 240, 210, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(rr.x, rr.y, rr.w, rr.h);
    ctx.restore();
  }

  _roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
