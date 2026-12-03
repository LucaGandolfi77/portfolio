import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ArmyPaintScheme } from '../data/types';

export interface LoadedAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export class AssetLoader {
  private readonly loader: GLTFLoader;
  private readonly cache = new Map<string, Promise<LoadedAsset>>();
  private readonly materialPool = new Map<string, THREE.MeshStandardMaterial>();

  constructor() {
    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    this.loader.setDRACOLoader(draco);
  }

  load(url: string): Promise<LoadedAsset> {
    let p = this.cache.get(url);
    if (!p) {
      p = new Promise<LoadedAsset>((resolve, reject) => {
        this.loader.load(
          url,
          (gltf) => {
            gltf.scene.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
              }
            });
            resolve({ scene: gltf.scene, animations: gltf.animations });
          },
          undefined,
          (err) => reject(err),
        );
      });
      this.cache.set(url, p);
    }
    return p;
  }

  async spawnInstance(url: string, scheme?: ArmyPaintScheme): Promise<LoadedAsset> {
    const asset = await this.load(url);
    const cloned = SkeletonUtils.clone(asset.scene) as THREE.Group;
    if (scheme) {
      this.applyPaintScheme(cloned, scheme);
    }
    return { scene: cloned, animations: asset.animations };
  }

  applyPaintScheme(root: THREE.Object3D, scheme: ArmyPaintScheme): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => this.tintMaterial(m, scheme));
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });
  }

  private tintMaterial(mat: THREE.Material, scheme: ArmyPaintScheme): THREE.Material {
    if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
    const baseName = mat.name;
    let role: 'primary' | 'secondary' | 'trim' | 'emissive' | null = null;
    if (baseName.startsWith('MAT_Primary')) role = 'primary';
    else if (baseName.startsWith('MAT_Secondary')) role = 'secondary';
    else if (baseName.startsWith('MAT_Trim')) role = 'trim';
    else if (baseName.startsWith('MAT_Emissive')) role = 'emissive';
    if (!role) return mat;

    const key = `${scheme.id}:${role}`;
    let pooled = this.materialPool.get(key);
    if (!pooled) {
      pooled = mat.clone();
      pooled.name = `${baseName}_${scheme.id}`;
      if (role === 'primary') pooled.color.set(scheme.primary);
      if (role === 'secondary') pooled.color.set(scheme.secondary);
      if (role === 'trim') pooled.color.set(scheme.trim);
      if (role === 'emissive') {
        pooled.color.set(scheme.emissive);
        pooled.emissive.set(scheme.emissive);
        pooled.emissiveIntensity = 2.2;
      }
      this.materialPool.set(key, pooled);
    }
    return pooled;
  }

  dispose(): void {
    for (const mat of this.materialPool.values()) {
      mat.dispose();
    }
    this.materialPool.clear();
  }
}
