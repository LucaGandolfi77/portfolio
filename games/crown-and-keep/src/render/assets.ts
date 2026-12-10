import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createProceduralGeometry, ALL_ASSET_KEYS, styleForMaterialName, type AssetKey } from './procedural';

export interface AssetGeometry {
  geometry: THREE.BufferGeometry;
  triangles: number;
  source: 'fallback' | 'glb';
  file?: string;
}

interface ManifestEntry {
  key: AssetKey;
  file: string;
  triangles?: number;
}

type ManifestShape = ManifestEntry[] | { assets?: Array<Partial<ManifestEntry> & { key?: string }>; files?: string[] };

const BASE_URL = import.meta.env.BASE_URL;

function assetUrl(file: string): string {
  return new URL(`${BASE_URL}models/${file}`, document.baseURI).href;
}

function countTriangles(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  if (!position) return 0;
  return geometry.getIndex() ? geometry.getIndex()!.count / 3 : position.count / 3;
}

function slicesFromMesh(mesh: THREE.Mesh): Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> {
  const source = mesh.geometry;
  const materialOrMaterials = mesh.material;
  const materials = Array.isArray(materialOrMaterials) ? materialOrMaterials : [materialOrMaterials];
  const index = source.getIndex();
  const groups = source.groups;
  const out: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> = [];
  if (groups.length === 0 || materials.length === 1) {
    out.push({ geometry: source, material: materials[0] ?? new THREE.MeshLambertMaterial() });
    return out;
  }
  for (const group of groups) {
    const material = materials[group.materialIndex ?? 0] ?? materials[0]!;
    const attributes = source.attributes;
    const counts: Record<string, number> = {};
    for (const name of Object.keys(attributes)) counts[name] = attributes[name]!.itemSize;
    const extracted: Record<string, number[]> = {};
    for (const name of Object.keys(counts)) extracted[name] = [];
    if (index) {
      const indexCount = Math.min(group.count, index.count - group.start);
      for (let i = 0; i < indexCount; i++) {
        const vertex = index.getX(group.start + i);
        for (const name of Object.keys(counts)) {
          const attribute = attributes[name]!;
          const size = attribute.itemSize;
          for (let c = 0; c < size; c++) {
            extracted[name]!.push((attribute.array as ArrayLike<number>)[vertex * size + c] ?? 0);
          }
        }
      }
    } else {
      const start = group.start;
      const end = Math.min(group.start + group.count, attributes.position!.count);
      for (let vertex = start; vertex < end; vertex++) {
        for (const name of Object.keys(counts)) {
          const attribute = attributes[name]!;
          const size = attribute.itemSize;
          for (let c = 0; c < size; c++) {
            extracted[name]!.push((attribute.array as ArrayLike<number>)[vertex * size + c] ?? 0);
          }
        }
      }
    }
    if ((extracted.position?.length ?? 0) < 9) continue;
    const geometry = new THREE.BufferGeometry();
    for (const [name, values] of Object.entries(extracted)) {
      const size = counts[name]!;
      const TypedArray = counts[name] === 3 ? Float32Array : Float32Array;
      const attribute = new THREE.BufferAttribute(new TypedArray(values), size);
      geometry.setAttribute(name, attribute);
    }
    out.push({ geometry, material });
  }
  return out;
}

function prepareGeometry(
  source: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  material: THREE.Material,
): THREE.BufferGeometry {
  let geometry = source.clone();
  geometry.applyMatrix4(matrix);
  if (geometry.getIndex()) {
    const nonIndexed = geometry.toNonIndexed();
    geometry.dispose();
    geometry = nonIndexed;
  }
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  if (!geometry.getAttribute('uv')) {
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
  }
  const style = styleForMaterialName(material.name || 'M_Plaster');
  let base = new THREE.Color(style.hex).convertSRGBToLinear();
  if (!material.name && (material as THREE.MeshStandardMaterial).color) {
    base = (material as THREE.MeshStandardMaterial).color.clone();
  }
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const masks = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = base.r;
    colors[i * 3 + 1] = base.g;
    colors[i * 3 + 2] = base.b;
    masks[i] = style.team ? 1 : 0;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('teamMask', new THREE.BufferAttribute(masks, 1));
  geometry.deleteAttribute('tangent');
  geometry.deleteAttribute('color_0');
  return geometry;
}

