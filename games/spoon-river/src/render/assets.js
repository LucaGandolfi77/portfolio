/* Loads Blender-exported GLB assets, dresses them in their baked PBR maps and sets up AnimationMixers. */
import * as T from '../../vendor/three.js';
import { weatherize } from './surface.js';
import { texture } from './textures.js';

const BASE = new URL('../../models/', import.meta.url).href;
const loader = new T.GLTFLoader();
const cache = new Map();

export function loadGlb(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(`${BASE}${name}.glb`));
  }
  return cache.get(name);
}

/* Every library and every character shares one atlas: colour (or painted vertices for people), relief, and
 * occlusion/roughness/metal. One material each, so stone, iron and brass are drawn together. */
const registry = new Set(); // materials whose maps change with the quality tier
const quality = { plain: false, glow: 1 };

function applyTier(mat) {
  const { maps } = mat.userData;
  const plain = quality.plain;
  if (maps?.normal) mat.normalMap = plain ? null : maps.normal();
  // soft leaf edges need multisampling; drawn straight to the screen they would let the page shine through
  if (mat.userData.leafy) mat.alphaToCoverage = !plain;
  if (mat.userData.glow) mat.color.setScalar(quality.glow);
  if (mat.userData.plain !== plain) {
    mat.userData.plain = plain;
    mat.needsUpdate = true;
  }
}

/** plain: no relief maps (Low). glow: how far beyond white the flames shine, when bloom can use it. */
export function setMaterialTier(tierKey, { linear }) {
  quality.plain = tierKey === 'low';
  quality.glow = linear ? 2.4 : 1;
  for (const m of registry) applyTier(m);
}

export function register(mat) {
  registry.add(mat);
  applyTier(mat);
  return mat;
}

/** A material cut out of the foliage sheet. */
export function leafy(mat) {
  mat.userData.leafy = true;
  return register(mat);
}

function atlasMaterial(name, { people = false, rim = 0 } = {}) {
  const opts = { aniso: 4 };
  const orm = texture(`${name}_orm`, opts);
  const mat = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, aoMap: orm, roughnessMap: orm, metalnessMap: orm, vertexColors: people });
  if (!people) mat.map = texture(`${name}_color`, { ...opts, srgb: true });
  if (people) mat.aoMapIntensity = 0.7;
  mat.userData.maps = { normal: () => texture(`${name}_normal`, opts) };
  return register(weatherize(mat, { snow: people ? 0.7 : 1, rim, grain: !people, cavity: people ? 0.1 : 0.45 }));
}

const SPECIAL = {
  glow: () => {
    const mat = new T.MeshBasicMaterial({ vertexColors: true });
    mat.userData.glow = true;
    return register(mat);
  },
  foliage: () => leafy(weatherize(new T.MeshLambertMaterial({
    vertexColors: true, side: T.DoubleSide, alphaTest: 0.42, alphaToCoverage: true,
    map: texture('foliage_color', { srgb: true, aniso: 4 }), alphaMap: texture('foliage_alpha', { aniso: 4 }),
  }), { snow: 0.8, lit: false, sway: true })),
  bark: () => {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: texture('bark_color', { srgb: true, repeat: true, aniso: 4 }) });
    mat.userData.maps = { normal: () => texture('bark_normal', { repeat: true, aniso: 4 }) };
    return register(weatherize(mat, { snow: 0.9 }));
  },
};

const sharedMats = {};
export function getMaterial(name, { people = false, rim = 0 } = {}) {
  const key = rim ? `${name}-rim` : name;
  sharedMats[key] ??= SPECIAL[name] ? SPECIAL[name]() : atlasMaterial(name, { people, rim });
  return sharedMats[key];
}

let ghost, ghostVeil;
/**
 * A figure made of pale light: brighter along its edges, dissolving towards the ground. Its depth is drawn first
 * (ghostVeil), so that only the nearest surface shows, never the inside of a face.
 */
