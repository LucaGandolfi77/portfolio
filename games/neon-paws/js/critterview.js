/* Draws the animal friends (critters.js) with a few soft primitives, plus the kitten as a small Pip (the same model, another coat). */
import * as THREE from '../../_vendor/three.module.js';
import { createActor, setHat } from './world.js';
import { applyLook } from './look.js';

const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
const ball = (r, c, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat(c)); m.scale.set(sx, sy, sz); m.castShadow = true; m.frustumCulled = false; return m; };

function birdMesh(tint) {
  const g = new THREE.Group(); const body = ball(0.09, tint, 1, 0.9, 1.25); body.position.y = 0.1; g.add(body);
  const head = ball(0.055, tint); head.position.set(0, 0.19, 0.09); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 6), mat('#ffb347')); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.19, 0.15); g.add(beak);
  const eye = ball(0.012, '#2a1f3a'); eye.position.set(0.035, 0.2, 0.12); const eye2 = eye.clone(); eye2.position.x = -0.035; g.add(eye, eye2);
  const tail = ball(0.04, '#8a6a52', 0.5, 0.3, 1.6); tail.position.set(0, 0.11, -0.17); g.add(tail);
  const wl = ball(0.07, '#a98b73', 0.25, 0.7, 1.2), wr = wl.clone(); wl.position.set(0.09, 0.12, 0); wr.position.set(-0.09, 0.12, 0); g.add(wl, wr); g.userData.wings = [wl, wr];
  return g;
}
function frogMesh() {
  const g = new THREE.Group(); const body = ball(0.11, '#6fcf86', 1.1, 0.8, 1); body.position.y = 0.08; g.add(body);
  for (const s of [-1, 1]) { const e = ball(0.04, '#8be09e'); e.position.set(0.06 * s, 0.17, 0.07); g.add(e); const p = ball(0.018, '#2a1f3a'); p.position.set(0.06 * s, 0.18, 0.105); g.add(p); const l = ball(0.045, '#58b872', 0.6, 0.5, 1.3); l.position.set(0.1 * s, 0.04, -0.05); g.add(l); }
  const cheek = ball(0.02, '#ffb3c6'); cheek.position.set(0, 0.07, 0.12); g.add(cheek);
  return g;
}
const SPARROW = ['#c9a27c', '#b98e6c', '#d8b48f', '#a98b73'];

export async function createCritterView(scene) {
  const group = new THREE.Group(); scene.add(group); let birds = [], frogs = [], kitten = null, kitActor = null;
  async function ensureKitten() {
    if (kitActor) return kitActor;
    kitActor = await createActor('models/pip.glb'); kitActor.root.scale.setScalar(0.55); applyLook(kitActor.root, { coat: '#b4bccb', stripes: true, marks: true, body: 0.5, fur: 0.35 }); kitActor.play('sit'); group.add(kitActor.root); return kitActor;
  }
  return {
    group,
    set({ birdList = [], frogList = [], kit = null }) {
      for (const m of [...birds, ...frogs]) { group.remove(m.mesh); }
      birds = birdList.map((b, i) => ({ s: b, mesh: birdMesh(SPARROW[i % SPARROW.length]) })); frogs = frogList.map((f) => ({ s: f, mesh: frogMesh() }));
      for (const m of [...birds, ...frogs]) group.add(m.mesh);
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
