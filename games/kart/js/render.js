/* Neon Kart — performant Canvas 2D renderer with pre-rendered assets */
import { WORLD, POWERUPS } from './config.js';

const QUALITY_SCALE = { low:0.4, high:0.65 };

function makeKartSprite(color) {
  const c = document.createElement('canvas'); c.width = 52; c.height = 68;
  const x = c.getContext('2d');
  /* ground shadow */
  x.fillStyle = 'rgba(0,0,0,.42)';
  x.beginPath(); x.ellipse(26, 54, 19, 7, 0, 0, Math.PI * 2); x.fill();
  /* 4 chunky racing tires with rims */
  const wheel = (wx, wy, ww, wh) => {
    x.fillStyle = '#111622';
    x.beginPath(); x.roundRect(wx, wy, ww, wh, 3); x.fill();
    x.fillStyle = '#3c4966';
    x.fillRect(wx + 2, wy + 3, ww - 4, wh - 6);
  };
  wheel(5, 13, 9, 17); wheel(38, 13, 9, 17);
  wheel(4, 39, 10, 19); wheel(38, 39, 10, 19);
  /* rear spoiler wing */
  x.fillStyle = '#101828';
  x.fillRect(10, 52, 32, 6);
  x.fillStyle = color;
  x.fillRect(11, 53, 30, 3);
  /* sculpted kart body + sidepods */
  const g = x.createLinearGradient(0, 7, 0, 54);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.26, color); g.addColorStop(1, '#121b2e');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(26, 5); x.lineTo(35, 16); x.lineTo(39, 32); x.lineTo(36, 50);
  x.lineTo(16, 50); x.lineTo(13, 32); x.lineTo(17, 16);
  x.closePath(); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.stroke();
  /* cockpit + driver helmet */
  x.fillStyle = '#090f1e';
  x.beginPath(); x.ellipse(26, 33, 8, 10, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f8fafc';
  x.beginPath(); x.arc(26, 32, 6.2, 0, Math.PI * 2); x.fill();
  x.fillStyle = color;
  x.fillRect(22, 27, 8, 3);
  x.fillStyle = '#00d4ff';
  x.beginPath(); x.ellipse(26, 30.5, 4.5, 2.2, 0, 0, Math.PI * 2); x.fill();
  /* headlights & taillights */
  x.fillStyle = '#ffffff'; x.fillRect(17, 9, 5, 3.5); x.fillRect(30, 9, 5, 3.5);
  x.fillStyle = '#ff4d5e'; x.fillRect(17, 48, 5, 3); x.fillRect(30, 48, 5, 3);
  return c;
}

