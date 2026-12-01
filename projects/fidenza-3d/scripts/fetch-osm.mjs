#!/usr/bin/env node
/**
 * Downloads the whole town of Fidenza with its outskirts from OpenStreetMap
 * (Overpass API) into data/osm-raw.json. Run it again only to refresh the
 * data; scripts/build-data.mjs turns the snapshot into data/fidenza-city.json
 * for Blender. © OpenStreetMap contributors, ODbL 1.0.
 *
 *   node projects/fidenza-3d/scripts/fetch-osm.mjs
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const BBOX = { s: 44.835, w: 10.018, n: 44.892, e: 10.112 };
const b = `${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e}`;
// Split in parts: the public servers answer smaller questions more reliably.
const PARTS = {
  buildings: `way["building"](${b});relation["building"](${b});`,
  streets: `way["highway"](${b});way["railway"~"^(rail|light_rail|platform)$"](${b});way["waterway"~"^(river|stream|canal|ditch)$"](${b});`,
  landuse: `way["landuse"](${b});relation["landuse"](${b});`,
  areas: `way["leisure"~"^(park|pitch|sports_centre|playground|garden|stadium|track)$"](${b});way["natural"~"^(wood|scrub|water|grassland)$"](${b});way["amenity"~"^(parking|school|kindergarten|university|hospital|grave_yard)$"](${b});`,
  places: `node["natural"="tree"](${b});nwr["shop"](${b});nwr["amenity"~"^(restaurant|cafe|bar|pub|fast_food|ice_cream|pharmacy|bank|post_office|cinema|theatre|library|hospital|clinic|townhall|police|fire_station|school|university|place_of_worship|fuel|marketplace|arts_centre|community_centre)$"](${b});nwr["tourism"~"^(museum|attraction|hotel|guest_house|artwork|viewpoint|information|gallery)$"](${b});nwr["historic"](${b});nwr["leisure"~"^(park|sports_centre|stadium|swimming_pool)$"]["name"](${b});node["place"~"^(suburb|neighbourhood|hamlet|village|quarter)$"](${b});`,
};
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    for (const url of ENDPOINTS) {
      try {
        const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: `[out:json][timeout:180];(${body});out body geom qt;` }), headers: { 'User-Agent': 'portfolio-fidenza-3d/1.0' } });
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        return (await r.json()).elements;
      } catch (e) {
        console.warn(`  ${new URL(url).host}: ${e.message}`);
      }
    }
    await sleep(15000 * (attempt + 1));
  }
  throw new Error('Overpass non risponde');
}
const seen = new Set();
const elements = [];
// each part is kept until the whole download succeeds, so a retry resumes
const partDir = fileURLToPath(new URL('../data/.parts/', import.meta.url));
mkdirSync(partDir, { recursive: true });
for (const [name, body] of Object.entries(PARTS)) {
  const file = `${partDir}${name}.json`;
  const got = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : await ask(body);
  writeFileSync(file, JSON.stringify(got));
  for (const el of got) {
    const k = `${el.type}/${el.id}`;
    if (!seen.has(k)) { seen.add(k); elements.push(el); }
  }
  console.log(`${name}: ${got.length}`);
}
const text = JSON.stringify({ generator: 'Overpass API', bbox: BBOX, fetched: new Date().toISOString().slice(0, 10), elements });
const out = fileURLToPath(new URL('../data/osm-raw.json', import.meta.url));
writeFileSync(out, text);
rmSync(partDir, { recursive: true, force: true });
console.log(`data/osm-raw.json: ${(text.length / 1e6).toFixed(1)} MB, ${elements.length} elements`);
