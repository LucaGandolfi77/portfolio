/**
 * The models of the game, turned into ready-to-place objects:
 *  - people (blender/build_people.py): the CC0 base bodies and animations of
 *    Quaternius, dressed and lightened in Blender; two skeletons (men and
 *    women) and one file of clips, retargeted here to each skeleton;
 *  - vehicles, props and interiors (blender/build_assets.py).
 */
import {
  AnimationMixer, LoopOnce, MeshLambertMaterial, Vector3, DoubleSide, cloneSkinned,
  DataTexture, RGBAFormat, NearestFilter, SRGBColorSpace, Quaternion, Sphere,
  AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack,
} from '../vendor/three.js';
import { loadGLB } from './world.js';
import { rng } from './logic.js';

const lambert = (m) => {
  const l = new MeshLambertMaterial({ color: m.color, name: m.name, map: m.map || null });
  if (m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b)) {
    l.emissive.copy(m.emissive);
    l.emissiveIntensity = Math.max(1, m.emissiveIntensity || 1);
  }
  return l;
};
function toLambert(root, doubleSided = false) {
  const cache = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (m) => {
      if (!cache.has(m)) {
        const l = lambert(m);
        if (doubleSided) l.side = DoubleSide;
        cache.set(m, l);
      }
      return cache.get(m);
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    o.castShadow = true;
    o.receiveShadow = true;
  });
}

/* Clothes of the townsfolk: each passer-by gets one of these palettes. */
const TOPS = ['#c0392b', '#2e86c1', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#d35400', '#7f8c8d', '#f4f1ea', '#2c3e50', '#e84393', '#b8e994', '#6a89cc', '#f8c291'];
const BOTTOMS = ['#2c3e50', '#34495e', '#3d3d3d', '#5d4e37', '#1e3799', '#6d6875', '#b2bec3', '#2d3436'];
const HAIR = ['#2b1d14', '#4a3020', '#7b5a3a', '#c9a227', '#141214', '#b9b6b1', '#e3e0da', '#8a3b23'];
const SKIN = ['#f1c7a5', '#e0ac85', '#c98e66', '#9c6644', '#6f4630'];
const SHOES = ['#2b2b2e', '#f2f0ea', '#6b3f22', '#1f3a5f', '#a8322f'];
export const NPC_KINDS = ['npc_uomo', 'npc_uomo_barba', 'npc_uomo_cappello', 'npc_donna', 'npc_donna_gonna', 'npc_donna_caschetto', 'npc_ragazzo'];
/* The 16 colours of a person (blender/build_people.py, SLOTS). */
const SLOTS = ['skin', 'top', 'bottom', 'shoes', 'hair', 'accent', 'eyes', 'white', 'extra', 'extra2', 'hat', 'belt', 'lips'];
/** Natural speed (m/s) of the walking and running clips: the feet do not slide. */
export const GAIT = { walk: 1.21, run: 3.97 };
const HEAD = new Sphere(new Vector3(0, 0.95, 0), 1.25);

function paletteTexture(hexes) {
  const data = new Uint8Array(16 * 4);
  hexes.forEach((h, i) => {
    const v = parseInt(String(h).replace('#', ''), 16) || 0;
    data.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, 255], i * 4);
  });
  const t = new DataTexture(data, 16, 1, RGBAFormat);
  t.colorSpace = SRGBColorSpace;
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/**
 * Library clips -> clips for a body whose rest pose differs a little: each
 * bone gets the rotation it has *relative to the T-pose* of the library,
 * applied to its own T-pose (b = X * a * Y, two constant quaternions per
 * bone), and the pelvis moves in proportion to the height of the hips.
 */
