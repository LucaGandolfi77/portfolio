/* Procedural stand-ins for every model. P1 swaps them for Blender .glb files with the
   same footprint; until then (and whenever a .glb fails to load) these are used. */
import * as T from '../../vendor/three.js';
import { ENEMIES, ENEMY_TYPES } from '../data/islands.js';

let gradient = null;
export function toonGradient() {
  if (gradient) return gradient;
  gradient = new T.DataTexture(new Uint8Array([90, 160, 225, 255]), 4, 1, T.RedFormat);
  gradient.minFilter = gradient.magFilter = T.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}
export const toon = (color, extra = {}) => new T.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra });
export const vtoon = (extra = {}) => new T.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), ...extra });

const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3();
/* one coloured, transformed, non-indexed piece ready for merging */
function piece(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  m4.compose(v.set(...pos), q.setFromEuler(e.set(...rot)), sc.set(...scale));
  g.applyMatrix4(m4);
  const c = new T.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(arr, 3));
  return g;
}
const merge = parts => T.mergeGeometries(parts, false);
const sphere = (d = 10) => new T.SphereGeometry(1, d, Math.max(6, d - 3));
const cyl = (rt = 1, rb = 1, s = 8) => new T.CylinderGeometry(rt, rb, 1, s);
const cone = (s = 8) => new T.ConeGeometry(1, 1, s);

/* ---------- enemies (all face +Z, origin at the feet) ---------- */

function crab(shell = 0xe2552f, claw = 0xf07a3f, big = 1, spikes = false) {
  const P = [];
  P.push(piece(sphere(12), shell, [0, 0.32, 0], [0, 0, 0], [0.5, 0.26, 0.4]));
  P.push(piece(sphere(8), 0xf3b07a, [0, 0.24, 0.02], [0, 0, 0], [0.42, 0.14, 0.34]));
  for (const s of [-1, 1]) {
    P.push(piece(sphere(8), claw, [s * 0.45, 0.32, 0.32], [0, s * 0.4, 0], [0.16, 0.12, 0.2]));
    P.push(piece(sphere(6), claw, [s * 0.36, 0.3, 0.16], [0, 0, 0], [0.08, 0.06, 0.12]));
    P.push(piece(cyl(0.03, 0.03, 5), 0xf6e7c8, [s * 0.12, 0.55, 0.22], [0.3, 0, 0], [1, 0.18, 1]));
    P.push(piece(sphere(6), 0xffffff, [s * 0.12, 0.65, 0.25], [0, 0, 0], [0.07, 0.07, 0.07]));
    P.push(piece(sphere(5), 0x14121a, [s * 0.12, 0.66, 0.31], [0, 0, 0], [0.035, 0.035, 0.03]));
    for (let k = 0; k < 3; k++) {
      P.push(piece(cyl(0.035, 0.02, 4), claw, [s * 0.44, 0.15, -0.12 + k * 0.14], [0, 0, s * 1.0], [1, 0.32, 1]));
    }
  }
  if (spikes) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 4 - 0.5) * 1.6;
      P.push(piece(cone(5), 0xd9c9a3, [Math.sin(a) * 0.3, 0.55, -0.05 + Math.cos(a) * 0.05], [-0.3, 0, -a * 0.6], [0.06, 0.22, 0.06]));
    }
  }
  const g = merge(P);
  if (big !== 1) g.scale(big, big, big);
  return g;
}

function gull() {
  const P = [];
  P.push(piece(sphere(10), 0xf7f7f2, [0, 0, 0], [0, 0, 0], [0.2, 0.18, 0.34]));
  P.push(piece(sphere(8), 0xf7f7f2, [0, 0.1, 0.27], [0, 0, 0], [0.13, 0.13, 0.13]));
  P.push(piece(cone(6), 0xf2b134, [0, 0.08, 0.44], [Math.PI / 2, 0, 0], [0.05, 0.16, 0.05]));
  for (const s of [-1, 1]) {
    P.push(piece(new T.BoxGeometry(1, 1, 1), 0xb9c2cc, [s * 0.38, 0.06, 0], [0, 0, s * 0.18], [0.5, 0.035, 0.22]));
    P.push(piece(new T.BoxGeometry(1, 1, 1), 0x3b3f46, [s * 0.66, 0.11, -0.02], [0, 0, s * 0.18], [0.14, 0.03, 0.17]));
    P.push(piece(sphere(5), 0x14121a, [s * 0.07, 0.15, 0.37], [0, 0, 0], [0.025, 0.025, 0.025]));
  }
  P.push(piece(cone(4), 0xe8e8e0, [0, 0, -0.38], [-Math.PI / 2, 0, 0], [0.12, 0.14, 0.04]));
  return merge(P);
}

