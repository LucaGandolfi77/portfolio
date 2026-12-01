#!/usr/bin/env node
/**
 * Builds data/world.json, everything the game needs to know about the town
 * besides its look (which comes from the Fidenza 3D models):
 *   - building footprints and heights, for collisions and rooftop landings;
 *   - trees, as small round obstacles;
 *   - the road graph (nodes and edges with width and kind), for traffic,
 *     pedestrians, the GPS line and the minimap;
 *   - places: the door of every bar, restaurant and shop on the wall of its
 *     building, with OpenStreetMap opening hours when known;
 *   - parking spots along the streets and the grass strip of the airfield.
 *
 * Source: projects/fidenza-3d/data/fidenza-city.json (© OpenStreetMap
 * contributors, ODbL 1.0; heights in the centre from the DBTR © Regione
 * Emilia-Romagna, CC BY 4.0).
 *
 *   node games/fidenza-aperta/scripts/build-world.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../../projects/fidenza-3d/data/fidenza-city.json', import.meta.url));
const OUT = fileURLToPath(new URL('../data/world.json', import.meta.url));
const D = JSON.parse(readFileSync(SRC, 'utf8'));
const r1 = (v) => Math.round(v * 10) / 10;

/* ---------------------------------------------------------------- buildings */
const buildings = [];
for (const b of D.buildings) {
  const p = b.poly.map(r1);
  if (p.length < 6) continue;
  buildings.push([Math.round(b.h * 10) / 10, ...p]);
}

/* ---------------------------------------------------------------- roads */
const CAR = new Set(['motorway', 'motorway_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary',
  'tertiary_link', 'residential', 'unclassified', 'living_street', 'service']);
const WALK = new Set(['footway', 'pedestrian', 'path', 'cycleway', 'track']);
const RANK = { motorway: 6, motorway_link: 5, primary: 5, primary_link: 4, secondary: 4, secondary_link: 3, tertiary: 3,
  tertiary_link: 3, residential: 2, unclassified: 2, living_street: 1, service: 1, pedestrian: 0, footway: 0, path: 0, cycleway: 0, track: 0 };
const nodes = [];
const index = new Map();
const node = (x, z) => {
  const k = `${Math.round(x * 10)},${Math.round(z * 10)}`;
  let i = index.get(k);
  if (i === undefined) { i = nodes.length; nodes.push([r1(x), r1(z)]); index.set(k, i); }
  return i;
};
const roads = [];   // [rank, width, carFlag, nameIndex, n0, n1, n2...]
const surface = []; // per road: [height of the asphalt, drawn width]
// Heights of the surfaces in projects/fidenza-3d/blender/build_city.py (ROAD and
// AREA): streets, squares and parks sit a few centimetres to 0.95 m above the
// ground, 4 cm apart, so the game must walk and drive on them, not at y = 0.
const ROAD_Y = { service: 0.30, residential: 0.34, unclassified: 0.38, tertiary: 0.42, secondary: 0.46, primary_link: 0.50,
  primary: 0.50, living_street: 0.54, pedestrian: 0.58, footway: 0.62, cycleway: 0.66, path: 0.62, track: 0.28, trunk: 0.50,
  motorway: 0.70, motorway_link: 0.68, trunk_link: 0.50, secondary_link: 0.46, tertiary_link: 0.42 };
const AREA_Y = { urban: 0.04, industrial: 0.07, farmland: 0.10, forest: 0.12, park: 0.15, grass: 0.18, cemetery: 0.21, school: 0.21,
  sport: 0.24, parking: 0.27, platform: 0.95, scrub: 0.12, water: 0.26, farmyard: 0.09, commercial: 0.07 };
const names = [''];
const nameIdx = (n) => { if (!n) return 0; let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } return i; };
for (const r of D.roads) {
  if (!CAR.has(r.kind) && !WALK.has(r.kind)) continue;
  const ids = [];
  for (let i = 0; i < r.pts.length; i += 2) {
    const id = node(r.pts[i], r.pts[i + 1]);
    if (ids[ids.length - 1] !== id) ids.push(id);
  }
  if (ids.length < 2) continue;
  const w = Math.max(CAR.has(r.kind) ? 4 : 2, Number(r.w) || 0);
  roads.push([RANK[r.kind] ?? 1, r1(w), CAR.has(r.kind) ? (r.kind.startsWith('motorway') ? 2 : 1) : 0, nameIdx(r.name), ...ids]);
  // the surface as the Blender model draws it: its height and its real width
  surface.push([ROAD_Y[r.kind] ?? 0.3, r1(Math.max(1.4, Number(r.w) || 4))]);
}

