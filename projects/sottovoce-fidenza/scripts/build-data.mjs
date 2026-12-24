#!/usr/bin/env node
/**
 * Turns the town data already in this repository into what the ride needs:
 *   data/town.json    buildings with edge flags, streets, areas, water, rails, trees, boundary walls, places
 *   data/surface.bin  1 m grid: what the wheel is rolling on (deflate-raw)
 *   data/sky.bin      2 m grid, two planes: roof height and visible sky at street level (deflate-raw)
 *
 * It reads, and never writes, projects/fidenza-3d/data/fidenza-city.json and
 * games/borgo-pwa/{src/data/fidenza.json,data/dbtr-heights.json}.
 *
 *   node projects/sottovoce-fidenza/scripts/build-data.mjs
 *
 * © OpenStreetMap contributors (ODbL 1.0). Heights and street widths: DBTR ©
 * Regione Emilia-Romagna (CC BY 4.0). Roof colours and most tree positions:
 * AGEA 2023 orthophoto via Regione Emilia-Romagna.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { area2, inside, segDist, lineDist, fillPoly, fillLine } from './geo.mjs';
import { REGION, SURF, ZONE_CENTRE, HEIGHT_GUESS, PASSAGES, DIGS } from '../js/data/region.js';

const root = (p) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const out = (p) => fileURLToPath(new URL(`../data/${p}`, import.meta.url));
const load = (p) => JSON.parse(readFileSync(root(p), 'utf8'));
const city = load('projects/fidenza-3d/data/fidenza-city.json');
const borgo = load('games/borgo-pwa/src/data/fidenza.json');
const dbtr = load('games/borgo-pwa/data/dbtr-heights.json').buildings;
const R = REGION, M = 420;                       // the ring outside the region is only a skyline
const near = (x, z, m = 0) => x > R.x0 - m && x < R.x1 + m && z > R.z0 - m && z < R.z1 + m;
const anyNear = (p, m) => { for (let i = 0; i < p.length; i += 2) if (near(p[i], p[i + 1], m)) return true; return false; };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 15)) >>> 0; };
const r1 = (v) => Math.round(v * 10) / 10;

/* ------------------------------------------------------------ buildings */
const known = new Map(borgo.buildings.map((b) => [String(b.id), b]));
const buildings = [];
for (const b of city.buildings) {
  if (!near(b.x, b.z, M)) continue;
  let p = b.poly.slice();
  if (p[0] === p.at(-2) && p[1] === p.at(-1)) p = p.slice(0, -2);
  for (let i = 0; i < p.length && p.length > 6;) { // drop points closer than 25 cm
    const j = (i + 2) % p.length;
    if (Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) < 0.25) p.splice(j, 2); else i += 2;
  }
  if (p.length < 6 || Math.abs(area2(p)) < 12) continue;
  if (area2(p) < 0) { const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); p = q; }
  const k = known.get(String(b.id)), meas = !!dbtr[b.id]?.length;
  buildings.push({ id: b.id, p, h: HEIGHT_GUESS[b.id] ?? k?.h ?? b.h, roof: k?.roof ?? b.roof, kind: b.kind, area: Math.abs(area2(p)) / 2, lm: b.id === '2428450' ? 'comunale' : ((q) => q === 'comunale' ? null : q)(k?.landmark ?? b.landmark), // the source marks the council offices; the real town hall is the block south of the square
    meas: meas && !HEIGHT_GUESS[b.id], x: b.x, z: b.z, name: b.name });
}
buildings.sort((a, b) => a.x + a.z - b.x - b.z);

/* ------------------------------------------------------------ grids */
const G = { x: R.x0, z: R.z0, s: 0.5, w: (R.x1 - R.x0) * 2, h: (R.z1 - R.z0) * 2 };
const bid = new Int32Array(G.w * G.h).fill(-1);
buildings.forEach((b, i) => fillPoly(G, b.p, (x, z) => { const c = z * G.w + x; if (bid[c] < 0 || buildings[bid[c]].h < b.h) bid[c] = i; }));
const at = (x, z) => { const ix = Math.floor((x - G.x) / G.s), iz = Math.floor((z - G.z) / G.s); return ix < 0 || iz < 0 || ix >= G.w || iz >= G.h ? -1 : bid[iz * G.w + ix]; };

