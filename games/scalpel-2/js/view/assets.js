import * as T from '../../vendor/three.js';
const BASE = new URL('../../assets/', import.meta.url).href;
const tex = new Map(), models = new Map(), heights = new Map(), loader = new T.TextureLoader(), gl = new T.GLTFLoader();
let aniso = 4;
export const setAniso = (n) => { aniso = Math.min(4, n); };
export function texture(name, kind = 'c') {
  const k = `${name}_${kind}`;
  if (!tex.has(k)) tex.set(k, new Promise((ok, no) => loader.load(`${BASE}tex/${k}.webp`, (t) => { t.colorSpace = kind === 'c' ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.anisotropy = aniso; ok(t); }, undefined, no)));
  return tex.get(k);
}
export function heightmap(name) {
  if (!heights.has(name)) heights.set(name, fetch(`${BASE}tex/${name}_h.bin`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((b) => { const a = new Int16Array(b), n = Math.sqrt(a.length); return { n, at(x, y) { const f = (v) => Math.min(n - 1.001, Math.max(0, (v / 1.62 * .5 + .5) * (n - 1))), i = f(x), j = f(y), p = i | 0, q = j | 0, u = i - p, w = j - q, k = q * n + p; return ((a[k] * (1 - u) + a[k + 1] * u) * (1 - w) + (a[k + n] * (1 - u) + a[k + n + 1] * u) * w) / 8000; } }; }));
  return heights.get(name);
}
export function model(name) { if (!models.has(name)) models.set(name, new Promise((ok, no) => gl.load(`${BASE}models/${name}.glb`, (g) => ok(g.scene), undefined, no))); return models.get(name); }
