/* Canvas2D fallback for devices without WebGL: same API as Stage3D, flat cartoon roosters. */
import { viewPose } from './poses.js';
import { telegraph } from '../sim/fight.js';

const KIND = { light: '#ffd23c', heavy: '#ff3b3b', special: '#b36bff', unblockable: '#ff3bd0' };

export class Stage2D {
  constructor(canvas) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.w = 1; this.h = 1; this.time = 0;
    this.dpr = Math.min(2, window.devicePixelRatio || 1); this.parts = []; this.shakeT = 0; this.readSide = 1; this.f = null;
  }
  resize(w, h) { this.w = w; this.h = h; this.canvas.width = w * this.dpr; this.canvas.height = h * this.dpr; }
  onEvents(events, f) {
    for (const e of events) if (e.type === 'hit' || e.type === 'ko') {
      const T = f.fighters[e.target ?? e.side];
      for (let i = 0; i < (e.big || e.type === 'ko' ? 14 : 6); i++) this.parts.push({ x: T.x, y: 0.8, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, life: 1, c: i % 3 ? T.def.colors.body : '#fff6a0', star: i % 3 === 0 });
      this.shakeT = e.big ? 0.25 : 0.1;
    }
  }
  update(f, dt) {
    this.f = f; this.time += dt; this.shakeT = Math.max(0, this.shakeT - dt);
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 3 * dt; p.life -= dt; }
    this.parts = this.parts.filter((p) => p.life > 0 && p.y > 0);
  }
  render() {
    const { g, w, h, f } = this; if (!f) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const sk = this.shakeT * 30; g.translate((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#ff9a6a'); sky.addColorStop(1, '#ffd9a0');
    g.fillStyle = sky; g.fillRect(-20, -20, w + 40, h + 40);
    const scale = Math.min(w / 3.4, h / 2.2), cx = w / 2, gy = h * 0.78;
    g.fillStyle = '#b5793f'; g.fillRect(0, gy, w, h - gy); g.fillStyle = '#f2d27a'; g.fillRect(0, gy, w, 8);
    const X = (x) => cx + x * scale, Y = (y) => gy - y * scale;
    for (let s = 0; s < 2; s++) {
      const F = f.fighters[s], pose = viewPose(F, f), c = F.def.colors, dir = (s ? -1 : 1) * (F.behind ? -1 : 1);
      const sz = F.def.size * scale;
      let lean = 0, lift = 0, armOut = 0.3;
      if (pose.anim === 'jab' || pose.anim === 'heavy' || pose.anim === 'special') { const k = Math.sin(Math.min(1, pose.p) * Math.PI); lean = 0.25 * k; armOut = 0.3 + k * 0.8; }
      if (pose.anim === 'hit') lean = -0.3 * (1 - pose.p);
      if (pose.anim === 'dodge') lean = -0.5 * Math.sin(pose.p * Math.PI);
      if (pose.anim === 'ko') lean = -1.3 * Math.min(1, pose.p * 1.5);
      if (pose.anim === 'victory' || pose.anim === 'taunt') lift = Math.abs(Math.sin(this.time * 8)) * 0.05;
      const x = X(F.x + (F.behind ? (s ? -1.1 : 1.1) : 0)), y = Y(0.42 + lift);
      g.save(); g.translate(x, y); g.scale(dir, 1); g.rotate(lean);
      g.strokeStyle = c.legs; g.lineWidth = sz * 0.04; g.beginPath(); g.moveTo(-sz * 0.08, 0); g.lineTo(-sz * 0.1, sz * 0.4); g.moveTo(sz * 0.08, 0); g.lineTo(sz * 0.1, sz * 0.4); g.stroke();
      g.fillStyle = c.tail; g.beginPath(); g.ellipse(-sz * 0.3, -sz * 0.25, sz * 0.12, sz * 0.25, -0.5, 0, 7); g.fill();
      g.fillStyle = c.body; g.beginPath(); g.ellipse(0, -sz * 0.15, sz * 0.27, sz * 0.3, 0, 0, 7); g.fill();
      g.fillStyle = c.belly; g.beginPath(); g.ellipse(sz * 0.1, -sz * 0.1, sz * 0.15, sz * 0.2, 0, 0, 7); g.fill();
      g.fillStyle = c.body; g.beginPath(); g.arc(sz * 0.12, -sz * 0.62, sz * 0.15, 0, 7); g.fill();
      g.fillStyle = c.comb; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(sz * (0.05 + i * 0.06), -sz * 0.78, sz * 0.05, 0, 7); g.fill(); }
      g.fillStyle = c.beak; g.beginPath(); g.moveTo(sz * 0.25, -sz * 0.66); g.lineTo(sz * 0.4, -sz * 0.62); g.lineTo(sz * 0.25, -sz * 0.58); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(sz * 0.18, -sz * 0.66, sz * 0.04, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(sz * 0.19, -sz * 0.66, sz * 0.018, 0, 7); g.fill();
      g.fillStyle = c.gear; g.beginPath(); g.arc(sz * (0.1 + armOut * 0.35), -sz * 0.25, sz * 0.08, 0, 7); g.fill();
      g.restore();
      const tel = telegraph(F);
      if (tel && tel.kind !== 'taunt' && (s === this.readSide || this.readSide === 'both')) {
        const k = tel.left / tel.total; g.strokeStyle = tel.left <= f.fighters[1 - s].perfect && tel.kind !== 'light' ? '#fff' : KIND[tel.kind]; g.lineWidth = 4;
        g.beginPath(); g.arc(x, Y(1.3 * F.def.size), 10 + k * 40, 0, 7); g.stroke();
      }
    }
    for (const p of this.parts) { g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.c; g.beginPath(); g.arc(X(p.x), Y(p.y), p.star ? 5 : 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  info() { return { calls: 0, triangles: 0 }; }
  dispose() {}
}