function spiritMaterial(opacity) {
  if (ghost) return ghost;
  const spectral = (params, surface) => {
    const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, ...params });
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSpiritN;\nvarying vec3 vSpiritV;\nvarying float vTall;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vSpiritN = transformedNormal; vSpiritV = -mvPosition.xyz; vTall = position.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSpiritN;\nvarying vec3 vSpiritV;\nvarying float vTall;')
        .replace('#include <opaque_fragment>', `  float whole = smoothstep(0.05, 1.15, vTall);\n${surface}\n#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => `spoon-spirit-${mat.colorWrite}`;
    return mat;
  };
  ghostVeil = spectral({ colorWrite: false }, '  if (whole < 0.25) discard;');
  ghost = spectral({ opacity, depthWrite: false }, `
  vec3 sn = normalize(vSpiritN);
  float rim = pow(1.0 - abs(dot(sn, normalize(vSpiritV))), 2.0);
  outgoingLight *= vec3(0.72, 0.88, 1.06) * (0.68 + 0.30 * sn.y + 0.18 * sn.x);             // moonlight from above
  outgoingLight += vec3(0.42, 0.62, 0.95) * rim * 0.6;
  diffuseColor.a *= whole * (0.72 + 0.28 * rim);`);
  return ghost;
}

export function dressMaterials(root, { castShadow = true, receiveShadow = true, spiritOpacity = null, rim = 0, people = false } = {}) {
  const veils = [];
  root.traverse(obj => {
    if (!obj.isMesh) return;
    const matName = obj.material?.name || 'glow';
    if (spiritOpacity !== null && matName === 'glow') {
      obj.material = spiritMaterial(spiritOpacity);
      obj.renderOrder = 6;
      veils.push(obj);
    } else {
      obj.material = getMaterial(matName, { people, rim });
    }
    const isGlow = matName === 'glow';
    obj.castShadow = castShadow && !isGlow;
    obj.receiveShadow = receiveShadow && !isGlow;
    if (obj.isSkinnedMesh) obj.frustumCulled = false;
  });
  for (const obj of veils) {
    const veil = new T.SkinnedMesh(obj.geometry, ghostVeil);
    veil.bind(obj.skeleton, obj.bindMatrix);
    veil.renderOrder = 5;
    // ten of them, mostly behind the reader: cull them with a sphere that holds every pose
    for (const o of [obj, veil]) { o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.95, 0), 1.3); o.frustumCulled = true; }
    obj.parent.add(veil);
  }
  return root;
}

/**
 * Loads a rigged & animated Blender character GLB and returns a clean animation controller.
 */
export async function loadAnimatedCharacter(name, opts = {}) {
  const gltf = await loadGlb(name);
  const root = T.cloneSkinned(gltf.scene);
  dressMaterials(root, { people: true, ...opts });

  const mixer = new T.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }

  let currentBase = null;
  let currentName = null;
  let oneShotActive = null;

  const play = (clipName, { once = false, fade = 0.22, timeScale = 1.0, weight = 1 } = {}) => {
    const act = actions[clipName];
    if (!act) return;
    act.timeScale = timeScale;
    if (once) {
      if (oneShotActive && oneShotActive !== act) oneShotActive.fadeOut(0.12);
      oneShotActive = act;
      act.reset();
      act.setLoop(T.LoopOnce, 1);
      act.clampWhenFinished = false;
      act.setEffectiveWeight(weight);      // above 1 the gesture outweighs the clip it plays over
      act.fadeIn(0.12).play();
      return;
    }
    if (currentName === clipName && !oneShotActive) return;
    act.reset();
    act.setLoop(T.LoopRepeat, Infinity);
    act.setEffectiveWeight(1);
    act.play();
    if (currentBase && currentBase !== act) {
      act.crossFadeFrom(currentBase, fade, false);
    }
    currentBase = act;
    currentName = clipName;
  };

  mixer.addEventListener('finished', e => {
    if (e.action === oneShotActive) {
      e.action.fadeOut(0.2);
      oneShotActive = null;
    }
  });

  // Expose named bone lookup (e.g. 'lantern' bone on walker)
  const bones = {};
  root.traverse(obj => {
    if (obj.isBone) bones[obj.name] = obj;
  });

  return {
    root,
    mixer,
    actions,
    bones,
    play,
    get current() { return currentName; },
    get busy() { return Boolean(oneShotActive); },
    update(dt) { mixer.update(dt); },
  };
}

/**
 * Loads a multi-mesh static library GLB (tombs.glb or props.glb) and returns
 * a map of { nodeName: () => clonedObject3D }.
 */
export async function loadLibrary(name) {
  const gltf = await loadGlb(name);
  const templates = {};
  for (const child of gltf.scene.children) {
    dressMaterials(child);
    templates[child.name] = child;
  }
  // A model with a distant stand-in is switched by distance (see batchStaticMeshes)
  for (const [key, far] of Object.entries(templates)) {
    if (!key.endsWith('__far')) continue;
    const near = templates[key.slice(0, -5)];
    near.traverse(o => { if (o.isMesh && o.material !== sharedMats.glow) o.userData.lod = 'near'; });
    far.traverse(o => { if (o.isMesh) { o.userData.lod = 'far'; o.visible = o.material !== sharedMats.glow; } });
  }
  return {
    names: Object.keys(templates).filter(n => !n.endsWith('__far')),
    clone(nodeName) {
      const tpl = templates[nodeName];
      if (!tpl) return null;
      const far = templates[`${nodeName}__far`];
      if (!far) return tpl.clone(true);
      const pair = new T.Group();
      pair.add(tpl.clone(true), far.clone(true));
      return pair;
    },
  };
}
