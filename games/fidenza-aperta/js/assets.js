/**
 * The Blender models of the game (blender/build_assets.py): people with their
 * shared skeleton and animations, vehicles and props, and the interiors.
 * This module turns them into ready-to-place objects.
 */
import {
  AnimationMixer, LoopOnce, MeshLambertMaterial, Color, Vector3, DoubleSide, cloneSkinned,
} from '../vendor/three.js';
import { loadGLB } from './world.js';
import { rng } from './logic.js';

const lambert = (m) => {
  const l = new MeshLambertMaterial({ color: m.color, name: m.name });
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

export class Assets {
  async load(progress) {
    const parts = await Promise.all([
      loadGLB('models/personaggi.glb', progress?.('personaggi')),
      loadGLB('models/veicoli.glb', progress?.('veicoli')),
      loadGLB('models/interni.glb', progress?.('interni')),
    ]);
    [this.people, this.things, this.rooms] = parts;
    toLambert(this.people.scene);
    toLambert(this.things.scene, true);
    toLambert(this.rooms.scene, true);
    this.clips = Object.fromEntries(this.people.animations.map((a) => [a.name, a]));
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
  template(who) {
    if (this.templates.has(who)) return this.templates.get(who);
    const t = cloneSkinned(this.people.scene);
    // a character is one mesh in Blender, but one primitive per material in
    // the file: keep every skinned mesh under the node named char_<who>
    const mine = (o) => { for (let p = o; p; p = p.parent) if (p.name === 'char_' + who) return true; return false; };
    const drop = [];
    t.traverse((o) => { if (o.isSkinnedMesh && !mine(o)) drop.push(o); });
    for (const o of drop) o.parent.remove(o);
    t.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; } });
    this.templates.set(who, t);
    return t;
  }
  /** One of 40 clothing palettes for the passers-by, made once and shared. */
  palette(k) {
    if (this.palettes.has(k)) return this.palettes.get(k);
    const r = rng(k * 7919 + 13);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const p = {
      npc_skin: pick(SKIN), npc_top: pick(TOPS), npc_bottom: pick(BOTTOMS), npc_hair: pick(HAIR),
      npc_shoes: pick(SHOES), npc_accent: pick(TOPS),
    };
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
      const pal = this.palette(seed % 40);
      const mats = this.npcMats || (this.npcMats = new Map());
      root.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        o.material = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
          if (!pal[m.name]) return m;
          const k = `${seed % 40}:${m.name}`;
          if (!mats.has(k)) { const c = m.clone(); c.color.set(pal[m.name]); mats.set(k, c); }
          return mats.get(k);
        });
        if (o.material.length === 1) o.material = o.material[0];
      });
    }
    const mixer = new AnimationMixer(root);
    const actions = {};
    let current = null;
    const P = {
      root, mixer, who, anim: '',
      play: (name, fade = 0.25, speed = 1) => {
        if (P.anim === name) { if (current) current.timeScale = speed; return; }
        const clip = this.clips[name];
        if (!clip) return;
        const a = actions[name] || (actions[name] = mixer.clipAction(clip));
        a.reset().setEffectiveWeight(1).fadeIn(fade).play();
        a.timeScale = speed;
        if (current && current !== a) current.fadeOut(fade);
        current = a;
        P.anim = name;
      },
      once: (name) => {
        const a = mixer.clipAction(this.clips[name]);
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