function jelly(scale = 1) {
  const P = [];
  const dome = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  P.push(piece(dome, 0xff8fc7, [0, 0.35, 0], [0, 0, 0], [0.5, 0.42, 0.5]));
  P.push(piece(sphere(8), 0xffd1ea, [0, 0.42, 0], [0, 0, 0], [0.26, 0.2, 0.26]));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    P.push(piece(cyl(0.04, 0.015, 4), 0xd65fa2, [Math.cos(a) * 0.3, 0.17, Math.sin(a) * 0.3], [0, 0, 0], [1, 0.34, 1]));
  }
  for (const s of [-1, 1]) P.push(piece(sphere(5), 0x2a1030, [s * 0.14, 0.52, 0.38], [0, 0, 0], [0.05, 0.06, 0.03]));
  const g = merge(P);
  if (scale !== 1) g.scale(scale, scale, scale);
  return g;
}

/* a plain coloured creature of the right size, for types without a hand-made stand-in */
function blob(def) {
  const r = def.radius;
  const P = [
    piece(sphere(10), def.color, [0, r * 0.85, 0], [0, 0, 0], [r * 0.85, r * 0.85, r * 0.8]),
    piece(sphere(8), def.color, [0, r * 1.75, 0], [0, 0, 0], [r * 0.5, r * 0.5, r * 0.5]),
  ];
  for (const s of [-1, 1]) P.push(piece(sphere(5), 0x14121a, [s * r * 0.18, r * 1.85, r * 0.45], [0, 0, 0], [r * 0.09, r * 0.11, r * 0.06]));
  return merge(P);
}

export function enemyGeometries() {
  const made = {
    crab: crab(),
    gull: gull(),
    jelly: jelly(1.05),
    jellet: jelly(0.55),
    brute: crab(0x5b3a8c, 0x7f55b8, 2.25, true),
  };
  return Object.fromEntries(ENEMY_TYPES.map(t => [t, made[t] || blob(ENEMIES[t])]));
}

/* ---------- the captain ---------- */

export function buildCaptain(c) {
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  const coat = toon(c.color), dark = toon(0x2a2433), skin = toon(0xf1c9a5), gold = toon(0xf2c14e), hair = toon(0x5a2d1c);
  const add = (geo, mat, pos, scale, rot = [0, 0, 0], parent = body) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot);
    parent.add(m);
    return m;
  };
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new T.Group();
    hip.position.set(s * 0.13, 0.42, 0);
    body.add(hip);
    add(cyl(0.08, 0.07), dark, [0, -0.18, 0], [1, 0.36, 1], [0, 0, 0], hip);
    add(sphere(8), toon(0x3a2418), [0, -0.37, 0.04], [0.1, 0.07, 0.15], [0, 0, 0], hip);
    legs.push(hip);
  }
  add(cyl(0.24, 0.3, 10), coat, [0, 0.62, 0], [1, 0.44, 1]);
  add(cyl(0.31, 0.31, 10), gold, [0, 0.45, 0], [1, 0.05, 1]);
  add(cyl(0.2, 0.24, 10), toon(0xf4efe1), [0, 0.78, 0.04], [0.9, 0.16, 0.8]);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new T.Group();
    sh.position.set(s * 0.3, 0.78, 0);
    body.add(sh);
    add(cyl(0.07, 0.06), coat, [0, -0.15, 0], [1, 0.3, 1], [0, 0, 0], sh);
    add(sphere(8), skin, [0, -0.32, 0], [0.08, 0.08, 0.08], [0, 0, 0], sh);
    arms.push(sh);
  }
  const head = new T.Group();
  head.position.set(0, 1.08, 0);
  body.add(head);
  add(sphere(14), skin, [0, 0, 0], [0.3, 0.29, 0.28], [0, 0, 0], head);
  add(sphere(12), hair, [0, 0.05, -0.05], [0.32, 0.3, 0.29], [0, 0, 0], head);
  add(sphere(8), hair, [0.0, -0.08, -0.32], [0.12, 0.2, 0.12], [0.5, 0, 0], head);
  for (const s of [-1, 1]) {
    add(sphere(8), toon(0xffffff), [s * 0.11, 0.0, 0.24], [0.075, 0.09, 0.04], [0, 0, 0], head);
    add(sphere(8), toon(0x2b3a67), [s * 0.11, -0.01, 0.27], [0.045, 0.06, 0.02], [0, 0, 0], head);
  }
  add(new T.BoxGeometry(1, 1, 1), dark, [0.14, 0.0, 0.27], [0.11, 0.02, 0.02], [0, 0, -0.4], head); // scar
  add(cyl(0.5, 0.5, 14), dark, [0, 0.24, 0], [0.42, 0.03, 0.4], [0, 0, 0], head); // brim
  add(cyl(0.6, 0.85, 10), toon(c.accent), [0, 0.36, 0], [0.24, 0.24, 0.22], [0, 0, 0], head);
  add(cyl(0.5, 0.5, 14), gold, [0, 0.26, 0], [0.4, 0.015, 0.38], [0, 0, 0], head);
  add(sphere(6), gold, [0, 0.38, 0.2], [0.05, 0.05, 0.02], [0, 0, 0], head); // badge
  root.userData = { body, legs, arms, head };
  return root;
}

