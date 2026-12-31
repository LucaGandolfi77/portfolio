/* Fashion Detect — live Three.js Atelier Prism viewer (local vendor, GLB from Blender) */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/three-addons/GLTFLoader.js';

const STATE_LOOK = {
  idle: {
    scan: 0x4ddfff, pink: 0xff5a94, gold: 0xffc95c, mint: 0x5ef0a8, coral: 0xff8f7a,
    halo: 0x6fa8ff, form: 0x5a7cff, tape: 0xffc95c, focus: 0xffc95c, glow: 1.4, exposure: 1.0,
    goldLight: 12, cyanLight: 11, violetLight: 10
  },
  scanning: {
    scan: 0x5ef4ff, pink: 0x7fdcff, gold: 0x7ff2ff, mint: 0x6ef2c4, coral: 0xffa58f,
    halo: 0x5ac8ff, form: 0x5ac8ff, tape: 0x5ef4ff, focus: 0x5ef4ff, glow: 2.1, exposure: 1.02,
    goldLight: 8, cyanLight: 16, violetLight: 10
  },
  analyzing: {
    scan: 0xb48cff, pink: 0xd07aff, gold: 0xb59aff, mint: 0x8cf6c8, coral: 0xffa58f,
    halo: 0x9c7bff, form: 0x8f7aff, tape: 0xb08cff, focus: 0xb48cff, glow: 2.2, exposure: 1.03,
    goldLight: 9, cyanLight: 12, violetLight: 17
  },
  result: {
    scan: 0xffd166, pink: 0xff5a94, gold: 0xffd166, mint: 0x7ef2c2, coral: 0xffa58f,
    halo: 0xffb45c, form: 0xffb86a, tape: 0xffd166, focus: 0xffd166, glow: 2.3, exposure: 1.06,
    goldLight: 19, cyanLight: 11, violetLight: 11
  },
  error: {
    scan: 0xff6a52, pink: 0xff5a52, gold: 0xff7a5c, mint: 0x9ad6b8, coral: 0xff5a4a,
    halo: 0xff6650, form: 0xb85a6a, tape: 0xff7a5c, focus: 0xff6a52, glow: 1.3, exposure: 0.96,
    goldLight: 9, cyanLight: 7, violetLight: 7
  }
};

