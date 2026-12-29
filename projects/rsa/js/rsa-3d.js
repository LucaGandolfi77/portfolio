/**
 * rsa-3d.js — Blender glass padlock viewer for the Crypto Lab.
 * Loads models3d/rsa-lock.glb with Three.js (vendored) and animates emissive
 * states + shackle opening. Falls back to Blender stills when WebGL is off.
 */

const STILLS = {
  locked: 'models3d/stills/locked.webp',
  unlocked: 'models3d/stills/unlocked.webp',
  error: 'models3d/stills/error.webp'
};

const STATE_META = {
  idle: {
    label: 'Bloccato', still: 'locked',
    desc: 'Chiave pronta: il lucchetto in vetro custodisce i due primi p e q e il modulo n.'
  },
  encrypt: {
    label: 'Cifratura', still: 'locked',
    desc: 'c = m^e mod n: il messaggio entra nel nucleo e viene trasformato in cifrato.'
  },
  decrypt: {
    label: 'Decifratura', still: 'unlocked',
    desc: 'm = c^d mod n (o via CRT): il lucchetto si apre e il messaggio torna leggibile.'
  },
  sign: {
    label: 'Firma', still: 'unlocked',
    desc: 'firma = hash(m)^d mod n: solo chi possiede d può generare la firma.'
  },
  verified: {
    label: 'Verificato', still: 'unlocked',
    desc: 'firma^e mod n == hash(m): il lucchetto si apre in verde, firma autentica.'
  },
  error: {
    label: 'Non valido', still: 'error',
    desc: 'Verifica fallita o dato manomesso: il vetro si accende di rosso.'
  },
  attack: {
    label: 'Attacco', still: 'error',
    desc: 'Un fattore di n è stato trovato: la chiave privata è compromessa.'
  }
};

const STATE_STYLE = {
  idle: { a: 0x26d9ff, b: 0xd45cff, core: 0x8fd8ff, glass: 0x8fd8ff, open: 0 },
  encrypt: { a: 0xffd166, b: 0xff8a5c, core: 0xffc14d, glass: 0xffd166, open: 0 },
  decrypt: { a: 0x5cff9d, b: 0x4dffd2, core: 0x7dffb0, glass: 0x6cffb5, open: 1 },
  sign: { a: 0xa594ff, b: 0x6ee7ff, core: 0xb9a7ff, glass: 0xa594ff, open: 1 },
  verified: { a: 0x5cff9d, b: 0x7dffb0, core: 0x8dffc0, glass: 0x6cffb5, open: 1 },
  error: { a: 0xff3355, b: 0xff6e85, core: 0xff5d73, glass: 0xff3355, open: 0 },
  attack: { a: 0xff3355, b: 0xff9a6b, core: 0xff5d73, glass: 0xff4f5f, open: 0 }
};

let els = null;
let state = 'idle';
let onStateChange = null;
let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let pivotModel = null;
let shackle = null;
let keyNode = null;
let materials = {};
let basePivotPos = null;
let basePivotRot = null;
let fallbackMode = false;
let ready = false;
let loadingPromise = null;
let raf = 0;
let lastTime = 0;
let visible = false;
let resizeObs = null;
let rotY = -0.4;
let rotX = 0.05;
let targetRotY = -0.4;
let targetRotX = 0.05;
let dragging = false;
let pointer = { x: 0, y: 0 };
let currentA = 0;
let currentB = 0;
let currentCore = 0;
let openAmount = 0;
let pulse = 0;

function q(id) { return document.getElementById(id); }

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canWebgl() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch (err) { return false; }
}

function metaFor(name) {
  return STATE_META[name] || STATE_META.idle;
}

function styleFor(name) {
  return STATE_STYLE[name] || STATE_STYLE.idle;
}

function updateDom() {
  if (!els) return;
  const meta = metaFor(state);
  const useFallback = fallbackMode || !ready;
  if (els.canvas) els.canvas.classList.toggle('hidden', useFallback);
  if (els.fallback) {
    els.fallback.classList.toggle('hidden', !useFallback);
    els.fallback.src = STILLS[meta.still];
    els.fallback.alt = 'Lucchetto RSA in vetro — ' + meta.label;
  }
  if (els.stateLabel) els.stateLabel.textContent = meta.label;
  if (els.stateDesc) els.stateDesc.textContent = meta.desc;
  if (els.stateDot) els.stateDot.dataset.state = state;
  if (typeof onStateChange === 'function') onStateChange(state, meta);
}

