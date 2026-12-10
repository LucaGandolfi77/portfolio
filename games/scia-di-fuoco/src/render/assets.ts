import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { ISLANDS, SHIP_CLASSES } from '../sim/data.ts';
import { fallbackIsland, fallbackShip } from './fallback.ts';

export interface Assets {
  models: Map<string, THREE.Object3D>;
  /** Names of the models that had to be replaced by placeholders. */
  placeholders: string[];
}

/** Loads every .glb; whatever is missing or broken is built procedurally instead. */
export async function loadAssets(onProgress: (done: number, total: number) => void, skipModels = false): Promise<Assets> {
  // The glTF decoder shipped in public/draco, so it works offline from any sub-folder.
  const draco = new DRACOLoader().setDecoderPath({ js: './draco/draco_wasm_wrapper.js', wasm: './draco/draco_decoder.wasm' });
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const ships = Object.values(SHIP_CLASSES).map((c) => c.model);
  const names = [...ships, ...new Set(ISLANDS.map((i) => i.model))];
  const assets: Assets = { models: new Map(), placeholders: [] };
  let done = 0;
  await Promise.all(names.map(async (name, index) => {
    try {
      if (skipModels) throw new Error('models disabled');
      const gltf = await loader.loadAsync(`./models/${name}.glb`);
      assets.models.set(name, gltf.scene);
    } catch (error) {
      console.warn(`[scia-di-fuoco] ${name}.glb unavailable, using a placeholder`, error);
      assets.placeholders.push(name);
      assets.models.set(name, ships.includes(name) ? fallbackShip(name) : fallbackIsland(index));
    }
    onProgress(++done, names.length);
  }));
  draco.dispose();
  return assets;
}
