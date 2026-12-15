import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import packs from '../../src/data/historicalPacks.json';

let combined: Promise<THREE.Group> | undefined;
export function loadTestHistoricalPacks() {
  return combined ??= (async () => {
    const group = new THREE.Group();
    for (const era of Object.keys(packs)) {
      const bytes = readFileSync('public/models/history/' + era + '.glb');
      const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength), '');
      group.add(gltf.scene);
    }
    return group;
  })();
}
