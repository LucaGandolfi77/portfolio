/* Canvas drawing: the mirrored camera image, the upper-body skeleton, the racket on the chosen hand,
   the pointer trail in fallback mode. No game logic here. */
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];

/** Maps image-normalised landmark coordinates to canvas pixels (object-fit: cover, mirrored). */
export function makeMapper(W, H, vw, vh) {
  const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
  return { s, dw, dh, ox, oy, pt: (p) => ({ x: ox + (1 - p.x) * dw, y: oy + p.y * dh }) };
}

export function drawBackdrop(ctx, W, H, video, dim = 0.45) {
  ctx.fillStyle = '#07140d'; ctx.fillRect(0, 0, W, H);
  if (!video || !video.videoWidth) return null;
  const m = makeMapper(W, H, video.videoWidth, video.videoHeight);
  ctx.save(); ctx.translate(m.ox + m.dw, m.oy); ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, m.dw, m.dh); ctx.restore();
  ctx.fillStyle = `rgba(4,12,8,${dim})`; ctx.fillRect(0, 0, W, H);
  return m;
}

export function drawSkeleton(ctx, m, img, hand) {
  if (!img) return;
  const vis = (i) => (img[i].visibility ?? 1) >= 0.5;
  ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(190,255,120,.75)';
  for (const [a, b] of BONES) {
    if (!vis(a) || !vis(b)) continue;
    const p = m.pt(img[a]), q = m.pt(img[b]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  if (vis(0)) { const n = m.pt(img[0]); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(n.x, n.y, 7, 0, 7); ctx.fill(); }
  for (const i of [15, 16]) {
    if (!vis(i)) continue;
    const p = m.pt(img[i]); const mine = (hand === 'right' && i === 16) || (hand === 'left' && i === 15);
    ctx.fillStyle = mine ? '#7CFF3A' : 'rgba(255,255,255,.7)';
    ctx.beginPath(); ctx.arc(p.x, p.y, mine ? 9 : 6, 0, 7); ctx.fill();
  }
}

/** A toy racket along the forearm (elbow -> wrist) of the racket hand. */
export function drawRacket(ctx, m, img, hand, glow = 0) {
  if (!img || !hand) return;
  const e = hand === 'right' ? 14 : 13, w = hand === 'right' ? 16 : 15;
  if ((img[w].visibility ?? 1) < 0.5 || (img[e].visibility ?? 1) < 0.4) return;
  const a = m.pt(img[e]), b = m.pt(img[w]);
  const ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.max(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.9);
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
  ctx.strokeStyle = '#d9b27a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(len * 0.55, 0); ctx.stroke();
  ctx.shadowColor = '#7CFF3A'; ctx.shadowBlur = 8 + glow * 24;
  ctx.strokeStyle = '#7CFF3A'; ctx.lineWidth = 6; ctx.fillStyle = 'rgba(124,255,58,.18)';
  ctx.beginPath(); ctx.ellipse(len * 0.55 + len * 0.36, 0, len * 0.36, len * 0.28, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawFraming(ctx, W, H, progress, hint) {
  // a body-shaped guide
  const cx = W / 2, top = H * 0.12, bot = H * 0.95;
  ctx.save(); ctx.setLineDash([10, 10]); ctx.lineWidth = 3;
  ctx.strokeStyle = progress >= 1 ? '#7CFF3A' : 'rgba(255,255,255,.45)';
  ctx.beginPath(); ctx.arc(cx, top + (bot - top) * 0.1, (bot - top) * 0.07, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - (bot - top) * 0.2, top + (bot - top) * 0.24); ctx.lineTo(cx + (bot - top) * 0.2, top + (bot - top) * 0.24);
  ctx.lineTo(cx + (bot - top) * 0.15, bot); ctx.lineTo(cx - (bot - top) * 0.15, bot); ctx.closePath(); ctx.stroke();
  ctx.restore();
}

export function drawTrail(ctx, trail, now) {
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i], age = (now - b.t) / 500;
    if (age > 1) continue;
    ctx.strokeStyle = `rgba(124,255,58,${1 - age})`; ctx.lineWidth = 10 * (1 - age) + 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}
