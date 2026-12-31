/* Audio Editor PWA — live Three.js Audio Prism Mk II (Blender GLB, lazy loaded) */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/three-addons/GLTFLoader.js';

const STATE_GLOW = {
  idle: {
    bars: [0x3ddbff, 0x47ffb8, 0xffb847, 0xff6b80], barStrength: 1.25,
    play: 0x93f2ff, playStrength: 2.3, core: 0x6bdfff, coreStrength: 1.7,
    ring: 0x5be9ff, ringStrength: 1.8, beam: 0x4ddcff, beamStrength: 0.95
  },
  playing: {
    bars: [0x4deaff, 0x42ffc0, 0xffc65a, 0xff7c8e], barStrength: 1.85,
    play: 0x68ffc2, playStrength: 3.0, core: 0x6effc8, coreStrength: 2.2,
    ring: 0x62ffc0, ringStrength: 2.3, beam: 0x68ffc2, beamStrength: 1.3
  },
  rendering: {
    bars: [0xffc35a, 0xffb24a, 0xffd47a, 0xff9650], barStrength: 1.55,
    play: 0xffc45c, playStrength: 2.75, core: 0xffb85c, coreStrength: 2.1,
    ring: 0xffb84d, ringStrength: 2.15, beam: 0xffb44a, beamStrength: 1.2
  },
  error: {
    bars: [0xff5c70, 0xff6b7d, 0xff7a68, 0xff5268], barStrength: 1.45,
    play: 0xff5268, playStrength: 2.85, core: 0xff5c70, coreStrength: 2.1,
    ring: 0xff5c70, ringStrength: 2.25, beam: 0xff5268, beamStrength: 1.15
  }
};

const CARD_STATE = {
  idle: { CardCyan: [0x42d7ff, 1.15], CardMint: [0x47ffc0, 1.15], CardAmber: [0xffbf55, 1.15], CardCoral: [0xff7184, 1.15] },
  playing: { CardCyan: [0x4deaff, 1.5], CardMint: [0x42ffc0, 1.5], CardAmber: [0xffc65a, 1.5], CardCoral: [0xff7c8e, 1.5] },
  rendering: { CardCyan: [0xffc35a, 1.45], CardMint: [0xffc35a, 1.45], CardAmber: [0xffc35a, 1.45], CardCoral: [0xff9650, 1.45] },
  error: { CardCyan: [0xff5c70, 1.5], CardMint: [0xff6074, 1.5], CardAmber: [0xff7a68, 1.5], CardCoral: [0xff5268, 1.5] }
};

const PLAYHEAD_X = { idle: 0.32, playing: 0.76, rendering: 0.04, error: 0.32 };

