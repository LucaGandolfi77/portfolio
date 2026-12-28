// Model loading: everything is fetched once and shared; animals and furniture arrive after the start.
import * as THREE from '../../vendor/three.js';
import { body } from './shade.js';
import { twin, lighten } from './crowd.js';

const loader = new THREE.GLTFLoader();
loader.setMeshoptDecoder(THREE.MeshoptDecoder);
const BASE = new URL('../../models/', import.meta.url).href, cache = new Map();

export function load(id) {
  if (!cache.has(id)) {
    const go = (n) => new Promise((ok, no) => loader.load(`${BASE}${id}.glb`, ok, undefined, (e) => { if (n > 0) setTimeout(() => go(n - 1).then(ok, no), 600 * (4 - n)); else { cache.delete(id); no(e); } }));
    cache.set(id, go(3).then(pair));
  }
  return cache.get(id);
}
/** Skinned models with a light twin (lo_name): both end in one geometry, on the same bones. */
function pair(g) {
  const by = {}; g.scene.traverse((o) => { if (o.isSkinnedMesh) by[o.name || o.parent.name] = o; });
  for (const [n, o] of Object.entries(by)) { const lo = by[`lo_${n}`]; if (lo) o.geometry = twin(o.geometry, lo.geometry); }
  for (const [n, o] of Object.entries(by)) if (n.startsWith('lo_')) o.removeFromParent();
  return g;
}
/** Positions travel as small integers; here they become floats before the node's own scale is applied. */
function floats(ge) { const p = ge.attributes.position; if (p.array instanceof Float32Array) return; const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i); a[i * 3 + 1] = p.getY(i); a[i * 3 + 2] = p.getZ(i); } ge.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
export async function statics(id, into) {
  const g = await load(id); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (!o.isMesh) return; const n = /^mesh_|^$/.test(o.name) ? o.parent.name : o.name, ge = o.geometry; if (!ge.userData.done) { floats(ge); if (!o.matrixWorld.equals(new THREE.Matrix4())) ge.applyMatrix4(o.matrixWorld); ge.userData = { done: 1 }; } /* equal models share one geometry */ into[n] = ge; });
  for (const n of Object.keys(into)) if (n.startsWith('lo_')) { const k = n.slice(3); into[k] = twin(into[k], into[n]); delete into[n]; }
  for (const ge of Object.values(into)) if (!ge.boundingBox) { ge.computeBoundingBox(); ge.computeBoundingSphere(); }
  return into;
}

export class Actor {
  /** gltf with one or more skinned meshes on one skeleton; `only` keeps a single one. */
  constructor(gltf, only = null) {
    this.root = new THREE.Group(); this.body = THREE.cloneSkinned(gltf.scene); this.root.add(this.body);
    this.bones = {}; const drop = [];
    this.body.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) { const n = o.name && o.name !== '' ? o.name : o.parent.name; if (only && n !== only && o.parent.name !== only) drop.push(o); else { this.mesh = o; o.material = body; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; lighten(o); } }
    });
    for (const o of drop) o.removeFromParent();
    this.mixer = new THREE.AnimationMixer(this.body); this.clips = Object.fromEntries(gltf.animations.map((a) => [a.name, a])); this.acts = {};
  }
  play(name, { fade = 0.22, once = false, speed = 1, offset = 0 } = {}) {
    const clip = this.clips[name] || this.clips.idle; let a = this.acts[clip.name];
    if (!a) a = this.acts[clip.name] = this.mixer.clipAction(clip);
    a.timeScale = speed;
    if (this.now === a) return a;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.enabled = true; a.setEffectiveWeight(1);
    if (offset) a.time = offset % clip.duration;
    if (this.now) a.crossFadeFrom(this.now, fade, false);
    a.play(); this.now = a; this.name = clip.name; return a;
  }
  hold(geo, mat, bone, on) {
    this.tools ||= {}; let t = this.tools[bone + geo.uuid];
    if (!t && on) { t = this.tools[bone + geo.uuid] = new THREE.Mesh(geo, mat); t.castShadow = true; this.bones[bone].add(t); }
    if (t) t.visible = on;
  }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); this.mesh?.skeleton?.dispose(); this.root.removeFromParent(); }
}
