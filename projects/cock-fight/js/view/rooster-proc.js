/* Procedural cartoon rooster built from primitives, with code-driven poses.
   Used while the Blender models load and whenever a model fails: same pivots as the Blender rig. */
import * as THREE from '../../../../games/_vendor/three.module.js';

const toon = (color, opts = {}) => new THREE.MeshToonMaterial({ color, ...opts });

function piv(name, parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g;
}
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m;
}

const SPH = new THREE.SphereGeometry(1, 14, 10);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);

export function buildProcRooster(def) {
  const c = def.colors;
  const M = { body: toon(c.body), belly: toon(c.belly), comb: toon(c.comb), beak: toon(c.beak), legs: toon(c.legs), gear: toon(c.gear), tail: toon(c.tail),
    eye: new THREE.MeshBasicMaterial({ color: 0xffffff }), pupil: new THREE.MeshBasicMaterial({ color: 0x111111 }) };
  const root = new THREE.Group(); root.name = 'rooster';
  const hips = piv('hips', root, 0, 0.42, 0);
  const body = piv('body', hips, 0, 0, 0);
  mesh(SPH, M.body, body, 0, 0.16, 0, 0.27, 0.3, 0.24);
  mesh(SPH, M.belly, body, 0.1, 0.12, 0, 0.18, 0.22, 0.19);
  // tail fan
  const tail = piv('tail', body, -0.22, 0.2, 0);
  for (let i = 0; i < 5; i++) {
    const f = mesh(SPH, i % 2 ? M.tail : M.body, tail, -0.08, 0.06 + i * 0.03, (i - 2) * 0.05, 0.05, 0.22, 0.04);
    f.rotation.z = 0.6 - i * 0.08; f.rotation.x = (i - 2) * 0.18;
  }
  const neck = piv('neck', body, 0.1, 0.38, 0);
  mesh(SPH, M.body, neck, 0, 0.04, 0, 0.12, 0.14, 0.12);
  const head = piv('head', neck, 0.02, 0.17, 0);
  mesh(SPH, M.body, head, 0, 0, 0, 0.15, 0.14, 0.14);
  for (let i = 0; i < 3; i++) mesh(SPH, M.comb, head, -0.06 + i * 0.05, 0.14 + (i === 1 ? 0.03 : 0), 0, 0.045, 0.065, 0.025);
  const beak = mesh(CONE, M.beak, head, 0.17, -0.01, 0, 0.05, 0.12, 0.05); beak.rotation.z = -Math.PI / 2;
  mesh(SPH, M.comb, head, 0.1, -0.1, 0, 0.035, 0.06, 0.03);
  for (const s of [-1, 1]) {
    mesh(SPH, M.eye, head, 0.08, 0.04, s * 0.1, 0.045, 0.05, 0.03);
    mesh(SPH, M.pupil, head, 0.11, 0.04, s * 0.115, 0.02, 0.026, 0.015);
  }
  const wings = {};
  for (const [s, n] of [[1, 'l'], [-1, 'r']]) {
    const sh = piv(`wing_${n}`, body, 0.02, 0.28, s * 0.22);
    mesh(SPH, M.body, sh, 0, -0.08, 0, 0.08, 0.16, 0.06);
    const hand = piv(`hand_${n}`, sh, 0.02, -0.2, 0);
    mesh(SPH, def.gear === 'gloves' ? M.gear : M.tail, hand, 0, 0, 0, 0.075, 0.075, 0.075);
    wings[n] = { sh, hand };
  }
  const legs = {};
  for (const [s, n] of [[1, 'l'], [-1, 'r']]) {
    const th = piv(`thigh_${n}`, hips, 0, 0, s * 0.09);
    mesh(CYL, M.legs, th, 0, -0.18, 0, 0.025, 0.36, 0.025);
    const ft = piv(`foot_${n}`, th, 0, -0.38, 0);
    for (const a of [-0.5, 0, 0.5]) { const t = mesh(CYL, M.legs, ft, 0.05, 0, Math.sin(a) * 0.04, 0.015, 0.12, 0.015); t.rotation.z = Math.PI / 2; t.rotation.y = a; }
    legs[n] = { th, ft };
  }
  // signature gear
  if (def.gear === 'belt' || def.gear === 'band') mesh(CYL, M.gear, def.gear === 'belt' ? body : head, 0, def.gear === 'belt' ? 0.05 : 0.06, 0, def.gear === 'belt' ? 0.26 : 0.152, 0.05, def.gear === 'belt' ? 0.24 : 0.142);
  if (def.gear === 'crown') { const cr = mesh(CYL, toon('#ffd23c'), head, -0.02, 0.2, 0, 0.08, 0.07, 0.08); cr.scale.set(0.08, 0.07, 0.08); }
  if (def.gear === 'cape') { const cp = mesh(SPH, M.gear, body, -0.14, 0.18, 0, 0.12, 0.3, 0.26); }
  if (def.gear === 'mask') mesh(SPH, M.gear, head, 0.06, 0.04, 0, 0.13, 0.05, 0.155);
  if (def.gear === 'hood') mesh(SPH, M.gear, head, -0.01, 0.03, 0, 0.16, 0.12, 0.155);
  if (def.gear === 'robe') mesh(CYL, M.gear, body, 0, 0.12, 0, 0.275, 0.08, 0.25);
  root.scale.setScalar(def.size);
  const parts = { hips, body, neck, head, tail, wings, legs };
  return { object: root, parts, kind: 'proc' };
}

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

