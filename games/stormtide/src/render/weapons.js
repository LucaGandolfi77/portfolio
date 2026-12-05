/* The captains' own basic attacks (see ATTACKS in moba/sim.js), drawn with the same
   gear.glb models the Survivors weapons use. */
import * as T from '../../vendor/three.js';
import { vtoon } from './models.js';
import { geometries, outlineMaterial } from './assets.js';

const NAMES = ['anchor', 'crescent', 'pan', 'harpoon', 'wisp', 'turret', 'bolt', 'mine'];
const MAX = 40;

export function createWeaponLayer(scene) {
  const meshes = {}, dummy = new T.Object3D();
  geometries('gear').then(geos => {
    const paint = vtoon(), flat = new T.MeshBasicMaterial({ vertexColors: true }), line = outlineMaterial(0.025);
    for (const name of NAMES) {
      const g = geos[name];
      if (!g) continue;
      const mesh = new T.InstancedMesh(g, g.groups.length > 1 ? [paint, flat] : g.userData.paintCount ? paint : flat, MAX);
      const ink = new T.InstancedMesh(g, line, MAX);
      ink.instanceMatrix = mesh.instanceMatrix;
      mesh.count = ink.count = 0;
      mesh.frustumCulled = ink.frustumCulled = false;
      ink.visible = name !== 'wisp' && name !== 'crescent';
      scene.add(mesh, ink);
      meshes[name] = { mesh, ink, n: 0 };
    }
  }).catch(err => console.warn('weapons', err.message));

  function put(name, x, h, y, turn, scale = 1, tip = 0) {
    const m = meshes[name];
    if (!m || m.n >= MAX) return;
    dummy.position.set(x, h, y); dummy.rotation.set(tip, turn, 0, 'YXZ'); dummy.scale.setScalar(scale); dummy.updateMatrix();
    m.mesh.setMatrixAt(m.n++, dummy.matrix);
  }

  /* m: { shots, swings, heroes }; weaponOf(hero) names the weapon */
  function draw(m, time, weaponOf) {
    for (const w of Object.values(meshes)) w.n = 0;
    for (const s of m.swings) {
      const k = s.t / s.dur, o = s.owner;
      const aim = Math.atan2(s.tx - o.x, s.ty - o.y);
      const reach = Math.max(1.2, Math.hypot(s.tx - o.x, s.ty - o.y));
      if (s.style === 'anchor') {
        /* the anchor sweeps round on its chain */
        const a = aim - 1.9 + k * 3.8;
        put('anchor', o.x + Math.sin(a) * reach, 0.7, o.y + Math.cos(a) * reach, a + Math.PI, 1.1, Math.PI / 2);
        for (let i = 1; i < 5; i++) put('mine', o.x + Math.sin(a) * reach * i / 5, 0.65, o.y + Math.cos(a) * reach * i / 5, 0, 0.22);
      } else if (s.style === 'crescent') {
        const d = 0.5 + k * reach;
        put('crescent', o.x + Math.sin(aim) * d, 0.8, o.y + Math.cos(aim) * d, aim, 1.2 + k * 0.5);
      } else if (s.style === 'pan') {
        /* out and back, spinning */
        const d = Math.sin(k * Math.PI) * reach;
        put('pan', o.x + Math.sin(aim) * d, 0.9, o.y + Math.cos(aim) * d, time * 22, 1.3);
      } else if (s.style === 'turret') {
        put('turret', s.x, 0, s.y, Math.atan2(s.tx - s.x, s.ty - s.y), Math.min(1, (s.dur - s.t) * 6) * 0.9);
      }
    }
    for (const s of m.shots) {
      if (!s.style) continue;
      const turn = Math.atan2(s.target.x - s.x, s.target.y - s.y);
      if (s.style === 'harpoon') put('harpoon', s.x, s.h, s.y, turn, 1.2);
      else if (s.style === 'turret') put('bolt', s.x, s.h, s.y, turn, 1.4);
      else if (s.style === 'ink') put('mine', s.x, s.h + 0.2, s.y, time * 9, 0.8);
      else put('wisp', s.x, s.h, s.y, turn, 1);
    }
    /* Sable's lanterns never leave her side */
    for (const h of m.heroes) {
      if (h.dead || weaponOf(h) !== 'wisps') continue;
      for (let i = 0; i < 2; i++) {
        const a = time * 3 + i * Math.PI;
        put('wisp', h.x + Math.cos(a) * 1.1, 1 + Math.sin(time * 5 + i) * 0.12, h.y + Math.sin(a) * 1.1, a, 0.7);
      }
    }
    for (const w of Object.values(meshes)) { w.mesh.count = w.ink.count = w.n; w.mesh.instanceMatrix.needsUpdate = true; }
  }

  return { draw };
}
