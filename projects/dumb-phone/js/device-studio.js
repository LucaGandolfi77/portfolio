/**
 * device-studio.js — fullscreen Blender GLB viewer ("Device Studio").
 *
 * Loads the generated GLB models with Three.js (vendored, offline), applies
 * the selected finish to the named materials and falls back to the Blender
 * 3/4 still when WebGL is unavailable or motion is reduced.
 */
import { MODELS, findModel } from './models.js';
import { FINISHES, findById } from './appearance.js';
import { stillPath } from './hardware.js';

let els = null;
let callbacks = {};
let overlay;
let renderer = null;
let scene = null;
let camera = null;
let group = null;
let holder = null;
let pmrem = null;
let envRT = null;
let THREE = null;
let loaderCls = null;
let threePromise = null;
let raf = 0;
let lastTime = 0;
let currentModel = 'brick';
let currentFinish = 'graphite';
let modelCache = new Map();
let loadingToken = 0;
let dragging = false;
let pointer = { x: 0, y: 0 };
let rotY = -0.35;
let rotX = 0;
let targetRotY = -0.35;
let targetRotX = 0;
let webglFailed = false;
let resizeObs = null;
let ready = false;
let fallbackMode = false;

function q(id) {
  return document.getElementById(id);
}

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canWebgl() {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl'));
  } catch (error) {
    return false;
  }
}

function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const three = await import('../vendor/three.module.js');
      const mod = await import('../vendor/three-addons/GLTFLoader.js');
      THREE = three;
      loaderCls = mod.GLTFLoader;
      return three;
    })();
  }
  return threePromise;
}

function buildEnvironment() {
  // A tiny procedural softbox room gives the metallic and glass parts life.
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070a12);
  const mk = (color, intensity, w, h, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };
  mk(0xffffff, 2.6, 8, 4, [-6, 7, 10], [0, 0.5, 0]);
  mk(0x9fd4ff, 1.8, 7, 3, [7, 5, 6], [0, -0.6, 0]);
  mk(0x4a7cff, 1.6, 10, 5, [0, 9, -8], [0, 0, 0]);
  mk(0xff4f7a, 1.3, 5, 3, [-8, 3, -4], [0, 0.9, 0]);
  mk(0x23324f, 0.9, 20, 20, [0, 4, 0], [Math.PI / 2, 0, 0]);
  const gen = new THREE.PMREMGenerator(renderer);
  envRT = gen.fromScene(envScene, 0.05);
  pmrem = gen;
  return envRT.texture;
}

function setupScene() {
  scene = new THREE.Scene();
  scene.environment = buildEnvironment();
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 6.2, 19);
  camera.lookAt(0, 5.8, 0);

  const key = new THREE.DirectionalLight(0xfff4e8, 2.6);
  key.position.set(-5, 11, 9);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8fc4ff, 1.5);
  fill.position.set(7, 4, 6);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x6ea8ff, 2.0);
  rim.position.set(0, 7, -9);
  scene.add(rim);
  const warm = new THREE.DirectionalLight(0xff9ab0, 0.9);
  warm.position.set(-6, 2, 4);
  scene.add(warm);

  group = new THREE.Group();
  holder = new THREE.Group();
  group.add(holder);
  scene.add(group);
}

function colorOf(finish, key) {
  const spec = findById(FINISHES, finish);
  return (spec.colors && spec.colors[key]) || '#808080';
}

function setMaterialColor(mat, hex, { metalness, roughness } = {}) {
  if (!mat || !mat.color) return;
  mat.color.set(hex);
  if (metalness !== undefined) mat.metalness = metalness;
  if (roughness !== undefined) mat.roughness = roughness;
  mat.needsUpdate = true;
}