/** Pose the procedural rooster from a "view pose": { anim, p (0..1 progress), time (s) }. */
export function poseProc(r, pose) {
  const P = r.parts, { anim, p, time } = pose;
  const bob = Math.sin(time * 6) * 0.015;
  // defaults: idle boxing stance
  let hipsY = 0.42 + bob, bodyRz = -0.12, bodyRx = 0, neckRz = 0.1, headRz = 0, tailRz = 0;
  let wl = [-0.9, 0.4], wr = [-0.7, 0.3];   // [shoulder rot z, hand forward]
  let legL = 0.25, legR = -0.2, hipsX = 0, spin = 0, squash = 1;
  switch (anim) {
    case 'jab': { const k = p < 0.55 ? ease(p / 0.55) : 1 - ease((p - 0.55) / 0.45);
      wl = [lerp(-0.9, -1.75, k), lerp(0.4, 0.05, k)]; bodyRz = -0.12 - 0.25 * k; hipsX = 0.08 * k; break; }
    case 'heavy': { const back = p < 0.6 ? ease(p / 0.6) : 0; const go = p >= 0.6 ? 1 - ease((p - 0.6) / 0.4) : 0;
      wr = [lerp(-0.7, 0.9, back) + (p >= 0.6 ? lerp(-2.0, -0.7, 1 - go) : 0), 0.3]; bodyRz = -0.12 + 0.35 * back - 0.5 * go; hipsX = -0.08 * back + 0.14 * go; break; }
    case 'special': { const k = Math.sin(p * Math.PI); bodyRz = -0.3 * k; wl = [-1.6 * k - 0.4, 0.1]; wr = [-1.6 * k - 0.4, 0.1]; spin = r.special === 'tornado' ? p * Math.PI * 6 : 0; hipsY += 0.12 * k; break; }
    case 'block': wl = [-2.2, 0.0]; wr = [-2.1, 0.0]; bodyRz = 0.15; neckRz = -0.2; hipsY -= 0.03; break;
    case 'dodge': { const k = Math.sin(p * Math.PI); hipsX = -0.35 * k; bodyRz = 0.5 * k; hipsY -= 0.08 * k; break; }
    case 'hit': { const k = 1 - p; bodyRz = 0.5 * k; neckRz = 0.5 * k; hipsX = -0.12 * k; wl = [0.4 * k - 0.9, 0.4]; wr = [0.6 * k - 0.7, 0.3]; squash = 1 - 0.1 * k; break; }
    case 'dizzy': bodyRz = Math.sin(time * 5) * 0.25; headRz = Math.sin(time * 7) * 0.3; wl = [0.2, 0.4]; wr = [0.3, 0.3]; break;
    case 'taunt': bodyRz = 0.2; wl = [-2.8 + Math.sin(time * 14) * 0.3, 0.2]; wr = [0.6, 0.2]; neckRz = -0.3; tailRz = Math.sin(time * 16) * 0.3; hipsY += Math.abs(Math.sin(time * 10)) * 0.05; break;
    case 'ko': { const k = ease(Math.min(1, p * 1.5)); bodyRz = 1.3 * k; hipsY = lerp(0.42, 0.2, k); hipsX = -0.25 * k; neckRz = 0.4 * k; wl = [0.8, 0.4]; wr = [0.9, 0.4]; legL = 1.2 * k; legR = 1.0 * k; break; }
    case 'victory': wl = [-3.0, 0.1]; wr = [-2.9 + Math.sin(time * 9) * 0.2, 0.1]; bodyRz = 0.15; neckRz = -0.35; hipsY += Math.abs(Math.sin(time * 6)) * 0.08; break;
    case 'walk': legL = Math.sin(time * 12) * 0.5; legR = -legL; hipsY += Math.abs(Math.sin(time * 12)) * 0.03; break;
  }
  P.hips.position.set(hipsX, hipsY, 0);
  P.hips.rotation.y = spin;
  P.body.rotation.set(bodyRx, 0, bodyRz);
  P.body.scale.set(1, squash, 1);
  P.neck.rotation.z = neckRz; P.head.rotation.z = headRz; P.tail.rotation.z = tailRz;
  P.wings.l.sh.rotation.z = wl[0]; P.wings.l.hand.position.x = 0.02 + wl[1] * 0.3;
  P.wings.r.sh.rotation.z = wr[0]; P.wings.r.hand.position.x = 0.02 + wr[1] * 0.3;
  P.legs.l.th.rotation.z = legL; P.legs.r.th.rotation.z = legR;
  P.legs.l.ft.rotation.z = -legL * 0.6; P.legs.r.ft.rotation.z = -legR * 0.6;
}
