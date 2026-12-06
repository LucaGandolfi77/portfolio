/* Italy 3D Flight Sim — satellite imagery in the game's own projection.
   Run: node data/build-imagery.mjs   (needs Playwright's Chromium: `npm install` in tools/quality;
   set GEO_CACHE to reuse downloads and PLAYWRIGHT_MODULE to the path of playwright/index.mjs if it is installed elsewhere)
   Source: EOxCloudless Sentinel-2 2016 tiles at zoom 9, CC BY 4.0, downloaded once into the cache.
   The Web-Mercator tiles are resampled into the Lambert projection of js/projection.js and cut into
   a pyramid: one overview of the whole map and 512-pixel detail tiles of 4096 world units each. */

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { OUT, cached } from './geo-cache.mjs';
import { CHUNK_UNITS, MAP_CHUNKS, geoFromWorld } from '../js/projection.js';

const EOX = (x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/9/${y}/${x}.jpg`;
const WIDTH = MAP_CHUNKS.cols * CHUNK_UNITS, DEPTH = MAP_CHUNKS.rows * CHUNK_UNITS;
const TILE_PX = 512, UNITS_PER_PX = 8, TILE_UNITS = TILE_PX * UNITS_PER_PX;
const COLS = Math.ceil(WIDTH / TILE_UNITS), ROWS = Math.ceil(DEPTH / TILE_UNITS);
const OVERVIEW_PX = 1024;
const QUALITY = 0.74;

let lonMin = 1e9, lonMax = -1e9, latMin = 1e9, latMax = -1e9;
for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) {
  const g = geoFromWorld(-WIDTH / 2 + WIDTH * i / 60, -DEPTH / 2 + DEPTH * j / 60);
  lonMin = Math.min(lonMin, g.lon); lonMax = Math.max(lonMax, g.lon); latMin = Math.min(latMin, g.lat); latMax = Math.max(latMax, g.lat);
}
const tileX = lon => (lon + 180) / 360 * 512;
const tileY = lat => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * 512;
const tx0 = Math.floor(tileX(lonMin)), tx1 = Math.floor(tileX(lonMax));
const ty0 = Math.floor(tileY(latMax)), ty1 = Math.floor(tileY(latMin));

const sources = [];
for (let y = ty0; y <= ty1; y++) {
  for (let x = tx0; x <= tx1; x++) {
    const data = await cached(`eox/9_${x}_${y}.jpg`, EOX(x, y)).catch(() => null);
    if (data) sources.push({ x, y, url: `data:image/jpeg;base64,${data.toString('base64')}` });
  }
}
console.log(`${sources.length} source tiles, ${COLS}×${ROWS} detail tiles of ${TILE_PX}px`);

const playwrightPath = process.env.PLAYWRIGHT_MODULE || resolve(OUT, '../../../tools/quality/node_modules/playwright/index.mjs');
const { chromium } = await import(pathToFileURL(playwrightPath).href);
const projectionSource = (await readFile(join(OUT, '../js/projection.js'), 'utf8')).replaceAll('export ', '');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id="m"></canvas>');
await page.evaluate(projectionSource + '\nwindow.P = { geoFromWorld };');
await page.evaluate(async ({ sources, tx0, tx1, ty0, ty1 }) => {
  const canvas = document.getElementById('m');
  canvas.width = (tx1 - tx0 + 1) * 256; canvas.height = (ty1 - ty0 + 1) * 256;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#1b4a66'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const s of sources) {
    const img = new Image(); img.src = s.url; await img.decode();
    ctx.drawImage(img, (s.x - tx0) * 256, (s.y - ty0) * 256);
  }
  window.M = { w: canvas.width, h: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}, { sources, tx0, tx1, ty0, ty1 });

/* Renders the square of the map starting at world (x0, z0), `px` pixels across, `units` wide. */
const render = ({ x0, z0, wPx, hPx, units, ss, tx0, ty0, quality }) => {
  const { w, h, data } = window.M;
  const out = document.createElement('canvas');
  out.width = wPx; out.height = hPx;
  const octx = out.getContext('2d');
  const image = octx.createImageData(wPx, hPx);
  const step = units / wPx;
  const tileX = lon => (lon + 180) / 360 * 512;
  const tileY = lat => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * 512;
  for (let j = 0; j < hPx; j++) {
    for (let i = 0; i < wPx; i++) {
      let r = 0, g = 0, b = 0;
      for (let b2 = 0; b2 < ss; b2++) for (let a2 = 0; a2 < ss; a2++) {
        const geo = window.P.geoFromWorld(x0 + (i + (a2 + 0.5) / ss) * step, z0 + (j + (b2 + 0.5) / ss) * step);
        const fx = (tileX(geo.lon) - tx0) * 256 - 0.5, fy = (tileY(geo.lat) - ty0) * 256 - 0.5;
        const x = Math.max(0, Math.min(w - 2, Math.floor(fx))), y = Math.max(0, Math.min(h - 2, Math.floor(fy)));
        const u = Math.max(0, Math.min(1, fx - x)), v = Math.max(0, Math.min(1, fy - y));
        const k = (y * w + x) * 4, k2 = k + w * 4;
        for (let c = 0; c < 3; c++) {
          const top = data[k + c] * (1 - u) + data[k + 4 + c] * u, bottom = data[k2 + c] * (1 - u) + data[k2 + 4 + c] * u;
          const value = top * (1 - v) + bottom * v;
          if (c === 0) r += value; else if (c === 1) g += value; else b += value;
        }
      }
      const n = ss * ss, o = (j * wPx + i) * 4;
      image.data[o] = r / n; image.data[o + 1] = g / n; image.data[o + 2] = b / n; image.data[o + 3] = 255;
    }
  }
  octx.putImageData(image, 0, 0);
  return out.toDataURL('image/jpeg', quality).split(',')[1];
};
await page.evaluate(`window.render = ${render.toString()}`);

const dir = join(OUT, 'sat');
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
const save = async (name, base64) => { await writeFile(join(dir, name), Buffer.from(base64, 'base64')); return name; };
const files = [];
files.push(await save('overview.jpg', await page.evaluate(render => window.render(render), {
  x0: -WIDTH / 2, z0: -DEPTH / 2, wPx: OVERVIEW_PX, hPx: Math.round(OVERVIEW_PX * DEPTH / WIDTH), units: WIDTH, ss: 3, tx0, ty0, quality: 0.8
})));
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    files.push(await save(`t_${c}_${r}.jpg`, await page.evaluate(render => window.render(render), {
      x0: -WIDTH / 2 + c * TILE_UNITS, z0: -DEPTH / 2 + r * TILE_UNITS, wPx: TILE_PX, hPx: TILE_PX, units: TILE_UNITS, ss: 1, tx0, ty0, quality: QUALITY
    })));
  }
  process.stdout.write(`row ${r + 1}/${ROWS}\r`);
}
await browser.close();

await writeFile(join(OUT, 'imagery-manifest.json'), JSON.stringify({
  overview: './data/sat/overview.jpg', overviewSize: [OVERVIEW_PX, Math.round(OVERVIEW_PX * DEPTH / WIDTH)],
  detail: { cols: COLS, rows: ROWS, tilePx: TILE_PX, unitsPerPx: UNITS_PER_PX, path: './data/sat/t_{c}_{r}.jpg' },
  attribution: 'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0'
}) + '\n');
await writeFile(join(OUT, 'imagery-list.json'), JSON.stringify(files.map(f => `./data/sat/${f}`)) + '\n');
const sizes = await Promise.all((await readdir(dir)).map(async f => (await readFile(join(dir, f))).length));
console.log(`\n${files.length} files, ${(sizes.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`);
