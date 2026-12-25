import * as THREE from 'three';
const URLS = import.meta.glob('../assets/*', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
export const asset = (n: string): string => { const u = URLS[`../assets/${n}`]; if (!u) throw new Error(`asset ${n}`); return u; };
export const assetNames = (): string[] => Object.keys(URLS).map((k) => k.slice(10));
export const zoneFiles = (z: string): string[] => assetNames().filter((n) => n === `${z}.adk` || n.startsWith(`${z}-`));

async function get(url: string): Promise<Response> { for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok) return r; throw new Error(String(r.status)); } catch (e) { if (i >= 2) throw e; await new Promise((f) => setTimeout(f, 500 * (i + 1))); } } }
export interface Part { tag: string; nv: number; ni: number; i32: boolean; lo: number[]; ext: number[]; ls: number[]; off: number; ioff: number; name?: string; skin?: boolean; bones?: { name: string; parent: number; p: number[] }[] }
export interface Kit { head: { zone: string; chunks: { name: string; groups: string[]; parts: Part[] }[] }; data: ArrayBuffer; base: number }
export async function loadKit(name: string): Promise<Kit> {
  const r = await get(asset(name)); const b = await new Response(new Blob([await r.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new DataView(b).getUint32(0, true);
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), data: b, base: 4 + n };
}
export function geometry(k: Kit, p: Part): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), S = p.skin ? 28 : 24, raw = k.data.slice(k.base + p.off, k.base + p.off + p.nv * S), u16 = new THREE.InterleavedBuffer(new Uint16Array(raw), S / 2), i16 = new THREE.InterleavedBuffer(new Int16Array(raw), S / 2), i8 = new THREE.InterleavedBuffer(new Int8Array(raw), S), u8 = new THREE.InterleavedBuffer(new Uint8Array(raw), S);
  const at = (b: THREE.InterleavedBuffer, n: number, o: number, norm = true) => new THREE.InterleavedBufferAttribute(b, n, o, norm);
  g.setAttribute('position', at(u16, 3, 0)); g.setAttribute('normal', at(i8, 3, 8)); g.setAttribute('uv', at(i16, 2, 6)); g.setAttribute('at', at(u8, 4, 16));
  if (p.tag === 'L') g.setAttribute('lmuv', at(u16, 2, 10)); if (p.tag === 'V') g.setAttribute('lmv', at(u8, 4, 20)); if (p.skin) { g.setAttribute('skinIndex', at(u8, 4, 20, false)); g.setAttribute('skinWeight', at(u8, 4, 24)); }
  const ib = k.data.slice(k.base + p.ioff, k.base + p.ioff + p.ni * (p.i32 ? 4 : 2)); g.setIndex(new THREE.BufferAttribute(p.i32 ? new Uint32Array(ib) : new Uint16Array(ib), 1));
  const lo = new THREE.Vector3(...p.lo), hi = lo.clone().add(new THREE.Vector3(...p.ext)); g.boundingBox = new THREE.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
}
async function pixels(name: string, w?: number, h?: number): Promise<ImageData> {
  const blob = await (await get(asset(name))).blob(); const im = await createImageBitmap(blob); const c = document.createElement('canvas'); c.width = w ?? im.width; c.height = h ?? im.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close(); const d = x.getImageData(0, 0, c.width, c.height); c.width = c.height = 1; return d;
}
/** four grey panels, kept as one single-channel texture */
export async function lightmap(name: string): Promise<THREE.DataTexture> {
  const d = await pixels(name), n = d.width, o = new Uint8Array(n * n); for (let i = 0; i < o.length; i++) o[i] = d.data[i * 4]; const t = new THREE.DataTexture(o, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/** surfaces: colour + height, and normals worked out from the height */
export async function surfaces(size: number): Promise<{ alb: THREE.DataArrayTexture; nrm: THREE.DataArrayTexture }> {
  const N = 24, [c, h] = await Promise.all([pixels('surface-rgb.webp', size, size * N), pixels('surface-h.webp', size, size * N)]); const a = new Uint8Array(size * size * N * 4), m = new Uint8Array(size * size * N * 2), H = h.data, k = size / 512 * 2.2;
  for (let l = 0; l < N; l++) for (let y = 0; y < size; y++) { const r = (l * size + y) * size, u = (l * size + ((y + 1) % size)) * size, d = (l * size + ((y + size - 1) % size)) * size; for (let x = 0; x < size; x++) { const i = r + x; a[i * 4] = c.data[i * 4]; a[i * 4 + 1] = c.data[i * 4 + 1]; a[i * 4 + 2] = c.data[i * 4 + 2]; a[i * 4 + 3] = H[i * 4]; const dx = (H[(r + (x + size - 1) % size) * 4] - H[(r + (x + 1) % size) * 4]) * k, dy = (H[(d + x) * 4] - H[(u + x) * 4]) * k, q = 127 / Math.hypot(dx, dy, 160); m[i * 2] = 128 + dx * q; m[i * 2 + 1] = 128 + dy * q; } }
  const mk = (d: Uint8Array<ArrayBuffer>, f: THREE.PixelFormat) => { const t = new THREE.DataArrayTexture(d, size, size, N); t.format = f; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  return { alb: mk(a, THREE.RGBAFormat), nrm: mk(m, THREE.RGFormat) };
}
