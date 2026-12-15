import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { advanceDonnino, donninoStops, readDonnino } from '../src/game/donnino';
import { INTERIOR_ACTIVITIES, INTERIORS } from '../src/data/interiors';
import { createInitialState, sanitizeState } from '../src/core/GameState';
import { createInteriors } from '../src/world/InteriorManager';
import { findInteraction } from '../src/game/interactions';

describe('San Donnino cathedral trail', () => {
  it('requires ordered observations and preserves the final choice through a save', () => {
    const state = createInitialState();
    const p = state.life.donnino;
    expect(advanceDonnino(p, donninoStops[2])).toBe(false);
    for (const stop of donninoStops.slice(0, 3)) expect(advanceDonnino(p, stop)).toBe(true);
    expect(advanceDonnino(p, donninoStops[3])).toBe(false);
    expect(advanceDonnino(p, donninoStops[3], 'arte')).toBe(true);
    expect(advanceDonnino(p, donninoStops[3], 'storia')).toBe(false);
    expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.donnino).toEqual({ stage: 4, memory: 'arte' });
    expect(readDonnino({ stage: 4, memory: 'invalid' })).toEqual({ stage: 3, memory: null });
    expect(readDonnino({ stage: 99 })).toEqual({ stage: 0, memory: null });
  });

  it('exports separate editable nave and crypt roots with geometry', async () => {
    const bytes = readFileSync('public/models/fidenza-cattedrale.glb');
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    for (const name of ['CathedralNave', 'CathedralCrypt']) {
      const root = gltf.scene.getObjectByName(name);
      expect(root).toBeTruthy();
      const bounds = new THREE.Box3().setFromObject(root!);
      expect(bounds.isEmpty()).toBe(false);
      expect(bounds.getSize(new THREE.Vector3()).y).toBeGreaterThan(3);
    }
  });

  it('keeps every quest stop and both crypt entrances reachable and interactable', () => {
    const world = createInteriors(new THREE.Scene());
    const state = createInitialState();
    const dummyWorld = { items: [], npcs: [] } as unknown as Parameters<typeof findInteraction>[5];
    const stops = INTERIOR_ACTIVITIES.filter(a => a.kind === 'donnino' || a.kind === 'cathedral-link');
    expect(stops).toHaveLength(6);
    for (const stop of stops) {
      const room = INTERIORS.find(r => r.id === stop.interiorId)!;
      expect(world.rooms[room.id].colliders.isFree(stop.x, stop.z, .34), stop.id).toBe(true);
      const target = findInteraction(stop, state, room, false, [], dummyWorld);
      expect(target?.activity?.id, stop.id).toBe(stop.id);
    }
    for (const id of ['duomo', 'cripta'] as const) {
      const room = world.rooms[id];
      expect(room.colliders.isFree(room.spec.spawn.x, room.spec.spawn.z, .34)).toBe(true);
      expect(room.colliders.isFree(room.spec.exit.x, room.spec.exit.z, .34)).toBe(true);
    }
  });
});
