import type * as THREE from 'three';

/** Marks a geometry as reused by many objects, so per-object cleanup leaves it alone. */
export function markShared<T extends THREE.BufferGeometry>(geometry: T): T {
  geometry.userData.shared = true;
  return geometry;
}

/**
 * Frees the GPU buffers owned by an object that has left the scene.
 * Materials are deliberately not disposed: they hold no textures here, and releasing the last
 * user of a shader program would make Three.js recompile it (a visible hitch) on the next shot.
 */
export function disposeOwnedGeometry(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const geometry = (obj as Partial<THREE.Mesh>).geometry;
    if (geometry && !geometry.userData.shared) geometry.dispose();
  });
}
