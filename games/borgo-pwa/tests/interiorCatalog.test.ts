import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, expect, it } from 'vitest';
import { catalogProps, catalogRooms } from '../src/data/interiorCatalog';
import { INTERIOR_ACTIVITIES, INTERIORS } from '../src/data/interiors';
import { installInteriorProps, interiorProp } from '../src/world/interiorProps';
import { createInteriors } from '../src/world/InteriorManager';
import { DISCOVERIES } from '../src/data/town';

beforeAll(async () => {
  const bytes = readFileSync('public/models/interiors.glb');
  installInteriorProps((await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene);
});

it('ships a vertex-coloured Blender model for every catalog entry', () => {
  for (const [id, [w,d,h]] of Object.entries(catalogProps)) {
    const mesh = interiorProp(id as keyof typeof catalogProps);
    expect(mesh.geometry.hasAttribute('color'), id).toBe(true);
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3());
    expect(size.x, id).toBeCloseTo(w, 2);
    expect(size.y, id).toBeCloseTo(h, 2);
    expect(size.z, id).toBeCloseTo(d, 2);
  }
});

it('connects each directory room to a unique story and an unobstructed route', () => {
  const scene = new THREE.Scene();
  const world = createInteriors(scene);
  expect(catalogRooms).toHaveLength(15);
  expect(new Set(catalogRooms.map(room => room.id)).size).toBe(15);
  for (const room of catalogRooms) {
    const spec = INTERIORS.find(item => item.id === room.id)!;
    expect(spec.indoorOnly).toBe(true);
    expect(room.story.length).toBeGreaterThan(1);
    expect(DISCOVERIES.some(place => place.id === spec.discoveryId && place.interior === room.id)).toBe(true);
    expect(INTERIOR_ACTIVITIES.some(act => act.interiorId === room.id && act.kind === 'catalog')).toBe(true);
    const runtime = world.rooms[room.id];
    for (let z=spec.spawn.z; z>=-1.75; z-=0.2) {
      expect(runtime.colliders.isFree(room.x, z, 0.34), room.id + ' ' + z).toBe(true);
    }
    world.show(room.id);
    world.activateCatalog(room.id);
    world.update(0);
    world.update(2);
    expect(runtime.group.visible).toBe(true);
    expect(runtime.group.getObjectByName('catalog-exhibit')).toBeDefined();
  }
  world.hideAll();
});
