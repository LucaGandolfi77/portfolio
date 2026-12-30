/* AlcoTracker — timeline canvas renderer and hit testing */

import { mealStrength, mealTauMin, toMs } from './model.js';
import { fitCanvas } from './chart.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const pad2 = (n) => String(n).padStart(2, '0');

export const TL_ZOOMS = Object.freeze([24, 12, 6, 3]);

function fmtHM(date, locale) {
  try {
    return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  } catch (err) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }
}

export class TimelineRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.zoomIndex = 0;
    this.start = null;
    this.geom = null;
    this.selectedId = null;
    this.itemLanes = new Map();
  }

  get zoomHours() {
    return TL_ZOOMS[this.zoomIndex];
  }

  windowStart(items, nowMs) {
    let min = nowMs - 2 * 3600000;
    for (const it of items || []) {
      const ts = toMs(it.t);
      if (Number.isFinite(ts)) min = Math.min(min, ts);
    }
    const d = new Date(min);
    d.setMinutes(0, 0, 0);
    return d;
  }

  ensureStart(items, nowMs) {
    const start = this.windowStart(items, nowMs);
    const end = start.getTime() + this.zoomHours * 3600000;
    if (!this.start || this.start.getTime() !== start.getTime() || end < nowMs - 3600000 ||
        start.getTime() > nowMs + 3600000) {
      this.start = start;
    }
    if (this.start.getTime() > nowMs) {
      const d = new Date(nowMs - 2 * 3600000);
      d.setMinutes(0, 0, 0);
      this.start = d;
    }
    return this.start;
  }

  zoom(direction) {
    this.zoomIndex = clamp(this.zoomIndex + direction, 0, TL_ZOOMS.length - 1);
  }

  timeAtClientX(clientX) {
    if (!this.geom || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const f = clamp((x - this.geom.padL) / this.geom.iw, 0, 1);
    return new Date(this.geom.t0 + f * (this.geom.t1 - this.geom.t0));
  }

  hitTest(clientX, clientY, items) {
    if (!this.geom || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const lanes = [this.geom.padT + 13, this.geom.padT + 35];
    let best = null;
    let bestD = 20;
    for (const it of items || []) {
      const ix = this.xOf(toMs(it.t));
      if (ix == null) continue;
      const lane = this.itemLanes.has(it.id) ? this.itemLanes.get(it.id) : 0;
      const iy = lanes[lane % 2];
      const d = Math.hypot(ix - x, iy - y);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  }

  xOf(ms) {
    if (!this.geom) return null;
    return this.geom.padL + ((ms - this.geom.t0) / (this.geom.t1 - this.geom.t0)) * this.geom.iw;
  }

  draw(items, selectedId, nowMs, locale, emptyText, nowLabel = 'ORA') {
    const fit = fitCanvas(this.canvas);
    if (!fit) return;
    const { ctx, W, H } = fit;
    const padL = 44;
    const padR = 16;
    const padT = 44;
    const padB = 30;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    if (iw <= 20 || ih <= 20) return;

    const start = this.ensureStart(items, nowMs);
    const t0 = start.getTime();
    const t1 = t0 + this.zoomHours * 3600000;
    this.geom = { padL, padR, padT, padB, iw, ih, t0, t1, W, H };
    const X = (t) => padL + ((t - t0) / (t1 - t0)) * iw;
    ctx.clearRect(0, 0, W, H);

    const nice = [1, 2, 3, 4, 6, 8, 12, 24];
    const labelEvery = nice.find((s) => s >= this.zoomHours / (W < 480 ? 5 : 8)) || 24;
    for (let h = 0; h <= this.zoomHours; h += 1) {
      const t = t0 + h * 3600000;
      const x = X(t);
      const major = h % labelEvery === 0;
      ctx.strokeStyle = major ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padT - 6);
      ctx.lineTo(x, padT + ih + 4);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = 'rgba(160,174,198,.85)';
        ctx.font = '9px ui-monospace, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtHM(new Date(t), locale), x, padT + ih + 16);
      }
    }

    const xn = X(nowMs);
    if (xn >= padL && xn <= padL + iw) {
      ctx.strokeStyle = 'rgba(125,211,252,.82)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(xn, padT - 12);
      ctx.lineTo(xn, padT + ih + 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#9fe3ff';
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(nowLabel, xn, padT - 18);
    }

    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath();
    ctx.moveTo(padL, padT + ih);
    ctx.lineTo(padL + iw, padT + ih);
    ctx.stroke();

    for (const it of items || []) {
      if (!it.food) continue;
      const s = mealStrength(it.foodFactor);
      const b0 = X(toMs(it.t));
      const b1 = X(toMs(it.t) + mealTauMin(it.foodFactor) * 60000 * 2);
      const left = Math.max(padL, b0);
      const right = Math.min(padL + iw, b1);
      if (right <= left) continue;
      const g = ctx.createLinearGradient(b0, 0, b1, 0);
      g.addColorStop(0, `rgba(255,180,84,${(0.2 * (0.4 + s)).toFixed(2)})`);
      g.addColorStop(1, 'rgba(255,180,84,0)');
      ctx.fillStyle = g;
      ctx.fillRect(left, padT - 4, right - left, ih + 8);
    }

    const lanes = [padT + 13, padT + 35];
    let lane = 0;
    this.itemLanes = new Map();
    for (const it of items || []) {
      const laneIdx = lane % 2;
      this.itemLanes.set(it.id, laneIdx);
      const ts = toMs(it.t);
      const x = X(ts);
      lane += 1;
      if (x < padL - 12 || x > padL + iw + 12) continue;
      const sel = selectedId && it.id === selectedId;
      const y = lanes[laneIdx];
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = sel ? 'rgba(255,180,84,.38)' : it.food ? 'rgba(255,180,84,.16)' : 'rgba(255,255,255,.09)';
      ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(255,180,84,.98)' : it.food ? 'rgba(255,180,84,.42)' : 'rgba(255,255,255,.22)';
      ctx.lineWidth = sel ? 2 : 1;
      ctx.stroke();
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.food ? '🍽️' : (it.em || '🍺'), x, y + 1);
      ctx.strokeStyle = it.food ? 'rgba(255,180,84,.28)' : 'rgba(255,255,255,.13)';
      ctx.beginPath();
      ctx.moveTo(x, y + 13);
      ctx.lineTo(x, padT + ih);
      ctx.stroke();
    }

    if (!items || !items.length) {
      ctx.fillStyle = 'rgba(160,174,198,.65)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emptyText || '', padL + iw / 2, padT + ih / 2);
    }
  }
}
