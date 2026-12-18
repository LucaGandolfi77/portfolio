#!/usr/bin/env node
/*
 * extend-fidenza.mjs — grow the playable map east (Via Emilia Est, Via Galileo
 * Ferraris) and south (towards Coduro, Casella Vecchia and Casella Nuova) by
 * merging data/osm-extension.json (see osm-extract-tiles.mjs) into
 * src/data/fidenza.json.
 *
 *   node scripts/extend-fidenza.mjs
 *
 * The original snapshot that build-fidenza.mjs read is no longer in the repo,
 * so the existing data (with its measured heights and widths) is kept and only
 * the new ground is added:
 *  - buildings, areas and furniture whose centre lies outside the old view;
 *  - roads, railways and waterways are clipped to the new view; a way that was
 *    already present is replaced by its full clipped run (keeping its measured
 *    width), so streets cross the old edge without a gap.
 * Running it again gives the same file. Shop and brand names are not copied.
 *
 * Data © OpenStreetMap contributors, ODbL 1.0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = join(root, 'src', 'data', 'fidenza.json');
const extFile = join(root, 'data', 'osm-extension.json');
const data = JSON.parse(readFileSync(dataFile, 'utf8'));
const ext = JSON.parse(readFileSync(extFile, 'utf8'));

/* The view of the first build (play bounds -1450..1390 x -600..1400, plus 60 m). */
const OLD_VIEW = { minX: -1510, maxX: 1450, minZ: -660, maxZ: 1460 };
const PLAY = { minX: -1450, maxX: 2460, minZ: -600, maxZ: 2260 };
const BUFFER = 60;
const VIEW = { minX: PLAY.minX - BUFFER, maxX: PLAY.maxX + BUFFER, minZ: PLAY.minZ - BUFFER, maxZ: PLAY.maxZ + BUFFER };

const inside = (p, b) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
const isNew = (p) => inside(p, VIEW) && !inside(p, OLD_VIEW);
const round = (v) => Math.round(v * 10) / 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const flat = (poly) => poly.flatMap(([x, z]) => [x, z]);

function shoelace(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    s += x1 * z2 - x2 * z1;
  }
  return Math.abs(s) / 2;
}
function centroid(poly) {
  let x = 0, z = 0, a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const c = x1 * z2 - x2 * z1;
    a += c; x += (x1 + x2) * c; z += (z1 + z2) * c;
  }
  a /= 2;
  if (Math.abs(a) < 0.001) return { x: poly.reduce((s, p) => s + p[0], 0) / poly.length, z: poly.reduce((s, p) => s + p[1], 0) / poly.length };
  return { x: x / (6 * a), z: z / (6 * a) };
}
function simplify(points, tol) {
  if (points.length <= 3) return points;
  let max = 0, index = 0;
  const [x1, z1] = points[0];
  const [x2, z2] = points[points.length - 1];
  const dx = x2 - x1, dz = z2 - z1, den = Math.hypot(dx, dz) || 1;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, z] = points[i];
    const d = Math.abs(dz * x - dx * z + x2 * z1 - z2 * x1) / den;
    if (d > max) { index = i; max = d; }
  }
  if (max <= tol) return [points[0], points[points.length - 1]];
  return simplify(points.slice(0, index + 1), tol).slice(0, -1).concat(simplify(points.slice(index), tol));
}
function cleanPoly(poly, tol) {
  const pts = [];
  for (const [x, z] of poly) {
    const last = pts[pts.length - 1];
    if (!last || Math.abs(last[0] - x) > 0.05 || Math.abs(last[1] - z) > 0.05) pts.push([x, z]);
  }
  const s = simplify(pts, tol);
  return s.length >= 3 ? s : [];
}
/* Runs of a polyline inside the view; a run is cut exactly on the view edge. */
function clipRuns(points) {
  const runs = [];
  let run = [];
  const edge = (a, b) => {
    let t0 = 0, t1 = 1;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - VIEW.minX], [dx, VIEW.maxX - a[0]], [-dz, a[1] - VIEW.minZ], [dz, VIEW.maxZ - a[1]]]) {
      if (p === 0) { if (q < 0) return null; continue; }
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    }
    return t0 > t1 ? null : [[round(a[0] + dx * t0), round(a[1] + dz * t0)], [round(a[0] + dx * t1), round(a[1] + dz * t1)]];
  };
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const pin = inside({ x: p[0], z: p[1] }, VIEW);
    if (pin) {
      if (!run.length && i > 0) { const c = edge(points[i - 1], p); if (c) run.push(c[0]); }
      run.push([round(p[0]), round(p[1])]);
    } else if (run.length) {
      const c = edge(points[i - 1], p);
      if (c) run.push(c[1]);
      runs.push(run);
      run = [];
    } else if (i > 0) {
      const c = edge(points[i - 1], p);
      if (c) runs.push(c);
    }
  }
  if (run.length) runs.push(run);
  return runs.filter((r) => {
    let len = 0;
    for (let i = 1; i < r.length; i++) len += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    return r.length >= 2 && len >= 5;
  });
}

