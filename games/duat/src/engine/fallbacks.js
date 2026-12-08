/* Procedural stand-ins for every model in assets/models/manifest.json, built from three.js
   primitives, so the game is fully playable with no .glb at all. They share the node names the
   game animates (armR, armL, head, tail, jaw, flame, door, beam, panL, panR, figure). */
import * as T from '../../vendor/three.js';
import { mat, PALETTE as C } from './materials.js';

const geoCache = new Map();
const G = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };

function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true;
  if (parent) parent.add(o);
  return o;
}
const box = (w, h, d, m, x, y, z, p) => mesh(G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), m, x, y, z, p);
const cyl = (rt, rb, h, m, x, y, z, p, s = 12) => mesh(G(`c${rt},${rb},${h},${s}`, () => new T.CylinderGeometry(rt, rb, h, s)), m, x, y, z, p);
const ball = (r, m, x, y, z, p, s = 12) => mesh(G(`s${r},${s}`, () => new T.SphereGeometry(r, s, Math.max(6, s / 2 | 0))), m, x, y, z, p);
const cone = (r, h, m, x, y, z, p, s = 10) => mesh(G(`k${r},${h},${s}`, () => new T.ConeGeometry(r, h, s)), m, x, y, z, p);
const ring = (r, t, m, x, y, z, p, arc = Math.PI * 2) => mesh(G(`t${r},${t},${arc}`, () => new T.TorusGeometry(r, t, 6, 20, arc)), m, x, y, z, p);
function node(name, parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const stone = c => mat('stone', c), gold = () => mat('gold', C.gold), glaze = c => mat('glaze', c), glow = c => mat('glow', c);

/* ---------------------------------------------------------------- weapons */
function khopesh() {
  const g = new T.Group();
  cyl(0.03, 0.035, 0.22, mat('stone', 0x5a3a1c), 0, 0, 0, g, 8);
  box(0.12, 0.03, 0.05, gold(), 0, 0.12, 0, g);
  const blade = box(0.05, 0.42, 0.015, gold(), 0, 0.33, 0, g);
  void blade;
  const hook = ring(0.17, 0.028, gold(), 0.17, 0.55, 0, g, Math.PI * 1.05);
  hook.rotation.z = Math.PI * 0.05;
  return g;
}
function glaiveWaset() {
  const g = new T.Group();
  cyl(0.022, 0.022, 1.84, mat('stone', 0x5a3a1c), 0, 0.14, 0, g, 8);
  box(0.12, 0.05, 0.05, gold(), 0.05, 1.12, 0, g);
  const hook = ring(0.22, 0.03, gold(), 0.06, 1.33, 0, g, Math.PI);
  hook.rotation.z = -Math.PI / 2;
  return g;
}
function bowSekhmet() {
  const g = new T.Group();
  const arc = ring(0.66, 0.018, gold(), -0.58, 0, 0, g, 1.05);
  arc.rotation.z = -0.525;
  box(0.006, 1.24, 0.006, mat('cloth', 0xf2eadb), -0.03, 0, 0, g);
  ball(0.05, glaze(0xb5452b), 0.04, 0, 0, g, 10);
  return g;
}
function buckler() {
  const g = new T.Group();
  const disc = cyl(0.26, 0.26, 0.04, gold(), 0, 0, 0, g, 20);
  disc.rotation.x = Math.PI / 2;
  const face = cyl(0.2, 0.2, 0.045, glaze(C.lapis), 0, 0, 0.005, g, 20);
  face.rotation.x = Math.PI / 2;
  ring(0.07, 0.022, gold(), 0, 0.08, 0.03, g);
  box(0.035, 0.18, 0.02, gold(), 0, -0.05, 0.03, g);
  box(0.16, 0.035, 0.02, gold(), 0, 0.01, 0.03, g);
  return g;
}
function papyrus() {
  const g = new T.Group();
  box(0.34, 0.24, 0.01, mat('cloth', 0xf1deb0), 0, 0, 0, g);
  cyl(0.03, 0.03, 0.26, stone(0xe9d3a0), -0.18, 0, 0, g, 8);
  cyl(0.03, 0.03, 0.26, stone(0xe9d3a0), 0.18, 0, 0, g, 8);
  box(0.22, 0.012, 0.012, mat('stone', C.ink), 0, 0.05, 0.008, g);
  box(0.18, 0.012, 0.012, mat('stone', C.ink), 0, 0.0, 0.008, g);
  box(0.2, 0.012, 0.012, mat('stone', C.red), 0, -0.05, 0.008, g);
  return g;
}

/* ---------------------------------------------------------------- figures */
function humanoid({ h = 2, skin, kilt = C.white, collar = C.gold, headMake, weapon, wide = 1 }) {
  const g = new T.Group();
  const s = h / 2;
  const body = node('body', g);
  cyl(0.11 * s, 0.13 * s, 0.9 * s, stone(skin), -0.14 * s, 0.45 * s, 0, body, 8);
  cyl(0.11 * s, 0.13 * s, 0.9 * s, stone(skin), 0.14 * s, 0.45 * s, 0, body, 8);
  cyl(0.3 * s * wide, 0.22 * s, 0.32 * s, mat('cloth', kilt), 0, 0.95 * s, 0, body, 10);
  cyl(0.24 * s * wide, 0.18 * s, 0.6 * s, stone(skin), 0, 1.38 * s, 0, body, 10);
  cyl(0.3 * s * wide, 0.3 * s * wide, 0.08 * s, mat('gold', collar), 0, 1.66 * s, 0, body, 14);
  const head = node('head', body, 0, 1.72 * s, 0);
  headMake(head, s);
  const armR = node('armR', body, -0.33 * s * wide, 1.6 * s, 0);
  cyl(0.07 * s, 0.06 * s, 0.7 * s, stone(skin), 0, -0.33 * s, 0, armR, 8);
  const hand = node('hand', armR, 0, -0.68 * s, 0.05 * s);
  if (weapon) weapon(hand, s);
  const armL = node('armL', body, 0.33 * s * wide, 1.6 * s, 0);
  cyl(0.07 * s, 0.06 * s, 0.7 * s, stone(skin), 0, -0.33 * s, 0, armL, 8);
  return g;
}

function jackalHead(color, eyes = 0xffd36a) {
  return (h, s) => {
    ball(0.17 * s, stone(color), 0, 0.12 * s, 0, h, 10);
    const snout = cone(0.09 * s, 0.32 * s, stone(color), 0, 0.08 * s, 0.22 * s, h, 8);
    snout.rotation.x = Math.PI / 2;
    const e1 = cone(0.06 * s, 0.3 * s, stone(color), -0.09 * s, 0.38 * s, -0.02 * s, h, 4); e1.rotation.z = 0.15;
    const e2 = cone(0.06 * s, 0.3 * s, stone(color), 0.09 * s, 0.38 * s, -0.02 * s, h, 4); e2.rotation.z = -0.15;
    ball(0.025 * s, glow(eyes), -0.07 * s, 0.16 * s, 0.13 * s, h, 6);
    ball(0.025 * s, glow(eyes), 0.07 * s, 0.16 * s, 0.13 * s, h, 6);
  };
}

function glaive(len, blade = C.gold) {
  return (hand, s) => {
    const w = node('weapon', hand);
    const shaft = cyl(0.025 * s, 0.025 * s, len * s, mat('stone', 0x4a2c14), 0, 0, 0.0, w, 6);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = len * s * 0.3;
    const b = box(0.04 * s, 0.22 * s, 0.4 * s, mat('gold', blade), 0, 0, len * s * 0.8, w);
    b.name = 'blade';
  };
}

function jackalSentinel() {
  return humanoid({ h: 2.15, skin: 0x2b2622, kilt: C.white, headMake: jackalHead(0x2b2622), weapon: glaive(1.5) });
}
function anubisGuardian() {
  const g = humanoid({ h: 2.8, skin: 0x161311, kilt: C.gold, wide: 1.15, headMake: jackalHead(0x161311, 0xfff0a0), weapon: glaive(2.1) });
  return g;
}
function ushabti() {
  const g = humanoid({ h: 2.25, skin: C.faience, kilt: C.faience, headMake: (h, s) => {
    ball(0.17 * s, glaze(C.faience), 0, 0.12 * s, 0, h, 10);
    box(0.44 * s, 0.32 * s, 0.3 * s, glaze(C.lapis), 0, 0.12 * s, -0.04 * s, h);
    ball(0.02 * s, glow(0xffffff), -0.06 * s, 0.14 * s, 0.16 * s, h, 6);
    ball(0.02 * s, glow(0xffffff), 0.06 * s, 0.14 * s, 0.16 * s, h, 6);
  }, weapon: (hand, s) => {
    const w = node('weapon', hand);
    const shaft = cyl(0.03 * s, 0.03 * s, 0.9 * s, glaze(C.lapis), 0, 0, 0.3 * s, w, 6);
    shaft.rotation.x = Math.PI / 2;
    box(0.36 * s, 0.1 * s, 0.14 * s, glaze(C.lapis), 0, -0.05 * s, 0.75 * s, w).name = 'blade';
  } });
  return g;
}
function shade() {
  /* a Ba: a bird with a human face, translucent gold */
  const g = new T.Group();
  const body = node('body', g, 0, 0.9, 0);
  const m = mat('glaze', 0xfff0c0, { transparent: true, opacity: 0.7 });
  ball(0.32, m, 0, 0, 0, body, 12).scale.set(1, 0.85, 1.3);
  const head = node('head', body, 0, 0.32, 0.25);
  ball(0.16, stone(0xd9a066), 0, 0, 0, head, 10);
  box(0.3, 0.14, 0.24, glaze(C.lapis), 0, 0.03, -0.05, head);
  const wl = node('armL', body, 0.25, 0.05, 0); box(0.55, 0.04, 0.3, m, 0.28, 0, 0, wl);
  const wr = node('armR', body, -0.25, 0.05, 0); box(0.55, 0.04, 0.3, m, -0.28, 0, 0, wr);
  const tail = node('tail', body, 0, 0, -0.35); box(0.2, 0.03, 0.35, m, 0, 0, -0.15, tail);
  cyl(0.02, 0.02, 0.55, stone(0xd9a066), -0.08, -0.55, 0, g, 5).position.y = 0.32;
  cyl(0.02, 0.02, 0.55, stone(0xd9a066), 0.08, 0.32, 0, g, 5);
  return g;
}
function ammitHerald() {
  /* crocodile jaws, a lion's mane, a hippo's bulk: the herald of the Devourer */
  const g = new T.Group();
  const body = node('body', g);
  const torso = ball(1.1, stone(0x9a6a3a), 0, 1.6, -0.3, body, 14); torso.scale.set(1, 0.85, 1.5);
  for (const [x, z] of [[-0.7, 0.6], [0.7, 0.6], [-0.7, -1.2], [0.7, -1.2]]) cyl(0.3, 0.34, 1.2, stone(0x7a5634), x, 0.6, z, body, 8);
  const mane = ball(0.95, stone(0xc98a2e), 0, 2.1, 0.9, body, 14); mane.scale.set(1.15, 1, 0.7);
  const head = node('head', body, 0, 2.1, 1.3);
  const skull = box(0.8, 0.55, 1.6, stone(0x4f6a3a), 0, 0.05, 0.7, head);
  void skull;
  const jaw = node('jaw', head, 0, -0.2, 0.1);
  box(0.75, 0.2, 1.5, stone(0x435a31), 0, -0.1, 0.65, jaw);
  for (let i = 0; i < 6; i++) { cone(0.05, 0.16, mat('stone', C.white), -0.3, 0.05, 0.2 + i * 0.22, jaw, 4); cone(0.05, 0.16, mat('stone', C.white), 0.3, 0.05, 0.2 + i * 0.22, jaw, 4); }
  ball(0.08, glow(0xff9a3a), -0.3, 0.35, 0.4, head, 6); ball(0.08, glow(0xff9a3a), 0.3, 0.35, 0.4, head, 6);
  cyl(0.5, 0.5, 0.15, gold(), 0, 2.0, 0.75, body, 16);
  const tail = node('tail', body, 0, 1.5, -2.2);
  const t1 = cone(0.35, 2.2, stone(0x4f6a3a), 0, 0, -1.0, tail, 8); t1.rotation.x = -Math.PI / 2;
  const armR = node('armR', body, -0.7, 1.4, 0.6); void armR;
  return g;
}
function apepSerpent() {
  /* the serpent of night: coils on the ground, a neck rising to a broad head */
  const g = new T.Group();
  const body = node('body', g);
  const dark = glaze(0x1d2240);
  for (let i = 0; i < 3; i++) { const t = ring(1.9 - i * 0.5, 0.42 - i * 0.07, dark, 0, 0.4 + i * 0.25, -0.4, body); t.rotation.x = Math.PI / 2; }
  const neck = cyl(0.32, 0.38, 2.4, dark, 0, 1.6, 0.35, body, 10); neck.rotation.x = 0.3;
  const head = node('head', body, 0, 2.8, 0.8);
  box(0.62, 0.3, 0.95, dark, 0, 0.1, 0.5, head);
  ball(0.09, glow(0xff5a1a), -0.22, 0.24, 0.3, head, 6); ball(0.09, glow(0xff5a1a), 0.22, 0.24, 0.3, head, 6);
  const jaw = node('jaw', head, 0, -0.05, 0.05);
  box(0.56, 0.14, 0.9, glaze(0x2f6f73), 0, -0.1, 0.45, jaw);
  const tail = node('tail', body, 2.0, 0.4, -0.4);
  const t1 = cone(0.4, 2.0, dark, 0, 0, -0.9, tail, 8); t1.rotation.x = -Math.PI / 2;
  return g;
}
function raBarque() {
  const g = new T.Group();
  const hull = box(1.6, 0.6, 7, stone(0xd8b25a), 0, 0.45, 0, g);
  void hull;
  for (const z of [-3.4, 3.4]) { const end = cone(0.3, 1.2, gold(), 0, 1.0, z, g, 8); end.rotation.x = z > 0 ? 0.5 : -0.5; }
  box(0.9, 1.0, 1.3, glaze(C.white), 0, 1.25, -0.2, g);
  box(1.7, 0.08, 2.0, glaze(C.faience), 0, 2.12, -0.2, g);
  const sun = cyl(0.48, 0.48, 0.08, glow(0xffb43a), 0, 2.75, -0.2, g, 24); sun.rotation.x = Math.PI / 2;
  return g;
}
function ulysesPillar() {
  const g = new T.Group();
  const pillar = cyl(1.2, 1.4, 9, mat('glow', 0xffcf55, { transparent: true, opacity: 0.55, depthWrite: false }), 0, 4.5, 0, g, 18);
  pillar.castShadow = false;
  pillar.name = 'flame';
  cyl(1.7, 1.9, 0.6, gold(), 0, 0.3, 0, g, 18);
  const figure = node('figure', g, 0, 2.2, 0);
  const s = 1.1;
  cyl(0.24 * s, 0.18 * s, 0.9 * s, stone(0xb07a3a), 0, 0.6, 0, figure, 10);
  ball(0.2 * s, stone(0xb07a3a), 0, 1.25, 0, figure, 10);
  cone(0.22, 0.35, gold(), 0, 1.5, 0, figure, 10);
  const armR = node('armR', figure, -0.3, 0.95, 0);
  cyl(0.07, 0.06, 0.8, stone(0xb07a3a), 0, -0.35, 0, armR, 6);
  const armL = node('armL', figure, 0.3, 0.95, 0);
  cyl(0.07, 0.06, 0.8, stone(0xb07a3a), 0, -0.35, 0, armL, 6);
  const oar = box(0.08, 2.6, 0.08, mat('stone', 0x6b4a26), 0, -0.4, 0.3, armR); oar.rotation.x = 0.3;
  return g;
}

/* ---------------------------------------------------------------- NPCs */
function behemoth() {
  const g = new T.Group();
  const black = mat('stone', 0x141210, { roughness: 0.6 });
  const body = node('body', g);
  const torso = ball(0.36, black, 0, 0.95, 0, body, 14); torso.scale.set(1, 1.35, 0.9);
  ball(0.33, black, 0, 0.55, 0, body, 12).scale.set(1.1, 0.8, 1);
  cyl(0.09, 0.07, 0.5, black, -0.17, 0.22, 0.05, body, 8);
  cyl(0.09, 0.07, 0.5, black, 0.17, 0.22, 0.05, body, 8);
  ball(0.1, black, -0.17, 0.02, 0.12, body, 8).scale.set(1, 0.6, 1.4);
  ball(0.1, black, 0.17, 0.02, 0.12, body, 8).scale.set(1, 0.6, 1.4);
  const collar = cyl(0.33, 0.37, 0.12, gold(), 0, 1.33, 0.02, body, 18); collar.rotation.x = 0.15;
  ring(0.3, 0.035, glaze(C.lapis), 0, 1.3, 0.05, body).rotation.x = Math.PI / 2 + 0.15;
  ball(0.06, glaze(C.faience), 0, 1.2, 0.33, body, 8);
  const head = node('head', body, 0, 1.55, 0.04);
  ball(0.27, black, 0, 0.05, 0, head, 14).scale.set(1.1, 0.95, 1);
  ball(0.12, black, 0, -0.04, 0.2, head, 10).scale.set(1.1, 0.75, 0.8);
  const e1 = cone(0.1, 0.24, black, -0.16, 0.3, -0.02, head, 4); e1.rotation.z = 0.3;
  const e2 = cone(0.1, 0.24, black, 0.16, 0.3, -0.02, head, 4); e2.rotation.z = -0.3;
  ball(0.055, glow(0xf2d24a), -0.1, 0.08, 0.22, head, 8);
  ball(0.055, glow(0xf2d24a), 0.1, 0.08, 0.22, head, 8);
  ball(0.025, mat('stone', 0xc96b6b), 0, 0.0, 0.31, head, 6);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(0.22, 0.006, 0.006, mat('stone', 0xeeeeee), s * 0.2, -0.04 + i * 0.03, 0.26, head);
  const armR = node('armR', body, -0.32, 1.2, 0.05);
  cyl(0.07, 0.06, 0.48, black, 0, -0.22, 0.05, armR, 8);
  const lamp = node('lamp', armR, 0, -0.48, 0.12);
  ball(0.09, mat('gold', C.bronze), 0, 0, 0, lamp, 10).scale.set(1, 0.6, 1.4);
  ball(0.05, glow(0xffb43a), 0, 0.07, 0.12, lamp, 6).name = 'flame';
  const armL = node('armL', body, 0.32, 1.2, 0.05);
  cyl(0.07, 0.06, 0.48, black, 0, -0.22, 0.05, armL, 8);
  const tail = node('tail', body, 0, 0.45, -0.3);
  const tl = cyl(0.05, 0.035, 0.9, black, 0, 0.35, -0.2, tail, 8); tl.rotation.x = -0.5;
  return g;
}
function kharon() {
  const g = new T.Group();
  const hull = box(1.8, 0.5, 6, gold(), 0, 0.25, 0, g);
  void hull;
  cone(0.6, 1.5, gold(), 0, 0.7, 3.4, g, 6).rotation.x = Math.PI / 2;
  cone(0.6, 1.5, gold(), 0, 0.7, -3.4, g, 6).rotation.x = -Math.PI / 2;
  cyl(0.5, 0.5, 0.1, glow(C.sun), 0, 1.2, 2.6, g, 16);
  const fig = node('body', g, 0, 0.5, -1.5);
  const bone = mat('gold', 0xffe39a);
  cyl(0.14, 0.12, 0.9, bone, 0, 0.9, 0, fig, 8);
  for (let i = 0; i < 4; i++) ring(0.18, 0.03, bone, 0, 1.0 + i * 0.12, 0, fig).rotation.x = Math.PI / 2;
  const head = node('head', fig, 0, 1.65, 0);
  ball(0.2, bone, 0, 0, 0, head, 10);
  ball(0.05, glow(0xff8a2a), -0.07, 0.02, 0.16, head, 6); ball(0.05, glow(0xff8a2a), 0.07, 0.02, 0.16, head, 6);
  box(0.5, 0.12, 0.4, glaze(C.lapis), 0, 0.15, -0.05, head);
  cyl(0.05, 0.05, 1.4, bone, -0.12, 0.25, 0, fig, 6); cyl(0.05, 0.05, 1.4, bone, 0.12, 0.25, 0, fig, 6);
  const armR = node('armR', fig, -0.25, 1.35, 0);
  cyl(0.04, 0.04, 0.6, bone, 0, -0.25, 0.1, armR, 6);
  const oar = box(0.08, 3.4, 0.08, mat('stone', 0x6b4a26), 0, -0.6, 0.3, armR); oar.rotation.x = 0.4;
  box(0.4, 0.8, 0.05, gold(), 0, -2.1, 0.95, armR).rotation.x = 0.4;
  return g;
}
function minos() {
  const g = humanoid({ h: 2.6, skin: 0x2b2622, kilt: C.lapis, headMake: jackalHead(0x2b2622, 0x7ff0e0), weapon: (hand, s) => {
    const w = node('weapon', hand); cyl(0.03 * s, 0.03 * s, 1.0 * s, gold(), 0, 0.3, 0, w, 6);
    ring(0.08 * s, 0.02 * s, gold(), 0, 0.85, 0, w);
  } });
  box(1.2, 1.0, 0.9, stone(C.limestone), 0, 0.5, -0.6, g);
  const tail = node('tail', g, 0, 0.6, -0.4);
  for (let i = 0; i < 6; i++) ring(0.45 - i * 0.04, 0.09, gold(), 0, i * 0.17, -0.5, tail).rotation.x = Math.PI / 2;
  const hd = node('cobra', tail, 0, 1.1, -0.5);
  ball(0.16, gold(), 0, 0, 0, hd, 10).scale.set(1.4, 0.6, 1);
  ball(0.03, glow(0xff5030), -0.06, 0.03, 0.12, hd, 6); ball(0.03, glow(0xff5030), 0.06, 0.03, 0.12, hd, 6);
  return g;
}
function lovers() {
  const g = new T.Group();
  const scribe = (x, dress) => {
    const h = humanoid({ h: 1.75, skin: 0xb5763e, kilt: dress, headMake: (hd, s) => {
      ball(0.16 * s, stone(0xb5763e), 0, 0.1 * s, 0, hd, 10);
      box(0.36 * s, 0.34 * s, 0.32 * s, stone(C.black), 0, 0.12 * s, -0.06 * s, hd);
    } });
    h.position.x = x;
    h.rotation.y = x > 0 ? -0.5 : 0.5;
    g.add(h);
    return h;
  };
  scribe(-0.45, C.white).name = 'pahotep';
  scribe(0.45, 0xf0e2c0).name = 'franseshet';
  const scroll = box(0.7, 0.03, 0.35, mat('cloth', 0xf1deb0), 0, 1.0, 0.35, g);
  scroll.name = 'scroll';
  return g;
}
function farinata() {
  const g = new T.Group();
  box(1.3, 1.0, 2.6, mat('glaze', C.alabaster), 0, 0.5, 0, g);
  box(1.4, 0.12, 2.7, gold(), 0, 1.0, 0, g);
  const lid = box(1.3, 0.2, 1.6, mat('glaze', C.alabaster), 0.9, 0.3, 0.6, g); lid.rotation.z = 0.4;
  const fig = node('body', g, 0, 0.9, 0.3);
  cyl(0.28, 0.22, 0.8, stone(0xb07a3a), 0, 0.4, 0, fig, 10);
  cyl(0.34, 0.34, 0.08, gold(), 0, 0.8, 0, fig, 14);
  const head = node('head', fig, 0, 1.05, 0);
  ball(0.2, stone(0xb07a3a), 0, 0, 0, head, 10);
  cyl(0.15, 0.22, 0.5, mat('glaze', C.white), 0, 0.3, 0, head, 10);
  box(0.5, 0.3, 0.3, glaze(C.lapis), 0, 0.0, -0.06, head);
  const armL = node('armL', fig, 0.32, 0.7, 0); cyl(0.07, 0.06, 0.6, stone(0xb07a3a), 0.1, -0.1, 0.2, armL, 6).rotation.x = -1;
  return g;
}
function ugonebu() {
  const g = new T.Group();
  const salt = mat('glaze', C.salt, { transparent: true, opacity: 0.75, roughness: 0.1 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const c = cone(0.35 + (i % 3) * 0.1, 2.2 + (i % 4) * 0.6, salt, Math.cos(a) * 1.1, 1.1, Math.sin(a) * 1.1, g, 6);
    c.rotation.z = Math.cos(a) * 0.25; c.rotation.x = Math.sin(a) * 0.25;
  }
  const fig = node('body', g, 0, 0, 0);
  cyl(0.25, 0.3, 1.0, stone(0x8a5a2e), 0, 0.5, 0, fig, 10);
  const head = node('head', fig, 0, 1.15, 0);
  ball(0.19, stone(0x8a5a2e), 0, 0, 0, head, 10);
  box(0.4, 0.2, 0.36, mat('cloth', C.white), 0, 0.12, -0.04, head);
  const mask = node('mask', fig, 0, 1.0, 0.3);
  ball(0.2, gold(), 0, 0, 0, mask, 10).scale.set(1, 1.2, 0.5);
  return g;
}
function osiris() {
  const g = new T.Group();
  box(5, 0.6, 4, stone(C.alabaster), 0, 0.3, 0, g);
  box(4.2, 0.6, 3.2, gold(), 0, 0.9, -0.2, g);
  box(1.8, 3.2, 0.4, gold(), 0, 2.8, -1.3, g);
  box(1.8, 1.0, 1.4, glaze(C.lapis), 0, 1.7, -0.6, g);
  const fig = node('body', g, 0, 2.2, -0.5);
  const skin = mat('stone', 0x3f8a52);
  cyl(0.45, 0.4, 1.5, mat('cloth', C.white), 0, 0.5, 0.4, fig, 12).rotation.x = 1.2;
  cyl(0.38, 0.3, 1.2, mat('cloth', C.white), 0, 1.1, 0, fig, 12);
  cyl(0.5, 0.5, 0.12, gold(), 0, 1.7, 0, fig, 16);
  const head = node('head', fig, 0, 2.0, 0);
  ball(0.3, skin, 0, 0, 0, head, 12);
  cyl(0.12, 0.28, 0.9, mat('cloth', C.white), 0, 0.6, 0, head, 12);
  box(0.12, 0.7, 0.05, mat('stone', 0xfff2d0), -0.3, 0.55, 0, head);
  box(0.12, 0.7, 0.05, mat('stone', 0xfff2d0), 0.3, 0.55, 0, head);
  box(0.06, 0.35, 0.06, mat('stone', C.lapis), 0, -0.35, 0.2, head);
  const armR = node('armR', fig, -0.45, 1.4, 0.3);
  const crook = cyl(0.04, 0.04, 1.0, mat('glaze', C.lapis), 0, 0, 0.1, armR, 6); crook.rotation.x = 0.3;
  ring(0.12, 0.04, gold(), 0, 0.55, 0.25, armR, Math.PI);
  const armL = node('armL', fig, 0.45, 1.4, 0.3);
  cyl(0.04, 0.04, 0.9, gold(), 0, 0, 0.1, armL, 6).rotation.x = 0.3;
  return g;
}

/* ---------------------------------------------------------------- architecture */
function brazier() {
  const g = new T.Group();
  cyl(0.55, 0.7, 0.35, stone(C.limestone), 0, 0.17, 0, g, 12);
  cyl(0.18, 0.25, 0.9, gold(), 0, 0.8, 0, g, 10);
  cyl(0.65, 0.25, 0.4, gold(), 0, 1.4, 0, g, 16);
  ring(0.62, 0.05, glaze(C.lapis), 0, 1.6, 0, g).rotation.x = Math.PI / 2;
  const flame = node('flame', g, 0, 1.7, 0);
  cone(0.45, 1.1, glow(0xffc040), 0, 0.45, 0, flame, 10).castShadow = false;
  cone(0.25, 0.8, glow(0xfff0b0), 0, 0.35, 0, flame, 8).castShadow = false;
  return g;
}
function columnLotus() {
  const g = new T.Group();
  cyl(0.75, 0.85, 0.4, stone(C.sandstone), 0, 0.2, 0, g, 14);
  cyl(0.55, 0.62, 5.2, stone(C.limestone), 0, 3.0, 0, g, 14);
  for (const y of [1.2, 2.4, 3.6]) cyl(0.6, 0.6, 0.14, glaze(y === 2.4 ? C.lapis : C.faience), 0, y, 0, g, 14);
  cyl(0.95, 0.55, 0.9, stone(C.sandstone), 0, 6.05, 0, g, 14);
  cyl(0.9, 0.9, 0.12, gold(), 0, 6.55, 0, g, 14);
  box(1.6, 0.45, 1.6, stone(C.limestone), 0, 6.8, 0, g);
  return g;
}
function columnBroken() {
  const g = new T.Group();
  cyl(0.75, 0.85, 0.4, stone(C.sandstone), 0, 0.2, 0, g, 14);
  cyl(0.55, 0.62, 2.4, stone(C.limestone), 0, 1.6, 0, g, 14);
  cyl(0.6, 0.6, 0.14, glaze(C.faience), 0, 1.2, 0, g, 14);
  const drum = cyl(0.55, 0.55, 1.1, stone(C.limestone), 1.3, 0.55, 0.5, g, 14); drum.rotation.z = Math.PI / 2;
  return g;
}
function obelisk() {
  const g = new T.Group();
  box(1.4, 0.5, 1.4, stone(C.sandstone), 0, 0.25, 0, g);
  const shaft = cyl(0.42, 0.62, 6, stone(C.limestone), 0, 3.5, 0, g, 4); shaft.rotation.y = Math.PI / 4;
  const tip = cone(0.42, 0.7, gold(), 0, 6.85, 0, g, 4); tip.rotation.y = Math.PI / 4;
  return g;
}
function pylon() {
  const g = new T.Group();
  for (const s of [-1, 1]) {
    box(4, 9, 3, stone(C.limestone), s * 4.2, 4.5, 0, g);
    box(4.3, 0.5, 3.3, stone(C.sandstone), s * 4.2, 9.2, 0, g);
    box(3, 1.2, 0.1, glaze(C.lapis), s * 4.2, 6.5, 1.55, g);
    box(2.4, 0.3, 0.1, gold(), s * 4.2, 7.4, 1.56, g);
  }
  box(4.6, 1.4, 3, stone(C.sandstone), 0, 7.6, 0, g);
  box(1.6, 0.8, 0.12, gold(), 0, 7.6, 1.55, g);
  const door = node('door', g, 0, 0, 0);
  box(2.2, 6.8, 0.3, gold(), -1.1, 3.4, 0, door).name = 'leafL';
  box(2.2, 6.8, 0.3, gold(), 1.1, 3.4, 0, door).name = 'leafR';
  return g;
}
function wallBlock() {
  const g = new T.Group();
  box(4, 3, 1, stone(C.limestone), 0, 1.5, 0, g);
  box(4.1, 0.25, 1.1, stone(C.sandstone), 0, 3.1, 0, g);
  box(3.4, 0.3, 0.05, glaze(C.lapis), 0, 2.2, 0.51, g);
  return g;
}
function altar() {
  const g = new T.Group();
  box(1, 0.9, 0.7, mat('glaze', C.alabaster), 0, 0.45, 0, g);
  box(1.15, 0.12, 0.85, gold(), 0, 0.96, 0, g);
  const feather = box(0.12, 0.5, 0.02, mat('cloth', C.white), 0, 1.3, 0, g); feather.rotation.z = 0.2;
  const flame = node('flame', g, 0, 1.05, 0.2);
  ball(0.12, glow(0xffe08a), 0, 0.05, 0, flame, 8).castShadow = false;
  return g;
}
function scales() {
  const g = new T.Group();
  box(1.6, 0.3, 1.6, stone(C.alabaster), 0, 0.15, 0, g);
  cyl(0.12, 0.16, 3.6, gold(), 0, 2.1, 0, g, 10);
  ring(0.22, 0.05, gold(), 0, 4.1, 0, g);
  const beam = node('beam', g, 0, 3.9, 0);
  box(3.6, 0.12, 0.14, gold(), 0, 0, 0, beam);
  for (const [n, x] of [['panL', -1.7], ['panR', 1.7]]) {
    const pan = node(n, beam, x, 0, 0);
    for (const a of [0, 2.1, 4.2]) {
      const c = cyl(0.012, 0.012, 1.5, gold(), Math.cos(a) * 0.2, -0.75, Math.sin(a) * 0.2, pan, 4);
      c.rotation.z = Math.cos(a) * 0.13; c.rotation.x = -Math.sin(a) * 0.13;
    }
    cyl(0.5, 0.35, 0.1, gold(), 0, -1.5, 0, pan, 16);
    node('seat', pan, 0, -1.42, 0);
  }
  cone(0.12, 0.6, gold(), 0, 4.4, 0, g, 6);
  return g;
}
function canopic() {
  const g = new T.Group();
  cyl(0.16, 0.12, 0.42, mat('glaze', C.alabaster), 0, 0.21, 0, g, 12);
  ball(0.13, mat('glaze', C.faience), 0, 0.48, 0, g, 10);
  cyl(0.17, 0.17, 0.05, gold(), 0, 0.42, 0, g, 12);
  return g;
}
function scarab() {
  const g = new T.Group();
  ball(0.2, glaze(C.lapis), 0, 0.12, 0, g, 12).scale.set(1, 0.55, 1.3);
  box(0.02, 0.05, 0.36, gold(), 0, 0.2, 0, g);
  ball(0.09, glaze(C.lapis), 0, 0.1, 0.26, g, 8);
  ring(0.25, 0.02, gold(), 0, 0.08, 0, g).rotation.x = Math.PI / 2;
  return g;
}
function palm() {
  const g = new T.Group();
  for (let i = 0; i < 6; i++) cyl(0.2 - i * 0.015, 0.22 - i * 0.015, 1.1, stone(0x8a6a3e), Math.sin(i * 0.5) * 0.15 * i * 0.2, 0.55 + i * 1.05, 0, g, 7);
  const crown = node('crown', g, 0.25, 6.5, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const f = box(0.35, 0.04, 2.4, mat('stone', 0x5e9a3e), Math.sin(a) * 1.1, -0.35, Math.cos(a) * 1.1, crown);
    f.rotation.y = a; f.rotation.x = 0.45;
  }
  return g;
}
function sphinx() {
  const g = new T.Group();
  box(2.2, 1, 5, stone(C.sandstone), 0, 0.5, 0, g);
  ball(1, stone(C.sand), 0, 1.6, -0.8, g, 12).scale.set(1, 0.9, 1.7);
  box(0.5, 0.45, 2, stone(C.sand), -0.65, 1.22, 1.5, g); box(0.5, 0.45, 2, stone(C.sand), 0.65, 1.22, 1.5, g);
  ball(0.7, stone(C.sand), 0, 2.6, 0.8, g, 12);
  box(1.6, 1.1, 0.9, glaze(C.lapis), 0, 2.5, 0.55, g);
  return g;
}

/* real-world heights (metres) the Blender models are scaled to: jackal 2.0, Anubis 2.3, Behemoth 0.9 */
/* the player seen in third person: hand / handL carry the weapon models */
function baPlayer() {
  const g = new T.Group();
  const skin = mat('stone', 0xb5763e), linen = mat('cloth', C.white), wig = mat('stone', 0x14110e);
  const body = node('body', g, 0, 0.95, 0);
  cyl(0.24, 0.3, 0.32, linen, 0, -0.16, 0, body, 12);
  cyl(0.2, 0.17, 0.42, skin, 0, 0.27, 0, body, 12);
  cyl(0.24, 0.2, 0.08, gold(), 0, 0.44, 0, body, 16);
  for (const s of [-1, 1]) { const w = cone(0.12, 0.62, gold(), s * 0.15, 0.15, -0.22, body, 4); w.rotation.x = Math.PI; w.rotation.z = s * -0.15; }
  const head = node('head', body, 0, 0.53, 0);
  ball(0.11, skin, 0, 0.13, 0.02, head, 12).scale.set(0.9, 1.1, 1);
  ball(0.125, wig, 0, 0.18, -0.02, head, 12);
  ring(0.118, 0.012, gold(), 0, 0.22, 0, head).rotation.x = Math.PI / 2;
  for (const [s, nm] of [[-1, 'armR'], [1, 'armL']]) {
    const arm = node(nm, body, s * 0.25, 0.43, 0);
    cyl(0.05, 0.04, 0.5, skin, s * 0.02, -0.25, 0.04, arm, 8);
    node(nm === 'armR' ? 'hand' : 'handL', arm, s * 0.03, -0.52, 0.08);
  }
  for (const [s, nm] of [[-1, 'legR'], [1, 'legL']]) {
    const leg = node(nm, g, s * 0.1, 0.9, 0);
    cyl(0.07, 0.045, 0.84, skin, 0, -0.43, 0, leg, 8);
    box(0.09, 0.05, 0.22, mat('cloth', 0xc9a26a), 0, -0.87, 0.05, leg);
  }
  return g;
}

export const FALLBACK_SCALE = { jackal_sentinel: 0.83, anubis_guardian: 0.72, behemoth_cat: 0.46 };

export const FALLBACKS = {
  khopesh_gold: khopesh, glaive_waset: glaiveWaset, bow_sekhmet: bowSekhmet, ankh_buckler: buckler, papyrus_book: papyrus,
  jackal_sentinel: jackalSentinel, anubis_guardian: anubisGuardian, ushabti_warden: ushabti, wandering_shade: shade,
  ammit_herald: ammitHerald, ulyses_pillar: ulysesPillar, apep_serpent: apepSerpent, ra_barque: raBarque,
  ba_player: baPlayer, behemoth_cat: behemoth, kharon_skiff: kharon, minos_judge: minos, lovers_scribes: lovers,
  farinata_sarcophagus: farinata, ugonebu_tomb: ugonebu, osiris_throne: osiris,
  solar_brazier: brazier, column_lotus: columnLotus, column_broken: columnBroken, obelisk, gate_pylon: pylon,
  wall_block: wallBlock, confession_altar: altar, golden_scales: scales, canopic_jar: canopic, heart_scarab: scarab,
  palm_tree: palm, sphinx_statue: sphinx,
};
