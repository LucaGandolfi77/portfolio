/**
 * Domus Studio — Pure 2D planar geometry, snapping, wall T/X splitting,
 * polygon math and OBB collision helpers.
 * All units in integer millimetres (mm); Y axis points down (2D screen / plan).
 */

import { uid } from './schema.js';

export const NODE_MERGE_TOL_MM = 50;
export const MIN_WALL_LENGTH_MM = 120;

export function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function buildNodeMap(level) {
  const map = new Map();
  for (const n of level.nodes) map.set(n.id, n);
  return map;
}

export function wallEndpoints(wall, nodeMap) {
  const a = nodeMap.get(wall.startNodeId);
  const b = nodeMap.get(wall.endNodeId);
  if (!a || !b) return null;
  return { a, b };
}

export function wallLength(wall, nodeMap) {
  const ep = wallEndpoints(wall, nodeMap);
  return ep ? dist(ep.a, ep.b) : 0;
}

export function wallAngle(wall, nodeMap) {
  const ep = wallEndpoints(wall, nodeMap);
  return ep ? Math.atan2(ep.b.y - ep.a.y, ep.b.x - ep.a.x) : 0;
}

export function pointToSegmentProjection(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return { t: 0, dist: Math.hypot(px - ax, py - ay), x: ax, y: ay };
  }
  const rawT = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { t, rawT, dist: Math.hypot(px - x, py - y), x, y };
}

/**
 * Exact 2D segment intersection between [a1, a2] and [b1, b2].
 * Returns { x, y, t, u } if segments intersect (excluding parallel overlaps), else null.
 */
export function segmentIntersection(a1, a2, b1, b2) {
  const rX = a2.x - a1.x;
  const rY = a2.y - a1.y;
  const sX = b2.x - b1.x;
  const sY = b2.y - b1.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;

  const qpX = b1.x - a1.x;
  const qpY = b1.y - a1.y;
  const t = (qpX * sY - qpY * sX) / denom;
  const u = (qpX * rY - qpY * rX) / denom;

  const eps = 1e-5;
  if (t >= -eps && t <= 1 + eps && u >= -eps && u <= 1 + eps) {
    return {
      x: Math.round(a1.x + t * rX),
      y: Math.round(a1.y + t * rY),
      t: Math.max(0, Math.min(1, t)),
      u: Math.max(0, Math.min(1, u))
    };
  }
  return null;
}

/**
 * Snaps a raw world coordinate (mm) to nodes, wall segments, orthogonal/45° angles,
 * and metric grid.
 */
export function snapPoint(x, y, level, options = {}) {
  const {
    snapEnabled = true,
    gridMm = 100,
    nodeRadiusMm = 180,
    wallRadiusMm = 140,
    anchor = null,
    angleSnap = true,
    ignoreNodeId = null
  } = options;

  let sx = Math.round(x);
  let sy = Math.round(y);
  let snappedNodeId = null;
  let snappedWallId = null;
  let guide = null;

  if (!snapEnabled) {
    return { x: sx, y: sy, snappedNodeId, snappedWallId, guide };
  }

  // 1. Magnetic snap to existing nodes
  let bestNodeDist = nodeRadiusMm;
  for (const n of level.nodes) {
    if (n.id === ignoreNodeId) continue;
    const d = Math.hypot(n.x - sx, n.y - sy);
    if (d < bestNodeDist) {
      bestNodeDist = d;
      snappedNodeId = n.id;
      sx = n.x;
      sy = n.y;
    }
  }
  if (snappedNodeId) {
    return { x: sx, y: sy, snappedNodeId, snappedWallId: null, guide: { type: 'node', x: sx, y: sy } };
  }

  // 2. Orthogonal / 45° angle snap from anchor before grid
  if (anchor && angleSnap) {
    const dx = sx - anchor.x;
    const dy = sy - anchor.y;
    const len = Math.hypot(dx, dy);
    if (len > 80) {
      const ang = Math.atan2(dy, dx);
      const step = Math.PI / 4; // 45° increments
      const nearest = Math.round(ang / step) * step;
      const diff = Math.abs(ang - nearest);
      if (diff < 0.14) { // ~8° capture cone
        const snappedLen = Math.round(len / gridMm) * gridMm;
        sx = Math.round(anchor.x + Math.cos(nearest) * snappedLen);
        sy = Math.round(anchor.y + Math.sin(nearest) * snappedLen);
        guide = { type: 'angle', from: anchor, to: { x: sx, y: sy }, deg: Math.round((nearest * 180) / Math.PI) };
      }
    }
  }

  // 3. Magnetic snap onto existing wall interior (T-junction)
  const nodeMap = buildNodeMap(level);
  let bestWallDist = wallRadiusMm;
  for (const w of level.walls) {
    if (w.startNodeId === ignoreNodeId || w.endNodeId === ignoreNodeId) continue;
    const ep = wallEndpoints(w, nodeMap);
    if (!ep) continue;
    const proj = pointToSegmentProjection(sx, sy, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
    if (proj.t > 0.02 && proj.t < 0.98 && proj.dist < bestWallDist) {
      bestWallDist = proj.dist;
      snappedWallId = w.id;
      sx = Math.round(proj.x);
      sy = Math.round(proj.y);
      guide = { type: 'wall', x: sx, y: sy, wallId: w.id };
    }
  }
  if (snappedWallId) {
    return { x: sx, y: sy, snappedNodeId: null, snappedWallId, guide };
  }

  // 4. Alignment guides with existing node X or Y coordinates
  let alignedX = false;
  let alignedY = false;
  for (const n of level.nodes) {
    if (n.id === ignoreNodeId) continue;
    if (!alignedX && Math.abs(n.x - sx) < gridMm * 0.7) {
      sx = n.x;
      alignedX = true;
      guide = { type: 'align-x', x: n.x, refY: n.y };
    }
    if (!alignedY && Math.abs(n.y - sy) < gridMm * 0.7) {
      sy = n.y;
      alignedY = true;
      guide = { type: 'align-y', y: n.y, refX: n.x };
    }
  }

  // 5. Metric grid snap
  if (!alignedX) sx = Math.round(sx / gridMm) * gridMm;
  if (!alignedY) sy = Math.round(sy / gridMm) * gridMm;

  return { x: sx, y: sy, snappedNodeId: null, snappedWallId: null, guide };
}

/**
 * Finds an existing node within tolerance or creates a new one.
 */
export function findOrCreateNode(level, x, y, tolMm = NODE_MERGE_TOL_MM) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  for (const n of level.nodes) {
    if (Math.hypot(n.x - rx, n.y - ry) <= tolMm) {
      return n;
    }
  }
  const node = { id: uid('n'), x: rx, y: ry };
  level.nodes.push(node);
  return node;
}

