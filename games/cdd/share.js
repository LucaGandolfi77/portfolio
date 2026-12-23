/* Cena della Ditta 2026 — shareable PNG cards (4:5 Instagram format)
 * Draws poster cards with the same Red Curtain language as the hub and either
 * opens the native share sheet (when files can be shared) or downloads a PNG.
 */

const W = 1080;
const H = 1350;
const DISPLAY = 'Impact, "Arial Narrow", "Arial Black", sans-serif';
const SANS = '"Segoe UI", "Avenir Next", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function clip(ctx, text, maxWidth) {
  let str = String(text == null ? '' : text);
  if (ctx.measureText(str).width <= maxWidth) return str;
  while (str.length > 1 && ctx.measureText(str + '…').width > maxWidth) str = str.slice(0, -1);
  return str.trimEnd() + '…';
}

function drawBackground(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1a050c');
  bg.addColorStop(0.55, '#3d0812');
  bg.addColorStop(1, '#12040a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  /* Velvet curtain folds */
  const folds = ['#3a0710', '#6b0e1c', '#4c0a15', '#7a1220', '#30060d'];
  let fx = -50;
  let i = 0;
  while (fx < W + 50) {
    const fw = 52 + ((i * 37) % 34);
    const g = ctx.createLinearGradient(fx, 0, fx + fw, 0);
    g.addColorStop(0, 'rgba(8, 2, 5, 0.88)');
    g.addColorStop(0.34, folds[i % folds.length]);
    g.addColorStop(0.66, folds[(i + 1) % folds.length]);
    g.addColorStop(1, 'rgba(8, 2, 5, 0.88)');
    ctx.fillStyle = g;
    ctx.fillRect(fx, 0, fw + 1, H);
    fx += fw * 0.84;
    i++;
  }

  /* Warm spotlight */
  const spot = ctx.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, W * 0.74);
  spot.addColorStop(0, 'rgba(255, 196, 96, 0.22)');
  spot.addColorStop(0.6, 'rgba(255, 120, 60, 0.07)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  const vig = ctx.createLinearGradient(0, 0, 0, H);
  vig.addColorStop(0, 'rgba(6, 1, 3, 0.72)');
  vig.addColorStop(0.24, 'rgba(6, 1, 3, 0)');
  vig.addColorStop(0.8, 'rgba(6, 1, 3, 0)');
  vig.addColorStop(1, 'rgba(6, 1, 3, 0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  /* Scalloped valance with gold trim and tassels */
  const swags = 6;
  const sw = W / swags;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 84);
  for (let k = swags - 1; k >= 0; k--) {
    ctx.quadraticCurveTo(k * sw + sw / 2, 152, k * sw, 84);
  }
  ctx.closePath();
  const vg = ctx.createLinearGradient(0, 0, 0, 160);
  vg.addColorStop(0, '#7a1220');
  vg.addColorStop(1, '#4c0a15');
  ctx.fillStyle = vg;
  ctx.fill();
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 84);
  for (let k = 0; k < swags; k++) {
    ctx.quadraticCurveTo(k * sw + sw / 2, 152, (k + 1) * sw, 84);
  }
  ctx.stroke();
  ctx.fillStyle = '#d9a441';
  for (let k = 0; k <= swags; k++) {
    const tx = k * sw;
    ctx.beginPath();
    ctx.arc(tx, 86, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(tx - 5, 92, 10, 26);
  }
  ctx.restore();
}

function drawMarquee(ctx, lang) {
  const lines = lang === 'en' ? ['COMPANY', 'DINNER'] : ['CENA DELLA', 'DITTA'];
  ctx.save();
  ctx.translate(W / 2, 266);
  ctx.rotate(-2.5 * Math.PI / 180);
  ctx.transform(1, 0, -0.09, 1, 0, 0);
  let size = 168;
  const maxW = 860;
  const setFont = () => { ctx.font = `italic 900 ${size}px ${DISPLAY}`; };
  setFont();
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > maxW) {
    size = Math.floor(size * maxW / widest);
    setFont();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lh = size * 0.84;
  const top = -((lines.length - 1) * lh) / 2;
  const paint = (dx, dy, color, strokeW, fill) => {
    lines.forEach((line, idx) => {
      const yy = top + idx * lh + dy;
      if (strokeW > 0) {
        ctx.lineWidth = strokeW;
        ctx.strokeStyle = color;
        ctx.strokeText(line, dx, yy);
      }
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillText(line, dx, yy);
      }
    });
  };
  ctx.save();
  ctx.shadowColor = 'rgba(4, 1, 2, 0.65)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 12;
  paint(8, 10, '#fff7e6', size * 0.22 + 16, '#fff7e6');
  ctx.restore();
  paint(3, 4, '#110507', size * 0.16 + 10, '#110507');
  const grad = ctx.createLinearGradient(0, -size, 0, size * 1.2);
  grad.addColorStop(0, '#fffab2');
  grad.addColorStop(0.36, '#ffe34d');
  grad.addColorStop(0.7, '#ffc61a');
  grad.addColorStop(1, '#f09d00');
  paint(0, 0, '#ffdc3d', 0, grad);
  ctx.restore();
}

