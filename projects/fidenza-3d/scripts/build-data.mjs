#!/usr/bin/env node
/**
 * Turns data/osm-raw.json (scripts/fetch-osm.mjs) into data/fidenza-city.json,
 * the input of blender/build_city.py: the whole town with its outskirts, in
 * local metres (x east, z south) around the same origin as Borgo's map.
 *
 * Where Borgo's map (games/borgo-pwa/src/data/fidenza.json) already has a
 * measured value it wins: building heights and street widths from the DBTR of
 * Regione Emilia-Romagna, and the trees seen on the orthophoto. Elsewhere the
 * height comes from OSM (height, building:levels) or from the kind of building.
 *
 *   node projects/fidenza-3d/scripts/build-data.mjs
 *
 * © OpenStreetMap contributors (ODbL 1.0); DBTR © Regione Emilia-Romagna (CC BY 4.0).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const raw = JSON.parse(readFileSync(here('../data/osm-raw.json'), 'utf8'));
const borgo = JSON.parse(readFileSync(here('../../../games/borgo-pwa/src/data/fidenza.json'), 'utf8'));

const ORIGIN = borgo.meta.origin;
const mLat = 111320;
const mLon = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const P = (lat, lon) => [+((lon - ORIGIN.lon) * mLon).toFixed(1), +((ORIGIN.lat - lat) * mLat).toFixed(1)];
const flat = (geom) => geom.flatMap((g) => P(g.lat, g.lon));
const CORE = borgo.meta.view; // what Borgo covers: everything else is "periferia"

const byId = (list) => new Map(list.map((x) => [String(x.id), x]));
const bBuild = byId(borgo.buildings), bRoad = byId(borgo.roads);

function area(f) {
  let a = 0;
  for (let i = 0; i < f.length; i += 2) {
    const j = (i + 2) % f.length;
    a += f[i] * f[j + 1] - f[j] * f[i + 1];
  }
  return Math.abs(a) / 2;
}
function centre(f) {
  let x = 0, z = 0;
  for (let i = 0; i < f.length; i += 2) { x += f[i]; z += f[i + 1]; }
  return [+(x / (f.length / 2)).toFixed(1), +(z / (f.length / 2)).toFixed(1)];
}
/** The outer ring of a way or of a multipolygon relation (the largest outer member). */
function outer(el) {
  if (el.type === 'way') return el.geometry ? flat(el.geometry) : null;
  if (el.type === 'relation') {
    // join outer members into rings, keep the biggest
    const parts = (el.members || []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry.map((g) => P(g.lat, g.lon)));
    const rings = [];
    while (parts.length) {
      let r = parts.shift();
      let grew = true;
      while (grew && !(r.length > 2 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1])) {
        grew = false;
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          const same = (a, b) => a[0] === b[0] && a[1] === b[1];
          if (same(r.at(-1), p[0])) r = r.concat(p.slice(1));
          else if (same(r.at(-1), p.at(-1))) r = r.concat(p.slice(0, -1).reverse());
          else continue;
          parts.splice(i, 1); grew = true; break;
        }
      }
      rings.push(r.flat());
    }
    rings.sort((a, b) => area(b) - area(a));
    return rings[0] || null;
  }
  return null;
}
const num = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

/* ---------------------------------------------------------------- buildings */
const KIND_H = {
  house: 7, detached: 7, semidetached_house: 7, bungalow: 4.5, terrace: 8, apartments: 14, residential: 10,
  industrial: 9, warehouse: 9, manufacture: 9, commercial: 8, retail: 7, supermarket: 7, office: 12,
  garage: 3, garages: 3, shed: 3, carport: 3, roof: 4.5, hut: 3, greenhouse: 4, service: 4,
  farm: 8, farm_auxiliary: 7, barn: 8, stable: 6, cowshed: 6, silo: 14,
  church: 14, chapel: 7, school: 10, kindergarten: 5, hospital: 16, train_station: 12, public: 12, civic: 12,
  sports_hall: 10, grandstand: 8, construction: 6, transformer_tower: 6, yes: 7.5,
};
const buildings = [];
for (const el of raw.elements) {
  const t = el.tags || {};
  if (!t.building || t.building === 'no' || (el.type !== 'way' && el.type !== 'relation')) continue;
  const poly = outer(el);
  if (!poly || poly.length < 6) continue;
  const a = area(poly);
  if (a < 6) continue;
  const id = String(el.id);
  const known = el.type === 'way' ? bBuild.get(id) : null;
  let h = known?.h ?? num(t.height) ?? (num(t['building:levels']) != null ? num(t['building:levels']) * 3.1 + 1 : null);
  if (h == null) h = KIND_H[t.building] ?? 7.5;
  if (!known && t.building === 'yes' && a > 2500) h = 9; // big unnamed blocks are sheds and warehouses
  const [x, z] = centre(poly);
  buildings.push({
    id, kind: t.building, name: t.name || '', x, z, h: +Math.min(60, Math.max(2.5, h)).toFixed(1), area: +a.toFixed(1),
    landmark: known?.landmark ?? null, roof: known?.roof ?? null, measured: !!known, poly,
  });
}

