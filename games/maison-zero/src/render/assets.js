/* AssetLoader: the .glb drop-in pipeline. Reads assets/manifest.json, loads every listed
 * mannequin, garment and texture, and falls back to the procedural piece on any failure.
 * A .glb dropped on the canvas is parsed and registered under an id at runtime (hot-swap). */
import * as T from '../../vendor/three.js';
import { GARMENT, SLOT_ANCHOR, FIT } from '../logic/data.js';
import { buildMannequin, indexRig, PIVOTS } from './mannequin.js';
import { buildGarment, slotMaterials } from './garments.js';
import { mannequinSkin, setExternalNormals } from './materials.js';

const BASE = new URL('../../assets/', import.meta.url).href;
const SIDE = /^(sleeve|leg|shoe|hand)_.*?([LR])$|^(sleeve|leg|shoe|hand)_([LR])\b/;
const SIDE_ANCHOR = { sleeve: 'anchor_arm', hand: 'anchor_arm', leg: 'anchor_legs', shoe: 'anchor_footwear' };

export class AssetLoader {
  constructor() {
    this.manifest = { v: 1, mannequins: {}, garments: {}, textures: {} };
    this.mannequins = {};     // id → THREE.Object3D template
    this.garments = {};       // id → THREE.Object3D template
    this.report = [];         // [{ id, kind, ok, note }]
    this.loader = new T.GLTFLoader();
    if (T.MeshoptDecoder) this.loader.setMeshoptDecoder(T.MeshoptDecoder);
  }

  async init() {
    try {
      const res = await fetch(`${BASE}manifest.json`);
      if (res.ok) this.manifest = { ...this.manifest, ...(await res.json()) };
    } catch { /* offline first run: procedural only */ }
    const jobs = [];
    for (const [id, e] of Object.entries(this.manifest.mannequins || {})) jobs.push(this.#load('mannequin', id, e.src));
    for (const [id, e] of Object.entries(this.manifest.garments || {})) jobs.push(this.#load('garment', id, e.src));
    const textures = {};
    const tl = new T.TextureLoader();
    for (const [kind, e] of Object.entries(this.manifest.textures || {})) {
      if (!e.normal) continue;
      jobs.push(tl.loadAsync(BASE + e.normal).then(tex => {
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(10, 10);
        tex.colorSpace = T.NoColorSpace;
        textures[kind] = tex;
        this.report.push({ id: kind, kind: 'texture', ok: true });
      }).catch(() => this.report.push({ id: kind, kind: 'texture', ok: false, note: 'procedural' })));
    }
    await Promise.all(jobs);
    setExternalNormals(textures);
    return this;
  }

  async #load(kind, id, src) {
    try {
      const gltf = await this.loader.loadAsync(BASE + src);
      this.#register(kind, id, gltf.scene);
      this.report.push({ id, kind, ok: true, note: src });
    } catch (e) {
      this.report.push({ id, kind, ok: false, note: 'procedural fallback' });
    }
  }

  #register(kind, id, scene) {
    scene.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    if (kind === 'mannequin') this.mannequins[id] = scene;
    else this.garments[id] = scene;
  }

  /* Hot-swap: parse a dropped .glb. A file with anchor_ nodes is a mannequin; otherwise it
   * replaces the garment id given (the selected slot's piece). */
  async hotSwap(buffer, garmentId) {
    const gltf = await new Promise((ok, fail) => this.loader.parse(buffer, '', ok, fail));
    let anchors = 0;
    gltf.scene.traverse(o => { if (/^anchor_/.test(o.name)) anchors++; });
    if (anchors >= 3) {
      this.#register('mannequin', 'classic', gltf.scene);
      return { kind: 'mannequin', id: 'classic' };
    }
    this.#register('garment', garmentId, gltf.scene);
    return { kind: 'garment', id: garmentId };
  }

  hasGlb(id) { return !!this.garments[id]; }
}

/* ---- dressing a model ---- */

function retexture(obj, mats, finish) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    const swap = m => {
      const n = (m?.name || '').toLowerCase();
      if (n === 'skin') return mannequinSkin(finish);
      if (!mats) return m;
      if (n === 'fabric') return mats.primary;
      if (n === 'fabric2') return mats.secondary;
      if (n === 'trim') return mats.trim;
      if (n === 'hardware') return mats.hardware;
      return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}

