#!/usr/bin/env node
/*
 * osm-extract-tiles.mjs — turn OpenStreetMap API tiles (.osm XML, downloaded with
 * https://api.openstreetmap.org/api/0.6/map?bbox=...) into a compact, projected
 * extract of the features the game uses. The extract is kept in the repo
 * (data/osm-extension.json) so extend-fidenza.mjs can run again without network.
 *
 *   node scripts/osm-extract-tiles.mjs <dir-with-.osm-files>
 *
 * Data © OpenStreetMap contributors, ODbL 1.0.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'data', 'osm-extension.json');
const dir = process.argv[2];
if (!dir) {
  console.error('usage: node scripts/osm-extract-tiles.mjs <dir>');
  process.exit(1);
}

const origin = JSON.parse(readFileSync(join(root, 'src', 'data', 'fidenza.json'), 'utf8')).meta.origin;
const mLat = 111320;
const mLon = 111320 * Math.cos((origin.lat * Math.PI) / 180);
const r1 = (v) => Math.round(v * 10) / 10;
const project = (lat, lon) => [r1((lon - origin.lon) * mLon), r1((origin.lat - lat) * mLat)];

const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tagsOf = (body) => {
  const tags = {};
  for (const m of body.matchAll(/<tag k="([^"]*)" v="([^"]*)"\s*\/>/g)) tags[unescape(m[1])] = unescape(m[2]);
  return tags;
};

const nodes = new Map();
const poiNodes = new Map();
const ways = new Map();
const relations = new Map();
for (const file of readdirSync(dir).filter((f) => f.endsWith('.osm')).sort()) {
  const xml = readFileSync(join(dir, file), 'utf8');
  for (const m of xml.matchAll(/<node id="(\d+)"[^>]*?lat="([-\d.]+)" lon="([-\d.]+)"\s*(\/>|>([\s\S]*?)<\/node>)/g)) {
    nodes.set(m[1], project(Number(m[2]), Number(m[3])));
    if (m[5]) {
      const tags = tagsOf(m[5]);
      if (Object.keys(tags).length) poiNodes.set(m[1], tags);
    }
  }
  for (const m of xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
    const refs = [...m[2].matchAll(/<nd ref="(\d+)"\/>/g)].map((n) => n[1]);
    ways.set(m[1], { refs, tags: tagsOf(m[2]) });
  }
  for (const m of xml.matchAll(/<relation id="(\d+)"[^>]*>([\s\S]*?)<\/relation>/g)) {
    const members = [...m[2].matchAll(/<member type="way" ref="(\d+)" role="([^"]*)"\/>/g)].map((n) => ({ ref: n[1], role: n[2] }));
    relations.set(m[1], { members, tags: tagsOf(m[2]) });
  }
}

const pts = (refs) => refs.map((r) => nodes.get(r)).filter(Boolean);
const closed = (refs) => refs.length > 3 && refs[0] === refs[refs.length - 1];

function areaKind(t) {
  if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'playground') return 'park';
  if (t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'village_green' || t.natural === 'grassland') return 'grass';
  if (t.landuse === 'forest' || t.natural === 'wood' || t.natural === 'scrub') return 'forest';
  if (t.landuse === 'residential' || t.landuse === 'commercial' || t.landuse === 'retail') return 'urban';
  if (t.amenity === 'parking') return 'parking';
  if (t.highway === 'pedestrian' || t.place === 'square') return 'square';
  if (t.leisure === 'pitch' || t.leisure === 'sports_centre' || t.leisure === 'stadium' || t.leisure === 'track') return 'sport';
  if (t.amenity === 'school' || t.amenity === 'kindergarten') return 'school';
  if (t.natural === 'water' || t.landuse === 'basin' || t.landuse === 'reservoir') return 'water';
  if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') return 'cemetery';
  if (t.landuse === 'farmland' || t.landuse === 'orchard' || t.landuse === 'vineyard' || t.landuse === 'farmyard') return 'farmland';
  if (t.landuse === 'industrial' || t.landuse === 'railway') return 'industrial';
  if (t.amenity === 'hospital') return 'hospital';
  return null;
}

const FURNITURE = {
  bench: 'bench', waste_basket: 'waste_basket', drinking_water: 'drinking_water', bicycle_parking: 'bicycle_parking',
  recycling: 'recycling', fountain: 'fountain'
};

const out = {
  meta: {
    source: 'OpenStreetMap API 0.6 map tiles',
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    license: 'ODbL-1.0',
    extracted: new Date().toISOString().slice(0, 10),
    origin
  },
  buildings: [],
  roads: [],
  railways: [],
  waterways: [],
  areas: [],
  trees: [],
  furniture: [],
  pois: []
};

const outers = (rel) => rel.members.filter((m) => m.role === 'outer' || m.role === '').map((m) => ways.get(m.ref)).filter(Boolean);
function addArea(id, refs, tags) {
  if (tags.building || tags['building:part']) {
    const levels = Number(tags['building:levels']);
    const h = Number(tags.height) || (levels > 0 ? levels * 3 + 1 : 0);
    out.buildings.push({ id, kind: tags.building || 'yes', church: tags.amenity === 'place_of_worship' || tags.building === 'church', h, poly: pts(refs) });
    return;
  }
  const kind = areaKind(tags);
  if (kind) out.areas.push({ id, kind, name: tags.name || '', poly: pts(refs) });
}

for (const [id, way] of ways) {
  const t = way.tags;
  if (closed(way.refs) && (t.building || areaKind(t)) && !t.highway?.match(/^(primary|secondary|tertiary|residential|service|unclassified|footway|cycleway)$/)) {
    addArea(id, way.refs.slice(0, -1), t);
    continue;
  }
  if (t.highway) {
    out.roads.push({ id, kind: t.highway, name: t.name || '', oneway: t.oneway === 'yes', bridge: t.bridge === 'yes' || t.bridge === 'viaduct', tunnel: t.tunnel === 'yes', pts: pts(way.refs) });
  } else if (t.railway === 'rail') {
    out.railways.push({ id, name: t.name || '', service: t.service || '', pts: pts(way.refs) });
  } else if (t.waterway) {
    out.waterways.push({ id, kind: t.waterway, name: t.name || '', pts: pts(way.refs) });
  } else if (t.natural === 'tree_row') {
    const p = pts(way.refs);
    for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 9));
      for (let k = 0; k < n; k++) out.trees.push({ x: r1(ax + ((bx - ax) * k) / n), z: r1(az + ((bz - az) * k) / n), leaf: 'broadleaved' });
    }
  }
}

/* Multipolygons: only the outer ring of a single closed way is used. */
for (const [id, rel] of relations) {
  if (rel.tags.type !== 'multipolygon') continue;
  for (const way of outers(rel)) {
    if (closed(way.refs)) addArea('r' + id + '-' + way.refs[0], way.refs.slice(0, -1), { ...way.tags, ...rel.tags });
  }
}