// landmarks follow their building even if OSM gave it a new id since Borgo's snapshot
const landmarks = borgo.buildings.filter((b) => b.landmark);
for (const lm of landmarks) {
  if (buildings.some((b) => b.landmark === lm.landmark)) continue;
  const best = buildings.filter((b) => !b.landmark && Math.hypot(b.x - lm.x, b.z - lm.z) < 8).sort((a, b) => Math.abs(a.area - lm.area) - Math.abs(b.area - lm.area))[0];
  if (best) best.landmark = lm.landmark;
}

/* ---------------------------------------------------------------- streets, rails, water */
const ROAD_W = {
  motorway: 12, trunk: 10, primary: 9, secondary: 8, tertiary: 7, unclassified: 5.5, residential: 6,
  living_street: 5, service: 4, pedestrian: 5, footway: 2, cycleway: 2.5, path: 1.6, track: 3,
  motorway_link: 6, trunk_link: 6, primary_link: 6, secondary_link: 6, tertiary_link: 5,
};
const roads = [], railways = [], waterways = [];
for (const el of raw.elements) {
  const t = el.tags || {};
  if (el.type !== 'way' || !el.geometry) continue;
  if (t.highway && ROAD_W[t.highway] && t.area !== 'yes') {
    const known = bRoad.get(String(el.id));
    const w = known?.w ?? num(t.width) ?? ROAD_W[t.highway];
    roads.push({ id: String(el.id), kind: t.highway, name: t.name || '', w: +w.toFixed(1), bridge: t.bridge === 'yes', pts: flat(el.geometry) });
  } else if (t.railway === 'rail' || t.railway === 'light_rail') {
    if (t.service === 'yard' || t.service === 'siding') continue;
    railways.push({ id: String(el.id), name: t.name || '', pts: flat(el.geometry) });
  } else if (t.waterway) {
    const w = num(t.width) ?? { river: 20, stream: 4, canal: 6, ditch: 2 }[t.waterway];
    waterways.push({ id: String(el.id), kind: t.waterway, name: t.name || '', w: Math.max(1.5, w), pts: flat(el.geometry) });
  }
}

/* ---------------------------------------------------------------- areas */
const AREA_KIND = (t) => {
  if (t.railway === 'platform') return 'platform';
  if (t.amenity === 'parking') return 'parking';
  if (t.amenity === 'grave_yard' || t.landuse === 'cemetery') return 'cemetery';
  if (['school', 'kindergarten', 'university', 'hospital'].includes(t.amenity)) return 'school';
  if (['pitch', 'track', 'stadium', 'sports_centre'].includes(t.leisure)) return 'sport';
  if (['park', 'garden', 'playground'].includes(t.leisure)) return 'park';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'forest';
  if (t.natural === 'scrub') return 'scrub';
  if (t.natural === 'water' || t.landuse === 'basin' || t.landuse === 'reservoir') return 'water';
  if (t.natural === 'grassland' || ['grass', 'meadow', 'village_green', 'recreation_ground'].includes(t.landuse)) return 'grass';
  if (['farmland', 'orchard', 'vineyard', 'farmyard', 'allotments', 'greenhouse_horticulture', 'plant_nursery'].includes(t.landuse)) return t.landuse === 'farmyard' ? 'farmyard' : 'farmland';
  if (['industrial', 'commercial', 'retail', 'railway', 'construction', 'brownfield', 'landfill', 'quarry'].includes(t.landuse)) return t.landuse === 'retail' || t.landuse === 'commercial' ? 'commercial' : 'industrial';
  if (t.landuse === 'residential') return 'urban';
  return null;
};
const areas = [];
for (const el of raw.elements) {
  const t = el.tags || {};
  if (t.building || (el.type !== 'way' && el.type !== 'relation')) continue;
  const kind = AREA_KIND(t);
  if (!kind) continue;
  const poly = outer(el);
  if (!poly || poly.length < 6 || area(poly) < 20) continue;
  areas.push({ id: String(el.id), kind, name: t.name || '', poly });
}

