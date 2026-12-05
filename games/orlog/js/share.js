/** share.js — localized result card PNG and share text. */

import { t } from './i18n.js';

export function resultText(data) {
  const key = data.won ? 'share.victory' : 'share.defeat';
  return t(key, {
    mode: data.mode || '',
    boss: data.boss || '',
    rounds: data.rounds || 1,
    score: data.score || 0,
    combo: data.combo || 1
  });
}

export function drawResultCard(canvas, data) {
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#1a0d07');
  gradient.addColorStop(0.55, '#2b170d');
  gradient.addColorStop(1, '#4a2410');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Warm hearth glow
  const glow = ctx.createRadialGradient(650, 80, 10, 650, 80, 360);
  glow.addColorStop(0, 'rgba(255,176,80,.45)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(231,176,106,.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = '#ffd166';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText(t('share.cardTitle'), 46, 74);

  ctx.fillStyle = data.won ? '#9fe3b4' : '#ff9a8a';
  ctx.font = '800 22px system-ui';
  ctx.fillText(data.won ? t('share.victoryShort') : t('share.defeatShort'), 46, 120);

  ctx.fillStyle = '#f6ead5';
  ctx.font = '800 68px system-ui';
  ctx.fillText(String(data.score || 0), 46, 196);

  ctx.font = '20px system-ui';
  ctx.fillStyle = '#d6b98d';
  ctx.fillText(t('share.cardStats', { mode: data.mode || '', rounds: data.rounds || 1, combo: data.combo || 1 }), 46, 234);

  ctx.fillStyle = '#ffd166';
  ctx.font = '40px Georgia, serif';
  const stars = Number(data.stars) || 0;
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), 46, 294);

  ctx.fillStyle = '#c7a77a';
  ctx.font = '18px system-ui';
  ctx.fillText(`${data.boss || ''} · ${new Date().toLocaleDateString()}`, 46, 348);
}

export async function shareResult(data) {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 400;
  drawResultCard(canvas, data);
  const text = resultText(data);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (blob && navigator.share && navigator.canShare) {
    const file = new File([blob], 'orlog.png', { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: t('share.title'), text }); return 'shared'; }
      catch (e) { /* fall through */ }
    }
  }
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'orlog.png';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => link.remove(), 500);
  try { if (navigator.clipboard) await navigator.clipboard.writeText(text); } catch (e) { /* ignore */ }
  return 'saved';
}