/* --- buildings --- */
const buildingIds = new Set(data.buildings.map((b) => b.id));
const HEIGHT = { industrial: 9, apartments: 13, retail: 7, warehouse: 9, church: 12, garage: 3, garages: 3, shed: 3, roof: 5, house: 8, detached: 8 };
let addedBuildings = 0;
for (const b of ext.buildings) {
  if (buildingIds.has(b.id) || b.poly.length < 3) continue;
  const c = centroid(b.poly);
  if (!isNew(c) || shoelace(b.poly) < 9) continue;
  const poly = cleanPoly(b.poly, 0.35);
  const area = poly.length >= 3 ? shoelace(poly) : 0;
  if (area < 8) continue;
  const kind = b.church ? 'church' : b.kind;
  data.buildings.push({
    id: b.id, kind, name: '',
    x: round(c.x), z: round(c.z),
    h: round(clamp(b.h || HEIGHT[kind] || 8.5, 3, 24)),
    area: round(area), landmark: null, poly: flat(poly)
  });
  buildingIds.add(b.id);
  addedBuildings++;
}

/* --- roads --- */
const ROAD_KINDS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'living_street', 'pedestrian', 'footway', 'cycleway', 'service', 'unclassified', 'primary_link', 'secondary_link', 'tertiary_link']);
const WIDTH = { primary: 7.4, primary_link: 5.5, secondary_link: 5.5, tertiary_link: 5.5, secondary: 8.5, tertiary: 7, residential: 6, unclassified: 5.5, service: 4, pedestrian: 6, footway: 2.1, cycleway: 2.4, living_street: 5 };
const ONEWAY = { secondary: 4.3, tertiary: 3.8, residential: 3.8, unclassified: 3.8 };
const baseId = (id) => String(id).split('-')[0];
function replaceLines(list, items, make) {
  const byBase = new Map();
  for (const item of list) {
    const k = baseId(item.id);
    if (!byBase.has(k)) byBase.set(k, item);
  }
  const replaced = new Set(items.map((i) => i.id));
  const kept = list.filter((item) => !replaced.has(baseId(item.id)));
  let added = 0;
  for (const item of items) {
    const old = byBase.get(item.id);
    clipRuns(item.pts).forEach((run, k) => {
      const entry = make(item, old, run);
      if (!entry) return;
      entry.id = k ? `${item.id}-${k}` : item.id;
      kept.push(entry);
      added++;
    });
  }
  return { list: kept, added };
}
const roads = replaceLines(data.roads, ext.roads.filter((r) => ROAD_KINDS.has(r.kind)), (r, old, run) => {
  const w = old ? old.w : clamp((r.oneway && ONEWAY[r.kind]) || WIDTH[r.kind] || 5, 1.4, 14);
  const entry = { id: '', kind: r.kind, name: r.name || '', w, pts: flat(run) };
  if (old?.wOsm !== undefined) entry.wOsm = old.wOsm;
  else entry.wOsm = w;
  return entry;
});
data.roads = roads.list;

