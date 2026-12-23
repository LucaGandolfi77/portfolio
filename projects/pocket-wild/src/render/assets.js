// Model loading. Everything is fetched once and shared; creatures arrive when first needed.
import * as THREE from '../../vendor/three.js';
import { paint } from './paint.js';

const loader = new THREE.GLTFLoader();
loader.setMeshoptDecoder(THREE.MeshoptDecoder);
const V = new URL('../../models/', import.meta.url).href;
const cache = new Map();

export const load = (id) => {
  if (!cache.has(id)) {
    const go = (n) => new Promise((ok, no) => loader.load(`${V}${id}.glb`, ok, undefined, (e) => { if (n > 0) setTimeout(() => go(n - 1).then(ok, no), 500 * (4 - n)); else { cache.delete(id); no(e); } }));
    cache.set(id, go(3));
  }
  return cache.get(id);
};

/** Geometry of the triangles that are not ink outline: the far level of detail, for free. */
function plain(g) {
  const c = g.attributes.color, idx = g.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) if (c.getW(idx[i]) > 0.1) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  const o = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) o.setAttribute(k, g.attributes[k]);
  o.setIndex(keep);
  o.boundingSphere = g.boundingSphere;
  return o;
}

export class Library {
  constructor() { this.geo = {}; this.lo = {}; this.rigs = {}; this.wanted = new Map(); }

  async statics(names, onStep) {
    for (const n of names) {
      const g = await load(n);
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const name = o.name || o.parent.name, geo = o.geometry;
        if (!o.matrixWorld.equals(new THREE.Matrix4())) geo.applyMatrix4(o.matrixWorld);
        geo.computeBoundingBox(); geo.computeBoundingSphere();
        this.geo[name] = geo;
        this.lo[name] = plain(geo);
      });
      onStep?.();
    }
  }

  async rig(id) {
    if (this.rigs[id]) return this.rigs[id];
    const g = await load(id);
    let mesh = null;
    g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    mesh.geometry.computeBoundingBox();
    const r = { scene: g.scene, clips: Object.fromEntries(g.animations.map((a) => [a.name, a])), box: mesh.geometry.boundingBox.clone(), lo: plain(mesh.geometry) };
    this.rigs[id] = r;
    return r;
  }

  /** Ready rig or null; the first request starts the download. */
  peek(id) {
    if (this.rigs[id]) return this.rigs[id];
    if (!this.wanted.has(id)) this.wanted.set(id, this.rig(id).catch(() => this.wanted.delete(id)));
    return null;
  }
}

export class Actor {
  constructor(rig, o = {}) {
    this.rig = rig;
    this.root = new THREE.Group();
    const s = THREE.cloneSkinned(rig.scene);
    this.body = s;
    this.root.add(s);
    this.mat = paint('actor', { own: o.own ?? 0 });
    this.bones = {};
    s.traverse((q) => {
      if (q.isSkinnedMesh) { this.mesh = q; q.material = this.mat; q.castShadow = true; q.receiveShadow = false; q.frustumCulled = false; this.full = q.geometry; }
      if (q.isBone) this.bones[q.name] = q;
    });
    this.mixer = new THREE.AnimationMixer(s);
    this.acts = {};
    this.now = null;
    this.acc = 0;
  }

  play(name, { fade = 0.16, once = false, speed = 1, restart = false } = {}) {
    const clip = this.rig.clips[name] || this.rig.clips.work || this.rig.clips.idle;
    if (!clip) return;
    let a = this.acts[clip.name];
    if (!a) a = this.acts[clip.name] = this.mixer.clipAction(clip);
    a.timeScale = speed;
    if (this.now === a && !restart) return;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    if (this.now && this.now !== a) { a.crossFadeFrom(this.now, fade, false); }
    a.play();
    this.now = a;
    this.name = clip.name;
  }

  has(n) { return !!this.rig.clips[n]; }
  detail(full) { const g = full ? this.full : this.rig.lo; if (this.mesh.geometry !== g) this.mesh.geometry = g; }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); this.mat.dispose(); this.mesh.skeleton?.dispose(); }
}