/* ---------------------------------------------------------------- geometry helpers */
const CELL = 64;
const grid = new Map();
buildings.forEach((b, i) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 1; k < b.length; k += 2) { x0 = Math.min(x0, b[k]); x1 = Math.max(x1, b[k]); z0 = Math.min(z0, b[k + 1]); z1 = Math.max(z1, b[k + 1]); }
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
    for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
      const k = `${cx},${cz}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
});
const near = (x, z, r) => {
  const out = new Set();
  for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++)
    for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
      for (const i of grid.get(`${cx},${cz}`) || []) out.add(i);
  return [...out];
};
function inside(b, x, z) {
  let c = false;
  const n = (b.length - 1) / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = b[1 + i * 2], zi = b[2 + i * 2], xj = b[1 + j * 2], zj = b[2 + j * 2];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
/** Closest point on the outline of a building and the outward normal. */
function closestWall(b, x, z) {
  let best = null;
  const n = (b.length - 1) / 2;
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += b[1 + j * 2] * b[2 + i * 2] - b[1 + i * 2] * b[2 + j * 2];
  for (let i = 0; i < n; i++) {
    const ax = b[1 + i * 2], az = b[2 + i * 2], bx = b[1 + ((i + 1) % n) * 2], bz = b[2 + ((i + 1) % n) * 2];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    if (L2 < 2) continue;
    const t = Math.max(0.15, Math.min(0.85, ((x - ax) * dx + (z - az) * dz) / L2));
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) {
      const L = Math.sqrt(L2);
      // outward normal: depends on the winding of the outline
      const s = area > 0 ? -1 : 1;
      best = { d, x: px, z: pz, nx: (-dz / L) * s, nz: (dx / L) * s };
    }
  }
  return best;
}
const blocked = (x, z, pad = 0) => near(x, z, pad + 1).some((i) => inside(buildings[i], x, z) ||
  (pad && [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].some(([a, c]) => inside(buildings[i], x + a, z + c))));

/* ---------------------------------------------------------------- places and doors */
// The Duomo opens on Piazza Duomo through its central portal (the model of
// projects/fidenza-3d/blender/build_city.py puts the façade at x = -292.2).
const DOOR_FIXED = { duomo: [-292.6, 2.6, -1.571] };
const DOOR_FROM = {};
function doorFor(x, z, reach = 40) {
  let door = null;
  for (const i of near(x, z, reach)) {
    const w = closestWall(buildings[i], x, z);
    if (w && w.d < reach && (!door || w.d < door.d)) {
      // the door must open onto free ground
      if (!blocked(w.x + w.nx * 1.2, w.z + w.nz * 1.2)) door = w;
    }
  }
  return door && [r1(door.x + door.nx * 0.15), r1(door.z + door.nz * 0.15), Math.round(Math.atan2(door.nx, door.nz) * 1000) / 1000];
}
const places = [];
for (const p of D.places) {
  if (p.category === 'district') { places.push({ id: p.id, name: p.name, cat: p.category, kind: p.kind, x: r1(p.x), z: r1(p.z) }); continue; }
  const q = { id: p.id, name: p.name, cat: p.category, kind: p.kind || '', x: r1(p.x), z: r1(p.z) };
  if (p.address) q.address = p.address;
  if (p.hours) q.hours = p.hours;
  if (p.curated) q.curated = 1;
  // the door: on the nearest wall, unless the point is in the open (a square, a park).
  const ref = DOOR_FROM[p.id] || [p.x, p.z];
  const door = DOOR_FIXED[p.id] || doorFor(ref[0], ref[1]);
  if (door) q.door = door;
  places.push(q);
}


/* ---------------------------------------------------------------- places of the story (invented) */
// Bar Aurora, Nico's flat, Bruno's garage and the building site are not real
// businesses: they are put on real buildings near these points.
const STORY = [
  { id: 'aurora', name: 'Bar Aurora', cat: 'story', kind: 'bar', at: [14.6, -21] },
  { id: 'casa', name: 'Casa di Nico', cat: 'story', kind: 'home', at: [-18.6, 112] },
  { id: 'officina', name: 'Officina Bruno', cat: 'story', kind: 'garage', at: [571.3, -83] },
  { id: 'cantiere', name: 'Cantiere Valcavi', cat: 'story', kind: 'site', at: [532.1, 1312.6] },
];
for (const s of STORY) {
  const door = doorFor(s.at[0], s.at[1], 60);
  places.push({ id: s.id, name: s.name, cat: s.cat, kind: s.kind, x: r1(s.at[0]), z: r1(s.at[1]), ...(door ? { door } : {}) });
}

/* ---------------------------------------------------------------- parking along the streets */
const parking = [];
const used = [];
for (const r of roads) {
  const [rank, w, car] = r;
  if (car !== 1 || rank < 1 || rank > 3) continue;
  const ids = r.slice(4);
  for (let k = 0; k < ids.length - 1; k++) {
    const [ax, az] = nodes[ids[k]], [bx, bz] = nodes[ids[k + 1]];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 14) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let t = 9; t < L - 9; t += 55) {
      const side = (k + Math.round(t)) % 2 ? 1 : -1;
      const off = w / 2 + 1.3;
      const x = ax + ux * t - uz * off * side, z = az + uz * t + ux * off * side;
      if (blocked(x, z, 2.5)) continue;
      if (used.some(([u, v]) => Math.abs(u - x) < 30 && Math.abs(v - z) < 30)) continue;
      used.push([x, z]);
      parking.push([r1(x), r1(z), Math.round(Math.atan2(ux, uz) * 100) / 100]);
    }
  }
}

/* ---------------------------------------------------------------- the airfield */
// a 320 m grass strip in open country: no buildings within 60 m, no roads
// across it, as close to the town as possible
function strip() {
  const segs = [];
  for (const r of roads) {
    const ids = r.slice(4);
    for (let k = 0; k < ids.length - 1; k++) segs.push([...nodes[ids[k]], ...nodes[ids[k + 1]]]);
  }
  const segDist = (x, z, s) => {
    const [ax, az, bx, bz] = s;
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    return Math.hypot(ax + dx * t - x, az + dz * t - z);
  };
  const B = D.meta.bounds;
  let best = null;
  for (let x = B.minX + 300; x < B.maxX - 300; x += 40)
    for (let z = B.minZ + 300; z < B.maxZ - 300; z += 40) {
      const d0 = Math.hypot(x + 100, z);
      if (d0 < 1500 || (best && d0 > best.d)) continue;
      for (const ang of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
        const ux = Math.sin(ang), uz = Math.cos(ang);
        let ok = true;
        for (let t = -170; t <= 170 && ok; t += 20) {
          const px = x + ux * t, pz = z + uz * t;
          if (near(px, pz, 70).some((i) => {
            const b = buildings[i];
            for (let k = 1; k < b.length; k += 2) if (Math.hypot(b[k] - px, b[k + 1] - pz) < 70) return true;
            return inside(b, px, pz);
          })) ok = false;
          if (ok && segs.some((s) => segDist(px, pz, s) < 25)) ok = false;
        }
        if (ok) { best = { x: r1(x), z: r1(z), yaw: Math.round(ang * 1000) / 1000, d: d0 }; break; }
      }
    }
  return best;
}
const airfield = strip();

const world = {
  meta: { ...D.meta, counts: undefined, source: 'projects/fidenza-3d/data/fidenza-city.json' },
  names, nodes, roads, buildings, surface,
  areas: D.areas.map((a) => [AREA_Y[a.kind] ?? 0.05, ...a.poly.map(r1)]),
  waterways: D.waterways.map((w) => [0.29, r1(Number(w.w) || 3), ...w.pts.map(r1)]),
  railways: D.railways.map((r) => [0.72, 3.4, ...r.pts.map(r1)]),
  trees: D.trees.map((t) => [r1(t.x), r1(t.z)]),
  places, parking, airfield,
};
writeFileSync(OUT, JSON.stringify(world));
const kb = (JSON.stringify(world).length / 1024).toFixed(0);
console.log(`data/world.json: ${kb} kB · ${buildings.length} edifici · ${nodes.length} nodi · ${roads.length} strade · ` +
  `${places.filter((p) => p.door).length}/${places.length} porte · ${parking.length} parcheggi · campo volo ${JSON.stringify(airfield)}`);
