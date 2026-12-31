import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { flattenToMesh } from '../src/render/flatten.ts';

const plain = (color: number, metalness: number, x: number) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.4 }));
  mesh.position.x = x;
  return mesh;
};

describe('Miniature flattening', () => {
  it('merges parts into one mesh, keeping placement and per-part material values', () => {
    const root = new THREE.Group();
    root.add(plain(0xff0000, 0.9, -2), plain(0x0000ff, 0.1, 2));
    const flat = flattenToMesh(root)!;
    const { color, surface, position } = flat.geometry.attributes;
    expect(position.count).toBe(48);
    expect([color.getX(0), color.getZ(0), surface.getX(0)]).toEqual([1, 0, expect.closeTo(0.9)]);
    expect([color.getX(47), color.getZ(47), surface.getX(47)]).toEqual([0, 1, expect.closeTo(0.1)]);
    const box = new THREE.Box3().setFromObject(flat);
    expect([box.min.x, box.max.x]).toEqual([-2.5, 2.5]);
  });

  it('can flatten already flattened miniatures again for static scenery', () => {
    const group = new THREE.Group();
    for (const x of [0, 5]) {
      const root = new THREE.Group();
      root.add(plain(0xff0000, 0.9, 0));
      const flat = flattenToMesh(root)!;
      flat.position.x = x;
      group.add(flat);
    }
    const scenery = flattenToMesh(group)!;
    expect(scenery.geometry.attributes.color.getX(40)).toBe(1);
    expect(new THREE.Box3().setFromObject(scenery).max.x).toBe(5.5);
  });

  it('declines textured parts instead of losing their texture', () => {
    const root = new THREE.Group();
    const mesh = plain(0xffffff, 0, 0);
    mesh.material.map = new THREE.Texture();
    root.add(mesh);
    expect(flattenToMesh(root)).toBeNull();
  });
});
