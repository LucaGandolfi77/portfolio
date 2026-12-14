import { sharedVillageGeometry } from '../world/village';
import * as THREE from 'three';
import { type Entity, type Pack, type Point } from '../content/catalog';
import { activeEntity } from '../gameplay/QuestSystem';
import { pose } from '../entities/Actor';
import { createPerson, animateIdle, animateWalk } from '../world/person';
import { GeoBatch, staticMaterial } from '../world/batch';
import type { GameState } from '../core/GameState';

export function inFrame(camera: THREE.Camera, p: Point) {
  const v = new THREE.Vector3(p.x, 1.35, p.z).project(camera);
  return Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.94 && v.z >= -1 && v.z <= 1;
}

function model(e: Entity) {
  const rig = e.kind === 'npc' ? createPerson('elio') : undefined;
  const b = new GeoBatch();
  if (e.kind === 'poi') {
    b.box(0.09, 2, 0.09, 0, 1, 0, 0x354539);
    b.box(1.05, 0.72, 0.12, 0, 1.85, 0, 0x1d536d);
    b.box(0.92, 0.56, 0.14, 0, 1.85, 0, 0xe9cc78);
    b.box(0.72, 0.12, 0.15, 0, 1.85, 0, 0x153648);
  } else if (e.kind === 'shop') {
    b.box(1.8, 0.85, 0.85, 0, 0.43, 0, 0x955337);
    for (const x of [-0.8, 0.8]) b.box(0.08, 2.2, 0.08, x, 1.1, 0, 0x644226);
    for (let i = 0; i < 9; i++)
      b.box(0.24, 0.12, 1.42, (i - 4) * 0.24, 2.2, 0, i % 2 ? 0xa63928 : 0xffe6be);
  } else if (e.kind === 'prop') {
    b.cylinder(0.43, 0.28, 0.7, 8, 0, 0.35, 0, 0xbb5c39);
    b.sphere(0.52, 0, 0.99, 0, 0x437956, 1);
  } else if (e.kind === 'item') {
    b.box(0.6, 0.36, 0.065, 0, 0, 0, 0xffdb72);
    b.box(0.06, 0.36, 0.075, 0.16, 0, 0, 0xb64427);
    b.box(0.28, 0.04, 0.075, -0.07, 0, 0, 0x884227);
  }
  const object = rig?.group ?? b.build(staticMaterial())!;
  return { e, object, rig };
}

export class ContentLayer {
  readonly root = new THREE.Group();
  private entries: ReturnType<typeof model>[] = [];
  load(pack: Pack) {
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh && !sharedVillageGeometry(o.geometry)) o.geometry.dispose();
    });
    for (const entry of this.entries)
      if (!entry.rig)
        (entry.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.dispose();
    this.root.clear();
    this.entries = pack.entities.map(model);
    for (const { object } of this.entries) this.root.add(object);
  }
  render(s: GameState, eye: Point) {
    for (const { object, e, rig } of this.entries) {
      const p = pose(e, s.elapsed);
      object.visible = Math.hypot(p.x - eye.x, p.z - eye.z) < 300 && activeEntity(s, e);
      if (!object.visible) continue;
      object.position.set(p.x, 0, p.z);
      if (rig) {
        object.rotation.y = p.walking ? p.heading : Math.atan2(eye.x - p.x, eye.z - p.z);
        if (p.walking) animateWalk(rig, s.elapsed * 6, 1);
        else animateIdle(rig, s.elapsed);
      } else if (e.kind === 'item') {
        object.position.y = 1 + 0.09 * Math.sin(s.elapsed * 3);
        object.rotation.y = s.elapsed;
      }
    }
  }
}
