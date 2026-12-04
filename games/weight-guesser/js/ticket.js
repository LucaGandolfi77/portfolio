/*
 * PESO MASSIMO — il biglietto.
 *
 * Il risultato non è una schermata: è un oggetto di carta che si può portare
 * via. Canvas 2D, Web Share API quando c'è, download quando non c'è.
 */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image: ${src}`));
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function textSpaced(ctx, text, x, y, spacing) {
  const chars = [...String(text)];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, n) => sum + n, 0) + spacing * Math.max(0, chars.length - 1);
  let cursor = x - total / 2;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + spacing;
  }
}

export function ticketText(data, strings) {
  if (data.shareText) return data.shareText;
  const name = data.object.name[data.lang] || data.object.name.it;
  return strings.shareText
    .replace('{name}', name)
    .replace('{guess}', data.guessValueLabel)
    .replace('{weight}', data.weightLabel)
    .replace('{score}', String(data.score));
}

export async function drawTicket(canvas, data, strings) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const W = 1080;
  const H = 1500;
  canvas.width = W;
  canvas.height = H;
  const lang = data.lang === 'en' ? 'en' : 'it';
  const locale = lang === 'en' ? 'en-GB' : 'it-IT';
  const name = data.object.name[lang] || data.object.name.it;
  const category = data.categoryLabel || '';
  const objectSrc = data.sprite || `art/sprites/${data.object.id}.webp`;

  ctx.fillStyle = '#f2e6cf';
  ctx.fillRect(0, 0, W, H);

  // grana della carta
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = '#3a2417';
  for (let i = 0; i < 2600; i += 1) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = Math.random() * 2.2 + 0.4;
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();

  // cornice
  ctx.strokeStyle = '#3b1719';
  ctx.lineWidth = 18;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = 'rgba(59, 23, 25, .45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.setLineDash([]);

  // intestazione
  ctx.fillStyle = '#1c1310';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('PESO MASSIMO', 72, 132);
  ctx.font = '600 18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 19, 16, .56)';
  textSpaced(ctx, 'THE IMPOSSIBLE WEIGHING BOOTH', W / 2, 164, 5);
  ctx.textAlign = 'right';
  ctx.font = '600 17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 19, 16, .5)';
  ctx.fillText(`${data.ticketLabel || 'BIGLIETTO'} N. ${data.ticketNumber}`, W - 72, 132);
  ctx.fillText(data.dateLabel, W - 72, 158);

  // linea
  ctx.strokeStyle = '#1c1310';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 190);
  ctx.lineTo(W - 72, 190);
  ctx.stroke();

  // immagine
  let image = null;
  try {
    image = await loadImage(objectSrc);
  } catch {
    image = null;
  }
  const imgSize = 440;
  const imgX = (W - imgSize) / 2;
  const imgY = 224;
  if (image) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, imgY + imgSize / 2, imgSize / 2.15, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(W / 2, imgY + imgSize / 2, 20, W / 2, imgY + imgSize / 2, imgSize / 2);
    grad.addColorStop(0, 'rgba(255, 247, 224, .9)');
    grad.addColorStop(1, 'rgba(215, 188, 141, .28)');
    ctx.fillStyle = grad;
    ctx.fillRect(imgX, imgY, imgSize, imgSize);
    ctx.drawImage(image, imgX, imgY, imgSize, imgSize);
    ctx.restore();
  } else {
    ctx.strokeStyle = 'rgba(28, 19, 16, .25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(imgX, imgY, imgSize, imgSize);
  }

  // nome
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1c1310';
  ctx.font = '700 56px Georgia, serif';
  const titleLines = wrap(ctx, name, W - 180).slice(0, 2);
  let y = 742;
  for (const line of titleLines) {
    ctx.fillText(line, W / 2, y);
    y += 60;
  }
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 19, 16, .5)';
  textSpaced(ctx, category.toUpperCase(), W / 2, y + 4, 4);

  // peso vero
  y += 54;
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 19, 16, .52)';
  textSpaced(ctx, String(data.trueWeightTitle || 'PESO VERO').toUpperCase(), W / 2, y, 4);
  ctx.font = '700 96px Georgia, serif';
  ctx.fillStyle = '#3b1719';
  ctx.fillText(data.weightLabel, W / 2, y + 92);

  // riga stime
  const boxY = y + 126;
  ctx.strokeStyle = 'rgba(28, 19, 16, .28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(72, boxY);
  ctx.lineTo(W - 72, boxY);
  ctx.stroke();
  ctx.setLineDash([]);

  const col1 = W * 0.3;
  const col2 = W * 0.7;
  ctx.font = '600 15px Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 19, 16, .5)';
  textSpaced(ctx, String(data.guessTitle || 'LA TUA STIMA').toUpperCase(), col1, boxY + 42, 3);
  textSpaced(ctx, String(data.scoreTitle || 'PUNTI').toUpperCase(), col2, boxY + 42, 3);
  ctx.font = '700 48px Georgia, serif';
  ctx.fillStyle = '#1c1310';
  ctx.fillText(data.guessValueLabel, col1, boxY + 94);
  ctx.fillText(String(data.score), col2, boxY + 94);

  // timbro
  if (data.perfect) {
    ctx.save();
    ctx.translate(W - 150, 302);
    ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(77, 107, 58, .72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(77, 107, 58, .8)';
    ctx.font = '700 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    textSpaced(ctx, data.perfectStamp || 'PERFECT', 0, 7, 3);
    ctx.restore();
  }

  // storia
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(28, 19, 16, .68)';
  ctx.font = 'italic 24px Georgia, serif';
  const story = data.object.story[lang] || data.object.story.it;
  const storyLines = wrap(ctx, story, W - 180).slice(0, 3);
  let sy = boxY + 154;
  for (const line of storyLines) {
    ctx.fillText(line, W / 2, sy);
    sy += 32;
  }

  // grado
  if (data.rankLabel) {
    ctx.font = '600 15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(28, 19, 16, .48)';
    textSpaced(ctx, (data.rankTitle || 'GRADO').toUpperCase(), W / 2, sy + 34, 4);
    ctx.font = '700 30px Georgia, serif';
    ctx.fillStyle = '#3b1719';
    ctx.fillText(data.rankLabel, W / 2, sy + 70);
  }

  // footer
  ctx.strokeStyle = 'rgba(28, 19, 16, .25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, H - 98);
  ctx.lineTo(W - 72, H - 98);
  ctx.stroke();
  ctx.fillStyle = 'rgba(28, 19, 16, .44)';
  ctx.font = '600 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(data.footer || 'PESO MASSIMO · OFFLINE PWA', 72, H - 66);
  ctx.textAlign = 'right';
  ctx.fillText(data.url || 'lucagandolfi77.github.io/portfolio/games/weight-guesser/', W - 72, H - 66);

  // tacche di strappo
  ctx.fillStyle = '#21100f';
  for (const cy of [220, H - 220]) {
    ctx.beginPath(); ctx.arc(28, cy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 28, cy, 11, 0, Math.PI * 2); ctx.fill();
  }
  return canvas;
}

export async function ticketBlob(canvas, data, strings) {
  await drawTicket(canvas, data, strings);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png', 1));
}

export async function shareTicket(data, strings) {
  const canvas = document.createElement('canvas');
  const blob = await ticketBlob(canvas, data, strings);
  const text = ticketText(data, strings);
  const file = blob ? new File([blob], `peso-massimo-${data.object.id}.png`, { type: 'image/png' }) : null;
  try {
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      await navigator.share({ files: [file], title: strings.shareTitle, text });
      return { method: 'share' };
    }
  } catch (error) {
    if (error && error.name === 'AbortError') return { method: 'abort' };
  }
  if (blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `peso-massimo-${data.object.id}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return { method: 'download', copied: true };
    }
  } catch {
    /* clipboard negato: resta il download */
  }
  return { method: 'download', copied: false };
}

export { wrap, textSpaced };
