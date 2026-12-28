/**
 * Shareable Result Card Generator — Liquid Glass edition.
 * Everything is drawn offline on a high-DPI Canvas so the report matches the
 * on-screen glass language without any external asset.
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

function radial(ctx, x, y, radius, inner, outer) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1350);
}

function glassPanel(ctx, x, y, w, h, r) {
  ctx.save();
  // Soft drop shadow beneath the glass sheet.
  ctx.shadowColor = 'rgba(0, 0, 0, .38)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  roundRect(ctx, x, y, w, h, r);
  const fill = ctx.createLinearGradient(x, y, x + w, y + h);
  fill.addColorStop(0, 'rgba(255, 255, 255, .15)');
  fill.addColorStop(0.45, 'rgba(255, 255, 255, .07)');
  fill.addColorStop(1, 'rgba(255, 255, 255, .045)');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();

  // Specular gradient rim.
  roundRect(ctx, x, y, w, h, r);
  const rim = ctx.createLinearGradient(x, y, x + w, y + h);
  rim.addColorStop(0, 'rgba(255, 255, 255, .62)');
  rim.addColorStop(0.35, 'rgba(255, 255, 255, .12)');
  rim.addColorStop(0.7, 'rgba(255, 255, 255, .1)');
  rim.addColorStop(1, 'rgba(255, 255, 255, .34)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner top highlight.
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  const top = ctx.createLinearGradient(0, y, 0, y + 70);
  top.addColorStop(0, 'rgba(255, 255, 255, .14)');
  top.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(x, y, w, 70);
  ctx.restore();
}

function mono(ctx, size, weight = 600) {
  ctx.font = `${weight} ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
}
function sans(ctx, size, weight = 500) {
  ctx.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif`;
}

export async function renderResultCardBlob(result) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  /* ── Night aurora background ─────────────────────────────────────────── */
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#070a16');
  bg.addColorStop(0.52, '#111938');
  bg.addColorStop(1, '#24184a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  radial(ctx, 150, 60, 620, 'rgba(77, 224, 255, .34)', 'rgba(77, 224, 255, 0)');
  radial(ctx, 1010, 180, 620, 'rgba(153, 121, 255, .34)', 'rgba(153, 121, 255, 0)');
  radial(ctx, 820, 1320, 600, 'rgba(255, 152, 118, .22)', 'rgba(255, 152, 118, 0)');
  radial(ctx, 80, 1300, 520, 'rgba(84, 242, 200, .16)', 'rgba(84, 242, 200, 0)');

  // Subtle grain dots for a tactile print feel.
  ctx.fillStyle = 'rgba(255, 255, 255, .035)';
  for (let i = 0; i < 900; i++) {
    const gx = (i * 197.3) % W;
    const gy = (i * 331.7 + 41 * i * i) % H;
    ctx.fillRect(gx, gy, 2, 2);
  }

  /* ── Header ──────────────────────────────────────────────────────────── */
  const tiles = [0, 1, 2, 0, 1, 2, 0, 1, 2];
  for (let i = 0; i < 9; i++) {
    const tx = 76 + (i % 3) * 15;
    const ty = 62 + Math.floor(i / 3) * 15;
    roundRect(ctx, tx, ty, 11, 11, 3);
    if (i === 8) {
      ctx.strokeStyle = '#ffc27a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (i === 4) {
      ctx.fillStyle = '#8fe9ff';
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(245, 248, 255, ${tiles[i] === 1 ? .82 : .48})`;
      ctx.fill();
    }
  }
  mono(ctx, 20, 700);
  ctx.fillStyle = '#8fe9ff';
  ctx.fillText("RAVEN'S PROGRESSIVE MATRICES  ·  FLUID REASONING", 130, 84);

  sans(ctx, 52, 760);
  ctx.fillStyle = '#f5f8ff';
  ctx.fillText('Cognitive Assessment Report', 76, 164);

  const dateStr = new Date(result.completedAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
  const modeStr = result.mode === 'standard' ? 'Standard 36-Matrix Battery'
    : result.mode === 'quick' ? 'Quick 18-Matrix Screening' : 'Practice Session';
  sans(ctx, 23, 500);
  ctx.fillStyle = 'rgba(218, 228, 250, .68)';
  ctx.fillText(`${modeStr}  ·  Age norm: ${result.ageLabel}  ·  ${dateStr}`, 76, 208);

  /* ── IQ hero glass card ──────────────────────────────────────────────── */
  glassPanel(ctx, 76, 246, W - 152, 278, 32);

  ctx.save();
  roundRect(ctx, 76, 246, W - 152, 278, 32);
  ctx.clip();
  radial(ctx, 230, 400, 270, 'rgba(143, 233, 255, .24)', 'rgba(143, 233, 255, 0)');
  ctx.restore();

  mono(ctx, 18, 700);
  ctx.fillStyle = 'rgba(218, 228, 250, .62)';
  ctx.fillText('ESTIMATED FLUID IQ  ·  SD = 15', 116, 300);

  const iqGrad = ctx.createLinearGradient(112, 330, 390, 452);
  iqGrad.addColorStop(0, '#ffffff');
  iqGrad.addColorStop(0.58, '#c6f3ff');
  iqGrad.addColorStop(1, '#d2c2ff');
  sans(ctx, 146, 800);
  ctx.fillStyle = iqGrad;
  ctx.fillText(String(result.iq), 110, 444);

  // Classification pill next to the score.
  const bandColor = result.classification.color || '#8fe9ff';
  sans(ctx, 21, 750);
  const bandText = String(result.classification.band).toUpperCase();
  const bandW = ctx.measureText(bandText).width + 42;
  const bandX = W - 76 - 34 - bandW;
  roundRect(ctx, bandX, 284, bandW, 46, 23);
  ctx.fillStyle = 'rgba(255, 255, 255, .09)';
  ctx.fill();
  ctx.strokeStyle = bandColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = bandColor;
  ctx.fillText(bandText, bandX + 21, 315);

  const rightX = 446;
  sans(ctx, 26, 650);
  ctx.fillStyle = '#f1f6ff';
  ctx.fillText(`Percentile ${formatPercentile(result.percentile)}  ·  z = ${result.zScore >= 0 ? '+' : ''}${result.zScore}`, rightX, 392);

  sans(ctx, 22, 500);
  ctx.fillStyle = 'rgba(218, 228, 250, .68)';
  ctx.fillText(`95% Confidence Interval: ${result.ciLow} – ${result.ciHigh}`, rightX, 430);
  ctx.fillText(`Accuracy: ${result.rawScore}/${result.totalItems} (${result.accuracyPct}%)  ·  ${formatDuration(result.totalTimeMs)}`, rightX, 466);
  ctx.fillText(`Measurement error: SEM ±${result.sem}  ·  ${result.ageLabel} norms`, rightX, 502);

  /* ── Bell curve glass card ───────────────────────────────────────────── */
  const bx = 76;
  const by = 550;
  const bw = W - 152;
  const bh = 278;
  glassPanel(ctx, bx, by, bw, bh, 28);

  mono(ctx, 18, 700);
  ctx.fillStyle = 'rgba(218, 228, 250, .62)';
  ctx.fillText('POPULATION DISTRIBUTION  ·  μ = 100  ·  σ = 15', bx + 34, by + 42);

  const padL = bx + 58;
  const padR = bx + bw - 58;
  const baseY = by + 224;
  const peakH = 130;
  const xOf = (v) => padL + ((v - 55) / 90) * (padR - padL);
  const yOf = (v) => {
    const z = (v - 100) / 15;
    return baseY - Math.exp(-0.5 * z * z) * peakH;
  };
  const clamped = Math.max(55, Math.min(145, result.iq));

  // 95% confidence band under the curve.
  ctx.beginPath();
  ctx.moveTo(xOf(Math.max(55, result.ciLow)), baseY);
  for (let v = Math.max(55, result.ciLow); v <= Math.min(145, result.ciHigh); v += 0.5) {
    ctx.lineTo(xOf(v), yOf(v));
  }
  ctx.lineTo(xOf(Math.min(145, result.ciHigh)), baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 194, 122, .18)';
  ctx.fill();

  // Shaded percentile area up to the user's IQ.
  ctx.beginPath();
  ctx.moveTo(xOf(55), baseY);
  for (let v = 55; v <= clamped; v += 0.5) ctx.lineTo(xOf(v), yOf(v));
  ctx.lineTo(xOf(clamped), baseY);
  ctx.closePath();
  const area = ctx.createLinearGradient(padL, 0, padR, 0);
  area.addColorStop(0, 'rgba(143, 233, 255, .12)');
  area.addColorStop(1, 'rgba(188, 168, 255, .48)');
  ctx.fillStyle = area;
  ctx.fill();

  // Curve with a soft glow.
  ctx.save();
  ctx.beginPath();
  for (let v = 55; v <= 145; v += 0.5) {
    if (v === 55) ctx.moveTo(xOf(v), yOf(v));
    else ctx.lineTo(xOf(v), yOf(v));
  }
  ctx.strokeStyle = '#8fe9ff';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(143, 233, 255, .55)';
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.restore();

  // Baseline and ticks.
  ctx.strokeStyle = 'rgba(255, 255, 255, .22)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(padL, baseY); ctx.lineTo(padR, baseY); ctx.stroke();

  ctx.textAlign = 'center';
  mono(ctx, 18, 600);
  for (const t of [70, 85, 100, 115, 130, 145]) {
    const tx = xOf(t);
    ctx.fillStyle = 'rgba(218, 228, 250, .7)';
    ctx.fillText(String(t), tx, baseY + 30);
  }

  // Score pin and label.
  const px = xOf(clamped);
  const py = yOf(clamped);
  ctx.strokeStyle = '#ffc27a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, baseY); ctx.lineTo(px, py - 14); ctx.stroke();
  ctx.save();
  ctx.shadowColor = 'rgba(255, 194, 122, .7)';
  ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#ffc27a';
  ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#2a1704';
  ctx.fill();

  const badgeX = Math.max(padL + 40, Math.min(padR - 40, px));
  roundRect(ctx, badgeX - 42, Math.max(by + 58, py - 50), 84, 30, 15);
  ctx.fillStyle = '#ffc27a';
  ctx.fill();
  mono(ctx, 16, 750);
  ctx.fillStyle = '#2a1704';
  ctx.fillText(`IQ ${result.iq}`, badgeX, Math.max(by + 58, py - 50) + 21);
  ctx.textAlign = 'left';

  /* ── Domain profile glass card ───────────────────────────────────────── */
  const dx = 76;
  const dy = 856;
  const dw = W - 152;
  const dh = 362;
  glassPanel(ctx, dx, dy, dw, dh, 28);

  mono(ctx, 18, 700);
  ctx.fillStyle = 'rgba(218, 228, 250, .62)';
  ctx.fillText('COGNITIVE DOMAIN PROFILE', dx + 34, dy + 44);

  result.domains.forEach((d, idx) => {
    const rowY = dy + 96 + idx * 51;
    sans(ctx, 21, 620);
    ctx.fillStyle = '#eef4ff';
    ctx.fillText(d.label, dx + 34, rowY);

    mono(ctx, 18, 600);
    ctx.fillStyle = 'rgba(218, 228, 250, .6)';
    ctx.textAlign = 'right';
    ctx.fillText(`${d.correct}/${d.total} (${d.accuracy}%)`, dx + dw - 34, rowY);
    ctx.textAlign = 'left';

    const barX = dx + 34;
    const barW = dw - 68;
    const barY = rowY + 12;
    roundRect(ctx, barX, barY, barW, 11, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, .09)';
    ctx.fill();

    const fillW = Math.max(10, (d.accuracy / 100) * barW);
    roundRect(ctx, barX, barY, fillW, 11, 6);
    if (d.accuracy >= 75) {
      ctx.fillStyle = '#7cf2c6';
    } else if (d.accuracy >= 50) {
      ctx.fillStyle = '#8fe9ff';
    } else {
      ctx.fillStyle = '#ffc27a';
    }
    ctx.fill();
  });

  /* ── Footer ──────────────────────────────────────────────────────────── */
  sans(ctx, 18, 500);
  ctx.fillStyle = 'rgba(218, 228, 250, .48)';
  ctx.fillText("Educational fluid-reasoning self-assessment inspired by Raven's Progressive Matrices.", 76, 1264);
  ctx.fillText('Not a clinical diagnosis. Generated locally on your device.', 76, 1292);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export result image'));
    }, 'image/png');
  });
}
