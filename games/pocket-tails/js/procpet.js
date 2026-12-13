/* Pocket Tails: the procedural pet. Same skeleton names and clip names as the Blender model (pets.glb), built from ellipsoids so the game
   runs before any .glb exists (and as the fallback if one fails to load). The joint table below mirrors blender/pets.py.
   Facing: the pet looks towards -z, +x is its right, y is up. Rotation +rx swings a hanging leg forward and lifts a pitched part up. */
import { THREE, coatMaterial, outlineMaterial, toon, setCoat } from './gfx.js';

export const PERIOD = { idle: 5, walk: 1 / 1.4, run: 1 / 2.6, sleep: 1 / 0.3, eat: 5, beg: 1, happy: 2, sniff: 2.5, lie: 2.5, sulk: 1, groom: 1.25, sitidle: 6 };
export const CLIP_META = {
  idle: { loop: true }, walk: { loop: true }, run: { loop: true }, sit: { hold: true, dur: 0.5 }, sleep: { loop: true }, eat: { loop: true }, beg: { loop: true },
  happy: { loop: true }, speak: { dur: 0.7 }, paw: { dur: 1.5 }, spin: { dur: 1.2 }, roll: { dur: 1.8 }, dead: { hold: true, dur: 1.1 }, jump: { dur: 1.0 },
  highfive: { dur: 1.5 }, pounce: { dur: 1.0 }, sniff: { loop: true }, shake: { dur: 1.1 }, lie: { loop: true }, sulk: { loop: true }, groom: { loop: true }, stretch: { dur: 1.7 },
  sitidle: { loop: true }, bow: { dur: 1.2 },
};
export const CLIP_NAMES = Object.keys(CLIP_META);

export const J = ['body', 'hips', 'chest', 'neck', 'head', 'earL', 'earR', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'flL', 'flR', 'flpL', 'flpR', 'hlL', 'hlR', 'hlpL', 'hlpR'];
export const JI = Object.fromEntries(J.map((n, i) => [n, i]));
export const PARENT = { body: 'root', hips: 'body', chest: 'body', neck: 'chest', head: 'neck', earL: 'head', earR: 'head', tail1: 'hips', tail2: 'tail1', tail3: 'tail2', tail4: 'tail3', tail5: 'tail4', tail6: 'tail5', flL: 'chest', flR: 'chest', flpL: 'flL', flpR: 'flR', hlL: 'hips', hlR: 'hips', hlpL: 'hlL', hlpR: 'hlR' };

