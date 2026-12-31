/** Models, clips, gear and places: loaded once, thrown away with the place that needed them. Clips are cut at the waist. */
import * as T from '../../vendor/three.js';
import { actorMaterial, roomMaterial, envU, G } from './shading.js';
const loader = new T.GLTFLoader(); loader.setMeshoptDecoder(T.MeshoptDecoder);
export const RIG = { mastino: 'mastino', corvo: 'corvo', ammiraglio: 'ammiraglio', generale: 'generale', matrioska: 'matrioska', ambulante: 'ambulante' };
const UP = /^(spine|chest|neck|head|clav|arm|fore|hand|grip)/;
export class Library {
  constructor(base) { this.base = base; this.cache = new Map(); this.clips = {}; this.body = {}; this.gear = null; }
  get(url, fn) { if (!this.cache.has(url)) this.cache.set(url, loader.loadAsync(this.base + url).then(fn).catch((e) => { this.cache.delete(url); throw e; })); return this.cache.get(url); }
  async actor(name) {
    const rig = RIG[name] || 'human'; const [b, c] = await Promise.all([this.get(`assets/models/c_${name}.glb`, (g) => g.scene), this.get(`assets/models/a_${rig}.glb`, (g) => { const o = {}; for (const a of g.animations) { const up = a.tracks.filter((t) => UP.test(t.name)), lo = a.tracks.filter((t) => !UP.test(t.name)); o[a.name] = { dur: a.duration, up: new T.AnimationClip(`${a.name}.u`, a.duration, up), lo: new T.AnimationClip(`${a.name}.l`, a.duration, lo) }; } return o; })]); this.body[name] = b; this.clips[rig] = c;
  }
  async loadGear() { this.gear ??= await this.get('assets/models/gear.glb', (g) => { const o = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((m) => { if (!m.isMesh) return; let n = m; while (n && !/^g_/.test(n.name)) n = n.parent; m.geometry.applyMatrix4(m.matrixWorld); m.geometry.computeBoundingSphere(); o[n.name.slice(2)] = m.geometry; }); return o; }); return this.gear; }
}
const inv = new T.Matrix4(), v1 = new T.Vector3();
/** One figure. Two layers (legs, arms), each a cross-fade between clips; `scrub` puts a clip at an exact moment. */
export class Actor {
  constructor(lib, name, { scale = 1, env } = {}) {
    this.name = name; this.root = new T.Group(); this.body = T.cloneSkinned(lib.body[name]); this.body.scale.setScalar(scale); this.root.add(this.body); this.mat = actorMaterial(env); this.u = this.mat.uniforms; this.bones = {}; this.lib = lib; this.held = {};
    this.body.traverse((o) => { if (o.isBone) this.bones[o.name.replace(/[^a-zA-Z0-9]/g, '')] = o; if (o.isSkinnedMesh) { o.material = this.mat; o.frustumCulled = false; this.mesh = o; } }); this.mixer = new T.AnimationMixer(this.body); this.clips = lib.clips[RIG[name] || 'human']; this.L = { up: { cur: null, acts: {} }, lo: { cur: null, acts: {} } };
  }
  has(n) { return !!this.clips[n]; }
  set(layer, name, { fade = .14, speed = 1, loop = true, at = null, from = 0 } = {}) { const l = this.L[layer], c = this.clips[name] || this.clips.idle; let q = l.acts[name]; if (!q) { const a = this.mixer.clipAction(c[layer]); a.play(); a.paused = true; a.setEffectiveWeight(0); q = l.acts[name] = { a, w: 0, t: 0, dur: c.dur }; } if (l.cur !== name) { l.cur = name; l.fade = fade; if (at == null) q.t = from; } q.speed = speed; q.loop = loop; q.at = at; if (at != null) q.t = at; }
  play(name, o) { this.set('up', name, o); this.set('lo', name, o); }
  update(dt) {
    for (const l of [this.L.up, this.L.lo]) { let sum = 0; for (const [k, q] of Object.entries(l.acts)) { const on = k === l.cur, r = dt / Math.max(.001, l.fade || .15); q.w = on ? Math.min(1, q.w + r) : Math.max(0, q.w - r); if (q.at == null && (on || q.w > 0)) q.t += dt * q.speed; sum += q.w; } for (const q of Object.values(l.acts)) { q.a.time = q.loop && q.at == null ? ((q.t % q.dur) + q.dur) % q.dur : Math.max(0, Math.min(q.dur - 1e-3, q.t)); q.a.setEffectiveWeight(sum ? q.w / sum : 0); } } this.mixer.update(0);
  }
  hold(side, prop) { if (this.held[side]?.prop === prop) return; this.held[side]?.mesh.removeFromParent(); delete this.held[side]; const geo = prop && this.lib.gear[prop]; if (!geo) return; const bone = this.bones[`grip${side}`], sk = this.mesh.skeleton, i = sk.bones.indexOf(bone), mesh = new T.Mesh(geo, this.mat); inv.copy(sk.boneInverses[i]).invert(); v1.setFromMatrixPosition(inv); mesh.matrixAutoUpdate = false; mesh.matrix.copy(sk.boneInverses[i]).multiply(new T.Matrix4().makeTranslation(v1.x, v1.y, v1.z)); mesh.frustumCulled = false; bone.add(mesh); this.held[side] = { prop, mesh }; }
  tip(side, len, out) { const m = this.held[side]?.mesh; if (!m) return out.copy(this.root.position).setY(1.3); return out.set(0, len, .05).applyMatrix4(m.matrixWorld); }
  at(bone, out) { const b = this.bones[bone]; return b ? out.setFromMatrixPosition(b.matrixWorld) : out.copy(this.root.position).setY(1.2); }
  dispose() { this.root.removeFromParent(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
const tex = (url) => new Promise((ok, no) => new T.TextureLoader().load(url, (t) => { t.colorSpace = T.NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; ok(t); }, undefined, no));
/** a room with its light, its lamps and what its brass reflects */
export async function loadPlace(lib, place, engine) {
  const b = `${lib.base}assets/places/${place.id}`; const n = place.zones.length; const [g, light, info, ...envs] = await Promise.all([loader.loadAsync(`${b}.glb`), tex(`${b}_light.webp`), fetch(`${b}.json`).then((r) => r.json()), ...Array.from({ length: n }, (_, i) => tex(`${b}_env${i}.webp`))]);
  light.anisotropy = 2; for (const e of envs) { e.wrapS = T.RepeatWrapping; e.flipY = true; e.needsUpdate = true; } const root = new T.Group(), zones = place.zones.map(() => new T.Group()), spin = {}; g.scene.updateMatrixWorld(true); const meshes = []; g.scene.traverse((m) => { if (m.isMesh) meshes.push(m); });
  const env = place.zones.map((z, i) => { const u = envU(); u.uEnv.value = envs[i]; u.uEnvAt.value.set((z.x0 + z.x1) / 2, 2.2, (z.z0 + z.z1) / 2, Math.max(z.x1 - z.x0, z.z1 - z.z0) / 2 + .6); return u; }), floors = place.zones.map(() => []), mats = [];
  for (const m of meshes) { let nm = m, id = ''; while (nm) { if (/^(f|w)_\d|^bg\d/.test(nm.name) || info.spin.some((s) => s[0] === nm.name)) { id = nm.name; break; } nm = nm.parent; } const sp = info.spin.find((s) => s[0] === id), far = /^(bg|mv)/.test(id), i = sp ? sp[6] ?? n - 1 : +id.slice(2, 3) || 0, into = far && place.id === 'treno' ? root : zones[i]; const mt = roomMaterial(env[i], light, far ? { uCut: { value: 1e4 } } : {}); mats.push(mt); const q = new T.Mesh(m.geometry, mt); q.applyMatrix4(m.matrixWorld); if (sp) { const h = new T.Group(); h.position.set(sp[1], sp[2], sp[3]); q.position.x -= sp[1]; q.position.y -= sp[2]; q.position.z -= sp[3]; h.add(q); h.userData.spin = sp; h.userData.t = 0; spin[id] = h; into.add(h); } else into.add(q); if (id[0] === 'f') floors[i].push(q); }
  if (spin.mv0) { spin.mv0.userData.spin[7] = 0; spin.mv1.userData.spin[7] = 1; const h = spin.mv0.clone(); h.userData = { spin: [...spin.mv0.userData.spin], t: 0 }; h.userData.spin[7] = 2; root.add(h); spin.mv2 = h; }   // the forest: three tiles, two of them the same
  zones.forEach((z) => root.add(z)); engine.scene.add(root);
  return { root, zones, floors, env, info, spin, mats, light, dispose() { root.removeFromParent(); for (const m of meshes) m.geometry.dispose(); mats.forEach((m) => m.dispose()); light.dispose(); envs.forEach((e) => e.dispose()); } };
}
export { G };