function drawHeader(ctx, lang) {
  drawBackground(ctx);
  drawMarquee(ctx, lang);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.font = `italic 600 35px ${SERIF}`;
  ctx.fillStyle = '#fff3dc';
  ctx.fillText(lang === 'en' ? '“We don’t want the moon…”' : '«Non voglio mica la luna…»', W / 2, 472);
  ctx.font = `800 23px ${SANS}`;
  ctx.fillStyle = '#f4cf7a';
  ctx.fillText(lang === 'en'
    ? "FIDENZA · 19 DECEMBER 2026 · YEAR '26"
    : "FIDENZA · 19 DICEMBRE 2026 · ANNO '26", W / 2, 516);
  ctx.restore();
}

function drawCard(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 18;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(48, 11, 19, 0.97)');
  grad.addColorStop(0.55, 'rgba(20, 6, 11, 0.97)');
  grad.addColorStop(1, 'rgba(34, 8, 14, 0.97)');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 38);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(244, 207, 122, 0.55)';
  rr(ctx, x, y, w, h, 38);
  ctx.stroke();
  const accent = ctx.createLinearGradient(x + 80, 0, x + w - 80, 0);
  accent.addColorStop(0, 'rgba(255, 220, 61, 0)');
  accent.addColorStop(0.5, '#ffdc3d');
  accent.addColorStop(1, 'rgba(255, 220, 61, 0)');
  ctx.fillStyle = accent;
  ctx.fillRect(x + 90, y + 16, w - 180, 5);
  ctx.restore();
}

function drawFooter(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffdc3d';
  ctx.font = `italic 900 32px ${DISPLAY}`;
  ctx.fillText('@cena_della_ditta', W / 2, 1292);
  ctx.fillStyle = 'rgba(255, 243, 220, 0.72)';
  ctx.font = `600 23px ${SANS}`;
  ctx.fillText('Via Michele Leoni 12 · Fidenza', W / 2, 1330);
  ctx.restore();
}