/* ---------------------------------------------------------------- trees */
const inCore = (x, z) => x >= CORE.minX && x <= CORE.maxX && z >= CORE.minZ && z <= CORE.maxZ;
const trees = borgo.trees.map((t) => ({ x: t.x, z: t.z, h: t.h }));
for (const el of raw.elements) {
  if (el.type === 'node' && el.tags?.natural === 'tree') {
    const [x, z] = P(el.lat, el.lon);
    if (!inCore(x, z)) trees.push({ x, z, h: num(el.tags.height) ?? 9 });
  }
}

/* ---------------------------------------------------------------- places and shops */
const FOOD = new Set(['restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'ice_cream']);
const SERVICE = new Set(['pharmacy', 'bank', 'post_office', 'fuel', 'clinic', 'hospital', 'police', 'fire_station', 'townhall', 'library', 'marketplace']);
const CULTURE = new Set(['cinema', 'theatre', 'arts_centre', 'community_centre']);
function category(t) {
  if (t.place) return 'district';
  if (t.shop) return 'shop';
  if (FOOD.has(t.amenity)) return 'food';
  if (t.amenity === 'place_of_worship') return 'church';
  if (t.amenity === 'school' || t.amenity === 'university') return 'school';
  if (SERVICE.has(t.amenity)) return 'service';
  if (CULTURE.has(t.amenity)) return 'culture';
  if (t.tourism === 'hotel' || t.tourism === 'guest_house') return 'hotel';
  if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
  if (t.historic || ['attraction', 'artwork', 'viewpoint'].includes(t.tourism)) return 'monument';
  if (t.leisure === 'park') return 'park';
  if (t.leisure) return 'sport';
  return null;
}
const pois = [];
for (const el of raw.elements) {
  const t = el.tags || {};
  if (!t.name) continue;
  if (t.building && !t.shop && !t.amenity && !t.tourism && !t.historic) continue;
  const cat = category(t);
  if (!cat) continue;
  let x, z;
  if (el.type === 'node') [x, z] = P(el.lat, el.lon);
  else {
    const poly = outer(el);
    if (!poly) continue;
    [x, z] = centre(poly);
  }
  const street = t['addr:street'] ? `${t['addr:street']}${t['addr:housenumber'] ? ' ' + t['addr:housenumber'] : ''}` : '';
  pois.push({
    id: `${el.type[0]}${el.id}`, name: t.name, category: cat,
    kind: t.shop || t.amenity || t.tourism || t.historic || t.leisure || t.place || '',
    x, z, address: street, hours: t.opening_hours || '', phone: t.phone || t['contact:phone'] || '',
    website: t.website || t['contact:website'] || '',
  });
}
// Borgo's 22 curated places keep their ids (the texts in js/places.js use them)
const places = borgo.places.map((p) => ({ id: p.id, name: p.name, category: p.category, kind: '', x: p.x, z: p.z, address: '', hours: '', phone: '', website: '', curated: true }));
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 25;
for (const p of pois) if (!places.some((q) => q.curated && q.name === p.name && near(p, q))) places.push(p);

const xs = buildings.flatMap((b) => [b.x]), zs = buildings.flatMap((b) => [b.z]);
const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
const out = {
  meta: {
    name: 'Fidenza e periferia', origin: ORIGIN, core: CORE, bounds, fetched: raw.fetched, bbox: raw.bbox,
    attribution: '© OpenStreetMap contributors (ODbL 1.0) · Altezze e larghezze nel centro: DBTR © Regione Emilia-Romagna (CC BY 4.0)',
    counts: { buildings: buildings.length, measured: buildings.filter((b) => b.measured).length, roads: roads.length, areas: areas.length, trees: trees.length, places: places.length, waterways: waterways.length, railways: railways.length },
  },
  buildings, roads, areas, waterways, railways, trees, places,
};
writeFileSync(here('../data/fidenza-city.json'), JSON.stringify(out));
console.log(out.meta.counts, bounds);
const cats = {};
for (const p of places) cats[p.category] = (cats[p.category] || 0) + 1;
console.log(cats);
