import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cuts } from '../game/appearance';

const models = new Map<string, THREE.BufferGeometry>();

export function installHairModels(root: THREE.Object3D) {
  const next = new Map<string, THREE.BufferGeometry>();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh) || !o.name.startsWith('hair_')) return;
    const style = o.name.slice(5);
    if (!cuts.some(c => c === style)) return;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    next.set(style, geometry);
  });
  for (const geometry of models.values()) geometry.dispose();
  models.clear();
  for (const [style, geometry] of next) models.set(style, geometry);
}

export async function prepareHairModels() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch('./models/character-hair.glb', { signal: controller.signal });
    if (!response.ok) throw Error(String(response.status));
    const data = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
    installHairModels(data.scene);
  } catch (error) {
    console.warn('[BORGO] Using built-in hairstyles', error);
  } finally {
    clearTimeout(timeout);
  }
}

/** Each instance owns its geometry so changing or removing a hairstyle is safe. */
export function hairModel(style: string, color: number, material: THREE.Material): THREE.Mesh | null {
  const source = models.get(style);
  if (!source) return null;
  const geometry = source.clone();
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count*3);
  const c = new THREE.Color(color);
  for (let i=0;i<count;i++) { colors[i*3]=c.r; colors[i*3+1]=c.g; colors[i*3+2]=c.b; }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors,3));
  return new THREE.Mesh(geometry,material);
}