/* ------------------------------------------------------------ streets */
const RIDE = new Set(['tertiary', 'unclassified', 'residential', 'track', 'service', 'cycleway', 'secondary', 'footway', 'pedestrian', 'living_street', 'primary', 'path', 'primary_link', 'secondary_link', 'tertiary_link']);
const bRoad = new Map(borgo.roads.map((r) => [String(r.id), r]));
const throughBuilding = (p) => {
  let inn = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(l / 0.5));
    for (let k = 0; k < n; k++) if (at(p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n) >= 0) inn += l / n;
  }
  return inn;
};
const roads = [];
for (const r of city.roads) {
  if (!RIDE.has(r.kind) && !/motorway|trunk/.test(r.kind)) continue;
  if (!anyNear(r.pts, M)) continue;
  const w = bRoad.get(String(r.id))?.w ?? r.w, inn = throughBuilding(r.pts);
  roads.push({ id: r.id, k: r.kind, n: r.name, w, p: r.pts, br: r.bridge, inn: r1(inn), pass: PASSAGES.includes(String(r.id)) });
}
const crossing = roads.filter((r) => r.inn > 1.2 && !r.pass);
const CAR = new Set(['tertiary', 'unclassified', 'residential', 'secondary', 'primary', 'living_street', 'service', 'primary_link', 'secondary_link', 'tertiary_link']);

