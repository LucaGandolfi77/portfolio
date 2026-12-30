/* Arena Royale 2 — GPU resource cleanup (skips shared model template resources) */

import * as THREE from 'three';

function isShared(resource) {
  return !!(resource && resource.userData && resource.userData.shared);
}

function disposeMaterial(material) {
  if (!material || isShared(material)) return;
  const materials = Array.isArray(material) ? material : [material];
  for (const mat of materials) {
    if (!mat || isShared(mat)) continue;
    for (const value of Object.values(mat)) {
      if (value && value.isTexture && !isShared(value)) value.dispose();
    }
    if (typeof mat.dispose === 'function') mat.dispose();
  }
}

export function disposeObject(object) {
  if (!object) return;
  object.traverse(child => {
    if (child.geometry && !isShared(child.geometry) && typeof child.geometry.dispose === 'function') {
      child.geometry.dispose();
    }
    if (child.material) disposeMaterial(child.material);
  });
  if (object.parent) object.parent.remove(object);
}

export function disposeArray(list, key = 'grp') {
  for (const item of list) disposeObject(item[key] || item.mesh);
  list.length = 0;
}

export function disposeMesh(mesh) { disposeObject(mesh); }

export { THREE };
