import { getMoonPhase, type DrawnCardEntry, type ReadingSynthesis } from '../data/oracleTools';
import type { DeckTheme } from '../data/tarotDeck';

export async function shareReadingPoster(
  spreadName: string,
  question: string,
  drawn: DrawnCardEntry[],
  synthesis: ReadingSynthesis,
  deck: DeckTheme,
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(540, 420, 80, 540, 960, 1200);
  bg.addColorStop(0, '#2a1548');
  bg.addColorStop(0.55, '#110820');
  bg.addColorStop(1, '#06030c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  ctx.strokeStyle = deck.frameColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(42, 42, 996, 1836);
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, 952, 1792);

  const moon = getMoonPhase();
  ctx.fillStyle = deck.frameColor;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ ARCANA SANCTUARY 3D ✦', 540, 146);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(spreadName.toUpperCase(), 540, 228);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText(`${moon.emoji} ${moon.phase} (${moon.illumination}%) · ${deck.name}`, 540, 286);

  if (question.trim()) {
    ctx.fillStyle = '#fde68a';
    ctx.font = 'italic 32px Georgia, serif';
    ctx.fillText(`"${question.trim().slice(0, 62)}"`, 540, 356);
  }

  // Drawn cards list (up to 5 featured cards)
  const shown = drawn.slice(0, 5);
  let y = 450;
  for (const d of shown) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(110, y, 860, 162);
    ctx.strokeStyle = deck.frameColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(110, y, 860, 162);

    ctx.fillStyle = deck.frameColor;
    ctx.font = '72px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.card.glyph, 195, y + 104);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${d.positionLabel.toUpperCase()}${d.reversed ? ' · REVERSED' : ''}`, 275, y + 54);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(`${d.card.roman} · ${d.card.name}`, 275, y + 104);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(d.card.keywords.slice(0, 4).join(' · '), 275, y + 140);
    y += 188;
  }

  // Synthesis box
  const sy = Math.max(y + 24, 1420);
  ctx.fillStyle = 'rgba(212,168,67,0.12)';
  ctx.fillRect(110, sy, 860, 290);
  ctx.strokeStyle = deck.frameColor;
  ctx.strokeRect(110, sy, 860, 290);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(synthesis.headline, 540, sy + 60);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '26px Georgia, serif';
  wrapText(ctx, synthesis.narrative, 540, sy + 116, 780, 38);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Arcana Sanctuary 3D · Offline iPhone PWA', 540, 1810);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) return;

  const file = new File([blob], `arcana-reading-${Date.now()}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ title: `Arcana Sanctuary — ${spreadName}`, files: [file] });
      return;
    } catch {
      // fallback to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const words = text.split(' ');
  let line = '';
  let y = startY;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, y);
      line = w;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, y);
}
