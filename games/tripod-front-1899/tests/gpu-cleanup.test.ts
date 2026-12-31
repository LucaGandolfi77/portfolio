import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { disposeOwnedGeometry, markShared } from '../src/render/dispose.ts';
import { createUnitVisual } from '../src/render/fallback-meshes.ts';
import { VfxSystem } from '../src/render/vfx-system.ts';
import type { SimVfxEvent, SimZoneEffect } from '../src/sim/types.ts';

function collectOwned(root: THREE.Object3D, into: Set<THREE.BufferGeometry>): void {
  root.traverse((obj) => {
    const geo = (obj as Partial<THREE.Mesh>).geometry;
    if (geo && !geo.userData.shared) into.add(geo);
  });
}

const KINDS: SimVfxEvent['kind'][] = [
  'heat_ray', 'tesla', 'cannon', 'smoke_puff', 'meteor', 'thunder_child', 'aegis', 'bridge_collapse',
];
const events: SimVfxEvent[] = KINDS.map((kind, i) => ({ uid: i + 1, kind, x1: 4, y1: 8, x2: 6, y2: 20, team: 'player', ttl: 1 }));
const zones: SimZoneEffect[] = (['black_smoke', 'orbital_pulse', 'meteor_pod'] as const).map((kind, i) => ({
  uid: 100 + i, kind, team: 'enemy', x: 9, y: 16, radius: 3, damagePerTick: 1, timer: 5, tickTimer: 0,
}));

describe('GPU buffer cleanup', () => {
  afterEach(() => vi.restoreAllMocks());

  it('disposes every effect geometry once effects expire or the battle is cleared', () => {
    for (const ending of ['expire', 'clear'] as const) {
      const dispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const vfx = new VfxSystem();
      const owned = new Set<THREE.BufferGeometry>();
      vfx.sync(events, zones, 0.05);
      collectOwned(vfx.group, owned);
      expect(owned.size).toBeGreaterThan(8);

      if (ending === 'clear') vfx.clear();
      else for (let i = 0; i < 80; i++) vfx.sync([], [], 0.05);

      expect(vfx.group.children).toHaveLength(0);
      const freed = new Set(dispose.mock.contexts);
      for (const geo of owned) expect(freed.has(geo)).toBe(true);
      dispose.mockRestore();
    }
  });

  it('frees a unit’s own buffers but never the shared ones', () => {
    const shared = markShared(new THREE.BoxGeometry());
    const visual = createUnitVisual('apex_tripod', true);
    visual.root.add(new THREE.Mesh(shared));
    const owned = new Set<THREE.BufferGeometry>();
    collectOwned(visual.root, owned);

    const dispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    disposeOwnedGeometry(visual.root);
    const freed = new Set(dispose.mock.contexts);
    for (const geo of owned) expect(freed.has(geo)).toBe(true);
    expect(freed.has(shared)).toBe(false);
  });
});
