// OPIS' — 3D engine. Loads the Sculta GLB sets, props and characters (vendored three.js + GLTFLoader), builds a
// skeleton from the part names (<bone>__<part>) and rigs.js, and draws any instant of the film as a pure function of time.
//
// Coordinates: film data uses Sculta's convention (Z up, characters face -Y, yaw in degrees, a character's LEFT is +X).
// glTF/three.js is Y up: toW(x, y, z) = (x, z, -y), a yaw of θ is rotation.y = θ, and characters face +Z.
// `out` in a light preset is how bright the snow outside the door and windows is.
// Angles in poses: positive = forward (arms), down (head pitch), towards the character's left (head yaw).

import * as THREE from "three";
import { GLTFLoader } from "../vendor/three-addons/GLTFLoader.js";
import { RIGS } from "./rigs.js";
import { Sound } from "./sound.js";
import { Sheet, drawLetter, PPM, SHEET_W, SHEET_H, LINE_Y } from "./sheet.js";

const D = Math.PI / 180;
export const toW = (x, y, z) => new THREE.Vector3(x, z, -y);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = (n) => { const x = Math.sin(n * 91.7 + 3.3) * 43758.5453; return x - Math.floor(x); };

const SETS = ["kitchen", "frontroom", "yard"];
const FILES = { lyu: "lyudmila", ole: "oleg", tim: "timofei", zoy: "zoya", chair: "arkady", stand: "arkady_stand", bed: "arkady_bed" };
const PARENT = { faL: "uaL", faR: "uaR", haL: "faL", haR: "faR", fiL: "haL", fiR: "haR", eyeL: "head", eyeR: "head", lidL: "head", lidR: "head", mouth: "head", uaL: "body", uaR: "body", head: "body" };
const ORDER = ["skirt", "legL", "legR", "body", "uaL", "uaR", "faL", "faR", "haL", "haR", "fiL", "fiR", "head", "eyeL", "eyeR", "lidL", "lidR", "mouth"];
const TABLE_Z = 0.792;

// An arm is either angles {ua, out, el, in, ha, curl} or a hand target solved with two-bone IK:
// {ik: "flat", fwd, side} palm on the table ahead of the actor; {ik: "icon"} palm on line 12; {ik: "pen"} follows the
// writing; {ik: "at", at: [x, y, z]} or {ik: "actor", id, z} reaches a point.
const REST = { ua: 3, out: 6, el: 14, in: 0, ha: 0, curl: 24 };
const POSES = {
  idle: { L: REST, R: REST },
  belt: { L: { ua: 14, out: 5, el: 72, in: 34, curl: 45 }, R: { ua: 14, out: 5, el: 66, in: 38, curl: 45 } },
  write: { lean: 32, L: { ik: "flat", fwd: 0.33, side: 0.255 }, R: { ik: "pen" }, look: "pen", hold: ["pencil"] },
  table: { lean: 21, L: { ik: "flat", fwd: 0.42, side: 0.17 }, R: { ik: "flat", fwd: 0.42, side: 0.17 } },
  reach: { lean: 6, L: REST, R: { ua: 42, out: 6, el: 48, in: 6, ha: 10, curl: 12 } },
  raise: { L: REST, R: { ua: 34, out: 8, el: 92, in: 14, curl: 80 } },
  sheet: { lean: 21, L: { ik: "icon" }, R: REST },
  sleep: { lean: 15, L: { ik: "icon" }, R: REST, head: [30, 8], sleep: true },
  point: { L: { ua: 84, out: 6, el: 8, ha: -4, curl: 10 }, R: REST },
  tap: { lean: 3, L: { ua: 26, out: 34, el: 58, curl: 95, knock: true }, R: REST },
  fist: { L: { ua: 10, out: 6, el: 66, curl: 115 }, R: REST },
  chop: { lean: 6, L: { chop: true, curl: 100 }, R: { chop: true, curl: 100 }, hold: ["axe"], look: "stump" },
  headup: { L: REST, R: REST, head: [-16, 0] },
  bow: { lean: 5, L: REST, R: REST, head: [18, 0] },
  clasp: { lean: 4, L: { ua: 24, out: 3, el: 88, in: 40, curl: 60 }, R: { ua: 24, out: 3, el: 84, in: 42, curl: 60 } },
  lantern: { L: { ua: 26, out: 10, el: 62, in: 0, curl: 95 }, R: REST, hold: ["lantern"] },
  statement: { L: { ua: 26, out: 10, el: 62, in: 0, curl: 95 }, R: { ua: 26, out: 20, el: 88, in: 0, ha: 0, curl: 60 }, hold: ["lantern", "statement"] },
  paper: { L: REST, R: { ua: 30, out: 4, el: 76, in: 10, curl: 60 }, hold: ["statement"] },
  read: { lean: 3, L: { ua: 22, out: 2, el: 78, in: 16, ha: 6, curl: 40 }, R: { ua: 22, out: 2, el: 74, in: 26, curl: 30 }, hold: ["psalter"], look: "book" },
  supportL: { lean: 5, L: { ik: "actor", id: "ark", z: 1.12 }, R: REST },
  support: { lean: 5, L: REST, R: { ik: "actor", id: "ark", z: 1.12 } },
};
// What "at rest" means for Arkady's two sitting models, whose arms must lie on the blanket.
const LAP = { bed: { ua: 8, out: 5, el: 66, in: 10, ha: 8, curl: 18 }, chair: { ua: 6, out: 4, el: 78, in: 12, ha: 4, curl: 18 } };

