/* Silent Journal 3D — Canvas 2D vault overlay for the no-WebGL fallback */
import { clamp, visibleCrystals } from './model.js';

const TONE = {
  setup: '#b39afc',
  locked: '#fbbf24',
  unlocked: '#5eead4'
};
const CRYSTAL_COLORS = ['#7dd3fc', '#f9a8d4'];

export class JournalVisual2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0;
    this.H = 0;
    this.time = 0;
    this.status = 'setup';
    this.entryCount = 0;
    this.pulseValue = 0;
    this.reducedMotion = false;
    this.resizeObserver = null;
    this.boundResize = () => this.resize();
  }

  init() {
    if (!this.ctx) return false;
    window.addEventListener('resize', this.boundResize);
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    this.resize();
    return true;
  }

  resize() {
    if (!this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(200, Math.round(this.canvas.clientWidth || 520));
    const H = Math.max(200, Math.round(this.canvas.clientHeight || 420));
    this.W = W;
    this.H = H;
    const w = Math.round(W * dpr);
    const h = Math.round(H * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setReducedMotion(value) {
    this.reducedMotion = Boolean(value);
  }

  update(model = {}) {
    if (model.status) this.status = model.status;
    if (model.entryCount != null) this.entryCount = Math.max(0, Number(model.entryCount) || 0);
  }

  pulse(strength = 1) {
    this.pulseValue = Math.max(this.pulseValue, clamp(Number(strength) || 1, 0, 1.5));
  }

  hexA(hex, alpha) {
    const h = String(hex || '#b39afc').replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
  }

  roundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  draw(dt = 0) {
    if (!this.ctx) return;
    if (!this.reducedMotion) this.time += dt;
    this.pulseValue = Math.max(0, this.pulseValue - dt * 1.05);
    const ctx = this.ctx;
    const W = this.W || this.canvas.clientWidth || 520;
    const H = this.H || this.canvas.clientHeight || 420;
    const t = this.time;
    const pulse = this.pulseValue;
    const reduced = this.reducedMotion;
    const tone = TONE[this.status] || TONE.setup;
    const unlocked = this.status === 'unlocked';
    const cx = W * 0.5;
    const cy = H * 0.52;
    const base = Math.min(W, H);
    const s = base / 420;
    ctx.clearRect(0, 0, W, H);

    // Core glow behind the vault.
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.44);
    glow.addColorStop(0, this.hexA(tone, 0.32 + pulse * 0.22));
    glow.addColorStop(0.5, this.hexA('#a78bfa', 0.12));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, base * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Desk ellipse.
    ctx.save();
    ctx.strokeStyle = this.hexA(tone, 0.55 + pulse * 0.25);
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 86 * s, 152 * s, 46 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = this.hexA('#e879f9', 0.34);
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 86 * s, 132 * s, 38 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Open book.
    const by = cy + 54 * s;
    const bw = 88 * s;
    const bh = 46 * s;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.quadraticCurveTo(cx + dir * bw * 0.5, by - 12 * s, cx + dir * bw, by - 8 * s);
      ctx.lineTo(cx + dir * bw, by + bh - 8 * s);
      ctx.quadraticCurveTo(cx + dir * bw * 0.5, by + bh - 12 * s, cx, by + bh);
      ctx.closePath();
      ctx.fillStyle = this.hexA(unlocked ? '#f4ecdd' : '#cfc5e2', unlocked ? 0.92 : 0.66);
      ctx.fill();
      ctx.strokeStyle = this.hexA('#b39afc', 0.8);
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      ctx.strokeStyle = this.hexA('#6d5f96', 0.6);
      ctx.lineWidth = 1.1 * s;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 16 * s, by + (6 + i * 10) * s);
        ctx.lineTo(cx + dir * (bw - 16 * s), by + (4 + i * 10) * s);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = this.hexA('#7f6fa8', 0.75);
    ctx.beginPath();
    ctx.moveTo(cx, by);
    ctx.lineTo(cx, by + bh);
    ctx.stroke();

    // Orbiting entry crystals.
    const count = visibleCrystals(this.entryCount);
    const rx = base * 0.34;
    const ry = base * 0.2;
    for (let i = 0; i < 6; i += 1) {
      if (i >= count) continue;
      const a = -0.2 + (Math.PI * 2 * i) / 6 + (reduced ? 0 : t * (unlocked ? 0.11 : 0.04));
      const x = cx + Math.cos(a) * rx;
      const y = cy + 16 * s + Math.sin(a) * ry + (reduced ? 0 : Math.sin(t * 1.4 + i) * 3);
      const size = (11 + (i % 2) * 2 + pulse * 4) * s;
      const color = CRYSTAL_COLORS[i % 2];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(reduced ? 0 : t * 0.4 * (i % 2 === 0 ? 1 : -1));
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.35);
      ctx.lineTo(size * 0.72, 0);
      ctx.lineTo(0, size * 1.35);
      ctx.lineTo(-size * 0.72, 0);
      ctx.closePath();
      ctx.fillStyle = this.hexA(color, 0.85);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.9, size * 0.72, 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = this.hexA('#e9d5ff', 0.34);
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();
    }

    // Padlock vault.
    const lockY = cy - 42 * s - (unlocked ? 8 * s : 0) + pulse * 4 * s;
    const shackleLift = unlocked ? 8 * s : 0;
    ctx.save();
    ctx.strokeStyle = this.hexA('#d7cdf2', 0.5 + pulse * 0.3);
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.ellipse(cx, lockY, 112 * s, 30 * s, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = this.hexA('#f0abfc', 0.4);
    ctx.beginPath();
    ctx.ellipse(cx, lockY, 134 * s, 34 * s, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Shackle.
    ctx.save();
    ctx.strokeStyle = '#d7cdf2';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.arc(cx, lockY - 30 * s - shackleLift, 25 * s, Math.PI, 0);
    ctx.stroke();
    ctx.restore();

    // Lock body.
    const bodyW = 72 * s;
    const bodyH = 58 * s;
    const bodyX = cx - bodyW / 2;
    const bodyY = lockY - 35 * s;
    const bodyGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + bodyW, bodyY + bodyH);
    bodyGrad.addColorStop(0, 'rgba(64,48,104,.96)');
    bodyGrad.addColorStop(1, 'rgba(32,22,58,.96)');
    this.roundedRect(ctx, bodyX, bodyY, bodyW, bodyH, 13 * s);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = this.hexA(tone, 0.8 + pulse * 0.2);
    ctx.lineWidth = 2.4 * s;
    ctx.stroke();
    // Keyhole + ring.
    ctx.beginPath();
    ctx.arc(cx, bodyY + bodyH * 0.44, 13 * s, 0, Math.PI * 2);
    ctx.strokeStyle = this.hexA('#fbbf24', 0.85);
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, bodyY + bodyH * 0.44, 5.5 * s, 0, Math.PI * 2);
    ctx.fillStyle = tone;
    ctx.fill();
    ctx.fillRect(cx - 2.4 * s, bodyY + bodyH * 0.5, 4.8 * s, 12 * s);

    // Entry halo around the core.
    ctx.beginPath();
    ctx.ellipse(cx, lockY - 30 * s, 40 * s, 40 * s, 0, 0, Math.PI * 2);
    ctx.strokeStyle = this.hexA(tone, 0.2);
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    // Twinkling sparks.
    const sparks = [[-0.32, -0.26], [0.34, -0.3], [-0.24, 0.12], [0.28, 0.05], [0.06, -0.4], [-0.38, 0.22], [0.2, -0.12], [0.39, 0.26]];
    sparks.forEach(([px, py], i) => {
      const size = (1.5 + (i % 3)) * s * (reduced ? 1 : 0.7 + 0.3 * Math.sin(t * 2 + i));
      ctx.beginPath();
      ctx.arc(cx + px * W, cy + py * H + 86 * s, Math.max(0.8, size), 0, Math.PI * 2);
      ctx.fillStyle = this.hexA('#ede9fe', 0.75);
      ctx.fill();
    });
    this.hasRendered = true;
  }

  debugInfo() {
    const count = visibleCrystals(this.entryCount);
    return {
      kind: 'journal2d',
      loaded: Boolean(this.ctx),
      width: this.W,
      height: this.H,
      status: this.status,
      unlocked: this.status === 'unlocked',
      entryCount: this.entryCount,
      crystalsVisible: count,
      pulse: Math.round(this.pulseValue * 1000) / 1000,
      reducedMotion: this.reducedMotion
    };
  }

  dispose() {
    window.removeEventListener('resize', this.boundResize);
    if (this.resizeObserver) {
      try { this.resizeObserver.disconnect(); } catch (err) { /* ignore */ }
      this.resizeObserver = null;
    }
    this.ctx = null;
  }
}
