import * as THREE from 'three';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BRIDGE_LEFT_X,
  BRIDGE_RIGHT_X,
  INITIAL_BUILDINGS,
  RIVER_Y_MAX,
  RIVER_Y_MIN,
} from '../sim/arena-map.ts';

function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export interface BattlefieldTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates high-resolution 1899 Surrey & Thames tactical war-table textures:
 * grassy fields, etched brass grid, cobblestone bridge approaches, stone embankments,
 * scorched Martian craters, and Coalition stone plazas.
 */
export function createBattlefieldTextures(): BattlefieldTextureSet {
  const w = 768;
  const h = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  const toPxX = (simX: number) => (simX / ARENA_WIDTH) * w;
  // Note: PlaneGeometry(ARENA_WIDTH, ARENA_HEIGHT) rotated -PI/2 around X maps
  // canvas top (py=0) to -Z (simY = ARENA_HEIGHT, north/enemy) and bottom (py=h) to +Z (simY = 0, south/player).
  const toPxY = (simY: number) => ((ARENA_HEIGHT - simY) / ARENA_HEIGHT) * h;

  // Base terrain gradient: lush Surrey south -> scorched Martian red-tinged north
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#442b23');
  grad.addColorStop(0.32, '#4a3d2d');
  grad.addColorStop(0.5, '#3d4830');
  grad.addColorStop(0.75, '#415133');
  grad.addColorStop(1.0, '#36442c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Roughness base (high matte grass)
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, w, h);

  // Subtle organic turf & soil mottling
  for (let i = 0; i < 650; i++) {
    const px = seeded(i * 3 + 1) * w;
    const py = seeded(i * 3 + 2) * h;
    const rad = 14 + seeded(i * 3 + 3) * 44;
    const isNorth = py < h * 0.45;
    const tone = seeded(i * 7 + 5);
    ctx.fillStyle = isNorth
      ? tone > 0.5
        ? 'rgba(92, 42, 30, 0.14)'
        : 'rgba(34, 24, 18, 0.16)'
      : tone > 0.5
        ? 'rgba(84, 108, 56, 0.14)'
        : 'rgba(42, 56, 30, 0.15)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle Victorian brass war-map survey grid
  ctx.strokeStyle = 'rgba(212, 168, 86, 0.12)';
  ctx.lineWidth = 1.2;
  for (let gx = 1; gx < ARENA_WIDTH; gx += 2) {
    const x = toPxX(gx);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let gy = 2; gy < ARENA_HEIGHT; gy += 2) {
    const y = toPxY(gy);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Twin cobblestone military lanes connecting Bastions -> Bridges -> Enemy Bastions
  const drawCobbleLane = (simX: number) => {
    const cx = toPxX(simX);
    const roadW = toPxX(2.45);
    const roadGrad = ctx.createLinearGradient(cx - roadW * 0.5, 0, cx + roadW * 0.5, 0);
    roadGrad.addColorStop(0.0, 'rgba(90, 82, 70, 0.0)');
    roadGrad.addColorStop(0.14, 'rgba(98, 90, 78, 0.72)');
    roadGrad.addColorStop(0.5, 'rgba(116, 107, 94, 0.82)');
    roadGrad.addColorStop(0.86, 'rgba(98, 90, 78, 0.72)');
    roadGrad.addColorStop(1.0, 'rgba(90, 82, 70, 0.0)');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(cx - roadW * 0.5, toPxY(28.5), roadW, toPxY(3.5) - toPxY(28.5));

    // Cobblestone pavers & wheel ruts
    rctx.fillStyle = '#a8a8a8';
    rctx.fillRect(cx - roadW * 0.38, toPxY(28.0), roadW * 0.76, toPxY(4.0) - toPxY(28.0));

    ctx.strokeStyle = 'rgba(42, 36, 30, 0.25)';
    ctx.lineWidth = 2;
    for (let ry = 4; ry <= 28; ry += 0.55) {
      const py = toPxY(ry);
      ctx.beginPath();
      ctx.moveTo(cx - roadW * 0.35, py);
      ctx.lineTo(cx + roadW * 0.35, py);
      ctx.stroke();
    }
    // Subtle brass lane center dash
    ctx.strokeStyle = 'rgba(218, 175, 92, 0.24)';
    ctx.setLineDash([8, 12]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, toPxY(25.0));
    ctx.lineTo(cx, toPxY(7.0));
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawCobbleLane(BRIDGE_LEFT_X);
  drawCobbleLane(BRIDGE_RIGHT_X);

  // Connecting citadel avenue roads
  ctx.strokeStyle = 'rgba(112, 102, 88, 0.65)';
  ctx.lineWidth = toPxX(1.55);
  ctx.lineCap = 'round';
  for (const [cy, by] of [
    [2.8, 6.5],
    [29.2, 25.5],
  ]) {
    ctx.beginPath();
    ctx.moveTo(toPxX(BRIDGE_LEFT_X), toPxY(by));
    ctx.lineTo(toPxX(9.0), toPxY(cy));
    ctx.lineTo(toPxX(BRIDGE_RIGHT_X), toPxY(by));
    ctx.stroke();
  }

  // Building plazas & scorched Martian landing craters
  for (const b of INITIAL_BUILDINGS) {
    const bx = toPxX(b.x);
    const by = toPxY(b.y);
    const br = toPxX(b.radius * 1.55);
    if (b.team === 'player') {
      // Victorian paved stone bastion pad + brass compass ring
      ctx.fillStyle = 'rgba(104, 98, 90, 0.85)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 154, 58, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.92, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Scorched Martian impact crater with crimson veins
      const cGrad = ctx.createRadialGradient(bx, by, br * 0.15, bx, by, br * 1.25);
      cGrad.addColorStop(0.0, 'rgba(26, 12, 10, 0.92)');
      cGrad.addColorStop(0.55, 'rgba(92, 24, 18, 0.68)');
      cGrad.addColorStop(0.85, 'rgba(130, 38, 22, 0.25)');
      cGrad.addColorStop(1.0, 'rgba(60, 20, 14, 0.0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(bx, by, br * 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Thames stone embankment quays & muddy riverbank edges
  const northBankY = toPxY(RIVER_Y_MAX);
  const southBankY = toPxY(RIVER_Y_MIN);
  ctx.fillStyle = '#142630';
  ctx.fillRect(0, northBankY, w, southBankY - northBankY);

  // Masonry quay walls along both banks
  const wallH = 18;
  ctx.fillStyle = '#68625a';
  ctx.fillRect(0, northBankY - wallH, w, wallH);
  ctx.fillRect(0, southBankY, w, wallH);
  ctx.strokeStyle = '#3c3732';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, northBankY - wallH, w, wallH);
  ctx.strokeRect(0, southBankY, w, wallH);
  // Stone block seams
  for (let x = 0; x < w; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, northBankY - wallH);
    ctx.lineTo(x, northBankY);
    ctx.moveTo(x + 13, southBankY);
    ctx.lineTo(x + 13, southBankY + wallH);
    ctx.stroke();
  }

  // Brass war-table border trim
  ctx.strokeStyle = 'rgba(218, 168, 72, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { map, roughnessMap };
}

/**
 * Generates seamless animated water ripple texture for the Thames.
 */
export function createWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#184457';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = seeded(i * 5 + 1) * size;
    const y = seeded(i * 5 + 2) * size;
    const len = 18 + seeded(i * 5 + 3) * 44;
    const alpha = 0.08 + seeded(i * 5 + 4) * 0.16;
    ctx.strokeStyle = i % 3 === 0 ? `rgba(147, 218, 248, ${alpha})` : `rgba(10, 32, 46, ${alpha * 1.3})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + (i % 2 === 0 ? 4 : -4), x + len, y);
    ctx.stroke();
    // Wrap horizontally for seamless tiling
    if (x + len > size) {
      ctx.beginPath();
      ctx.moveTo(x - size, y);
      ctx.quadraticCurveTo(x - size + len * 0.5, y + (i % 2 === 0 ? 4 : -4), x - size + len, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates rich Victorian dark walnut/oak wood grain for the war-table cabinet.
 */
export function createOakTableTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const v = seeded(y * 13 + 7);
    ctx.fillStyle = v > 0.5 ? `rgba(66, 38, 20, ${0.14 + v * 0.18})` : `rgba(18, 10, 6, ${0.16 + v * 0.16})`;
    ctx.fillRect(0, y, size, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
