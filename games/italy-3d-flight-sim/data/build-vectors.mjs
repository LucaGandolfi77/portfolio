/* Italy 3D Flight Sim — Natural Earth 50m lakes and rivers (public domain).
   Run: node data/build-vectors.mjs, then build-terrain.mjs and build-cities.mjs.
   Elevation, coast and borders are built by build-terrain.mjs. */

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = dirname(fileURLToPath(import.meta.url));
const BBOX = { minLon: 4.5, maxLon: 20.5, minLat: 35.0, maxLat: 48.0 };
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';

async function getJSON(name) {
  const url = NE + name + '.geojson';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}

function inBox([lon, lat]) {
  return lon >= BBOX.minLon && lon <= BBOX.maxLon && lat >= BBOX.minLat && lat <= BBOX.maxLat;
}
function ringInBox(ring) { return ring.some(inBox); }
function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function round(n) { return Math.round(n * 10000) / 10000; }
function cleanCoords(coords) { return coords.map(([lon, lat]) => [round(lon), round(lat)]); }

function extractRings(geojson, filter = () => true) {
  const rings = [];
  for (const f of geojson.features || []) {
    if (!filter(f)) continue;
    const g = f.geometry || {};
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) {
      for (const ring of poly) {
        if (ring.length > 3 && ringInBox(ring)) rings.push(cleanCoords(ring));
      }
    }
  }
  return rings;
}

function extractLines(geojson) {
  const lines = [];
  for (const f of geojson.features || []) {
    const g = f.geometry || {};
    const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const line of parts) {
      if (line.length > 2 && line.some(inBox)) lines.push(cleanCoords(line));
    }
  }
  return lines;
}

console.log('Downloading Natural Earth vectors…');
const [countries, lakes, rivers, urban, places] = await Promise.all([
  getJSON('ne_50m_admin_0_countries'),
  getJSON('ne_50m_lakes'),
  getJSON('ne_50m_rivers_lake_centerlines'),
  getJSON('ne_50m_urban_areas'),
  getJSON('ne_50m_populated_places')
]);
const italy = extractRings(countries, f => f.properties?.ADMIN === 'Italy' || f.properties?.NAME === 'Italy');
const insideItaly = (lon, lat) => italy.some(ring => pointInRing(lon, lat, ring));
const vector = {
  coastline: italy,
  lakes: extractRings(lakes),
  rivers: extractLines(rivers),
  urban: [],
  cities: []
};
for (const f of urban.features || []) {
  const polys = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates : [];
  for (const poly of polys) {
    const ring = poly[0];
    const cx = ring?.reduce((s, p) => s + p[0], 0) / (ring?.length || 1);
    const cy = ring?.reduce((s, p) => s + p[1], 0) / (ring?.length || 1);
    if (ring?.length > 3 && ringInBox(ring) && insideItaly(cx, cy)) vector.urban.push({ ring: cleanCoords(ring), pop: Math.round(f.properties?.POP_MAX || 0) });
  }
}
for (const f of places.features || []) {
  const [lon, lat] = f.geometry?.coordinates || [];
  if (!inBox([lon, lat]) || !insideItaly(lon, lat)) continue;
  vector.cities.push({
    name: f.properties?.NAME || '', lon: round(lon), lat: round(lat),
    pop: Math.round(f.properties?.POP_MAX || f.properties?.POP_EST || 0)
  });
}
vector.cities.sort((a, b) => b.pop - a.pop);
vector.cities = vector.cities.slice(0, 140);

console.log(`Vectors: ${italy.length} coastline rings, ${vector.lakes.length} lakes, ${vector.rivers.length} rivers, ${vector.urban.length} urban areas, ${vector.cities.length} cities`);

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'italy-vector.json'), JSON.stringify(vector));
console.log('Done. Run build-terrain.mjs next (elevation, coast and borders), then build-cities.mjs.');