export const SPEC = {
  dog: {
    pivot: { root: [0, 0, 0], body: [0, 0.3, 0], hips: [0, 0.36, 0.16], chest: [0, 0.38, -0.14], neck: [0, 0.5, -0.27], head: [0, 0.58, -0.34], earL: [-0.1, 0.69, -0.37], earR: [0.1, 0.69, -0.37],
      tail1: [0, 0.41, 0.31], tail2: [0, 0.46, 0.39], tail3: [0, 0.53, 0.44], tail4: [0, 0.6, 0.455], tail5: [0, 0.67, 0.44], tail6: [0, 0.72, 0.405], flL: [-0.1, 0.34, -0.2], flR: [0.1, 0.34, -0.2], flpL: [-0.1, 0.1, -0.21], flpR: [0.1, 0.1, -0.21],
      hlL: [-0.11, 0.33, 0.2], hlR: [0.11, 0.33, 0.2], hlpL: [-0.1, 0.1, 0.2], hlpR: [0.1, 0.1, 0.2] },
    parts: [
      ['hips', [0, 0.37, 0.17], [0.17, 0.17, 0.2], 0, [0, 0.2, 0.2]], ['chest', [0, 0.39, -0.14], [0.17, 0.18, 0.2], 0, [0, 0.5, 0.2]], ['neck', [0, 0.52, -0.28], [0.095, 0.12, 0.095], 0, [0, 0.25, 0.6]],
      ['head', [0, 0.6, -0.4], [0.175, 0.155, 0.15], 0, [0, 0, 0.9]], ['head', [0, 0.55, -0.53], [0.08, 0.065, 0.09], 0, [0.7, 1, 0.2], 'muzzle'],
      ['flL', [-0.1, 0.22, -0.2], [0.058, 0.13, 0.058], 0, [0.2, 0.3, 0]], ['flR', [0.1, 0.22, -0.2], [0.058, 0.13, 0.058], 0, [0.2, 0.3, 0]],
      ['flpL', [-0.1, 0.045, -0.215], [0.065, 0.05, 0.08], 0, [1, 0.8, 0]], ['flpR', [0.1, 0.045, -0.215], [0.065, 0.05, 0.08], 0, [1, 0.8, 0]],
      ['hlL', [-0.11, 0.25, 0.2], [0.075, 0.14, 0.09], 0, [0.1, 0.2, 0.1]], ['hlR', [0.11, 0.25, 0.2], [0.075, 0.14, 0.09], 0, [0.1, 0.2, 0.1]],
      ['hlpL', [-0.1, 0.045, 0.19], [0.065, 0.05, 0.085], 0, [1, 0.8, 0]], ['hlpR', [0.1, 0.045, 0.19], [0.065, 0.05, 0.085], 0, [1, 0.8, 0]],
    ],
    tail: { pts: [[0, 0.41, 0.31], [0, 0.46, 0.39], [0, 0.53, 0.44], [0, 0.6, 0.455], [0, 0.67, 0.44], [0, 0.72, 0.405], [0, 0.75, 0.36]], rs: [0.04, 0.05, 0.058, 0.06, 0.055, 0.045, 0.032] },
    earsPerk: [['earL', [-0.1, 0.75, -0.37], [0.05, 0.1, 0.035], 0.25], ['earR', [0.1, 0.75, -0.37], [0.05, 0.1, 0.035], -0.25]],
    earsDrop: [['earL', [-0.18, 0.6, -0.37], [0.035, 0.11, 0.075], -0.15], ['earR', [0.18, 0.6, -0.37], [0.035, 0.11, 0.075], 0.15]],
    eye: { x: 0.075, y: 0.64, z: -0.525, sx: 0.03, sy: 0.036 }, nose: [0, 0.568, -0.615], mouth: [0, 0.515, -0.56], cheek: 0.13, cheekY: 0.58, collar: [0, 0.5, -0.27, 0.105], hat: [0, 0.74, -0.4], legH: 0.26,
  },
  cat: {
    pivot: { root: [0, 0, 0], body: [0, 0.26, 0], hips: [0, 0.3, 0.12], chest: [0, 0.31, -0.12], neck: [0, 0.4, -0.22], head: [0, 0.5, -0.27], earL: [-0.08, 0.6, -0.3], earR: [0.08, 0.6, -0.3],
      tail1: [0, 0.34, 0.25], tail2: [0, 0.38, 0.33], tail3: [0, 0.44, 0.39], tail4: [0, 0.52, 0.42], tail5: [0, 0.61, 0.43], tail6: [0, 0.7, 0.425], flL: [-0.08, 0.28, -0.16], flR: [0.08, 0.28, -0.16], flpL: [-0.08, 0.08, -0.17], flpR: [0.08, 0.08, -0.17],
      hlL: [-0.09, 0.28, 0.16], hlR: [0.09, 0.28, 0.16], hlpL: [-0.08, 0.08, 0.16], hlpR: [0.08, 0.08, 0.16] },
    parts: [
      ['hips', [0, 0.31, 0.13], [0.13, 0.135, 0.16], 0, [0, 0.2, 0.2]], ['chest', [0, 0.32, -0.12], [0.125, 0.135, 0.16], 0, [0, 0.5, 0.2]], ['neck', [0, 0.42, -0.23], [0.075, 0.095, 0.075], 0, [0, 0.25, 0.6]],
      ['head', [0, 0.52, -0.34], [0.15, 0.13, 0.125], 0, [0, 0, 0.9]], ['head', [0, 0.47, -0.44], [0.055, 0.04, 0.05], 0, [0.7, 1, 0.2], 'muzzle'],
      ['flL', [-0.08, 0.18, -0.16], [0.048, 0.11, 0.048], 0, [0.2, 0.3, 0]], ['flR', [0.08, 0.18, -0.16], [0.048, 0.11, 0.048], 0, [0.2, 0.3, 0]],
      ['flpL', [-0.08, 0.038, -0.175], [0.055, 0.042, 0.068], 0, [1, 0.8, 0]], ['flpR', [0.08, 0.038, -0.175], [0.055, 0.042, 0.068], 0, [1, 0.8, 0]],
      ['hlL', [-0.09, 0.2, 0.16], [0.065, 0.12, 0.08], 0, [0.1, 0.2, 0.1]], ['hlR', [0.09, 0.2, 0.16], [0.065, 0.12, 0.08], 0, [0.1, 0.2, 0.1]],
      ['hlpL', [-0.08, 0.038, 0.155], [0.055, 0.042, 0.072], 0, [1, 0.8, 0]], ['hlpR', [0.08, 0.038, 0.155], [0.055, 0.042, 0.072], 0, [1, 0.8, 0]],
    ],
    tail: { pts: [[0, 0.34, 0.25], [0, 0.38, 0.33], [0, 0.44, 0.39], [0, 0.52, 0.42], [0, 0.61, 0.43], [0, 0.7, 0.425], [0, 0.78, 0.41]], rs: [0.03, 0.028, 0.026, 0.025, 0.026, 0.028, 0.026] },
    earsPerk: [['earL', [-0.08, 0.63, -0.3], [0.05, 0.075, 0.03], 0.3, 'cone'], ['earR', [0.08, 0.63, -0.3], [0.05, 0.075, 0.03], -0.3, 'cone']],
    earsDrop: [['earL', [-0.1, 0.61, -0.31], [0.055, 0.045, 0.03], 1.0, 'cone'], ['earR', [0.1, 0.61, -0.31], [0.055, 0.045, 0.03], -1.0, 'cone']],
    eye: { x: 0.068, y: 0.54, z: -0.44, sx: 0.034, sy: 0.04 }, nose: [0, 0.482, -0.485], mouth: [0, 0.455, -0.47], cheek: 0.1, cheekY: 0.485, collar: [0, 0.4, -0.22, 0.082], hat: [0, 0.64, -0.3], legH: 0.2,
  },
};

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function ellipsoid(center, semi, pivot, rotZ, mask, cone) {
  const g = cone ? new THREE.ConeGeometry(1, 2, 8, 1) : new THREE.SphereGeometry(1, 14, 10);
  _e.set(0, 0, rotZ || 0); _q.setFromEuler(_e);
  _v.set(center[0] - pivot[0], center[1] - pivot[1], center[2] - pivot[2]); _s.set(semi[0], cone ? semi[1] * 0.5 : semi[1], semi[2]);
  _m4.compose(_v, _q, _s); g.applyMatrix4(_m4);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), pos = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const up = Math.max(0, Math.min(1, (pos.getY(i) + pivot[1] - (center[1] - semi[1])) / (2 * semi[1])));      // 0 at the bottom of the part, 1 at the top
    col[i * 3] = mask[0]; col[i * 3 + 1] = Math.max(mask[1], mask[1] > 0 && mask[1] < 0.35 ? (1 - up) * 0.9 : 0); col[i * 3 + 2] = mask[2] * up;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}