function buildEnvironment() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070a18);
  const add = (color, mult, w, h, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };
  add(0xffffff, 2.4, 8, 4, [-5, 6, 8], [0, 0.5, 0]);
  add(0x9fd4ff, 1.8, 7, 3, [6, 4, 6], [0, -0.6, 0]);
  add(0x6a5cff, 1.6, 10, 5, [0, 8, -8], [0, 0, 0]);
  add(0xff5f9e, 1.2, 5, 3, [-7, 3, -4], [0, 0.9, 0]);
  add(0x1b2846, 0.9, 20, 20, [0, 4, 0], [Math.PI / 2, 0, 0]);
  const gen = new THREE.PMREMGenerator(renderer);
  return gen.fromScene(envScene, 0.05).texture;
}

function applyMaterials() {
  if (!THREE) return;
  const st = styleFor(state);
  if (materials.primeA) {
    materials.primeA.emissive.setHex(st.a);
    materials.primeA.color.setHex(st.a);
    materials.primeA.emissiveIntensity = 2.8 + pulse * 0.8;
  }
  if (materials.primeB) {
    materials.primeB.emissive.setHex(st.b);
    materials.primeB.color.setHex(st.b);
    materials.primeB.emissiveIntensity = 2.8 + pulse * 0.8;
  }
  if (materials.core) {
    materials.core.emissive.setHex(st.core);
    materials.core.color.setHex(st.core);
    materials.core.emissiveIntensity = 2.4 + pulse;
  }
  if (materials.glass) {
    materials.glass.emissive.setHex(st.glass);
    materials.glass.emissiveIntensity = state === 'idle' ? 0.16 : 0.34;
  }
  if (materials.metal) {
    materials.metal.emissive.setHex(st.a);
    materials.metal.emissiveIntensity = state === 'error' || state === 'attack' ? 0.16 : 0.04;
  }
}

function fitCamera(object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  if (pivotModel) {
    pivotModel.position.set(-center.x, -center.y, -center.z);
  }
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const aspect = camera.aspect || 1;
  const heightDist = (size.y / 2) / Math.tan(fov / 2);
  const widthDist = (size.x / 2) / Math.tan(Math.atan(Math.tan(fov / 2) * aspect));
  const dist = Math.max(heightDist, widthDist, size.z) * 1.12;
  camera.position.set(0, dist * 0.06, dist);
  camera.near = Math.max(0.05, dist * 0.02);
  camera.far = dist * 6;
  camera.updateProjectionMatrix();
  camera.lookAt(0, 0, 0);
}

async function loadThreeAndModel() {
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    if (reducedMotion() || !canWebgl()) {
      fallbackMode = true;
      return false;
    }
    try {
      THREE = await import('../vendor/three.module.js');
      const mod = await import('../vendor/three-addons/GLTFLoader.js');
      const canvas = els.canvas;
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      scene = new THREE.Scene();
      scene.environment = buildEnvironment();
      camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const key = new THREE.DirectionalLight(0xfff4e8, 2.6);
      key.position.set(-4, 9, 8);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0x8fc4ff, 1.5);
      fill.position.set(6, 3, 6);
      scene.add(fill);
      const rim = new THREE.DirectionalLight(0x6ea8ff, 2.0);
      rim.position.set(0, 6, -8);
      scene.add(rim);
      const warm = new THREE.DirectionalLight(0xff9ab0, 0.9);
      warm.position.set(-5, 2, 4);
      scene.add(warm);
      pivotModel = new THREE.Group();
      scene.add(pivotModel);

      const gltf = await new Promise((resolve, reject) => {
        const loader = new mod.GLTFLoader();
        loader.load('models3d/rsa-lock.glb', resolve, undefined, reject);
      });
      const model = gltf.scene;
      model.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.frustumCulled = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || !mat.name) continue;
          if (/^PrimeA/.test(mat.name)) materials.primeA = mat;
          else if (/^PrimeB/.test(mat.name)) materials.primeB = mat;
          else if (/^CoreGlow/.test(mat.name)) materials.core = mat;
          else if (/^LockGlass/.test(mat.name)) materials.glass = mat;
          else if (/^LockMetal/.test(mat.name)) materials.metal = mat;
        }
      });
      model.rotation.y = 0;
      pivotModel.add(model);
      shackle = model.getObjectByName('ShacklePivot');
      keyNode = model.getObjectByName('Key');
      if (shackle) {
        basePivotPos = shackle.position.clone();
        basePivotRot = shackle.rotation.clone();
      }
      fitCamera(model);
      applyMaterials();
      resizeObs = new ResizeObserver(resize);
      resizeObs.observe(els.stage);
      resize();
      bindPointer();
      ready = true;
      fallbackMode = false;
      return true;
    } catch (err) {
      fallbackMode = true;
      ready = false;
      if (renderer) { try { renderer.dispose(); } catch (e) {} }
      renderer = null;
      return false;
    }
  })();
  return loadingPromise;
}

