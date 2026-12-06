/* Italy 3D Flight Sim — Italian towns over 15,000 people, ranked.
   Run: node data/build-cities.mjs   (after build-terrain.mjs; set GEO_CACHE to reuse downloads)
   Source: GeoNames cities15000 (CC BY 4.0). Only `cities` in italy-vector.json changes.
   rank 0: national capital · 1: regional capital · 2: provincial capital · 3: other town. */

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import zlib from 'node:zlib';
import { OUT, cached, round } from './geo-cache.mjs';
import { geoFromWorld } from '../js/projection.js';
import { CHUNK_UNITS, MAP_CHUNKS } from '../js/projection.js';

const GEONAMES = 'https://download.geonames.org/export/dump/cities15000.zip';
const COUNTRIES = new Set(['IT', 'SM', 'VA']);
/* Populated places only: no quarters of a larger city (PPLX) or abandoned ones. */
const KINDS = new Set(['PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC', 'PPLS', 'PPLG']);
/* GeoNames uses English names for a few big cities; the game shows the Italian ones. */
const ITALIAN = {
  Rome: 'Roma', Milan: 'Milano', Naples: 'Napoli', Turin: 'Torino', Genoa: 'Genova', Florence: 'Firenze',
  Padua: 'Padova', Venice: 'Venezia', Mantua: 'Mantova', Syracuse: 'Siracusa', Leghorn: 'Livorno',
  'Vatican City': 'Città del Vaticano'
};
/* GeoNames lists the lagoon city and its mainland district apart; the game treats them as one. */
const MERGE = { Mestre: 'Venice' };
/* Districts of Rome and Naples that GeoNames lists as separate places. */
const DROP = new Set(['Acilia-Castel Fusano-Ostia Antica', 'Lido di Ostia', 'Fuorigrotta', 'Pianura', 'Ostia Antica']);

const rows = (zlibUnzip(await cached('geonames/cities15000.zip', GEONAMES))).split('\n').map(line => line.split('\t'));

function zlibUnzip(buffer) {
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

const W = MAP_CHUNKS.cols * CHUNK_UNITS, D = MAP_CHUNKS.rows * CHUNK_UNITS;
let box = [1e9, -1e9, 1e9, -1e9];
for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) {
  const g = geoFromWorld(-W / 2 + W * i / 40, -D / 2 + D * j / 40);
  box = [Math.min(box[0], g.lon), Math.max(box[1], g.lon), Math.min(box[2], g.lat), Math.max(box[3], g.lat)];
}

const cities = [];
const byName = new Map();
for (const row of rows) {
  if (row.length < 15 || !COUNTRIES.has(row[8]) || !KINDS.has(row[7])) continue;
  const lat = +row[4], lon = +row[5], pop = +row[14];
  if (DROP.has(row[1])) continue;
  if (!pop || lon < box[0] || lon > box[1] || lat < box[2] || lat > box[3]) continue;
  const rank = row[7] === 'PPLC' && row[8] === 'IT' ? 0 : row[7] === 'PPLA' ? 1 : row[7] === 'PPLA2' ? 2 : 3;
  const city = { name: row[1], lon: round(lon), lat: round(lat), pop, rank };
  cities.push(city);
  byName.set(city.name, city);
}
for (const [part, whole] of Object.entries(MERGE)) {
  const a = byName.get(part), b = byName.get(whole);
  if (a && b) { b.pop += a.pop; cities.splice(cities.indexOf(a), 1); }
}
for (const c of cities) c.name = ITALIAN[c.name] || c.name;
cities.sort((a, b) => b.pop - a.pop);

const vectorPath = join(OUT, 'italy-vector.json');
const vector = JSON.parse(await readFile(vectorPath, 'utf8'));
vector.cities = cities;
vector.cityAttribution = 'Cities: GeoNames (CC BY 4.0) · Urban areas and borders: Natural Earth (public domain)';
await writeFile(vectorPath, JSON.stringify(vector));
const count = r => cities.filter(c => c.rank === r).length;
console.log(`Cities: ${cities.length} (capital ${count(0)}, regional ${count(1)}, provincial ${count(2)}, other ${count(3)})`);
