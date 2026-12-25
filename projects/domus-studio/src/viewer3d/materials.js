/**
 * Domus Studio — Procedural Cozy PBR Material & CanvasTexture Generator (Three.js r160).
 * Supports 16 procedural patterns (parquet, herringbone, zellige, floral, fieldstone,
 * bouclé, rattan, plaid, marble, terrazzo, etc.) plus arbitrary custom HEX tint overrides.
 */

import * as THREE from '../../../../games/_vendor/three.module.js';
import { getMaterial } from '../core/catalog.js';

const materialCache = new Map();
const textureCache = new Map();

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shiftHex(hex, delta) {
  const clean = String(hex || '#cccccc').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0xcccccc;
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

function createProceduralTexture(matDef, overrideHex = null) {
  const baseColor = overrideHex || matDef.color;
  const secColor = overrideHex ? shiftHex(overrideHex, -26) : matDef.secondary;
  const cacheKey = `${matDef.id}::${baseColor}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey);
  if (matDef.pattern === 'solid') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRand(hashString(matDef.id));

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  const p = matDef.pattern;

  if (p === 'plaster' || p === 'concrete') {
    const count = p === 'concrete' ? 1400 : 750;
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * (p === 'concrete' ? 9 : 4.5);
      ctx.fillStyle = rand() > 0.5 ? secColor : '#fffdf8';
      ctx.globalAlpha = p === 'concrete' ? 0.09 : 0.055;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (p === 'planks' || p === 'decking') {
    const rows = p === 'decking' ? 8 : 6;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * 18);
      ctx.fillRect(0, y, size, rowH);
      ctx.strokeStyle = secColor;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gy = y + rand() * rowH;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 4, size * 0.66, gy + (rand() - 0.5) * 4, size, gy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = secColor;
      ctx.fillRect(0, y, size, p === 'decking' ? 3 : 1.5);
      const jx = Math.floor((r * 97 + 40) % size);
      ctx.fillRect(jx, y, 1.5, rowH);
    }
  } else if (p === 'herringbone') {
    const step = 32;
    ctx.strokeStyle = secColor;
    ctx.lineWidth = 1.5;
    for (let y = -size; y < size * 2; y += step) {
      for (let x = -size; x < size * 2; x += step * 2) {
        ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * 18);
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + step, y - step); ctx.lineTo(x + step, y); ctx.lineTo(x, y + step);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * 18);
        ctx.beginPath();
        ctx.moveTo(x + step, y - step); ctx.lineTo(x + step * 2, y); ctx.lineTo(x + step * 2, y + step); ctx.lineTo(x + step, y);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  } else if (p === 'tile' || p === 'zellige') {
    const n = p === 'zellige' ? 4 : 2;
    const cell = size / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * (p === 'zellige' ? 24 : 8));
        ctx.fillRect(c * cell + 1.5, r * cell + 1.5, cell - 3, cell - 3);
      }
    }
    ctx.strokeStyle = secColor;
    ctx.lineWidth = p === 'zellige' ? 2 : 3;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size);
      ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell);
      ctx.stroke();
    }
  } else if (p === 'checker') {
    const n = 4;
    const cell = size / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = alt ? baseColor : secColor;
        ctx.fillRect(c * cell, r * cell, cell, cell);
        ctx.fillStyle = alt ? secColor : baseColor;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(c * cell + cell / 2, r * cell + cell / 2, cell * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  } else if (p === 'subway' || p === 'brick') {
    const rows = p === 'brick' ? 8 : 6;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    const mortar = p === 'brick' ? 3 : 2;
    ctx.fillStyle = secColor;
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * (p === 'brick' ? 28 : 6));
        ctx.fillRect(c * cw + shift + mortar / 2, r * rh + mortar / 2, cw - mortar, rh - mortar);
      }
    }
  } else if (p === 'stone') {
    ctx.fillStyle = secColor;
    ctx.fillRect(0, 0, size, size);
    const rows = 6;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rand() * 24;
      while (x < size) {
        const sw = 40 + rand() * 44;
        ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * 34);
        ctx.beginPath();
        ctx.roundRect?.(x + 2, r * rh + 2, sw - 4, rh - 4, 8) ?? ctx.rect(x + 2, r * rh + 2, sw - 4, rh - 4);
        ctx.fill();
        x += sw;
      }
    }
  } else if (p === 'marble') {
    ctx.strokeStyle = secColor;
    for (let v = 0; v < 9; v++) {
      ctx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      ctx.lineWidth = 0.8 + rand() * 2.4;
      ctx.globalAlpha = 0.16 + rand() * 0.22;
      while (y < size) {
        y += 22;
        x += (rand() - 0.45) * 32;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (p === 'terrazzo') {
    const chips = [secColor, '#c48f70', '#6d7a72', '#f7f5f0', '#484a4c'];
    for (let i = 0; i < 240; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 2 + rand() * 7;
      ctx.fillStyle = chips[Math.floor(rand() * chips.length)];
      ctx.beginPath();
      ctx.moveTo(cx + r, cy);
      for (let k = 1; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + rand() * 0.4;
        ctx.lineTo(cx + Math.cos(a) * r * (0.6 + rand() * 0.5), cy + Math.sin(a) * r * (0.6 + rand() * 0.5));
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (p === 'stripes') {
    const bw = size / 8;
    ctx.fillStyle = secColor;
    for (let i = 0; i < 8; i += 2) ctx.fillRect(i * bw, 0, bw * 0.48, size);
  } else if (p === 'botanical' || p === 'floral') {
    for (let i = 0; i < 26; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ang = rand() * Math.PI * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = p === 'floral' ? '#7a9877' : secColor;
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (p === 'floral') {
        ctx.fillStyle = secColor;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(10, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e7c171';
        ctx.beginPath();
        ctx.arc(10, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else if (p === 'slats') {
    const sw = size / 10;
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = secColor;
      ctx.fillRect(i * sw, 0, sw * 0.3, size);
      ctx.fillStyle = shiftHex(baseColor, (rand() - 0.5) * 14);
      ctx.fillRect(i * sw + sw * 0.3, 0, sw * 0.7, size);
    }
  } else if (p === 'fabric') {
    ctx.strokeStyle = secColor;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i, size);
      ctx.moveTo(0, i); ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (p === 'boucle') {
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rand() > 0.45 ? secColor : '#ffffff';
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 1.4 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (p === 'rattan') {
    const s = 16;
    for (let y = 0; y < size; y += s) {
      for (let x = 0; x < size; x += s) {
        const alt = ((x + y) / s) % 2 === 0;
        ctx.fillStyle = alt ? shiftHex(baseColor, 10) : secColor;
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
        ctx.strokeStyle = shiftHex(baseColor, -34);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
      }
    }
  } else if (p === 'plaid') {
    ctx.fillStyle = secColor;
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < size; i += 64) {
      ctx.fillRect(i, 0, 24, size);
      ctx.fillRect(0, i, size, 24);
    }
    ctx.fillStyle = '#f3e5c8';
    ctx.globalAlpha = 0.5;
    for (let i = 44; i < size; i += 64) {
      ctx.fillRect(i, 0, 4, size);
      ctx.fillRect(0, i, size, 4);
    }
    ctx.globalAlpha = 1;
  } else if (p === 'grass') {
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rand() > 0.5 ? secColor : '#83b56c';
      ctx.globalAlpha = 0.35;
      ctx.fillRect(rand() * size, rand() * size, 2, 5);
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(cacheKey, tex);
  return tex;
}

export function getThreeMaterial(
  materialId,
  { worldMetricUV = false, repeatU = 1, repeatV = 1, customHex = null } = {}
) {
  const matDef = getMaterial(materialId);
  const hexKey = customHex ? customHex.toLowerCase() : '';
  const key = worldMetricUV
    ? `${matDef.id}::metric::${hexKey}`
    : `${matDef.id}::${repeatU}x${repeatV}::${hexKey}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const baseTex = createProceduralTexture(matDef, customHex);
  let map = null;
  if (baseTex) {
    map = baseTex.clone();
    map.needsUpdate = true;
    if (worldMetricUV) {
      const inv = 1 / (matDef.tileM || 1);
      map.repeat.set(inv, inv);
    } else {
      map.repeat.set(repeatU, repeatV);
    }
  }

  const mat = new THREE.MeshStandardMaterial({
    color: map ? 0xffffff : new THREE.Color(customHex || matDef.color),
    map,
    roughness: matDef.roughness ?? 0.72,
    metalness: matDef.metalness ?? 0.02
  });

  materialCache.set(key, mat);
  return mat;
}

export function createGlassMaterial() {
  const key = '__arch_glass__';
  if (materialCache.has(key)) return materialCache.get(key);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xd8eef7,
    transparent: true,
    opacity: 0.3,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.25,
    side: THREE.DoubleSide
  });
  materialCache.set(key, mat);
  return mat;
}

export function createMirrorMaterial() {
  const key = '__arch_mirror__';
  if (materialCache.has(key)) return materialCache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe6e8e4,
    roughness: 0.06,
    metalness: 0.92
  });
  materialCache.set(key, mat);
  return mat;
}
