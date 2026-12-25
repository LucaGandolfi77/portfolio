/* Loads creatures, clip libraries and the box of props, once each, and animates characters. */
import * as T from '../../vendor/three.js';
import { makeMaterial } from './materials.js';

const loader = new T.GLTFLoader();
loader.setMeshoptDecoder(T.MeshoptDecoder);

/* which skeleton each creature wears (four-legged rigs differ only in size) */
export const RIG = { croc: 'croc', maga: 'maga', herald: 'herald', ammit: 'ammit', cobra: 'cobra', broodling: 'cobra', serpent_gate: 'cobra', apep: 'apep', scorpion: 'scorpion', ba: 'ba', behemoth: 'cat' };
export const rigOf = m => RIG[m] || 'human';

export function createLibrary(base) {
  const cache = new Map();
  const get = (key, url, fn) => {
    if (!cache.has(key)) cache.set(key, loader.loadAsync(base + url).then(fn).catch(e => { cache.delete(key); throw e; }));
    return cache.get(key);
  };
  const L = {
    props: null, creatures: {}, clips: {},
    async loadProps() {
      L.props ??= await get('props', 'assets/models/props.glb', g => {
        const out = {};
        g.scene.updateMatrixWorld(true);
        g.scene.traverse(o => { if (!o.isMesh) return; let n = o; while (n && !/^[pw]_/.test(n.name)) n = n.parent; const geo = o.geometry; geo.applyMatrix4(o.matrixWorld); geo.computeBoundingSphere(); geo.computeBoundingBox(); out[n.name.replace(/^p_/, '')] = geo; });
        return out;
      });
      return L.props;
    },
    async creature(name) {
      const rig = rigOf(name);
      const [c, k] = await Promise.all([
        get(`c_${name}`, `assets/models/c_${name}.glb`, g => g.scene),
        get(`a_${rig}`, `assets/models/a_${rig}.glb`, g => Object.fromEntries(g.animations.map(a => [a.name, a]))),
      ]);
      L.creatures[name] = c; L.clips[rig] = k;
      return c;
    },
    actor(name, o = {}) { return new Actor(L, name, o); },
    ready: name => !!L.creatures[name],
  };
  return L;
}

const inv = new T.Matrix4();
export class Actor {
  constructor(lib, name, { scale = 1, ghost = 0, tint = null, shadow = true } = {}) {
    this.name = name;
    this.root = new T.Group();
    this.body = T.cloneSkinned(lib.creatures[name]);
    this.root.add(this.body);
    this.body.scale.setScalar(scale);
    this.mat = makeMaterial('actor');
    this.u = this.mat.userData.u;
    this.u.uGhost.value = ghost;
    if (tint) this.u.uTint.value.set(tint);
    this.bones = {};
    this.body.traverse(o => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) { o.material = this.mat; o.castShadow = shadow; o.receiveShadow = false; o.frustumCulled = false; this.mesh = o; }
    });
    this.mixer = new T.AnimationMixer(this.body);
    this.clips = lib.clips[rigOf(name)];
    this.acts = {};
    this.cur = null; this.lib = lib; this.held = {};
  }
  act(name) {
    let a = this.acts[name];
    if (!a) {
      const c = this.clips[name] || this.clips.ready || Object.values(this.clips)[0];
      a = this.acts[name] = { a: this.mixer.clipAction(c.clone ? c : c), w: 0, t: 0, dur: c.duration, speed: 1, loop: true };
      if (Object.entries(this.acts).some(([k, q]) => k !== name && q.a === a.a)) a.a = this.mixer.clipAction(c.clone());
      a.a.play(); a.a.paused = true; a.a.setEffectiveWeight(0);
    }
    return a;
  }
  has(name) { return !!this.clips[name]; }
  /* keep a clip running; restart when it changes */
  play(name, { fade = 0.18, speed = 1, loop = true, from = 0 } = {}) {
    const q = this.act(name);
    if (this.cur !== name) { this.cur = name; this.fade = fade; q.t = from; }
    q.speed = speed; q.loop = loop; q.scrub = false;
  }
  /* put a clip at an exact moment: blows follow the simulation, not the clock */
  scrub(name, t, fade = 0.07) {
    const q = this.act(name);
    if (this.cur !== name) { this.cur = name; this.fade = fade; }
    q.t = t; q.scrub = true;
  }
  update(dt) {
    let sum = 0;
    for (const [k, q] of Object.entries(this.acts)) {
      const on = k === this.cur, r = dt / Math.max(0.001, this.fade || 0.15);
      q.w = on ? Math.min(1, q.w + r) : Math.max(0, q.w - r);
      if (!q.scrub && (on || q.w > 0)) q.t += dt * q.speed;
      sum += q.w;
    }
    for (const q of Object.values(this.acts)) {
      const t = q.loop && !q.scrub ? ((q.t % q.dur) + q.dur) % q.dur : Math.max(0, Math.min(q.dur - 1e-3, q.t));
      q.a.time = t; q.a.setEffectiveWeight(sum ? q.w / sum : 0);
    }
    this.mixer.update(0);
  }
  /* put a prop in a hand; the models are drawn round the closed fist in the rest pose */
  hold(side, prop) {
    if (this.held[side]?.prop === prop) return;
    if (this.held[side]) { this.held[side].mesh.removeFromParent(); delete this.held[side]; }
    if (!prop || !this.lib.props[prop]) return;
    const bone = this.bones[`grip${side}`], sk = this.mesh.skeleton, i = sk.bones.indexOf(bone);
    const mesh = new T.Mesh(this.lib.props[prop], this.mat);
    inv.copy(sk.boneInverses[i]).invert();
    const p = new T.Vector3().setFromMatrixPosition(inv);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(sk.boneInverses[i]).multiply(new T.Matrix4().makeTranslation(p.x, p.y, p.z));
    mesh.castShadow = true; mesh.frustumCulled = false;
    bone.add(mesh);
    this.held[side] = { prop, mesh };
  }
  bonePos(name, out) { const b = this.bones[name]; if (!b) return out.copy(this.root.position); return out.setFromMatrixPosition(b.matrixWorld); }
  dispose() { this.root.removeFromParent(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
