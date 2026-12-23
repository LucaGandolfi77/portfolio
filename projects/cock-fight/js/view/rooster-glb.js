/* Blender roosters: one GLB per rooster (mesh + shared skeleton) and anims.glb with every clip.
   The view drives clip time from the simulation (no free-running playback), so wind-ups match the sim exactly. */
import * as THREE from '../../../../games/_vendor/three.module.js';
import { GLTFLoader } from '../../../../games/_vendor/three-addons/GLTFLoader.js';
import { clone as skeletonClone } from '../../../../games/_vendor/three-addons/SkeletonUtils.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.mjs';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
let clipsPromise = null;

const load = (url) => {
  if (!cache.has(url)) cache.set(url, new Promise((res, rej) => loader.load(url, res, undefined, rej)));
  return cache.get(url);
};

export function loadClips(base = 'models/') {
  if (!clipsPromise) clipsPromise = load(`${base}anims.glb`).then((g) => {
    const map = {};
    for (const c of g.animations) map[c.name] = c;
    return map;
  });
  return clipsPromise;
}

const toonGradient = (() => {
  const data = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

/** Load a rooster and return a view { object, update(pose, dt, time) }. */
export async function loadRooster(def, { base = 'models/', outline = true } = {}) {
  const [gltf, clips] = await Promise.all([load(`${base}r_${def.id}.glb`), loadClips(base)]);
  const object = skeletonClone(gltf.scene);
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient });
  let skinned = null;
  object.traverse((o) => {
    if (o.isSkinnedMesh) { skinned = o; o.material = mat; o.castShadow = true; o.frustumCulled = false; }
  });
  if (!skinned) throw new Error(`no skinned mesh in r_${def.id}.glb`);
  if (outline) {
    // inverted-hull outline: a second draw of the same skinned geometry, back faces, pushed out along normals
    const ol = new THREE.SkinnedMesh(skinned.geometry, new THREE.MeshBasicMaterial({ color: 0x1a1024, side: THREE.BackSide }));
    ol.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'transformed += normalize(objectNormal) * 0.012;\n#include <project_vertex>'); };
    ol.bind(skinned.skeleton, skinned.bindMatrix); ol.frustumCulled = false;
    skinned.parent.add(ol);
  }
  object.scale.setScalar(def.size);
  const holder = new THREE.Group(); holder.add(object);
  const mixer = new THREE.AnimationMixer(object);
  const actions = {};
  for (const [name, clip] of Object.entries(clips)) {
    const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); a.timeScale = 0; actions[name] = a;
  }
  const specialName = `special_${def.special}`;
  let cur = null, prev = null, blend = 1, elapsed = 0;
  return {
    object: holder, kind: 'glb',
    update(pose, dt) {
      const name = pose.anim === 'special' ? specialName : pose.anim;
      const a = actions[name] || actions.idle;
      if (a !== cur) { prev = cur; cur = a; blend = 0; elapsed = 0; }
      elapsed += dt;
      blend = Math.min(1, blend + dt / 0.09);
      const dur = cur.getClip().duration;
      cur.time = pose.loop ? (elapsed % dur) : Math.min(dur - 1e-4, pose.p * dur);
      for (const x of Object.values(actions)) x.setEffectiveWeight(0);
      cur.setEffectiveWeight(blend);
      if (prev && blend < 1) prev.setEffectiveWeight(1 - blend);
      mixer.update(0);
    },
  };
}

/** Load a venue (static vertex-coloured mesh). */
export async function loadArena(name, { base = 'models/' } = {}) {
  const g = await load(`${base}a_${name}.glb`);
  const obj = g.scene.clone();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient });
  obj.traverse((o) => { if (o.isMesh) { o.material = mat; o.receiveShadow = true; } });
  return obj;
}
