/* AssetManager: loads the .glb models listed in assets/models/manifest.json, falls back to the
   procedural stand-ins when a file is missing or broken, and hot-swaps models while the game runs
   (every placed instance is rebuilt from the new template). */
import * as T from '../../vendor/three.js';
import { FALLBACKS, FALLBACK_SCALE } from './fallbacks.js';
import { vertexMaterial } from './materials.js';

const ROOT = new URL('../../assets/models/', import.meta.url);

export class AssetManager {
  constructor() {
    this.loader = new T.GLTFLoader();
    this.manifest = { models: {} };
    this.templates = new Map();   // id -> Object3D
    this.sources = new Map();     // id -> 'glb' | 'fallback'
    this.holders = new Map();     // id -> Set of holders
    this.listeners = new Set();
  }

  async init() {
    try {
      const res = await fetch(new URL('manifest.json', ROOT));
      this.manifest = await res.json();
    } catch {
      this.manifest = { models: Object.fromEntries(Object.keys(FALLBACKS).map(id => [id, { path: null }])) };
    }
    return this;
  }

  ids() { return Object.keys(this.manifest.models); }
  source(id) { return this.sources.get(id) || 'none'; }

  /* Loads every id (all by default). Failures quietly become fallbacks. */
  async load(ids = this.ids(), onProgress = () => {}) {
    let done = 0;
    await Promise.all(ids.map(async id => {
      if (this.templates.has(id)) { onProgress(++done / ids.length); return; }
      const entry = this.manifest.models[id];
      let obj = null;
      if (entry?.path) {
        try {
          const gltf = await this.loader.loadAsync(new URL(entry.path, ROOT).href);
          obj = this.prepare(gltf.scene);
        } catch { obj = null; }
      }
      this.setTemplate(id, obj);
      onProgress(++done / ids.length);
    }));
  }

  setTemplate(id, obj) {
    if (obj) { this.templates.set(id, obj); this.sources.set(id, 'glb'); return; }
    const make = FALLBACKS[id];
    if (!make) throw new Error(`no model or fallback for ${id}`);
    let model = make();
    if (FALLBACK_SCALE[id]) { const g = new T.Group(); g.add(model); g.scale.setScalar(FALLBACK_SCALE[id]); model = g; }
    this.templates.set(id, model);
    this.sources.set(id, 'fallback');
  }

  /* Blender materials are named stone / gold / glaze / cloth / glow: swap in the shared PBR ones. */
  prepare(root) {
    root.traverse(o => {
      if (!o.isMesh) return;
      const name = (o.material?.name || 'stone').replace(/\.\d+$/, '');
      o.material = vertexMaterial(name);
      o.castShadow = name !== 'glow';
      o.receiveShadow = true;
    });
    return root;
  }

  template(id) {
    if (!this.templates.has(id)) this.setTemplate(id, null);
    return this.templates.get(id);
  }

  /* A movable instance. The returned holder stays the same object across hot swaps;
     holder.userData.rig maps node names to the current model's nodes. */
  instance(id) {
    const holder = new T.Group();
    holder.name = `holder:${id}`;
    holder.userData.assetId = id;
    this.fill(holder);
    this.track(id, holder);
    return holder;
  }

  fill(holder) {
    for (const c of [...holder.children]) if (!c.userData.keep) holder.remove(c);
    const model = this.template(holder.userData.assetId).clone(true);
    holder.add(model);
    const rig = {};
    model.traverse(o => { if (o.name && !rig[o.name]) rig[o.name] = o; });
    for (const k of Object.keys(rig)) rig[k].userData.rest = { pos: rig[k].position.clone(), rot: rig[k].rotation.clone() };
    holder.userData.rig = rig;
    holder.userData.model = model;
  }

  /* Many static copies in one draw call per mesh: matrices are THREE.Matrix4. */
  instanced(id, matrices) {
    const holder = new T.Group();
    holder.name = `instanced:${id}`;
    holder.userData.assetId = id;
    holder.userData.matrices = matrices;
    this.fillInstanced(holder);
    this.track(id, holder);
    return holder;
  }

  fillInstanced(holder) {
    for (const c of [...holder.children]) { holder.remove(c); c.dispose?.(); }
    const tpl = this.template(holder.userData.assetId);
    tpl.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(tpl.matrixWorld).invert();
    const local = new T.Matrix4(), m = new T.Matrix4();
    const mats = holder.userData.matrices;
    tpl.traverse(o => {
      if (!o.isMesh) return;
      local.multiplyMatrices(inv, o.matrixWorld);
      const im = new T.InstancedMesh(o.geometry, o.material, mats.length);
      for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, m.multiplyMatrices(mats[i], local));
      im.castShadow = o.castShadow; im.receiveShadow = true;
      im.computeBoundingSphere();
      holder.add(im);
    });
  }

  track(id, holder) {
    if (!this.holders.has(id)) this.holders.set(id, new Set());
    this.holders.get(id).add(holder);
  }

  release(holder) {
    this.holders.get(holder.userData.assetId)?.delete(holder);
    holder.removeFromParent();
  }

  /* drops every zone model; holders marked userData.persist (hands, the player's body) stay */
  releaseAll() {
    for (const set of this.holders.values()) for (const h of [...set]) {
      if (h.userData.persist) continue;
      h.removeFromParent();
      set.delete(h);
    }
  }

  /* Hot swap: `source` is a URL or an ArrayBuffer of a .glb. Returns true on success. */
  async swap(id, source) {
    let gltf;
    try {
      gltf = typeof source === 'string'
        ? await this.loader.loadAsync(source)
        : await new Promise((ok, fail) => this.loader.parse(source, '', ok, fail));
    } catch (err) {
      console.warn(`hot swap of ${id} failed`, err);
      return false;
    }
    this.templates.set(id, this.prepare(gltf.scene));
    this.sources.set(id, 'glb');
    for (const h of this.holders.get(id) || []) (h.userData.matrices ? this.fillInstanced(h) : this.fill(h));
    for (const fn of this.listeners) fn(id);
    return true;
  }

  onSwap(fn) { this.listeners.add(fn); }
}