function resize() {
  if (!renderer || !els || !els.stage) return;
  const w = els.stage.clientWidth || 400;
  const h = els.stage.clientHeight || 400;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  if (camera) {
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
}

function bindPointer() {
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
    targetRotX = Math.max(-0.35, Math.min(0.45, targetRotX + dy * 0.008));
  });
  const end = () => { dragging = false; canvas.classList.remove('dragging'); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);
}

function tick(now) {
  if (!visible) return;
  raf = requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  const st = styleFor(state);
  const openTarget = st.open ? 1 : 0;
  openAmount += (openTarget - openAmount) * Math.min(1, dt * 5);
  pulse = (Math.sin(now * 0.003) + 1) / 2;
  if (!dragging && !reducedMotion()) targetRotY += dt * 0.35;
  rotY += (targetRotY - rotY) * Math.min(1, dt * 8);
  rotX += (targetRotX - rotX) * Math.min(1, dt * 8);
  if (pivotModel) pivotModel.rotation.set(rotX, rotY, 0);
  if (shackle && basePivotPos) {
    // In glTF (Y-up): lift and swing the shackle around the right hinge
    shackle.position.set(
      basePivotPos.x + 0.02 * openAmount,
      basePivotPos.y + 0.14 * openAmount,
      basePivotPos.z
    );
    shackle.rotation.set(
      basePivotRot.x,
      basePivotRot.y,
      basePivotRot.z - 0.34 * openAmount
    );
  }
  if (keyNode) {
    const float = Math.sin(now * 0.0016) * 0.06;
    keyNode.position.y = (keyNode.userData.baseY ?? (keyNode.userData.baseY = keyNode.position.y)) + float;
    keyNode.rotation.y = (keyNode.userData.baseRotY ?? (keyNode.userData.baseRotY = keyNode.rotation.y)) + now * 0.0004;
  }
  applyMaterials();
  if (renderer && scene && camera) renderer.render(scene, camera);
}

export function setVaultState(nextState, meta) {
  state = STATE_STYLE[nextState] ? nextState : 'idle';
  if (typeof meta === 'object' && meta && meta.onStateChange) onStateChange = meta.onStateChange;
  updateDom();
}

export function getVaultState() {
  return state;
}

export async function showVault() {
  if (!els) initVault();
  if (!els) return;
  visible = true;
  updateDom();
  const ok = await loadThreeAndModel();
  if (els.canvas) {
    els.canvas.hidden = !ok;
    els.canvas.classList.toggle('hidden', !ok);
  }
  if (els.fallback) {
    const meta = metaFor(state);
    els.fallback.src = STILLS[meta.still];
    els.fallback.classList.toggle('hidden', ok);
  }
  if (ok) {
    resize();
    lastTime = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }
}

export function hideVault() {
  visible = false;
  cancelAnimationFrame(raf);
  raf = 0;
  if (els && els.canvas) els.canvas.classList.remove('dragging');
}

export function initVault(callbacks = {}) {
  els = {
    canvas: q('vaultCanvas'),
    fallback: q('vaultFallback'),
    stage: q('vaultStage'),
    stateLabel: q('vaultStateLabel'),
    stateDesc: q('vaultStateDesc'),
    stateDot: q('vaultStateDot')
  };
  if (callbacks && typeof callbacks.onStateChange === 'function') onStateChange = callbacks.onStateChange;
  if (!els.stage) return;
  updateDom();
}

export function refreshVaultLayout() {
  if (visible && ready) resize();
}