function drawResult(ctx, p) {
  const lang = p.lang === 'en' ? 'en' : 'it';
  drawHeader(ctx, lang);
  const x = 80;
  const y = 552;
  const w = 920;
  const h = 712;
  const cx = W / 2;
  drawCard(ctx, x, y, w, h);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  /* Game title */
  const titleText = String(p.title || '').toUpperCase();
  let titleSize = 34;
  const setTitle = () => { ctx.font = `800 ${titleSize}px ${SANS}`; };
  setTitle();
  const titleW = ctx.measureText(titleText).width;
  if (titleW > w - 140) {
    titleSize = Math.max(20, Math.floor(titleSize * (w - 140) / titleW));
    setTitle();
  }
  ctx.fillStyle = '#ffdc3d';
  ctx.fillText(titleText, cx, y + 58);

  /* Medal */
  ctx.font = `92px ${EMOJI}`;
  ctx.fillText(p.medal || '—', cx, y + 140);

  /* Score */
  ctx.font = `italic 900 152px ${DISPLAY}`;
  ctx.fillStyle = '#ffdc3d';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowOffsetY = 6;
  ctx.fillText(String(p.score), cx, y + 250);
  ctx.shadowOffsetY = 0;
  ctx.font = `800 23px ${SANS}`;
  ctx.fillStyle = '#f4cf7a';
  ctx.fillText(String(p.scoreLabel || '').toUpperCase(), cx, y + 340);

  let cursor = y + 390;
  if (p.record) {
    const label = String(p.recordLabel || '').toUpperCase();
    ctx.font = `900 24px ${SANS}`;
    const pillW = Math.max(260, ctx.measureText(label).width + 72);
    const pillH = 46;
    rr(ctx, cx - pillW / 2, cursor - pillH / 2, pillW, pillH, 23);
    ctx.fillStyle = '#ffdc3d';
    ctx.fill();
    ctx.fillStyle = '#140608';
    ctx.fillText(label, cx, cursor + 1);
    cursor += 62;
  }
  if (p.next) {
    ctx.font = `600 25px ${SANS}`;
    ctx.fillStyle = 'rgba(255, 243, 220, 0.78)';
    ctx.fillText(clip(ctx, p.next, w - 120), cx, cursor);
    cursor += 40;
  }
  if (p.message) {
    ctx.font = `italic 600 28px ${SERIF}`;
    ctx.fillStyle = '#fff3dc';
    ctx.fillText(clip(ctx, p.message, w - 120), cx, cursor + 4);
    cursor += 46;
  }

  /* Stat rows */
  const lines = (p.lines || []).slice(0, 4);
  const bonuses = [];
  if (p.unlockText) bonuses.push('★ ' + p.unlockText + ' ★');
  if (p.dailyText) bonuses.push('★ ' + p.dailyText + ' ★');
  const limitY = y + h - (bonuses.length ? 100 : 38);
  let rowY = Math.max(cursor + 14, y + 486);
  const rows = Math.min(lines.length, Math.max(0, Math.floor((limitY - rowY) / 44)));
  for (let i = 0; i < rows; i++) {
    const row = lines[i];
    const yy = rowY + 20;
    ctx.textAlign = 'left';
    ctx.font = `600 26px ${SANS}`;
    ctx.fillStyle = 'rgba(255, 243, 220, 0.76)';
    ctx.fillText(clip(ctx, row.label, w - 360), x + 70, yy);
    ctx.textAlign = 'right';
    ctx.font = `italic 900 31px ${DISPLAY}`;
    ctx.fillStyle = '#f4cf7a';
    ctx.fillText(clip(ctx, row.value, 280), x + w - 70, yy + 1);
    ctx.strokeStyle = 'rgba(244, 207, 122, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.moveTo(x + 70, rowY + 42);
    ctx.lineTo(x + w - 70, rowY + 42);
    ctx.stroke();
    ctx.setLineDash([]);
    rowY += 44;
  }
  if (bonuses.length) {
    ctx.textAlign = 'center';
    ctx.font = `900 24px ${SANS}`;
    ctx.fillStyle = '#ffdc3d';
    bonuses.slice(0, 2).forEach((line, i) => {
      ctx.fillText(clip(ctx, line, w - 100), cx, y + h - 64 + i * 32);
    });
  }
  ctx.restore();
  drawFooter(ctx);
}

