import * as THREE from 'three';
import { makeRng } from '../core/rng';

/** Procedural canvas textures: no image files shipped, everything is painted at runtime. */

function canvas2d(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D non disponibile');
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  { srgb = true, repeat = false, anisotropy = 8 } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface WoodTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Turned walnut: wavy horizontal growth rings (v runs along the lathe profile),
 * a fine vertical grain, knots and a matching roughness/bump pair. The map,
 * roughnessMap and bumpMap share the same strokes but different contrast.
 */
export function makeWoodTextures(seed = 11, dark = false): WoodTextures {
  const rng = makeRng(seed);
  const W = 1024;
  const H = 512;
  const [cMap, g] = canvas2d(W, H);
  const [cRough, r] = canvas2d(W, H);
  const [cBump, b] = canvas2d(W, H);

  const baseTop = dark ? '#2c1d14' : '#5c3821';
  const baseBot = dark ? '#160f0b' : '#392012';
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, baseTop);
  grad.addColorStop(1, baseBot);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  r.fillStyle = '#b0b0b0';
  r.fillRect(0, 0, W, H);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, W, H);

  // Horizontal growth rings with slow waviness.
  for (let line = 0; line < 90; line++) {
    const y0 = rng.range(-20, H + 20);
    const amp = rng.range(3, 16);
    const freq = rng.range(0.006, 0.022);
    const phase = rng.range(0, Math.PI * 2);
    const light = rng.chance(0.45);
    const alpha = rng.range(0.06, 0.24);
    const rough = Math.round(rng.range(105, 205));
    const bump = Math.round(rng.range(70, 190));

    for (const pass of [0, 1, 2] as const) {
      const ctx = pass === 0 ? g : pass === 1 ? r : b;
      ctx.beginPath();
      for (let x = -8; x <= W + 8; x += 16) {
        const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase) * amp * 0.25;
        if (x === -8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (pass === 0) {
        const stroke = light ? `rgba(214, 158, 104, ${alpha})` : `rgba(26, 13, 6, ${alpha * 1.3})`;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = rng.range(0.8, 3.4);
      } else if (pass === 1) {
        ctx.strokeStyle = `rgba(${rough}, ${rough}, ${rough}, 0.35)`;
        ctx.lineWidth = rng.range(1, 4);
      } else {
        ctx.strokeStyle = `rgba(${bump}, ${bump}, ${bump}, 0.42)`;
        ctx.lineWidth = rng.range(1, 4);
      }
      ctx.stroke();
    }
  }

  // Fine vertical pores.
  for (let i = 0; i < 520; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    const len = rng.range(6, 34);
    const a = rng.range(0.04, 0.14);
    g.strokeStyle = `rgba(20, 10, 5, ${a})`;
    g.lineWidth = rng.range(0.5, 1.4);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rng.range(-1.5, 1.5), y + len);
    g.stroke();
    b.strokeStyle = `rgba(60,60,60,${a * 1.4})`;
    b.lineWidth = 1;
    b.beginPath();
    b.moveTo(x, y);
    b.lineTo(x, y + len);
    b.stroke();
  }

  // A couple of knots.
  for (let k = 0; k < 3; k++) {
    const cx = rng.range(80, W - 80);
    const cy = rng.range(60, H - 60);
    for (let ring = 0; ring < 6; ring++) {
      g.strokeStyle = `rgba(18, 9, 4, ${0.12 - ring * 0.014})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(cx, cy, 8 + ring * 7, 4 + ring * 4, rng.range(-0.4, 0.4), 0, Math.PI * 2);
      g.stroke();
    }
  }

  // Soft vignette to hide lathe UV seams.
  const vg = g.createLinearGradient(0, 0, W, 0);
  vg.addColorStop(0, 'rgba(0,0,0,0.18)');
  vg.addColorStop(0.12, 'rgba(0,0,0,0)');
  vg.addColorStop(0.88, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);

  return {
    map: finishTexture(cMap, { srgb: true, repeat: true }),
    roughnessMap: finishTexture(cRough, { srgb: false, repeat: true }),
    bumpMap: finishTexture(cBump, { srgb: false, repeat: true }),
  };
}

/** Soft speckle for snow sparkle (bump + roughness). */
export function makeSnowBump(seed = 77): THREE.CanvasTexture {
  const rng = makeRng(seed);
  const [canvas, g] = canvas2d(512, 512);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6200; i++) {
    const x = rng.range(0, 512);
    const y = rng.range(0, 512);
    const r = rng.range(0.4, 2.6);
    const v = Math.round(rng.range(35, 225));
    g.fillStyle = `rgba(${v},${v},${v},${rng.range(0.08, 0.35)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = finishTexture(canvas, { srgb: false, repeat: true });
  return tex;
}

/** Brushed metal roughness streaks for brass. */
export function makeBrushedRoughness(seed = 21): THREE.CanvasTexture {
  const rng = makeRng(seed);
  const [canvas, g] = canvas2d(512, 512);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const y = rng.range(0, 512);
    const v = Math.round(rng.range(70, 190));
    g.strokeStyle = `rgba(${v},${v},${v},${rng.range(0.04, 0.18)})`;
    g.lineWidth = rng.range(0.5, 2.2);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y + rng.range(-2, 2));
    g.stroke();
  }
  return finishTexture(canvas, { srgb: false, repeat: true });
}

/**
 * Engraved brass nameplate: painted brass plate with dark etched lettering and
 * a brushed texture, so it stays readable under any studio reflection.
 */
export function makePlateTexture(): THREE.CanvasTexture {
  const [canvas, g] = canvas2d(1024, 256);
  const rng = makeRng(404);

  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f4d896');
  grad.addColorStop(0.38, '#dab468');
  grad.addColorStop(0.72, '#b98d44');
  grad.addColorStop(1, '#9d7433');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 256);

  // Brushed brass streaks.
  for (let i = 0; i < 260; i++) {
    const y = rng.range(0, 256);
    g.strokeStyle = rng.chance(0.5)
      ? `rgba(255, 240, 200, ${rng.range(0.03, 0.1)})`
      : `rgba(70, 44, 12, ${rng.range(0.03, 0.1)})`;
    g.lineWidth = rng.range(0.6, 2);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(1024, y + rng.range(-2, 2));
    g.stroke();
  }

  // Etched frame lines.
  g.strokeStyle = 'rgba(52, 33, 10, 0.62)';
  g.lineWidth = 5;
  g.strokeRect(26, 22, 972, 212);
  g.lineWidth = 2;
  g.strokeRect(42, 38, 940, 180);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(255, 244, 214, 0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(150, 190);
  g.lineTo(874, 190);
  g.stroke();
  g.strokeStyle = 'rgba(40, 25, 8, 0.75)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(170, 194);
  g.lineTo(854, 194);
  g.stroke();

  g.fillStyle = 'rgba(46, 29, 9, 0.9)';
  g.font = '600 104px Georgia, "Times New Roman", serif';
  try {
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '10px';
  } catch {
    // letterSpacing is optional in some browsers.
  }
  g.fillText('SFERA DI NEVE', 512, 108);
  g.font = '600 28px Georgia, "Times New Roman", serif';
  g.fillStyle = 'rgba(54, 35, 11, 0.86)';
  g.fillText('UN MONDO SOTTO IL VETRO  ·  MMXXVI', 512, 224);

  // Small flanking snowflakes.
  for (const cx of [118, 906]) {
    g.strokeStyle = 'rgba(48, 30, 10, 0.8)';
    g.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, 106);
      g.lineTo(cx + Math.cos(a) * 25, 106 + Math.sin(a) * 25);
      g.stroke();
    }
    g.beginPath();
    g.arc(cx, 106, 5, 0, Math.PI * 2);
    g.fillStyle = 'rgba(44, 28, 9, 0.85)';
    g.fill();
  }

  const tex = finishTexture(canvas, { srgb: true, anisotropy: 8 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Soft radial blob used as contact shadow under the base. */
export function makeBlobShadowTexture(): THREE.CanvasTexture {
  const [canvas, g] = canvas2d(256, 256);
  const grad = g.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0,0,0,0.8)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.8, 'rgba(0,0,0,0.1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = finishTexture(canvas, { srgb: false });
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Deep studio backdrop: midnight blue with a warm/cool glow behind the globe. */
export function makeBackdropTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 1024;
  const [canvas, g] = canvas2d(W, H);
  const rng = makeRng(909);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#070c18');
  grad.addColorStop(0.45, '#0c1729');
  grad.addColorStop(0.8, '#0a101c');
  grad.addColorStop(1, '#04070e');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Warm glow low right, cold glow upper left.
  const warm = g.createRadialGradient(W * 0.66, H * 0.58, 10, W * 0.66, H * 0.58, W * 0.46);
  warm.addColorStop(0, 'rgba(196, 120, 62, 0.34)');
  warm.addColorStop(0.45, 'rgba(120, 70, 46, 0.16)');
  warm.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, W, H);

  const cold = g.createRadialGradient(W * 0.32, H * 0.34, 10, W * 0.32, H * 0.34, W * 0.5);
  cold.addColorStop(0, 'rgba(88, 132, 196, 0.3)');
  cold.addColorStop(0.5, 'rgba(36, 62, 110, 0.14)');
  cold.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = cold;
  g.fillRect(0, 0, W, H);

  // Subtle painterly noise.
  for (let i = 0; i < 2600; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    const a = rng.range(0.01, 0.045);
    g.fillStyle = rng.chance(0.5) ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.6})`;
    g.beginPath();
    g.arc(x, y, rng.range(0.6, 2.4), 0, Math.PI * 2);
    g.fill();
  }
  return finishTexture(canvas, { srgb: true });
}

/** Frozen pond: pale ice with white fracture lines. */
export function makeIceTexture(seed = 41): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const rng = makeRng(seed);
  const [cMap, g] = canvas2d(512, 512);
  const [cBump, b] = canvas2d(512, 512);
  const grad = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#a9dcf2');
  grad.addColorStop(0.62, '#7cb9dd');
  grad.addColorStop(1, '#c7e8f8');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 14; k++) {
    let x = rng.range(0, 512);
    let y = rng.range(0, 512);
    let angle = rng.range(0, Math.PI * 2);
    g.strokeStyle = `rgba(255,255,255,${rng.range(0.18, 0.5)})`;
    g.lineWidth = rng.range(1, 3);
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      angle += rng.range(-0.7, 0.7);
      x += Math.cos(angle) * rng.range(24, 70);
      y += Math.sin(angle) * rng.range(24, 70);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 260; i++) {
    const x = rng.range(0, 512);
    const y = rng.range(0, 512);
    const r = rng.range(2, 12);
    g.fillStyle = `rgba(255,255,255,${rng.range(0.02, 0.1)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    b.fillStyle = `rgba(${rng.int(90, 160)},${rng.int(90, 160)},${rng.int(90, 160)},0.2)`;
    b.beginPath();
    b.arc(x, y, r, 0, Math.PI * 2);
    b.fill();
  }
  return {
    map: finishTexture(cMap, { srgb: true }),
    bumpMap: finishTexture(cBump, { srgb: false }),
  };
}
