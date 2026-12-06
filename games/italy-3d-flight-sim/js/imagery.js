/* Italy 3D Flight Sim — satellite imagery, streamed as tiles
 *
 * data/sat holds the EOX Sentinel-2 mosaic already resampled into the game's projection:
 * one small overview of the whole map and 512-pixel detail tiles of 4096 world units each.
 * The overview is always loaded (it also tints the ground in the other looks). The detail
 * tiles around the aircraft are painted into one window texture that moves with the aircraft,
 * so memory stays the same however far one flies: 1024² on LOW, 2048² on HIGH.
 */

import * as THREE from '../../_vendor/three.module.js';
import { WORLD } from './config.js';

const loadImage = url => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('cannot load ' + url));
  img.src = url;
});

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

  const { cols, rows, tilePx, unitsPerPx, path } = manifest.detail;
  const tileUnits = tilePx * unitsPerPx;
  const size = quality === 'low' ? 1024 : 2048;
  const windowUnits = size * unitsPerPx;
  const snap = 256 * unitsPerPx;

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
      for (let c = Math.max(0, first.c); c <= Math.min(cols - 1, last.c); c++) jobs.push(tile(c, r).then(img => ({ c, r, img })));
    }
    const done = await Promise.all(jobs);
    ctx.clearRect(0, 0, size, size);
    for (const { c, r, img } of done) {
      if (!img) continue;
      const px = (-WORLD.width / 2 + c * tileUnits - x0) / unitsPerPx, py = (-WORLD.depth / 2 + r * tileUnits - z0) / unitsPerPx;
      ctx.drawImage(img, px, py, tilePx, tilePx);
    }
    texture.needsUpdate = true;
    rect.set(x0, z0, windowUnits, 1);
    busy = false;
  }

  return {
    overview, texture, rect, size,
    /* Call every frame with the aircraft position: the window follows once it nears an edge. */
    update(x, z) {
      if (busy) return;
      const inside = rect.z > 0
        && Math.abs(x - (rect.x + windowUnits / 2)) < windowUnits * 0.2
        && Math.abs(z - (rect.y + windowUnits / 2)) < windowUnits * 0.2;
      if (!inside) build(x, z).catch(() => { busy = false; });
    },
    ready: () => rect.z > 0
  };
}
