import * as THREE from 'three';
import type { DeckTheme, TarotCardData } from '../data/tarotDeck';

const ELEMENT_COLORS: Record<string, string> = {
  fire: '#f59e0b',
  water: '#38bdf8',
  air: '#c084fc',
  earth: '#34d399',
  aether: '#fbbf24',
};

const frontCache = new Map<string, THREE.CanvasTexture>();
const backCache = new Map<string, THREE.CanvasTexture>();

export function getCardBackTexture(deck: DeckTheme): THREE.CanvasTexture {
  const cached = backCache.get(deck.id);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 880;
  const ctx = canvas.getContext('2d')!;

  // Rich radial backdrop
  const grad = ctx.createRadialGradient(256, 440, 40, 256, 440, 460);
  grad.addColorStop(0, deck.accentColor);
  grad.addColorStop(0.55, deck.cardBack);
  grad.addColorStop(1, '#07040d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 880);

  // Double gilded filigree frame
  ctx.strokeStyle = deck.frameColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 832);
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 428, 796);

  // Sacred geometry mandala in center
  ctx.save();
  ctx.translate(256, 440);
  ctx.strokeStyle = deck.frameColor;
  ctx.lineWidth = 3;
  for (const r of [160, 128, 84, 36]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 36, Math.sin(a) * 36);
    ctx.lineTo(Math.cos(a) * 160, Math.sin(a) * 160);
    ctx.stroke();
  }
  // 8-point celestial star
  ctx.fillStyle = deck.frameColor;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = i % 2 === 0 ? 115 : 42;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.globalAlpha = 0.25;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.restore();

  // Top & bottom crescent motifs
  ctx.fillStyle = deck.frameColor;
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('☽ ✦ ☾', 256, 130);
  ctx.fillText('☾ ✦ ☽', 256, 780);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  backCache.set(deck.id, tex);
  return tex;
}

export function getCardFrontTexture(card: TarotCardData, deck: DeckTheme): THREE.CanvasTexture {
  const key = `${deck.id}:${card.id}`;
  const cached = frontCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 880;
  const ctx = canvas.getContext('2d')!;

  // Parchment / obsidian card face
  const grad = ctx.createLinearGradient(0, 0, 512, 880);
  grad.addColorStop(0, deck.cardFront);
  grad.addColorStop(1, deck.cardFront);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 880);

  // Subtle elemental halo behind emblem
  const elemCol = ELEMENT_COLORS[card.element] ?? deck.frameColor;
  const halo = ctx.createRadialGradient(256, 410, 20, 256, 410, 210);
  halo.addColorStop(0, `${elemCol}55`);
  halo.addColorStop(1, `${elemCol}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(40, 120, 432, 580);

  // Ornate arch & double border
  ctx.strokeStyle = deck.frameColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 472, 840);
  ctx.lineWidth = 3;
  ctx.strokeRect(38, 38, 436, 804);

  // Gothic arch frame around illustration
  ctx.beginPath();
  ctx.moveTo(64, 700);
  ctx.lineTo(64, 240);
  ctx.arc(256, 240, 192, Math.PI, 0, false);
  ctx.lineTo(448, 700);
  ctx.closePath();
  ctx.strokeStyle = deck.frameColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Roman numeral header
  ctx.fillStyle = deck.textColor;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(card.roman, 256, 102);

  // Sacred geometry rings around main glyph
  ctx.save();
  ctx.translate(256, 415);
  ctx.strokeStyle = deck.frameColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 132, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 152, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Central illuminated glyph
  ctx.fillStyle = elemCol;
  ctx.font = '148px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.glyph, 0, 6);
  ctx.restore();

  // Element & Arcana subtitle
  ctx.fillStyle = elemCol;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${card.arcana === 'major' ? 'MAJOR ARCANA' : (card.suit ?? '').toUpperCase()} · ${card.element.toUpperCase()}`,
    256,
    635,
  );

  // Keywords
  ctx.fillStyle = deck.textColor;
  ctx.globalAlpha = 0.72;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(card.keywords.slice(0, 3).join(' · '), 256, 675);
  ctx.globalAlpha = 1;

  // Title plaque
  ctx.fillStyle = deck.frameColor;
  ctx.fillRect(58, 728, 396, 80);
  ctx.fillStyle = '#0c0817';
  ctx.font = 'bold 31px Georgia, serif';
  ctx.fillText(card.name.toUpperCase(), 256, 779);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  frontCache.set(key, tex);
  return tex;
}
