import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cellDistance, createTreeCells, groupTrees, treeLevel, TREE_CELL } from '../src/world/treeCells';
import { FIDENZA } from '../src/data/fidenza';

describe('tree cells', () => {
  it('keeps every tree, each in the cell that contains it', () => {
    const trees = FIDENZA.trees.map(t => ({ x: t.x, z: t.z }));
    const cells = groupTrees(trees);
    expect(cells.reduce((n, c) => n + c.trees.length, 0)).toBe(trees.length);
    for (const cell of cells) for (const t of cell.trees) {
      expect(Math.abs(t.x - cell.x)).toBeLessThanOrEqual(TREE_CELL / 2);
      expect(Math.abs(t.z - cell.z)).toBeLessThanOrEqual(TREE_CELL / 2);
    }
    expect(cells.length).toBeGreaterThan(40);
  });

  it('draws full trees near, a light crown far, nothing past the fog', () => {
    expect(cellDistance({ x: 0, z: 0 }, { x: 50, z: 50 })).toBe(0);
    expect(cellDistance({ x: 0, z: 0 }, { x: 228, z: 0 })).toBe(100);
    expect(treeLevel(20, 115, 440)).toBe('near');
    expect(treeLevel(200, 115, 440)).toBe('far');
    expect(treeLevel(500, 115, 440)).toBe('hidden');
  });

  it('switches cell meshes with the walker and leaves far crowns without shadow', () => {
    const scene = new THREE.Scene();
    const trees = [
      { id: 'a', kind: 'canopy' as const, x: 10, z: 10 },
      { id: 'b', kind: 'canopy' as const, x: 600, z: 10 },
      { id: 'c', kind: 'canopy' as const, x: 1800, z: 10 }
    ];
    const cells = createTreeCells(scene, trees);
    expect(cells.cells).toHaveLength(3);
    cells.update({ x: 10, z: 10 }, 115, 760, true);
    const [a, b, c] = cells.cells;
    expect([a.near!.visible, a.far!.visible]).toEqual([true, false]);
    expect([b.near!.visible, b.far!.visible]).toEqual([false, true]);
    expect([c.near!.visible, c.far!.visible]).toEqual([false, false]);
    expect(b.far!.castShadow).toBe(false);
    const nearTris = a.near!.geometry.attributes.position.count, farTris = a.far!.geometry.attributes.position.count;
    expect(farTris).toBeLessThan(nearTris * 0.6);
  });
});
