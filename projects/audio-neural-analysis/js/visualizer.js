/* Audio Neural Analysis — 2D spectrum halo + live 12→16→4 network visualizer */

import { GENRE_ORDER, GENRE_COLORS, GENRE_NAMES } from './config.js';
import { t } from './i18n.js';

const TAU = Math.PI * 2;

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export class Visualizer {
  constructor(spectrumCanvas, networkCanvas) {
    this.spectrum = spectrumCanvas;
    this.network = networkCanvas;
    this.sctx = spectrumCanvas ? spectrumCanvas.getContext('2d') : null;
    this.nctx = networkCanvas ? networkCanvas.getContext('2d') : null;
    this.sSize = { w: 0, h: 0, dpr: 1 };
    this.nSize = { w: 0, h: 0, dpr: 1 };
    this.ro = null;
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.resize());
      if (this.spectrum) this.ro.observe(this.spectrum);
      if (this.network) this.ro.observe(this.network);
    }
    this.resize();
  }

  fit(canvas, ctx, store) {
    if (!canvas || !ctx) return null;
    const cw = Math.max(1, canvas.clientWidth || window.innerWidth);
    const ch = Math.max(1, canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (store.w !== cw || store.h !== ch || store.dpr !== dpr) {
      store.w = cw;
      store.h = ch;
      store.dpr = dpr;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: cw, h: ch };
  }

  resize() {
    this.fit(this.spectrum, this.sctx, this.sSize);
    this.fit(this.network, this.nctx, this.nSize);
  }

  /** Spectrum halo + genre arcs drawn around the 3D core. */
  drawSpectrum(db, confs, opts = {}) {
    if (!this.sctx) return;
    const size = this.fit(this.spectrum, this.sctx, this.sSize);
    if (!size) return;
    const ctx = this.sctx;
    const { w, h } = size;
    const cx = w / 2;
    const cy = h / 2;
    const mobile = w < 760;
    const R = mobile ? Math.min(w * 0.34, h * 0.25, 300) : Math.min(w * 0.3, h * 0.33, 300);
    const time = opts.time || 0;
    const running = Boolean(opts.running);
    const energy = clamp(opts.energy || 0, 0, 1);
    const fallbackCore = Boolean(opts.fallbackCore);
    const winner = opts.winnerIndex;

    ctx.clearRect(0, 0, w, h);

    // soft central aura
    const auraColor = winner !== undefined && winner >= 0 ? GENRE_COLORS[GENRE_ORDER[winner]] : '#7c5cff';
    const aura = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R * 1.55);
    aura.addColorStop(0, running ? 'rgba(124,160,255,0.14)' : 'rgba(124,92,255,0.08)');
    aura.addColorStop(0.45, running ? 'rgba(0,212,255,0.06)' : 'rgba(0,212,255,0.03)');
    aura.addColorStop(1, 'rgba(5,7,26,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.55, 0, TAU);
    ctx.fill();

    // spectrum bars
    const bars = 72;
    const nb = db ? db.length : 0;
    ctx.lineCap = 'round';
    for (let i = 0; i < bars; i += 1) {
      let amp;
      if (running && db && nb) {
        const bi = Math.min(nb - 1, Math.floor((i / bars) * nb));
        const value = Number.isFinite(db[bi]) ? db[bi] : -100;
        amp = clamp((value + 90) / 90, 0, 1);
      } else {
        amp = 0.05 + 0.045 * (0.5 + 0.5 * Math.sin(i * 0.42 + time * 1.3)) + 0.025 * (0.5 + 0.5 * Math.sin(i * 0.17 - time * 0.7));
      }
      const a = (i / bars) * TAU - Math.PI / 2;
      const r1 = R;
      const r2 = R + 2 + amp * R * 0.3 + (running ? energy * 3 : 0);
      const hue = 190 + i * 1.15;
      ctx.strokeStyle = `hsla(${hue}, 92%, ${56 + amp * 18}%, ${0.24 + amp * 0.68})`;
      ctx.lineWidth = mobile ? 1.8 : 2.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    // guide rings
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,200,255,0.10)';
    ctx.setLineDash([2, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.06, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // genre arcs
    const seg = Math.PI / 2;
    const arcR = R * 1.13;
    const labelR = R * 1.3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < 4; k += 1) {
      const conf = clamp(confs && confs[k] !== undefined ? confs[k] : 0, 0, 1);
      const color = GENRE_COLORS[GENRE_ORDER[k]];
      const a0 = -Math.PI / 2 + k * seg;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.2 + conf * 0.78;
      ctx.lineWidth = (mobile ? 2.5 : 3) + conf * (mobile ? 8 : 11);
      ctx.shadowColor = color;
      ctx.shadowBlur = conf * 16;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, a0 + 0.08, a0 + seg - 0.08);
      ctx.stroke();
      ctx.restore();

      const la = a0 + seg / 2;
      const lx = cx + Math.cos(la) * labelR;
      const ly = cy + Math.sin(la) * labelR;
      ctx.save();
      ctx.globalAlpha = running ? 0.45 + conf * 0.55 : 0.5;
      ctx.fillStyle = conf > 0.35 ? color : '#9c97bd';
      ctx.font = `${conf > 0.35 ? 800 : 700} ${mobile ? 9 : 10.5}px Inter, system-ui, sans-serif`;
      ctx.fillText(GENRE_NAMES[GENRE_ORDER[k]].toUpperCase(), lx, ly);
      ctx.restore();
    }

    // 2D fallback core when WebGL/GLB is unavailable
    if (fallbackCore) {
      this.drawFallbackCore(ctx, cx, cy, R * 0.48, time, running, energy, auraColor);
    }
  }

  drawFallbackCore(ctx, cx, cy, radius, time, running, energy, color) {
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.35);
    glow.addColorStop(0, 'rgba(190,220,255,0.4)');
    glow.addColorStop(0.45, 'rgba(124,92,255,0.22)');
    glow.addColorStop(1, 'rgba(5,7,26,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.35, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(160,220,255,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 1.02, radius * 0.36, 0.5 + time * 0.12, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,160,255,0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 1.12, radius * 0.48, -0.4 - time * 0.08, 0, TAU);
    ctx.stroke();

    const pulse = 1 + energy * 0.12;
    const coreGrad = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, radius * 0.05, cx, cy, radius * 0.7 * pulse);
    coreGrad.addColorStop(0, '#f0f7ff');
    coreGrad.addColorStop(0.35, color);
    coreGrad.addColorStop(1, 'rgba(40,30,100,0.65)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.7 * pulse, 0, TAU);
    ctx.fill();

    for (let i = 0; i < 16; i += 1) {
      const a = time * 0.2 + (i / 16) * TAU;
      const rr = radius * (0.95 + 0.08 * Math.sin(time * 1.4 + i));
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.62;
      ctx.fillStyle = `rgba(120,220,255,${0.35 + 0.35 * Math.sin(time * 2 + i)})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + (running ? energy * 1.2 : 0), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Live 12→16→4 network graph inside the glass panel. */
  drawNetwork(features, hidden, outs, opts = {}) {
    if (!this.nctx) return;
    const size = this.fit(this.network, this.nctx, this.nSize);
    if (!size) return;
    const ctx = this.nctx;
    const { w, h } = size;
    ctx.clearRect(0, 0, w, h);
    const counts = [12, 16, 4];
    const xs = [w * 0.1, w * 0.5, w * 0.9];
    const top = 12;
    const bottom = h - 22;
    const pos = (layer, i) => ({
      x: xs[layer],
      y: counts[layer] === 1 ? (top + bottom) / 2 : top + (i / (counts[layer] - 1)) * (bottom - top)
    });
    const time = opts.time || 0;
    const active = Boolean(opts.running);
    const feats = features || new Float32Array(12);
    const hid = hidden || new Float32Array(16);
    const out = outs || new Float32Array(4);

    // all connections (very faint)
    ctx.strokeStyle = 'rgba(130,160,255,0.075)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let l = 0; l < 2; l += 1) {
      for (let i = 0; i < counts[l]; i += 1) {
        const a = pos(l, i);
        for (let j = 0; j < counts[l + 1]; j += 1) {
          const b = pos(l + 1, j);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
      }
    }
    ctx.stroke();

    // highlighted input→hidden edges for strongest features
    const topInputs = Array.from(feats)
      .map((v, i) => ({ v: Number.isFinite(v) ? v : 0, i }))
      .sort((a, b) => b.v - a.v)
      .slice(0, active ? 4 : 0)
      .filter((d) => d.v > 0.25);
    for (const { v, i } of topInputs) {
      const a = pos(0, i);
      const alpha = 0.08 + clamp(v, 0, 1) * 0.14;
      ctx.strokeStyle = `rgba(110,225,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let j = 0; j < 16; j += 1) {
        const b = pos(1, j);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }

    // highlighted hidden→output edges for strongest hidden neurons
    const topHidden = Array.from(hid)
      .map((v, j) => ({ v: Math.abs(Number.isFinite(v) ? v : 0), j }))
      .sort((a, b) => b.v - a.v)
      .slice(0, active ? 5 : 0)
      .filter((d) => d.v > 0.15);
    for (const { v, j } of topHidden) {
      const a = pos(1, j);
      const alpha = 0.08 + clamp(v, 0, 1) * 0.16;
      ctx.strokeStyle = `rgba(160,180,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const b = pos(2, k);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }

    // input nodes
    for (let i = 0; i < 12; i += 1) {
      const p = pos(0, i);
      const v = clamp(Number.isFinite(feats[i]) ? feats[i] : 0, 0, 1);
      const r = 2.1 + v * 1.7;
      ctx.fillStyle = v >= 0.5
        ? `rgba(90,225,255,${(0.35 + v * 0.65).toFixed(3)})`
        : `rgba(150,125,255,${(0.32 + v * 0.6).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
    }

    // hidden nodes
    for (let j = 0; j < 16; j += 1) {
      const p = pos(1, j);
      const v = clamp(Math.abs(Number.isFinite(hid[j]) ? hid[j] : 0), 0, 1);
      const pulse = active ? 0.25 * Math.sin(time * 4 + j) : 0;
      const r = 1.9 + v * 2.1 + pulse * 0.3;
      ctx.fillStyle = `rgba(140,235,255,${(0.26 + v * 0.72).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, r), 0, TAU);
      ctx.fill();
    }

    // output genre nodes
    for (let k = 0; k < 4; k += 1) {
      const p = pos(2, k);
      const v = clamp(Number.isFinite(out[k]) ? out[k] : 0, 0, 1);
      const color = GENRE_COLORS[GENRE_ORDER[k]];
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 4 + v * 14;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.3 + v * 0.7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 + v * 3.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // column labels
    ctx.fillStyle = 'rgba(176,168,210,0.7)';
    ctx.font = '700 8px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('inputLabel'), xs[0] + 4, h - 8);
    ctx.fillText(t('hiddenLabel'), xs[1], h - 8);
    ctx.fillText(t('outputLabel'), xs[2] - 4, h - 8);
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    if (this.ro) this.ro.disconnect();
  }
}