/**
 * Splits an existing wall at a given nodeId, remapping openings cleanly.
 */
export function splitWallAtNode(level, wallId, nodeId) {
  const idx = level.walls.findIndex((w) => w.id === wallId);
  if (idx === -1) return null;
  const wall = level.walls[idx];
  if (wall.startNodeId === nodeId || wall.endNodeId === nodeId) return null;

  const nodeMap = buildNodeMap(level);
  const a = nodeMap.get(wall.startNodeId);
  const b = nodeMap.get(wall.endNodeId);
  const p = nodeMap.get(nodeId);
  if (!a || !b || !p) return null;

  const lenA = dist(a, p);
  const lenB = dist(p, b);
  if (lenA < MIN_WALL_LENGTH_MM * 0.5 || lenB < MIN_WALL_LENGTH_MM * 0.5) return null;

  const openingsA = [];
  const openingsB = [];
  for (const op of wall.openings || []) {
    const center = op.offsetMm + op.widthMm / 2;
    if (center <= lenA) {
      if (op.widthMm + 100 <= lenA) {
        const clamped = Math.max(50, Math.min(lenA - op.widthMm - 50, op.offsetMm));
        openingsA.push({ ...op, offsetMm: Math.round(clamped) });
      }
    } else if (op.widthMm + 100 <= lenB) {
      const shifted = op.offsetMm - lenA;
      const clamped = Math.max(50, Math.min(lenB - op.widthMm - 50, shifted));
      openingsB.push({ ...op, offsetMm: Math.round(clamped) });
    }
  }

  const w1 = {
    ...wall,
    id: uid('w'),
    startNodeId: wall.startNodeId,
    endNodeId: nodeId,
    openings: openingsA
  };
  const w2 = {
    ...wall,
    id: uid('w'),
    startNodeId: nodeId,
    endNodeId: wall.endNodeId,
    openings: openingsB
  };

  level.walls.splice(idx, 1, w1, w2);
  return [w1, w2];
}

function hasWallBetween(level, idA, idB) {
  return level.walls.some(
    (w) =>
      (w.startNodeId === idA && w.endNodeId === idB) ||
      (w.startNodeId === idB && w.endNodeId === idA)
  );
}

/**
 * Adds a wall from (x1, y1) to (x2, y2), automatically handling:
 * - endpoint merging to nearby nodes
 * - T-junction splits on existing walls
 * - X-junction crossing splits
 * - duplicate prevention
 */