/* The tail is one continuous skinned tube swept along a smooth curve through the tail joints (tail1..tail6), each ring blended between the two nearest
   bones, so it bends like a real tail instead of six stacked beads. The same curve and radii are read by blender/pets.py (spec.tail). */
export const TAIL_BONES = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'];
export function tailCurve(tail, per = 6) {
  const P = tail.pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), n = P.length, out = [];
  const at = (i) => P[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < per; j++) {
    const t = j / per, t2 = t * t, t3 = t2 * t, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const v = new THREE.Vector3(); for (const k of ['x', 'y', 'z']) v[k] = 0.5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
    out.push({ p: v, seg: i + t });
  }
  out.push({ p: P[n - 1].clone(), seg: n - 1 });
  let len = 0; out[0].len = 0; for (let i = 1; i < out.length; i++) { len += out[i].p.distanceTo(out[i - 1].p); out[i].len = len; }
  for (const o of out) { o.a = o.len / len; const i = Math.min(n - 2, Math.floor(o.seg)), f = o.seg - i, k = f * f * (3 - 2 * f); o.r = tail.rs[i] + (tail.rs[i + 1] - tail.rs[i]) * k; }
  return out;
}
/** weights of arc fraction `a` on the six tail bones: each bone owns one span between joints, blended linearly from mid-span to mid-span */
export function tailWeights(tail, a) {
  const c = tailCurve(tail), nb = TAIL_BONES.length, A = []; for (let k = 0; k <= nb; k++) A.push(c.find((o) => o.seg >= k - 1e-6).a);
  const mid = []; for (let k = 0; k < nb; k++) mid.push((A[k] + A[k + 1]) / 2);
  if (a <= mid[0]) return [[0, 1]]; if (a >= mid[nb - 1]) return [[nb - 1, 1]];
  for (let k = 0; k < nb - 1; k++) if (a < mid[k + 1]) { const f = (a - mid[k]) / (mid[k + 1] - mid[k]); return [[k, 1 - f], [k + 1, f]]; }
  return [[nb - 1, 1]];
}
export function tailGeometry(tail, around = 10) {
  const c = tailCurve(tail), rings = [];
  const side = new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), U = new THREE.Vector3();
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(0, i - 1)].p, b = c[Math.min(c.length - 1, i + 1)].p; T.subVectors(b, a).normalize(); U.crossVectors(T, side).normalize();
    rings.push({ p: c[i].p, r: c[i].r, a: c[i].a, T: T.clone(), U: U.clone() });
  }
  const last = rings[rings.length - 1];
  for (const ph of [0.4, 0.75, 1.1, 1.4, 1.5707]) rings.push({ p: last.p.clone().addScaledVector(last.T, last.r * Math.sin(ph)), r: last.r * Math.cos(ph) + 0.0006, a: 1, T: last.T, U: last.U });
  const pos = [], nor = [], col = [], idx = [], si = [], sw = [];
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  rings.forEach((R) => {
    const wts = tailWeights(tail, R.a);
    for (let k = 0; k < around; k++) {
      const th = (k / around) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      pos.push(R.p.x + R.r * cs, R.p.y + R.r * sn * R.U.y, R.p.z + R.r * sn * R.U.z); nor.push(cs, sn * R.U.y, sn * R.U.z);
      const up = 0.5 + 0.5 * sn * R.U.y; col.push(smooth(0.5, 0.8, R.a), 0, 0.8 * up);
      const w = [0, 0, 0, 0], ix = [0, 0, 0, 0]; wts.forEach(([b, f], j) => { ix[j] = b; w[j] = f; }); si.push(...ix); sw.push(...w);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < around; k++) {
    const a = i * around + k, b = i * around + (k + 1) % around, c2 = a + around, d = b + around; idx.push(a, b, c2, b, d, c2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx);
  return g;
}

export class ProcPet {
  constructor(species) {
    this.species = species; this.spec = SPEC[species]; this.isProc = true;
    const sp = this.spec;
    this.root = new THREE.Group(); this.root.name = 'pet';
    this.joints = { root: this.root };
    for (const n of J) {
      const o = n.startsWith('tail') ? new THREE.Bone() : new THREE.Group(); o.name = n; const p = sp.pivot[n], pp = sp.pivot[PARENT[n]];
      o.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]); this.joints[n] = o; this.joints[PARENT[n]].add(o);
      o.userData.rest = o.position.clone();
    }
    this.coatMat = coatMaterial({ base: '#ffffff', patch: '#cccccc', cream: '#ffffff' }, 0);
    this.outMat = outlineMaterial();
    this.meshes = []; this.parts = {};
    const add = (jn, geo, name) => {
      const m = new THREE.Mesh(geo, this.coatMat); m.name = name || jn; m.frustumCulled = false; this.joints[jn].add(m); this.meshes.push(m);
      const o = new THREE.Mesh(geo, this.outMat); o.frustumCulled = false; o.name = 'outline'; m.add(o); this.parts[m.name] = m; return m;
    };
    for (const [jn, c, s, rz, mask, nm] of sp.parts) add(jn, ellipsoid(c, s, sp.pivot[jn], rz, mask), nm || jn + '_' + this.meshes.length);
    this.earGroups = { perk: [], drop: [] };
    for (const [kind, list] of [['perk', sp.earsPerk], ['drop', sp.earsDrop]]) for (const [jn, c, s, rz, cone] of list) {
      const m = add(jn, ellipsoid(c, s, sp.pivot[jn], rz, [1, 0, 1], !!cone), 'ear_' + kind + '_' + jn); this.earGroups[kind].push(m);
    }
    // the tail: one skinned tube over tail1..tail6
    this.root.updateMatrixWorld(true);
    const tailGeo = tailGeometry(sp.tail), tailBones = TAIL_BONES.map((n) => this.joints[n]);
    this.tailSkel = new THREE.Skeleton(tailBones);
    this.tailMesh = new THREE.SkinnedMesh(tailGeo, this.coatMat); this.tailMesh.name = 'tail'; this.tailMesh.frustumCulled = false; this.root.add(this.tailMesh); this.tailMesh.updateMatrixWorld(true); this.tailMesh.bind(this.tailSkel);
    const to = new THREE.SkinnedMesh(tailGeo, this.outMat); to.name = 'outline'; to.frustumCulled = false; this.root.add(to); to.updateMatrixWorld(true); to.bind(this.tailSkel, this.tailMesh.bindMatrix);
    this.parts.tail = this.tailMesh;
    // face: its own small meshes on the head joint (no coat shader)
    this.face = new THREE.Group(); this.joints.head.add(this.face);
    const dark = toon('#2a1a24'), white = toon('#ffffff'), pinkM = toon('#ff9fb4'), noseM = toon(species === 'dog' ? '#3a2a30' : '#e97c8e'), tongueM = toon('#ff8aa0'), mouthM = toon('#4a2230');
    const hp = sp.pivot.head, e = sp.eye;
    this.eyes = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(sx * e.x - hp[0], e.y - hp[1], e.z - hp[2]); this.face.add(eye);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), dark); ball.scale.set(e.sx, e.sy, 0.016); eye.add(ball);
      const hi = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), white); hi.scale.set(e.sx * 0.38, e.sy * 0.38, 0.01); hi.position.set(-sx * e.sx * 0.28, e.sy * 0.34, -0.012); eye.add(hi);
      const hi2 = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), white); hi2.scale.set(e.sx * 0.17, e.sy * 0.17, 0.008); hi2.position.set(sx * e.sx * 0.3, -e.sy * 0.3, -0.011); eye.add(hi2);
      if (species === 'cat') { const iris = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), toon('#f0c24a')); iris.scale.set(e.sx * 0.82, e.sy * 0.82, 0.012); iris.position.z = -0.004; eye.add(iris); ball.scale.z = 0.012; ball.position.z = 0.002; const pu = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), dark); pu.scale.set(e.sx * 0.28, e.sy * 0.7, 0.01); pu.position.z = -0.01; eye.add(pu); }
      this.eyes.push(eye);
      const ch = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), pinkM); ch.scale.set(0.028, 0.016, 0.008); ch.position.set(sx * sp.cheek - hp[0], sp.cheekY - hp[1], e.z + 0.0 - hp[2] + 0.002); ch.material = toon('#ffa3b8', { opacity: 0.7 }); this.face.add(ch);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), noseM); nose.scale.set(species === 'dog' ? 0.03 : 0.018, species === 'dog' ? 0.022 : 0.013, 0.02); nose.position.set(sp.nose[0] - hp[0], sp.nose[1] - hp[1], sp.nose[2] - hp[2]); this.face.add(nose);
    this.mouth = new THREE.Group(); this.mouth.position.set(sp.mouth[0] - hp[0], sp.mouth[1] - hp[1], sp.mouth[2] - hp[2]); this.face.add(this.mouth);
    const mo = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mouthM); mo.scale.set(0.035, 0.03, 0.02); this.mouth.add(mo);
    const tg = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), tongueM); tg.scale.set(0.022, 0.012, 0.016); tg.position.set(0, -0.016, -0.004); this.mouth.add(tg);
    if (species === 'cat') for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0008, 0.12, 4), white); w.rotation.z = Math.PI / 2 + k * 0.18 * sx; w.position.set(sx * 0.1 - hp[0], 0.482 + k * 0.012 - hp[1], -0.44 - hp[2] + 0.03); this.face.add(w);
    }
    this.mouth.scale.setScalar(0.001);
    // worn items attach here
    this.attach = { hat: new THREE.Group(), face: new THREE.Group(), collar: new THREE.Group() };
    this.joints.head.add(this.attach.hat); this.attach.hat.position.set(sp.hat[0] - hp[0], sp.hat[1] - hp[1], sp.hat[2] - hp[2]);
    this.joints.head.add(this.attach.face); this.attach.face.position.copy(this.attach.hat.position);
    this.joints.neck.add(this.attach.collar); const np = sp.pivot.neck; this.attach.collar.position.set(sp.collar[0] - np[0], sp.collar[1] - np[1], sp.collar[2] - np[2]);
    this.collarR = sp.collar[3];
    // animation state
    this.pose = new Float32Array(J.length * 3 + 3); this.poseB = new Float32Array(this.pose.length);
    this.cur = 'idle'; this.prev = null; this.t = 0; this.tPrev = 0; this.blend = 1; this.blendDur = 0.18; this.finished = false; this.speed = 1;
    this.expr = { blink: 0, happy: 0, mouth: 0, eyesClosed: 0 };
    this.morphs = {}; this.headRest = this.joints.head.position.clone();
    this.setMorphs({ snout: 0.5, drop: 0, chonk: 0, fluff: 0, tall: 0, curl: 0 });
    this.phase = Math.random() * 6;
  }
  /* ---- appearance ---- */
  setLook({ coat, pattern, morph, size = 1 }) {
    setCoat(this.coatMat, coat, pattern); this.setMorphs(morph); this.root.scale.setScalar(size); this.size = size;
  }
  setMorphs(m) {
    this.morphs = { ...this.morphs, ...m };
    const { snout, drop, chonk, fluff, tall, curl } = this.morphs;
    const dropOn = drop >= 0.5;
    for (const e of this.earGroups.perk) e.visible = !dropOn;
    for (const e of this.earGroups.drop) e.visible = dropOn;
    const b = this.joints.body, c = 1 + chonk * 0.18;
    b.scale.set(c, 1 + chonk * 0.06 + fluff * 0.04, 1 + fluff * 0.06);
    const legK = 1 + tall * 0.22;
    for (const n of ['flL', 'flR', 'hlL', 'hlR']) { this.joints[n].scale.set(1 + fluff * 0.1, legK, 1 + fluff * 0.1); }
    this.legBoost = (legK - 1) * this.spec.legH * 0.55;          // lifts the body a little when the legs are longer, so paws stay on the ground
    this.joints.head.scale.set(1 + fluff * 0.06, 1, 1 + (snout - 0.5) * 0.18);
    this.joints.tail1.scale.setScalar(1 + fluff * 0.2);
    this.tailCurl = curl;
  }
  setWear(slot, node) {
    const g = this.attach[slot]; while (g.children.length) g.remove(g.children[0]);
    if (node) g.add(node);
  }
  /* ---- animation ---- */
  play(name, { fade = 0.18, restart = false } = {}) {
    if (!CLIP_META[name]) name = 'idle';
    if (name === this.cur && !restart) return;
    this.prev = this.cur; this.tPrev = this.t; this.poseB.set(this.pose);
    this.cur = name; this.t = 0; this.blend = 0; this.blendDur = Math.max(0.01, fade); this.finished = false;
  }
  get clipDone() { return this.finished; }
  update(dt) {
    this.t += dt * this.speed; this.blend = Math.min(1, this.blend + dt / this.blendDur);
    const meta = CLIP_META[this.cur];
    let u;
    if (meta.loop) u = this.t; else { const d = meta.dur || 1; u = Math.min(1, this.t / d); if (this.t >= d) this.finished = true; }
    const P = this.pose; P.fill(0);
    evalClip(this.cur, u, this.t + this.phase, P, this.species, this.tailCurl);
    if (this.blend < 1) { const k = this.blend * this.blend * (3 - 2 * this.blend), B = this.poseB; for (let i = 0; i < P.length; i++) P[i] = B[i] + (P[i] - B[i]) * k; }
    for (let i = 0; i < J.length; i++) { const o = this.joints[J[i]]; o.rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
    const bd = this.joints.body, r = this.spec.pivot.body, o = J.length * 3;
    bd.position.set(r[0] + P[o], r[1] + P[o + 1] + this.legBoost, r[2] + P[o + 2]);
    // face
    const ex = this.expr, closed = Math.max(ex.blink, ex.eyesClosed), happy = ex.happy;
    for (const e of this.eyes) { e.scale.y = Math.max(0.08, 1 - closed * 0.92 - happy * 0.62); e.position.y = this.spec.eye.y - this.spec.pivot.head[1] + happy * 0.008; }
    const mo = Math.max(ex.mouth, happy * 0.35); this.mouth.scale.setScalar(mo < 0.02 ? 0.001 : 1); this.mouth.scale.y = mo < 0.02 ? 0.001 : 0.4 + mo * 1.1; this.mouth.scale.x = 1 + happy * 0.4;
  }
  setExpr(k, v) { this.expr[k] = v; }
  clipLoops(name) { return !!CLIP_META[name].loop; }
  jointWorld(name, out) { const j = this.joints[name] || this.joints.body; j.updateWorldMatrix(true, false); return out.setFromMatrixPosition(j.matrixWorld); }
  /** for raycast / UI: head and belly world positions */
  headPos(out) { return this.joints.head.getWorldPosition(out); }
}

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const ease = (x) => x * x * (3 - 2 * x);
const pulse = (u, a, b) => ease(Math.max(0, Math.min(1, (u - a) / (b - a)))) * (1 - ease(Math.max(0, Math.min(1, (u - (1 - b + a)) / (b - a)))));   // not used by all
const env = (u, a, b, c, d) => (u < a ? 0 : u < b ? ease((u - a) / (b - a)) : u < c ? 1 : u < d ? 1 - ease((u - c) / (d - c)) : 0);