/**
 * Loads the Blender pack when a manifest is present and merges each GLB into a
 * single vertex-coloured geometry for InstancedMesh batching. Anything absent
 * or broken silently keeps the crisp procedural fallback mesh.
 */
export class AssetLibrary {
  readonly geometries = new Map<AssetKey, AssetGeometry>();
  loaded = 0;
  total = 0;

  async load(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    for (const key of ALL_ASSET_KEYS) {
      const geometry = createProceduralGeometry(key);
      this.geometries.set(key, {
        geometry,
        triangles: countTriangles(geometry),
        source: 'fallback',
      });
    }
    this.total = this.geometries.size;
    this.loaded = this.total;
    onProgress?.(this.loaded, this.total);

    const manifest = await this.fetchManifest();
    if (!manifest || manifest.length === 0) return;

    const draco = new DRACOLoader();
    draco.setDecoderPath(new URL(`${BASE_URL}draco/`, document.baseURI).href);
    draco.setWorkerLimit(2);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    this.total += manifest.length;
    onProgress?.(this.loaded, this.total);

    const queue = [...manifest];
    const workers = Math.min(4, queue.length);
    const run = async () => {
      while (queue.length > 0) {
        const entry = queue.shift()!;
        try {
          const geometry = await this.loadGeometry(loader, entry);
          if (geometry) {
            this.geometries.get(entry.key)?.geometry.dispose();
            this.geometries.set(entry.key, {
              geometry,
              triangles: countTriangles(geometry),
              source: 'glb',
              file: entry.file,
            });
          }
        } catch {
          // Fallback geometry stays active.
        }
        this.loaded++;
        onProgress?.(this.loaded, this.total);
      }
    };
    await Promise.all(Array.from({ length: workers }, run));
    draco.dispose();
  }

  get(key: AssetKey): THREE.BufferGeometry {
    return this.geometries.get(key)!.geometry;
  }

  info(key: AssetKey): AssetGeometry {
    return this.geometries.get(key)!;
  }

  countBySource(source: 'fallback' | 'glb'): number {
    let count = 0;
    for (const asset of this.geometries.values()) if (asset.source === source) count++;
    return count;
  }

  private async fetchManifest(): Promise<ManifestEntry[]> {
    try {
      const response = await fetch(assetUrl('manifest.json'), { cache: 'no-cache' });
      if (!response.ok) return [];
      const json = (await response.json()) as ManifestShape;
      const raw: Array<{ key?: string; file?: string; triangles?: number }> = Array.isArray(json)
        ? json
        : json.assets ?? (json.files ?? []).map((file) => ({ key: file.replace(/\.glb$/i, ''), file }));
      const entries: ManifestEntry[] = [];
      for (const item of raw) {
        const key = String(item.key ?? '') as AssetKey;
        const file = String(item.file ?? `${key}.glb`);
        if (!ALL_ASSET_KEYS.includes(key)) continue;
        entries.push({ key, file, triangles: item.triangles });
      }
      return entries;
    } catch {
      return [];
    }
  }

  private async loadGeometry(loader: GLTFLoader, entry: ManifestEntry): Promise<THREE.BufferGeometry | null> {
    const url = assetUrl(entry.file);
    const gltf = await Promise.race([
      loader.loadAsync(url),
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('Asset load timeout')), 8000);
      }),
    ]);
    gltf.scene.updateMatrixWorld(true);
    const geometries: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.geometry) return;
      const mesh = object as THREE.Mesh;
      const slices = slicesFromMesh(mesh);
      for (const slice of slices) {
        geometries.push(prepareGeometry(slice.geometry, mesh.matrixWorld, slice.material));
      }
    });
    if (geometries.length === 0) return null;
    // Reposition assets so origin is at ground-center, matching the asset spec.
    const bounds = new THREE.Box3();
    for (const geometry of geometries) {
      geometry.computeBoundingBox();
      if (geometry.boundingBox) bounds.union(geometry.boundingBox);
    }
    if (!bounds.isEmpty()) {
      const center = bounds.getCenter(new THREE.Vector3());
      for (const geometry of geometries) geometry.translate(-center.x, -bounds.min.y, -center.z);
    }
    const merged = mergeGeometries(geometries, false);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) return null;
    // Textures were useful in the authoring pipeline, but the runtime bakes
    // flat palette materials for batching. Release GLTF materials eagerly.
    const textures = new Set<THREE.Texture>();
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material) continue;
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
        material.dispose();
      }
    });
    for (const texture of textures) texture.dispose();
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    return merged;
  }
}