function retarget(clips, from, to) {
  const rest = (scene) => {
    scene.updateMatrixWorld(true);
    const m = new Map();
    scene.traverse((o) => { if (o.isBone) m.set(o.name, { o, w: o.getWorldQuaternion(new Quaternion()) }); });
    return m;
  };
  const A = rest(from), B = rest(to);
  const parentW = (map, b) => (b.o.parent ? b.o.parent.getWorldQuaternion(new Quaternion()) : new Quaternion());
  const fix = new Map();
  for (const [name, b] of B) {
    const a = A.get(name);
    if (!a) continue;
    const X = parentW(B, b).invert().multiply(parentW(A, a));
    const Y = a.w.clone().invert().multiply(b.w);
    fix.set(name, { X, Y });
  }
  const hipA = A.get('pelvis')?.o.getWorldPosition(new Vector3()).y || 1;
  const hipB = B.get('pelvis')?.o.getWorldPosition(new Vector3()).y || 1;
  const k = hipB / hipA;
  const q = new Quaternion();
  return clips.map((clip) => {
    const tracks = [];
    for (const t of clip.tracks) {
      const [bone, prop] = t.name.split('.');
      const f = fix.get(bone);
      if (!f) continue;
      if (prop === 'quaternion') {
        const v = Float32Array.from(t.values);
        for (let i = 0; i < v.length; i += 4) {
          q.fromArray(v, i);
          q.premultiply(f.X).multiply(f.Y).toArray(v, i);
        }
        tracks.push(new QuaternionKeyframeTrack(t.name, t.times, v));
      } else if (prop === 'position' && bone === 'pelvis') {
        tracks.push(new VectorKeyframeTrack(t.name, t.times, t.values.map((x) => x * k)));
      }
    }
    return new AnimationClip(clip.name, clip.duration, tracks);
  });
}

export class Assets {
  async load(progress) {
    const parts = await Promise.all([
      loadGLB('models/personaggi-uomini.glb', progress?.('personaggi')),
      loadGLB('models/personaggi-donne.glb'),
      loadGLB('models/animazioni.glb'),
      loadGLB('models/veicoli.glb', progress?.('veicoli')),
      loadGLB('models/interni.glb', progress?.('interni')),
    ]);
    const [men, women, anims] = parts;
    [this.things, this.rooms] = parts.slice(3);
    toLambert(this.things.scene, true);
    toLambert(this.rooms.scene, true);
    // who is in which file, and the clips fitted to each skeleton
    this.bodies = new Map();
    this.clipsOf = new Map();
    for (const f of [men, women]) {
      const clips = Object.fromEntries(retarget(anims.animations, anims.scene, f.scene).map((a) => [a.name, a]));
      f.scene.traverse((o) => {
        if (o.isSkinnedMesh && o.name.startsWith('char_')) {
          const who = o.name.slice(5);
          this.bodies.set(who, f.scene);
          this.clipsOf.set(who, clips);
          o.userData.palette = o.userData.palette || [];
        }
      });
    }
    this.mats = new Map();
    this.templates = new Map();
    this.palettes = new Map();
    this.index(this.things.scene, 'veh_', (this.vehicles = {}));
    this.index(this.things.scene, 'prop_', (this.props = {}));
    this.index(this.rooms.scene, 'int_', (this.interiors = {}));
  }
  index(scene, prefix, into) {
    for (const o of scene.children) if (o.name.startsWith(prefix)) into[o.name.slice(prefix.length)] = o;
  }

