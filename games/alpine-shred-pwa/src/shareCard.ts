import {
  dailyStreakNote,
  dailyThemeLabel,
  formatNumber,
  formatShortDate,
  t
} from './i18n';
import { GameMode, GearType, LightingPreset, MedalTier } from './types';

/**
 * "Alpenglow Share Card": a 1080×1350 (4:5) poster PNG drawn on a 2D canvas
 * with the same warm alpine palette as the game. Uses the native share sheet
 * when file sharing is available, otherwise downloads the PNG.
 */
export const SHARE_CARD_SIZE = { width: 1080, height: 1350 } as const;

const W = SHARE_CARD_SIZE.width;
const H = SHARE_CARD_SIZE.height;
const FONT = '"Segoe UI", "Avenir Next", "Helvetica Neue", Arial, sans-serif';
const CARD_VERSION = '2.0.0';

export type ShareOutcome = 'shared' | 'download' | 'cancelled';

export interface ShareCardPayload {
  mode: GameMode;
  medal: MedalTier;
  score: number;
  bestCombo: number;
  topSpeedKmh: number;
  distance: number;
  gear: GearType;
  dateKey: string;
  dailyNewBest?: boolean;
  dailyStreak?: number;
  lighting?: LightingPreset;
  newlyUnlocked?: string[];
}

export function shareHeadline(payload: ShareCardPayload): string {
  if (payload.mode === 'daily') {
    return payload.dailyNewBest ? t('result.dailyBest') : t('result.dailyComplete');
  }
  if (payload.mode === 'slopestyle') {
    if (payload.medal === 'GOLD') return t('result.gold');
    if (payload.medal === 'SILVER') return t('result.silver');
    if (payload.medal === 'BRONZE') return t('result.bronze');
    return t('result.complete');
  }
  return t('result.complete');
}

export function shareKicker(payload: ShareCardPayload): string {
  if (payload.mode === 'daily') return `${t('result.dailyKicker')} · ${formatShortDate(payload.dateKey)}`;
  if (payload.mode === 'slopestyle') return t('result.slopestyleKicker');
  return t('hud.mode.endless');
}

export function shareFilename(payload: ShareCardPayload): string {
  const score = Math.max(0, Math.round(payload.score));
  if (payload.mode === 'daily') {
    const safeDate = payload.dateKey.replace(/[^0-9-]/g, '') || 'today';
    return `alpine-shred-daily-${safeDate}.png`;
  }
  if (payload.mode === 'endless') {
    return `alpine-shred-endless-${Math.round(payload.distance)}m-${score}.png`;
  }
  return `alpine-shred-slopestyle-${score}.png`;
}

export function buildShareText(payload: ShareCardPayload): { title: string; text: string } {
  const headline = shareHeadline(payload);
  const title = `ALPINE SHRED — ${headline}`;
  const parts = [
    headline,
    `${formatNumber(payload.score)} ${t('hud.score').toLowerCase()}`,
    `${t('result.combo').toLowerCase()} ${formatNumber(payload.bestCombo)}`,
    `${formatNumber(payload.topSpeedKmh)} km/h`
  ];
  if (payload.mode === 'daily' && payload.lighting && payload.dailyStreak) {
    parts.push(dailyStreakNote(dailyThemeLabel(payload.lighting), payload.dailyStreak));
  }
  return { title, text: parts.join(' · ') };
}

/* ── Canvas helpers ───────────────────────────────────────────── */

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string): void {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value;
}