export function buildAnchor() {
  const g = new T.Group();
  const iron = toon(0x4a5568), gold = toon(0xf2c14e);
  const shank = new T.Mesh(cyl(0.07, 0.07, 8), iron); shank.scale.set(1, 0.9, 1); shank.position.y = 0.45; g.add(shank);
  const ring = new T.Mesh(new T.TorusGeometry(0.13, 0.04, 6, 14), gold); ring.position.y = 0.95; g.add(ring);
  const stock = new T.Mesh(cyl(0.05, 0.05, 6), iron); stock.rotation.z = Math.PI / 2; stock.scale.set(1, 0.55, 1); stock.position.y = 0.78; g.add(stock);
  const arm = new T.Mesh(new T.TorusGeometry(0.34, 0.065, 6, 16, Math.PI), iron); arm.rotation.z = Math.PI; arm.position.y = 0.32; g.add(arm);
  for (const s of [-1, 1]) {
    const fl = new T.Mesh(cone(4), gold); fl.scale.set(0.1, 0.2, 0.06); fl.position.set(s * 0.34, 0.4, 0); fl.rotation.z = -s * 0.5; g.add(fl);
  }
  g.rotation.x = -Math.PI / 2;
  const holder = new T.Group();
  holder.add(g);
  return holder;
}

/* ---------- island decor ---------- */

export function propGeometries() {
  const palm = [];
  for (let k = 0; k < 5; k++) {
    palm.push(piece(cyl(0.11 - k * 0.012, 0.13 - k * 0.012, 7), k % 2 ? 0x9a6b3f : 0x86592f, [k * k * 0.03, 0.3 + k * 0.5, 0], [0, 0, -k * 0.07], [1, 0.52, 1]));
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    palm.push(piece(cone(4), k % 2 ? 0x3f9b4b : 0x52b55a, [0.55 + Math.cos(a) * 0.7, 2.55, Math.sin(a) * 0.7], [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25], [0.28, 1.5, 0.06]));
  }
  palm.push(piece(sphere(6), 0x6b4a2b, [0.62, 2.45, 0.12], [0, 0, 0], [0.12, 0.12, 0.12]));
  palm.push(piece(sphere(6), 0x6b4a2b, [0.5, 2.43, -0.1], [0, 0, 0], [0.12, 0.12, 0.12]));
  const rock = [
    piece(new T.DodecahedronGeometry(1, 0), 0x8d8a80, [0, 0.25, 0], [0.3, 0.5, 0], [0.7, 0.45, 0.55]),
    piece(new T.DodecahedronGeometry(1, 0), 0xa29e92, [0.5, 0.15, 0.25], [0.8, 0.1, 0.4], [0.35, 0.25, 0.3]),
  ];
  const coral = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4, r = 0.15 + (k % 3) * 0.12;
    coral.push(piece(cyl(0.05, 0.08, 6), k % 2 ? 0xff7a8a : 0xffa24c, [Math.cos(a) * r, 0.25 + (k % 3) * 0.1, Math.sin(a) * r], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [1, 0.5 + (k % 3) * 0.2, 1]));
    coral.push(piece(sphere(5), 0xffd0a0, [Math.cos(a) * r * 1.4, 0.5 + (k % 3) * 0.2, Math.sin(a) * r * 1.4], [0, 0, 0], [0.07, 0.07, 0.07]));
  }
  const wreck = [
    piece(new T.BoxGeometry(1, 1, 1), 0x7a5230, [0, 0.06, 0], [0, 0.4, 0.05], [1.6, 0.1, 0.32]),
    piece(new T.BoxGeometry(1, 1, 1), 0x8b6238, [0.3, 0.12, 0.35], [0, -0.3, 0], [1.1, 0.1, 0.28]),
    piece(cyl(0.3, 0.3, 10), 0x8a5a2b, [-0.6, 0.3, 0.6], [0, 0, 0], [1, 0.6, 1]),
    piece(cyl(0.31, 0.31, 10), 0x3d3d3d, [-0.6, 0.45, 0.6], [0, 0, 0], [1, 0.04, 1]),
    piece(cyl(0.31, 0.31, 10), 0x3d3d3d, [-0.6, 0.15, 0.6], [0, 0, 0], [1, 0.04, 1]),
  ];
  return { palm_a: merge(palm), rock_a: merge(rock), coral_a: merge(coral), wreck: merge(wreck) };
}
