import * as THREE from 'three';
import { GeoBatch, staticMaterial } from './batch';
import { addProp } from './props';
import type { PropSpec } from '../data/types';

/**
 * The orthophoto canopies and OSM tree rows: about 4,400 trees that used to be one mesh drawn
 * (and shadowed) from anywhere in town. Here they are grouped in square cells. A near cell keeps
 * the full tree, a far cell draws one low crown per tree without shadow, and cells beyond the
 * fog are not drawn at all.
 */
export const TREE_CELL = 256;

export interface TreeCell { x: number; z: number; near: THREE.Mesh | null; far: THREE.Mesh | null }
export type TreeLevel = 'near' | 'far' | 'hidden';

/** Which version of a cell to draw for a viewer `distance` metres from its edge. */
export function treeLevel(distance: number, nearRadius: number, range: number): TreeLevel {
  if (distance > range) return 'hidden';
  return distance < nearRadius ? 'near' : 'far';
}

export function cellDistance(cell: { x: number; z: number }, p: { x: number; z: number }, size = TREE_CELL) {
  const half = size / 2;
  return Math.hypot(Math.max(0, Math.abs(cell.x - p.x) - half), Math.max(0, Math.abs(cell.z - p.z) - half));
}

export function groupTrees<T extends { x: number; z: number }>(trees: T[], size = TREE_CELL) {
  const cells = new Map<string, { x: number; z: number; trees: T[] }>();
  for (const tree of trees) {
    const cx = Math.floor(tree.x / size), cz = Math.floor(tree.z / size);
    const key = cx + ',' + cz;
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { x: (cx + 0.5) * size, z: (cz + 0.5) * size, trees: [] }));
    cell.trees.push(tree);
  }
  return [...cells.values()];
}

export function createTreeCells(scene: THREE.Object3D, trees: PropSpec[]) {
  const material = staticMaterial();
  const glow = new GeoBatch();
  const cells: TreeCell[] = groupTrees(trees).map(group => {
    const near = new GeoBatch(), far = new GeoBatch();
    for (const tree of group.trees) {
      addProp(near, glow, tree);
      const s = tree.scale ?? 1;
      const tint = Math.abs(Math.sin(tree.x * 12.9898 + tree.z * 78.233)) % 1;
      far.cylinder(0.25 * s, 0.25 * s, 3 * s, 3, tree.x, 1.5 * s, tree.z, 0x6f6450);
      far.sphere(2.2 * s, tree.x, 4.4 * s, tree.z, tint < 0.33 ? 0x5f7a3c : tint < 0.66 ? 0x4c6631 : 0x667a44, 0, 0.85);
    }
    const nearMesh = near.build(material), farMesh = far.build(material);
    if (nearMesh) { nearMesh.castShadow = true; nearMesh.receiveShadow = true; nearMesh.visible = false; scene.add(nearMesh); }
    if (farMesh) { farMesh.castShadow = false; farMesh.receiveShadow = false; scene.add(farMesh); }
    return { x: group.x, z: group.z, near: nearMesh, far: farMesh };
  });
  glow.build(material)?.geometry.dispose();
  return {
    cells,
    /** Indoors nothing outside is in view, so the cells keep their last level. */
    update(p: { x: number; z: number }, nearRadius: number, range: number, outdoors: boolean) {
      if (!outdoors) return;
      for (const cell of cells) {
        const level = treeLevel(cellDistance(cell, p), nearRadius, range);
        if (cell.near) cell.near.visible = level === 'near';
        if (cell.far) cell.far.visible = level === 'far';
      }
    }
  };
}
export type TreeCells = ReturnType<typeof createTreeCells>;
