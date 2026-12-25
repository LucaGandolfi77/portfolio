/**
 * Domus Studio — Automatic room detection from planar wall graph.
 * Uses pruned half-edge minimal face traversal (Y-down coordinate system:
 * clockwise cycles have positive signed area -> interior rooms).
 */

import { uid } from './schema.js';
import {
  buildNodeMap,
  dist,
  pointInPolygon,
  polygonAreaSigned,
  polygonCentroid
} from './geometry.js';

export const ROOM_CATEGORIES = [
  { id: 'living', nameIt: 'Soggiorno', nameEn: 'Living Room', habitable: true, defaultFloor: 'parquet_oak' },
  { id: 'kitchen', nameIt: 'Cucina', nameEn: 'Kitchen', habitable: true, defaultFloor: 'gres_light' },
  { id: 'dining', nameIt: 'Sala da pranzo', nameEn: 'Dining Room', habitable: true, defaultFloor: 'parquet_oak' },
  { id: 'bedroom', nameIt: 'Camera da letto', nameEn: 'Bedroom', habitable: true, defaultFloor: 'parquet_herringbone' },
  { id: 'bathroom', nameIt: 'Bagno', nameEn: 'Bathroom', habitable: false, defaultFloor: 'marble_carrara' },
  { id: 'office', nameIt: 'Studio', nameEn: 'Home Office', habitable: true, defaultFloor: 'parquet_oak' },
  { id: 'hallway', nameIt: 'Corridoio', nameEn: 'Hallway', habitable: false, defaultFloor: 'terrazzo_venetian' },
  { id: 'balcony', nameIt: 'Terrazza / Balcone', nameEn: 'Terrace / Balcony', habitable: false, defaultFloor: 'decking_wood' },
  { id: 'garden', nameIt: 'Giardino', nameEn: 'Garden', habitable: false, defaultFloor: 'lawn_grass' }
];

function canonicalCycleKey(nodeIds) {
  if (!nodeIds.length) return '';
  let minIdx = 0;
  for (let i = 1; i < nodeIds.length; i++) {
    if (nodeIds[i] < nodeIds[minIdx]) minIdx = i;
  }
  const rotated = [...nodeIds.slice(minIdx), ...nodeIds.slice(0, minIdx)];
  return rotated.join('|');
}

/**
 * Extracts all minimal interior room polygons from level.walls and reconciles
 * them with existing level.rooms metadata (name, category, materials).
 */
