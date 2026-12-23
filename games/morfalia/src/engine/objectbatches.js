/* ===== MORFALIA 3D · Placed objects as instances =====
 * Every different look (type + state) is sculpted and baked once; all its copies
 * are instances. A region has ~200 objects of ~12 looks: ~20 draw calls instead of ~600.
 */
import * as THREE from '../../vendor/three.js';
import { createObjectMesh } from './models3d.js';
import { bakeParts, disposeSource, solidMaterial, glassMaterial } from './bake.js';

const looks = new Map();   // sig -> [{ solid, glass, kind, pivot, base }]

export function lookOf(o) {
  return `${o.type}|${!!o.repaired}|${!!o.read}|${!!o.lit}|${!!o.powered}|${o.stage ?? ''}|${o.cropId ?? ''}`;
}

function sculpt(sig, obj) {
  if (looks.has(sig)) return looks.get(sig);
  const g = createObjectMesh(obj);
  const ud = g.userData;
  const moving = [];
  if (ud.floatPart) moving.push(['float', ud.floatPart]);
  if (ud.rotor) moving.push(['rotor', ud.rotor]);
  if (ud.bell) moving.push(['bell', ud.bell]);
  if (ud.flames) moving.push(['flameA', ud.flames[0]], ['flameB', ud.flames[1]]);
  const parts = [{ kind: 'still', ...bakeParts(g, moving.map((m) => m[1])), pivot: new THREE.Vector3(), base: new THREE.Vector3(1, 1, 1) }];
  for (const [kind, node] of moving) parts.push({ kind, ...bakeParts(node), pivot: node.position.clone(), base: node.scale.clone() });
  disposeSource(g);
  looks.set(sig, parts);
  return parts;
}

export class ObjectBatches {
  constructor(group) {
    this.group = group;
    this.batches = new Map();   // sig -> { objs, meshes: [{ mesh, part }], capacity }
    this.objs = [];
    this.fingerprint = '';
    this.d = new THREE.Object3D();
  }

  /** Rebuilds the instance lists, only when something was placed, removed or changed look. */
  sync(region) {
    const objs = Object.values(region.objects);
    const bySig = new Map();
    let print = region.id;
    for (const o of objs) {
      const sig = lookOf(o);
      print += `;${o.x},${o.y},${sig}`;
      if (!bySig.has(sig)) bySig.set(sig, []);
      bySig.get(sig).push(o);
    }
    if (print === this.fingerprint) return false;
    this.fingerprint = print;
    this.objs = objs;
    for (const [sig, b] of this.batches) {
      if (bySig.has(sig)) continue;
      b.objs = [];
      for (const { mesh } of b.meshes) { mesh.count = 0; mesh.visible = false; }
    }
    for (const [sig, list] of bySig) this.fill(sig, list);
    return true;
  }

  fill(sig, list) {
    let b = this.batches.get(sig);
    if (!b || b.capacity < list.length) {
      if (b) for (const { mesh } of b.meshes) { this.group.remove(mesh); mesh.dispose(); }
      b = { objs: list, meshes: [], capacity: Math.max(4, Math.ceil(list.length * 1.4)) };
      for (const part of sculpt(sig, list[0])) {
        for (const [geo, mat] of [[part.solid, solidMaterial], [part.glass, glassMaterial]]) {
          if (!geo) continue;
          const mesh = new THREE.InstancedMesh(geo, mat, b.capacity);
          mesh.castShadow = mat === solidMaterial && !part.kind.startsWith('flame');
          mesh.receiveShadow = mat === solidMaterial;
          mesh.frustumCulled = false;
          mesh.userData.batch = b;
          this.group.add(mesh);
          b.meshes.push({ mesh, part });
        }
      }
      this.batches.set(sig, b);
    }
    b.objs = list;
    for (const { mesh, part } of b.meshes) {
      mesh.count = list.length;
      mesh.visible = true;
      this.place(mesh, part, list, 0);
      mesh.computeBoundingSphere();   // the ray of a tap tests it first
    }
  }

  place(mesh, part, list, time) {
    const d = this.d;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      d.position.set(o.x + 0.5 + part.pivot.x, part.pivot.y, o.y + 0.5 + part.pivot.z);
      d.rotation.set(0, 0, 0);
      d.scale.copy(part.base);
      if (part.kind === 'float') {
        d.rotation.y = time * 1.5;
        d.position.y += Math.sin(time * 3 + o.x) * 0.035;
      } else if (part.kind === 'rotor') d.rotation.z = -time * 2.2;
      else if (part.kind === 'bell') d.rotation.z = Math.sin(time * 1.7) * 0.2;
      else if (part.kind === 'flameA') d.scale.y *= 0.88 + Math.sin(time * 14 + o.x) * 0.16;
      else if (part.kind === 'flameB') d.scale.y *= 0.97 - Math.sin(time * 14 + o.x) * 0.16;
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  animate(time) {
    for (const b of this.batches.values()) {
      if (!b.objs.length) continue;
      for (const { mesh, part } of b.meshes) if (part.kind !== 'still') this.place(mesh, part, b.objs, time);
    }
  }

  /** The object under a ray, or null. */
  pick(raycaster) {
    const hit = raycaster.intersectObjects(this.group.children.filter((m) => m.visible), false)[0];
    return hit ? hit.object.userData.batch.objs[hit.instanceId] || null : null;
  }
}
