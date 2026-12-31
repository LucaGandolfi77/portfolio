/* Morse Studio — oscilloscope and transmission timeline (glass canvas) */
import { normalizeSymbols } from './codec.js';

export class Visualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    this.theme = '';
    this.palette = {
      grid: 'rgba(110,231,255,.10)',
      axis: 'rgba(110,231,255,.20)',
      wave: '#6ee7ff',
      active: '#ffd166',
      text: 'rgba(170,195,230,.78)',
      progress: 'rgba(255,209,102,.08)',
      cursor: 'rgba(255,255,255,.75)'
    };
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  paletteForTheme() {
    const theme = document.documentElement.dataset.theme || 'dark';
    if (this.theme === theme) return this.palette;
    this.theme = theme;
    try {
      const style = getComputedStyle(this.canvas);
      const read = (name, fallback) => (style.getPropertyValue(name) || '').trim() || fallback;
      this.palette = {
        grid: read('--ms-grid', 'rgba(110,231,255,.10)'),
        axis: read('--ms-axis', 'rgba(110,231,255,.20)'),
        wave: read('--ms-wave', '#6ee7ff'),
        active: read('--ms-wave-active', '#ffd166'),
        text: read('--ms-plot-text', 'rgba(170,195,230,.78)'),
        progress: read('--ms-progress', 'rgba(255,209,102,.08)'),
        cursor: read('--ms-cursor', 'rgba(255,255,255,.75)')
      };
    } catch (e) { /* keep defaults */ }
    return this.palette;
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(200, r.width || 600);
    this.h = Math.max(80, r.height || 130);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  draw(scene = {}) {
    const ctx = this.ctx, w = this.w, h = this.h;
    const pal = this.paletteForTheme();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = pal.axis;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    const seq = normalizeSymbols(scene.morse || '');
    const tokens = seq.split(/\s+/).filter(Boolean);
    const intervals = [];
    let unit = 0;
    for (const tk of tokens) {
      if (tk === '/') { unit += 7; continue; }
      for (const c of tk) {
        const len = c === '.' ? 1 : c === '-' ? 3 : 0;
        if (len) intervals.push([unit, unit + len]);
        unit = len + 1;
      }
      unit += 2;
    }
    const totalUnits = Math.max(1, unit);
    const amplitude = h * 0.34;
    const freq = (scene.freq || 700) / 90;
    const time = scene.playing ? (scene.time || 0) : 0;

    ctx.beginPath();
    let cursor = 0;
    for (let x = 0; x < w; x++) {
      const u = (x / w) * totalUnits;
      while (cursor < intervals.length && intervals[cursor][1] <= u) cursor += 1;
      const on = cursor < intervals.length && u >= intervals[cursor][0] && u < intervals[cursor][1];
      const y = h / 2 + (on ? Math.sin(x * freq * 0.12 + time * 8) * amplitude : 0);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = scene.playing ? pal.active : pal.wave;
    ctx.lineWidth = 1.7;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = scene.playing ? 12 : 5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (scene.progress > 0) {
      const px = Math.min(w, Math.max(0, scene.progress * w));
      ctx.fillStyle = pal.progress;
      ctx.fillRect(0, 0, px, h);
      ctx.strokeStyle = pal.cursor;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    ctx.fillStyle = pal.text;
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(scene.label || 'SIGNAL', 8, 14);
    if (scene.tokenIndex >= 0) {
      ctx.textAlign = 'right';
      ctx.fillText(`SYM ${scene.tokenIndex + 1}`, w - 8, 14);
    }
  }
}
