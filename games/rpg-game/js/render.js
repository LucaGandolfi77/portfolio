/* RPG Adventure — canvas renderer: Blender art with procedural fallbacks */
import { WORLD, PALETTE } from './config.js';
import { rng } from './core/entities.js';

const TAU = Math.PI * 2;

const SPRITES = {
  player: 'assets/player.webp',
  slime: 'assets/slime.webp',
  boar: 'assets/boar.webp',
  scorpion: 'assets/scorpion.webp',
  bandit: 'assets/bandit.webp',
  sentry: 'assets/sentry.webp',
  wraith: 'assets/wraith.webp',
  'npc-elder': 'assets/npc-elder.webp',
  'npc-merchant': 'assets/npc-merchant.webp',
  'npc-cartographer': 'assets/npc-cartographer.webp'
};

const BACKDROPS = {
  grove: 'assets/bg-grove.webp',
  dunes: 'assets/bg-dunes.webp',
  crypt: 'assets/bg-crypt.webp'
};

/* Tight content box of a sprite, so padding never offsets the anchor. */
function measureAlpha(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
  for (let y = 0; y < c.height; y++) {
    for (let xx = 0; xx < c.width; xx++) {
      if (d[(y * c.width + xx) * 4 + 3] > 8) {
        if (xx < minX) minX = xx;
        if (xx > maxX) maxX = xx;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: c.width, h: c.height };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.images = {};
    this.meta = {};
    this.backdrops = {};
    this.zoneId = null;
    this.decor = new Map();
    this.resize();
    addEventListener('resize', () => this.resize());
    for (const [key, src] of Object.entries(SPRITES)) this.loadSprite(key, src);
  }

  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
  }

  /* Backdrops are 1.5x the world and loaded per zone to keep memory low. */
  setZone(id) {
    this.zoneId = id;
    if (this.backdrops[id] || !BACKDROPS[id]) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { this.backdrops[id] = img; };
    img.src = BACKDROPS[id];
  }

  loadSprite(key, src) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { this.images[key] = img; this.meta[key] = measureAlpha(img); };
    img.src = src;
  }

  decorFor(zone) {
    if (!this.decor.has(zone.id)) {
      const r = rng(zone.id.length * 97 + 7);
      const items = [];
      for (let i = 0; i < 26; i++) {
        items.push({ x: r() * WORLD.width, y: r() * WORLD.height, s: 8 + r() * 16, kind: r() > 0.5 ? 'tree' : 'rock' });
      }
      this.decor.set(zone.id, items);
    }
    return this.decor.get(zone.id);
  }

  /* Draw a sprite with its content bottom at y and a target content height. */
  sprite(key, x, y, targetH, opts = {}) {
    const img = this.images[key], mt = this.meta[key];
    if (!img || !mt) return false;
    const s = targetH / mt.h;
    const w = mt.w * s, h = mt.h * s;
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    if (opts.flip) ctx.scale(-1, 1);
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    ctx.drawImage(img, mt.x, mt.y, mt.w, mt.h, -w / 2, -h, w, h);
    ctx.restore();
    return true;
  }

  draw(g) {
    const { ctx } = this;
    const w = this.canvas.width, h = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = g.zone.sky;
    ctx.fillRect(0, 0, w, h);
    const scale = Math.min(w / WORLD.width, h / WORLD.height);
    const ox = (w - WORLD.width * scale) / 2, oy = (h - WORLD.height * scale) / 2;
    const shake = g.shake || 0;
    const sx = shake > 0 ? Math.sin(g.time * 91) * shake * 22 : 0;
    const sy = shake > 0 ? Math.cos(g.time * 77) * shake * 14 : 0;
    ctx.setTransform(scale, 0, 0, scale, ox + sx * scale, oy + sy * scale);

    this.drawBackdrop(g);
    this.drawPortals(g);
    this.drawEntities(g);
    this.drawProjectiles(g);
    this.drawParticles(g);
    this.drawOverlay(g, w, h);
  }

  drawBackdrop(g) {
    const { ctx } = this;
    const bg = this.backdrops[g.zone.id];
    if (bg) {
      ctx.drawImage(bg, 0, 0, WORLD.width, WORLD.height);
      return;
    }
    const grd = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
    grd.addColorStop(0, g.zone.ground);
    grd.addColorStop(1, g.zone.sky);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.strokeStyle = g.zone.grid; ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.height); ctx.stroke(); }
    for (let y = 0; y <= WORLD.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.width, y); ctx.stroke(); }
    this.decorFor(g.zone).forEach(d => {
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = d.kind === 'tree' ? g.zone.accent : '#9aa6c0';
      if (d.kind === 'tree') {
        ctx.beginPath(); ctx.arc(d.x, d.y, d.s, 0, TAU); ctx.fill();
        ctx.fillRect(d.x - 1.5, d.y, 3, d.s * 0.7);
      } else {
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.s, d.s * 0.55, 0.4, 0, TAU); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  drawPortals(g) {
    const { ctx } = this;
    g.zone.portals.forEach(p => {
      const pulse = 1 + Math.sin(g.time * 3 + p.x) * 0.08;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pulse, pulse);
      const grd = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
      grd.addColorStop(0, g.zone.accent + '66');
      grd.addColorStop(1, g.zone.accent + '00');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.ellipse(0, 0, 34, 40, 0, 0, TAU); ctx.fill();
      ctx.shadowColor = g.zone.accent; ctx.shadowBlur = 20;
      ctx.strokeStyle = g.zone.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 20, 28, 0, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1.4;
      const a = g.time * 2.4;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const t = i / 17, r = 4 + t * 16, ang = a + t * 5;
        const x = Math.cos(ang) * r, y = Math.sin(ang) * r * 1.35;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    });
  }

  drawEntities(g) {
    const list = [];
    g.enemies.forEach(e => { if (e.alive) list.push({ k: 0, o: e, y: e.y }); });
    g.npcs.forEach(n => list.push({ k: 1, o: n, y: n.y }));
    list.push({ k: 2, o: g.player, y: g.player.y });
    list.sort((a, b) => a.y - b.y);
    list.forEach(item => {
      if (item.k === 0) this.drawEnemy(g, item.o);
      else if (item.k === 1) this.drawNpc(g, item.o);
      else this.drawPlayer(g);
    });
  }

  shadow(x, y, r, alpha = 0.32) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#04060c';
    ctx.beginPath(); ctx.ellipse(x, y + 8, r, r * 0.38, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawEnemy(g, e) {
    const { ctx } = this;
    const def = e.def;
    const k = e.elite ? 1.3 : 1;
    const h = Math.max(24, def.size * 2.5) * k;
    const bob = Math.sin(g.time * 5 + e.wander) * 1.2;
    this.shadow(e.x, e.y, def.size * 1.05 * k);
    const ok = this.sprite(def.id, e.x, e.y + 6 + bob, h, { alpha: e.hitFlash > 0 ? 0.6 : 1 });
    if (!ok) this.fallbackEnemy(g, e);

    if (e.elite) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,209,102,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 7, def.size * 1.25, def.size * 0.5, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('★', e.x, e.y + 6 - h - 8);
      ctx.restore();
    }

    if (e.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = 0.3 * (e.hitFlash / 0.14);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(e.x, e.y - h * 0.45, def.size * 0.9 * k, 0, TAU); ctx.fill();
      ctx.restore();
    }

    if (e.windup > 0) {
      const total = e.def.windup || 0.4;
      const t = 1 - e.windup / total;
      ctx.save();
      ctx.strokeStyle = `rgba(255,93,108,${0.4 + t * 0.5})`;
      ctx.lineWidth = 2 + t * 2;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 6, 16 + t * 16, 7 + t * 7, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ff5d6c';
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('!', e.x, e.y - h - 6);
      ctx.restore();
    }

    const bw = def.size * 1.7 * k;
    const top = e.y + 6 - h - 3;
    ctx.fillStyle = 'rgba(4,6,12,.75)';
    ctx.fillRect(e.x - bw / 2, top, bw, 4);
    ctx.fillStyle = '#ff5d6c';
    ctx.fillRect(e.x - bw / 2, top, bw * Math.max(0, e.hp / e.maxHp), 4);
  }

  fallbackEnemy(g, e) {
    const { ctx } = this;
    const def = e.def;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = def.color; ctx.shadowBlur = 16;
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(0, 0, def.size, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0a14';
    ctx.beginPath(); ctx.arc(-5, -2, 2.5, 0, TAU); ctx.arc(5, -2, 2.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawNpc(g, n) {
    const { ctx } = this;
    const bob = Math.sin(g.time * 2 + n.x * 0.05) * 1.4;
    this.shadow(n.x, n.y, 10, 0.28);
    const key = n.sprite || ('npc-' + n.id);
    const ok = this.sprite(key, n.x, n.y + 5 + bob, 46, {});
    if (!ok) {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.fillStyle = '#2c6bff'; ctx.shadowColor = '#3d8bff'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, -4, 4, 0, TAU); ctx.fill();
      ctx.fillRect(-6, 3, 12, 6);
      ctx.restore();
    }
    const near = g.player && Math.hypot(n.x - g.player.x, n.y - g.player.y) < 70;
    ctx.save();
    ctx.textAlign = 'center';
    if (near) {
      const bounce = Math.sin(g.time * 5) * 2;
      ctx.fillStyle = 'rgba(8,12,26,.82)';
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(n.x - 13, n.y - 62 + bounce, 26, 19, 6);
        ctx.fill();
      } else {
        ctx.fillRect(n.x - 13, n.y - 62 + bounce, 26, 19);
      }
      ctx.font = '12px system-ui';
      ctx.fillText('💬', n.x, n.y - 48 + bounce);
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px system-ui';
      ctx.fillText('!', n.x, n.y - 46 + Math.sin(g.time * 3) * 2);
    }
    ctx.fillStyle = 'rgba(225,238,255,.85)';
    ctx.font = '10px system-ui';
    ctx.fillText(n.name, n.x, n.y + 20);
    ctx.restore();
  }

  drawPlayer(g) {
    const { ctx } = this;
    const p = g.player;
    const attacking = g.attacking > 0;
    const lunge = attacking ? (g.attacking > 0.25 ? 6 : 3) : 0;
    const x = p.x + p.facing * lunge;
    const bob = Math.sin(g.time * 3) * 0.8;
    const alpha = g.invuln > 0 && Math.floor(g.time * 14) % 2 ? 0.45 : 1;
    this.shadow(x, p.y, 12, 0.34);
    const ok = this.sprite('player', x, p.y + 8 + bob, 56, { flip: p.facing < 0, alpha });
    if (!ok) {
      ctx.save();
      ctx.translate(x, p.y);
      ctx.fillStyle = '#0b2b3a';
      ctx.beginPath(); ctx.moveTo(-p.facing * 10, 0); ctx.lineTo(-p.facing * 22, 16); ctx.lineTo(-p.facing * 4, 10); ctx.fill();
      ctx.fillStyle = attacking ? '#ffe066' : '#3ee6ff';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#071320';
      ctx.beginPath(); ctx.arc(p.facing * 5, -3, 2.6, 0, TAU); ctx.fill();
      ctx.restore();
    }

    if (g.shield > 0) {
      ctx.save();
      ctx.strokeStyle = '#5aa9ff';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#5aa9ff';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(x, p.y - 18, 24 + Math.sin(g.time * 8) * 2, 30 + Math.sin(g.time * 8) * 2, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    if (attacking) {
      const t = Math.min(1, g.attacking / 0.5);
      const dir = p.facing;
      ctx.save();
      ctx.translate(x, p.y - 12);
      ctx.rotate(dir > 0 ? -0.6 + (1 - t) * 1.5 : Math.PI + 0.6 - (1 - t) * 1.5);
      ctx.strokeStyle = `rgba(255,240,150,${0.25 + t * 0.75})`;
      ctx.lineWidth = 2 + t * 4;
      ctx.beginPath(); ctx.arc(0, 0, 28 + (1 - t) * 12, -0.9, 0.9); ctx.stroke();
      ctx.restore();
    }
  }

  drawProjectiles(g) {
    const { ctx } = this;
    g.projectiles.forEach(p => {
      ctx.save();
      ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 20;
      const grd = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, (p.r || 7) * 1.8);
      grd.addColorStop(0, '#fff3c4');
      grd.addColorStop(0.45, p.color || '#ff6a2b');
      grd.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(p.x, p.y, (p.r || 7) * 1.8, 0, TAU); ctx.fill();
      ctx.restore();
    });
  }

  drawParticles(g) {
    const { ctx } = this;
    g.particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
    g.floaters.forEach(f => {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;
  }

  drawOverlay(g, w, h) {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    if (g.maxHp && g.hp / g.maxHp < 0.3) {
      const pulse = 0.16 + Math.sin(g.time * 6) * 0.05;
      const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.22, w / 2, h / 2, Math.max(w, h) * 0.7);
      rg.addColorStop(0, 'rgba(255,40,60,0)');
      rg.addColorStop(1, `rgba(255,40,60,${pulse})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