/* One dressed model: a mannequin (procedural or .glb) with the look's pieces on its anchors. */
export class Model {
  constructor(assets, { finish = 'matte', segs = 22 } = {}) {
    this.assets = assets;
    this.finish = finish;
    this.segs = segs;
    this.root = new T.Group();
    this.root.name = 'model';
    this.attached = [];
    this.look = null;
    this.walkAmp = 0.34;
    this.#mount();
  }

  #mount() {
    if (this.body) this.root.remove(this.body);
    const tpl = this.assets?.mannequins?.classic;
    this.body = tpl ? tpl.clone(true) : buildMannequin({ finish: this.finish, segments: this.segs });
    if (tpl) retexture(this.body, null, this.finish);
    this.rig = indexRig(this.body);
    this.root.add(this.body);
  }

  remount() {
    const look = this.look;
    this.clear();
    this.#mount();
    if (look) this.dress(look);
  }

  clear() {
    for (const o of this.attached) {
      o.parent?.remove(o);
      o.traverse(c => { if (c.isMesh && !this.#isTemplate(c)) c.geometry?.dispose(); });
    }
    this.attached = [];
  }
  #isTemplate(mesh) { return mesh.userData.fromGlb; }

  dress(look) {
    this.clear();
    this.look = { ...look };
    const rest = PIVOTS.map(p => [this.rig[p], this.rig[p].rotation.x]);
    for (const [p] of rest) p.rotation.x = 0;
    const fit = FIT[look.fit] || FIT.tailored;
    const matsFor = slotMaterials(look);
    for (const slot of ['bottoms', 'base', 'outerwear', 'footwear', 'accessory']) {
      const id = look[slot];
      const def = GARMENT[id];
      if (!def?.shape) continue;
      let piece;
      if (this.assets?.garments?.[id]) {
        piece = this.assets.garments[id].clone(true);
        piece.traverse(c => { if (c.isMesh) c.userData.fromGlb = true; });
        retexture(piece, matsFor(slot), this.finish);
      } else {
        piece = buildGarment(id, look, { segs: this.segs });
      }
      const anchorName = def.anchor || this.assets?.manifest?.garments?.[id]?.anchor || SLOT_ANCHOR[slot];
      const anchor = this.rig[anchorName] || this.rig.anchor_torso;
      if (['base', 'outerwear', 'bottoms'].includes(slot)) {
        const s = fit.scale;
        const k = slot === 'base' && GARMENT[look.outerwear]?.shape ? Math.min(1.08, s[0]) : s[0];
        piece.scale.set(k, slot === 'bottoms' ? 1 : s[1], slot === 'base' && k !== s[0] ? k : s[2]);
      }
      piece.userData.slot = slot;
      anchor.add(piece);
      this.attached.push(piece);
      this.root.updateMatrixWorld(true);
      const sides = [];
      piece.traverse(o => { if (o !== piece && SIDE.test(o.name)) sides.push(o); });
      for (const o of sides) {
        const m = o.name.match(SIDE);
        const kind = m[1] || m[3], side = m[2] || m[4];
        const target = this.rig[`${SIDE_ANCHOR[kind]}_${side}`];
        if (!target) continue;
        target.attach(o);
        o.userData.slot = slot;
        this.attached.push(o);
      }
    }
    for (const [p, x] of rest) p.rotation.x = x;
    const bottom = GARMENT[look.bottoms]?.shape;
    this.walkAmp = bottom?.kind === 'skirt' && bottom.flare < 1.05 ? 0.16 : bottom?.dome ? 0.2 : 0.34;
    return this;
  }

  /* Walk cycle: phase in radians, amount 0 (still) … 1 (full stride). */
  pose(phase, amount = 1) {
    const a = this.walkAmp * amount, s = Math.sin(phase);
    const r = this.rig;
    r.pivot_leg_L.rotation.x = s * a;
    r.pivot_leg_R.rotation.x = -s * a;
    r.pivot_arm_L.rotation.x = -s * a * 0.55;
    r.pivot_arm_R.rotation.x = s * a * 0.55;
    this.body.position.y = Math.abs(Math.cos(phase)) * 0.018 * amount;
    this.body.rotation.y = s * 0.04 * amount;
  }

  /* World-space point of an anchor, for cameras. */
  anchorWorld(name, out = new T.Vector3()) {
    return (this.rig[name] || this.root).getWorldPosition(out);
  }

  dispose() {
    this.clear();
    this.root.parent?.remove(this.root);
  }
}
