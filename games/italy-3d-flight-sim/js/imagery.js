/* Italy 3D Flight Sim — satellite imagery, streamed as tiles
 *
 * data/sat holds the EOX Sentinel-2 mosaic already resampled into the game's projection, in three layers:
 *   overview — the whole map in one small image (1 km per pixel); always loaded, it also tints the
 *              ground in the other looks;
 *   detail   — the whole map in 512 px tiles at 240 m per pixel;
 *   fine     — 512 px tiles at 60 m per pixel, only where there is Italian land.
 * The detail and fine tiles around the aircraft are painted into one window texture each that moves
 * with the aircraft, so memory stays the same however far one flies: 1024² on LOW, 2048² on HIGH.
 * Fine tiles are not precached; the service worker keeps the ones that were flown over.
 */

import * as THREE from '../../_vendor/three.module.js';
import { WORLD } from './config.js';

const loadImage = url => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('cannot load ' + url));
  img.src = url;
});

/* One moving window over a tile layer. `layer.tiles` (optional) lists the "c_r" tiles that exist. */
function createWindow(layer, size) {
  const { cols, rows, tilePx, unitsPerPx, path } = layer;
  const tileUnits = tilePx * unitsPerPx;
  const windowUnits = size * unitsPerPx;
  const snap = 256 * unitsPerPx;
  const exists = layer.tiles ? new Set(layer.tiles) : null;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  /* x, z of the window's north-west corner in world units, its width, and 0 while empty. */
  const rect = new THREE.Vector4(0, 0, 0, 0);

  const cache = new Map();
  const tile = (c, r) => {
    const key = c + '_' + r;
    if (!cache.has(key)) {
      cache.set(key, loadImage(path.replace('{c}', c).replace('{r}', r)).catch(() => null));
      /* Keep the newest few decoded tiles only. */
      if (cache.size > 30) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  };

  let busy = false;
  async function build(x, z) {
    busy = true;
    const x0 = Math.round((x - windowUnits / 2) / snap) * snap, z0 = Math.round((z - windowUnits / 2) / snap) * snap;
    const first = { c: Math.floor((x0 + WORLD.width / 2) / tileUnits), r: Math.floor((z0 + WORLD.depth / 2) / tileUnits) };
    const last = { c: Math.floor((x0 + windowUnits + WORLD.width / 2) / tileUnits), r: Math.floor((z0 + windowUnits + WORLD.depth / 2) / tileUnits) };
    const jobs = [];
    for (let r = Math.max(0, first.r); r <= Math.min(rows - 1, last.r); r++) {
      for (let c = Math.max(0, first.c); c <= Math.min(cols - 1, last.c); c++) {
        if (exists && !exists.has(c + '_' + r)) continue;
        jobs.push(tile(c, r).then(img => ({ c, r, img })));
      }
    }
    const done = await Promise.all(jobs);
    ctx.clearRect(0, 0, size, size);
    for (const { c, r, img } of done) {
      if (!img) continue;
      const px = (-WORLD.width / 2 + c * tileUnits - x0) / unitsPerPx, py = (-WORLD.depth / 2 + r * tileUnits - z0) / unitsPerPx;
      /* A pixel of overlap hides the seams between tiles. */
      ctx.drawImage(img, Math.floor(px), Math.floor(py), tilePx + 1, tilePx + 1);
    }
    texture.needsUpdate = true;
    rect.set(x0, z0, windowUnits, 1);
    busy = false;
  }

  return {
    texture, rect,
    update(x, z) {
      if (busy) return;
      const inside = rect.z > 0
        && Math.abs(x - (rect.x + windowUnits / 2)) < windowUnits * 0.2
        && Math.abs(z - (rect.y + windowUnits / 2)) < windowUnits * 0.2;
      if (!inside) build(x, z).catch(() => { busy = false; });
    }
  };
}

export async function loadImagery(onProgress = () => {}, quality = 'high') {
  const manifest = await fetch('./data/imagery-manifest.json').then(r => r.json());
  const overview = new THREE.Texture(await loadImage(manifest.overview));
  overview.colorSpace = THREE.SRGBColorSpace;
  overview.anisotropy = 4;
  overview.generateMipmaps = true;
  overview.minFilter = THREE.LinearMipmapLinearFilter;
  overview.wrapS = overview.wrapT = THREE.ClampToEdgeWrapping;
  overview.needsUpdate = true;
  onProgress(1);

  const size = quality === 'low' ? 1024 : 2048;
  const detail = createWindow(manifest.detail, size);
  const fine = manifest.fine ? createWindow(manifest.fine, size) : null;
  return {
    overview,
    /* The 240 m window keeps the old names; the 60 m one is `fine`. */
    texture: detail.texture, rect: detail.rect,
    fineTexture: fine?.texture || null, fineRect: fine?.rect || new THREE.Vector4(0, 0, 0, 0),
    size,
    /* Call every frame with the aircraft position: the windows follow once it nears an edge. */
    update(x, z) { detail.update(x, z); fine?.update(x, z); },
    ready: () => detail.rect.z > 0
  };
}