const LIGHTS = {
  lamp: { amb: 0.8, lamp: 4.7, stove: 1.2, moon: 0.0, fill: 0.75, sky: 0x0b1220, out: 0.10 },
  stove: { amb: 0.55, lamp: 2.4, stove: 5.0, moon: 0.0, fill: 0.55, sky: 0x0b1220, out: 0.10 },
  dark: { amb: 0.95, lamp: 0.0, stove: 0.0, moon: 1.7, fill: 0.7, sky: 0x0b1220, out: 0.35 },
  night: { amb: 1.1, lamp: 0.0, stove: 0.0, moon: 1.5, fill: 0.7, sky: 0x16213a, out: 0.3 },
  dawn: { amb: 2.1, lamp: 0.8, stove: 0.5, moon: 1.6, fill: 0.8, sky: 0xc3a9a6, out: 1.0 },
};

const MARKS = {
  kitchen: { lyu: [-0.68, 0, 0, 90], ole: [0.84, -0.05, 0, -90], zoy: [0.66, 0.86, 0, -38], tim: [0, -0.70, 0, 180], ark: [-0.25, 0.56, 0, 0] },
  frontroom: { ark: [-1.2, 0.55, 0, 0], tim: [-0.30, 0.1, 0, -70] },
  yard: { tim: [1.5, -1.9, 0, 180] },
};
const ARK_MODEL = { kitchen: "stand", frontroom: "bed", yard: "stand" };
const HEAD_Z = { lyu: 1.53, ole: 1.68, tim: 1.63, zoy: 1.55, chair: 1.28, stand: 1.60, bed: 1.50 };
const PLACES = {
  kitchen: { icon: [1.5, -2.35, 1.76], clock: [-1.7, -2.4, 2.0], stairs: [2.4, 0.4, 1.7], door: [1.6, 2.5, 1.4], window: [0, -2.45, 1.55], stove: [0, -1.6, 0.9], sheet: [-0.1, 0, 0.79], bottle: [0.36, -0.2, 0.9] },
  frontroom: { window: [0, -2.43, 1.6], door: [2.4, 0.4, 1.5], blanket: [-1.1, -0.3, 0.86], rail: [-0.75, 0.2, 0.9] },
  yard: { stump: [1.5, -1.0, 0.5], sky: [2.0, 14, 9], road: [-6, 9, 1.2], house: [-2.0, -3.0, 1.7], gate: [0, 1.8, 1.2] },
};
const DOWN = new THREE.Vector3(0, -1, 0);
const euler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D, y * D, z * D, "YXZ"));