function applyFinishToGroup(finish) {
  if (!group) return;
  const spec = findById(FINISHES, finish);
  const c = spec.colors;
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat || !mat.name) continue;
      const name = mat.name;
      if (/^Shell(\.|$)/.test(name)) {
        setMaterialColor(mat, c.shell, { metalness: finish === 'gold' ? 0.8 : 0.35, roughness: 0.38 });
      } else if (/^FacePanel/.test(name)) {
        setMaterialColor(mat, c.face, { metalness: 0.22, roughness: 0.55 });
      } else if (/^BackPanel/.test(name)) {
        setMaterialColor(mat, c.shell, { metalness: 0.3, roughness: 0.5 });
      } else if (/^KeysDark/.test(name)) {
        setMaterialColor(mat, c.keyDark, { metalness: 0.12, roughness: 0.45 });
      } else if (/^Keys(\.|$)/.test(name)) {
        setMaterialColor(mat, c.key, { metalness: 0.08, roughness: 0.46 });
      } else if (/^Metal/.test(name)) {
        setMaterialColor(mat, c.metal, { metalness: 0.95, roughness: 0.22 });
      } else if (/^Ink/.test(name)) {
        setMaterialColor(mat, c.ink, { metalness: 0, roughness: 0.42 });
      } else if (/^Screen$/.test(name)) {
        setMaterialColor(mat, '#0a0f16', { metalness: 0.3, roughness: 0.08 });
      } else if (/^CallKey/.test(name)) {
        setMaterialColor(mat, '#2c9a57', { metalness: 0.05, roughness: 0.35 });
      } else if (/^EndKey/.test(name)) {
        setMaterialColor(mat, '#b5383d', { metalness: 0.05, roughness: 0.35 });
      } else if (/^Led/.test(name)) {
        setMaterialColor(mat, '#62f07a', { roughness: 0.2 });
        if (mat.emissive) {
          mat.emissive.set('#62f07a');
          mat.emissiveIntensity = 2.2;
        }
      }
    }
  });
}

function fitCamera(object) {
  const prevRot = group.rotation.clone();
  group.rotation.set(0, 0, 0);
  holder.position.set(0, 0, 0);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  holder.position.set(-center.x, -center.y, -center.z);
  group.rotation.copy(prevRot);
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const aspect = camera.aspect || 1;
  const heightDist = (size.y / 2) / Math.tan(fov / 2);
  const widthDist = (size.x / 2) / Math.tan(Math.atan(Math.tan(fov / 2) * aspect));
  const dist = Math.max(heightDist, widthDist, size.z) * 1.18;
  camera.position.set(0, dist * 0.08, dist);
  camera.near = Math.max(0.05, dist * 0.02);
  camera.far = dist * 6;
  camera.updateProjectionMatrix();
  camera.lookAt(0, 0, 0);
}

async function loadModel(modelId) {
  const token = ++loadingToken;
  if (modelCache.has(modelId)) {
    const cached = modelCache.get(modelId);
    if (token !== loadingToken) return;
    holder.clear();
    const inst = cached.clone(true);
    holder.add(inst);
    applyFinishToGroup(currentFinish);
    fitCamera(inst);
    return;
  }
  const gltf = await new Promise((resolve, reject) => {
    const loader = new loaderCls();
    loader.load(`models3d/${modelId}.glb`, resolve, undefined, reject);
  });
  if (token !== loadingToken) return;
  const model = gltf.scene;
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      if (obj.material) obj.material.side = THREE.FrontSide;
    }
  });
  modelCache.set(modelId, model);
  holder.clear();
  const inst = model.clone(true);
  holder.add(inst);
  applyFinishToGroup(currentFinish);
  fitCamera(inst);
}

function resize() {
  if (!renderer || !els || !els.stage) return;
  const w = els.stage.clientWidth || 800;
  const h = els.stage.clientHeight || 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  if (camera) {
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
}

function tick(now) {
  if (overlay.hidden) return;
  raf = requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  if (group) {
    if (!dragging && !reducedMotion()) targetRotY += dt * 0.32;
    rotY += (targetRotY - rotY) * Math.min(1, dt * 8);
    rotX += (targetRotX - rotX) * Math.min(1, dt * 8);
    group.rotation.set(rotX, rotY, 0);
  }
  if (renderer && scene && camera) renderer.render(scene, camera);
}

function updateUi() {
  if (!els) return;
  const model = findModel(currentModel);
  const finish = findById(FINISHES, currentFinish);
  els.modelName.textContent = model.name;
  els.modelTag.textContent = model.tagline;
  els.finishName.textContent = finish.name;
  els.fallback.src = stillPath(model.id);
  els.fallback.alt = `${model.name} — ${finish.name}`;
  for (const btn of els.finishes.querySelectorAll('button[data-finish]')) {
    btn.setAttribute('aria-pressed', btn.dataset.finish === currentFinish ? 'true' : 'false');
    btn.style.setProperty('--swatch', colorOf(btn.dataset.finish, 'shell'));
  }
  els.use.textContent = `Use ${model.name}`;
}

async function ensureThree() {
  if (ready) return true;
  if (!canWebgl() || reducedMotion()) {
    fallbackMode = true;
    return false;
  }
  try {
    await loadThree();
    const canvas = els.canvas;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    setupScene();
    resizeObs = new ResizeObserver(resize);
    resizeObs.observe(els.stage);
    resize();
    wirePointer();
    ready = true;
    return true;
  } catch (error) {
    webglFailed = true;
    fallbackMode = true;
    if (renderer) { try { renderer.dispose(); } catch (e) { /* ignore */ } }
    renderer = null;
    return false;
  }
}

function wirePointer() {
  const canvas = els.canvas;
  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    pointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = { x: event.clientX, y: event.clientY };
    targetRotY += dx * 0.012;
    targetRotX = Math.max(-0.35, Math.min(0.35, targetRotX + dy * 0.008));
  });
  const end = () => {
    dragging = false;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);
}