function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#83d6e5');
  g.addColorStop(0.32, '#2d93aa');
  g.addColorStop(0.58, '#0a3444');
  g.addColorStop(1, '#03101a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const glow = (x, y, r, color) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(120, 70, 80, 'rgba(110,238,255,.72)');
  glow(380, 90, 74, 'rgba(255,201,102,.5)');
  glow(270, 200, 82, 'rgba(88,255,190,.38)');
  glow(450, 210, 72, 'rgba(255,110,132,.34)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export async function createViewer({ container, modelUrl = './models3d/audio-prism.glb', onReady, onFallback } = {}) {
  if (!container) throw new Error('Viewer container missing');
  let renderer;
  let canvas;
  try {
    canvas = document.createElement('canvas');
    canvas.className = 'ae-viewer-canvas';
    canvas.setAttribute('aria-hidden', 'true');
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  scene.environment = makeEnvironment(renderer);

  scene.add(new THREE.AmbientLight(0xc8ecff, 0.42));
  const key = new THREE.DirectionalLight(0xfff6ea, 1.55);
  key.position.set(-3, 4.5, 5.5);
  scene.add(key);
  const cyan = new THREE.PointLight(0x5fe8ff, 17, 12, 2);
  cyan.position.set(-3.4, 1.4, 3.2);
  scene.add(cyan);
  const amber = new THREE.PointLight(0xffc76a, 13, 12, 2);
  amber.position.set(3.4, 1.2, 3.0);
  scene.add(amber);
  const mint = new THREE.PointLight(0x76f7c4, 10, 10, 2);
  mint.position.set(0.5, -2.2, 2.8);
  scene.add(mint);

  const group = new THREE.Group();
  scene.add(group);

  let root = null;
  const mats = new Map();
  const bars = [];
  const playhead = [];
  const disposables = [];
  let state = 'idle';
  let energy = 0;
  let active = true;
  let dragging = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  let angleY = -0.14;
  let angleX = 0.02;
  let spin = 0;
  let baseDist = 9;
  let playheadBase = PLAYHEAD_X.idle;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(modelUrl);
  if (destroyed) throw new Error('Viewer disposed');
  root = gltf.scene;
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 4.25 / Math.max(size.x, 0.001);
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
        mat.envMapIntensity = 0.85;
        if (mat.transmission > 0.2) {
          mat.thickness = Math.max(mat.thickness || 0, 0.35);
          mat.ior = mat.ior || 1.45;
          mat.side = THREE.FrontSide;
        }
      }
    }
    if (/^EQ_Bar_\d+$/.test(obj.name)) {
      obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      const h = Math.max(0.001, bb.max.y - bb.min.y);
      bars.push({
        mesh: obj,
        index: Number(obj.name.slice(-2)),
        height: h,
        centerY: obj.position.y,
        factor: 1
      });
    }
    if (/^Playhead(Halo|Beam|Marker)$/.test(obj.name)) {
      playhead.push({ mesh: obj, x: obj.position.x });
    }
    if (obj.geometry) disposables.push(obj.geometry);
  });
  bars.sort((a, b) => a.index - b.index);

  function applyMaterials() {
    const glow = STATE_GLOW[state] || STATE_GLOW.idle;
    const barMats = ['BarCyan', 'BarMint', 'BarAmber', 'BarCoral'];
    barMats.forEach((name, i) => {
      const m = mats.get(name);
      if (!m) return;
      m.color.setHex(glow.bars[i]);
      m.emissive.setHex(glow.bars[i]);
      m.emissiveIntensity = glow.barStrength;
    });
    const setMat = (name, color, strength) => {
      const m = mats.get(name);
      if (!m) return;
      m.color.setHex(color);
      if (m.emissive) {
        m.emissive.setHex(color);
        m.emissiveIntensity = strength;
      }
    };
    setMat('Playhead', glow.play, glow.playStrength);
    setMat('BeamGlow', glow.beam, glow.beamStrength);
    setMat('PrismCore', glow.core, glow.coreStrength);
    setMat('KnobRing', glow.ring, glow.ringStrength);
    const cards = CARD_STATE[state] || CARD_STATE.idle;
    for (const [name, [color, strength]] of Object.entries(cards)) {
      const m = mats.get(name);
      if (!m) continue;
      m.color.setHex(color);
      if (m.emissive) {
        m.emissive.setHex(color);
        m.emissiveIntensity = strength;
      }
    }
    playheadBase = PLAYHEAD_X[state] ?? PLAYHEAD_X.idle;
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
    const modelW = 4.25;
    const modelH = 2.55;
    baseDist = Math.max((modelW / 2) / Math.tan(hFov / 2), (modelH / 2) / Math.tan(vFov / 2)) * 1.16;
    camera.position.set(0, 0.12, baseDist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  function barTarget(i, t) {
    if (state === 'playing') {
      return 0.86 + 0.32 * Math.abs(Math.sin(i * 0.62 + 0.4)) + energy * 0.45 * Math.abs(Math.sin(t * 5.5 + i * 0.7));
    }
    if (state === 'rendering') return 0.68 + 0.2 * Math.abs(Math.sin(i * 0.45 - 0.2)) + 0.04 * Math.sin(t * 3 + i);
    if (state === 'error') return 0.44 + 0.1 * Math.abs(Math.sin(i * 1.3)) + 0.025 * Math.sin(t * 8 + i);
    return 1 + 0.03 * Math.sin(t * 1.4 + i * 0.5) + energy * 0.08;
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
    if (!dragging) spin += dt * 0.17;
    angleX += ((dragging ? angleX : 0.02) - angleX) * 0.035;
    group.rotation.y = angleY + spin;
    group.rotation.x = angleX;

    for (const bar of bars) {
      const target = barTarget(bar.index, t);
      bar.factor += (target - bar.factor) * Math.min(1, dt * 7);
      bar.mesh.scale.y = bar.factor;
      bar.mesh.position.y = bar.centerY + (bar.height * (bar.factor - 1)) / 2;
    }
    const sway = state === 'playing' ? Math.sin(t * 2.1) * 0.035 : 0;
    for (const p of playhead) p.mesh.position.x = p.x + (playheadBase - PLAYHEAD_X.idle) + sway;
    cyan.intensity = 15 + (state === 'playing' ? 9 : 0) + energy * 7;
    amber.intensity = 12 + (state === 'rendering' ? 10 : 0);
    renderer.render(scene, camera);
  }

  resize();
  applyMaterials();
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
      state = STATE_GLOW[next] ? next : 'idle';
      applyMaterials();
    },
    setEnergy(value) {
      energy = Math.max(0, Math.min(1, Number(value) || 0));
    },
    setActive(value) {
      active = !!value;
      last = 0;
    },
    setDragging(value) {
      dragging = !!value;
    },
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
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
  };
}
