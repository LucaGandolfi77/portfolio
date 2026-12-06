/* PBR fabric materials. Normal maps are generated on a canvas (height field → Sobel) unless the
 * asset manifest supplies a texture of the same kind. Materials are cached per fabric+colour. */
import * as T from '../../vendor/three.js';
import { FABRIC, COLOUR } from '../logic/data.js';

const SIZE = 128;
const normalCache = new Map();
const materialCache = new Map();
let external = {};          // kind → THREE.Texture from assets/textures
let physicalAllowed = true;

export function setExternalNormals(map) { external = map || {}; materialCache.clear(); }
export function setPhysical(on) {
  if (physicalAllowed === on) return;
  physicalAllowed = on;
  for (const m of materialCache.values()) m.dispose();
  materialCache.clear();
}

/* Height fields for each weave, values 0..1. Tiny deterministic noise, no Math.random. */
function noise(x, y, s) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
const HEIGHT = {
  weave: (x, y) => 0.5 + 0.5 * Math.sin(x * 0.8) * Math.sin(y * 0.8) * ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? 1 : -1),
  twill: (x, y) => 0.5 + 0.5 * Math.sin((x + y) * 0.7) + noise(x, y, 1) * 0.15,
  knit: (x, y) => 0.5 + 0.5 * Math.abs(Math.sin(x * 0.4 + Math.sin(y * 0.4) * 1.2)) * Math.cos(y * 0.2),
  ripstop: (x, y) => ((x % 16 < 1.5) || (y % 16 < 1.5) ? 1 : 0.4) + noise(x, y, 2) * 0.1,
  grain: (x, y) => 0.5 + 0.35 * Math.sin(x * 0.33 + noise(Math.floor(x / 6), Math.floor(y / 6), 3) * 6) * Math.sin(y * 0.29) + noise(x, y, 4) * 0.2,
  basket: (x, y) => {
    const cx = Math.floor(x / 16), cy = Math.floor(y / 16), lx = (x % 16) / 16, ly = (y % 16) / 16;
    return (cx + cy) % 2 ? 0.3 + 0.7 * Math.sin(ly * Math.PI) : 0.3 + 0.7 * Math.sin(lx * Math.PI);
  },
  boucle: (x, y) => {
    let v = 0;
    for (let k = 0; k < 3; k++) {
      const s = 5 + k * 3, cx = Math.floor(x / s), cy = Math.floor(y / s);
      const dx = (x % s) / s - 0.5 - (noise(cx, cy, k) - 0.5) * 0.5, dy = (y % s) / s - 0.5 - (noise(cy, cx, k + 9) - 0.5) * 0.5;
      v += Math.max(0, 0.5 - Math.hypot(dx, dy)) * 1.4;
    }
    return v + noise(x, y, 7) * 0.25;
  },
  felt: (x, y) => 0.5 + noise(x, y, 5) * 0.4 + noise(Math.floor(x / 3), Math.floor(y / 3), 6) * 0.3,
  bead: (x, y) => {
    const s = 8, lx = (x % s) / s - 0.5, ly = (y % s) / s - 0.5;
    return Math.max(0, 1 - Math.hypot(lx, ly) * 2.6);
  }
};

export function normalMapFor(kind) {
  if (!kind) return null;
  if (external[kind]) return external[kind];
  if (normalCache.has(kind)) return normalCache.get(kind);
  if (typeof document === 'undefined') return null;
  const f = HEIGHT[kind] || HEIGHT.felt;
  const h = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) h[y * SIZE + x] = f(x, y);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(SIZE, SIZE);
  const at = (x, y) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 2, dy = (at(x, y + 1) - at(x, y - 1)) * 2;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * SIZE + x) * 4;
    img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
    img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 4;
  tex.colorSpace = T.NoColorSpace;
  normalCache.set(kind, tex);
  return tex;
}

/* A fabric material: fabricId from data.js, colour id or hex. */
export function fabricMaterial(fabricId, colour) {
  const hex = COLOUR[colour]?.hex || colour || '#888888';
  const key = `${fabricId}|${hex}|${physicalAllowed}`;
  if (materialCache.has(key)) return materialCache.get(key);
  const f = FABRIC[fabricId] || FABRIC.jersey;
  const p = f.pbr;
  const physical = physicalAllowed && (p.sheen || p.clearcoat || p.anisotropy);
  const params = {
    color: new T.Color(hex), roughness: p.roughness, metalness: p.metalness || 0, side: T.DoubleSide,
    normalMap: normalMapFor(p.normal), normalScale: new T.Vector2(p.normalScale || 0.5, p.normalScale || 0.5)
  };
  if (p.opacity) Object.assign(params, { transparent: true, opacity: p.opacity, depthWrite: false });
  let m;
  if (physical) {
    m = new T.MeshPhysicalMaterial({
      ...params,
      sheen: p.sheen || 0, sheenRoughness: p.sheenRoughness ?? 0.5, sheenColor: new T.Color(hex).lerp(new T.Color('#ffffff'), 0.35),
      clearcoat: p.clearcoat || 0, clearcoatRoughness: p.clearcoatRoughness ?? 0.1,
      anisotropy: p.anisotropy || 0
    });
  } else {
    m = new T.MeshStandardMaterial(params);
  }
  m.name = `fabric:${fabricId}`;
  materialCache.set(key, m);
  return m;
}

const simple = new Map();
function cached(key, make) {
  if (!simple.has(key)) simple.set(key, make());
  return simple.get(key);
}
export const metal = (hex = '#c49b45', rough = 0.25) => cached(`metal${hex}${rough}`, () => new T.MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough }));
export const leather = hex => cached(`leather${hex}`, () => new T.MeshStandardMaterial({ color: hex, roughness: 0.42, metalness: 0, normalMap: normalMapFor('grain'), normalScale: new T.Vector2(0.4, 0.4) }));
export const pearl = () => cached('pearl', () => new T.MeshStandardMaterial({ color: '#f3ece0', roughness: 0.18, metalness: 0.15 }));
export const tulle = () => cached('tulle', () => new T.MeshStandardMaterial({ color: '#f6f2ea', roughness: 0.6, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false }));
export const mannequinSkin = (finish = 'matte') => cached(`skin${finish}`, () => finish === 'lacquer'
  ? new T.MeshStandardMaterial({ color: '#141414', roughness: 0.18, metalness: 0.1 })
  : new T.MeshStandardMaterial({ color: '#d9d2c3', roughness: 0.62, metalness: 0 }));
export const flat = hex => cached(`flat${hex}`, () => new T.MeshStandardMaterial({ color: hex, roughness: 0.85 }));
export const glow = hex => cached(`glow${hex}`, () => new T.MeshBasicMaterial({ color: hex }));
