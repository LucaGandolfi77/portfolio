import type { Object3D, Mesh } from 'three';
import type { Point } from '../content/catalog';
export function updateVisibility(
  landmarks: Object3D | undefined,
  chunks: Mesh[],
  p: Point,
  range: number,
  outdoors: boolean
) {
  for (const obj of landmarks?.children ?? []) {
    const dist = Math.hypot(obj.position.x - p.x, obj.position.z - p.z);
    obj.visible = !outdoors || dist < range + 70;
  }
  for (const chunk of chunks) {
    const sphere = chunk.geometry.boundingSphere;
    if (sphere)
      chunk.visible =
        !outdoors || Math.hypot(sphere.center.x - p.x, sphere.center.z - p.z) < range + sphere.radius;
  }
}
