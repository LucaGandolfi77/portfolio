// Model loading: everything is fetched once and shared; animals and furniture arrive after the start.
import * as THREE from '../../vendor/three.js';
import { body } from './shade.js';

const loader = new THREE.GLTFLoader();
loader.setMeshoptDecoder(THREE.MeshoptDecoder);
const BASE = new URL('../../models/', import.meta.url).href, cache = new Map();

export function load(id) {
  if (!cache.has(id)) {
    const go = (n) => new Promise((ok, no) => loader.load(`${BASE}${id}.glb`, ok, undefined, (e) => { if (n > 0) setTimeout(() => go(n - 1).then(ok, no), 600 * (4 - n)); else { cache.delete(id); no(e); } }));
    cache.set(id, go(3));
  }
  return cache.get(id);
}
export async function statics(id, into) {
  const g = await load(id); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (!o.isMesh) return; const n = o.name || o.parent.name, ge = o.geometry; if (!o.matrixWorld.equals(new THREE.Matrix4())) ge.applyMatrix4(o.matrixWorld); ge.computeBoundingBox(); ge.computeBoundingSphere(); into[n] = ge; });
  return into;
}

export class Actor {
  /** gltf with one or more skinned meshes on one skeleton; `only` keeps a single one. */
  constructor(gltf, only = null) {
    this.root = new THREE.Group(); this.body = THREE.cloneSkinned(gltf.scene); this.root.add(this.body);
    this.bones = {}; const drop = [];
    this.body.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) { const n = o.name && o.name !== '' ? o.name : o.parent.name; if (only && n !== only && o.parent.name !== only) drop.push(o); else { this.mesh = o; o.material = body; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } }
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