export function addWallWithSplits(level, x1, y1, x2, y2, props = {}) {
  const startPt = { x: Math.round(x1), y: Math.round(y1) };
  const endPt = { x: Math.round(x2), y: Math.round(y2) };
  if (dist(startPt, endPt) < MIN_WALL_LENGTH_MM) return [];

  const thicknessMm = Math.round(props.thicknessMm || 180);
  const heightMm = Math.round(props.heightMm || level.defaultCeilingMm || 2700);
  const materialLeft = props.materialLeft || 'plaster_warm_white';
  const materialRight = props.materialRight || 'plaster_warm_white';

  // Gather split points along the new segment [0, 1]
  const splitParams = [{ t: 0, x: startPt.x, y: startPt.y }, { t: 1, x: endPt.x, y: endPt.y }];

  // Check existing nodes lying on the new segment
  for (const n of level.nodes) {
    const proj = pointToSegmentProjection(n.x, n.y, startPt.x, startPt.y, endPt.x, endPt.y);
    if (proj.dist <= NODE_MERGE_TOL_MM && proj.t > 0.001 && proj.t < 0.999) {
      splitParams.push({ t: proj.t, x: n.x, y: n.y });
    }
  }

  // Check intersections with existing walls
  const nodeMapInit = buildNodeMap(level);
  const wallsToSplit = [];
  for (const w of level.walls) {
    const ep = wallEndpoints(w, nodeMapInit);
    if (!ep) continue;

    // Endpoints of new wall hitting interior of existing wall (T-junction)
    for (const pt of [startPt, endPt]) {
      const proj = pointToSegmentProjection(pt.x, pt.y, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist <= NODE_MERGE_TOL_MM && proj.t > 0.02 && proj.t < 0.98) {
        wallsToSplit.push({ wallId: w.id, x: Math.round(proj.x), y: Math.round(proj.y) });
      }
    }

    // Crossing intersection (X-junction)
    const hit = segmentIntersection(startPt, endPt, ep.a, ep.b);
    if (hit) {
      if (hit.t > 0.01 && hit.t < 0.99) {
        splitParams.push({ t: hit.t, x: hit.x, y: hit.y });
      }
      if (hit.u > 0.01 && hit.u < 0.99) {
        wallsToSplit.push({ wallId: w.id, x: hit.x, y: hit.y });
      }
    }
  }

  // Perform splits on existing walls first
  for (const sp of wallsToSplit) {
    const n = findOrCreateNode(level, sp.x, sp.y);
    // Find whichever wall currently contains this point (since previous splits may have replaced wallId)
    const nm = buildNodeMap(level);
    for (const candidate of [...level.walls]) {
      const ep = wallEndpoints(candidate, nm);
      if (!ep) continue;
      if (candidate.startNodeId === n.id || candidate.endNodeId === n.id) continue;
      const proj = pointToSegmentProjection(n.x, n.y, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist <= NODE_MERGE_TOL_MM && proj.t > 0.02 && proj.t < 0.98) {
        splitWallAtNode(level, candidate.id, n.id);
        break;
      }
    }
  }

  // Sort and deduplicate split points along the new wall
  splitParams.sort((a, b) => a.t - b.t);
  const orderedNodes = [];
  for (const sp of splitParams) {
    const node = findOrCreateNode(level, sp.x, sp.y);
    if (!orderedNodes.length || orderedNodes[orderedNodes.length - 1].id !== node.id) {
      orderedNodes.push(node);
    }
  }

  const created = [];
  for (let i = 0; i < orderedNodes.length - 1; i++) {
    const nA = orderedNodes[i];
    const nB = orderedNodes[i + 1];
    if (nA.id === nB.id) continue;
    if (dist(nA, nB) < MIN_WALL_LENGTH_MM * 0.5) continue;
    if (hasWallBetween(level, nA.id, nB.id)) continue;

    const wall = {
      id: uid('w'),
      startNodeId: nA.id,
      endNodeId: nB.id,
      thicknessMm,
      heightMm,
      materialLeft,
      materialRight,
      openings: []
    };
    level.walls.push(wall);
    created.push(wall);
  }

  cleanupOrphanNodes(level);
  return created;
}

export function addRectRoomWalls(level, x1, y1, x2, y2, props = {}) {
  const minX = Math.round(Math.min(x1, x2));
  const maxX = Math.round(Math.max(x1, x2));
  const minY = Math.round(Math.min(y1, y2));
  const maxY = Math.round(Math.max(y1, y2));
  if (maxX - minX < 600 || maxY - minY < 600) return [];

  const created = [
    ...addWallWithSplits(level, minX, minY, maxX, minY, props),
    ...addWallWithSplits(level, maxX, minY, maxX, maxY, props),
    ...addWallWithSplits(level, maxX, maxY, minX, maxY, props),
    ...addWallWithSplits(level, minX, maxY, minX, minY, props)
  ];
  return created;
}

