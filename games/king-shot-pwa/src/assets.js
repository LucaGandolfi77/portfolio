// Loads the Blender GLBs and baked textures. Themes load on demand; everything is precached offline.
import * as THREE from '../vendor/three.js';

const loader = new THREE.GLTFLoader();
const textures = new THREE.TextureLoader();
const base = new URL('../', import.meta.url);

/** The exported colour attribute is data (slot, occlusion, sway), not a colour: rename it for the shader. */
function prepare(geometry) {
  const slot = geometry.attributes.color;
  if (slot) {
    geometry.setAttribute('aSlot', slot);
    geometry.deleteAttribute('color');
  }
  return geometry;
}

/** Positions travel as 16-bit integers with the scale on the node: back to plain floats, once. */
function unpack(geometry, matrix) {
  const from = geometry.attributes.position;
  const to = new THREE.BufferAttribute(new Float32Array(from.count * 3), 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < from.count; i += 1) {
    v.fromBufferAttribute(from, i).applyMatrix4(matrix);
    to.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.setAttribute('position', to);
  geometry.boundingBox = geometry.boundingSphere = null;
  return geometry;
}

async function glb(name) {
  const gltf = await loader.loadAsync(new URL(`models/${name}.glb`, base).href);
  gltf.scene.traverse((node) => {
    if (node.isMesh) prepare(node.geometry);
  });
  return gltf;
}

/** Static file: node name -> geometry. */
async function parts(name) {
  const gltf = await glb(name);
  const out = {};
  for (const node of gltf.scene.children) {
    if (!node.isMesh) continue;
    node.updateMatrix();
    out[node.name] = unpack(node.geometry, node.matrix);
  }
  return out;
}

async function texture(name, srgb, repeat = true) {
  const t = await textures.loadAsync(new URL(`textures/${name}.webp`, base).href);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.flipY = false;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}

export async function loadCore() {
  const names = ['king', 'bow', 'guard', 'slime', 'bat', 'imp', 'brute', 'warlord'];
  const [castle, props, normals, stoneColor, stoneNormal, ...rigs] = await Promise.all([
    parts('castle'), parts('props'), texture('characters_normal', false, false),
    texture('stone_color', true), texture('stone_normal', false), ...names.map(glb)
  ]);
  return { castle, props, normals, stoneColor, stoneNormal, rigs: Object.fromEntries(names.map((n, i) => [n, rigs[i]])) };
}

const themes = new Map();

export function loadTheme(theme) {
  if (!themes.has(theme)) {
    const job = Promise.all([parts(`scene_${theme}`), texture(`${theme}_color`, true), texture(`${theme}_normal`, false)])
      .then(([models, color, normal]) => ({ models, color, normal }));
    job.catch(() => themes.delete(theme));
    themes.set(theme, job);
  }
  return themes.get(theme);
}
