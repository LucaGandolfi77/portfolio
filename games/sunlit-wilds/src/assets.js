import * as THREE from "three";
import { GLTFLoader } from "../../_vendor/three-addons/GLTFLoader.js";
import * as SkeletonUtils from "../../_vendor/three-addons/SkeletonUtils.js";

const loader = new GLTFLoader();
const cache = new Map();
const pending = new Map();

const MODEL_NAMES = [
  "wayfarer", "sentinel", "archer", "brute", "colossus", "bird",
  "shrine", "sanctuary_spire", "oak_tree", "cypress_tree",
  "ruin_arch", "boulder", "lantern_stone", "sun_shard", "bridge"
];

export function loadGLB(name) {
  const url = `./assets/models/${name}.glb`;
  if (cache.has(name)) return Promise.resolve(cache.get(name));
  if (pending.has(name)) return pending.get(name);

  const p = new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              m.userData = {
                origRoughness: m.roughness ?? 0.7,
                origMetalness: m.metalness ?? 0.05,
                origEnvInt: 1.35,
                origEmissiveHex: m.emissive ? m.emissive.getHex() : 0,
                origEmissiveInt: m.emissiveIntensity || 0
              };
              if (m.isMeshStandardMaterial) m.envMapIntensity = 1.35;
            }
          }
        });
        const entry = { scene: gltf.scene, animations: gltf.animations || [] };
        cache.set(name, entry);
        pending.delete(name);
        resolve(entry);
      },
      undefined,
      (err) => {
        console.warn("[assets] Failed to load", url, err);
        pending.delete(name);
        resolve(null);
      }
    );
  });
  pending.set(name, p);
  return p;
}

export function instantiateGLB(entry) {
  if (!entry) return null;
  const root = SkeletonUtils.clone(entry.scene);
  const mats = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => cloneMat(m, mats));
      } else {
        obj.material = cloneMat(obj.material, mats);
      }
    }
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of entry.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  return { root, mats, mixer, actions, currentAction: null };
}

function cloneMat(m, mats) {
  const c = m.clone();
  c.userData = { ...(m.userData || {}) };
  mats.push(c);
  return c;
}

export function playClip(inst, name, { loop = true, fade = 0.14, timeScale = 1 } = {}) {
  if (!inst || !inst.actions) return false;
  const next = inst.actions[name];
  if (!next) return false;
  if (inst.currentAction === next && loop) {
    next.timeScale = timeScale;
    return true;
  }
  next.reset();
  next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  next.clampWhenFinished = !loop;
  next.timeScale = timeScale;
  next.play();
  if (inst.currentAction && inst.currentAction !== next) {
    inst.currentAction.crossFadeTo(next, fade, true);
  }
  inst.currentAction = next;
  return true;
}

export async function preloadAllModels(onProgress) {
  let done = 0;
  await Promise.all(MODEL_NAMES.map((n) => loadGLB(n).then((res) => {
    done++;
    if (onProgress) onProgress(done, MODEL_NAMES.length);
    return res;
  })));
}