/* ------------------------------------------------------------ surfaces, 1 m */
const S = { x: R.x0, z: R.z0, s: 1, w: R.x1 - R.x0, h: R.z1 - R.z0 };
const surf = new Uint8Array(S.w * S.h).fill(SURF.lot);
const paint = (v, only) => (x, z) => { const c = z * S.w + x; if (!only || only.has(surf[c])) surf[c] = v; };
const AREA = { park: SURF.grass, grass: SURF.grass, forest: SURF.grass, scrub: SURF.grass, farmland: SURF.field, sport: SURF.grass, cemetery: SURF.gravel, parking: SURF.asphalt, platform: SURF.slab, water: SURF.water };
const areas = city.areas.filter((a) => anyNear(a.poly, M) && AREA[a.kind] != null && Math.abs(area2(a.poly)) / 2 > 40).map((a) => ({ k: a.kind, n: a.name, p: a.poly }));
// open country: where no building stands within 70 m and nothing else is mapped, it is a field
{
  const c = 10, w = Math.ceil(S.w / c), h = Math.ceil(S.h / c), near1 = new Uint8Array(w * h);
  for (const b of buildings) {
    const ix = Math.floor((b.x - S.x) / c), iz = Math.floor((b.z - S.z) / c), r = b.area > 90 ? 6 : 3;
    for (let z = iz - r; z <= iz + r; z++) for (let x = ix - r; x <= ix + r; x++) if (x >= 0 && z >= 0 && x < w && z < h && Math.hypot(x - ix, z - iz) <= r) near1[z * w + x]++;
  }
  for (let z = 0; z < S.h; z++) for (let x = 0; x < S.w; x++) if (near1[Math.floor(z / c) * w + Math.floor(x / c)] < 2) surf[z * S.w + x] = SURF.field;
}
fillPoly(S, ZONE_CENTRE, paint(SURF.setts));
for (const a of areas) fillPoly(S, a.p, paint(AREA[a.k]));
const water = city.waterways.filter((w) => anyNear(w.pts, M)).map((w) => ({ n: w.name, w: /Stirone/.test(w.name) ? 11 : w.w, p: w.pts, main: /Stirone/.test(w.name) }));
const rails = city.railways.filter((w) => anyNear(w.pts, M)).map((w) => ({ n: w.name, p: w.pts }));
for (const r of rails) fillLine(S, r.p, 2, paint(SURF.gravel));
const inCentre = (x, z) => inside(ZONE_CENTRE, x, z);
const SIDE = 1.6;
for (const r of roads) if (CAR.has(r.k) && r.k !== 'service') for (let i = 0; i + 3 < r.p.length; i += 2) if (!inCentre((r.p[i] + r.p[i + 2]) / 2, (r.p[i + 1] + r.p[i + 3]) / 2)) fillLine(S, r.p.slice(i, i + 4), r.w / 2 + SIDE, paint(SURF.walk));
const SK = { footway: SURF.slab, path: SURF.gravel, track: SURF.gravel, cycleway: SURF.asphalt, pedestrian: SURF.setts };
for (const kind of ['path', 'track', 'footway', 'cycleway', 'service', 'pedestrian', 'car']) for (const r of roads) {
  if (kind === 'car' ? !(CAR.has(r.k) && r.k !== 'service') : r.k !== kind) continue;
  if (r.inn > 1.2 && !r.pass) continue;
  const mx = r.p[(r.p.length >> 2) * 2], mz = r.p[(r.p.length >> 2) * 2 + 1];
  const v = inCentre(mx, mz) ? SURF.setts : SK[r.k] ?? SURF.asphalt;
  const only = kind === 'footway' ? new Set([SURF.lot, SURF.grass, SURF.field, SURF.gravel]) : null;
  fillLine(S, r.p, Math.max(1, r.w / 2), paint(v, only));
}
for (const [v, p] of [[SURF.cobble, REGION.duomoSquare]]) fillPoly(S, p, paint(v));
for (const w of water) if (w.main) fillLine(S, w.p, w.w / 2, paint(SURF.water));
for (const d of DIGS) { fillPoly(S, d.poly, paint(SURF.grass)); for (const b of d.bridges) fillLine(S, b.p, b.w / 2 + 0.3, paint(SURF.wood)); }
for (const r of roads) if (r.br || (CAR.has(r.k) && water.some((w) => w.main && crosses(r.p, w.p)))) for (const w of water) if (w.main) for (let i = 0; i + 3 < r.p.length; i += 2) if (lineDist(w.p, (r.p[i] + r.p[i + 2]) / 2, (r.p[i + 1] + r.p[i + 3]) / 2) < 60) fillLine(S, r.p.slice(i, i + 4), Math.max(1.4, r.w / 2), paint(CAR.has(r.k) ? SURF.asphalt : SURF.wood));
function crosses(a, b) {
  for (let i = 0; i + 3 < a.length; i += 2) for (let j = 0; j + 3 < b.length; j += 2) {
    const d = (a[i + 2] - a[i]) * (b[j + 3] - b[j + 1]) - (a[i + 3] - a[i + 1]) * (b[j + 2] - b[j]); if (!d) continue;
    const t = ((b[j] - a[i]) * (b[j + 3] - b[j + 1]) - (b[j + 1] - a[i + 1]) * (b[j + 2] - b[j])) / d, u = ((b[j] - a[i]) * (a[i + 3] - a[i + 1]) - (b[j + 1] - a[i + 1]) * (a[i + 2] - a[i])) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}
// smooth stone strips along the walls of the centre: the rider's favourite line
const surfAt = (x, z) => { const ix = Math.floor(x - S.x), iz = Math.floor(z - S.z); return ix < 0 || iz < 0 || ix >= S.w || iz >= S.h ? -1 : surf[iz * S.w + ix]; };

/* ------------------------------------------------------------ edges: party walls, public fronts, shops */
// public space = flood fill from the streets over free cells
const pub = new Uint8Array(bid.length), stack = [];
for (const r of roads) if (r.inn <= 1.2 || r.pass) for (let i = 0; i + 3 < r.p.length; i += 2) {
  const n = Math.max(1, Math.ceil(Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1])));
  for (let k = 0; k <= n; k++) { const ix = Math.floor((r.p[i] + (r.p[i + 2] - r.p[i]) * k / n - G.x) * 2), iz = Math.floor((r.p[i + 1] + (r.p[i + 3] - r.p[i + 1]) * k / n - G.z) * 2); const c = iz * G.w + ix; if (ix > 0 && iz > 0 && ix < G.w - 1 && iz < G.h - 1 && bid[c] < 0 && !pub[c]) { pub[c] = 1; stack.push(c); } }
}
while (stack.length) { const c = stack.pop(); for (const d of [1, -1, G.w, -G.w]) { const e = c + d; if (e >= 0 && e < pub.length && !pub[e] && bid[e] < 0) { pub[e] = 1; stack.push(e); } } }
const shops = city.places.filter((p) => ['shop', 'food', 'service'].includes(p.category) && near(p.x, p.z)).map((p) => ({ x: p.x, z: p.z, f: p.category === 'food' ? 2 : 1 }));
let measured = 0;
const flags = { party: 0, street: 0, shop: 0 };
for (const [bi, b] of buildings.entries()) {
  b.e = []; if (b.meas) measured++;
  const n = b.p.length;
  for (let i = 0; i < n; i += 2) {
    const ax = b.p[i], az = b.p[i + 1], bx = b.p[(i + 2) % n], bz = b.p[(i + 3) % n], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L;
    // how much of the edge is covered by a neighbour, and how high
    let cover = 0, hn = 99, open = 0, tot = 0;
    for (let s = 0.4; s < L; s += 0.7) {
      tot++; const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L; let hit = -1;
      for (const o of [0.45, 0.9]) { const q = at(x + nx * o, z + nz * o); if (q >= 0 && q !== bi) { hit = q; break; } }
      if (hit >= 0) { cover++; hn = Math.min(hn, buildings[hit].h); }
      const ix = Math.floor((x + nx * 1.1 - G.x) * 2), iz = Math.floor((z + nz * 1.1 - G.z) * 2); if (ix >= 0 && iz >= 0 && ix < G.w && iz < G.h && pub[iz * G.w + ix]) open++;
    }
    let t = 0, hv = 0; tot ||= 1;                    // 0 back, 1 public front, 2 party wall
    if (cover / tot > 0.6) { t = 2; hv = Math.min(hn, b.h); flags.party++; }
    else if (open / tot > 0.4) {
      const mx = (ax + bx) / 2 + nx * 1.5, mz = (az + bz) / 2 + nz * 1.5; let d = 99;
      for (const r of roads) if (r.k !== 'track' && r.k !== 'path') { const q = lineDist(r.p, mx, mz) - r.w / 2; if (q < d) d = q; if (d < 1) break; }
      t = d < 14 ? 1 : 0; if (t) flags.street++;
    }
    b.e.push({ t, hv, shop: 0, ax, az, bx, bz, L, nx, nz });
  }
}
for (const s of shops) {
  let best = null, bd = 16;
  for (const b of buildings) if (Math.abs(b.x - s.x) < 45 && Math.abs(b.z - s.z) < 45) for (const e of b.e) if (e.t === 1 && e.L > 3) { const d = segDist(s.x, s.z, e.ax, e.az, e.bx, e.bz); if (d < bd) { bd = d; best = e; } }
  if (best) { best.shop = Math.max(best.shop, s.f); flags.shop++; }
}

