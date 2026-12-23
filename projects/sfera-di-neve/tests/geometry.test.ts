import { describe, expect, it } from 'vitest';
import {
  latheGeometry,
  loopSubdivide,
  loopSubdivideArrays,
  mergeColored,
  roundLatheProfile,
  roundedBox,
} from '../src/render/geometry';
import * as THREE from 'three';

describe('bevel e geometria procedurale', () => {
  it('roundedBox genera una scatola smussata con ingombro corretto', () => {
    const geo = roundedBox(2, 1, 0.5, 0.08, 2);
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(2, 3);
    expect(box.max.y - box.min.y).toBeCloseTo(1, 3);
    expect(box.max.z - box.min.z).toBeCloseTo(0.5, 3);
    const pos = geo.getAttribute('position');
    expect(pos.count).toBeGreaterThan(24);
    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
    }
    // Il raggio viene limitato alla metà della dimensione più piccola.
    const thin = roundedBox(1, 1, 0.02, 99, 1);
    thin.computeBoundingBox();
    expect(thin.boundingBox!.max.z - thin.boundingBox!.min.z).toBeCloseTo(0.02, 4);
  });

  it('roundLatheProfile arrotonda gli spigoli interni senza spostare gli estremi', () => {
    const corners: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    const rounded = roundLatheProfile(corners, 0.2, 4);
    expect(rounded[0]).toEqual([0, 0]);
    expect(rounded[rounded.length - 1]).toEqual([0, 1]);
    expect(rounded.length).toBeGreaterThan(corners.length);
    // Il vertice vivo [1,0] non c'è più: il raccordo passa vicino ma non sull'angolo.
    expect(rounded.some(([r, y]) => Math.abs(r - 1) < 1e-9 && Math.abs(y) < 1e-9)).toBe(false);
    expect(rounded.every(([r, y]) => r >= 0 && r <= 1 && y >= 0 && y <= 1)).toBe(true);
    // Con raggio nullo il profilo resta identico.
    expect(roundLatheProfile(corners, 0)).toEqual(corners);
  });

  it('latheGeometry costruisce una superficie chiusa con l’altezza attesa', () => {
    const profile: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [1, 0.2],
      [0.6, 0.8],
      [0, 1],
    ];
    const geo = latheGeometry(profile, 24, 0.05, 3);
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.y).toBeCloseTo(1, 4);
    expect(box.max.x).toBeCloseTo(1, 2);
    expect(geo.getAttribute('position').count).toBeGreaterThan(24 * 5);
  });
});

describe('Loop subdivision', () => {
  const octa = () => {
    const positions = new Float32Array([
      1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1,
    ]);
    const indices = new Uint32Array([
      0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 2, 0, 5, 1, 2, 5, 3, 1, 5, 0, 3, 5,
    ]);
    return { positions, indices };
  };

  it('ogni iterazione quadruplica i triangoli e mantiene i vertici finiti', () => {
    const start = octa();
    expect(start.indices.length / 3).toBe(8);
    const once = loopSubdivideArrays(start, 1);
    expect(once.indices.length / 3).toBe(32);
    const twice = loopSubdivideArrays(start, 2);
    expect(twice.indices.length / 3).toBe(128);
    // V1 = 6 + 12 = 18; E1 = 48; V2 = 18 + 48 = 66.
    expect(twice.positions.length / 3).toBe(66);
    for (const v of twice.positions) expect(Number.isFinite(v)).toBe(true);
    // La forma resta circa una sfera di raggio ~1.
    let maxR = 0;
    for (let i = 0; i < twice.positions.length; i += 3) {
      const r = Math.hypot(
        twice.positions[i]!,
        twice.positions[i + 1]!,
        twice.positions[i + 2]!,
      );
      maxR = Math.max(maxR, r);
    }
    // La forma resta una sfera dolce e compatta (l'ottaedro si arrotonda).
    expect(maxR).toBeLessThan(1.05);
    expect(maxR).toBeGreaterThan(0.4);
  });

  it('loopSubdivide restituisce una BufferGeometry con normali e indici coerenti', () => {
    const start = octa();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(start.positions, 3));
    geo.setIndex(new THREE.BufferAttribute(start.indices, 1));
    const sub = loopSubdivide(geo, 1);
    expect(sub.index?.count).toBe(32 * 3);
    expect(sub.getAttribute('position').count).toBeGreaterThan(6);
    const normal = sub.getAttribute('normal');
    expect(normal.count).toBe(sub.getAttribute('position').count);
    expect(Number.isFinite(normal.getX(0))).toBe(true);
    // I vertici sul bordo mantengono il punto medio (mesh aperta).
    const triPos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const tri = loopSubdivideArrays({ positions: triPos, indices: new Uint32Array([0, 1, 2]) }, 1);
    expect(tri.indices.length / 3).toBe(4);
    // Il punto medio dell'ipotenusa (bordo) resta (0.5, 0.5, 0).
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i < tri.positions.length; i += 3) {
      pts.push([tri.positions[i]!, tri.positions[i + 1]!, tri.positions[i + 2]!]);
    }
    expect(pts.some(([x, y]) => Math.abs(x - 0.5) < 1e-5 && Math.abs(y - 0.5) < 1e-5)).toBe(true);
  });
});

describe('fusione di parti colorate', () => {
  it('mergeColored produce un’unica geometria con attributo color', () => {
    const geo = mergeColored([
      { geometry: new THREE.BoxGeometry(1, 1, 1), color: 0xff0000 },
      {
        geometry: new THREE.ConeGeometry(0.5, 1, 8),
        color: 0x00ff00,
        matrix: new THREE.Matrix4().makeTranslation(0, 1, 0),
      },
    ]);
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    expect(col.count).toBe(pos.count);
    expect(pos.count).toBeGreaterThan(30);
    expect(geo.index).toBeNull();
    geo.computeBoundingBox();
    expect(geo.boundingBox!.max.y).toBeGreaterThan(1.4);
  });
});
