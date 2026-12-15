import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import packs from '../src/data/historicalPacks.json';
import { activateHistoricalAssets, installHistoricalAssets, prepareHistoricalAssets, releaseHistoricalAssets,
  historicalModelIds, type HistoricalPack, type HistoricalModelId } from '../src/world/HistoricalAssets';
import { cathedralDetail } from '../src/world/CathedralAssets';
import { createInteriors } from '../src/world/InteriorManager';
import { OPTIONAL_MODELS } from '../src/data/optionalModels';

function bytes(path: string) {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset+b.byteLength);
}
describe('progressive loading', () => {
  it('fetches only the requested period, reuses it and releases it', async () => {
    const fetch = vi.fn(async (_url: string, _options: RequestInit) => ({ ok: true, arrayBuffer: async () => bytes('public/models/history/roman.glb') }));
    vi.stubGlobal('fetch', fetch);
    try {
      expect(await prepareHistoricalAssets('roman')).toBe(true);
      expect(await prepareHistoricalAssets('roman')).toBe(true);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(String(fetch.mock.calls[0]?.[0] ?? '')).toContain('history/roman.glb');
      expect(activateHistoricalAssets('roman')).toBe(true);
      releaseHistoricalAssets();
      expect(activateHistoricalAssets('roman')).toBe(false);
    } finally { releaseHistoricalAssets(); vi.unstubAllGlobals(); }
  });

  it('contains every historical model in the period packs', async () => {
    const covered = new Set<string>();
    for (const [era, pack] of Object.entries(packs)) {
      const gltf = await new GLTFLoader().parseAsync(bytes('public/models/history/'+era+'.glb'), '');
      expect(installHistoricalAssets(gltf.scene, pack.models as HistoricalModelId[], pack.people as HistoricalPack[]), era).toBe(true);
      pack.models.forEach(id => covered.add(id));
    }
    expect([...covered].sort()).toEqual([...historicalModelIds].sort());
  });

  it('constructs interiors only when requested', () => {
    const scene = new THREE.Scene();
    const interiors = createInteriors(scene);
    const initial = scene.children.length;
    expect(initial).toBe(1); // The home contains the persistent player furnishings.
    const first = interiors.rooms.scarlet;
    expect(scene.children.length).toBe(initial + 1);
    expect(interiors.rooms.scarlet).toBe(first);
    interiors.show('scarlet');
    expect(first.group.visible).toBe(true);
    interiors.hideAll();
    expect(first.group.visible).toBe(false);
  });

  it('selects a stable cathedral LOD and reduces triangles in the low mesh', async () => {
    expect(cathedralDetail('eco', 0)).toBe('low');
    expect(cathedralDetail('normal', 16, 'high')).toBe('high');
    expect(cathedralDetail('normal', 16, 'low')).toBe('low');
    const count = async (path: string) => {
      const gltf = await new GLTFLoader().parseAsync(bytes(path), '');
      let triangles = 0;
      gltf.scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          expect(o.geometry.getAttribute('color')).toBeTruthy();
          triangles += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count)/3;
        }
      });
      return triangles;
    };
    const low = await count('public/models/fidenza-cattedrale-low.glb');
    const high = await count('public/models/fidenza-cattedrale.glb');
    expect(low).toBeLessThan(high * .3);
    expect(OPTIONAL_MODELS).toContain('history/roman.glb');
  });
});