function drawPagella(ctx, p) {
  const lang = p.lang === 'en' ? 'en' : 'it';
  drawHeader(ctx, lang);
  const x = 80;
  const y = 552;
  const w = 920;
  const h = 712;
  const cx = W / 2;
  drawCard(ctx, x, y, w, h);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 23px ${SANS}`;
  ctx.fillStyle = '#f4cf7a';
  ctx.fillText(clip(ctx, String(p.kicker || '').toUpperCase(), w - 120), cx, y + 46);

  /* Title */
  const title = String(p.title || '').toUpperCase();
  let tsize = 62;
  const setTitle = () => { ctx.font = `italic 900 ${tsize}px ${DISPLAY}`; };
  setTitle();
  const tw = ctx.measureText(title).width;
  if (tw > w - 120) {
    tsize = Math.max(34, Math.floor(tsize * (w - 120) / tw));
    setTitle();
  }
  ctx.fillStyle = '#ffdc3d';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
  ctx.shadowOffsetY = 4;
  ctx.fillText(title, cx, y + 104);
  ctx.shadowOffsetY = 0;

  /* Rank pill */
  const rank = String(p.rank || '').toUpperCase();
  ctx.font = `900 23px ${SANS}`;
  const rw = Math.min(w - 100, Math.max(320, ctx.measureText(rank).width + 120));
  const rh = 46;
  const ry = y + 154;
  rr(ctx, cx - rw / 2, ry - rh / 2, rw, rh, 23);
  const rg = ctx.createLinearGradient(cx - rw / 2, 0, cx + rw / 2, 0);
  rg.addColorStop(0, '#c4182c');
  rg.addColorStop(1, '#7d0d1a');
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 207, 122, 0.65)';
  ctx.lineWidth = 2;
  rr(ctx, cx - rw / 2, ry - rh / 2, rw, rh, 23);
  ctx.stroke();
  ctx.fillStyle = '#ffdc3d';
  ctx.fillText(clip(ctx, '★ ' + rank + ' ★', rw - 36), cx, ry + 1);

  /* Total */
  ctx.font = `italic 900 126px ${DISPLAY}`;
  ctx.fillStyle = '#ffdc3d';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowOffsetY = 5;
  ctx.fillText(String(p.total), cx, y + 262);
  ctx.shadowOffsetY = 0;
  ctx.font = `800 22px ${SANS}`;
  ctx.fillStyle = '#f4cf7a';
  ctx.fillText(String(p.totalLabel || '').toUpperCase(), cx, y + 330);

  /* Per-game rows: one column for the five courses, two columns
   * (courses | after dinner) once extra games are on the card. */
  const all = p.rows || [];
  const twoCols = all.length > 5;
  const columns = twoCols ? [all.slice(0, 5), all.slice(5, 10)] : [all.slice(0, 5)];
  const rowH = 48;
  const gap = 28;
  const colW = twoCols ? (w - 132 - gap) / 2 : w - 132;
  let rowY = y + 360;
  let maxY = rowY;
  columns.forEach((rows, c) => {
    const left = x + 66 + c * (colW + gap);
    let yRow = rowY;
    for (const row of rows) {
      const yy = yRow + rowH / 2;
      ctx.textAlign = 'left';
      ctx.font = `600 ${twoCols ? 19 : 25}px ${SANS}`;
      ctx.fillStyle = '#fff3dc';
      ctx.fillText(clip(ctx, row.name, colW - (twoCols ? 118 : 264)), left, yy);
      ctx.textAlign = 'right';
      ctx.font = `italic 900 ${twoCols ? 24 : 30}px ${DISPLAY}`;
      ctx.fillStyle = '#ffdc3d';
      ctx.fillText(clip(ctx, `${row.medal} ${row.score}`, twoCols ? 112 : 240), left + colW, yy + 1);
      ctx.strokeStyle = 'rgba(244, 207, 122, 0.2)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 8]);
      ctx.beginPath();
      ctx.moveTo(left, yRow + rowH - 2);
      ctx.lineTo(left + colW, yRow + rowH - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      yRow += rowH;
    }
    maxY = Math.max(maxY, yRow);
  });
  rowY = maxY;

  ctx.textAlign = 'center';
  const streakText = `${p.streakLabel || ''}: 🔥 ${p.streak || 0} · ${p.bestLabel || ''}: ${p.bestStreak || 0}`.toUpperCase();
  ctx.font = `800 24px ${SANS}`;
  ctx.fillStyle = '#f4cf7a';
  ctx.fillText(clip(ctx, streakText, w - 120), cx, rowY + 26);
  ctx.font = `italic 600 26px ${SERIF}`;
  ctx.fillStyle = 'rgba(255, 243, 220, 0.82)';
  ctx.fillText(clip(ctx, p.seeYou || '', w - 100), cx, rowY + 68);
  ctx.restore();
  drawFooter(ctx);
}

function toBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('canvas export unavailable'));
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('canvas export failed'));
    }, 'image/png');
  });
}

async function deliver(blob, filename, title, text) {
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && typeof navigator.share === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title, text });
      return 'shared';
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return 'cancelled';
    /* fall back to a plain download */
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'download';
}

async function render(draw, payload) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d canvas unavailable');
  draw(ctx, payload);
  return toBlob(canvas);
}

export const ShareCard = {
  size: { width: W, height: H },
  async exportResult(payload) {
    const blob = await render(drawResult, payload);
    const lang = payload.lang === 'en' ? 'en' : 'it';
    const slug = String(payload.slug || 'result').replace(/[^a-z0-9-]/gi, '');
    const filename = `cena-della-ditta-26-${slug || 'result'}.png`;
    const title = lang === 'en'
      ? `Company Dinner 2026 — ${payload.title}`
      : `Cena della Ditta 2026 — ${payload.title}`;
    const text = `${payload.title}: ${payload.score} ${String(payload.scoreLabel || '').toLowerCase()} · @cena_della_ditta`;
    return deliver(blob, filename, title, text);
  },
  async exportPagella(payload) {
    const blob = await render(drawPagella, payload);
    const filename = 'cena-della-ditta-26-pagella.png';
    const lang = payload.lang === 'en' ? 'en' : 'it';
    const title = lang === 'en'
      ? 'Company Dinner 2026 — Dinner Report Card'
      : 'Cena della Ditta 2026 — Pagella della Cena';
    const text = `${payload.rank} · ${payload.total} ${String(payload.totalLabel || '').toLowerCase()} · @cena_della_ditta`;
    return deliver(blob, filename, title, text);
  }
};