function clipText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  let str = String(text ?? '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ellipsis = '…';
  while (str.length > 1 && ctx.measureText(str + ellipsis).width > maxWidth) str = str.slice(0, -1);
  return `${str.trimEnd()}${ellipsis}`;
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  maxWidth: number,
  startSize: number,
  minSize: number
): number {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${FONT}`;
  }
  return size;
}

function triangle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x - w, y + h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawRidge(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  fill: string
): void {
  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i]![0], points[i]![1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawRiderSilhouette(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  ctx.scale(scale, scale);

  // Snowboard
  ctx.strokeStyle = '#ff7a2e';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, 46);
  ctx.quadraticCurveTo(0, 34, 50, 40);
  ctx.stroke();

  // Legs / trousers
  ctx.fillStyle = '#101828';
  ctx.beginPath();
  ctx.moveTo(-13, 4);
  ctx.quadraticCurveTo(4, -4, 22, 4);
  ctx.lineTo(28, 36);
  ctx.quadraticCurveTo(2, 45, -20, 36);
  ctx.closePath();
  ctx.fill();

  // Jacket
  rr(ctx, -18, -36, 42, 46, 13);
  ctx.fillStyle = '#ff7a2e';
  ctx.fill();

  // Scarf / accent
  ctx.fillStyle = '#7fe3ff';
  rr(ctx, 8, -28, 16, 8, 4);
  ctx.fill();

  // Head
  ctx.beginPath();
  ctx.arc(2, -54, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#101828';
  ctx.fill();

  // Goggles
  ctx.fillStyle = '#7fe3ff';
  rr(ctx, 6, -60, 15, 7, 3.5);
  ctx.fill();

  // Outstretched arm
  ctx.strokeStyle = '#ff7a2e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  ctx.lineTo(-48, -44);
  ctx.stroke();

  ctx.restore();
}

function drawBackgroundScene(ctx: CanvasRenderingContext2D): void {
  // Sky gradient: indigo night → alpenglow sunset → warm snow light
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1027');
  sky.addColorStop(0.26, '#221b44');
  sky.addColorStop(0.48, '#6d3058');
  sky.addColorStop(0.62, '#e05f4c');
  sky.addColorStop(0.72, '#ffb35a');
  sky.addColorStop(0.8, '#ffe0a6');
  sky.addColorStop(1, '#101a30');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Deterministic star field
  let seed = 20261219;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 72; i++) {
    const x = rnd() * W;
    const y = rnd() * 350;
    const r = 0.8 + rnd() * 1.8;
    ctx.globalAlpha = 0.2 + rnd() * 0.65;
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sun with soft alpenglow halo
  const sx = 742;
  const sy = 452;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 310);
  glow.addColorStop(0, 'rgba(255, 240, 200, 0.96)');
  glow.addColorStop(0.22, 'rgba(255, 188, 98, 0.62)');
  glow.addColorStop(0.55, 'rgba(255, 120, 66, 0.22)');
  glow.addColorStop(1, 'rgba(255, 120, 66, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 310, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff2c8';
  ctx.beginPath();
  ctx.arc(sx, sy, 70, 0, Math.PI * 2);
  ctx.fill();

  // Far ridge with snow caps
  drawRidge(
    ctx,
    [
      [0, 566], [104, 478], [198, 520], [322, 416], [430, 522], [560, 456], [686, 522],
      [806, 398], [930, 512], [1010, 458], [1080, 520], [1080, 760], [0, 760]
    ],
    '#6f4d7f'
  );
  triangle(ctx, 322, 416, 42, 46, '#f8e8ef');
  triangle(ctx, 806, 398, 48, 54, '#f8e8ef');
  triangle(ctx, 560, 456, 26, 34, '#efd7e4');

  // Mid ridge
  drawRidge(
    ctx,
    [
      [0, 606], [156, 520], [278, 568], [420, 488], [580, 582], [720, 508], [856, 588],
      [982, 520], [1080, 566], [1080, 780], [0, 780]
    ],
    '#3c2c5c'
  );
  triangle(ctx, 420, 488, 36, 42, '#e9d3e2');
  triangle(ctx, 720, 508, 30, 36, '#e9d3e2');

  // Foreground ridge silhouette
  drawRidge(
    ctx,
    [
      [0, 648], [190, 590], [360, 632], [530, 584], [700, 640], [880, 592], [1080, 630],
      [1080, 800], [0, 800]
    ],
    '#241f40'
  );

  // Snowfield
  ctx.beginPath();
  ctx.moveTo(0, 654);
  ctx.bezierCurveTo(220, 598, 420, 676, 648, 628);
  ctx.bezierCurveTo(824, 590, 962, 650, 1080, 616);
  ctx.lineTo(1080, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  const snow = ctx.createLinearGradient(0, 590, 0, H);
  snow.addColorStop(0, '#fff9f0');
  snow.addColorStop(0.55, '#deecf8');
  snow.addColorStop(1, '#bdd5ec');
  ctx.fillStyle = snow;
  ctx.fill();

  // Soft snow drifts
  ctx.fillStyle = 'rgba(185, 212, 236, 0.55)';
  ctx.beginPath();
  ctx.ellipse(170, 710, 260, 34, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.ellipse(880, 690, 240, 30, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Piste line (orange dye + sunny dashed center)
  const piste = (): void => {
    ctx.beginPath();
    ctx.moveTo(-30, 716);
    ctx.bezierCurveTo(230, 646, 420, 690, 652, 638);
    ctx.bezierCurveTo(824, 598, 966, 648, 1110, 610);
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 122, 46, 0.92)';
  ctx.lineWidth = 30;
  piste();
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 7;
  ctx.setLineDash([22, 28]);
  piste();
  ctx.stroke();
  ctx.restore();

  // Rider silhouette catching air over the ridge line
  drawRiderSilhouette(ctx, 846, 560, 1.05);
}

export function drawShareCard(ctx: CanvasRenderingContext2D, payload: ShareCardPayload): void {
  drawBackgroundScene(ctx);

  // Header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setLetterSpacing(ctx, '7px');
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('ALPENGLOW FREERIDE · 3D PWA', W / 2, 58);
  setLetterSpacing(ctx, '0px');

  ctx.font = `900 92px ${FONT}`;
  ctx.fillStyle = '#fff8ee';
  ctx.shadowColor = 'rgba(6, 8, 20, 0.55)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 5;
  ctx.fillText('ALPINE SHRED', W / 2, 136);
  ctx.shadowOffsetY = 0;

  // Edition pill
  setLetterSpacing(ctx, '4px');
  ctx.font = `900 21px ${FONT}`;
  const edition = 'ALPENGLOW EDITION';
  const pillW = ctx.measureText(edition).width + 54;
  const pillX = W / 2 - pillW / 2;
  const pill = ctx.createLinearGradient(pillX, 0, pillX + pillW, 0);
  pill.addColorStop(0, '#ffb347');
  pill.addColorStop(0.55, '#ff7a2e');
  pill.addColorStop(1, '#ff4d5a');
  rr(ctx, pillX, 188, pillW, 42, 21);
  ctx.fillStyle = pill;
  ctx.fill();
  ctx.fillStyle = '#1b0d08';
  ctx.fillText(edition, W / 2, 210);
  setLetterSpacing(ctx, '0px');

  // Result panel
  const px = 58;
  const py = 664;
  const pw = W - px * 2;
  const ph = 584;
  rr(ctx, px, py, pw, ph, 42);
  const panelBg = ctx.createLinearGradient(0, py, 0, py + ph);
  panelBg.addColorStop(0, 'rgba(22, 28, 52, 0.93)');
  panelBg.addColorStop(0.55, 'rgba(10, 15, 30, 0.95)');
  panelBg.addColorStop(1, 'rgba(28, 20, 36, 0.96)');
  ctx.fillStyle = panelBg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 202, 142, 0.52)';
  ctx.lineWidth = 2.5;
  rr(ctx, px, py, pw, ph, 42);
  ctx.stroke();

  // Warm accent bar on top of the panel
  const bar = ctx.createLinearGradient(px + 40, 0, px + pw - 40, 0);
  bar.addColorStop(0, 'rgba(255, 179, 71, 0)');
  bar.addColorStop(0.28, '#ffb347');
  bar.addColorStop(0.68, '#ff7a2e');
  bar.addColorStop(1, 'rgba(255, 122, 46, 0)');
  ctx.fillStyle = bar;
  rr(ctx, px + 42, py + 10, pw - 84, 5, 2.5);
  ctx.fill();

  // Kicker
  setLetterSpacing(ctx, '4px');
  ctx.font = `800 21px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(clipText(ctx, shareKicker(payload).toUpperCase(), 840), W / 2, py + 52);
  setLetterSpacing(ctx, '0px');

  // Headline
  const headline = shareHeadline(payload);
  const headlineSize = fitFont(ctx, headline, 900, 850, 56, 32);
  ctx.font = `900 ${headlineSize}px ${FONT}`;
  ctx.fillStyle = payload.mode === 'slopestyle' && payload.medal === 'NONE' ? '#fff3e2' : '#ffe2a6';
  ctx.fillText(clipText(ctx, headline, 860), W / 2, py + 116);

  // Huge score
  const scoreText = formatNumber(payload.score);
  const scoreSize = fitFont(ctx, scoreText, 900, 860, 134, 64);
  ctx.font = `900 ${scoreSize}px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowOffsetY = 7;
  ctx.fillText(scoreText, W / 2, py + 228);
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = 'transparent';

  setLetterSpacing(ctx, '6px');
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffd9b8';
  ctx.fillText(t('hud.score').toUpperCase(), W / 2, py + 312);
  setLetterSpacing(ctx, '0px');

  // Divider
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 170, 0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 9]);
  ctx.beginPath();
  ctx.moveTo(px + 70, py + 346);
  ctx.lineTo(px + pw - 70, py + 346);
  ctx.stroke();
  ctx.restore();

  // Stats columns
  const stats: Array<[string, string]> = [
    [formatNumber(payload.bestCombo), t('result.combo')],
    [`${formatNumber(payload.topSpeedKmh)} km/h`, t('result.topSpeed')],
    [`${formatNumber(payload.distance)} m`, t('result.distance')]
  ];
  const colX = [236, W / 2, W - 236];
  stats.forEach(([value, label], idx) => {
    const x = colX[idx]!;
    const valSize = fitFont(ctx, value, 900, 250, 40, 24);
    ctx.font = `900 ${valSize}px ${FONT}`;
    ctx.fillStyle = '#fff6ea';
    ctx.fillText(value, x, py + 396);

    setLetterSpacing(ctx, '2px');
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = '#ffd0a4';
    ctx.fillText(label.toUpperCase(), x, py + 438);
    setLetterSpacing(ctx, '0px');
  });
  ctx.strokeStyle = 'rgba(255, 214, 170, 0.18)';
  ctx.lineWidth = 1.5;
  for (const sepX of [W / 2 - 160, W / 2 + 160]) {
    ctx.beginPath();
    ctx.moveTo(sepX, py + 374);
    ctx.lineTo(sepX, py + 448);
    ctx.stroke();
  }

  // Daily / gear detail lines
  const gearLabel = t(payload.gear === 'skis' ? 'gear.skis' : 'gear.snowboard');
  const infoBits: string[] = [];
  if (payload.mode === 'daily' && payload.lighting && payload.dailyStreak) {
    infoBits.push(dailyStreakNote(dailyThemeLabel(payload.lighting), payload.dailyStreak));
  } else if (payload.mode === 'slopestyle' && payload.lighting) {
    infoBits.push(`${gearLabel} · ${dailyThemeLabel(payload.lighting)}`);
  } else {
    infoBits.push(gearLabel);
  }
  ctx.font = `700 23px ${FONT}`;
  ctx.fillStyle = payload.mode === 'daily' ? '#bfeaff' : '#ffe4c4';
  ctx.fillText(clipText(ctx, infoBits.join(''), 850), W / 2, py + 492);

  const secondaryBits: string[] = [];
  if (payload.mode === 'daily') secondaryBits.push(gearLabel);
  else secondaryBits.push(formatShortDate(payload.dateKey));
  if (payload.newlyUnlocked && payload.newlyUnlocked.length > 0) {
    secondaryBits.push(t('result.unlock', { kits: payload.newlyUnlocked.join(', ') }));
  }
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = '#ffd9b8';
  ctx.fillText(clipText(ctx, secondaryBits.join(' · '), 850), W / 2, py + 530);

  // Panel foot mark
  setLetterSpacing(ctx, '4px');
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 214, 170, 0.56)';
  ctx.fillText('ALPENGLOW FREERIDE · 3D PWA', W / 2, py + 564);
  setLetterSpacing(ctx, '0px');

  // Footer
  setLetterSpacing(ctx, '3px');
  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 232, 206, 0.78)';
  ctx.fillText(`ALPINE SHRED · ALPENGLOW EDITION · V${CARD_VERSION}`, W / 2, 1296);
  setLetterSpacing(ctx, '0px');
}

export function renderShareCard(payload: ShareCardPayload): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d canvas unavailable');
  drawShareCard(ctx, payload);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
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

async function deliverShare(blob: Blob, filename: string, title: string, text: string): Promise<ShareOutcome> {
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };
    if (
      typeof nav.share === 'function' &&
      typeof nav.canShare === 'function' &&
      nav.canShare({ files: [file] })
    ) {
      await nav.share({ files: [file], title, text });
      return 'shared';
    }
  } catch (err) {
    if (err && (err as Error).name === 'AbortError') return 'cancelled';
    // fall through to a plain PNG download
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'download';
}

export const ShareCard = {
  size: SHARE_CARD_SIZE,
  shareFilename,
  buildShareText,
  renderShareCard,
  draw: drawShareCard,
  async exportResult(payload: ShareCardPayload): Promise<ShareOutcome> {
    const blob = await canvasToBlob(renderShareCard(payload));
    const { title, text } = buildShareText(payload);
    return deliverShare(blob, shareFilename(payload), title, text);
  }
};