/* --- railways (the main line on to Parma and the Fornovo branch) --- */
const rails = replaceLines(data.railways, ext.railways.filter((r) => !r.service), (r, _old, run) => ({ id: '', name: r.name || '', pts: flat(run) }));
/* Railways keep their OSM id without a run suffix, as before. */
data.railways = rails.list.map((r) => ({ ...r, id: baseId(r.id) }));

/* --- waterways --- */
const WATER_KINDS = new Set(['stream', 'ditch', 'river', 'canal']);
const WATER_WIDTH = { 'Torrente Stirone': 18, 'Torrente Rovacchia': 8, stream: 3.5, ditch: 2.2, river: 8, canal: 4 };
const water = replaceLines(data.waterways, ext.waterways.filter((w) => WATER_KINDS.has(w.kind)), (w, old, run) => ({
  id: '', kind: w.kind, name: w.name || '', w: old ? old.w : (WATER_WIDTH[w.name] ?? WATER_WIDTH[w.kind] ?? 3), pts: flat(run)
}));
data.waterways = water.list;

/* --- areas --- */
const AREA_COLORS = { park: 0x74844e, grass: 0x7f8a54, forest: 0x627244, urban: 0xb9aa8d, parking: 0x6f6b62, square: 0xc7b693, sport: 0xa77f61, school: 0xb8ab90, water: 0x6f9fae, platform: 0xb9a885, cemetery: 0x8a8a6f, farmland: 0x9b9a63, industrial: 0x8b8373, hospital: 0xb9aa8d };
const areaIds = new Set(data.areas.map((a) => a.id));
let addedAreas = 0;
for (const a of ext.areas) {
  if (areaIds.has(a.id) || !AREA_COLORS[a.kind] || a.poly.length < 3) continue;
  if (!isNew(centroid(a.poly)) || shoelace(a.poly) < 80) continue;
  const poly = cleanPoly(a.poly, 0.6);
  if (poly.length < 3) continue;
  data.areas.push({ id: a.id, kind: a.kind, name: a.kind === 'parking' ? '' : a.name || '', color: AREA_COLORS[a.kind], poly: flat(poly) });
  areaIds.add(a.id);
  addedAreas++;
}

/* --- trees and street furniture --- */
const key = (f) => `${f.type ?? 'tree'}:${f.x}:${f.z}`;
const treeKeys = new Set(data.trees.map(key));
for (const t of ext.trees) {
  if (!isNew(t) || treeKeys.has(key(t))) continue;
  data.trees.push({ x: t.x, z: t.z, h: 7, leaf: t.leaf });
  treeKeys.add(key(t));
}
const furnitureKeys = new Set(data.furniture.map(key));
for (const f of ext.furniture) {
  if (!isNew(f) || !inside(f, PLAY) || furnitureKeys.has(key(f))) continue;
  data.furniture.push({ type: f.type, x: f.x, z: f.z });
  furnitureKeys.add(key(f));
}

/* --- meta --- */
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (const b of data.buildings) {
  minX = Math.min(minX, b.x); maxX = Math.max(maxX, b.x);
  minZ = Math.min(minZ, b.z); maxZ = Math.max(maxZ, b.z);
}
data.bounds = { minX, maxX, minZ, maxZ };
data.meta.id = 'fidenza-nord-sud-est';
data.meta.name = 'Fidenza — centro, quartieri, Le Azalee, il sud fino a Coduro, Via Emilia Est e il nord agrario';
data.meta.source = 'OpenStreetMap via Overpass (snapshot fidenza-city-v3) and the OpenStreetMap API (east and south extension)';
data.meta.bounds = PLAY;
data.meta.view = VIEW;
data.meta.counts = {
  buildings: data.buildings.length, roads: data.roads.length, areas: data.areas.length, trees: data.trees.length,
  furniture: data.furniture.length, places: data.places.length, railways: data.railways.length, waterways: data.waterways.length
};

writeFileSync(dataFile, JSON.stringify(data));
console.log(`extended ${dataFile}: +${addedBuildings} buildings, ${roads.added} road runs written, ${rails.added} rail runs, ${water.added} waterway runs, +${addedAreas} areas; now ${data.buildings.length} buildings, ${data.roads.length} roads`);
