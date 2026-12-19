import * as THREE from 'three';
import { REGULARS, matchOn, regularsAt, type RegularId } from '../game/dolceVita';
import { createPerson, animateIdle, type PersonRig } from './person';

/* The regulars of the Dolce Vita sit in the room only at their own hours, and
   a TV over the counter glows green while the Sunday match is on. Built on the
   first visit and kept inside the room group. */
export class DolceVitaLife {
  private readonly people = new Map<RegularId, PersonRig[]>();
  private readonly screen: THREE.Mesh;
  private readonly screenMat: THREE.MeshBasicMaterial;
  private readonly paper: THREE.Mesh;

  constructor(room: THREE.Group, cx: number, cz: number) {
    for (const regular of REGULARS) {
      const rigs = regular.seats.map(([look, dx, dz, rot]) => {
        const rig = createPerson(look);
        rig.group.position.set(cx + dx, 0.02, cz + dz);
        rig.group.rotation.y = rot;
        rig.group.visible = false;
        rig.group.name = 'regular-' + regular.id;
        room.add(rig.group);
        return rig;
      });
      this.people.set(regular.id, rigs);
    }
    const arturo = this.people.get('arturo')![0];
    this.paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.36, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf1e3c8, roughness: 1 })
    );
    this.paper.position.set(0, 1.25, 0.34);
    this.paper.rotation.x = -0.35;
    arturo.group.add(this.paper);

    const tv = new THREE.Group();
    tv.name = 'dolcevita-tv';
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.12), new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.6 }));
    this.screenMat = new THREE.MeshBasicMaterial({ color: 0x0f1416 });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.76), this.screenMat);
    this.screen.position.z = 0.065;
    tv.add(body, this.screen);
    tv.position.set(cx, 2.55, cz - 5.5);
    room.add(tv);
  }

  /** Who is in, from the clock. */
  sync(day: number, hour: number): void {
    const here = new Set(regularsAt(day, hour).map(r => r.id));
    for (const [id, rigs] of this.people) for (const rig of rigs) rig.group.visible = here.has(id);
    const match = matchOn(day, hour);
    this.screenMat.color.setHex(match ? 0x3f9a4c : 0x0f1416);
  }

  update(time: number, cheering: boolean): void {
    let i = 0;
    for (const rigs of this.people.values()) for (const rig of rigs) {
      if (!rig.group.visible) continue;
      animateIdle(rig, time + i++ * 1.7, cheering ? 2.5 : 0.6);
      if (cheering && rig.group.name === 'regular-tifosi') rig.group.position.y = 0.02 + Math.abs(Math.sin(time * 9 + i)) * 0.18;
      else rig.group.position.y = 0.02;
    }
    if (cheering) this.screen.scale.setScalar(1 + Math.sin(time * 20) * 0.01);
  }
}
