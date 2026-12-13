/* Pocket Tails: a pet made from the Blender model (models/dog.glb, cat.glb). Same interface as ProcPet (procpet.js): play(), update(), setLook(),
   setExpr(), setWear(), jointWorld(). The Blender export keeps Blender's Z-up axes inside the skeleton, so attachments are mounted with a +90 degree
   turn about x and offsets converted with G(x,y,z) = (x,-z,y). */
import { THREE, coatMaterial, outlineMaterial, setCoat, toon } from './gfx.js';
import { SkeletonUtils } from './loaders.js';
import { CLIP_META, SPEC } from './procpet.js';

const Gv = (p) => new THREE.Vector3(p[0], -p[2], p[1]);

export class GlbPet {
  constructor(species, gltf) {
    this.species = species; this.isProc = false;
    this.root = new THREE.Group(); this.root.name = 'pet';
    this.model = SkeletonUtils.clone(gltf.scene); this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {};
    for (const clip of gltf.animations) {
      const a = this.mixer.clipAction(clip); const meta = CLIP_META[clip.name] || {};
      if (meta.loop) a.setLoop(THREE.LoopRepeat, Infinity); else { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[clip.name] = a;
    }
    this.coatMat = coatMaterial({ base: '#ffffff', patch: '#cccccc', cream: '#ffffff' }, 0);
    this.outMat = outlineMaterial();
    this.faceMat = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: this.coatMat.gradientMap });
    this.body = null; this.face = null; this.bones = {};
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) { o.frustumCulled = false; if (o.name.startsWith('Body')) this.body = o; else this.face = o; }
    });
    this.body.material = this.coatMat; this.face.material = this.faceMat;
    for (const m of [this.body, this.face]) {                       // outline: the same skinned geometry again, fattened and drawn from behind
      const out = new THREE.SkinnedMesh(m.geometry, this.outMat); out.bind(m.skeleton, m.bindMatrix); out.frustumCulled = false;
      out.morphTargetInfluences = m.morphTargetInfluences; out.morphTargetDictionary = m.morphTargetDictionary; m.parent.add(out); m.userData.outline = out;
    }
    this.bd = this.body.morphTargetDictionary; this.fd = this.face.morphTargetDictionary;
    this.cur = 'idle'; this.prevAction = null; this.finished = false; this.speed = 1; this.size = 1;
    this.expr = { blink: 0, happy: 0, mouth: 0, eyesClosed: 0 }; this.morphs = {};
    this.attach = { hat: this.mount('head', SPEC[species].hat, SPEC[species].pivot.head), face: this.mount('head', SPEC[species].hat, SPEC[species].pivot.head), collar: this.mount('neck', SPEC[species].collar, SPEC[species].pivot.neck) };
    this.collarR = SPEC[species].collar[3];
    this.mixer.addEventListener('finished', (e) => { if (this.actions[this.cur] === e.action) this.finished = true; });
    this.play('idle', { fade: 0 }); this.mixer.update(Math.random() * 3);
  }
  mount(bone, at, pivot) {
    const g = new THREE.Group(); g.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const holder = new THREE.Group(); holder.position.copy(Gv([at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2]])); holder.add(g);
    this.bones[bone].add(holder); return g;
  }
  setLook({ coat, pattern, morph, size = 1 }) { setCoat(this.coatMat, coat, pattern); this.setMorphs(morph); this.root.scale.setScalar(size); this.size = size; }
  setMorphs(m) {
    this.morphs = { ...this.morphs, ...m };
    const { snout, drop, chonk, fluff, tall, curl } = this.morphs;
    const set = (dict, inf, name, v) => { if (dict[name] !== undefined) inf[dict[name]] = v; };
    const bi = this.body.morphTargetInfluences, fi = this.face.morphTargetInfluences;
    set(this.bd, bi, 'SnoutLong', Math.max(0, (snout - 0.5) * 2)); set(this.bd, bi, 'SnoutShort', Math.max(0, (0.5 - snout) * 2));
    set(this.bd, bi, 'EarDrop', drop >= 0.5 ? 1 : 0); set(this.bd, bi, 'Chonk', Math.max(0, chonk)); set(this.bd, bi, 'Slim', Math.max(0, -chonk));
    set(this.bd, bi, 'Fluff', fluff); set(this.bd, bi, 'Tall', Math.max(0, tall)); set(this.bd, bi, 'Short', Math.max(0, -tall)); set(this.bd, bi, 'Curl', curl);
    set(this.fd, fi, 'SnoutLong', Math.max(0, (snout - 0.5) * 2)); set(this.fd, fi, 'SnoutShort', Math.max(0, (0.5 - snout) * 2));
    set(this.fd, fi, 'Tall', Math.max(0, tall)); set(this.fd, fi, 'Short', Math.max(0, -tall));
  }
  setWear(slot, node) { const g = this.attach[slot]; while (g.children.length) g.remove(g.children[0]); if (node) g.add(node); }
  setExpr(k, v) { this.expr[k] = v; }
  clipLoops(name) { return !!(CLIP_META[name] && CLIP_META[name].loop); }
  play(name, { fade = 0.18, restart = false } = {}) {
    if (!this.actions[name]) name = 'idle';
    if (name === this.cur && !restart && this.actions[name].isRunning()) return;
    const next = this.actions[name], prev = this.actions[this.cur];
    next.reset(); next.setEffectiveTimeScale(1); next.setEffectiveWeight(1); next.play();
    if (prev && prev !== next && fade > 0) next.crossFadeFrom(prev, fade, false); else if (prev && prev !== next) prev.stop();
    this.cur = name; this.finished = false;
  }
  get clipDone() { return this.finished; }
  update(dt) {
    this.mixer.timeScale = this.speed; this.mixer.update(dt);
    const ex = this.expr, fi = this.face.morphTargetInfluences, closed = Math.max(ex.blink, ex.eyesClosed);
    if (this.fd.Blink !== undefined) fi[this.fd.Blink] = Math.min(1, closed);
    if (this.fd.Happy !== undefined) fi[this.fd.Happy] = Math.min(1, ex.happy) * (1 - closed * 0.8);
    if (this.fd.Mouth !== undefined) fi[this.fd.Mouth] = Math.min(1, Math.max(ex.mouth, ex.happy * 0.35));
  }
  jointWorld(name, out) { const b = this.bones[name] || this.bones.body; return b.getWorldPosition(out); }
}
