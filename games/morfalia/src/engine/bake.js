/* ===== MORFALIA 3D · Baking: many small coloured meshes -> one =====
 * The sculptures in models3d.js are groups of 5-40 primitives, one draw call
 * each. flatten() merges the parts that never move into one mesh whose colours,
 * roughness and glow live in the vertices, so every sculpture (and every
 * instance of it) shares the two materials below.
 */
import * as THREE from '../../vendor/three.js';

/** Seconds, for the grass that sways in the wind. */
export const windTime = { value: 0 };

function bakedMaterial({ transparent = false, sway = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent, depthWrite: !transparent });
  m.onBeforeCompile = (sh) => {
    if (sway) sh.uniforms.uWind = windTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aEmis; attribute vec2 aPbr; varying vec3 vEmis; varying vec2 vPbr;
        ${sway ? 'uniform float uWind;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vEmis = aEmis; vPbr = aPbr;
        ${sway ? `#ifdef USE_INSTANCING
          vec2 wp = instanceMatrix[3].xz;
          float w = sin(uWind * 1.7 + wp.x * 0.7 + wp.y * 0.45) * 0.6 + sin(uWind * 2.9 + wp.x * 1.3) * 0.4;
          transformed.x += w * 0.22 * position.y; transformed.z += w * 0.1 * position.y;
        #endif` : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEmis; varying vec2 vPbr;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vEmis;');
  };
  m.customProgramCacheKey = () => `baked${transparent ? 'T' : ''}${sway ? 'S' : ''}`;
  return m;
}

export const solidMaterial = bakedMaterial();
export const glassMaterial = bakedMaterial({ transparent: true });
export const swayMaterial = bakedMaterial({ sway: true });

/** One mesh's geometry in the space of `toRoot`, with its material written in the vertices. */
function bakedGeometry(mesh, toRoot, glass) {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.attributes.position.clone());
  g.setAttribute('normal', src.attributes.normal.clone());
  const n = src.attributes.position.count;
  g.setIndex(src.index ? src.index.clone() : Array.from({ length: n }, (_, i) => i));
  g.applyMatrix4(toRoot);
  const m = mesh.material;
  const size = glass ? 4 : 3;
  const col = new Float32Array(n * size);
  const emis = new Float32Array(n * 3);
  const pbr = new Float32Array(n * 2);
  const k = m.emissiveIntensity ?? 0;
  for (let i = 0; i < n; i++) {
    col[i * size] = m.color.r; col[i * size + 1] = m.color.g; col[i * size + 2] = m.color.b;
    if (glass) col[i * 4 + 3] = m.opacity;
    if (m.emissive) { emis[i * 3] = m.emissive.r * k; emis[i * 3 + 1] = m.emissive.g * k; emis[i * 3 + 2] = m.emissive.b * k; }
    pbr[i * 2] = m.roughness ?? 0.7; pbr[i * 2 + 1] = m.metalness ?? 0;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, size));
  g.setAttribute('aEmis', new THREE.BufferAttribute(emis, 3));
  g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 2));
  return g;
}

/**
 * Merges every mesh under `root`, except the subtrees in `keep`.
 * Returns { solid, glass, casts } geometries (or null) in the root's own frame, its
 * position and rotation excluded.
 */
export function bakeParts(root, keep = []) {
  const kept = new Set(keep);
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const solid = [];
  const glass = [];
  const visit = (o) => {
    if (o !== root && kept.has(o)) return;
    if (o.isMesh) {
      const isGlass = !!o.material.transparent;
      (isGlass ? glass : solid).push(bakedGeometry(o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), isGlass));
    }
    for (const c of o.children) visit(c);
  };
  visit(root);
  const merge = (list) => {
    if (!list.length) return null;
    const out = THREE.mergeGeometries(list, false);
    for (const g of list) g.dispose();
    return out;
  };
  return { solid: merge(solid), glass: merge(glass) };
}

/** Frees the source geometries of a sculpture that has been baked. */
export function disposeSource(root) {
  root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
}

/** A sculpture as at most two meshes, plus the moving parts in `moving`, each flattened in turn. */
export function flatten(root, moving = []) {
  const baked = bakeParts(root, moving);
  const parts = moving.map((m) => {
    const b = bakeParts(m);
    const holder = new THREE.Group();
    holder.position.copy(m.position);
    holder.rotation.copy(m.rotation);
    holder.scale.copy(m.scale);
    // a moving mesh keeps its own transform: bakeParts already left it out
    addBaked(holder, b);
    return holder;
  });
  disposeSource(root);
  const out = new THREE.Group();
  addBaked(out, baked);
  for (const p of parts) out.add(p);
  return { root: out, parts };
}

function addBaked(group, { solid, glass }) {
  if (solid) {
    const m = new THREE.Mesh(solid, solidMaterial);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  if (glass) group.add(new THREE.Mesh(glass, glassMaterial));
}