/* ------------------------------------------------------------ places to eat and drink, with their real names */
// [name, kind, address, x dm, z dm on the wall, wall normal x100]. Only names, kinds and addresses from OpenStreetMap: no logos, no hours.
const venues = [], EAT = { bakery: 'bakery', pastry: 'pastry' };
for (const p of city.places.filter((p) => (p.category === 'food' || EAT[p.kind]) && p.name && near(p.x, p.z)).sort((a, b) => (b.address ? 1 : 0) - (a.address ? 1 : 0))) {
  if (venues.some((v) => v[0] === p.name && Math.hypot(v[3] / 10 - p.x, v[4] / 10 - p.z) < 60)) continue;         // mapped twice
  let q = null, bd = 60; for (const b of buildings) if (Math.abs(b.x - p.x) < 90 && Math.abs(b.z - p.z) < 90) for (const e of b.e) if (e.t === 1 && e.L > 3) { const d = segDist(p.x, p.z, e.ax, e.az, e.bx, e.bz); if (d < bd) { bd = d; q = e; } }
  if (!q) { console.log('no street front for', p.name); continue; } const t = Math.max(1.6 / q.L, Math.min(1 - 1.6 / q.L, ((p.x - q.ax) * (q.bx - q.ax) + (p.z - q.az) * (q.bz - q.az)) / q.L ** 2)); q.shop = 2;
  venues.push([p.name, p.kind, p.address || '', Math.round((q.ax + (q.bx - q.ax) * t) * 10), Math.round((q.az + (q.bz - q.az) * t) * 10), Math.round(q.nx * 100), Math.round(q.nz * 100)]);
}

