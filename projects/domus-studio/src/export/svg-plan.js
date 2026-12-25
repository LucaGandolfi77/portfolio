/**
 * Domus Studio — Dimensioned Architectural Vector Floorplan Exporter (SVG).
 * Generates a clean, print-ready scaled architectural blueprint SVG (1:50 or 1:100)
 * with room m² labels, wall dimensions, doors/windows and furniture outlines.
 */

import { getCatalogItem, getMaterial } from '../core/catalog.js';
import { buildNodeMap, dist, wallEndpoints } from '../core/geometry.js';
import { getRoomPolygon } from '../core/rooms.js';

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFloorplanSVG(project, levelIndex = 0, scaleRatio = 100) {
  const level = project.levels[levelIndex] || project.levels[0];
  const nodeMap = buildNodeMap(level);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of level.nodes || []) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }
  if (!Number.isFinite(minX)) {
    minX = 0; maxX = 8000; minY = 0; maxY = 6000;
  }

  const pad = 1200;
  const vx = minX - pad;
  const vy = minY - pad;
  const vw = maxX - minX + pad * 2;
  const vh = maxY - minY + pad * 2 + 800; // footer title block

  const totalSqm = (level.rooms || []).reduce((s, r) => s + (r.areaSqm || 0), 0);
  const parts = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${Math.round(vw / scaleRatio)}mm" height="${Math.round(vh / scaleRatio)}mm">`
  );
  parts.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#ffffff"/>`);

  // Rooms
  for (const room of level.rooms || []) {
    const poly = getRoomPolygon(room, nodeMap);
    if (poly.length < 3) continue;
    const mat = getMaterial(room.floorMaterial);
    const pts = poly.map((p) => `${p.x},${p.y}`).join(' ');
    parts.push(`<polygon points="${pts}" fill="${mat.color}" fill-opacity="0.22" stroke="none"/>`);
  }

  // Furniture
  for (const item of level.items || []) {
    const def = getCatalogItem(item.catalogId);
    const mat = getMaterial(item.materials?.primary || def?.materials?.primary);
    const hw = item.dimensionsMm.w / 2;
    const hd = item.dimensionsMm.d / 2;
    parts.push(
      `<g transform="translate(${item.xMm},${item.yMm}) rotate(${item.rotationDeg || 0})">` +
        `<rect x="${-hw}" y="${-hd}" width="${item.dimensionsMm.w}" height="${item.dimensionsMm.d}" rx="35" fill="${mat.color}" fill-opacity="0.45" stroke="#2c3d35" stroke-width="22"/>` +
      `</g>`
    );
  }

  // Walls & Openings
  for (const w of level.walls || []) {
    const ep = wallEndpoints(w, nodeMap);
    if (!ep) continue;
    const len = dist(ep.a, ep.b);
    const deg = (Math.atan2(ep.b.y - ep.a.y, ep.b.x - ep.a.x) * 180) / Math.PI;
    const th = w.thicknessMm;
    const ops = [...(w.openings || [])].sort((a, b) => a.offsetMm - b.offsetMm);

    parts.push(`<g transform="translate(${ep.a.x},${ep.a.y}) rotate(${deg.toFixed(2)})">`);
    let cur = 0;
    for (const op of ops) {
      if (op.offsetMm > cur) {
        parts.push(`<rect x="${cur}" y="${-th / 2}" width="${op.offsetMm - cur}" height="${th}" fill="#1b2622"/>`);
      }
      if (op.type.startsWith('window') || op.type === 'french_window') {
        parts.push(`<rect x="${op.offsetMm}" y="${-th * 0.4}" width="${op.widthMm}" height="${th * 0.8}" fill="#d6eef8" stroke="#1b2622" stroke-width="24"/>`);
      } else if (op.type.startsWith('door')) {
        const dir = op.swing?.startsWith('outward') ? -1 : 1;
        parts.push(
          `<line x1="${op.offsetMm}" y1="${(dir * th) / 2}" x2="${op.offsetMm}" y2="${(dir * th) / 2 + dir * op.widthMm}" stroke="#1b2622" stroke-width="26"/>` +
          `<path d="M ${op.offsetMm + op.widthMm} ${(dir * th) / 2} A ${op.widthMm} ${op.widthMm} 0 0 ${dir > 0 ? 1 : 0} ${op.offsetMm} ${(dir * th) / 2 + dir * op.widthMm}" fill="none" stroke="#5b7068" stroke-width="18" stroke-dasharray="60 50"/>`
        );
      }
      cur = Math.max(cur, op.offsetMm + op.widthMm);
    }
    if (cur < len) {
      parts.push(`<rect x="${cur}" y="${-th / 2}" width="${len - cur}" height="${th}" fill="#1b2622"/>`);
    }
    // Wall quote text
    if (len >= 900) {
      const flip = Math.abs(deg) > 90 ? 180 : 0;
      parts.push(
        `<text x="${len / 2}" y="${-th / 2 - 140}" transform="rotate(${flip} ${len / 2} ${-th / 2 - 140})" font-family="ui-monospace,monospace" font-size="220" fill="#2c3d35" text-anchor="middle">${(len / 1000).toFixed(2)} m</text>`
      );
    }
    parts.push('</g>');
  }

  // Room labels
  for (const room of level.rooms || []) {
    if (!room.centroidMm) continue;
    parts.push(
      `<text x="${room.centroidMm.x}" y="${room.centroidMm.y - 60}" font-family="Inter,sans-serif" font-weight="700" font-size="260" fill="#13251d" text-anchor="middle">${esc(room.name)}</text>` +
      `<text x="${room.centroidMm.x}" y="${room.centroidMm.y + 220}" font-family="ui-monospace,monospace" font-weight="700" font-size="220" fill="#158a5f" text-anchor="middle">${room.areaSqm.toFixed(1)} m²</text>`
    );
  }

  // Architectural Title Block
  const footY = maxY + pad + 180;
  parts.push(
    `<line x1="${minX - 600}" y1="${footY - 240}" x2="${maxX + 600}" y2="${footY - 240}" stroke="#1b2622" stroke-width="24"/>` +
    `<text x="${minX - 500}" y="${footY}" font-family="Inter,sans-serif" font-weight="700" font-size="300" fill="#13251d">${esc(project.meta?.name || 'Domus Studio')} — ${esc(level.name)}</text>` +
    `<text x="${minX - 500}" y="${footY + 340}" font-family="ui-monospace,monospace" font-size="220" fill="#4f6b5d">Scala 1:${scaleRatio} · Superficie netta ${totalSqm.toFixed(1)} m² · Domus Studio PWA</text>`
  );

  parts.push('</svg>');
  return parts.join('\n');
}

export function downloadFloorplanSVG(project, levelIndex = 0, scaleRatio = 100) {
  const svg = buildFloorplanSVG(project, levelIndex, scaleRatio);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (project.meta?.name || 'planimetria')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'planimetria';
  a.href = url;
  a.download = `${safeName}-1-${scaleRatio}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
