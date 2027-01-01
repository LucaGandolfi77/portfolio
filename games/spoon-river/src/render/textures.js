/* The baked and painted texture maps (see blender/kit.py and blender/build_textures.py).
 * One set of files serves every device: each quality tier draws them at its own size before they reach
 * the graphics memory, so a phone holds a quarter of what a desktop does.
 */
import * as T from '../../vendor/three.js';

const BASE = new URL('../../textures/', import.meta.url).href;
const SCALE = { high: 1, medium: 0.5, low: 0.25 };
const MIN_SIZE = 256;

const store = new Map(); // name -> { tex, ready, scale }
let scale = 1;
let maxAniso = 1;
let queue = Promise.resolve();

async function fill(entry) {
  const want = scale;
  const img = new Image();
  img.src = `${BASE}${entry.name}.webp`;
  await img.decode();
  if (want !== scale) return fill(entry); // the tier changed while the file was on its way
  const size = Math.max(Math.min(MIN_SIZE, img.width), Math.round(img.width * want));
  let source = img;
  if (size < img.width) {
    source = document.createElement('canvas');
    source.width = source.height = size;
    const ctx = source.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, size, size);
  }
  entry.scale = want;
  entry.tex.dispose(); // the storage has a fixed size: start a new one
  entry.tex.image = source;
  entry.tex.needsUpdate = true;
  return undefined;
}

/** A shared texture; it shows up as soon as its file has been decoded. */
export function texture(name, { srgb = false, repeat = false, aniso = 1 } = {}) {
  if (!store.has(name)) {
    const tex = new T.Texture();
    tex.flipY = false; // glTF convention
    if (srgb) tex.colorSpace = T.SRGBColorSpace;
    if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = Math.min(aniso, maxAniso);
    const entry = { name, tex, scale: 0 };
    entry.ready = fill(entry);
    store.set(name, entry);
  }
  return store.get(name).tex;
}

/** Resolves when every texture asked for so far is ready. */
export const texturesReady = () => Promise.all([...store.values()].map(e => e.ready));

export function setTextureTier(tierKey, anisotropy = maxAniso) {
  maxAniso = anisotropy;
  const next = SCALE[tierKey] ?? 1;
  if (next === scale) return;
  scale = next;
  // one map per frame: redrawing them all at once would hold up the game
  for (const e of store.values()) {
    queue = queue.then(async () => {
      if (!e.scale || e.scale === scale) return;
      await fill(e);
      await new Promise(requestAnimationFrame);
    }).catch(() => {});
  }
}

/** Debug/QA: bytes of graphics memory held by these maps, mipmaps included. */
export function textureMemory() {
  let bytes = 0;
  for (const { tex } of store.values()) if (tex.image) bytes += tex.image.width * tex.image.height * 4 * (4 / 3);
  return Math.round(bytes);
}
