/**
 * Domus Studio — Real-time Ergonomics & Habitability Advisor.
 * Evaluates:
 * 1. Hinged door swing collisions with floor furniture
 * 2. Overlapping furniture footprints (respecting vertical Z ranges and rugs)
 * 3. Tight passage clearances (< 700 mm between non-touching items)
 * 4. Italian aero-illuminating ratio (D.M. 5/7/1975: window area >= 1/8 floor area)
 */

import { getCatalogItem } from './catalog.js';
import {
  buildNodeMap,
  itemFootprintPolygon,
  pointToSegmentProjection,
  polygonsIntersect,
  wallEndpoints
} from './geometry.js';
import { ROOM_CATEGORIES } from './rooms.js';

const HABITABLE_CATS = new Set(ROOM_CATEGORIES.filter((c) => c.habitable).map((c) => c.id));
const GLAZED_TYPES = new Set(['window_single', 'window_double', 'french_window']);

function isFloorObstacle(item) {
  const def = getCatalogItem(item.catalogId);
  if (!def) return false;
  if (def.isRug) return false;
  if (def.petBehavior === 'roam') return false; // roaming pets move freely around doors & furniture
  if (item.zMm >= 1200) return false; // wall cabinets, ceiling lights, artwork
  if (item.dimensionsMm.h <= 40) return false;
  return true;
}

function verticalRangesOverlap(a, b) {
  const aMin = a.zMm || 0;
  const aMax = aMin + a.dimensionsMm.h;
  const bMin = b.zMm || 0;
  const bMax = bMin + b.dimensionsMm.h;
  return aMin < bMax - 20 && bMin < aMax - 20;
}

/**
 * Computes an approximate sweep box polygon for a hinged door opening.
 */
export function doorSwingPolygon(wall, opening, nodeMap) {
  const ep = wallEndpoints(wall, nodeMap);
  if (!ep) return null;
  const dx = ep.b.x - ep.a.x;
  const dy = ep.b.y - ep.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Normal left (in Y-down coords)
  let nx = -uy;
  let ny = ux;
  if (opening.swing && opening.swing.startsWith('outward')) {
    nx = -nx;
    ny = -ny;
  }

  const startX = ep.a.x + ux * opening.offsetMm;
  const startY = ep.a.y + uy * opening.offsetMm;
  const endX = ep.a.x + ux * (opening.offsetMm + opening.widthMm);
  const endY = ep.a.y + uy * (opening.offsetMm + opening.widthMm);

  const sweepDepth = Math.round(opening.widthMm * 0.88);
  const baseOff = wall.thicknessMm / 2 + 20;

  return [
    { x: startX + nx * baseOff, y: startY + ny * baseOff },
    { x: endX + nx * baseOff, y: endY + ny * baseOff },
    { x: endX + nx * (baseOff + sweepDepth), y: endY + ny * (baseOff + sweepDepth) },
    { x: startX + nx * (baseOff + sweepDepth), y: startY + ny * (baseOff + sweepDepth) }
  ];
}

