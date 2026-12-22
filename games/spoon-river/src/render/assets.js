/* Loads Blender-exported GLB assets and sets up PBR vertex-color materials & AnimationMixers. */
import * as T from '../../vendor/three.js';
import { weatherize } from './surface.js';

const BASE = new URL('../../models/', import.meta.url).href;
const loader = new T.GLTFLoader();
const cache = new Map();

export function loadGlb(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(`${BASE}${name}.glb`));
  }
  return cache.get(name);
}

const MATERIALS = {
  stone: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.02 }),
  cloth: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 }),
  leather: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.02 }),
  metal: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.78 }),
  glow: () => new T.MeshBasicMaterial({ vertexColors: true }),
};

const sharedMats = {};
function getMat(name, rim = 0) {
  const base = MATERIALS[name] ? name : 'stone';
  const key = rim ? `${base}-rim` : base;
  if (!sharedMats[key]) {
    sharedMats[key] = MATERIALS[base]();
    if (base !== 'glow') weatherize(sharedMats[key], { snow: base === 'stone' ? 1 : 0.7, rim });
  }
  return sharedMats[key];
}

export function dressMaterials(root, { castShadow = true, receiveShadow = true, spiritOpacity = null, rim = 0 } = {}) {
  root.traverse(obj => {
    if (!obj.isMesh) return;
    const matName = obj.material?.name || 'stone';
    if (spiritOpacity !== null && matName === 'glow') {
      obj.material = new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: spiritOpacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
    } else {
      obj.material = getMat(matName, rim);
    }
    const isGlow = matName === 'glow';
    obj.castShadow = castShadow && !isGlow;
    obj.receiveShadow = receiveShadow && !isGlow;
    if (obj.isSkinnedMesh) obj.frustumCulled = false;
  });
  return root;
}

/**
 * Loads a rigged & animated Blender character GLB and returns a clean animation controller.
 */
export async function loadAnimatedCharacter(name, opts = {}) {
  const gltf = await loadGlb(name);
  const root = T.cloneSkinned(gltf.scene);
  dressMaterials(root, opts);

  const mixer = new T.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }

  let currentBase = null;
  let currentName = null;
  let oneShotActive = null;

  const play = (clipName, { once = false, fade = 0.22, timeScale = 1.0 } = {}) => {
    const act = actions[clipName];
    if (!act) return;
    act.timeScale = timeScale;
    if (once) {
      if (oneShotActive && oneShotActive !== act) oneShotActive.fadeOut(0.12);
      oneShotActive = act;
      act.reset();
      act.setLoop(T.LoopOnce, 1);
      act.clampWhenFinished = false;
      act.setEffectiveWeight(1);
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
  return {
    names: Object.keys(templates),
    clone(nodeName) {
      const tpl = templates[nodeName];
      if (!tpl) return null;
      return tpl.clone(true);
    },
  };
}
