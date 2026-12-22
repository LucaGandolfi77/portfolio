/* Canvas renderer for the match. Reads sim state only; never mutates it.
 * Style "Gesso e neon": rooftop court at dusk, chalk lines, neon edges, round original figures. */

import { COURT, HOOPS, THREE_R, unitById, inOwnHalf } from '../sim/match.js';

const CH = COURT.h, MID = CH / 2;
export const TEAM_COLORS = [
  { ring: '#21d4c2', dark: '#0d6e65', shirt: '#7ff0e4', name: 'teal' },
  { ring: '#ff7a3d', dark: '#9c3b12', shirt: '#ffb38a', name: 'orange' }
];

export class CourtRenderer {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.fx = []; this.shake = 0; this.flash = 0; this.dpr = 1;
    this.skyline = Array.from({ length: 22 }, (_, i) => ({ w: 18 + ((i * 37) % 30), h: 20 + ((i * 53) % 60), lit: (i * 7) % 5 }));
    this.resize();
  }

  resize() {
    const r = this.c.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(200, r.width); this.H = Math.max(300, r.height);
    this.c.width = Math.round(this.W * this.dpr); this.c.height = Math.round(this.H * this.dpr);
    // court box keeps aspect; leave sky at the top
    const sky = Math.min(70, this.H * 0.09);
    const availH = this.H - sky - 10, availW = this.W - 16;
    const aspect = COURT.w / COURT.h;
    let ch = availH, cw = ch * aspect * 1.18;
    if (cw > availW) { cw = availW; ch = cw / (aspect * 1.18); }
    this.box = { x: (this.W - cw) / 2, y: sky + (availH - ch) / 2, w: cw, h: ch };
  }

  /* simple perspective: far end (y=28) narrower */
  project(x, y, z = 0) {
    const b = this.box; const depth = y / COURT.h; // 0 near, 1 far
    const s = 1 - depth * 0.2;
    const sx = b.x + b.w / 2 + (x - COURT.w / 2) / COURT.w * b.w * s;
    const sy = b.y + b.h * (1 - depth) - z * (b.h / COURT.h) * 0.9 * s;
    return { x: sx, y: sy, s: s * b.w / COURT.w };
  }

  toCourt(px, py) {
    const b = this.box;
    const depth = 1 - (py - b.y) / b.h;
    const s = 1 - depth * 0.2;
    const x = COURT.w / 2 + (px - b.x - b.w / 2) / (b.w * s) * COURT.w;
    return { x, y: depth * COURT.h };
  }

  addFx(kind, x, y, text, color) { this.fx.push({ kind, x, y, text, color, t: 0, life: kind === 'confetti' ? 1.2 : 1.1, seed: Math.random() }); }

  draw(m, ui = {}, dt = 0.016) {
    const g = this.g; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const sx = this.shake > 0 ? (Math.random() - .5) * this.shake * 10 : 0, sy = this.shake > 0 ? (Math.random() - .5) * this.shake * 10 : 0;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    g.save(); g.translate(sx, sy);
    this.drawSky(g, m);
    this.drawCourt(g, m, ui);
    // sort by depth (far first)
    const items = m.units.map(u => ({ u, y: u.y }));
    items.sort((a, b) => b.y - a.y);
    for (const it of items) this.drawUnit(g, m, it.u);
    this.drawBall(g, m);
    if (this.near) { this.near(); this.near = null; }
    this.drawFx(g, dt);
    g.restore();
    if (this.flash > 0) { g.fillStyle = `rgba(255,240,200,${this.flash * 0.35})`; g.fillRect(0, 0, this.W, this.H); this.flash = Math.max(0, this.flash - dt * 3); }
  }

  drawSky(g, m) {
    const grd = g.createLinearGradient(0, 0, 0, this.H);
    grd.addColorStop(0, '#2b1748'); grd.addColorStop(0.25, '#c8507a'); grd.addColorStop(0.42, '#f6a65b'); grd.addColorStop(0.43, '#1d2333'); grd.addColorStop(1, '#141824');
    g.fillStyle = grd; g.fillRect(0, 0, this.W, this.H);
    // skyline behind the far end
    const base = this.box.y + 6;
    let x = -10; g.fillStyle = '#231a33';
    this.skyline.forEach((b, i) => {
      const w = b.w * this.W / 420, h = b.h * this.H / 900;
      g.fillRect(x, base - h, w, h + 4);
      if (b.lit) { g.fillStyle = 'rgba(255,214,120,.7)'; for (let k = 0; k < 3; k++) g.fillRect(x + 3 + k * 5, base - h + 5 + (i % 3) * 4, 2, 2); g.fillStyle = '#231a33'; }
      x += w + 2;
    });
    // sun
    g.fillStyle = 'rgba(255,200,120,.55)'; g.beginPath(); g.arc(this.W * 0.78, base - 6, 16, Math.PI, 0); g.fill();
  }

  quad(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); }

  line(g, x1, y1, x2, y2) { const a = this.project(x1, y1), b = this.project(x2, y2); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }

  arc(g, cx, cy, r, a0, a1, n = 28) {
    g.beginPath();
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; const p = this.project(cx + Math.cos(a) * r, cy + Math.sin(a) * r); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
    g.stroke();
  }

  drawCourt(g, m, ui) {
    const P = (x, y) => this.project(x, y);
    // deck border
    g.fillStyle = '#3a2d2a'; this.quad(g, [P(-0.8, -0.8), P(15.8, -0.8), P(15.8, CH + 0.8), P(-0.8, CH + 0.8)]); g.fill();
    // court surface with two halves tint
    const surf = g.createLinearGradient(0, this.box.y, 0, this.box.y + this.box.h);
    surf.addColorStop(0, '#2c4a5a'); surf.addColorStop(1, '#22394a');
    g.fillStyle = surf; this.quad(g, [P(0, 0), P(15, 0), P(15, CH), P(0, CH)]); g.fill();
    // painted keys
    for (const [y0, y1, col] of [[0, 5.8, 'rgba(33,212,194,.22)'], [CH - 5.8, CH, 'rgba(255,122,61,.22)']]) { g.fillStyle = col; this.quad(g, [P(5.05, y0), P(9.95, y0), P(9.95, y1), P(5.05, y1)]); g.fill(); }
    // deploy zone highlight
    if (ui.deploying) {
      g.fillStyle = ui.valid === false ? 'rgba(255,80,80,.16)' : 'rgba(33,212,194,.18)';
      this.quad(g, [P(0, 0), P(15, 0), P(15, MID - 0.5), P(0, MID - 0.5)]); g.fill();
      g.save(); g.strokeStyle = 'rgba(33,212,194,.6)'; g.setLineDash([6, 6]); g.lineWidth = 2; this.line(g, 0, MID - 0.5, 15, MID - 0.5); g.restore();
      if (ui.hover) {
        const h = ui.hover; const p = P(h.x, h.y);
        g.strokeStyle = ui.valid ? '#fff' : '#ff6b6b'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(p.x, p.y, p.s * 0.9, p.s * 0.5, 0, 0, Math.PI * 2); g.stroke();
        if (ui.radius) { g.beginPath(); g.ellipse(p.x, p.y, p.s * ui.radius, p.s * ui.radius * 0.55, 0, 0, Math.PI * 2); g.stroke(); }
      }
    }
    // press zones
    for (const e of m.effects) if (e.kind === 'press') {
      const p = P(e.x, e.y); g.fillStyle = e.team === 0 ? 'rgba(33,212,194,.18)' : 'rgba(255,122,61,.18)';
      g.beginPath(); g.ellipse(p.x, p.y, p.s * e.r, p.s * e.r * 0.55, 0, 0, Math.PI * 2); g.fill();
    }
    // chalk lines
    g.strokeStyle = 'rgba(245,240,225,.85)'; g.lineWidth = 2; g.lineCap = 'round';
    this.quad(g, [P(0, 0), P(15, 0), P(15, CH), P(0, CH)]); g.stroke();
    this.line(g, 0, MID, 15, MID);
    this.arc(g, 7.5, MID, 1.8, 0, Math.PI * 2, 36);
    for (const [hy, dir] of [[HOOPS[0].y, 1], [HOOPS[1].y, -1]]) {
      const by = dir === 1 ? 0 : CH;
      g.beginPath(); const a = P(5.05, by), b = P(5.05, by + dir * 5.8), c = P(9.95, by + dir * 5.8), d = P(9.95, by); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.stroke();
      this.arc(g, 7.5, by + dir * 5.8, 1.8, 0, Math.PI * 2, 30);
      // three-point arc + corners
      const lim = Math.asin(6.75 / THREE_R > 1 ? 1 : (7.5 - 0.9) / THREE_R);
      const a0 = dir === 1 ? Math.PI / 2 - lim : -Math.PI / 2 - lim, a1 = dir === 1 ? Math.PI / 2 + lim : -Math.PI / 2 + lim;
      this.arc(g, 7.5, hy, THREE_R, a0, a1, 40);
      const cy = hy + dir * Math.cos(lim) * THREE_R;
      this.line(g, 0.9, by, 0.9, cy); this.line(g, 14.1, by, 14.1, cy);
    }
    // neon edge
    g.save(); g.shadowColor = '#ff4fa3'; g.shadowBlur = 12; g.strokeStyle = 'rgba(255,79,163,.7)'; g.lineWidth = 2;
    this.line(g, -0.8, CH + 0.8, 15.8, CH + 0.8); g.shadowColor = '#21d4c2'; g.strokeStyle = 'rgba(33,212,194,.7)'; this.line(g, -0.8, -0.8, 15.8, -0.8); g.restore();
    // hoops (far first)
    this.drawHoop(g, HOOPS[1], -1, m.fire[0]);
    this.near = () => this.drawHoop(g, HOOPS[0], 1, m.fire[1]);
  }

  drawHoop(g, h, dir, fire) {
    const back = this.project(h.x, h.y - dir * 1.2, 3.2);
    const rim = this.project(h.x, h.y, 3.05);
    const s = rim.s;
    // pole
    const pole = this.project(h.x, h.y - dir * 2.0, 0);
    g.strokeStyle = '#555c6b'; g.lineWidth = Math.max(2, s * 0.18);
    g.beginPath(); g.moveTo(pole.x, pole.y); g.lineTo(back.x, back.y + s * 0.5); g.stroke();
    // board
    g.fillStyle = 'rgba(240,245,255,.85)'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 2;
    g.fillRect(back.x - s * 0.95, back.y - s * 0.75, s * 1.9, s * 1.1); g.strokeRect(back.x - s * 0.95, back.y - s * 0.75, s * 1.9, s * 1.1);
    g.strokeStyle = '#ff7a3d'; g.strokeRect(back.x - s * 0.32, back.y - s * 0.3, s * 0.64, s * 0.45);
    // rim + net
    g.strokeStyle = fire ? '#ffcf3d' : '#ff5a1f'; g.lineWidth = Math.max(2, s * 0.12);
    if (fire) { g.save(); g.shadowColor = '#ffb000'; g.shadowBlur = 16; }
    g.beginPath(); g.ellipse(rim.x, rim.y, s * 0.42, s * 0.16, 0, 0, Math.PI * 2); g.stroke();
    if (fire) g.restore();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(rim.x + i * s * 0.17, rim.y + s * 0.05); g.lineTo(rim.x + i * s * 0.1, rim.y + s * 0.55); g.stroke(); }
  }

  drawUnit(g, m, u) {
    const p = this.project(u.x, u.y);
    const s = p.s; const tc = TEAM_COLORS[u.team];
    const enter = u.enter > 0 ? 1 - u.enter / 0.6 : 1;
    const tall = u.tall ? 1.18 : u.captain ? 1.05 : 1;
    const H = s * 1.7 * tall * (0.4 + 0.6 * enter);
    const moving = Math.hypot(u.vx, u.vy) > 0.3;
    const bob = moving ? Math.abs(Math.sin(u.anim * 12)) * s * 0.08 : 0;
    // shadow + team ring
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(p.x, p.y, s * 0.55, s * 0.24, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = tc.ring; g.lineWidth = Math.max(2, s * 0.12);
    g.beginPath(); g.ellipse(p.x, p.y, s * 0.55, s * 0.24, 0, 0, Math.PI * 2); g.stroke();
    if (!u.captain && isFinite(u.shiftMax)) { // shift ring
      g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, s * 0.07);
      g.beginPath(); g.ellipse(p.x, p.y, s * 0.72, s * 0.32, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, u.shift / u.shiftMax)); g.stroke();
    }
    const L = u.look || {};
    // legs
    const step = moving ? Math.sin(u.anim * 12) * s * 0.16 : 0;
    g.strokeStyle = L.skin || '#e0b090'; g.lineWidth = Math.max(2, s * 0.16); g.lineCap = 'round';
    g.beginPath(); g.moveTo(p.x - s * 0.15, p.y - H * 0.42 - bob); g.lineTo(p.x - s * 0.18 + step, p.y - s * 0.05); g.moveTo(p.x + s * 0.15, p.y - H * 0.42 - bob); g.lineTo(p.x + s * 0.18 - step, p.y - s * 0.05); g.stroke();
    // shoes
    g.fillStyle = tc.dark; g.fillRect(p.x - s * 0.3 + step, p.y - s * 0.1, s * 0.24, s * 0.12); g.fillRect(p.x + s * 0.06 - step, p.y - s * 0.1, s * 0.24, s * 0.12);
    // body / jersey
    const bw = s * 0.72, bh = H * 0.42, by = p.y - H * 0.42 - bh - bob;
    g.fillStyle = tc.shirt; g.strokeStyle = '#121212'; g.lineWidth = Math.max(1.5, s * 0.06);
    roundRect(g, p.x - bw / 2, by, bw, bh, s * 0.18); g.fill(); g.stroke();
    // card accent stripe (each character keeps a personal colour)
    g.fillStyle = L.shirt || tc.ring; g.fillRect(p.x - bw / 2 + 1, by + bh * 0.72, bw - 2, bh * 0.14);
    // number
    if (s > 9) { g.fillStyle = '#121212'; g.font = `800 ${Math.round(s * 0.42)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(L.num ?? ''), p.x, by + bh * 0.42); }
    // arms
    g.strokeStyle = L.skin || '#e0b090'; g.lineWidth = Math.max(2, s * 0.13);
    const hasBall = m.ball.holder === u.id;
    const armUp = m.ball.state === 'air' && m.ball.flight?.kind === 'shot' && m.ball.flight.shooter === u.id && m.ball.flight.t < 0.25;
    g.beginPath(); g.moveTo(p.x - bw / 2, by + bh * 0.2); g.lineTo(p.x - bw / 2 - s * 0.12, by + bh * (armUp ? -0.6 : 0.85)); g.moveTo(p.x + bw / 2, by + bh * 0.2); g.lineTo(p.x + bw / 2 + s * (hasBall ? 0.25 : 0.12), by + bh * (armUp ? -0.6 : hasBall ? 1.0 : 0.85)); g.stroke();
    // head
    const hr = s * 0.3; const hy = by - hr * 0.85;
    g.fillStyle = L.skin || '#e0b090'; g.beginPath(); g.arc(p.x, hy, hr, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = L.hair || '#222'; g.beginPath(); g.arc(p.x, hy - hr * 0.15, hr * 1.02, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    if (u.captain) { g.fillStyle = '#ffd23f'; g.font = `${Math.round(s * 0.45)}px system-ui`; g.textAlign = 'center'; g.fillText('★', p.x, hy - hr * 1.5); }
    if (u.enter > 0) { g.strokeStyle = `rgba(255,255,255,${u.enter})`; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y, s * (1.6 - enter), s * (0.7 - enter * 0.4), 0, 0, Math.PI * 2); g.stroke(); }
  }

  drawBall(g, m) {
    const b = m.ball; if (b.state === 'dead' && b.inbound != null && b.timer > 0.3) return;
    const ground = this.project(b.x, b.y, 0), p = this.project(b.x, b.y, b.z);
    const r = Math.max(4, p.s * 0.26);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(ground.x, ground.y, r * 0.9, r * 0.4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2782a'; g.strokeStyle = '#3a1a08'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(p.x - r, p.y); g.lineTo(p.x + r, p.y); g.moveTo(p.x, p.y - r); g.lineTo(p.x, p.y + r); g.stroke();
    if (m.fire[m.ball.lastTeam ?? 0] && b.state !== 'dead') { g.save(); g.shadowColor = '#ffb000'; g.shadowBlur = 14; g.strokeStyle = 'rgba(255,190,40,.8)'; g.beginPath(); g.arc(p.x, p.y, r + 2, 0, Math.PI * 2); g.stroke(); g.restore(); }
  }

  drawFx(g, dt) {
    for (const f of this.fx) {
      f.t += dt; const k = f.t / f.life; const p = this.project(f.x, f.y, 2 + k * 2);
      if (f.kind === 'text') {
        g.globalAlpha = Math.max(0, 1 - k); g.font = `900 ${Math.round(18 + 10 * (1 - k))}px system-ui, sans-serif`; g.textAlign = 'center';
        g.lineWidth = 4; g.strokeStyle = '#111'; g.strokeText(f.text, p.x, p.y); g.fillStyle = f.color || '#fff'; g.fillText(f.text, p.x, p.y); g.globalAlpha = 1;
      } else if (f.kind === 'confetti') {
        const base = this.project(f.x, f.y, 3);
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * Math.PI * 2 + f.seed; const r = k * 60;
          g.fillStyle = ['#21d4c2', '#ff7a3d', '#ffd23f', '#ff4fa3'][i % 4]; g.globalAlpha = Math.max(0, 1 - k);
          g.fillRect(base.x + Math.cos(a) * r, base.y + Math.sin(a) * r * 0.6 + k * k * 40, 4, 4);
        }
        g.globalAlpha = 1;
      }
    }
    this.fx = this.fx.filter(f => f.t < f.life);
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export { inOwnHalf, unitById };
