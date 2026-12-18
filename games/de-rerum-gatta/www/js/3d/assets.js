/* GLB loading and material dressing for the cozy garden and portraits. */
import * as T from '../../vendor/three.js';

const BASE = new URL('../../models/', import.meta.url).href;
const loader = new T.GLTFLoader();
const cache = new Map();

export function loadGlb(name) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`${BASE}${name}.glb`));
  return cache.get(name);
}

const MATERIALS = {
  fur: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0 }),
  cloth: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 }),
  plant: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.80, metalness: 0.0 }),
  wood: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0 }),
  stone: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.0 }),
  water: () => new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.14, metalness: 0.08,
    transparent: true, opacity: 0.72, depthWrite: false,
  }),
  glow: () => new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
const shared = {};

function materialFor(name) {
  const key = MATERIALS[name] ? name : 'stone';
  if (!shared[key]) shared[key] = MATERIALS[key]();
  return shared[key];
}

export function dressMaterials(root, { castShadow = true, receiveShadow = true } = {}) {
  root.traverse(obj => {
    if (!obj.isMesh) return;
    const source = Array.isArray(obj.material) ? obj.material : [obj.material];
    const dressed = source.map(m => materialFor(m?.name || 'stone'));
    obj.material = Array.isArray(obj.material) ? dressed : dressed[0];
    const isGlow = source.some(m => m?.name === 'glow');
    const isWater = source.some(m => m?.name === 'water');
    obj.castShadow = castShadow && !isGlow && !isWater;
    obj.receiveShadow = receiveShadow && !isGlow;
    if (obj.isSkinnedMesh) obj.frustumCulled = false;
  });
  return root;
}

/* I gatti dei due fiori aggiunti in 0.3.0 riusano i modelli di Einstein e Lorenz. */
const CAT_MODELS = { godel: 'einstein', turing: 'lorenz' };

export async function loadAnimatedCat(id, opts = {}) {
  const name = (id === 'gatta' || id === 'leopardi') ? 'gatta' : `cats/${CAT_MODELS[id] || id}`;
  const gltf = await loadGlb(name);
  const root = T.cloneSkinned(gltf.scene);
  dressMaterials(root, opts);
  const mixer = new T.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);

  let base = null;
  let baseName = null;
  let oneShot = null;

  function play(clipName, { once = false, fade = 0.22, timeScale = 1 } = {}) {
    const act = actions[clipName];
    if (!act) return;
    act.timeScale = timeScale;
    if (once) {
      if (oneShot && oneShot !== act) oneShot.fadeOut(0.12);
      oneShot = act;
      act.reset();
      act.setLoop(T.LoopOnce, 1);
      act.clampWhenFinished = false;
      act.setEffectiveWeight(1);
      act.fadeIn(0.12).play();
      return;
    }
    if (baseName === clipName && !oneShot) return;
    act.reset();
    act.setLoop(T.LoopRepeat, Infinity);
    act.setEffectiveWeight(1);
    act.play();
    if (base && base !== act) act.crossFadeFrom(base, fade, false);
    base = act;
    baseName = clipName;
  }

  mixer.addEventListener('finished', e => {
    if (e.action === oneShot) {
      e.action.fadeOut(0.2);
      oneShot = null;
    }
  });

  const bones = {};
  root.traverse(obj => { if (obj.isBone) bones[obj.name] = obj; });

  return {
    root, mixer, actions, bones, play,
    get current() { return baseName; },
    get busy() { return Boolean(oneShot); },
    update(dt) { mixer.update(dt); },
  };
}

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
      return tpl ? tpl.clone(true) : null;
    },
  };
}

export async function preload(names) {
  await Promise.all(names.map(loadGlb));
}

export function disposeLibrary(lib) { return lib; }
