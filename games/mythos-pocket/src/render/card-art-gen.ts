import * as THREE from 'three';
import type { CardDef } from '../data/cards.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { createRng } from '../core/rng.ts';

const textureCache = new Map<string, THREE.CanvasTexture>();
const dataUrlCache = new Map<string, string>();

export function renderCardArtToCanvas(
  card: CardDef,
  width = 512,
  height = 716
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const pal = PANTHEONS[card.pantheon];
  const rng = createRng(card.artSeed);

  // 1. Sky / cosmic backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, pal.darkHex);
  bg.addColorStop(0.55, pal.primaryHex);
  bg.addColorStop(1, '#070914');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Celestial halo & rays
  const cx = width * 0.5;
  const cy = height * 0.41;
  const rad = ctx.createRadialGradient(cx, cy, 12, cx, cy, width * 0.45);
  rad.addColorStop(0, pal.accentHex + 'cc');
  rad.addColorStop(0.4, pal.primaryHex + '55');
  rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = pal.accentHex + '44';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + rng.next() * 0.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 42, Math.sin(angle) * 42);
    ctx.lineTo(Math.cos(angle) * width * 0.45, Math.sin(angle) * width * 0.45);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Stars / runes
  for (let i = 0; i < 36; i++) {
    const sx = rng.next() * width;
    const sy = rng.next() * height * 0.68;
    const r = 1 + rng.next() * 2.5;
    ctx.fillStyle = i % 3 === 0 ? pal.accentHex : '#ffffffaa';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Mythological deity emblem & stylized silhouette
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0a0d1a';
  ctx.strokeStyle = pal.accentHex;
  ctx.lineWidth = 5;

  // Outer sacred ring
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Emblem geometry based on emblemType
  ctx.fillStyle = pal.accentHex;
  if (card.emblemType === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(14, -82);
    ctx.lineTo(-34, 8);
    ctx.lineTo(2, 8);
    ctx.lineTo(-18, 86);
    ctx.lineTo(42, -14);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
  } else if (card.emblemType === 'trident') {
    ctx.fillRect(-6, -70, 12, 150);
    ctx.fillRect(-46, -24, 92, 12);
    ctx.fillRect(-46, -72, 12, 54);
    ctx.fillRect(34, -72, 12, 54);
  } else if (card.emblemType === 'sun') {
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 54, Math.sin(a) * 54);
      ctx.lineTo(Math.cos(a - 0.14) * 78, Math.sin(a - 0.14) * 78);
      ctx.lineTo(Math.cos(a + 0.14) * 78, Math.sin(a + 0.14) * 78);
      ctx.closePath();
      ctx.fill();
    }
  } else if (card.emblemType === 'ankh') {
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, -34, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(-8, -8, 16, 86);
    ctx.fillRect(-42, 10, 84, 15);
  } else if (card.emblemType === 'hammer') {
    ctx.fillRect(-52, -52, 104, 48);
    ctx.fillRect(-10, -6, 20, 86);
  } else if (card.emblemType === 'lotus') {
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(i * 0.36);
      ctx.beginPath();
      ctx.ellipse(0, -34, 18, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Shield / Dragon / Owl / Wolf / Scarab / Staff geometric crest
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(62, -26);
    ctx.lineTo(42, 62);
    ctx.lineTo(0, 86);
    ctx.lineTo(-42, 62);
    ctx.lineTo(-62, -26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.darkHex;
    ctx.beginPath();
    ctx.arc(0, 4, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. Lower nameplate gradient & border
  const plateGrad = ctx.createLinearGradient(0, height * 0.65, 0, height);
  plateGrad.addColorStop(0, 'rgba(9,11,22,0.1)');
  plateGrad.addColorStop(0.35, 'rgba(9,11,22,0.88)');
  plateGrad.addColorStop(1, 'rgba(6,8,16,0.98)');
  ctx.fillStyle = plateGrad;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);

  // Rarity border frame
  const rarityColors = {
    bronze: '#b45309',
    silver: '#cbd5e1',
    gold: '#fbbf24',
    mythic: '#c084fc',
  };
  ctx.strokeStyle = rarityColors[card.rarity];
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Inner hairline
  ctx.strokeStyle = pal.accentHex + '99';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  return canvas;
}

export function getCardArtTexture(card: CardDef): THREE.CanvasTexture {
  const cached = textureCache.get(card.id);
  if (cached) return cached;
  const canvas = renderCardArtToCanvas(card, 512, 716);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(card.id, tex);
  return tex;
}

export function getCardArtDataUrl(card: CardDef): string {
  const cached = dataUrlCache.get(card.id);
  if (cached) return cached;
  const canvas = renderCardArtToCanvas(card, 256, 358);
  const url = canvas.toDataURL('image/png');
  dataUrlCache.set(card.id, url);
  return url;
}
