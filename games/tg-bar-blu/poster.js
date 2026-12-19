import { tg } from './config.js';
import { votes } from './game.js';

function wrap(ctx, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = (lines.at(-1) + ' ' + word).trim();
    if (ctx.measureText(line).width > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = line;
  }
  return lines;
}

export async function makePoster(result) {
  const globe = new Image();
  globe.src = './globe.svg';
  await globe.decode().catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  function block(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function text(str, x, y, size, color = 'white', width = 952, slant = false) {
    ctx.fillStyle = color;
    ctx.font = (slant ? 'italic ' : '') + 'bold ' + size + 'px Arial';
    ctx.fillText(str, x, y, width);
  }
  const yellow = '#ffe236';
  const blue = ctx.createLinearGradient(0, 0, 950, 1100);
  blue.addColorStop(0, '#08299a');
  blue.addColorStop(.4, '#0658ef');
  blue.addColorStop(1, '#04123c');
  block(0, 0, 1080, 1920, blue);
  for (let y = 0; y < 1920; y += 6) block(0, y, 1080, 1, '#00113a33');
  if (globe.naturalWidth) ctx.drawImage(globe, 666, 40, 390, 272);
  text(tg.nome, 64, 190, 96, 'white', 620, true);
  text(result.date + '    /    ' + votes(result.total).toUpperCase(), 70, 260, 38, yellow);
  block(0, 330, 1080, 110, '#de0028');
  text((result.isFinal ? tg.anno : result.label).toUpperCase(), 64, 405, 56, 'white', 952, true);
  block(0, 440, 1080, 8, yellow);

  // La finale può avere fino a 15 titoli se tutte le selezioni finiscono in parità.
  const height = Math.floor(1140 / result.rows.length);
  const size = Math.min(56, Math.floor((height - 16) / 2.4));
  result.rows.forEach((row, i) => {
    const y = 490 + i * height;
    block(48, y, 984, height - 10, row.won ? '#0646c6' : '#081d59');
    if (row.won) block(48, y, 9, height - 10, yellow);
    const stat = Math.min(43, size);
    const separate = height > 170;
    const width = separate ? 904 : 670;
    ctx.font = 'bold ' + size + 'px Arial';
    const lines = wrap(ctx, row.title, width);
    const dy = Math.min(size * 1.15, (height - (separate ? 96 : 26)) / lines.length);
    const first = y + (height - (separate ? 76 : 14) - lines.length * dy) / 2 + dy * .8;
    lines.forEach((line, j) => text(line, 88, first + j * dy, Math.min(size, dy * .91), 'white', width));
    text(votes(row.count) + '  ·  ' + row.percent + '%', separate ? 88 : 775,
      separate ? y + height - 48 : y + height / 2, stat, yellow, separate ? 900 : 235);
    block(88, y + height - 28, 904, 7, '#456bb4');
    block(88, y + height - 28, 904 * row.percent / 100, 7, yellow);
  });
  ctx.font = 'bold 42px Arial';
  wrap(ctx, result.comment, 944).forEach((line, i) => text(line, 68, 1705 + i * 54, 42, yellow));
  text(tg.firma, 68, 1850, 32, '#c6d6ff');
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = 0;
    if (blob) resolve(new File([blob], 'tg-bar-blu.png', { type: 'image/png' }));
    else reject(new Error('PNG non disponibile'));
  }, 'image/png'));
}

export function download(file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
