/* Italy 3D Flight Sim — every Italian town over 15,000 people, and the detailed urban areas.
   Run: node data/build-cities.mjs   (after build-geodata.mjs, which it updates)
   Sources: GeoNames cities15000 (CC BY 4.0) and Natural Earth 10m urban areas (public domain).
   Only `cities` and `urban` in italy-vector.json change. */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const OUT = dirname(fileURLToPath(import.meta.url));
const GEONAMES = 'https://download.geonames.org/export/dump/cities15000.zip';
const URBAN = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_urban_areas.geojson';
const BBOX = { minLon: 4.5, maxLon: 20.5, minLat: 35.0, maxLat: 48.0 };
const COUNTRIES = new Set(['IT', 'SM', 'VA']);
/* Populated places only: no quarters of a larger city (PPLX) or abandoned ones. */
const KINDS = new Set(['PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC', 'PPLS', 'PPLG']);

const round = n => Math.round(n * 10000) / 10000;

async function download(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
}

/* The one file inside a zip archive. */
function unzip(buffer) {
  /* Sizes come from the central directory: the local header may leave them blank. */
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error('not a zip file');
  const central = buffer.readUInt32LE(end + 16);
  const method = buffer.readUInt16LE(central + 10);
  const size = buffer.readUInt32LE(central + 20);
  const local = buffer.readUInt32LE(central + 42);
  const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
  const data = buffer.subarray(start, start + size);
  return (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
}

function insideRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* Drops points closer than `step` degrees to the last kept one. */
function simplify(ring, step = 0.003) {
  const out = [ring[0]];
  for (const p of ring.slice(1, -1)) {
    const last = out[out.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= step) out.push(p);
  }
  out.push(ring[ring.length - 1]);
  return out.map(([lon, lat]) => [round(lon), round(lat)]);
}

const vectorPath = join(OUT, 'italy-vector.json');
const vector = JSON.parse(await readFile(vectorPath, 'utf8'));
const inBox = (lon, lat) => lon >= BBOX.minLon && lon <= BBOX.maxLon && lat >= BBOX.minLat && lat <= BBOX.maxLat;
const inItaly = (lon, lat) => vector.coastline.some(ring => insideRing(lon, lat, ring));

console.log('Downloading GeoNames cities…');
const rows = unzip(await download(GEONAMES)).split('\n').map(line => line.split('\t'));
const cities = [];
for (const row of rows) {
  if (row.length < 15 || !COUNTRIES.has(row[8]) || !KINDS.has(row[7])) continue;
  const lat = +row[4], lon = +row[5], pop = +row[14];
  if (!inBox(lon, lat) || !pop) continue;
  cities.push({ name: row[1], lon: round(lon), lat: round(lat), pop });
}
cities.sort((a, b) => b.pop - a.pop);

console.log('Downloading Natural Earth 10m urban areas…');
const urbanJson = JSON.parse((await download(URBAN)).toString('utf8'));
const urban = [];
for (const f of urbanJson.features) {
  const g = f.geometry || {};
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  for (const poly of polys) {
    const ring = poly[0];
    if (!ring || ring.length < 4) continue;
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    if (!inBox(cx, cy) || !inItaly(cx, cy)) continue;
    /* Population: the towns inside the area, or the nearest one for a small area. */
    let pop = cities.filter(c => insideRing(c.lon, c.lat, ring)).reduce((s, c) => s + c.pop, 0);
    if (!pop) {
      const near = cities.map(c => ({ c, d: Math.hypot(c.lon - cx, c.lat - cy) })).sort((a, b) => a.d - b.d)[0];
      pop = near && near.d < 0.06 ? near.c.pop : Math.round((f.properties.area_sqkm || 5) * 1500);
    }
    urban.push({ ring: simplify(ring), pop });
  }
}

vector.cities = cities;
vector.urban = urban;
vector.cityAttribution = 'Cities: GeoNames (CC BY 4.0) · Urban areas: Natural Earth';
await writeFile(vectorPath, JSON.stringify(vector));
console.log(`Cities: ${cities.length} towns, ${urban.length} urban areas`);
