import * as THREE from "three";
import { GLTFLoader } from "../../_vendor/three-addons/GLTFLoader.js";
import * as SkeletonUtils from "../../_vendor/three-addons/SkeletonUtils.js";

const loader = new GLTFLoader();
const cache = new Map();
const pending = new Map();

/**
 * Load and cache a .glb asset by relative path.
 * Returns { scene, animations } or null on failure.
 */
export function loadGLB(url) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  if (pending.has(url)) return pending.get(url);

  const p = new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (m.isMeshStandardMaterial) {
                  m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.25);
                }
                m.userData = {
                  eHex: m.emissive ? m.emissive.getHex() : 0x000000,
                  eInt: m.emissiveIntensity || 0
                };
              }
            }
          }
        });
        const entry = { scene: gltf.scene, animations: gltf.animations || [] };
        cache.set(url, entry);
        pending.delete(url);
        resolve(entry);
      },
      undefined,
      (err) => {
        console.warn("[assets3d] Failed to load", url, err);
        pending.delete(url);
        resolve(null);
      }
    );
  });
  pending.set(url, p);
  return p;
}

/**
 * Clone a loaded GLB with independent materials and an AnimationMixer.
 */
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
    const act = mixer.clipAction(clip);
    actions[clip.name] = act;
  }

  return { root, mats, mixer, actions, currentAction: null };
}

function cloneMat(m, mats) {
  const c = m.clone();
  c.userData = {
    eHex: c.emissive ? c.emissive.getHex() : 0x000000,
    eInt: c.emissiveIntensity || 0
  };
  mats.push(c);
  return c;
}

/**
 * Crossfade to a named animation clip if present.
 */
export function playClip(inst, name, { loop = true, fade = 0.14, timeScale = 1 } = {}) {
  if (!inst || !inst.actions) return false;
  const next = inst.actions[name] || (name === "Parry" ? inst.actions["Attack"] : null);
  if (!next) return false;
  if (inst.currentAction === next && loop) return true;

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

const CHAR_MODELS = [
  "elia", "toma", "iria",
  "echo", "dimenticata", "velma", "giudice", "custode",
  "npc_renzo", "npc_adele", "npc_nino", "npc_cera",
  "npc_argo", "npc_araldo", "npc_notturno", "npc_sibilla"
];

const ENV_MODELS = [
  "tower", "prop_pillar", "prop_arch", "prop_tree_dead",
  "prop_pine_snow", "prop_rock", "prop_candelabra",
  "prop_easel", "prop_memorial", "prop_summit_bell",
  "prop_brazier", "prop_lantern_post", "prop_banner", "prop_crystal"
];

export async function preloadAllModels(onProgress) {
  const urls = [
    ...CHAR_MODELS.map((k) => `./assets/models/characters/${k}.glb`),
    ...ENV_MODELS.map((k) => `./assets/models/env/${k}.glb`)
  ];
  let loaded = 0;
  await Promise.all(urls.map((u) => loadGLB(u).then((res) => {
    loaded++;
    if (onProgress) onProgress(loaded, urls.length);
    return res;
  })));
}

export function getCharUrl(key) {
  return `./assets/models/characters/${key}.glb`;
}

export function getEnvUrl(key) {
  return `./assets/models/env/${key}.glb`;
}
