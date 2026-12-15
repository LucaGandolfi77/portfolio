import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { installHairModels, hairModel } from '../src/rendering/HairModels';

it('loads the Blender hairstyles in head coordinates and creates independent instances', async () => {
  const bytes = readFileSync('public/models/character-hair.glb');
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  installHairModels(gltf.scene);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const cut of ['short','waves','bob','bun','curly','long','braid']) {
    const first = hairModel(cut, 0x3a2a20, material)!;
    const second = hairModel(cut, 0xd39847, material)!;
    expect(first, cut).not.toBeNull();
    expect(first.geometry).not.toBe(second.geometry);
    const box = new THREE.Box3().setFromObject(first);
    expect(box.min.x).toBeGreaterThan(-0.25);
    expect(box.max.x).toBeLessThan(0.25);
    expect(box.max.y).toBeLessThan(0.34);
    expect(box.max.y).toBeGreaterThan(0.21);
    first.geometry.dispose(); second.geometry.dispose();
  }
  expect(hairModel('shaved', 0, material)).toBeNull();
});
