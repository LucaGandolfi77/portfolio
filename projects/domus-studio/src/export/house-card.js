/**
 * Domus Studio — Sharing & 3D Export Utilities:
 * 1. Styled "House Postcard" PNG combining live 3D render + 2D floorplan + stats
 * 2. Full House Wavefront .OBJ exporter (ready for Blender, Rhino, MeshLab & AR prep)
 */

import { computeBOM } from '../core/bom.js';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportHousePostcardPNG({ project, levelIndex = 0, dataUrl3d, dataUrl2d }) {
  const W = 1600;
  const H = 960;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Warm cozy espresso background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#261a12');
  grad.addColorStop(1, '#150f0b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative border
  ctx.strokeStyle = 'rgba(240, 178, 101, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Header
  const bom = computeBOM(project);
  const lvl = project.levels[levelIndex] || project.levels[0];
  ctx.fillStyle = '#f0b265';
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText('DOMUS STUDIO · COZY ATELIER', 60, 74);

  ctx.fillStyle = '#fbf3e8';
  ctx.font = '800 44px Inter, system-ui, sans-serif';
  ctx.fillText(project.meta?.name || 'La mia Casa', 60, 126);

  ctx.fillStyle = '#c9b49c';
  ctx.font = '600 20px ui-monospace, monospace';
  ctx.fillText(
    `${lvl.name} · ${bom.totals.floorNetSqm.toFixed(1)} m² · ${lvl.rooms?.length || 0} stanze · Stima €${bom.totals.grandTotalEur.toLocaleString('it-IT')}`,
    60,
    162
  );

  // 3D Render Card (left)
  const img3d = dataUrl3d ? await loadImage(dataUrl3d) : null;
  ctx.fillStyle = '#2e2118';
  ctx.fillRect(60, 198, 920, 620);
  if (img3d) {
    drawContain(ctx, img3d, 60, 198, 920, 620, true);
  }
  ctx.strokeStyle = 'rgba(240, 178, 101, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 198, 920, 620);

  // 2D Floorplan Card (right top)
  const img2d = dataUrl2d ? await loadImage(dataUrl2d) : null;
  ctx.fillStyle = '#17120e';
  ctx.fillRect(1010, 198, 530, 390);
  if (img2d) {
    drawContain(ctx, img2d, 1010, 198, 530, 390, false);
  }
  ctx.strokeRect(1010, 198, 530, 390);

  // Room list summary box (right bottom)
  ctx.fillStyle = 'rgba(255, 232, 200, 0.06)';
  ctx.fillRect(1010, 610, 530, 208);
  ctx.strokeRect(1010, 610, 530, 208);
  ctx.fillStyle = '#f0b265';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText('AMBIENTI & METRATURE', 1034, 646);

  ctx.font = '600 18px Inter, system-ui, sans-serif';
  const rooms = (lvl.rooms || []).slice(0, 5);
  rooms.forEach((r, idx) => {
    const ry = 682 + idx * 28;
    ctx.fillStyle = '#fbf3e8';
    ctx.fillText(r.name, 1034, ry);
    ctx.fillStyle = '#f0b265';
    ctx.textAlign = 'right';
    ctx.fillText(`${r.areaSqm.toFixed(1)} m²`, 1516, ry);
    ctx.textAlign = 'left';
  });

  // Footer date
  ctx.fillStyle = '#9e8975';
  ctx.font = '500 16px ui-monospace, monospace';
  ctx.fillText(new Date().toLocaleDateString('it-IT'), 60, 882);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const safeName = (project.meta?.name || 'casa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `${safeName}-postcard.png`;
  a.click();
  return url;
}

function drawContain(ctx, img, x, y, w, h, cover = false) {
  const ir = img.width / (img.height || 1);
  const tr = w / h;
  let dw = w;
  let dh = h;
  let dx = x;
  let dy = y;
  if (cover ? ir > tr : ir < tr) {
    dw = h * ir;
    dx = x + (w - dw) / 2;
  } else {
    dh = w / ir;
    dy = y + (h - dh) / 2;
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Minimal zero-dependency Wavefront .OBJ exporter for the active Three.js scene group.
 */
export function exportSceneToOBJ(rootGroup, filename = 'domus-house.obj') {
  rootGroup.updateMatrixWorld(true);
  const lines = ['# Domus Studio — Full House 3D Export (.obj)'];
  let vertexOffset = 1;

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.visible) return;
    const pos = obj.geometry.attributes?.position;
    if (!pos) return;

    lines.push(`o ${obj.name || 'mesh_' + vertexOffset}`);
    const m = obj.matrixWorld.elements;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const wx = m[0] * vx + m[4] * vy + m[8] * vz + m[12];
      const wy = m[1] * vx + m[5] * vy + m[9] * vz + m[13];
      const wz = m[2] * vx + m[6] * vy + m[10] * vz + m[14];
      lines.push(`v ${wx.toFixed(4)} ${wy.toFixed(4)} ${wz.toFixed(4)}`);
    }

    const index = obj.geometry.index;
    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i) + vertexOffset;
        const b = index.getX(i + 1) + vertexOffset;
        const c = index.getX(i + 2) + vertexOffset;
        lines.push(`f ${a} ${b} ${c}`);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        const a = i + vertexOffset;
        lines.push(`f ${a} ${a + 1} ${a + 2}`);
      }
    }
    vertexOffset += pos.count;
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
