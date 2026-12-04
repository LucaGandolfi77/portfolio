/* Mystic Quest — cozy twilight renderer, pre-rendered layers, soft particle pool */
import { WORLD, REALMS } from './config.js';

function drawSoftGlow(ctx, x, y, r, color, alpha = 0.3) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function buildBackground(def) {
  const c = document.createElement('canvas');
  c.width = WORLD.w;
  c.height = WORLD.h;
  const x = c.getContext('2d');

  // Rich twilight sky gradient with warm horizon
  const sky = x.createLinearGradient(0, 0, 0, WORLD.h * 0.78);
  sky.addColorStop(0, def.sky[0]);
  sky.addColorStop(0.68, def.sky[1]);
  sky.addColorStop(1, def.ground);
  x.fillStyle = sky;
  x.fillRect(0, 0, WORLD.w, WORLD.h);

  let seed = def.id.length * 7919 + def.id.charCodeAt(0) * 31;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  // Soft pastel moon / celestial halo
  const mx = WORLD.w * (0.24 + rnd() * 0.52);
  const my = WORLD.h * (0.14 + rnd() * 0.08);
  drawSoftGlow(x, mx, my, 96, def.accent, 0.2);
  drawSoftGlow(x, mx, my, 48, '#fff4dc', 0.35);
  x.fillStyle = 'rgba(255, 246, 224, 0.85)';
  x.beginPath();
  x.arc(mx, my, 16, 0, Math.PI * 2);
  x.fill();

  // Soft background stars
  for (let i = 0; i < 65; i++) {
    const px = rnd() * WORLD.w;
    const py = rnd() * WORLD.h * 0.52;
    const r = 0.6 + rnd() * 1.4;
    x.globalAlpha = 0.18 + rnd() * 0.55;
    x.fillStyle = rnd() > 0.3 ? '#fff7e8' : def.accent;
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;

  // Smooth rolling hills (3 atmospheric layers)
  for (let layer = 0; layer < 3; layer++) {
    const base = WORLD.h * (0.44 + layer * 0.11);
    const amp = 16 + layer * 7;
    const freq = 58 + layer * 26;
    x.fillStyle = layer === 0 ? 'rgba(20, 14, 42, 0.18)'
      : layer === 1 ? 'rgba(18, 12, 38, 0.28)'
      : 'rgba(14, 10, 30, 0.38)';
    x.beginPath();
    x.moveTo(0, WORLD.h);
    let prevX = 0;
    let prevY = base + Math.sin(layer * 1.7) * amp;
    x.lineTo(prevX, prevY);
    for (let px = 30; px <= WORLD.w + 30; px += 30) {
      const py = base + Math.sin(px / freq + layer * 1.9) * amp + Math.cos(px / (freq * 0.6) + layer) * (amp * 0.35);
      const midX = (prevX + px) / 2;
      const midY = (prevY + py) / 2;
      x.quadraticCurveTo(prevX, prevY, midX, midY);
      prevX = px;
      prevY = py;
    }
    x.lineTo(WORLD.w, WORLD.h);
    x.closePath();
    x.fill();
  }

  // Soft ground plane with horizon blend
  const groundTop = WORLD.h * 0.7;
  const gGrad = x.createLinearGradient(0, groundTop - 18, 0, WORLD.h);
  gGrad.addColorStop(0, 'rgba(0,0,0,0)');
  gGrad.addColorStop(0.14, def.ground);
  gGrad.addColorStop(1, '#0d091a');
  x.fillStyle = gGrad;
  x.fillRect(0, groundTop - 18, WORLD.w, WORLD.h - groundTop + 18);

  // Subtle cozy ground blades & glowing dew specks
  for (let i = 0; i < 48; i++) {
    const gx = rnd() * WORLD.w;
    const gy = groundTop + 12 + rnd() * (WORLD.h - groundTop - 20);
    x.globalAlpha = 0.08 + rnd() * 0.12;
    x.fillStyle = rnd() > 0.7 ? def.accent : '#ffffff';
    x.beginPath();
    x.ellipse(gx, gy, 2.5 + rnd() * 3, 1, 0, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  return c;
}

export class Renderer {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.quality = quality;
    this.bg = new Map();
    this.view = { scale: 1, ox: 0, oy: 0 };
    this.particles = Array.from({ length: 120 }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#fff'
    }));
    this.pIndex = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, this.quality === 'low' ? 1.25 : 2);
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
  }

  screenToWorld(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const cssW = r.width, cssH = r.height;
    const scale = Math.min(cssW / WORLD.w, cssH / WORLD.h);
    const ox = (cssW - WORLD.w * scale) / 2, oy = (cssH - WORLD.h * scale) / 2;
    return { x: (clientX - r.left - ox) / scale, y: (clientY - r.top - oy) / scale };
  }

  background(def) {
    if (!this.bg.has(def.id)) this.bg.set(def.id, buildBackground(def));
    return this.bg.get(def.id);
  }

  emit(x, y, color, count = 6, speed = 34) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.pIndex++ % this.particles.length];
      const a = Math.random() * Math.PI * 2;
      const sp = 8 + Math.random() * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp - 10;
      p.max = p.life = 0.5 + Math.random() * 0.7;
      p.size = 1.6 + Math.random() * 2.8;
      p.color = color;
    }
  }

  draw(g) {
    const ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height;
    const cssScale = Math.min(cw / WORLD.w, ch / WORLD.h);
    const ox = (cw - WORLD.w * cssScale) / 2, oy = (ch - WORLD.h * cssScale) / 2;
    const motion = g.reducedMotion ? 0.15 : 1;
    const t = g.time;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0c091d';
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(cssScale, cssScale);
    ctx.beginPath();
    ctx.rect(0, 0, WORLD.w, WORLD.h);
    ctx.clip();

    const def = REALMS[g.realm];
    ctx.drawImage(this.background(def), 0, 0);

    // Parallax offset from player position
    const px = ((g.player.x - WORLD.w / 2) / WORLD.w) * 12 * motion;
    const py = ((g.player.y - WORLD.h / 2) / WORLD.h) * 8 * motion;

    // Gentle drifting twilight mist bands
    for (let m = 0; m < 2; m++) {
      const my = WORLD.h * (0.62 + m * 0.14) + Math.sin(t * 0.4 * motion + m * 2) * 6;
      const mist = ctx.createLinearGradient(0, my - 22, 0, my + 22);
      mist.addColorStop(0, 'rgba(255, 245, 232, 0)');
      mist.addColorStop(0.5, 'rgba(255, 245, 232, 0.05)');
      mist.addColorStop(1, 'rgba(255, 245, 232, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, my - 22, WORLD.w, 44);
    }

    // Soft glowing fireflies
    const fireflyCount = this.quality === 'low' ? 8 : 14;
    for (let i = 0; i < fireflyCount; i++) {
      const fx = ((i * 73 + t * (6 + (i % 3) * 2) * motion + Math.sin(t * 0.8 + i) * 14) % (WORLD.w + 40)) - 20 - px;
      const fy = 80 + ((i * 61 + Math.cos(t * 0.7 + i * 1.3) * 18) % 440) - py;
      const glow = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.8 * motion + i * 2.1));
      drawSoftGlow(ctx, fx, fy, 10, def.accent, glow);
      ctx.globalAlpha = glow * 2.2;
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Collectible stars with warm lantern aura
    const layout = g.layout;
    layout.stars.forEach((s, i) => {
      if (g.state.stars[g.realm][i]) return;
      const bob = Math.sin(t * 1.6 * motion + s.phase) * 2.5;
      const pulse = 1 + Math.sin(t * 2.4 * motion + s.phase) * 0.12;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.scale(pulse, pulse);
      drawSoftGlow(ctx, 0, 0, 24, '#ffe9a3', 0.34);
      ctx.fillStyle = '#fff0b3';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? 4.5 : 11;
        const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
        k ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Shy spirit waiting to be calmed
    if (g.spiritReady && !g.state.spirits[g.realm]) {
      const s = layout.spirit;
      const bob = Math.sin(t * 1.5 * motion) * 4;
      const sy = s.y + bob;

      // Calming harmonic beam & aura when lantern is charging
      if (g.charge > 0.02) {
        const beamAlpha = 0.12 + g.charge * 0.25;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 226, 158, ${beamAlpha})`;
        ctx.lineWidth = 2 + g.charge * 4;
        ctx.beginPath();
        ctx.moveTo(g.player.x + 12, g.player.y - 4);
        ctx.quadraticCurveTo((g.player.x + s.x) / 2, (g.player.y + sy) / 2 - 18, s.x, sy);
        ctx.stroke();

        // Expanding soothing ring around spirit
        ctx.strokeStyle = def.accent;
        ctx.globalAlpha = 0.25 + g.charge * 0.4;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, sy, 26 + g.charge * 22 + Math.sin(t * 4) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(s.x, sy);
      const pulse = 1 + Math.sin(t * 1.8 * motion) * 0.08;
      ctx.scale(pulse, pulse);
      drawSoftGlow(ctx, 0, 0, 38, def.accent, 0.34);
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 245, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-3, -4, 6, 8, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Calm, gentle eyes
      ctx.strokeStyle = '#1b1530';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-5, -2, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5, -2, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Realm portal once spirit is freed
    if (g.state.spirits[g.realm] && g.realm < REALMS.length - 1) {
      const pt = layout.portal;
      drawSoftGlow(ctx, pt.x, pt.y, 38, def.accent, 0.28 + 0.1 * Math.sin(t * 2));
      ctx.save();
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, 20, 26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 248, 232, 0.85)';
      ctx.font = '14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('↑', pt.x, pt.y + 5);
      ctx.restore();
    }

    // Luma + warm cozy lantern aura
    const p = g.player;
    const walkBob = p.moving ? Math.sin(t * 9 * motion) * 1.6 : Math.sin(t * 2 * motion) * 0.8;
    ctx.save();
    ctx.translate(p.x, p.y + walkBob);

    // Ambient lantern aura (always warm, expands smoothly when held)
    const auraR = g.lantern ? 64 + Math.sin(t * 5 * motion) * 5 : 34 + Math.sin(t * 2.2 * motion) * 2;
    drawSoftGlow(ctx, 10, -4, auraR, '#ffd88a', g.lantern ? 0.34 : 0.16);
    if (g.lantern) {
      ctx.strokeStyle = 'rgba(255, 224, 158, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(10, -4, auraR * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft ground shadow
    ctx.fillStyle = 'rgba(8, 5, 18, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cozy cloak & face
    ctx.fillStyle = '#c88c66';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbe3c4';
    ctx.beginPath();
    ctx.arc(0, 3.5, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1530';
    ctx.beginPath();
    ctx.arc(-3.5, -1.5, 1.8, 0, Math.PI * 2);
    ctx.arc(3.5, -1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Handheld warm lantern
    drawSoftGlow(ctx, 13, -5, 12, '#ffbe55', g.lantern ? 0.65 : 0.35);
    ctx.fillStyle = '#ffcb6b';
    ctx.beginPath();
    ctx.arc(13, -5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7df';
    ctx.beginPath();
    ctx.arc(13, -5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft glowing particles
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      const alpha = Math.max(0, pt.life / pt.max);
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.6 + 0.4 * alpha), 0, Math.PI * 2);
      ctx.fill();
      pt.x += pt.vx * g.dt;
      pt.y += pt.vy * g.dt;
      pt.vy -= 6 * g.dt;
      pt.life -= g.dt;
      if (pt.life <= 0) pt.active = false;
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
