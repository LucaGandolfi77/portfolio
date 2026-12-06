/* Italy 3D Flight Sim — geographic coordinate and elevation helpers (pure) */

import { WORLD } from './config.js';
import { geoFromWorld, worldFromGeo } from './projection.js';
import { initAirfields, airfieldPads, flattenHeight } from './airfields.js';
import { initCoast, coastDistance, waterLevel, shoreHeight } from './coast.js';

let heights = null;
let meta = null;
let vectors = null;
let smoothed = null;

/* `heightGrid` is the Int16Array from decodeHeights: metres on a grid laid over the map
 * in world units, `meta.cell` apart, from the north-west corner. */
export function initGeo(heightGrid, metaJson, vectorJson) {
  heights = heightGrid;
  meta = metaJson;
  vectors = vectorJson;
  const w = meta.cols, h = meta.rows;
  const at = (x, y) => heights[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  const smooth = new Float32Array(w * h);
  const kernel = [1, 4, 1];
  /* Only land samples are averaged, so the sea floor does not drown the coast. */
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0, weight = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const e = at(x + kx, y + ky);
          if (e <= 0) continue;
          const k = kernel[kx + 1] * kernel[ky + 1];
          sum += e * k;
          weight += k;
        }
      }
      smooth[y * w + x] = weight ? sum / weight : 0;
    }
  }
  smoothed = smooth;
  initCoast({ width: w, height: h, elevation: at, lakes: lakeShapes(), pads: airfieldPads(geoToWorld) });
  initAirfields(naturalHeight, geoToWorld);
}

/* Lakes in data-grid coordinates, each at the level of its lowest shores. */
function lakeShapes() {
  return (vectors?.lakes || []).map(ring => {
    const grid = ring.map(([lon, lat]) => {
      const p = geoToWorld(lon, lat);
      return [(p.x + WORLD.width / 2) / meta.cell, (p.z + WORLD.depth / 2) / meta.cell];
    });
    const shores = ring.map(([lon, lat]) => elevationAt(lon, lat) * WORLD.elevScale).sort((a, b) => a - b);
    return { ring: grid, level: Math.max(1, shores[Math.floor(shores.length * 0.2)]) };
  });
}

export const geoToWorld = worldFromGeo;
export const worldToGeo = geoFromWorld;

/* Catmull–Rom weights for four neighbouring samples. */
function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/* Elevation in metres at a world position, smoothly interpolated. */
export function elevationAtWorld(x, z) {
  if (!smoothed) return 0;
  const { cols, rows, cell } = meta;
  const gx = Math.max(0, Math.min(cols - 1.001, (x + WORLD.width / 2) / cell));
  const gy = Math.max(0, Math.min(rows - 1.001, (z + WORLD.depth / 2) / cell));
  const x1 = Math.floor(gx), y1 = Math.floor(gy);
  const tx = gx - x1, ty = gy - y1;
  const xa = Math.max(0, x1 - 1), xc = x1 + 1, xd = Math.min(cols - 1, x1 + 2);
  const column = y => {
    const o = Math.max(0, Math.min(rows - 1, y)) * cols;
    return cubic(smoothed[o + xa], smoothed[o + x1], smoothed[o + xc], smoothed[o + xd], tx);
  };
  const v = cubic(column(y1 - 1), column(y1), column(y1 + 1), column(y1 + 2), ty);
  return v > 0 ? v : 0;
}

export function elevationAt(lon, lat) {
  const p = geoToWorld(lon, lat);
  return elevationAtWorld(p.x, p.z);
}

/* Height of the ground, or of the water surface. */
export function terrainHeight(x, z) {
  return flattenHeight(x, z, naturalHeight(x, z));
}

/* Relief settles to the plain over this distance at the borders of the map. */
const EDGE_FADE = 1500;

/* Elevation from the data and the shore profile, before the airfields are levelled. */
export function naturalHeight(x, z) {
  const edge = Math.min(WORLD.width / 2 - Math.abs(x), WORLD.depth / 2 - Math.abs(z));
  const t = Math.max(0, Math.min(1, edge / EDGE_FADE));
  const relief = elevationAtWorld(x, z) * WORLD.elevScale * t * t * (3 - 2 * t);
  return shoreHeight(coastDistance(x, z), waterLevel(x, z), relief);
}

export const isWater = (x, z) => coastDistance(x, z) <= 0;

export function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function insideItaly(lon, lat) {
  if (!vectors) return false;
  return vectors.coastline.some(ring => pointInRing(lon, lat, ring));
}

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function worldPolygon(ring) {
  return ring.map(([lon, lat]) => geoToWorld(lon, lat));
}

export function vectorData() { return vectors; }
export function geoMeta() { return meta; }