export function analyzeErgonomics(level) {
  const issues = [];
  const nodeMap = buildNodeMap(level);
  const obstacles = (level.items || []).filter(isFloorObstacle);
  const footprints = new Map();
  for (const it of obstacles) {
    footprints.set(it.id, itemFootprintPolygon(it, 25));
  }

  // 1. Check hinged doors against floor furniture
  for (const wall of level.walls || []) {
    for (const op of wall.openings || []) {
      if (op.type !== 'door_hinged' && op.type !== 'door_double') continue;
      const sweep = doorSwingPolygon(wall, op, nodeMap);
      if (!sweep) continue;

      for (const item of obstacles) {
        const poly = footprints.get(item.id);
        if (polygonsIntersect(sweep, poly)) {
          const def = getCatalogItem(item.catalogId);
          const nameIt = def?.nameIt || item.catalogId;
          const nameEn = def?.nameEn || item.catalogId;
          issues.push({
            severity: 'error',
            code: 'door-blocked',
            itemId: item.id,
            wallId: wall.id,
            posMm: { x: item.xMm, y: item.yMm },
            titleIt: `Porta ostruita da ${nameIt}`,
            titleEn: `Door swing blocked by ${nameEn}`,
            detailIt: `L'ingombro di apertura della porta interferisce con "${nameIt}". Sposta l'arredo o inverti il verso di apertura.`,
            detailEn: `The door swing arc intersects "${nameEn}". Move the item or flip the door swing direction.`
          });
        }
      }
    }
  }

  // 2. Check furniture-to-furniture overlaps (excluding chairs tucked slightly under tables)
  const isChair = (id) => id === 'dining_chair' || id === 'bar_stool' || id === 'office_chair';
  const isTable = (id) =>
    id === 'dining_table_6' ||
    id === 'dining_table_round' ||
    id === 'desk_work' ||
    id === 'kitchen_island' ||
    id === 'coffee_table' ||
    id === 'coffee_table_round';

  for (let i = 0; i < obstacles.length; i++) {
    for (let j = i + 1; j < obstacles.length; j++) {
      const a = obstacles[i];
      const b = obstacles[j];
      if (!verticalRangesOverlap(a, b)) continue;
      // Chairs naturally tuck partly under dining tables/desks/islands
      if ((isChair(a.catalogId) && isTable(b.catalogId)) || (isChair(b.catalogId) && isTable(a.catalogId))) {
        continue;
      }
      const polyA = footprints.get(a.id);
      const polyB = footprints.get(b.id);
      if (polygonsIntersect(polyA, polyB)) {
        const defA = getCatalogItem(a.catalogId);
        const defB = getCatalogItem(b.catalogId);
        issues.push({
          severity: 'error',
          code: 'item-overlap',
          itemId: a.id,
          posMm: { x: Math.round((a.xMm + b.xMm) / 2), y: Math.round((a.yMm + b.yMm) / 2) },
          titleIt: `Sovrapposizione: ${defA?.nameIt || a.catalogId} / ${defB?.nameIt || b.catalogId}`,
          titleEn: `Overlap: ${defA?.nameEn || a.catalogId} / ${defB?.nameEn || b.catalogId}`,
          detailIt: 'Due arredi si sovrappongono nello stesso spazio. Riposiziona uno dei due elementi.',
          detailEn: 'Two furniture items overlap in the same footprint. Reposition one of them.'
        });
      }
    }
  }

  // 3. Check tight awkward gaps between large furniture and opposite walls (150 mm..580 mm dead zone)
  for (const item of obstacles) {
    if (item.dimensionsMm.w < 800 && item.dimensionsMm.d < 800) continue;
    const poly = footprints.get(item.id);
    for (const wall of level.walls || []) {
      if (wall.id === item.hostWallId) continue;
      const ep = wallEndpoints(wall, nodeMap);
      if (!ep) continue;
      let minClear = Infinity;
      for (const p of poly) {
        const proj = pointToSegmentProjection(p.x, p.y, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
        if (proj.t > 0.05 && proj.t < 0.95) {
          const clear = proj.dist - wall.thicknessMm / 2;
          if (clear < minClear) minClear = clear;
        }
      }
      if (minClear > 180 && minClear < 560) {
        const def = getCatalogItem(item.catalogId);
        issues.push({
          severity: 'warn',
          code: 'tight-passage',
          itemId: item.id,
          posMm: { x: item.xMm, y: item.yMm },
          titleIt: `Passaggio stretto vicino a ${def?.nameIt || item.catalogId} (${Math.round(minClear / 10)} cm)`,
          titleEn: `Tight passage near ${def?.nameEn || item.catalogId} (${Math.round(minClear / 10)} cm)`,
          detailIt: 'Si consigliano almeno 65–75 cm liberi per il passaggio comodo (oppure accostare il mobile al muro).',
          detailEn: 'At least 65–75 cm is recommended for comfortable circulation (or push the piece flush against the wall).'
        });
        break;
      }
    }
  }

  // 4. Aero-illuminating ratio (Italian D.M. 5/7/1975 >= 1/8 = 0.125) for habitable rooms
  const wallById = new Map((level.walls || []).map((w) => [w.id, w]));
  const roomLightMetrics = [];

  for (const room of level.rooms || []) {
    if (!HABITABLE_CATS.has(room.category)) continue;
    let glazedSqm = 0;
    for (const wid of room.wallIds || []) {
      const wall = wallById.get(wid);
      if (!wall) continue;
      for (const op of wall.openings || []) {
        if (GLAZED_TYPES.has(op.type)) {
          glazedSqm += (op.widthMm * op.heightMm) / 1_000_000;
        }
      }
    }
    const ratio = room.areaSqm > 0 ? glazedSqm / room.areaSqm : 0;
    const ok = ratio >= 0.125;
    roomLightMetrics.push({
      roomId: room.id,
      roomName: room.name,
      areaSqm: room.areaSqm,
      glazedSqm: Number(glazedSqm.toFixed(2)),
      ratio,
      ok
    });

    if (!ok) {
      const denom = ratio > 0 ? (1 / ratio).toFixed(1) : '∞';
      issues.push({
        severity: 'warn',
        code: 'low-daylight',
        roomId: room.id,
        posMm: room.centroidMm,
        titleIt: `Luce naturale insufficiente in ${room.name} (1/${denom})`,
        titleEn: `Low natural daylight in ${room.name} (1/${denom})`,
        detailIt: `Rapporto aeroilluminante ${glazedSqm.toFixed(2)} m² / ${room.areaSqm.toFixed(1)} m². Lo standard abitativo richiede almeno 1/8 (${(room.areaSqm / 8).toFixed(2)} m² di finestre).`,
        detailEn: `Window-to-floor ratio is ${glazedSqm.toFixed(2)} m² / ${room.areaSqm.toFixed(1)} m². Habitability guidelines recommend at least 1/8 (${(room.areaSqm / 8).toFixed(2)} m²).`
      });
    }
  }

  // Compute 0-100 Habitability Score
  let score = 100;
  for (const iss of issues) {
    score -= iss.severity === 'error' ? 18 : 8;
  }
  score = Math.max(0, Math.min(100, score));

  return {
    score,
    issues,
    roomLightMetrics,
    summary: {
      errors: issues.filter((i) => i.severity === 'error').length,
      warnings: issues.filter((i) => i.severity === 'warn').length
    }
  };
}
