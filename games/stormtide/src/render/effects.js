/* Draws rechargeable-ability effects (see sim/abilities.js) with their Blender models.
   Used by both modes: call begin(), add() once per caster, then end(). */
import * as T from '../../vendor/three.js';
import { ABILITY_IDS } from '../data/abilities.js';
import { vtoon } from './models.js';
import { geometries, outlineMaterial } from './assets.js';

/* ability models are drawn this much bigger than their hit radius, where it reads better */
const FIT = { greatharpoon: 1.6, rivets: 1.9, venom: 1.1, soullantern: 1.1, sentry: 0.9, flashstep: 1.2 };
/* bulky models kept flatter so the crowd stays visible */
const LOW = { pepper: 0.75, cyclone: 1.05, gravebloom: 1.1 };
/* what is left on the ground by a flask or a bloom */
const POOL = { venom: 0x5fd82a, gravebloom: 0x8a3ab8 };
const MAX = 24;

export function createAbilityLayer(scene) {
  const dummy = new T.Object3D(), poolColor = new T.Color();
  const instanced = (geo, mat, count) => {
    const m = new T.InstancedMesh(geo, mat, count);
    m.frustumCulled = false; m.count = 0;
    scene.add(m);
    return m;
  };
  const meshes = {};
  geometries('abilities').then(geos => {
    const paint = vtoon(), flat = new T.MeshBasicMaterial({ vertexColors: true }), line = outlineMaterial(0.025);
    for (const id of ABILITY_IDS) {
      const g = geos[id];
      if (!g) continue;
      const mesh = instanced(g, g.groups.length > 1 ? [paint, flat] : g.userData.paintCount ? paint : flat, MAX);
      const ink = instanced(g, line, MAX);
      ink.instanceMatrix = mesh.instanceMatrix;
      meshes[id] = { mesh, ink, n: 0 };
    }
  }).catch(err => console.warn('abilities', err.message));
  const poolMesh = instanced(new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }), MAX);
  poolMesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3);
  const aimMesh = instanced(new T.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.8, depthWrite: false }), MAX);
  const shieldMesh = instanced(new T.SphereGeometry(0.95, 20, 14), new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.25, depthWrite: false }), 8);
  let pools = 0, aims = 0, shields = 0;
  const shielded = [];

  function begin() {
    for (const m of Object.values(meshes)) m.n = 0;
    pools = aims = 0;
    shielded.length = 0;
  }

  function add(effects, shieldAt) {
    if (shieldAt) shielded.push(shieldAt.x, shieldAt.y);
    for (const fx of effects) {
      const d = fx.def, spec = fx.spec;
      /* a leap leaves its net behind rather than carrying it along */
      if (d.back && fx.kind !== 'field') continue;
      dummy.rotation.set(0, 0, 0);
      if (spec?.quiet || (fx.kind === 'field' && spec !== d && POOL[fx.id])) {
        if (pools < MAX) {
          dummy.position.set(fx.x, 0.045, fx.y); dummy.scale.setScalar(fx.r * Math.min(1, fx.t * 5, (fx.dur - fx.t) * 3)); dummy.updateMatrix();
          poolMesh.setMatrixAt(pools, dummy.matrix);
          poolColor.set(POOL[fx.id] || 0xffffff);
          poolMesh.instanceColor.setXYZ(pools++, poolColor.r, poolColor.g, poolColor.b);
        }
        continue;
      }
      const m = meshes[fx.id];
      if (!m || m.n >= MAX) continue;
      let size = fx.r * (FIT[fx.id] || 1), height = 0;
      let turn = Math.atan2(Math.cos(fx.dir), Math.sin(fx.dir)) + (d.spin || 0) * fx.t;
      if (fx.kind === 'strike') {
        if (fx.t < fx.delay) {
          /* falls from the sky onto a marked circle */
          const k = fx.t / fx.delay;
          height = (1 - k * k) * 7;
          size *= 0.55 + 0.45 * k;
          if (aims < MAX) {
            dummy.position.set(fx.x, 0.05, fx.y); dummy.scale.setScalar(fx.r); dummy.updateMatrix();
            aimMesh.setMatrixAt(aims++, dummy.matrix);
          }
        } else size *= 1 + (fx.t - fx.delay) * 0.5 - Math.max(0, fx.t - fx.delay - 0.3) * 5;
      } else if (fx.kind === 'proj') size *= Math.min(1, 0.4 + fx.t * 8);
      else {
        const grow = Math.min(1, fx.t * 5, (fx.dur - fx.t) * 4);
        size *= Math.max(0.01, grow) * (1 + Math.sin(performance.now() * 0.006) * 0.025);
        if (fx.kind === 'buff') turn = performance.now() * 0.001 * (d.spin || 1.2);
      }
      /* wide areas stay low enough to see over */
      const tall = Math.min(size, LOW[fx.id] || 1.5);
      dummy.position.set(fx.x, height, fx.y);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(Math.max(0.01, size), Math.max(0.01, tall), Math.max(0.01, size));
      dummy.updateMatrix();
      m.mesh.setMatrixAt(m.n++, dummy.matrix);
    }
  }

  function end(time) {
    for (const m of Object.values(meshes)) { m.mesh.count = m.ink.count = m.n; m.mesh.instanceMatrix.needsUpdate = true; }
    shields = Math.min(8, shielded.length / 2);
    for (let i = 0; i < shields; i++) {
      dummy.position.set(shielded[i * 2], 0.8, shielded[i * 2 + 1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1 + Math.sin(time * 8) * 0.04);
      dummy.updateMatrix();
      shieldMesh.setMatrixAt(i, dummy.matrix);
    }
    for (const [m, n] of [[poolMesh, pools], [aimMesh, aims], [shieldMesh, shields]]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    poolMesh.instanceColor.needsUpdate = true;
  }

  return { begin, add, end };
}