export class FilmEngine {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setClearColor(0x0d0b0a, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.04, 100);
    this.scene.add(this.camera);
    this.sets = {}; this.actors = {}; this.props = {};
    this.sound = new Sound();
    this.activeSet = null;
    this.report = null; // filled by the shot audit (see main.js, ?debug)
    this._buildLights();
  }

  _buildLights() {
    const L = this.lights = {};
    L.amb = new THREE.HemisphereLight(0xb9c4d6, 0x6b5a48, 0.5);
    L.lamp = new THREE.PointLight(0xffb469, 2.0, 9, 1.4); L.lamp.position.copy(toW(0, 0, 1.86));
    L.stove = new THREE.PointLight(0xff7a2a, 0.5, 6, 1.4); L.stove.position.copy(toW(0, -1.35, 0.95));
    L.lant = new THREE.PointLight(0xffb45e, 0, 4, 1.4);
    L.moon = new THREE.DirectionalLight(0xaec6ff, 0); L.moon.position.copy(toW(-4, 8, 10));
    L.fill = new THREE.DirectionalLight(0xffe2c4, 0.4);   // weak light from the camera side, so the eyes always read
    this.camera.add(L.fill); L.fill.position.set(-0.6, 0.5, 1); L.fill.target = new THREE.Object3D(); this.camera.add(L.fill.target); L.fill.target.position.set(0, 0, -2);
    for (const k of ["amb", "lamp", "stove", "lant", "moon"]) this.scene.add(L[k]);
  }

  async load(onProgress) {
    const loader = new GLTFLoader();
    const names = [...SETS, "props", ...Object.values(FILES)];
    let done = 0;
    const g = {};
    await Promise.all(names.map(async (n) => { g[n] = (await loader.loadAsync(`models/${n}.glb`)).scene; onProgress?.(++done / names.length); }));
    for (const s of SETS) { g[s].visible = false; this.scene.add(g[s]); this.sets[s] = g[s]; }
    for (const [k, f] of Object.entries(FILES)) { this.actors[k] = this._rig(g[f], RIGS[f]); this.scene.add(this.actors[k].root); }

    this.outside = [];
    for (const [s, n] of [["kitchen", "yard_glow"], ["kitchen", "window_pane"], ["frontroom", "frost_window"]]) this.sets[s].getObjectByName(n).traverse((o) => {
      if (o.isMesh) { const m = o.material; m.userData = { color: m.color.clone(), glow: m.emissiveIntensity }; this.outside.push(m); }
    });

    // props: one group per <prop> prefix
    g.props.updateMatrixWorld(true);
    const meshes = []; g.props.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      const name = (m.name.includes("__") ? m.name : m.parent.name).split("__")[0];
      if (!this.props[name]) { this.props[name] = new THREE.Group(); this.scene.add(this.props[name]); }
      this.props[name].attach(m);
    }
    this.props.icon.position.copy(toW(1.5, -2.40, 1.535));

    // the paper: reading direction runs towards -Y (Sculta), the top of the page towards +X, so Lyuda reads it from -X
    const flat = (w, h, canvas) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
      this.scene.add(m);
      return m;
    };
    this.sheet = new Sheet();
    this.sheetMesh = flat(SHEET_W, SHEET_H, this.sheet.canvas);
    this.letter = flat(0.30, 0.21, drawLetter());

    // soft contact shadow under each actor
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, "rgba(0,0,0,.6)"); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const sm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    for (const a of Object.values(this.actors)) {
      a.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.85), sm);
      a.shadow.rotation.x = -Math.PI / 2; a.shadow.position.y = 0.012; a.root.add(a.shadow);
    }
  }

  // Builds root > (skirt, legs, body > (arms, head > (eyes, lids, mouth))) with a group at every joint.
  _rig(model, pivots) {
    const root = new THREE.Group(), bones = {};
    root.add(model);
    root.updateMatrixWorld(true);
    const piv = { ...pivots };
    for (const s of ["L", "R"]) piv["fi" + s] = [piv["ha" + s][0], piv["ha" + s][1], piv["ha" + s][2] - 0.072];
    const byBone = {};
    model.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.name.includes("__") ? o.name : o.parent.name;
      let [bone, part] = name.split("__");
      if (part?.startsWith("finger")) bone = bone.replace("ha", "fi");
      (byBone[bone] ||= []).push(o);
    });
    for (const b of ORDER) {
      if (!piv[b] && !byBone[b]) continue;
      const g = bones[b] = new THREE.Group();
      const p = piv[b] || [0, 0, 0], par = bones[PARENT[b]], q = par ? piv[PARENT[b]] : [0, 0, 0];
      g.position.copy(toW(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      (par || root).add(g);
      g.updateWorldMatrix(true, false);
      for (const m of byBone[b] || []) g.attach(m);
    }
    root.remove(model);
    root.visible = false;
    return { root, b: bones, l1: bones.faL.position.length(), l2: bones.haL.position.length() };
  }

  setSet(name) {
    if (this.activeSet === name) return;
    if (this.activeSet) this.sets[this.activeSet].visible = false;
    this.sets[name].visible = true;
    this.activeSet = name;
    this.sound.setAmbient(name);
  }

  // Position at local time lt: along the [t, x, y, z, yaw] keys of a move, or the mark. Also returns distance walked and speed.
  _place(id, shot, lt) {
    const k = shot.move?.[id];
    if (!k) { const c = shot.cast?.[id] || MARKS[shot.set][id]; return c && { p: c, walked: 0, speed: 0 }; }
    let walked = 0;
    for (let i = 0; i < k.length - 1; i++) {
      const [a, b] = [k[i], k[i + 1]], dist = Math.hypot(b[1] - a[1], b[2] - a[2]);
      if (lt < b[0] || i === k.length - 2) {
        const u = clamp((lt - a[0]) / (b[0] - a[0]), 0, 1);
        return { p: [1, 2, 3, 4].map((j) => lerp(a[j], b[j], u)), walked: walked + dist * u, speed: u > 0 && u < 1 ? dist / (b[0] - a[0]) : 0 };
      }
      walked += dist;
    }
  }

  // ---------- gaze: [[t, target], ...] per actor. By default listeners look at the speaker and the speaker at whom they answer.
  _gaze(shot, id) {
    shot._gaze ||= {};
    if (shot._gaze[id]) return shot._gaze[id];
    const own = shot.look?.[id];
    if (typeof own === "string") return (shot._gaze[id] = [[0, own]]);
    if (own) return (shot._gaze[id] = own);
    const talk = shot.items.filter((it) => !it.caption), ev = [];
    let other = null;
    talk.forEach((it, i) => {
      if (it.id === id) {
        const next = talk.slice(i + 1).find((n) => n.id !== id);
        ev.push([Math.max(0, it.from - 0.2), other || next?.id || shot.to || "front"]);
      } else { ev.push([i ? it.from + 0.3 : 0, it.id]); other = it.id; }
    });
    if (!ev.length) ev.push([0, "front"]);
    ev[0][0] = 0;
    return (shot._gaze[id] = ev);
  }

  _target(name, id, key, shot, lt) {
    const me = this.actors[key].root.position;
    if (Array.isArray(name)) return toW(...name);
    if (name === "camera") return this.camera.position.clone();
    if (name === "pen") return this.penW ? this.penW.clone() : toW(this.sheetX - 0.05, 0, TABLE_Z);
    if (name === "line12") return this._sheetPoint(420, LINE_Y[12]);
    const p = PLACES[shot.set][name];
    if (p) return toW(...p);
    if (name === "front" || name === "book" || name === "down") {
      const yaw = this.actors[key].root.rotation.y, f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      return me.clone().addScaledVector(f, name === "front" ? 4 : name === "book" ? 0.40 : 0.9).setY(me.y + (name === "front" ? HEAD_Z[key] - 0.15 : name === "book" ? 1.05 : 0.5));
    }
    const at = this._place(name, shot, lt);
    if (!at) throw new Error(`unknown gaze target ${name}`);
    const k2 = name === "ark" ? this.arkKey : name;
    return toW(at.p[0], at.p[1], (at.p[2] || 0) + HEAD_Z[k2]);
  }

  _sheetPoint(px, py, z = TABLE_Z) { return toW(this.sheetX + SHEET_H / 2 - py / PPM, SHEET_W / 2 - px / PPM, z); }

  // ---------- arms
  _armAngles(spec, side, ctx) {
    const s = side === "L" ? 1 : -1;
    let { ua = 0, out = 0, el = 0, in: inn = 0, ha = 0, curl = 20 } = spec;
    if (spec.chop) {
      const hits = ctx.shot.sfx.filter(([, n]) => n === "axe").map(([t]) => t);
      const next = hits.find((t) => t >= ctx.lt), prev = [...hits].reverse().find((t) => t < ctx.lt);
      let up = next === undefined ? 0 : 1;
      if (prev !== undefined) up = Math.min(up, smooth((ctx.lt - prev - 0.45) / 0.7));
      if (next !== undefined) up = Math.min(up, smooth((next - ctx.lt) / 0.22));
      ua = lerp(52, 158, up); out = -19; el = lerp(4, 34, up); inn = 0;
    }
    if (spec.knock) for (const [t, n] of ctx.shot.sfx || []) if (n === "knock_rail") { const d = ctx.lt - t; if (d > -0.18 && d < 0.2) el -= 26 * (1 - Math.abs(d) / 0.2); }
    const sw = ctx.speed ? Math.sin(ctx.phase) * 20 * s : 0;
    return { ua: euler(-(ua + sw), 0, s * out), fa: euler(-el, 0, -s * inn), ha: euler(-ha, 0, 0), curl };
  }

  _armIK(spec, side, a, ctx) {
    const s = side === "L" ? 1 : -1, yaw = a.root.rotation.y;
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), left = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let wrist, handQ = null, curl = 8;
    if (spec.ik === "pen") {
      wrist = (this.penW || this._sheetPoint(300, 300)).clone().addScaledVector(fwd, -0.095).addScaledVector(left, s * 0.062); wrist.y += 0.075;
      handQ = euler(-62, 0, -s * 14); curl = 62;
    } else if (spec.ik === "flat" || spec.ik === "icon") {
      const palm = spec.ik === "icon" ? this._sheetPoint(300, LINE_Y[12]) : a.root.position.clone().addScaledVector(fwd, spec.fwd).addScaledVector(left, s * spec.side);
      palm.y = TABLE_Z + 0.016;
      wrist = palm.addScaledVector(fwd, -0.055); wrist.y += 0.008;
      handQ = euler(-86, 0, 0); curl = 3;
    } else if (spec.ik === "actor") {
      const at = this._place(spec.id, ctx.shot, ctx.lt).p;
      wrist = toW(at[0], at[1], (at[2] || 0) + spec.z);
      const away = a.root.position.clone().sub(wrist).setY(0).normalize();
      wrist.addScaledVector(away, 0.20);
      curl = 30;
    } else { wrist = toW(...spec.at); }
    const S = a.b["ua" + side].position, T = a.b.body.worldToLocal(wrist.clone());
    const dir = T.clone().sub(S), want = dir.length(), d = clamp(want, 0.12, a.l1 + a.l2 - 0.004);
    if (this.report && want > d + 0.02) this.report.push(`${ctx.id} ${side} hand short by ${(want - d).toFixed(2)} m`);
    dir.normalize();
    const ca = clamp((a.l1 * a.l1 + d * d - a.l2 * a.l2) / (2 * a.l1 * d), -1, 1);
    const pole = new THREE.Vector3(s * 0.7, -1, -0.5); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const up = dir.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca));
    const elbow = S.clone().addScaledVector(up, a.l1), fore = S.clone().addScaledVector(dir, d).sub(elbow).normalize();
    const uaQ = new THREE.Quaternion().setFromUnitVectors(DOWN, up), faAbs = new THREE.Quaternion().setFromUnitVectors(DOWN, fore);
    const ha = handQ ? faAbs.clone().invert().multiply(a.b.body.quaternion.clone().invert()).multiply(handQ) : new THREE.Quaternion();
    return { ua: uaQ, fa: uaQ.clone().invert().multiply(faAbs), ha, curl };
  }

  _pose(id, key, a, shot, lt, dur, speaking, seed, sp) {
    const pp = shot.pose?.[id] || "idle";
    const [A, B] = (Array.isArray(pp) ? pp : [pp, pp]).map((n) => { if (!POSES[n]) throw new Error(`unknown pose ${n}`); return POSES[n]; });
    const [p0, p1] = shot.poseAt || [dur * 0.15, dur * 0.65], u = A === B ? 0 : smooth((lt - p0) / (p1 - p0));
    const b = a.b, ctx = { shot, lt, id, speed: sp.speed, phase: (sp.walked / 0.62) * Math.PI };
    const breath = Math.sin(lt * 1.5 + seed * 5);
    b.body.quaternion.copy(euler(lerp(A.lean || 0, B.lean || 0, u) + breath * 0.5 + (speaking ? Math.sin(lt * 2.3) * 0.9 : 0), 0, 0));
    if (b.legL) { const w = sp.speed ? Math.sin(ctx.phase) * 24 : 0; b.legL.rotation.x = -w * D; b.legR.rotation.x = w * D; }
    a.root.position.y += sp.speed ? Math.abs(Math.cos(ctx.phase)) * 0.018 : 0;
    a.root.updateMatrixWorld(true);

    for (const side of ["L", "R"]) {
      const solve = (P) => {
        let spec = P[side];
        if (LAP[key] && (spec === REST || (id === "ark" && side === "R"))) spec = LAP[key];
        else if (id === "ark" && side === "R") spec = REST;                 // his right side is paralysed, whatever the pose says
        return spec.ik ? this._armIK(spec, side, a, ctx) : this._armAngles(spec, side, ctx);
      };
      const p = solve(A), q = u ? solve(B) : p;
      for (const k of ["ua", "fa", "ha"]) b[k + side].quaternion.copy(p[k]).slerp(q[k], u);
      b["fi" + side].rotation.x = lerp(p.curl, q.curl, u) * D;
    }

    // head and eyes
    a.root.updateMatrixWorld(true);
    const P = u > 0.5 ? B : A;
    const ev = P.look && !shot.look?.[id] ? [[0, P.look]] : this._gaze(shot, id);
    const aim = (name) => {
      const v = b.body.worldToLocal(this._target(name, id, key, shot, lt)).sub(b.head.position); v.y -= 0.13;
      return [Math.atan2(v.x, v.z) / D, -Math.atan2(v.y, Math.hypot(v.x, v.z)) / D];
    };
    let i = 0; while (i < ev.length - 1 && ev[i + 1][0] <= lt) i++;
    const now = aim(ev[i][1]), was = i ? aim(ev[i - 1][1]) : now;
    const head = ([y, p]) => [clamp(y * 0.78, -62, 62), clamp(p * 0.5, -24, 21)];
    const hu = i ? smooth((lt - ev[i][0]) / 0.75) : 1, eu = i ? smooth((lt - ev[i][0]) / 0.16) : 1;
    const h0 = head(was), h1 = head(now);
    let hy = lerp(h0[0], h1[0], hu), hp = lerp(h0[1], h1[1], hu);
    const fixed = [A.head, B.head];
    if (fixed[0] || fixed[1]) {
      const f0 = fixed[0] || [hp, hy], f1 = fixed[1] || [hp, hy];
      hp = lerp(f0[0], f1[0], u); hy = lerp(f0[1], f1[1], u);
    }
    const still = P.sleep ? 0 : 1;
    b.head.quaternion.copy(euler(hp + breath * 0.4 + (speaking ? Math.sin(lt * 5.1) * 1.5 : 0), hy + still * Math.sin(lt * 0.7 + seed * 9) * 1.2, still * Math.sin(lt * 0.5 + seed * 4) * 1.4));
    const saccade = Math.floor(lt * 1.3 + seed * 7), jx = (hash(saccade + seed) - 0.5) * 3, jy = (hash(saccade * 1.7 + seed) - 0.5) * 2;
    const free = fixed[0] || fixed[1];
    const ex = free ? 4 : clamp(lerp(was[1], now[1], eu) - hp, -20, 26) + jy, ey = free ? jx : clamp(lerp(was[0], now[0], eu) - hy, -30, 30) + jx;
    for (const s of ["L", "R"]) b["eye" + s].quaternion.copy(euler(ex, ey, 0));

    // blink every 2.5 to 5.5 seconds, never in step with the others
    const slot = 4.0, n = Math.floor(lt / slot + seed), at = (n - seed + 0.2 + hash(n * 3.1 + seed * 17) * 0.6) * slot, dt = lt - at;
    let closed = Math.abs(dt) < 0.11 ? 1 - Math.abs(dt) / 0.11 : 0;
    if (P.sleep) closed = 1;
    const base = shot.lids?.[id] ?? (id === "ark" ? -35 : -43);
    b.lidL.rotation.x = lerp(base + ex * 0.6, 58, closed) * D;
    b.lidR.rotation.x = lerp(base + ex * 0.6 + (id === "ark" ? 14 : 0), 58, closed) * D;
    const open = speaking ? 1 + 2.6 * Math.abs(Math.sin(lt * 7.3) * Math.sin(lt * 4.1 + 1)) : shot.mouth?.[id] ?? 1;
    b.mouth.scale.set(speaking ? 0.95 : 1, open, 1);
    b.mouth.rotation.z = id === "ark" ? -9 * D : 0;                         // the stroke pulls his mouth down on the right
    return u > 0.02 ? B.hold || [] : A.hold || []; // a prop is picked up at the very start of the movement
  }

  // Puts the held props in the hands (or back on the set).
  _placeProps(shot, held) {
    const kitchen = shot.set === "kitchen", P = this.props;
    for (const g of Object.values(P)) g.visible = false;
    P.icon.visible = kitchen;
    P.bottle.visible = kitchen && shot.scene >= 4; P.bottle.position.copy(toW(0.40, -0.20, TABLE_Z));
    if (kitchen) { P.pencil.visible = true; P.pencil.position.copy(toW(this.sheetX + 0.22, -0.27, TABLE_Z + 0.005)); P.pencil.quaternion.copy(euler(90, 25, 0)); }
    if (shot.set === "yard") { P.axe.visible = true; P.axe.position.copy(toW(1.5, -1.0, 0.95)); P.axe.quaternion.copy(euler(14, 90, 0)); }
    const v = new THREE.Vector3(), q = new THREE.Quaternion();
    for (const [name, a, id] of held) {
      const g = P[name], hand = a.b[name === "psalter" || name === "lantern" ? "haL" : "haR"];
      g.visible = true;
      hand.updateWorldMatrix(true, false); hand.getWorldQuaternion(q);
      g.position.copy(hand.localToWorld(v.set(0, -0.082, name === "axe" ? 0 : -0.008)));
      if (name === "lantern") g.quaternion.copy(a.root.quaternion);
      else if (name === "statement") g.quaternion.copy(a.root.quaternion).multiply(euler(168, 0, 0)); // held upright
      else if (name === "pencil") {
        const yaw = a.root.rotation.y, back = new THREE.Vector3(-Math.sin(yaw) * 0.5, 1, -Math.cos(yaw) * 0.5).add(new THREE.Vector3(-Math.cos(yaw) * 0.25, 0, Math.sin(yaw) * 0.25)).normalize();
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), back);
        g.position.copy(this.penW).addScaledVector(back, 0.065);
      } else g.quaternion.copy(q);
      if (name === "psalter") {                                             // open across both hands, tilted to the reader
        a.b.haR.updateWorldMatrix(true, false);
        g.position.add(a.b.haR.localToWorld(v.set(0, -0.082, 0))).multiplyScalar(0.5); g.position.y += 0.035;
        g.quaternion.copy(a.root.quaternion).multiply(euler(-112, 0, 0));
        g.position.sub(v.set(0, -0.05, 0).applyQuaternion(g.quaternion));
      }
    }
    const L = this.lights.lant;
    if (shot.lantern === "table") { P.lantern.visible = true; P.lantern.position.copy(toW(0.33, 0.20, TABLE_Z + 0.30)); P.lantern.quaternion.identity(); }
    L.intensity = P.lantern.visible ? 0.75 : 0;
    if (P.lantern.visible) L.position.copy(P.lantern.position).add(v.set(0, -0.12, 0.10));
  }

  // Draws one shot at local time lt (seconds). `ink` = { state, active: [key, progress] } from the film's handwriting timeline.
  applyShot(shot, lt, dur, speaker, ink) {
    this.setSet(shot.set);
    this.arkKey = shot.ark || ARK_MODEL[shot.set];
    const eased = smooth(lt / Math.max(dur, 0.001)), kitchen = shot.set === "kitchen";

    // the paper
    this.sheetX = shot.scene >= 11 ? 0.05 : -0.24;
    this.sheetMesh.visible = kitchen; this.sheetMesh.position.copy(toW(this.sheetX, 0, TABLE_Z));
    this.letter.visible = !!shot.letter; this.letter.position.copy(toW(this.sheetX - 0.02, 0.01, TABLE_Z + 0.004));
    if (kitchen && this.sheet.draw(ink.state)) this.sheetMesh.material.map.needsUpdate = true;
    const [key, prog] = ink.active || ["12", 1], pen = this.sheet.pen(key, prog);
    this.penW = this._sheetPoint(pen[0], pen[1], TABLE_Z + 0.001);
    if (prog >= 1) this.penW.y += 0.03; // pencil lifted

    for (const a of Object.values(this.actors)) a.root.visible = false;
    const held = [], shown = [];
    const camFirst = !shot.cam.cu;
    if (camFirst) this._camera(shot, eased);
    ["lyu", "ole", "tim", "zoy", "ark"].forEach((id, n) => {
      if (!(shot.cast?.[id] || shot.move?.[id] || shot.pose?.[id] || shot.items.some((it) => it.id === id))) return;
      const k = id === "ark" ? this.arkKey : id, a = this.actors[k], at = this._place(id, shot, lt);
      a.root.visible = true;
      a.root.position.copy(toW(at.p[0], at.p[1], at.p[2] || 0));
      a.root.rotation.set(0, (at.p[3] || 0) * D, 0);
      a.shadow.visible = k !== "bed" && !(at.p[2] > 0.05);
      for (const h of this._pose(id, k, a, shot, lt, dur, speaker === id, 0.13 + n * 0.21, at)) held.push([h, a, id]);
      // point-of-view shots keep only the arms and hands of the person looking
      for (const n of ["skirt", "legL", "legR", "body"]) a.b[n]?.children.forEach((m) => { if (m.isMesh) m.visible = shot.pov !== id; });
      a.b.head.visible = shot.pov !== id;
      shown.push([id, k, a]);
    });
    this._placeProps(shot, held);
    if (!camFirst) this._camera(shot, eased);

    const L = LIGHTS[shot.light || "lamp"];
    this.lights.amb.intensity = L.amb; this.lights.moon.intensity = L.moon; this.lights.fill.intensity = L.fill;
    this.lights.lamp.intensity = kitchen ? L.lamp : 0; this.lights.stove.intensity = kitchen ? L.stove : 0;
    this.lights.moon.position.copy(shot.set === "frontroom" ? toW(0.6, -6, 4) : toW(-4, 8, 10));
    this.renderer.setClearColor(L.sky, 1);
    for (const m of this.outside) { m.color.copy(m.userData.color).multiplyScalar(L.out); m.emissiveIntensity = m.userData.glow * L.out; }
    this.renderer.render(this.scene, this.camera);
    this.shown = shown;
  }

  _camera(shot, u) {
    const c = shot.cam, cam = this.camera;
    if (c.cu) {
      // close-up: cu = actor, a = degrees off the face (positive: towards the character's left), d = metres, z = camera height offset
      const k = c.cu === "ark" ? this.arkKey : c.cu, r = this.actors[k], f = r.b.head.getWorldPosition(new THREE.Vector3());
      f.y += 0.11;
      const yaw = r.root.rotation.y + c.a * D, d = lerp(c.d, c.d2 ?? c.d, u);
      cam.position.set(f.x + Math.sin(yaw) * d, f.y + (c.z || 0), f.z + Math.cos(yaw) * d);
      f.y += c.look || 0;
      cam.fov = c.fov || 28; cam.updateProjectionMatrix(); cam.lookAt(f);
      return;
    }
    const v = Array.isArray(c) ? c : c.from.map((x, i) => lerp(x, c.to[i], u));
    cam.fov = v[6]; cam.updateProjectionMatrix();
    cam.position.copy(toW(v[0], v[1], v[2])); cam.lookAt(toW(v[3], v[4], v[5]));
    cam.updateMatrixWorld(true);
  }

  // The film is always framed 16:9; the canvas is letterboxed to that ratio by main.js.
  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = 16 / 9;
    this.camera.updateProjectionMatrix();
  }
}