/* ------------------------------------------------------------ boundary walls of private lots (estimated) */
const carGrid = new Uint8Array(S.w * S.h);
for (const r of roads) if (r.inn <= 1.2) fillLine(S, r.p, r.w / 2 + (CAR.has(r.k) && r.k !== 'service' ? SIDE - 0.4 : 0.5), (x, z) => { carGrid[z * S.w + x] = 1; });
const roadCell = (x, z) => { const ix = Math.floor(x - S.x), iz = Math.floor(z - S.z); return ix >= 0 && iz >= 0 && ix < S.w && iz < S.h && carGrid[iz * S.w + ix]; };
const walls = [];
for (const r of roads) {
  if (!['residential', 'tertiary', 'unclassified', 'secondary'].includes(r.k)) continue;
  for (const side of [1, -1]) {
    let run = [];
    const flush = () => { if (run.length > 3) walls.push(run.slice()); run = []; };
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
      const nx = (bz - az) / L * side, nz = -(bx - ax) / L * side, off = r.w / 2 + SIDE + 0.15;
      for (let s = 0; s < L; s += 2.5) {
        const x = ax + (bx - ax) * s / L + nx * off, z = az + (bz - az) * s / L + nz * off;
        let ok = near(x, z, -5) && !inCentre(x, z) && at(x, z) < 0 && at(x + nx * 0.7, z + nz * 0.7) < 0 && at(x - nx * 0.6, z - nz * 0.6) < 0 && surfAt(x + nx * 1.5, z + nz * 1.5) === SURF.lot && !roadCell(x, z) && !roadCell(x + nx, z + nz);
        if (ok) { let home = false; for (let d = 2; d < 26 && !home; d += 2) { const q = at(x + nx * d, z + nz * d); if (q >= 0) { home = buildings[q].area > 45 && buildings[q].h > 4; break; } } ok = home; }
        if (ok) run.push(r1(x), r1(z)); else flush();
      }
      if (i + 5 < r.p.length) { const cx = r.p[i + 4] - bx, cz = r.p[i + 5] - bz, turn = Math.abs(Math.atan2((bx - ax) * cz - (bz - az) * cx, (bx - ax) * cx + (bz - az) * cz)); if (turn > 0.5) flush(); }
    }
    flush();
  }
}
const simp = (p) => { const o = [p[0], p[1]]; for (let i = 2; i + 3 < p.length; i += 2) { const k = o.length; if (segDist(p[i], p[i + 1], o[k - 2], o[k - 1], p[i + 2], p[i + 3]) > 0.12 || Math.hypot(p[i] - o[k - 2], p[i + 1] - o[k - 1]) > 22) o.push(p[i], p[i + 1]); } o.push(p.at(-2), p.at(-1)); return o; };

/* ------------------------------------------------------------ trees */
const trees = [];
for (const t of borgo.trees) {
  if (!near(t.x, t.z, 200)) continue;
  if (near(t.x, t.z)) { if (at(t.x, t.z) >= 0 || roadCell(t.x, t.z) || surfAt(t.x, t.z) === SURF.water) continue; }
  const s = surfAt(t.x, t.z), row = t.source === 'rows' || t.source === 'osm';
  trees.push([r1(t.x), r1(t.z), Math.round(Math.min(20, Math.max(4, t.h)) * 10), row ? 1 : s === SURF.lot ? 2 : 0]);
}

