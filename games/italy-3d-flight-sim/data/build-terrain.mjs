/* Italy 3D Flight Sim — elevation grid, coast and borders in the game's own projection.
   Run: node data/build-terrain.mjs   (set GEO_CACHE to reuse downloads)
   Sources, all downloaded once into the cache:
   - Mapzen Terrarium tiles, zoom 9: SRTM elevation (public domain) via AWS Open Data.
   - Natural Earth 10m lakes and admin-0 countries (public domain): lakes, coast and the borders of Italy, Vatican City and San Marino.
   Writes italy-height.dem (compressed grid), italy-meta.json and, in italy-vector.json, `coastline` and `borders`. */

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import zlib from 'node:zlib';
import { CACHE, OUT, cached, round, simplify } from './geo-cache.mjs';
import { encodeHeights } from '../js/height-codec.js';
import { CHUNK_UNITS, MAP_CHUNKS, METRES_PER_UNIT, geoFromWorld } from '../js/projection.js';

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const TERRARIUM = (x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/${x}/${y}.png`;
const WIDTH = MAP_CHUNKS.cols * CHUNK_UNITS, DEPTH = MAP_CHUNKS.rows * CHUNK_UNITS;
/* 30 samples across a chunk: 27.5 units, 825 m. */
const CELL = CHUNK_UNITS / 30;
const COLS = Math.round(WIDTH / CELL) + 1, ROWS = Math.round(DEPTH / CELL) + 1;
const SUB = 3;

function decodePNG(buf) {
  let pos = 8, width = 0, height = 0, colorType = 2;
  const chunks = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9]; }
    if (type === 'IDAT') chunks.push(data);
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst - stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[dst - stride + x - bpp] : 0;
      let v = raw[src + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[dst + x] = v & 255;
    }
  }
  return { width, height, data: out, bpp };
}

/* Which tiles cover the map. */
let lonMin = 1e9, lonMax = -1e9, latMin = 1e9, latMax = -1e9;
for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) {
  const g = geoFromWorld(-WIDTH / 2 + WIDTH * i / 60, -DEPTH / 2 + DEPTH * j / 60);
  lonMin = Math.min(lonMin, g.lon); lonMax = Math.max(lonMax, g.lon); latMin = Math.min(latMin, g.lat); latMax = Math.max(latMax, g.lat);
}
const tileX = lon => (lon + 180) / 360 * 512;
const tileY = lat => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * 512;
const tx0 = Math.floor(tileX(lonMin)) - 1, tx1 = Math.floor(tileX(lonMax)) + 1;
const ty0 = Math.floor(tileY(latMax)) - 1, ty1 = Math.floor(tileY(latMin)) + 1;
const mosW = (tx1 - tx0 + 1) * 256, mosH = (ty1 - ty0 + 1) * 256;
console.log(`Elevation tiles ${tx0}..${tx1} × ${ty0}..${ty1} (${(tx1 - tx0 + 1) * (ty1 - ty0 + 1)}), mosaic ${mosW}×${mosH}`);

const mosaic = new Float32Array(mosW * mosH);
for (let ty = ty0; ty <= ty1; ty++) {
  for (let tx = tx0; tx <= tx1; tx++) {
    let tile;
    try { tile = decodePNG(await cached(`terrarium/9_${tx}_${ty}.png`, TERRARIUM(tx, ty))); } catch { continue; }
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const k = (y * 256 + x) * tile.bpp;
        mosaic[((ty - ty0) * 256 + y) * mosW + (tx - tx0) * 256 + x] = tile.data[k] * 256 + tile.data[k + 1] + tile.data[k + 2] / 256 - 32768;
      }
    }
  }
}
function bilinear(lon, lat) {
  const fx = (tileX(lon) - tx0) * 256 - 0.5, fy = (tileY(lat) - ty0) * 256 - 0.5;
  const x = Math.max(0, Math.min(mosW - 2, Math.floor(fx))), y = Math.max(0, Math.min(mosH - 2, Math.floor(fy)));
  const u = Math.max(0, Math.min(1, fx - x)), v = Math.max(0, Math.min(1, fy - y));
  const k = y * mosW + x;
  return (mosaic[k] * (1 - u) + mosaic[k + 1] * u) * (1 - v) + (mosaic[k + mosW] * (1 - u) + mosaic[k + mosW + 1] * u) * v;
}

/* Each grid sample averages a few sub-samples of its cell. Only dry sub-samples count, so the
 * shore is not eroded by the sea floor, and peaks keep part of their height. */
const grid = new Int16Array(COLS * ROWS);
let min = 0, max = 0;
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    let sum = 0, peak = 0, dry = 0;
    for (let b = 0; b < SUB; b++) {
      for (let a = 0; a < SUB; a++) {
        const x = -WIDTH / 2 + (i + (a + 0.5) / SUB - 0.5) * CELL, z = -DEPTH / 2 + (j + (b + 0.5) / SUB - 0.5) * CELL;
        const g = geoFromWorld(x, z);
        const e = bilinear(g.lon, g.lat);
        if (e > 0) { sum += e; dry++; peak = Math.max(peak, e); }
      }
    }
    let h = 0;
    if (dry * 2 > SUB * SUB) { const mean = sum / dry; h = mean + 0.6 * (peak - mean); }
    h = Math.round(Math.max(-1, h));
    grid[j * COLS + i] = h;
    if (h > max) max = h;
  }
}

await writeFile(join(OUT, 'italy-height.dem'), zlib.gzipSync(encodeHeights(grid, COLS, ROWS), { level: 9 }));
await writeFile(join(OUT, 'italy-meta.json'), JSON.stringify({
  projection: 'Lambert conformal conic, standard parallels 37° and 45°, origin 42°N 12.5°E (see js/projection.js)',
  metresPerUnit: METRES_PER_UNIT, cols: COLS, rows: ROWS, cell: CELL, width: WIDTH, depth: DEPTH,
  minElevation: min, maxElevation: max,
  sources: ['Mapzen Terrarium / SRTM (public domain)', 'Natural Earth 10m (public domain)']
}, null, 2) + '\n');

/* Coast and borders. */
const countries = JSON.parse((await cached('ne/ne_10m_admin_0_countries.geojson', NE + 'ne_10m_admin_0_countries.geojson')).toString('utf8'));
const find = name => countries.features.find(f => f.properties?.ADMIN === name || f.properties?.NAME === name);
const rings = feature => {
  const g = feature.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.map(poly => poly[0]);
};
const inside = ([lon, lat]) => lon > lonMin - 0.2 && lon < lonMax + 0.2 && lat > latMin - 0.2 && lat < latMax + 0.2;
const shape = (feature, tolerance) => rings(feature).filter(r => r.some(inside) && r.length > 3)
  .map(r => simplify(r, tolerance).map(([lon, lat]) => [round(lon), round(lat)])).filter(r => r.length > 3);
const vectorPath = join(OUT, 'italy-vector.json');
const vector = JSON.parse(await readFile(vectorPath, 'utf8'));
vector.coastline = shape(find('Italy'), 0.0012);
vector.borders = { vatican: shape(find('Vatican'), 0.00005), sanMarino: shape(find('San Marino'), 0.0002) };
/* Lakes: Natural Earth 10m, the larger ones (about 3 km² and up) inside the map. */
const lakeData = JSON.parse((await cached('ne/ne_10m_lakes.geojson', NE + 'ne_10m_lakes.geojson')).toString('utf8'));
const area = ring => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
vector.lakes = lakeData.features.flatMap(f => shape(f, 0.0008).filter(r => area(r) > 0.0003 && r.every(inside)));
await writeFile(vectorPath, JSON.stringify(vector));

console.log(`Grid ${COLS}×${ROWS}, ${max} m max; ${vector.lakes.length} lakes, ${vector.coastline.length} coast rings, ${vector.coastline.reduce((s, r) => s + r.length, 0)} points.`);
console.log(`Cache: ${CACHE}`);
