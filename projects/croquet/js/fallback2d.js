/* Crochet Studio 3D — 2D canvas practice table used when WebGL is unavailable */

import { TARGET_PHASE, markerPosition } from './game.js';

const COL_PERFECT = '#ff6b8a';
const COL_GOOD = '#5fd6b5';
const COL_MINT = '#8fd6bb';
const COL_GOLD = '#ffd166';
const COL_WOOD = '#c98d54';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export class Practice2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0;
    this.H = 0;
    this.time = 0;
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
    const W = Math.max(200, Math.round(this.canvas.clientWidth || 420));
    const H = Math.max(220, Math.round(this.canvas.clientHeight || 420));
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

  draw(state, dt = 0) {
    if (!this.ctx || !state) return;
    this.time += dt;
    const ctx = this.ctx;
    const W = this.W || this.canvas.clientWidth || 420;
    const H = this.H || this.canvas.clientHeight || 420;
    ctx.clearRect(0, 0, W, H);
    // craft table gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(255,246,238,0.14)');
    bg.addColorStop(1, 'rgba(255,214,205,0.07)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Swatch grid behind the lane.
    const cols = 14;
    const rows = 7;
    const padX = Math.max(18, W * 0.06);
    const gridW = W - padX * 2;
    const cellW = gridW / cols;
    const gridTop = Math.max(34, H * 0.1);
    const cellH = Math.min(cellW * 0.85, (H * 0.48) / rows);
    const fabric = Array.isArray(state.fabric) ? state.fabric : [];
    const maxCells = cols * rows;
    const offset = Math.max(0, fabric.length - maxCells);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < Math.min(fabric.length, maxCells); i += 1) {
      const grade = fabric[offset + i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = padX + col * cellW + cellW / 2;
      const cy = gridTop + row * cellH + cellH / 2;
      const s = Math.min(1, cellW / 24);
      ctx.strokeStyle = grade === 'perfect' ? COL_PERFECT : COL_GOOD;
      ctx.lineWidth = Math.max(3, 4.6 * s);
      ctx.beginPath();
      ctx.moveTo(cx - 9 * s, cy + 8 * s);
      ctx.lineTo(cx, cy - 9 * s);
      ctx.lineTo(cx + 9 * s, cy + 8 * s);
      ctx.stroke();
    }
    if (!fabric.length) {
      ctx.fillStyle = 'rgba(160,140,128,0.75)';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('· · ·', W / 2, gridTop + cellH * 1.5);
    }

    // Lane rail.
    const laneY = H - Math.max(58, H * 0.16);
    const x0 = padX + 14;
    const x1 = W - padX - 14;
    const span = x1 - x0;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    rr(ctx, padX - 4, laneY - 40, gridW + 8, 80, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, laneY);
    ctx.lineTo(x1, laneY);
    ctx.stroke();

    // Target loop.
    const tx = x0 + span * TARGET_PHASE;
    const pulse = state.status === 'running' && !this.reducedMotion ? Math.sin(this.time * 5.2) * 0.06 : 0;
    const ringR = 26 + pulse * 20 + Math.min(8, (state.combo || 0) * 0.8);
    ctx.fillStyle = 'rgba(255,209,102,0.16)';
    ctx.beginPath();
    ctx.arc(tx, laneY, ringR + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COL_GOLD;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(tx, laneY, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COL_MINT;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(tx, laneY, ringR + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Hook marker.
    const phase = markerPosition(state);
    const hx = x0 + span * phase;
    const bob = state.status === 'running' && !this.reducedMotion ? Math.sin(this.time * 7) * 2 : 0;
    ctx.save();
    ctx.translate(hx, laneY + bob);
    ctx.strokeStyle = COL_WOOD;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(24, -12);
    ctx.lineTo(-4, 2);
    ctx.quadraticCurveTo(-20, 8, -18, -10);
    ctx.quadraticCurveTo(-16, -24, -2, -20);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-2, -20, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Labels
    ctx.fillStyle = 'rgba(236,228,220,0.72)';
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('3D → 2D FALLBACK', padX, 12);
  }

  debugInfo() {
    return {
      kind: 'fallback2d',
      loaded: Boolean(this.ctx),
      width: this.W,
      height: this.H,
      triangles: 0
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