/** Writes the pose of clip `name` at normalised time u (once-clips) or seconds u (loops) into P. Angles in radians. */
export function evalClip(name, u, tt, P, species, curl) {
  const R = (n, x = 0, y = 0, z = 0) => { const i = JI[n] * 3; P[i] += x; P[i + 1] += y; P[i + 2] += z; };
  const BODY = J.length * 3; const move = (x, y, z) => { P[BODY] += x; P[BODY + 1] += y; P[BODY + 2] += z; };
  const dog = species === 'dog';
  const wag = (amp, sp) => { for (let i = 1; i <= 6; i++) R('tail' + i, 0, 0, amp * sin(TAU * sp * tt - i * 0.45) * (0.3 + 0.04 * i)); };     // a wave that travels down the tail
  const TW = [0.5, 0.4, 0.35, 0.3, 0.2, 0.15], CW = [0.4, 0.3, 0.3, 0.25, 0.2, 0.15], BZ = [0.3, 0.28, 0.24, 0.2, 0.16, 0.12];
  const tailBase = (up) => { for (let i = 0; i < 6; i++) R('tail' + (i + 1), up * TW[i] + (curl || 0) * CW[i]); };
  const bendZ = (k) => { for (let i = 0; i < 6; i++) R('tail' + (i + 1), 0, 0, k * BZ[i]); };
  const legsRest = () => { };
  const gait = (f, stride, lift, bob) => {
    const ph = TAU * f * tt;
    for (const [leg, paw, side, diag] of [['flL', 'flpL', 0, 0], ['flR', 'flpR', 1, 0.5], ['hlR', 'hlpR', 1, 0], ['hlL', 'hlpL', 0, 0.5]]) {
      const a = ph + diag * TAU, sw = sin(a), up = Math.max(0, cos(a));
      const front = leg[0] === 'f';
      R(leg, stride * sw * (front ? 1 : 0.9)); R(paw, (front ? -1 : 1) * lift * up * 1.0 + (-0.25 * sw));
    }
    move(0, bob * abs(sin(ph)), 0); R('chest', 0.04 * sin(ph * 2)); R('head', -0.05 * stride * sin(ph * 2));
  };
  const sitPose = (k) => {                  // rump on the ground, front legs straight
    move(0, -0.15 * k * (dog ? 1 : 0.8), 0.06 * k); R('hips', -1.05 * k); R('hlL', 1.9 * k); R('hlR', 1.9 * k); R('hlpL', -0.9 * k); R('hlpR', -0.9 * k); R('chest', 0.5 * k); R('neck', -0.15 * k); R('head', -0.15 * k);
    R('flL', -0.05 * k); R('flR', -0.05 * k);
  };
  switch (name) {
    case 'idle': move(0, 0.004 * sin(TAU * 0.4 * tt), 0); R('chest', 0.012 * sin(TAU * 0.4 * tt)); R('head', 0.03 * sin(TAU * 0.2 * tt + 1), 0.04 * sin(TAU * 0.2 * tt)); tailBase(0.2); wag(dog ? 0.28 : 0.2, 0.4); R('earL', 0, 0, 0.05 * Math.max(0, sin(TAU * 0.2 * tt))); break;
    case 'walk': gait(1.4, 0.55, 0.5, 0.01); tailBase(0.3); wag(0.25, 1.4); break;
    case 'run': gait(2.6, 0.95, 0.8, 0.035); R('chest', -0.1); R('hips', 0.1); tailBase(0.5); wag(0.15, 2.6); R('neck', 0.1); break;
    case 'sit': case 'sitidle': { const k = name === 'sit' ? ease(Math.min(1, u * 2.2)) : 1; sitPose(k); tailBase(0.1); wag(0.2 * k, name === 'sit' ? 0.6 : 0.5); if (name === 'sitidle') { R('head', 0.04 * sin(TAU * tt / 3), 0.08 * sin(TAU * tt / 6)); } break; }
    case 'sleep': { const br = sin(TAU * 0.3 * tt); move(0, -0.17 + 0.005 * br, 0); R('flL', 1.0); R('flR', 1.0); R('flpL', -1.2); R('flpR', -1.2); R('hlL', 1.6); R('hlR', 1.6); R('hlpL', -1.4); R('hlpR', -1.4); R('neck', -0.5, 0, 0.5); R('head', -0.4, 0, 0.4); R('chest', 0.0, 0.25); R('hips', 0, -0.2); bendZ(2.0); R('earL', 0, 0, -0.3); R('earR', 0, 0, 0.3); break; }
    case 'eat': { const ch = sin(TAU * 2.2 * tt); R('neck', -0.75); R('head', -0.55 + 0.1 * ch); R('chest', -0.1); move(0, -0.02, -0.02); tailBase(0.2); wag(0.35, 1.2); break; }
    case 'beg': { const w = sin(TAU * 1.0 * tt); sitPose(1); R('chest', 0.5); move(0, 0.03, 0); R('flL', 1.5 + 0.2 * w); R('flR', 1.5 - 0.2 * w); R('flpL', -1.0); R('flpR', -1.0); R('head', 0.2, 0.12 * w); R('neck', 0.15); wag(0.3, 2.0); R('earL', 0, 0, 0.1); break; }
    case 'happy': { const b = abs(sin(TAU * 1.5 * tt)); move(0, 0.09 * b, 0); const ph = sin(TAU * 1.5 * tt); R('flL', -0.4 * b); R('flR', -0.4 * b); R('hlL', 0.5 * b); R('hlR', 0.5 * b); R('chest', 0.15 * ph); R('head', 0.15 * b); tailBase(0.5); wag(0.7, 4); R('earL', 0, 0, 0.2 * ph); R('earR', 0, 0, 0.2 * ph); break; }
    case 'speak': { const a = env(u, 0.0, 0.2, 0.7, 1); const j = sin(u * TAU * 3) * a; R('head', 0.4 * a + 0.05 * j); R('neck', 0.25 * a); R('chest', 0.12 * a); move(0, 0.01 * j, 0); tailBase(0.3); break; }
    case 'paw': { sitPose(env(u, 0, 0.18, 0.88, 1)); const a = env(u, 0.2, 0.34, 0.8, 0.92); R('flR', 1.45 * a + 0.2 * sin(u * 28) * a); R('flpR', -0.6 * a); R('head', 0.12 * a); wag(0.25 * a, 2); break; }
    case 'spin': { const s = ease(Math.max(0, Math.min(1, (u - 0.1) / 0.8))); P[JI.body * 3 + 1] += s * TAU; move(0, 0.06 * sin(Math.PI * s), 0); gait(3, 0.6, 0.5, 0); R('chest', 0.0); wag(0.5, 3); break; }
    case 'roll': { const s = ease(Math.max(0, Math.min(1, (u - 0.15) / 0.7))); P[JI.body * 3 + 2] += -s * TAU; move(0, -0.1 * sin(Math.PI * s) + 0.0, 0); R('flL', -0.9 * sin(Math.PI * s)); R('flR', -0.9 * sin(Math.PI * s)); R('hlL', 0.9 * sin(Math.PI * s)); R('hlR', 0.9 * sin(Math.PI * s)); R('head', 0.2 * sin(Math.PI * s)); const dc = env(u, 0, 0.1, 0.9, 1); R('chest', 0.1 * dc); break; }
    case 'dead': { const s = ease(Math.min(1, u * 1.4)); P[JI.body * 3 + 2] += 1.5 * s; move(0, -0.2 * s, 0.0); R('flL', 0.4 * s); R('flR', 0.6 * s); R('hlL', -0.3 * s); R('hlR', -0.3 * s); R('head', -0.3 * s, 0, 0.4 * s); R('neck', 0, 0, 0.3 * s); R('earL', 0, 0, -0.3 * s); R('earR', 0, 0, 0.3 * s); R('tail1', 0, 0, 0.5 * s); break; }
    case 'jump': { const c = env(u, 0, 0.22, 0.22, 0.3), a = u > 0.22 ? sin(Math.PI * Math.min(1, (u - 0.22) / 0.62)) : 0; move(0, -0.08 * c + 0.38 * a, -0.2 * a); R('flL', -0.9 * c + 1.3 * a); R('flR', -0.9 * c + 1.3 * a); R('hlL', 0.9 * c - 1.1 * a); R('hlR', 0.9 * c - 1.1 * a); R('chest', -0.1 * c + 0.35 * a); R('hips', 0.2 * c); R('head', 0.2 * a); tailBase(0.3); break; }
    case 'highfive': { const k = env(u, 0, 0.25, 0.8, 1); move(0, 0.1 * k, 0.08 * k); R('chest', 0.95 * k); R('hips', -0.35 * k); R('hlL', 0.3 * k); R('hlR', 0.3 * k); R('flL', 1.0 * k); const a = env(u, 0.3, 0.42, 0.7, 0.8); R('flR', 1.9 * k * a + 0.9 * k * (1 - a)); R('flpR', -0.4 * a); R('head', 0.05 * k - 0.2 * k, 0, 0); wag(0.4 * k, 2); break; }
    case 'pounce': { const wig = env(u, 0, 0.1, 0.38, 0.45) * sin(tt * 40) * 0.08; const c = env(u, 0, 0.3, 0.38, 0.45), a = u > 0.4 ? sin(Math.PI * Math.min(1, (u - 0.4) / 0.4)) : 0; move(wig, -0.1 * c + 0.2 * a, -0.35 * Math.min(1, Math.max(0, (u - 0.4) / 0.4))); R('chest', -0.3 * c + 0.3 * a); R('hips', 0.2 * c); R('flL', -0.6 * c + 1.4 * a); R('flR', -0.6 * c + 1.4 * a); R('hlL', 0.5 * c - 0.6 * a); R('hlR', 0.5 * c - 0.6 * a); R('head', -0.15 * c); R('tail1', 0, 0, 0.6 * sin(tt * 12) * c); break; }
    case 'sniff': { gait(0.4, 0.15, 0.1, 0); R('neck', -0.6); R('head', -0.4 + 0.12 * sin(TAU * 4 * tt)); R('chest', -0.1); move(0, -0.02, 0); tailBase(0.3); wag(0.2, 0.8); break; }
    case 'shake': { const a = env(u, 0.05, 0.15, 0.85, 1) * sin(TAU * 7 * u * 1.5); P[JI.body * 3 + 1] += a * 0.45; P[JI.head * 3 + 1] += -a * 0.5; R('earL', 0, 0, a * 0.8); R('earR', 0, 0, a * 0.8); R('tail1', 0, 0, a * 0.5); break; }
    case 'lie': { const br = sin(TAU * 0.4 * tt); P[JI.body * 3 + 2] += 3.14; move(0, -0.06 + 0.004 * br, 0); R('flL', 1.0 + 0.2 * sin(TAU * 0.8 * tt)); R('flR', 1.0 - 0.2 * sin(TAU * 0.8 * tt)); R('hlL', -0.5); R('hlR', -0.5); R('head', 0.1, 0, 0.3); R('tail1', 0, 0, 0.3); wag(0.3, 0.8); break; }
    case 'sulk': { sitPose(0.9); R('head', -0.5); R('neck', -0.3); R('earL', 0, 0, -0.3); R('earR', 0, 0, 0.3); bendZ(1.0); R('chest', -0.3); move(0, 0, 0); R('head', 0, 0.3); break; }
    case 'groom': { sitPose(1); const l = sin(TAU * 1.6 * tt); R('chest', -0.2); R('neck', -0.6); R('head', -0.5 + 0.15 * l); R('flL', 0.9); R('flpL', -0.9); R('hlR', 0.4); tailBase(0.0); break; }
    case 'stretch': { const k = env(u, 0, 0.25, 0.75, 1); R('chest', -0.55 * k); R('neck', 0.35 * k); R('flL', 0.7 * k); R('flR', 0.7 * k); R('hips', 0.35 * k); move(0, -0.03 * k, -0.04 * k); R('tail1', 0.5 * k); R('tail2', 0.3 * k); break; }
    case 'bow': { const k = env(u, 0, 0.25, 0.75, 1); R('chest', -0.7 * k); R('flL', 0.4 * k); R('flR', 0.4 * k); move(0, -0.08 * k, -0.04 * k); R('head', 0.3 * k); wag(0.6, 4); tailBase(0.5); break; }
    default: break;
  }
  void legsRest; void pulse;
}