export class Renderer {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha:false });
    this.quality = quality;
    this.dpr = 1;
    this.camera = { x:800, y:600, zoom:0.62 };
    this.sprites = new Map();
    this.trackCanvas = null;
    this.trackKey = null;
    this.miniCanvas = null;
    this.particles = Array.from({ length:140 }, () => ({ active:false, x:0, y:0, vx:0, vy:0, life:0, max:1, size:3, color:'#fff' }));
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
  sprite(color) {
    if (!this.sprites.has(color)) this.sprites.set(color, makeKartSprite(color));
    return this.sprites.get(color);
  }
  buildTrack(track) {
    if (this.trackKey === track.def.id) return;
    this.trackKey = track.def.id;
    const scale = QUALITY_SCALE[this.quality] || 0.65;
    const c = document.createElement('canvas');
    c.width = Math.round(WORLD.w * scale); c.height = Math.round(WORLD.h * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    x.fillStyle = track.def.ground; x.fillRect(0, 0, WORLD.w, WORLD.h);
    /* theme scenery & subtle ground texture */
    const theme = track.def.theme || 'grass';
    for (let i = 0; i < 160; i++) {
      const px = (i * 193 + 47) % WORLD.w, py = (i * 317 + 83) % WORLD.h;
      if (track.isRoad(px, py)) continue;
      if (theme === 'grass') {
        x.fillStyle = i % 3 === 0 ? 'rgba(94,240,168,.12)' : 'rgba(10,25,14,.35)';
        x.beginPath(); x.arc(px, py, 6 + (i % 8), 0, Math.PI * 2); x.fill();
      } else if (theme === 'desert') {
        x.fillStyle = i % 4 === 0 ? 'rgba(255,209,102,.12)' : 'rgba(40,22,8,.28)';
        x.beginPath(); x.ellipse(px, py, 14, 6, (i % 5) * 0.4, 0, Math.PI * 2); x.fill();
      } else if (theme === 'night' || theme === 'city') {
        x.fillStyle = i % 2 ? 'rgba(0,212,255,.08)' : 'rgba(178,141,255,.08)';
        x.fillRect(px, py, 14 + (i % 12), 14 + (i % 10));
      } else if (theme === 'ice') {
        x.fillStyle = 'rgba(200,240,255,.14)';
        x.beginPath(); x.moveTo(px, py - 8); x.lineTo(px + 8, py + 6); x.lineTo(px - 8, py + 6); x.closePath(); x.fill();
      } else {
        x.fillStyle = i % 3 === 0 ? 'rgba(255,93,108,.14)' : 'rgba(0,0,0,.25)';
        x.fillRect(px, py, 16, 4);
      }
    }
    x.lineCap = 'round'; x.lineJoin = 'round';
    const tracePath = () => {
      x.beginPath();
      track.points.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y));
      x.closePath();
    };
    /* outer shadow */
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = track.width + 34;
    tracePath(); x.stroke();
    /* Mario-Kart style red & white racing curbs */
    x.strokeStyle = '#ffffff'; x.lineWidth = track.width + 18;
    tracePath(); x.stroke();
    x.strokeStyle = theme === 'night' || theme === 'city' ? '#00d4ff' : '#ff3d5a';
    x.lineWidth = track.width + 18;
    x.setLineDash([22, 22]); tracePath(); x.stroke(); x.setLineDash([]);
    /* road surface */
    x.strokeStyle = track.def.road; x.lineWidth = track.width;
    tracePath(); x.stroke();
    /* center dashed racing line */
    x.strokeStyle = 'rgba(255,255,255,.26)'; x.lineWidth = 3;
    x.setLineDash([24, 28]); tracePath(); x.stroke(); x.setLineDash([]);
    /* checkered start/finish line + gantry posts */
    const s = track.pointAt(0);
    x.save(); x.translate(s.x, s.y); x.rotate(s.angle);
    const halfW = track.width / 2;
    const cell = 10;
    const rows = Math.ceil(track.width / cell);
    for (let r = 0; r < rows; r++) {
      for (let col = -1; col <= 1; col++) {
        x.fillStyle = (r + col) % 2 ? '#0d1220' : '#ffffff';
        x.fillRect(col * cell, -halfW + r * cell, cell, Math.min(cell, halfW - (-halfW + r * cell)));
      }
    }
    x.fillStyle = '#00d4ff';
    x.fillRect(-6, -halfW - 10, 12, 8);
    x.fillRect(-6, halfW + 2, 12, 8);
    x.restore();
    this.trackCanvas = c;

    const m = document.createElement('canvas'); m.width = 150; m.height = 112;
    const mx = m.getContext('2d');
    mx.scale(150 / WORLD.w, 112 / WORLD.h);
    mx.lineCap = 'round'; mx.lineJoin = 'round';
    mx.strokeStyle = 'rgba(0,0,0,.45)'; mx.lineWidth = 48;
    mx.beginPath();
    track.points.forEach((p, i) => i ? mx.lineTo(p.x, p.y) : mx.moveTo(p.x, p.y));
    mx.closePath(); mx.stroke();
    mx.strokeStyle = 'rgba(255,255,255,.7)'; mx.lineWidth = 32;
    mx.stroke();
    mx.fillStyle = '#ff3d5a';
    mx.beginPath(); mx.arc(s.x, s.y, 26, 0, Math.PI * 2); mx.fill();
    this.miniCanvas = m;
  }
  emit(x, y, color, count = 4, power = 1) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.pIndex++ % this.particles.length];
      const a = Math.random() * 7;
      p.active = true; p.x = x; p.y = y;
      p.vx = Math.cos(a) * (20 + Math.random() * 60) * power;
      p.vy = Math.sin(a) * (20 + Math.random() * 60) * power;
      p.max = p.life = 0.28 + Math.random() * 0.35;
      p.size = 2 + Math.random() * 3; p.color = color;
    }
  }
  drawRace(race, player, dt) {
    const track = race.track;
    this.buildTrack(track);
    const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = track.def.ground; ctx.fillRect(0, 0, w, h);

    const cam = this.camera;
    const targetZoom = 0.54 + Math.min(0.12, player.speed * 0.006);
    cam.x += (player.x - cam.x) * Math.min(1, dt * 7);
    cam.y += (player.y - cam.y) * Math.min(1, dt * 7);
    cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 3);
    const scale = cam.zoom * this.dpr;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-player.angle - Math.PI / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cam.x, -cam.y);

    if (this.trackCanvas) ctx.drawImage(this.trackCanvas, 0, 0, WORLD.w, WORLD.h);

    const nowSec = performance.now() * 0.001;
    /* Boost Pads (>>>) */
    (race.boostPads || []).forEach(pad => {
      ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
      ctx.fillStyle = 'rgba(0, 20, 40, .55)';
      ctx.beginPath(); ctx.roundRect(-22, -14, 44, 28, 6); ctx.fill();
      for (let i = -1; i <= 1; i++) {
        const pulse = ((nowSec * 5 - i * 0.35) % 1 + 1) % 1;
        ctx.strokeStyle = pulse > 0.5 ? '#5ef0a8' : '#00d4ff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(i * 11 - 4, -8); ctx.lineTo(i * 11 + 4, 0); ctx.lineTo(i * 11 - 4, 8);
        ctx.stroke();
      }
      ctx.restore();
    });

    /* Hazards (Banana / Oil) */
    race.oils.forEach(o => {
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = 'rgba(15,15,24,.82)';
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 13, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '16px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🍌', 0, 1);
      ctx.restore();
    });

    /* Mario-Kart ? Item Boxes */
    race.powerups.forEach((p, idx) => {
      if (p.cooldown > 0) return;
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.rotate(nowSec * 1.8 + idx);
      const bob = 1 + Math.sin(nowSec * 4 + idx) * 0.08;
      ctx.scale(bob, bob);
      const hue = (nowSec * 90 + idx * 55) % 360;
      ctx.fillStyle = `hsla(${hue}, 90%, 62%, 0.28)`;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `hsl(${hue}, 85%, 56%)`;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-13, -13, 26, 26, 6); ctx.fill(); ctx.stroke();
      ctx.rotate(-(nowSec * 1.8 + idx));
      ctx.fillStyle = '#081020'; ctx.font = '900 17px Inter,system-ui';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    });

    /* Homing Bolts / Rockets */
    (race.projectiles || []).forEach(pr => {
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.angle);
      ctx.fillStyle = 'rgba(255,93,108,.35)';
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff3d5a';
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -6); ctx.lineTo(-5, 0); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(-7, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    const ghost = race.currentGhost;
    if (ghost) {
      ctx.globalAlpha = 0.35;
      ctx.save(); ctx.translate(ghost.x, ghost.y); ctx.rotate(ghost.angle + Math.PI / 2);
      ctx.drawImage(this.sprite('#ffffff'), -26, -34, 52, 68);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    race.racers.forEach(r => {
      if (r.eliminated) return;
      ctx.save(); ctx.translate(r.x, r.y);
      ctx.rotate(r.angle + Math.PI / 2 + (r.oil > 0 ? Math.sin(r.spin || 0) * 0.55 : 0));
      if (r.shield > 0) {
        const hue = (nowSec * 240) % 360;
        ctx.strokeStyle = `hsla(${hue}, 95%, 65%, .9)`; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, 31, 0, Math.PI * 2); ctx.stroke();
      }
      if (r.boost > 0 || r.nitroOn) {
        ctx.fillStyle = r.nitroOn ? '#ff9d3d' : '#5ef0a8';
        ctx.beginPath(); ctx.moveTo(-7, 28); ctx.lineTo(0, 50 + Math.random() * 14); ctx.lineTo(7, 28); ctx.fill();
      }
      if (r.drift && r.driftCharge > 0.05) {
        const sparkCol = r.driftCharge > 0.75 ? '#ff4dff' : (r.driftCharge > 0.32 ? '#ff9d3d' : '#00d4ff');
        ctx.fillStyle = sparkCol;
        for (const sx of [-16, 16]) {
          ctx.beginPath();
          ctx.arc(sx + (Math.random() - 0.5) * 6, 26 + Math.random() * 8, 3 + r.driftCharge * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (r.freeze > 0) {
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = '#7be3ff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.drawImage(this.sprite(r.kart.color), -26, -34, 52, 68);
      ctx.globalAlpha = 1;
      ctx.restore();
    });

    this.particles.forEach(p => {
      if (!p.active) return;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    /* Speed lines overlay when boosting / nitro */
    if (player.boost > 0 || player.nitroOn || player.speed > player.kart.speed * 1.15) {
      ctx.save();
      ctx.strokeStyle = player.nitroOn ? 'rgba(255,157,61,.28)' : 'rgba(0,212,255,.24)';
      ctx.lineWidth = 2 * this.dpr;
      const cx = w / 2, cy = h / 2, r0 = Math.min(w, h) * 0.38, r1 = Math.max(w, h) * 0.75;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + (nowSec * 7 % 1) * 0.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
  }
  drawMini(ctx, x, y, w, h, race) {
    if (!this.miniCanvas) return;
    ctx.clearRect(x, y, w, h);
    ctx.drawImage(this.miniCanvas, x, y, w, h);
    const sx = w / WORLD.w, sy = h / WORLD.h;
    race.racers.forEach(r => {
      if (r.eliminated) return;
      const rx = x + r.x * sx, ry = y + r.y * sy;
      ctx.fillStyle = r.id === 'player' ? '#ffffff' : r.kart.color;
      ctx.beginPath(); ctx.arc(rx, ry, r.id === 'player' ? 4.5 : 2.8, 0, Math.PI * 2); ctx.fill();
      if (r.id === 'player') {
        ctx.strokeStyle = '#00d4ff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    });
  }
}
