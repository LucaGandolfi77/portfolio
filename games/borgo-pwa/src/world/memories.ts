import * as THREE from 'three';
import type { Life } from '../game/life';
import { GeoBatch, staticMaterial } from './batch';
import { createPerson } from './person';

// Fictional tableaux for matched compositions, not archival reconstructions.
export function makeMemories(scene: THREE.Scene) {
  const tableaux = new Map<Life['memories'][number], THREE.Group>();
  for (const key of ['duomo', 'teatro', 'garibaldi'] as const) {
    const group = new THREE.Group(),
      batch = new GeoBatch();
    const figure = createPerson(key === 'duomo' ? 'ada' : key === 'teatro' ? 'lidia' : 'elio');
    group.add(figure.group);
    figure.group.position.set(-1.25, 0, 0.2);
    figure.group.rotation.y = 0.8;
    if (key === 'duomo') {
      group.position.set(-300, 0, 11);
      group.rotation.y = -1.24;
      batch.box(1.7, 0.32, 0.86, 0, 0.84, 0, 0x844c26);
      for (const z of [-0.46, 0.46]) {
        batch.cylinder(0.44, 0.44, 0.07, 14, 0, 0.44, z, 0x382820, Math.PI / 2);
        batch.cylinder(0.32, 0.32, 0.085, 14, 0, 0.44, z, 0xbd8041, Math.PI / 2);
      }
      for (const x of [-0.72, 0.72]) batch.box(0.06, 1.5, 0.06, x, 1.65, 0, 0x704320);
      for (let j = 0; j < 9; j++)
        batch.box(0.21, 0.08, 1.27, (j - 4) * 0.21, 2.38, 0, j % 2 ? 0xa64634 : 0xffe6bc);
      for (let j = 0; j < 6; j++)
        batch.sphere(0.22, ((j % 3) - 1) * 0.45, 1.05, j < 3 ? -0.2 : 0.2, 0xe89c41, 1, 0.66);
    } else if (key === 'teatro') {
      group.position.set(-62, 0, 92);
      group.rotation.y = 1.07;
      for (let j = 0; j < 15; j++) {
        batch.box(
          0.15,
          2.55,
          0.15,
          (j - 7) * 0.15,
          1.28,
          -0.65 + 0.07 * (j % 2),
          j % 2 ? 0x782131 : 0xb73a37
        );
      }
      for (const x of [-1, 1]) batch.cylinder(0.07, 0.09, 2.8, 8, x, 1.4, -0.6, 0xc08637);
      batch.box(0.8, 0.45, 0.5, 0, 1.08, 0, 0x764d2d);
      batch.box(0.53, 0.75, 0.04, 0, 1.64, 0, 0xffefbf);
      for (let k = 0; k < 5; k++) batch.box(0.4, 0.016, 0.01, 0, 1.52 + k * 0.06, 0.026, 0x30200c);
    } else {
      group.position.set(-10, 0, 25);
      group.rotation.y = 2.7;
      batch.cylinder(0.31, 0.34, 1.5, 10, 0, 0.75, 0, 0x8c3328);
      batch.cone(0.43, 0.3, 10, 0, 1.65, 0, 0x532622);
      batch.box(0.36, 0.07, 0.06, 0, 1.28, 0.29, 0x281914);
      batch.box(0.28, 0.17, 0.025, 0, 1.2, 0.33, 0xffe4b8);
    }
    group.add(batch.build(staticMaterial())!);
    scene.add(group);
    group.visible = false;
    tableaux.set(key, group);
  }
  return (key?: Life['memories'][number]) => {
    for (const [id, g] of tableaux) g.visible = key === id;
  };
}