for (const [id, t] of poiNodes) {
  const [x, z] = nodes.get(id);
  if (t.natural === 'tree') out.trees.push({ x, z, leaf: t.leaf_type || 'broadleaved' });
  else if (t.highway === 'bus_stop') out.furniture.push({ type: 'bus_stop', x, z });
  else if (t.highway === 'street_lamp') out.furniture.push({ type: 'street_lamp', x, z });
  else if (FURNITURE[t.amenity]) out.furniture.push({ type: FURNITURE[t.amenity], x, z });
  if (t.place || (t.amenity && t.name)) out.pois.push({ id, name: t.name || '', place: t.place || '', amenity: t.amenity || '', x, z });
}

/* Same way can come from two tiles: one entry per id. */
for (const key of ['buildings', 'roads', 'railways', 'waterways', 'areas']) {
  const seen = new Set();
  out[key] = out[key].filter((item) => item.poly?.length !== 0 && (seen.has(item.id) ? false : seen.add(item.id)));
  out[key].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
writeFileSync(outFile, JSON.stringify(out));
console.log(`wrote ${outFile}: ${out.buildings.length} buildings, ${out.roads.length} roads, ${out.railways.length} railways, ${out.areas.length} areas, ${out.waterways.length} waterways, ${out.trees.length} trees, ${out.furniture.length} furniture, ${out.pois.length} pois`);