function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1a2a5e');
  g.addColorStop(0.42, '#151238');
  g.addColorStop(0.74, '#2a1848');
  g.addColorStop(1, '#0b0a22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const glow = (x, y, r, color) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(118, 66, 100, 'rgba(77,223,255,.9)');
  glow(392, 74, 96, 'rgba(255,90,148,.75)');
  glow(258, 190, 96, 'rgba(255,201,92,.6)');
  glow(448, 196, 76, 'rgba(180,140,255,.55)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export async function createViewer({ container, modelUrl = './models3d/fashion-prism.glb', onReady } = {}) {
  if (!container) throw new Error('Viewer container missing');
  const canvas = document.createElement('canvas');
  canvas.className = 'fd-viewer-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    throw new Error('WebGL non disponibile');
  }
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
  if (/swiftshader|llvmpipe|software/i.test(gpuName)) {
    try { renderer.dispose(); } catch (e) {}
    throw new Error('Renderer software: uso il turntable pre-renderizzato');
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = STATE_LOOK.idle.exposure;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.environment = makeEnvironment(renderer);

  scene.add(new THREE.AmbientLight(0xdde8ff, 0.55));
  const key = new THREE.DirectionalLight(0xfff2df, 1.8);
  key.position.set(-3, 5, 5.5);
  scene.add(key);
  const gold = new THREE.PointLight(0xffc95c, 12, 16, 2);
  gold.position.set(0, 2.8, 2.6);
  scene.add(gold);
  const cyan = new THREE.PointLight(0x4ddfff, 11, 14, 2);
  cyan.position.set(-2.5, 1.6, 3.0);
  scene.add(cyan);
  const violet = new THREE.PointLight(0xb48cff, 10, 14, 2);
  violet.position.set(2.6, 1.8, 2.8);
  scene.add(violet);

  const group = new THREE.Group();
  scene.add(group);

  const mats = new Map();
  const disposables = [];
  const swatches = [];
  const tags = [];
  const motes = [];
  const gems = [];
  let haloRing = null;
  let scanRing = null;
  let scanRing2 = null;
  let lensCore = null;
  let focusCore = null;
  let lightRing = null;
  let focusCenter = new THREE.Vector3(0, 1.2, 0);
  let state = 'idle';
  let active = true;
  let dragging = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  let angleY = -0.12;
  let spin = 0;
  let baseDist = 8.4;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(modelUrl);
  if (destroyed) throw new Error('Viewer disposed');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 3.4 / Math.max(size.x, 0.001);
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  group.add(root);
  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      let mat = obj.material;
      if (mat && mat.name === 'FocusCore') {
        mat = mat.clone();
        mat.name = 'FocusCoreClone';
        obj.material = mat;
      }
      if (mat && mat.name === 'GlassForm') {
        mat = mat.clone();
        mat.name = 'GlassFormClone';
        obj.material = mat;
      }
      const matList = Array.isArray(mat) ? mat : [mat];
      for (const m of matList) {
        if (!m) continue;
        if (m.name) mats.set(m.name, m);
        disposables.push(m);
        if (m.isMeshPhysicalMaterial) {
          m.envMapIntensity = 0.95;
          if (m.transmission > 0.2) {
            m.thickness = Math.max(m.thickness || 0, 0.35);
            m.ior = m.ior || 1.47;
          }
        }
      }
      if (obj.geometry) disposables.push(obj.geometry);
      if (obj.name === 'HaloRing') haloRing = obj;
      if (obj.name === 'ScanRing') scanRing = obj;
      if (obj.name === 'ScanRing2') scanRing2 = obj;
      if (obj.name === 'LensCore') lensCore = obj;
      if (obj.name === 'FocusCore') focusCore = obj;
      if (obj.name === 'LightRing') lightRing = obj;
    }
    if (/^Swatch_(\d+)$/.test(obj.name)) swatches.push({ mesh: obj, base: obj.position.clone(), rot: obj.rotation.clone(), index: swatches.length });
    if (/^Tag_(\d+)$/.test(obj.name)) tags.push({ mesh: obj, base: obj.position.clone(), rot: obj.rotation.clone(), index: tags.length });
    if (/^DustMote_(\d+)$/.test(obj.name)) motes.push({ mesh: obj, base: obj.position.clone(), index: motes.length });
    if (/^FocusGem_(\d+)$/.test(obj.name)) gems.push({ mesh: obj, base: obj.position.clone(), index: gems.length });
  });

  const focusObj = root.getObjectByName('FocusCore') || root.getObjectByName('HaloRing');
  if (focusObj) {
    focusObj.updateWorldMatrix(true, false);
    focusObj.getWorldPosition(focusCenter);
    group.worldToLocal(focusCenter);
  }

  function applyState() {
    const look = STATE_LOOK[state] || STATE_LOOK.idle;
    const paint = (name, color, strength, base) => {
      const m = mats.get(name);
      if (!m) return;
      if (base && m.color) m.color.setHex(base);
      if (m.emissive) {
        m.emissive.setHex(color);
        m.emissiveIntensity = strength;
      }
    };
    paint('GlowCyan', look.scan, look.glow * 1.6, look.scan);
    paint('GlowPink', look.pink, look.glow * 1.4, look.pink);
    paint('TapeGlow', look.tape, look.glow * 2.3, look.tape);
    paint('FocusCoreClone', look.focus, look.glow * 2.8, look.focus);
    paint('HaloGlass', look.halo, look.glow * 0.55, look.halo);
    paint('GlassFormClone', look.form, 0.12 + look.glow * 0.08, look.form);
    paint('GlowGold', look.gold, look.glow * 1.1, look.gold);
    paint('GlowMint', look.mint, look.glow * 0.9, look.mint);
    paint('GlowCoral', look.coral, look.glow, look.coral);
    paint('Mote', look.focus, look.glow * 2.4, look.focus);
    renderer.toneMappingExposure = look.exposure;
    gold.intensity = look.goldLight;
    cyan.intensity = look.cyanLight;
    violet.intensity = look.violetLight;
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    baseDist = Math.max((4.0 / 2) / Math.tan(hFov / 2), (4.5 / 2) / Math.tan(vFov / 2)) * 1.08;
    camera.position.set(0, baseDist * 0.22, baseDist);
    camera.lookAt(0, 0.02, 0);
    camera.updateProjectionMatrix();
  }

  function renderFrame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(renderFrame);
    if (!active || document.hidden) { last = now; return; }
    if (!dragging && now - lastDraw < 32) return;
    lastDraw = now;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const t = now / 1000;
    const look = STATE_LOOK[state] || STATE_LOOK.idle;
    if (!dragging) spin += dt * 0.11;
    group.rotation.y = angleY + spin;

    if (scanRing) {
      scanRing.rotation.y += dt * (state === 'scanning' || state === 'analyzing' ? 1.6 : 0.35);
      const s = 1 + Math.sin(t * 2.2) * 0.025;
      scanRing.scale.setScalar(s);
      const m = scanRing.material;
      if (m && m.emissive) m.emissiveIntensity = look.glow * (1.25 + 0.35 * Math.sin(t * 3.1));
    }
    if (scanRing2) {
      scanRing2.rotation.y -= dt * (state === 'analyzing' ? 2.1 : 0.5);
      const s = 1 + Math.sin(t * 1.8 + 1.2) * 0.03;
      scanRing2.scale.setScalar(s);
    }
    if (haloRing) {
      haloRing.rotation.z += dt * 0.14;
      const m = haloRing.material;
      if (m && m.emissive) m.emissiveIntensity = look.glow * (0.45 + 0.16 * Math.sin(t * 1.7));
    }
    if (lensCore) {
      const s = 1 + Math.sin(t * (state === 'analyzing' ? 5 : 2.4)) * 0.06;
      lensCore.scale.setScalar(s);
    }
    if (focusCore) {
      const s = 1 + Math.sin(t * 2.6) * 0.08;
      focusCore.scale.setScalar(s);
      focusCore.rotation.y += dt * 0.5;
    }
    if (lightRing) {
      const m = lightRing.material;
      if (m && m.emissive) m.emissiveIntensity = look.glow * (1.2 + 0.3 * Math.sin(t * 2.5));
    }
    swatches.forEach((s, i) => {
      const mesh = s.mesh;
      if (!mesh) return;
      mesh.position.y = s.base.y + Math.sin(t * 1.2 + i * 1.4) * 0.045;
      mesh.rotation.z = s.rot.z + Math.sin(t * 1.5 + i * 1.1) * 0.05;
    });
    tags.forEach((tag, i) => {
      const mesh = tag.mesh;
      if (!mesh) return;
      mesh.position.y = tag.base.y + Math.sin(t * 1.6 + i * 1.8) * 0.035;
      mesh.rotation.z = tag.rot.z + Math.sin(t * 1.1 + i) * 0.07;
    });
    gems.forEach((g, i) => {
      const mesh = g.mesh;
      if (!mesh) return;
      const a = t * (state === 'scanning' || state === 'analyzing' ? 0.85 : 0.32) + i * (Math.PI / 2);
      const cx = focusCenter.x;
      const cz = focusCenter.z;
      const rr = Math.hypot(g.base.x - cx, g.base.z - cz) || 1;
      const a0 = Math.atan2(g.base.z - cz, g.base.x - cx);
      const ang = a0 + a;
      mesh.position.x = cx + Math.cos(ang) * rr;
      mesh.position.z = cz + Math.sin(ang) * rr;
      mesh.position.y = g.base.y + Math.sin(t * 1.4 + i * 1.5) * 0.04;
      mesh.rotation.y += dt * 0.6;
    });
    motes.forEach((m, i) => {
      if (!m.mesh) return;
      m.mesh.position.y = m.base.y + Math.sin(t * 1.8 + i * 1.25) * 0.06;
      m.mesh.position.x = m.base.x + Math.cos(t * 0.9 + i * 0.8) * 0.035;
    });
    renderer.render(scene, camera);
  }

  resize();
  applyState();
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (destroyed) throw new Error('Viewer disposed');
  renderer.render(scene, camera);
  raf = requestAnimationFrame(renderFrame);
  if (typeof onReady === 'function') onReady();

  return {
    isReady: () => !destroyed,
    setState(next) {
      state = STATE_LOOK[next] ? next : 'idle';
      applyState();
    },
    setActive(value) { active = !!value; last = 0; },
    setDragging(value) { dragging = !!value; },
    rotateBy(delta) {
      if (dragging) angleY += Number(delta) || 0;
      else spin += Number(delta) || 0;
    },
    reset() {
      angleY = -0.12;
      spin = 0;
    },
    resize,
    dispose() {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.environment?.dispose?.();
      for (const item of disposables) {
        try { item.dispose?.(); } catch (e) {}
      }
      try { renderer.dispose(); } catch (e) {}
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
  };
}
