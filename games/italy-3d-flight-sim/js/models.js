/* Italy 3D Flight Sim — reader for the aircraft models made in Blender (blender/build_planes.py)
 *
 * The models use only what the exporter writes for plain meshes: nodes with a
 * transform, triangle primitives with positions, normals and indices, and PBR
 * materials with a flat colour. That subset is read here, so the game needs no
 * glTF loader from three.js addons.
 */

import * as THREE from '../../_vendor/three.module.js';

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function chunks(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB file');
  let json = null, bin = null;
  for (let offset = 12; offset < view.byteLength;) {
    const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true);
    const body = buffer.slice(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(body));
    else if (type === 0x004e4942) bin = body;
    offset += 8 + length;
  }
  return { json, bin };
}

function accessor(gltf, bin, index) {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  const Type = ARRAYS[a.componentType];
  const size = COMPONENTS[a.type];
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  if (view.byteStride && view.byteStride !== size * Type.BYTES_PER_ELEMENT) throw new Error('interleaved data is not supported');
  return new THREE.BufferAttribute(new Type(bin.slice(start, start + a.count * size * Type.BYTES_PER_ELEMENT)), size);
}

function material(def = {}) {
  const pbr = def.pbrMetallicRoughness || {};
  const [r, g, b, a] = pbr.baseColorFactor || [1, 1, 1, 1];
  const emissive = def.emissiveFactor || [0, 0, 0];
  const transparent = def.alphaMode === 'BLEND' || a < 1;
  if (emissive.some(v => v > 0) && def.name?.startsWith('glow')) {
    return new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...emissive), name: def.name });
  }
  return new THREE.MeshStandardMaterial({
    name: def.name, color: new THREE.Color().setRGB(r, g, b),
    metalness: pbr.metallicFactor ?? 1, roughness: pbr.roughnessFactor ?? 1,
    emissive: new THREE.Color().setRGB(...emissive),
    transparent, opacity: a, depthWrite: !transparent
  });
}

/* A GLB file as a three.js group, keeping the node names. */
export function parseModel(buffer) {
  const { json: gltf, bin } = chunks(buffer);
  const materials = (gltf.materials || []).map(material);
  const fallback = new THREE.MeshStandardMaterial({ color: '#cccccc' });
  const meshes = (gltf.meshes || []).map(mesh => mesh.primitives.map(prim => {
    if (prim.mode !== undefined && prim.mode !== 4) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', accessor(gltf, bin, prim.attributes.POSITION));
    if (prim.attributes.NORMAL !== undefined) geometry.setAttribute('normal', accessor(gltf, bin, prim.attributes.NORMAL));
    else geometry.computeVertexNormals();
    if (prim.indices !== undefined) geometry.setIndex(accessor(gltf, bin, prim.indices));
    geometry.computeBoundingSphere();
    return { geometry, material: materials[prim.material] || fallback };
  }).filter(Boolean));

  const build = index => {
    const def = gltf.nodes[index];
    const node = new THREE.Group();
    node.name = def.name || '';
    if (def.matrix) new THREE.Matrix4().fromArray(def.matrix).decompose(node.position, node.quaternion, node.scale);
    if (def.translation) node.position.fromArray(def.translation);
    if (def.rotation) node.quaternion.fromArray(def.rotation);
    if (def.scale) node.scale.fromArray(def.scale);
    if (def.mesh !== undefined) for (const part of meshes[def.mesh]) node.add(new THREE.Mesh(part.geometry, part.material));
    for (const child of def.children || []) node.add(build(child));
    return node;
  };
  const root = new THREE.Group();
  const scene = gltf.scenes?.[gltf.scene ?? 0];
  for (const index of scene?.nodes || []) root.add(build(index));
  return root;
}

const loaded = new Map();

/* Fetches every aircraft model; a missing one leaves the procedural shape in its place. */
export async function loadModels(ids, base = './models/') {
  await Promise.all(ids.map(async id => {
    try {
      const res = await fetch(`${base}${id}.glb`);
      if (!res.ok) return;
      loaded.set(id, parseModel(await res.arrayBuffer()));
    } catch (err) { /* keep the procedural model */ }
  }));
  return loaded.size;
}

export const modelFor = id => loaded.get(id)?.clone() || null;
export const setModel = (id, group) => loaded.set(id, group);
