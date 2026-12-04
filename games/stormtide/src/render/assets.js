/* Loads the Blender models (models/*.glb) and dresses them in toon materials with
   inverted-hull outlines. Any failure is reported to the caller, which keeps the
   procedural stand-ins from models.js. */
import * as T from '../../vendor/three.js';
import { toonGradient } from './models.js';

const BASE = new URL('../../models/', import.meta.url).href;
const loader = new T.GLTFLoader();
const cache = new Map();
export const loadGltf = name => {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`${BASE}${name}.glb`));
  return cache.get(name);
};

export const INK = 0x24121c;

/* Adds vertex code after <begin_vertex>: `chunk` may move `transformed` (wobbles), and
   `outline` pushes it out along the normal for an inverted-hull cartoon outline. */
export function patchVertex(mat, { outline = 0, chunk = '', uniforms = {}, key = '' } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    const decl = Object.keys(uniforms).map(n => `uniform float ${n};`).join('\n');
    sh.vertexShader = decl + '\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\n${chunk}\n${outline ? `transformed += normalize(normal) * ${outline.toFixed(4)};` : ''}`);
  };
  mat.customProgramCacheKey = () => `${key}|${outline}`;
  return mat;
}

export function outlineMaterial(width, opts = {}) {
  return patchVertex(new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), { ...opts, outline: width });
}

const paint = () => new T.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() });
const glow = () => new T.MeshBasicMaterial({ vertexColors: true });

/* Replace Blender materials; `paint`-material meshes get an outline twin. */
export function dress(root, width = 0.018) {
  const P = paint(), G = glow(), O = outlineMaterial(width);
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const isGlow = o.material?.name === 'glow';
    o.material = isGlow ? G : P;
    if (isGlow) continue;
    const line = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, O) : new T.Mesh(o.geometry, O);
    if (o.isSkinnedMesh) line.bind(o.skeleton, o.bindMatrix);
    line.position.copy(o.position); line.quaternion.copy(o.quaternion); line.scale.copy(o.scale);
    line.frustumCulled = false;
    o.frustumCulled = false;
    o.parent.add(line);
  }
  return root;
}

/* An animated crew member: { root, mixer, play(name, once), update(dt) } */
export async function crewModel(id) {
  const gltf = await loadGltf(`crew_${id}`);
  const root = T.cloneSkinned(gltf.scene);
  dress(root);
  const mixer = new T.AnimationMixer(root);
  const acts = Object.fromEntries(gltf.animations.map(c => [c.name, mixer.clipAction(c)]));
  for (const name of ['attack', 'ult', 'hit']) {
    if (!acts[name]) continue;
    acts[name].setLoop(T.LoopOnce, 1);
    acts[name].clampWhenFinished = false;
  }
  let base = null;
  const play = (name, once = false) => {
    const a = acts[name];
    if (!a) return;
    if (once) {
      a.reset().setEffectiveWeight(1).fadeIn(0.05).play();
      return;
    }
    if (base === a) return;
    a.reset().play();
    if (base) a.crossFadeFrom(base, 0.18, false);
    base = a;
  };
  mixer.addEventListener('finished', e => e.action.fadeOut(0.12));
  play('idle');
  return { root, mixer, play, update: dt => mixer.update(dt), clips: Object.keys(acts) };
}

/* Geometries for instanced meshes: { name: BufferGeometry } from a glb whose root
   nodes are single meshes. Blender's per-object transform is baked in. */
export async function geometries(name) {
  const gltf = await loadGltf(name);
  const out = {};
  gltf.scene.updateMatrixWorld(true);
  for (const node of gltf.scene.children) {
    const parts = [];
    node.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      g.userData.glow = o.material?.name === 'glow';
      parts.push(g);
    });
    if (!parts.length) continue;
    /* glow parts become a second group so the mesh can take [paint, glow] materials */
    const paintParts = parts.filter(g => !g.userData.glow), glowParts = parts.filter(g => g.userData.glow);
    const list = [...paintParts, ...glowParts].map(g => (g.index ? g.toNonIndexed() : g));
    for (const g of list) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    const merged = T.mergeGeometries(list, true);
    merged.clearGroups();
    let start = 0;
    const count = g => g.attributes.position.count;
    const pc = paintParts.reduce((n, g) => n + count(g), 0);
    merged.addGroup(0, pc, 0);
    if (glowParts.length) merged.addGroup(pc, merged.attributes.position.count - pc, 1);
    start = pc;
    merged.userData.paintCount = start;
    out[node.name] = merged;
  }
  return out;
}