export function detectRooms(level) {
  const nodeMap = buildNodeMap(level);

  // Build undirected adjacency and edge-to-wall map
  const adj = new Map();
  const wallBetween = new Map();

  for (const w of level.walls) {
    if (!nodeMap.has(w.startNodeId) || !nodeMap.has(w.endNodeId)) continue;
    if (w.startNodeId === w.endNodeId) continue;

    if (!adj.has(w.startNodeId)) adj.set(w.startNodeId, new Set());
    if (!adj.has(w.endNodeId)) adj.set(w.endNodeId, new Set());
    adj.get(w.startNodeId).add(w.endNodeId);
    adj.get(w.endNodeId).add(w.startNodeId);
    wallBetween.set(`${w.startNodeId}->${w.endNodeId}`, w);
    wallBetween.set(`${w.endNodeId}->${w.startNodeId}`, w);
  }

  // Prune dead-end spurs (degree < 2) iteratively so open interior partitions don't break face loops
  let pruned = true;
  while (pruned) {
    pruned = false;
    for (const [nodeId, neighbors] of [...adj.entries()]) {
      if (neighbors.size < 2) {
        for (const nb of neighbors) {
          adj.get(nb)?.delete(nodeId);
        }
        adj.delete(nodeId);
        pruned = true;
      }
    }
  }

  // Sort neighbors around every remaining node by ascending atan2 (clockwise in Y-down)
  const sortedAdj = new Map();
  for (const [nodeId, neighbors] of adj.entries()) {
    const u = nodeMap.get(nodeId);
    const list = [...neighbors].sort((idA, idB) => {
      const a = nodeMap.get(idA);
      const b = nodeMap.get(idB);
      return Math.atan2(a.y - u.y, a.x - u.x) - Math.atan2(b.y - u.y, b.x - u.x);
    });
    sortedAdj.set(nodeId, list);
  }

  const visited = new Set();
  const seenKeys = new Set();
  const rawFaces = [];

  for (const [startU, neighbors] of sortedAdj.entries()) {
    for (const startV of neighbors) {
      const startKey = `${startU}->${startV}`;
      if (visited.has(startKey)) continue;

      const cycle = [];
      let u = startU;
      let v = startV;
      let guard = 0;
      let closed = false;

      while (guard < 500) {
        guard++;
        const edgeKey = `${u}->${v}`;
        if (visited.has(edgeKey)) break;
        visited.add(edgeKey);
        cycle.push(u);

        const list = sortedAdj.get(v);
        if (!list || list.length < 2) break;
        const backIdx = list.indexOf(u);
        if (backIdx === -1) break;
        const nextIdx = (backIdx - 1 + list.length) % list.length;
        const w = list[nextIdx];

        u = v;
        v = w;
        if (u === startU && v === startV) {
          closed = true;
          break;
        }
      }

      if (!closed || cycle.length < 3) continue;
      // Ensure simple cycle (no repeated vertices)
      if (new Set(cycle).size !== cycle.length) continue;

      const pts = cycle.map((id) => nodeMap.get(id));
      const signedAreaMm2 = polygonAreaSigned(pts);
      // In Y-down coordinates, interior minimal faces have positive signed area
      if (signedAreaMm2 <= 0) continue;

      const grossSqm = signedAreaMm2 / 1_000_000;
      if (grossSqm < 0.4) continue;

      const key = canonicalCycleKey(cycle);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      // Compute perimeter, wall IDs, and net area subtracting half wall thickness along perimeter
      let perimeterMm = 0;
      let wallHalfAreaMm2 = 0;
      const wallIds = [];
      for (let i = 0; i < cycle.length; i++) {
        const aId = cycle[i];
        const bId = cycle[(i + 1) % cycle.length];
        const len = dist(nodeMap.get(aId), nodeMap.get(bId));
        perimeterMm += len;
        const wall = wallBetween.get(`${aId}->${bId}`);
        if (wall) {
          wallIds.push(wall.id);
          wallHalfAreaMm2 += len * (wall.thicknessMm / 2);
        }
      }
      const netSqm = Math.max(0.2, (signedAreaMm2 - wallHalfAreaMm2) / 1_000_000);
      const centroid = polygonCentroid(pts);
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);

      rawFaces.push({
        cycleNodeIds: cycle,
        wallIds,
        polygon: pts,
        centroidMm: centroid,
        grossAreaSqm: Number(grossSqm.toFixed(2)),
        areaSqm: Number(netSqm.toFixed(2)),
        perimeterM: Number((perimeterMm / 1000).toFixed(2)),
        boundsMm: {
          minX: Math.min(...xs),
          maxX: Math.max(...xs),
          minY: Math.min(...ys),
          maxY: Math.max(...ys)
        }
      });
    }
  }

  // Reconcile metadata with existing level.rooms
  const existing = Array.isArray(level.rooms) ? level.rooms : [];
  const usedExisting = new Set();

  const updatedRooms = rawFaces.map((face, idx) => {
    let bestMatch = null;
    let bestScore = -1;

    for (const prev of existing) {
      if (usedExisting.has(prev.id)) continue;
      let score = 0;
      if (prev.centroidMm && pointInPolygon(prev.centroidMm.x, prev.centroidMm.y, face.polygon)) {
        score += 100;
      }
      if (Array.isArray(prev.cycleNodeIds) && prev.cycleNodeIds.length) {
        const prevSet = new Set(prev.cycleNodeIds);
        const overlap = face.cycleNodeIds.filter((id) => prevSet.has(id)).length;
        const union = new Set([...prev.cycleNodeIds, ...face.cycleNodeIds]).size;
        score += (overlap / Math.max(1, union)) * 50;
      }
      if (score > bestScore && score >= 25) {
        bestScore = score;
        bestMatch = prev;
      }
    }

    if (bestMatch) {
      usedExisting.add(bestMatch.id);
      return {
        ...bestMatch,
        cycleNodeIds: face.cycleNodeIds,
        wallIds: face.wallIds,
        centroidMm: face.centroidMm,
        grossAreaSqm: face.grossAreaSqm,
        areaSqm: face.areaSqm,
        perimeterM: face.perimeterM,
        boundsMm: face.boundsMm
      };
    }

    return {
      id: uid('room'),
      name: `Stanza ${idx + 1}`,
      category: 'living',
      floorMaterial: 'parquet_oak',
      ceilingMaterial: 'plaster_warm_white',
      cycleNodeIds: face.cycleNodeIds,
      wallIds: face.wallIds,
      centroidMm: face.centroidMm,
      grossAreaSqm: face.grossAreaSqm,
      areaSqm: face.areaSqm,
      perimeterM: face.perimeterM,
      boundsMm: face.boundsMm
    };
  });

  level.rooms = updatedRooms;
  return updatedRooms;
}

export function getRoomPolygon(room, nodeMap) {
  if (!room || !Array.isArray(room.cycleNodeIds)) return [];
  const pts = [];
  for (const id of room.cycleNodeIds) {
    const n = nodeMap.get(id);
    if (!n) return [];
    pts.push(n);
  }
  return pts;
}
