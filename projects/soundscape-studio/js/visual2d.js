/* Soundscape Studio 3D — Canvas 2D ambient visualizer used when WebGL is unavailable */
import { LAYERS } from './config.js';
import { clamp } from './model.js';

const LAYER_COLORS = Object.fromEntries(LAYERS.map((l) => [l.id, l.color]));

export class Visual2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0;
    this.H = 0;
    this.dpr = 1;
    this.time = 0;
    this.playing = false;
    this.pan = 0;
    this.level = 0;
    this.layers = {};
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
    this.dpr = dpr;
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

  update(payload = {}) {
    if (payload.layers) {
      this.layers = {};
      for (const layer of LAYERS) {
        const entry = payload.layers[layer.id];
        this.layers[layer.id] = entry && entry.on ? clamp(Number(entry.volume) || 0, 0, 1) : 0;
      }
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'playing')) this.playing = Boolean(payload.playing);
    if (Object.prototype.hasOwnProperty.call(payload, 'pan')) this.pan = clamp(Number(payload.pan) || 0, -1, 1);
  }

  setLevel(level) {
    this.level = clamp(Number(level) || 0, 0, 1);
  }

  draw(dt = 0) {
    if (!this.ctx) return;
    if (!this.reducedMotion) this.time += dt;
    const ctx = this.ctx;
    const W = this.W || this.canvas.clientWidth || 520;
    const H = this.H || this.canvas.clientHeight || 420;
    const t = this.time;
    const active = LAYERS.filter((l) => (this.layers[l.id] || 0) > 0.001);
    const energy = this.playing ? Math.max(this.level, 0.16) : 0.07;
    ctx.clearRect(0, 0, W, H);

    // soft sound-orb glow near the front of the diorama
    const ox = W * 0.52 + this.pan * W * 0.12;
    const oy = H * 0.72;
    const baseR = Math.min(W, H) * 0.11;
    const pulse = this.reducedMotion ? 1 : 1 + Math.sin(t * 2.6) * 0.05 + energy * 0.22;
    const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, baseR * 3.2 * pulse);
    grad.addColorStop(0, `rgba(103,232,249,${0.34 + energy * 0.3})`);
    grad.addColorStop(0.45, `rgba(167,139,250,${0.12 + energy * 0.12})`);
    grad.addColorStop(1, 'rgba(103,232,249,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ox, oy, baseR * 3.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    if (!this.reducedMotion) {
      for (let r = 0; r < 3; r += 1) {
        const rr = baseR * (1.35 + r * 0.42) * pulse;
        ctx.beginPath();
        ctx.ellipse(ox, oy, rr, rr * 0.42, Math.sin(t * 0.4 + r) * 0.3, 0, Math.PI * 2);
        ctx.strokeStyle = r % 2 === 0 ? `rgba(255,209,102,${0.35 + energy * 0.35})` : `rgba(167,139,250,${0.3 + energy * 0.3})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // per-layer ambient motion overlay
    active.forEach((layer, idx) => {
      const vol = this.layers[layer.id] || 0;
      const color = LAYER_COLORS[layer.id] || '#67e8f9';
      const alpha = 0.15 + vol * 0.55;
      ctx.save();
      if (layer.id === 'rain') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        const count = 26;
        for (let i = 0; i < count; i += 1) {
          const seed = (i * 97.13) % 1;
          const x = ((seed * W + (this.reducedMotion ? 0 : t * 30 * (0.4 + vol))) % (W + 40)) - 20;
          const y = ((i * 53.7 + (this.reducedMotion ? 0 : t * (130 + vol * 120))) % (H * 0.75)) + H * 0.06;
          ctx.globalAlpha = alpha * (0.4 + seed * 0.6);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 3, y + 16);
          ctx.stroke();
        }
      } else if (layer.id === 'forest') {
        for (let i = 0; i < 16; i += 1) {
          const bx = W * (0.16 + ((i * 47) % 68) / 100);
          const by = H * (0.32 + ((i * 29) % 34) / 100);
          const sway = this.reducedMotion ? 0 : Math.sin(t * 1.1 + i) * 8;
          ctx.globalAlpha = alpha * 0.7;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.ellipse(bx + sway, by + Math.cos(t * 0.8 + i) * 4, 4.5, 2.4, -0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (layer.id === 'ocean') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        for (let row = 0; row < 3; row += 1) {
          ctx.beginPath();
          const y0 = H * (0.62 + row * 0.07);
          for (let x = 0; x <= W; x += 12) {
            const y = y0 + Math.sin(x * 0.018 + (this.reducedMotion ? 0 : t * (1.2 + vol) + row * 1.3)) * (7 + vol * 7);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.globalAlpha = alpha * (0.7 - row * 0.14);
          ctx.stroke();
        }
      } else if (layer.id === 'fire') {
        for (let i = 0; i < 18; i += 1) {
          const fx = W * 0.2 + (((i * 73) % 20) - 10) * (1.2 + vol);
          const cycle = ((i * 0.19 + (this.reducedMotion ? 0 : t * (0.35 + vol * 0.3))) % 1);
          const fy = H * 0.62 - cycle * H * 0.3;
          ctx.globalAlpha = alpha * (1 - cycle) * 0.9;
          ctx.fillStyle = i % 3 === 0 ? '#ffd166' : color;
          ctx.beginPath();
          ctx.arc(fx + Math.sin(t * 4 + i) * 5, fy, 1.6 + (1 - cycle) * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (layer.id === 'night') {
        for (let i = 0; i < 22; i += 1) {
          const fx = W * (0.12 + ((i * 41) % 78) / 100);
          const fy = H * (0.12 + ((i * 31) % 48) / 100);
          const tw = this.reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(t * 1.8 + i * 1.4);
          ctx.globalAlpha = alpha * tw;
          ctx.fillStyle = i % 3 === 0 ? '#e0f2fe' : color;
          ctx.beginPath();
          ctx.arc(fx + (this.reducedMotion ? 0 : Math.sin(t * 0.6 + i) * 8), fy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (layer.id === 'stream') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        for (let row = 0; row < 2; row += 1) {
          ctx.beginPath();
          for (let x = 0; x <= W * 0.55; x += 10) {
            const y = H * (0.66 + row * 0.05) + Math.sin(x * 0.048 + (this.reducedMotion ? 0 : t * (2.4 + vol * 2)) + idx) * 5;
            if (x === 0) ctx.moveTo(W * 0.22 + x, y); else ctx.lineTo(W * 0.22 + x, y);
          }
          ctx.globalAlpha = alpha * (0.7 - row * 0.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    });
    this.hasRendered = true;
  }

  debugInfo() {
    return {
      kind: 'visual2d',
      loaded: Boolean(this.ctx),
      width: this.W,
      height: this.H,
      playing: this.playing,
      reducedMotion: this.reducedMotion,
      active: LAYERS.filter((l) => (this.layers[l.id] || 0) > 0.001).map((l) => l.id)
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
