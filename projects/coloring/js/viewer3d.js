/* Coloring Studio — live Three.js Color Atelier Mk II (Blender GLB, lazy loaded) */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/three-addons/GLTFLoader.js';

const DEFAULT_PALETTE = [
  '#e63946', '#ff7b00', '#ffb703', '#ffd166', '#90be6d', '#38b000',
  '#06d6a0', '#00d4ff', '#4895ef', '#3a86ff', '#5e60ce', '#7209b7',
  '#b5179e', '#f72585', '#ff5d8f', '#ff8fab', '#f4cbaa', '#8b5e34',
  '#9ef01a', '#caf7cf', '#7ec8e3', '#8d99ae', '#343a40', '#111111'
];

const STATE_LOOK = {
  idle: { exposure: 0.94, cyan: 13, rose: 10, amber: 11, emissive: 1.0, labelPower: 1.2 },
  active: { exposure: 1.0, cyan: 17, rose: 18, amber: 12, emissive: 1.35, labelPower: 1.65 },
  saved: { exposure: 0.98, cyan: 14, rose: 10, amber: 17, emissive: 1.2, labelPower: 1.55 },
  error: { exposure: 0.9, cyan: 8, rose: 18, amber: 8, emissive: 1.15, labelPower: 1.6 }
};

function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#dfe9ff');
  g.addColorStop(0.35, '#9ed7ee');
  g.addColorStop(0.62, '#313566');
  g.addColorStop(1, '#101029');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const glow = (x, y, r, color) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(105, 65, 92, 'rgba(255,128,175,.86)');
  glow(390, 80, 88, 'rgba(255,207,110,.72)');
  glow(268, 195, 92, 'rgba(72,214,255,.68)');
  glow(450, 205, 76, 'rgba(92,246,196,.5)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

function hexToInt(hex) {
  const clean = String(hex || '').replace('#', '');
  return /^[0-9a-f]{6}$/i.test(clean) ? parseInt(clean, 16) : 0x63e8ff;
}

export async function createViewer({ container, modelUrl = './models3d/coloring-studio.glb', onReady } = {}) {
  if (!container) throw new Error('Viewer container missing');
  let renderer;
  const canvas = document.createElement('canvas');
  canvas.className = 'coloring-viewer-canvas';
  canvas.setAttribute('aria-hidden', 'true');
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
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.environment = makeEnvironment(renderer);

  scene.add(new THREE.AmbientLight(0xe6edff, 0.55));
  const key = new THREE.DirectionalLight(0xfff2e4, 1.65);
  key.position.set(-2.8, 4.2, 5.4);
  scene.add(key);
  const cyan = new THREE.PointLight(0x63dcff, 13, 12, 2);
  cyan.position.set(-3.1, 1.3, 3.2);
  scene.add(cyan);
  const rose = new THREE.PointLight(0xff6fa8, 10, 12, 2);
  rose.position.set(3.2, 1.6, 3.1);
  scene.add(rose);
  const amber = new THREE.PointLight(0xffc76a, 11, 12, 2);
  amber.position.set(0.4, -2.0, 2.8);
  scene.add(amber);

  const group = new THREE.Group();
  scene.add(group);

  const mats = new Map();
  const wellMeshes = [];
  const ringMeshes = [];
  const tileMeshes = [];
  const disposables = [];
  let state = 'idle';
  let color = '#63e8ff';
  let palette = DEFAULT_PALETTE.slice();
  let active = true;
  let dragging = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  let angleY = -0.16;
  let angleX = 0.02;
  let spin = 0;
  let baseDist = 9;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(modelUrl);
  if (destroyed) throw new Error('Viewer disposed');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 4.5 / Math.max(size.x, 0.001);
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  root.position.y += 0.02;
  group.add(root);

  root.traverse(obj => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of list) {
      if (!mat) continue;
      mats.set(mat.name, mat);
      disposables.push(mat);
      if (mat.isMeshPhysicalMaterial) {
        mat.envMapIntensity = 0.95;
        if (mat.transmission > 0.2) {
          mat.thickness = Math.max(mat.thickness || 0, 0.32);
          mat.ior = mat.ior || 1.45;
          mat.side = THREE.FrontSide;
        }
      }
    }
    if (obj.geometry) disposables.push(obj.geometry);
    if (/^PaintWell_\d+$/.test(obj.name)) wellMeshes.push({ mesh: obj, index: Number(obj.name.slice(-1)) });
    if (/^ColorRingBead_\d+$/.test(obj.name)) ringMeshes.push({ mesh: obj, index: Number(obj.name.split('_').pop()) });
    if (/^TileCell_\d+$/.test(obj.name)) tileMeshes.push({ mesh: obj, index: Number(obj.name.split('_').pop()) });
  });
  wellMeshes.sort((a, b) => a.index - b.index);
  ringMeshes.sort((a, b) => a.index - b.index);
  tileMeshes.sort((a, b) => a.index - b.index);

  function paintMat(name, hex, strength = 1) {
    const m = mats.get(name);
    if (!m) return;
    const col = hexToInt(hex);
    m.color.setHex(col);
    if (m.emissive) {
      m.emissive.setHex(col);
      m.emissiveIntensity = strength;
    }
  }

  function applyColors() {
    const wells = palette.slice(0, 9);
    wells.forEach((hex, i) => paintMat('Well_' + i, hex, 0.62 * STATE_LOOK[state].emissive));
    // Center well always previews the active colour.
    paintMat('Well_4', color, 0.95 * STATE_LOOK[state].emissive);
    for (let i = 0; i < 12; i++) {
      const hex = palette[(Math.round(i * palette.length / 12) + 2) % palette.length] || palette[i % palette.length];
      paintMat('RingColor_' + i, hex, 0.75 * STATE_LOOK[state].emissive);
    }
    for (let i = 0; i < 7; i++) {
      const hex = palette[(i * 3 + 4) % palette.length] || palette[i % palette.length];
      paintMat('Tile_' + i, hex, 0.5 * STATE_LOOK[state].emissive);
    }
    paintMat('BrushTip', color, 1.1 * STATE_LOOK[state].emissive);
    paintMat('LabelInk', state === 'error' ? '#ff7f72' : state === 'saved' ? '#63f7c4' : color, STATE_LOOK[state].labelPower);
  }

  function applyState() {
    const look = STATE_LOOK[state] || STATE_LOOK.idle;
    renderer.toneMappingExposure = look.exposure;
    cyan.intensity = look.cyan;
    rose.intensity = look.rose;
    amber.intensity = look.amber;
    applyColors();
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
    baseDist = Math.max((4.5 / 2) / Math.tan(hFov / 2), (2.7 / 2) / Math.tan(vFov / 2)) * 1.12;
    camera.position.set(0, 0.15, baseDist);
    camera.lookAt(0, 0.05, 0);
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
    if (!dragging) spin += dt * 0.14;
    angleX += ((dragging ? angleX : 0.02) - angleX) * 0.04;
    group.rotation.y = angleY + spin;
    group.rotation.x = angleX + Math.sin(t * 0.7) * 0.012;
    group.position.y = Math.sin(t * 0.85) * 0.035;

    const pulse = state === 'error' ? 0.55 + 0.35 * Math.sin(t * 7) : state === 'saved' ? 0.85 + 0.2 * Math.sin(t * 2.4) : 0.55 + 0.25 * Math.sin(t * 1.3);
    const tip = mats.get('BrushTip');
    if (tip) tip.emissiveIntensity = (1.1 + pulse * 0.7) * (STATE_LOOK[state]?.emissive || 1);
    renderer.render(scene, camera);
  }

  resize();
  applyState();
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  await new Promise(resolve => requestAnimationFrame(resolve));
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
    setColor(next) { color = next; applyColors(); },
    setPalette(list) {
      if (Array.isArray(list) && list.length >= 9) {
        palette = list.slice();
        applyColors();
      }
    },
    setActive(value) { active = !!value; last = 0; },
    setDragging(value) { dragging = !!value; },
    rotateBy(delta) {
      if (dragging) angleY += Number(delta) || 0;
      else spin += Number(delta) || 0;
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
