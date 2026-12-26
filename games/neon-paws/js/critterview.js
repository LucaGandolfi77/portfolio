/* Draws the animal friends (critters.js) with a few soft primitives, plus the kitten as a small Pip (the same model, another coat). */
import * as THREE from '../../_vendor/three.module.js';
import { mergeGeometries } from '../../_vendor/three-addons/BufferGeometryUtils.js';
import { createActor, setHat } from './world.js';
import { applyLook } from './look.js';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
/** Each friend is a couple of welded meshes with painted vertices, so a flock costs next to nothing. part: [geometry, colour, x, y, z, sx, sy, sz, rx] */
function weld(parts) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(), geos = parts.map(([g, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0]) => {
    g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, 0, 0)), new THREE.Vector3(sx, sy, sz))); const n = g.attributes.position.count, col = new Float32Array(n * 3), p = g.attributes.position; C.set(c);
    for (let i = 0; i < n; i++) { const k = 0.82 + 0.18 * Math.min(1, Math.max(0, p.getY(i) * 6)); col.set([C.r * k, C.g * k, C.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  });
  const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = true; m.frustumCulled = false; return m;
}
const ball = (r, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h), cone = (r, h) => new THREE.ConeGeometry(r, h, 6);
function birdMesh(tint) {
  const g = new THREE.Group(), dark = '#8a6a52', eyes = [-1, 1].map((s) => [ball(0.012, 6, 5), '#2a1f3a', 0.036 * s, 0.2, 0.122]);
  g.add(weld([[ball(0.09), tint, 0, 0.1, 0, 1, 0.9, 1.25], [ball(0.066), '#fbe9d2', 0, 0.082, 0.045, 1, 0.9, 1.05], [ball(0.055), tint, 0, 0.19, 0.09], [ball(0.04), dark, 0, 0.215, 0.078, 1.05, 0.6, 1.1], [cone(0.016, 0.045), '#ffb347', 0, 0.187, 0.15, 1, 1, 1, Math.PI / 2], ...eyes, [ball(0.04, 8, 5), dark, 0, 0.115, -0.17, 0.5, 0.3, 1.6]]));
  g.userData.wings = [-1, 1].map((s) => { const w = weld([[ball(0.07, 8, 6), '#a98b73', 0, 0, 0, 0.25, 0.7, 1.2], [ball(0.05, 7, 5), dark, 0.004 * s, -0.012, -0.045, 0.3, 0.55, 1.2]]); w.position.set(-0.09 * s, 0.12, 0); g.add(w); return w; });
  return g;
}
function frogMesh() {
  const g = new THREE.Group(), parts = [[ball(0.11, 12, 9), '#6fcf86', 0, 0.08, 0, 1.1, 0.8, 1], [ball(0.085, 10, 7), '#e6f5c8', 0, 0.062, 0.035, 1.05, 0.72, 0.98]];
  for (const s of [-1, 1]) parts.push([ball(0.04, 8, 6), '#8be09e', 0.06 * s, 0.17, 0.07], [ball(0.02, 7, 5), '#2a1f3a', 0.062 * s, 0.178, 0.1], [ball(0.007, 5, 4), '#ffffff', 0.056 * s, 0.186, 0.118], [ball(0.045, 8, 6), '#58b872', 0.1 * s, 0.04, -0.02, 0.6, 0.5, 1.3], [ball(0.016, 6, 5), '#ffb3c6', 0.07 * s, 0.085, 0.098]);
  g.add(weld(parts)); return g;
}
const SPARROW = ['#c9a27c', '#b98e6c', '#d8b48f', '#a98b73'];

export async function createCritterView(scene, adopt = (o) => o) {
  const group = new THREE.Group(); scene.add(group); let birds = [], frogs = [], kitten = null, kitActor = null;
  async function ensureKitten() {
    if (kitActor) return kitActor;
    kitActor = await createActor('models/pip.glb'); kitActor.root.scale.setScalar(0.55); applyLook(kitActor.root, { coat: '#b4bccb', stripes: true, marks: true, body: 0.5, fur: 0.35 }); kitActor.play('sit'); group.add(kitActor.root); adopt(kitActor.root); return kitActor;
  }
  return {
    group,
    set({ birdList = [], frogList = [], kit = null }) {
      for (const m of [...birds, ...frogs]) { group.remove(m.mesh); m.mesh.traverse((o) => o.geometry?.dispose()); }
      birds = birdList.map((b, i) => ({ s: b, mesh: birdMesh(SPARROW[i % SPARROW.length]) })); frogs = frogList.map((f) => ({ s: f, mesh: frogMesh() }));
      for (const m of [...birds, ...frogs]) { group.add(m.mesh); adopt(m.mesh); }
      kitten = kit; if (kit) ensureKitten().then((a) => { a.root.visible = true; }); else if (kitActor) kitActor.root.visible = false;
    },
    update(dt, { clock = 0, show = { birds: true, frogs: true } } = {}) {
      for (const { s, mesh } of birds) {
        mesh.visible = show.birds; mesh.position.set(s.x, s.y + (s.state === 'perch' ? Math.sin(s.hop * Math.PI) * 0.06 : 0), s.z); mesh.rotation.y = s.heading;
        const flap = s.state !== 'perch' ? Math.sin(clock * 30) * 0.9 : 0; mesh.userData.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.2 + flap); });
      }
      for (const { s, mesh } of frogs) { mesh.visible = show.frogs; mesh.position.set(s.x, s.y, s.z); mesh.rotation.y = s.heading; const sq = s.hop > 0 ? 1 + Math.sin((1 - s.hop) * Math.PI) * 0.2 : 1; mesh.scale.set(1, sq, 1); }
      if (kitten && kitActor) { kitActor.root.position.set(kitten.x, kitten.y, kitten.z); kitActor.root.rotation.y = kitten.heading; kitActor.play(kitten.anim, { speed: kitten.anim === 'walk' ? 1.2 : kitten.anim === 'trot' ? 1.3 : 1, fade: 0.2 }); kitActor.update(dt); }
    },
    get kitten() { return kitten; },
  };
}