  /* --------------------------------------------------------------- people */
  /** One material per palette: one draw call per person. */
  material(key, hexes) {
    if (!this.mats.has(key)) {
      this.mats.set(key, new MeshLambertMaterial({ map: paletteTexture(hexes), name: 'pal_' + key }));
    }
    return this.mats.get(key);
  }
  template(who) {
    if (this.templates.has(who)) return this.templates.get(who);
    const src = this.bodies.get(who) || this.bodies.get('npc_uomo');
    const t = cloneSkinned(src);
    // keep only this character's mesh, on its own skeleton
    const drop = [];
    t.traverse((o) => { if (o.isMesh && o.name !== 'char_' + who) drop.push(o); });
    for (const o of drop) o.parent.remove(o);
    t.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.castShadow = true;
      o.receiveShadow = false;
      // a generous fixed sphere: people out of the camera are not drawn
      o.boundingSphere = HEAD.clone();
      o.frustumCulled = true;
      o.material = this.material(who, o.userData.palette);
    });
    this.templates.set(who, t);
    return t;
  }
  /** One of 40 clothing palettes for the passers-by, made once and shared. */
  palette(k) {
    if (this.palettes.has(k)) return this.palettes.get(k);
    const r = rng(k * 7919 + 13);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const p = { skin: pick(SKIN), top: pick(TOPS), bottom: pick(BOTTOMS), hair: pick(HAIR), shoes: pick(SHOES), accent: pick(TOPS) };
    this.palettes.set(k, p);
    return p;
  }
  /**
   * A person ready to place: { root, play(name), update(dt) }. who is one of the
   * characters (nico, rina, …) or an npc_* body; seed picks the clothes.
   */
  person(who, seed = 0) {
    const root = cloneSkinned(this.template(who));
    if (who.startsWith('npc_')) {
      const k = seed % 40;
      root.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const pal = this.palette(k);
        const base = o.userData.palette;
        o.material = this.material('npc' + k, SLOTS.map((n, i) => pal[n] || base[i] || '#808080'));
      });
    }
    const clips = this.clipsOf.get(who) || this.clipsOf.get('npc_uomo');
    const mixer = new AnimationMixer(root);
    const actions = {};
    let current = null;
    const P = {
      root, mixer, who, anim: '',
      play: (name, fade = 0.25, speed = 1) => {
        if (P.anim === name) { if (current) current.timeScale = speed; return; }
        const clip = clips[name];
        if (!clip) return;
        const a = actions[name] || (actions[name] = mixer.clipAction(clip));
        a.reset().setEffectiveWeight(1).fadeIn(fade).play();
        a.timeScale = speed;
        if (current && current !== a) current.fadeOut(fade);
        current = a;
        P.anim = name;
      },
      once: (name) => {
        if (!clips[name]) return;
        const a = mixer.clipAction(clips[name]);
        a.setLoop(LoopOnce, 1);
        a.reset().play();
      },
      update: (dt) => mixer.update(dt),
    };
    P.play('idle', 0);
    return P;
  }

  /* --------------------------------------------------------------- vehicles */
  vehicle(id, paint) {
    const src = this.vehicles[id];
    const root = src.clone(true);
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.updateMatrix();
    const wheels = [];
    let prop = null, seat = new Vector3(0, 0.6, 0);
    root.traverse((o) => {
      const n = o.name.split('__')[1] || '';
      if (n.startsWith('wheel')) wheels.push({ o, front: n.endsWith('fl') || n.endsWith('fr'), r: o.position.y });
      if (n === 'prop') prop = o;
      if (n === 'seat') seat = o.position.clone();
      if (o.isMesh && paint) {
        o.material = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
          if (!m.name.startsWith('vernice')) return m;
          const c = m.clone();
          c.color.set(paint);
          return c;
        });
        if (o.material.length === 1) o.material = o.material[0];
      }
    });
    // the lights: switched on at night by the game
    const lamps = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      list.forEach((m, i) => {
        if (m.name === 'fari' || m.name === 'stop' || m.name.startsWith('lampeggiante')) {
          const c = m.clone();
          if (Array.isArray(o.material)) o.material[i] = c; else o.material = c;
          lamps.push(c);
        }
      });
    });
    return { root, wheels, prop, seat, lamps, meta: { ...src.userData } };
  }

  prop(id) {
    const r = this.props[id].clone(true);
    r.position.set(0, 0, 0);
    r.rotation.set(0, 0, 0);
    return r;
  }

  /* --------------------------------------------------------------- interiors */
  interior(id) {
    const src = this.interiors[id];
    const root = src.clone(true);
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const info = { root, id, meta: { ...src.userData }, colliders: [], acts: [], npcs: [], lamps: [], spawn: null, exit: null, car: null };
    root.traverse((o) => {
      const [, n = ''] = o.name.split('__');
      const d = o.userData;
      const p = o.getWorldPosition(new Vector3());
      if (n === 'spawn') info.spawn = { pos: p, yaw: o.rotation.y };
      else if (n === 'exit') info.exit = { pos: p, r: d.radius || 0.9 };
      else if (n.startsWith('col_')) info.colliders.push({ x: p.x, z: p.z, hx: d.hx, hz: d.hy });
      else if (n.startsWith('act_')) info.acts.push({ act: d.act, label: d.label, pos: p });
      else if (n.startsWith('npc_')) info.npcs.push({ who: d.who, anim: d.anim, role: d.role, pos: p, yaw: o.rotation.y });
      else if (n.startsWith('lamp_')) info.lamps.push({ pos: p, color: d.color, power: d.power || 1 });
      else if (n === 'auto') info.car = { pos: p };
    });
    return info;
  }
}
