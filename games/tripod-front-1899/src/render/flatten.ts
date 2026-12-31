import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * One material for every flattened miniature. The Blender kit uses plain untextured materials, so
 * colour, metalness, roughness and glow can live in the vertices instead of in separate draw calls.
 */
const flatMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
flatMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 surface;\nattribute vec3 glow;\nvarying vec2 vSurface;\nvarying vec3 vGlow;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface;\nvGlow = glow;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vSurface;\nvarying vec3 vGlow;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.x;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.y;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow;');
};

function fill(count: number, values: readonly number[]): THREE.BufferAttribute {
  const data = new Float32Array(count * values.length);
  for (let i = 0; i < data.length; i++) data[i] = values[i % values.length];
  return new THREE.BufferAttribute(data, values.length);
}

function bakeMaterial(geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial): void {
  const count = geometry.getAttribute('position').count;
  const glow = material.emissive.clone().multiplyScalar(material.emissiveIntensity);
  geometry.setAttribute('color', fill(count, material.color.toArray()));
  geometry.setAttribute('surface', fill(count, [material.metalness, material.roughness]));
  geometry.setAttribute('glow', fill(count, glow.toArray()));
}

/**
 * Merges everything under `root` into a single mesh drawn with one call, expressed in the space of
 * root's parent. Returns null if a part needs a texture or transparency, which vertices cannot carry.
 */
export function flattenToMesh(root: THREE.Object3D): THREE.Mesh | null {
  const parts: THREE.BufferGeometry[] = [];
  const toParent = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  if (root.parent) toParent.copy(root.parent.matrixWorld).invert();

  let supported = true;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const material = obj.material as THREE.Material | THREE.Material[];
    if (!(material instanceof THREE.MeshStandardMaterial) || material.map || material.transparent) {
      supported = false;
      return;
    }
    const geometry = obj.geometry.clone();
    geometry.userData = {};
    if (material !== flatMaterial) bakeMaterial(geometry, material);
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toParent, obj.matrixWorld));
    parts.push(geometry);
  });
  if (!supported || parts.length === 0) return null;

  const merged = mergeGeometries(parts);
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, flatMaterial);
  mesh.name = root.name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
