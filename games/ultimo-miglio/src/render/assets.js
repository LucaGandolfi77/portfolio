/* Loads the Blender models and hands out geometries (static scenery) or clones (actors). */
import * as T from '../../vendor/three.js';

const loader = new T.GLTFLoader();
export const material = new T.MeshLambertMaterial({ vertexColors: true });
const models = new Map();
const actors = new Map();

export async function loadModels(onProgress) {
  const files = ['ground', 'buildings', 'props', 'vehicles', 'people'];
  let done = 0;
  await Promise.all(files.map(async (file) => {
    const gltf = await loader.loadAsync(new URL(`../../models/${file}.glb`, import.meta.url).href);
    gltf.scene.traverse((o) => { if (o.isMesh) o.material = material; });
    for (const child of [...gltf.scene.children]) {
      if (child.isMesh) models.set(child.name, child);
      else actors.set(child.name, child);
    }
    onProgress?.(++done / files.length);
  }));
}

export const geometry = (name) => models.get(name).geometry;
export const mesh = (name) => new T.Mesh(geometry(name), material);

/* A vehicle or person: { root, parts } with parts keyed by suffix (wheelFL, head, legL…). */
export function actor(name) {
  const source = actors.get(name);
  const root = source.clone(true);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const parts = {};
  for (const c of root.children) parts[c.name.slice(name.length + 1).split('.')[0].replace(/_\d+$/, '')] = c;
  return { root, parts };
}

/* Merge many placed copies of the scenery into one geometry. Quantized attributes are expanded. */
export function mergeStatic(list) {
  let verts = 0, indices = 0;
  for (const it of list) {
    const g = geometry(it.model);
    verts += g.attributes.position.count;
    indices += g.index.count;
  }
  const pos = new Float32Array(verts * 3), nor = new Int8Array(verts * 3), col = new Uint8Array(verts * 3);
  const idx = new Uint32Array(indices);
  let v = 0, f = 0;
  for (const it of list) {
    const g = geometry(it.model);
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    const s = it.scale || 1, cos = Math.cos(it.yaw || 0), sin = Math.sin(it.yaw || 0);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * s, y = p.getY(i) * s, z = p.getZ(i) * s;
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      const o = (v + i) * 3;
      pos[o] = x * cos + z * sin + it.x; pos[o + 1] = y + (it.y || 0); pos[o + 2] = -x * sin + z * cos + it.z;
      nor[o] = (nx * cos + nz * sin) * 127; nor[o + 1] = ny * 127; nor[o + 2] = (-nx * sin + nz * cos) * 127;
      col[o] = c.getX(i) * 255; col[o + 1] = c.getY(i) * 255; col[o + 2] = c.getZ(i) * 255;
    }
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[f + i] = gi[i] + v;
    v += p.count; f += gi.length;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3, true));
  out.setAttribute('color', new T.BufferAttribute(col, 3, true));
  out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
