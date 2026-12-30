/* AlcoTracker — accessible canvas chart for the BAC curve */

import { bacAt, peakInfo, toMs } from './model.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const pad2 = (n) => String(n).padStart(2, '0');

function roundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function fitCanvas(canvas) {
  if (!canvas) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  if (!W || !H) return null;
  const w = Math.round(W * dpr);
  const h = Math.round(H * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx, W, H, dpr };
}

function timeLabel(date, spanH, locale) {
  try {
    if (spanH > 36) {
      return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  } catch (err) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }
}

export function chartBounds(curve, markers, nowMs) {
  let t0;
  let t1;
  if (curve && curve.length) {
    t0 = Math.min(toMs(curve[0].t), nowMs);
    t1 = Math.max(toMs(curve[curve.length - 1].t), nowMs);
  } else {
    t0 = nowMs - 3600000;
    t1 = nowMs + 3600000;
  }
  for (const marker of markers || []) {
    const ts = toMs(marker.t);
    if (!Number.isFinite(ts)) continue;
    if (ts < t0) t0 = ts;
    if (ts > t1) t1 = ts;
  }
  t0 -= 10 * 60000;
  t1 += 10 * 60000;
  const quantum = 30 * 60000;
  t0 = Math.floor(t0 / quantum) * quantum;
  t1 = Math.ceil(t1 / quantum) * quantum;
  if (t1 - t0 < 30 * 60000) t1 = t0 + 30 * 60000;
  return { t0, t1 };
}

