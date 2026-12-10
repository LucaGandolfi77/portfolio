/**
 * Shareable Result Card Generator (Offline High-DPI Canvas PNG)
 */

import { formatPercentile } from './scoring.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatDuration(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function buildSummaryText(result) {
  const modeLabel = result.mode === 'standard'
    ? 'Standard Assessment (36 Matrices)'
    : result.mode === 'quick'
      ? 'Quick Screening (18 Matrices)'
      : 'Practice Session';
  return [
    `Raven's Progressive Matrices — Fluid IQ Assessment`,
    `Estimated IQ: ${result.iq} (95% CI: ${result.ciLow}–${result.ciHigh})`,
    `Classification: ${result.classification.band} · Percentile ${formatPercentile(result.percentile)}`,
    `Score: ${result.rawScore}/${result.totalItems} (${result.accuracyPct}%) · Time: ${formatDuration(result.totalTimeMs)}`,
    `Mode: ${modeLabel} · Age norm: ${result.ageLabel}`,
    `Educational self-assessment estimate (SD = 15).`
  ].join('\n');
}

export async function renderResultCardBlob(result) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b101b');
  bg.addColorStop(0.55, '#101829');
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 60; x < W; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 60; y < H; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Top emblem & header
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('RAVEN PROGRESSIVE MATRICES  ·  FLUID REASONING', 76, 94);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 50px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.fillText('Cognitive Assessment Report', 76, 156);

  const dateStr = new Date(result.completedAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
  const modeStr = result.mode === 'standard' ? 'Standard 36-Matrix Battery'
    : result.mode === 'quick' ? 'Quick 18-Matrix Screening' : 'Practice Session';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 24px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${modeStr}  ·  Age norm: ${result.ageLabel}  ·  ${dateStr}`, 76, 200);

  // Main IQ Hero Card
  roundRect(ctx, 76, 240, W - 152, 270, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px ui-monospace, monospace';
  ctx.fillText('ESTIMATED FLUID IQ (SD = 15)', 120, 300);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 132px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(String(result.iq), 116, 430);

  // Band pill & right-side metrics
  const pillX = 430;
  roundRect(ctx, pillX, 286, 510, 52, 26);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  ctx.fillStyle = result.classification.color || '#38bdf8';
  ctx.font = '700 26px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(result.classification.band.toUpperCase(), pillX + 26, 321);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 28px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`Percentile ${formatPercentile(result.percentile)}  (z = ${result.zScore >= 0 ? '+' : ''}${result.zScore})`, pillX, 390);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 24px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`95% Confidence Interval: ${result.ciLow} – ${result.ciHigh}`, pillX, 434);
  ctx.fillText(`Accuracy: ${result.rawScore}/${result.totalItems} (${result.accuracyPct}%)  ·  Time: ${formatDuration(result.totalTimeMs)}`, pillX, 474);

  // Normal Distribution Bell Curve Panel
  const bx = 76;
  const by = 544;
  const bw = W - 152;
  const bh = 280;
  roundRect(ctx, bx, by, bw, bh, 24);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px ui-monospace, monospace';
  ctx.fillText('POPULATION DISTRIBUTION (μ = 100, σ = 15)', bx + 36, by + 44);

  const padL = bx + 54;
  const padR = bx + bw - 54;
  const baseY = by + 220;
  const peakH = 136;
  const xOf = (v) => padL + ((v - 55) / 90) * (padR - padL);
  const yOf = (v) => {
    const z = (v - 100) / 15;
    return baseY - Math.exp(-0.5 * z * z) * peakH;
  };

  // Shaded area up to IQ
  ctx.beginPath();
  ctx.moveTo(xOf(55), baseY);
  const clamped = Math.max(55, Math.min(145, result.iq));
  for (let v = 55; v <= clamped; v += 0.5) {
    ctx.lineTo(xOf(v), yOf(v));
  }
  ctx.lineTo(xOf(clamped), baseY);
  ctx.closePath();
  const fillGrad = ctx.createLinearGradient(padL, 0, padR, 0);
  fillGrad.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
  fillGrad.addColorStop(1, 'rgba(56, 189, 248, 0.38)');
  ctx.fillStyle = fillGrad;
  ctx.fill();

  // Curve stroke
  ctx.beginPath();
  for (let v = 55; v <= 145; v += 0.5) {
    if (v === 55) ctx.moveTo(xOf(v), yOf(v));
    else ctx.lineTo(xOf(v), yOf(v));
  }
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Baseline + ticks
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(padL, baseY); ctx.lineTo(padR, baseY); ctx.stroke();

  ctx.font = '600 19px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (const t of [70, 85, 100, 115, 130, 145]) {
    const tx = xOf(t);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(String(t), tx, baseY + 30);
  }

  // Score pin
  const px = xOf(clamped);
  const py = yOf(clamped);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(px, baseY); ctx.lineTo(px, py - 12); ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.textAlign = 'left';

  // Cognitive Domain Breakdown
  const dx = 76;
  const dy = 860;
  const dw = W - 152;
  const dh = 365;
  roundRect(ctx, dx, dy, dw, dh, 24);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px ui-monospace, monospace';
  ctx.fillText('COGNITIVE DOMAIN PROFILE', dx + 36, dy + 46);

  result.domains.forEach((d, idx) => {
    const rowY = dy + 96 + idx * 52;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(d.label, dx + 36, rowY);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${d.correct}/${d.total} (${d.accuracy}%)`, dx + dw - 36, rowY);
    ctx.textAlign = 'left';

    // Bar track
    const barX = dx + 36;
    const barW = dw - 72;
    const barY = rowY + 12;
    roundRect(ctx, barX, barY, barW, 12, 6);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fill();

    const fillW = Math.max(8, (d.accuracy / 100) * barW);
    roundRect(ctx, barX, barY, fillW, 12, 6);
    ctx.fillStyle = d.accuracy >= 75 ? '#34d399' : d.accuracy >= 50 ? '#38bdf8' : '#f59e0b';
    ctx.fill();
  });

  // Footer disclaimer
  ctx.fillStyle = '#64748b';
  ctx.font = '500 18px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Educational fluid-reasoning self-assessment inspired by Raven\'s Progressive Matrices. Not a clinical diagnosis.', 76, H - 56);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export result image'));
    }, 'image/png');
  });
}