async function refreshModel() {
  updateUi();
  const useFallback = fallbackMode || !ready || webglFailed;
  els.canvas.hidden = useFallback;
  els.fallback.hidden = !useFallback;
  if (useFallback) {
    els.loading.hidden = true;
    return;
  }
  try {
    els.loading.hidden = false;
    await loadModel(currentModel);
    els.loading.hidden = true;
  } catch (error) {
    fallbackMode = true;
    els.canvas.hidden = true;
    els.fallback.hidden = false;
    els.loading.hidden = true;
  }
}

function stepModel(delta) {
  const ids = MODELS.map((m) => m.id);
  const i = ids.indexOf(currentModel);
  currentModel = ids[(i + delta + ids.length) % ids.length];
  targetRotY = -0.35;
  targetRotX = 0;
  rotY = -0.35;
  rotX = 0;
  refreshModel();
}

function setFinish(id) {
  currentFinish = findById(FINISHES, id).id;
  if (group && ready) applyFinishToGroup(currentFinish);
  updateUi();
}

function buildFinishSwatches() {
  els.finishes.innerHTML = FINISHES.map((f) => (
    `<button type="button" class="studio-swatch" data-finish="${f.id}" aria-label="${f.name}" aria-pressed="false" title="${f.name}"><span></span><em>${f.name}</em></button>`
  )).join('');
  els.finishes.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-finish]');
    if (btn) setFinish(btn.dataset.finish);
  });
}

function onKey(event) {
  if (!overlay || overlay.hidden) return;
  if (event.key === 'Escape') { event.preventDefault(); closeStudio(); }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); stepModel(-1); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); stepModel(1); }
}

export function initStudio() {
  overlay = q('studio');
  if (!overlay) return;
  els = {
    overlay,
    canvas: q('studioCanvas'),
    fallback: q('studioFallback'),
    stage: q('studioStage'),
    loading: q('studioLoading'),
    modelName: q('studioModelName'),
    modelTag: q('studioModelTag'),
    finishName: q('studioFinishName'),
    finishes: q('studioFinishes'),
    use: q('studioUse'),
    close: q('studioClose'),
    prev: q('studioPrevModel'),
    next: q('studioNextModel'),
    rotateL: q('studioRotateLeft'),
    rotateR: q('studioRotateRight'),
    title: q('studioTitle')
  };
  buildFinishSwatches();
  els.prev.addEventListener('click', () => stepModel(-1));
  els.next.addEventListener('click', () => stepModel(1));
  els.rotateL.addEventListener('click', () => { targetRotY -= 0.45; rotY -= 0.45; });
  els.rotateR.addEventListener('click', () => { targetRotY += 0.45; rotY += 0.45; });
  els.close.addEventListener('click', () => closeStudio());
  els.use.addEventListener('click', () => {
    const model = currentModel;
    const finish = currentFinish;
    const cb = callbacks.onUse;
    closeStudio();
    if (typeof cb === 'function') cb(model, finish);
  });
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeStudio();
  });
  document.addEventListener('keydown', onKey);
}

export async function openStudio({ model, finish, onUse, onClose } = {}) {
  if (!overlay) initStudio();
  if (!overlay) return;
  currentModel = findModel(model).id;
  currentFinish = findById(FINISHES, finish).id;
  callbacks = { onUse, onClose };
  overlay.hidden = false;
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('studio-open');
  updateUi();
  els.close.focus();
  const ok = await ensureThree();
  if (ok) {
    resize();
    lastTime = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
    // reset the pivot before loading a new model
    await refreshModel();
  } else {
    els.canvas.hidden = true;
    els.fallback.hidden = false;
    els.loading.hidden = true;
  }
}

export function closeStudio() {
  if (!overlay || overlay.hidden) return;
  overlay.hidden = true;
  overlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('studio-open');
  cancelAnimationFrame(raf);
  raf = 0;
  const cb = callbacks.onClose;
  callbacks = {};
  if (typeof cb === 'function') cb();
}

export function isStudioOpen() {
  return !!(overlay && !overlay.hidden);
}