export function drawChart(canvas, opts) {
  const fit = fitCanvas(canvas);
  if (!fit) return null;
  const { ctx, W, H } = fit;
  const curve = Array.isArray(opts.curve) ? opts.curve : [];
  const markers = Array.isArray(opts.markers) ? opts.markers : [];
  const nowMs = opts.nowMs;
  const limit = Number(opts.limit);
  const locale = opts.locale || 'it-IT';
  const padL = 50;
  const padR = 16;
  const padT = 26;
  const padB = 54;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  if (iw <= 20 || ih <= 20) return null;

  const { t0, t1 } = chartBounds(curve, markers, nowMs);
  let maxBac = Math.max(0.6, limit > 0 ? limit * 1.2 : 0.6);
  for (const c of curve) if (c.bac > maxBac) maxBac = c.bac;
  maxBac = Math.min(4, Math.max(0.6, Math.ceil(maxBac * 1.2 * 10) / 10));

  const X = (t) => padL + ((t - t0) / (t1 - t0)) * iw;
  const Y = (b) => padT + ih - (b / maxBac) * ih;
  const state = { W, H, padL, padR, padT, padB, iw, ih, t0, t1, maxBac, curve, X, Y };
  ctx.clearRect(0, 0, W, H);

  if (limit > 0 && maxBac > limit) {
    const yL = Y(limit);
    const g = ctx.createLinearGradient(0, yL, 0, padT);
    g.addColorStop(0, 'rgba(255,107,107,.18)');
    g.addColorStop(1, 'rgba(255,107,107,.035)');
    ctx.fillStyle = g;
    ctx.fillRect(padL, padT, iw, yL - padT);
    ctx.strokeStyle = 'rgba(255,107,107,.16)';
    ctx.lineWidth = 1;
    for (let x = padL; x < padL + iw; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, yL);
      ctx.lineTo(x - 7, yL + 7);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(140,170,220,.1)';
  ctx.lineWidth = 1;
  ctx.font = '9px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i += 1) {
    const y = padT + (ih * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + iw, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(160,174,198,.8)';
    ctx.fillText((maxBac * (1 - i / 4)).toFixed(1), padL - 7, y);
  }

  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath();
  ctx.moveTo(padL, Y(0));
  ctx.lineTo(padL + iw, Y(0));
  ctx.stroke();

  const spanH = (t1 - t0) / 3600000;
  const wanted = W < 480 ? 4 : 6;
  const nice = [1, 2, 3, 4, 6, 8, 12, 24];
  const stepH = nice.find((s) => s >= spanH / wanted) || 24;
  const first = new Date(t0);
  first.setMinutes(0, 0, 0);
  if (first.getTime() < t0) first.setHours(first.getHours() + 1);
  const base = new Date(first);
  base.setHours(0, 0, 0, 0);
  let tick = base.getTime() + (first.getHours() - (first.getHours() % stepH)) * 3600000;
  if (tick < t0) tick += stepH * 3600000;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '9px ui-monospace, Menlo, monospace';
  ctx.fillStyle = 'rgba(160,174,198,.85)';
  for (let t = tick; t <= t1; t += stepH * 3600000) {
    const xt = X(t);
    if (xt >= padL && xt <= padL + iw) {
      ctx.strokeStyle = 'rgba(255,255,255,.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xt, padT);
      ctx.lineTo(xt, padT + ih);
      ctx.stroke();
    }
    ctx.fillText(timeLabel(new Date(t), spanH, locale), xt, H - 34);
  }

  // Limit line + pill (also at 0.0, sitting on the baseline).
  const yL = Y(clamp(limit, 0, maxBac));
  ctx.strokeStyle = 'rgba(255,107,107,.9)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(padL, yL);
  ctx.lineTo(padL + iw, yL);
  ctx.stroke();
  ctx.setLineDash([]);
  if (opts.limitLabelText) {
    ctx.font = 'bold 9px system-ui, sans-serif';
    const label = opts.limitLabelText;
    const lw = ctx.measureText(label).width + 14;
    const ly = clamp(yL - 18, padT + 1, padT + ih - 17);
    roundedRect(ctx, padL + 5, ly, lw, 15, 7);
    ctx.fillStyle = 'rgba(255,107,107,.18)';
    ctx.fill();
    ctx.fillStyle = '#ff9d9d';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, padL + 12, ly + 8);
  }

  if (curve.length) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, iw, ih);
    ctx.clip();

    const area = ctx.createLinearGradient(0, padT, 0, padT + ih);
    area.addColorStop(0, 'rgba(255,180,84,.28)');
    area.addColorStop(1, 'rgba(94,234,212,.02)');
    ctx.beginPath();
    ctx.moveTo(X(toMs(curve[0].t)), Y(0));
    for (const c of curve) ctx.lineTo(X(toMs(c.t)), Y(c.bac));
    ctx.lineTo(X(toMs(curve[curve.length - 1].t)), Y(0));
    ctx.closePath();
    ctx.fillStyle = area;
    ctx.fill();

    const line = ctx.createLinearGradient(0, Y(0), 0, Y(maxBac));
    line.addColorStop(0, '#5eead4');
    line.addColorStop(Math.min(1, 0.5 / maxBac), '#ffd08a');
    line.addColorStop(Math.min(1, 0.8 / maxBac), '#ff8a5c');
    line.addColorStop(1, '#ff6b6b');
    ctx.beginPath();
    curve.forEach((c, i) => {
      const x = X(toMs(c.t));
      const y = Y(c.bac);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = line;
    ctx.lineWidth = 2.7;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255,180,84,.42)';
    ctx.shadowBlur = 9;
    ctx.stroke();
    ctx.shadowBlur = 0;

    const pk = peakInfo(curve);
    if (pk && pk.bac > 0.005) {
      const px = X(toMs(pk.t));
      const py = Y(pk.bac);
      ctx.fillStyle = '#ffb454';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,180,84,.35)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.stroke();
      const txt = pk.bac.toFixed(2);
      ctx.font = 'bold 9px ui-monospace, Menlo, monospace';
      const tw = ctx.measureText(txt).width + 12;
      const tx = clamp(px - tw / 2, padL + 2, padL + iw - tw - 2);
      const ty = clamp(py - 25, padT + 2, padT + ih - 18);
      roundedRect(ctx, tx, ty, tw, 15, 7);
      ctx.fillStyle = 'rgba(255,180,84,.2)';
      ctx.fill();
      ctx.fillStyle = '#ffd08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, tx + tw / 2, ty + 8);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(160,174,198,.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.emptyText || '', padL + iw / 2, padT + ih / 2);
  }

  const xn = X(nowMs);
  if (xn >= padL && xn <= padL + iw) {
    ctx.strokeStyle = 'rgba(125,211,252,.78)';
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(xn, padT);
    ctx.lineTo(xn, padT + ih);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = opts.nowLabel || 'ORA';
    ctx.font = 'bold 8px system-ui, sans-serif';
    const ow = ctx.measureText(label).width + 12;
    const ox = clamp(xn - ow / 2, padL, padL + iw - ow);
    roundedRect(ctx, ox, padT - 2, ow, 14, 7);
    ctx.fillStyle = 'rgba(125,211,252,.18)';
    ctx.fill();
    ctx.fillStyle = '#9fe3ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ox + ow / 2, padT + 5);
  }

  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const marker of markers) {
    const x = X(toMs(marker.t));
    if (x < padL - 4 || x > padL + iw + 4) continue;
    ctx.strokeStyle = marker.food ? 'rgba(255,180,84,.45)' : 'rgba(255,255,255,.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, H - 26);
    ctx.lineTo(x, H - 20);
    ctx.stroke();
    ctx.fillStyle = marker.food ? 'rgba(255,180,84,.95)' : 'rgba(255,255,255,.82)';
    ctx.fillText(marker.food ? '🍽️' : (marker.em || '🍺'), x, H - 12);
  }
  return state;
}

export function chartBacAtX(state, clientX, rectLeft) {
  if (!state) return null;
  const x = clientX - rectLeft;
  if (x < state.padL || x > state.padL + state.iw) return null;
  const ms = state.t0 + ((x - state.padL) / state.iw) * (state.t1 - state.t0);
  return { x, ms, bac: bacAt(state.curve, new Date(ms)) };
}

export function drawHover(canvasOverlay, state, x, bac) {
  if (!canvasOverlay || !state) return;
  const ctx = canvasOverlay.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, state.W, state.H);
  if (x == null || bac == null) return;
  const y = state.Y(bac);
  ctx.strokeStyle = 'rgba(255,255,255,.38)';
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, state.padT);
  ctx.lineTo(x, state.padT + state.ih);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd08a';
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

export function clearHover(canvasOverlay) {
  if (!canvasOverlay) return;
  const ctx = canvasOverlay.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, canvasOverlay.clientWidth, canvasOverlay.clientHeight);
}
