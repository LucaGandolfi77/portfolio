/* Aviator — the minimal look of the first version: grid, one curve, a paper-simple plane */

import { GROWTH } from './config.js';

export function drawMinimal(ctx, d, w, h) {
  ctx.fillStyle = '#0f1923';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1d2b38';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < w; x += 50) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y < h; y += 50) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();

  const x0 = 24, y0 = h - 170;
  const width = w - 84, height = Math.max(80, y0 - Math.max(200, h * 0.32));
  const time = d.phase === 'ready' ? 0 : Math.log(d.multiplier) / GROWTH;
  const T = Math.max(7, time), M = Math.max(2, d.multiplier);
  const point = s => ({
    x: x0 + (s / T) * width,
    y: y0 - ((Math.exp(GROWTH * s) - 1) / (M - 1)) * height
  });
  const tip = point(time);
  const crashed = d.phase === 'crashed';

  ctx.strokeStyle = '#2c3e50';
  ctx.beginPath(); ctx.moveTo(x0, y0 - height); ctx.lineTo(x0, y0); ctx.lineTo(w - 20, y0); ctx.stroke();

  if (time > 0) {
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const p = point(time * i / 60);
      if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.lineTo(tip.x, y0);
    ctx.lineTo(x0, y0);
    ctx.fillStyle = 'rgba(231,76,60,.1)';
    ctx.fill();
  }

  if (d.jumpedAt) {
    const p = point(Math.log(d.jumpedAt) / GROWTH);
    ctx.fillStyle = '#2ecc71';
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, 7); ctx.fill();
  }

  // after the end the plane leaves the screen
  const gone = crashed ? Math.max(0, 2.4 - d.timer) : 0;
  const before = point(Math.max(0, time - 0.2));
  const angle = time > 0.2 ? Math.atan2(tip.y - before.y, tip.x - before.x) : 0;
  ctx.save();
  ctx.translate(tip.x + gone * gone * w, tip.y - gone * gone * h * 0.4);
  ctx.rotate(angle);
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-18, 10); ctx.lineTo(-18, -10); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-10, -24); ctx.lineTo(10, 0); ctx.fill();
  ctx.restore();
}