export function cleanupOrphanNodes(level) {
  const used = new Set();
  for (const w of level.walls) {
    used.add(w.startNodeId);
    used.add(w.endNodeId);
  }
  level.nodes = level.nodes.filter((n) => used.has(n.id));
}

export function clampOpeningsOnWall(wall, nodeMap) {
  const len = wallLength(wall, nodeMap);
  if (!wall.openings) return;
  wall.openings = wall.openings
    .filter((op) => op.widthMm + 80 <= len)
    .map((op) => ({
      ...op,
      offsetMm: Math.round(Math.max(40, Math.min(len - op.widthMm - 40, op.offsetMm)))
    }));
}

export function polygonAreaSigned(pts) {
  let sum = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    sum += pts[j].x * pts[i].y - pts[i].x * pts[j].y;
  }
  return sum / 2;
}

export function polygonCentroid(pts) {
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const cross = pts[j].x * pts[i].y - pts[i].x * pts[j].y;
    area2 += cross;
    cx += (pts[j].x + pts[i].x) * cross;
    cy += (pts[j].y + pts[i].y) * cross;
  }
  if (Math.abs(area2) < 1e-6) {
    const avgX = pts.reduce((s, p) => s + p.x, 0) / (pts.length || 1);
    const avgY = pts.reduce((s, p) => s + p.y, 0) / (pts.length || 1);
    return { x: Math.round(avgX), y: Math.round(avgY) };
  }
  return {
    x: Math.round(cx / (3 * area2)),
    y: Math.round(cy / (3 * area2))
  };
}

export function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function itemFootprintPolygon(item, shrinkMm = 0) {
  const hw = Math.max(20, item.dimensionsMm.w / 2 - shrinkMm);
  const hd = Math.max(20, item.dimensionsMm.d / 2 - shrinkMm);
  const rad = ((item.rotationDeg || 0) * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd]
  ];
  return corners.map(([lx, ly]) => ({
    x: item.xMm + lx * c - ly * s,
    y: item.yMm + lx * s + ly * c
  }));
}

/**
 * Separating Axis Theorem (SAT) intersection test for two convex polygons.
 */
export function polygonsIntersect(polyA, polyB) {
  const polys = [polyA, polyB];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const nx = -(p2.y - p1.y);
      const ny = p2.x - p1.x;
      let minA = Infinity, maxA = -Infinity;
      for (const p of polyA) {
        const proj = p.x * nx + p.y * ny;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Infinity, maxB = -Infinity;
      for (const p of polyB) {
        const proj = p.x * nx + p.y * ny;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }
      if (maxA <= minB || maxB <= minA) return false;
    }
  }
  return true;
}

/**
 * Computes the minimum distance between a point and a polygon's edges.
 */
export function distancePointToPolygon(px, py, poly) {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const d = pointToSegmentProjection(px, py, a.x, a.y, b.x, b.y).dist;
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Snaps a furniture item against the nearest wall if within snapDistMm.
 * Returns { xMm, yMm, rotationDeg, hostWallId } or null if no wall is close.
 */
export function snapItemToWall(xMm, yMm, itemDepthMm, level, snapDistMm = 260) {
  const nodeMap = buildNodeMap(level);
  let best = null;
  let bestDist = snapDistMm;

  for (const w of level.walls) {
    const ep = wallEndpoints(w, nodeMap);
    if (!ep) continue;
    const proj = pointToSegmentProjection(xMm, yMm, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
    if (proj.t < 0.02 || proj.t > 0.98) continue;

    const wallClearance = w.thicknessMm / 2 + itemDepthMm / 2 + 12;
    const delta = Math.abs(proj.dist - wallClearance);
    if (proj.dist < wallClearance + snapDistMm && delta < bestDist) {
      const dx = ep.b.x - ep.a.x;
      const dy = ep.b.y - ep.a.y;
      const len = Math.hypot(dx, dy) || 1;
      // Normal pointing to the side where cursor lies
      let nx = -dy / len;
      let ny = dx / len;
      const side = (xMm - proj.x) * nx + (yMm - proj.y) * ny;
      if (side < 0) {
        nx = -nx;
        ny = -ny;
      }
      // Front of item faces away from wall (along normal)
      // Item local +Y is front, so rotationDeg = atan2(ny, nx) - 90°
      const rotDeg = ((Math.atan2(ny, nx) * 180) / Math.PI - 90 + 360) % 360;
      bestDist = delta;
      best = {
        xMm: Math.round(proj.x + nx * wallClearance),
        yMm: Math.round(proj.y + ny * wallClearance),
        rotationDeg: Math.round(rotDeg),
        hostWallId: w.id
      };
    }
  }
  return best;
}
