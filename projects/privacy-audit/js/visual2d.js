/* Privacy Audit 3D — Canvas 2D scanner overlay for the no-WebGL fallback */
import { clamp, scoreTone, tokenColor, tokenLevels, tokenTone } from './model.js';

const TONE_COLORS = { good: '#34d399', warn: '#fbbf24', bad: '#fb7185' };
const CATEGORIES = ['cookies', 'storage', 'database', 'permissions'];

export class PrivacyVisual2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0;
    this.H = 0;
    this.time = 0;
    this.tokens = { cookies: 0, storage: 0, database: 0, permissions: 0 };
    this.score = 100;
    this.tone = 'good';
    this.scanPulse = 0;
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

  update(snapshot, score) {
    this.tokens = tokenLevels(snapshot);
    this.score = Number.isFinite(Number(score)) ? clamp(Number(score), 0, 100) : 100;
    this.tone = scoreTone(this.score);
  }

  scan() {
    this.scanPulse = 1;
  }

  draw(dt = 0) {
    if (!this.ctx) return;
    if (!this.reducedMotion) this.time += dt;
    this.scanPulse = Math.max(0, this.scanPulse - dt * 1.25);
    const ctx = this.ctx;
    const W = this.W || this.canvas.clientWidth || 520;
    const H = this.H || this.canvas.clientHeight || 420;
    const t = this.time;
    const cx = W * 0.5;
    const cy = H * 0.52;
    const base = Math.min(W, H) * 0.17;
    ctx.clearRect(0, 0, W, H);

    // core glow
    const toneColor = TONE_COLORS[this.tone] || '#34d399';
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 2.6);
    glow.addColorStop(0, this.hexA(toneColor, 0.34 + this.scanPulse * 0.25));
    glow.addColorStop(0.45, this.hexA('#5bc8e8', 0.1));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, base * 2.6, 0, Math.PI * 2);
    ctx.fill();

    // scan rings
    for (let i = 0; i < 3; i += 1) {
      const r = base * (1.15 + i * 0.42) + this.scanPulse * base * 0.25 * (i + 1);
      ctx.beginPath();
      ctx.ellipse(cx, cy + base * 0.15, r, r * 0.46, (this.reducedMotion ? 0.2 : t * 0.12) * (i % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 === 0 ? this.hexA('#5eead4', 0.4 + this.scanPulse * 0.3) : this.hexA('#a98bff', 0.34 + this.scanPulse * 0.25);
      ctx.lineWidth = 1.6 + this.scanPulse * 1.2;
      ctx.stroke();
    }

    // orbital tokens
    const radius = Math.min(W * 0.3, H * 0.32);
    CATEGORIES.forEach((category, i) => {
      const tone = tokenTone(this.tokens[category] || 0);
      const color = tokenColor(category, tone);
      const angle = -0.6 + i * (Math.PI / 2) + (this.reducedMotion ? 0 : t * 0.16 * (tone === 'idle' ? 0.4 : 1));
      const x = cx + Math.cos(angle) * radius;
      const y = cy + base * 0.15 + Math.sin(angle) * radius * 0.42 + (this.reducedMotion ? 0 : Math.sin(t * 1.3 + i) * 4);
      ctx.beginPath();
      ctx.arc(x, y, tone === 'idle' ? 7 : 10, 0, Math.PI * 2);
      ctx.fillStyle = this.hexA(color, tone === 'idle' ? 0.45 : 0.9);
      ctx.fill();
      ctx.strokeStyle = this.hexA('#ffffff', 0.5);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // halo
      ctx.beginPath();
      ctx.arc(x, y, 16 + (tone === 'idle' ? 0 : Math.sin(t * 2 + i) * 2), 0, Math.PI * 2);
      ctx.strokeStyle = this.hexA(color, 0.25);
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    this.hasRendered = true;
  }

  hexA(hex, alpha) {
    const h = String(hex || '#5bc8e8').replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
  }

  debugInfo() {
    return {
      kind: 'scanner2d',
      loaded: Boolean(this.ctx),
      width: this.W,
      height: this.H,
      score: this.score,
      tone: this.tone,
      tokens: { ...this.tokens },
      scanPulse: Math.round(this.scanPulse * 1000) / 1000,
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