/* ------------------------------------------------------------ sky and height grids, 2 m */
const K = { x: R.x0, z: R.z0, s: 2, w: (R.x1 - R.x0) / 2, h: (R.z1 - R.z0) / 2 };
const dsm = new Float32Array(K.w * K.h);
for (let z = 0; z < K.h; z++) for (let x = 0; x < K.w; x++) { let m = 0, c = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const q = bid[(z * 4 + j) * G.w + x * 4 + i]; if (q >= 0) { m += buildings[q].h; c++; } } dsm[z * K.w + x] = c >= 8 ? m / c : 0; }
const svf = new Uint8Array(K.w * K.h);
for (let z = 0; z < K.h; z++) for (let x = 0; x < K.w; x++) {
  let sum = 0;
  for (let a = 0; a < 16; a++) {
    const dx = Math.cos(a * Math.PI / 8), dz = Math.sin(a * Math.PI / 8); let t = 0;
    for (let d = dsm[z * K.w + x] > 0 ? 0 : 1; d < 26; d += d < 6 ? 1 : 2) { const ix = Math.round(x + dx * d), iz = Math.round(z + dz * d); if (ix < 0 || iz < 0 || ix >= K.w || iz >= K.h) break; const h = dsm[iz * K.w + ix]; if (h > 0) t = Math.max(t, h / (Math.max(d, 0.7) * 2)); }
    sum += 1 / (1 + t * t);                        // cos² of the horizon angle
  }
  svf[z * K.w + x] = Math.round(sum / 16 * 31) * 8;
}

/* ------------------------------------------------------------ write */
const KIND = (b) => /church|chapel/.test(b.kind) ? 3 : /industrial|warehouse|retail|supermarket|commercial|farm|barn|shed|greenhouse|garage|roof|carport|hut/.test(b.kind) || (b.area > 1400 && b.h < 10) ? 2 : 0;
const pack = (p) => p.map((v) => Math.round(v * 10));
const names = [], nid = (n) => { if (!n) return -1; let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; };
const town = {
  meta: { attribution: '© OpenStreetMap contributors (ODbL 1.0) · Altezze e larghezze: DBTR © Regione Emilia-Romagna (CC BY 4.0) · Tetti e alberi: ortofoto AGEA 2023 via Regione Emilia-Romagna', fetched: city.meta.fetched, origin: city.meta.origin, region: R, counts: {} },
  names,
  // [seed, height dm, roof colour, kind, measured, zone, [points dm], [edge codes: t + shop*4], [covered height dm]]
  b: buildings.map((b) => [hash(b.id) & 0xffff, Math.round(b.h * 10), b.roof ?? 0, KIND(b), b.meas ? 1 : 0, inCentre(b.x, b.z) ? 0 : near(b.x, b.z) ? 1 : 2, pack(b.p), b.e.map((e) => e.t + e.shop * 4), b.e.map((e) => Math.round(e.hv * 10)), b.lm || 0]),
  r: roads.filter((r) => r.inn <= 1.2 || r.pass).map((r) => { const m = (r.p.length >> 2) * 2; return [r.k, Math.round(r.w * 10), nid(r.n), (r.br ? 1 : 0) + (r.pass ? 2 : 0) + (inCentre(r.p[m], r.p[m + 1]) ? 4 : 0), pack(r.p)]; }),
  a: areas.map((a) => [a.k, pack(a.p)]),
  w: water.map((w) => [w.main ? 1 : 0, Math.round(w.w * 10), pack(w.p)]),
  l: rails.map((w) => pack(w.p)),
  t: trees, f: walls.map((w) => pack(simp(w))),
  v: venues,
  p: borgo.places.filter((p) => near(p.x, p.z)).map((p) => [p.id, Math.round(p.x), Math.round(p.z)]),
};
town.meta.counts = { buildings: buildings.length, inRegion: buildings.filter((b) => near(b.x, b.z)).length, measured, roads: town.r.length, trees: trees.length, walls: walls.length, venues: venues.length };
writeFileSync(out('town.json'), JSON.stringify(town));
const save = (f, a) => { const z = deflateRawSync(a, { level: 9 }); writeFileSync(out(f), z); console.log(f, (z.length / 1024).toFixed(0), 'kB'); };
save('surface.bin', surf);
const two = new Uint8Array(K.w * K.h * 2); for (let i = 0; i < dsm.length; i++) { two[i] = Math.min(255, Math.round(dsm[i] * 5)); two[i + dsm.length] = svf[i]; }
save('sky.bin', two);
console.log(town.meta.counts, flags, 'town.json', (JSON.stringify(town).length / 1024).toFixed(0), 'kB');
console.log('streets mapped through a building, left out:', crossing.filter((r) => anyNear(r.p, 0)).map((r) => `${r.id} ${r.k} ${r.n || '-'} ${r.inn}m @${r.p[0]},${r.p[1]}`).join(' | '));
