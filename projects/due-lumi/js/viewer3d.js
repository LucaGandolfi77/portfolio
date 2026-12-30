/* I Due Lumi — live Three.js title diorama (Blender GLB, lazy loaded) */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/three-addons/GLTFLoader.js';

const STATE_LOOK = {
  title: {
    milo: [0xffc95c, 2.8], tito: [0xff7d62, 2.6], memory: [2.1, 0xffd98c], halo: [1.25, 0xffc76a],
    label: [1.6, 0xffd58a], exposure: 0.96, key: 1.8, gold: 15, coral: 13, teal: 12
  },
  explore: {
    milo: [0xffd066, 2.4], tito: [0xff9a70, 2.2], memory: [1.7, 0xffe0a3], halo: [1.1, 0x66f2c2],
    label: [1.3, 0xd8fff1], exposure: 0.94, key: 1.7, gold: 13, coral: 11, teal: 16
  },
  battle: {
    milo: [0xffad4d, 3.2], tito: [0xff6a52, 3.2], memory: [2.3, 0xffb36b], halo: [1.6, 0xff795c],
    label: [1.9, 0xffb066], exposure: 1.0, key: 1.65, gold: 19, coral: 19, teal: 8
  },
  finale: {
    milo: [0xfff0a0, 3.6], tito: [0xffb18f, 3.4], memory: [2.8, 0xfff0bd], halo: [1.7, 0xffd98a],
    label: [2.0, 0xfff0b8], exposure: 1.02, key: 2.0, gold: 20, coral: 16, teal: 13
  }
};

function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1c4a60');
  g.addColorStop(0.42, '#132a46');
  g.addColorStop(0.75, '#241a2c');
  g.addColorStop(1, '#0c1424');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const glow = (x, y, r, color) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(120, 65, 95, 'rgba(255,206,110,.92)');
  glow(390, 80, 92, 'rgba(255,132,108,.8)');
  glow(268, 195, 90, 'rgba(84,214,220,.58)');
  glow(455, 205, 76, 'rgba(255,224,150,.45)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export async function createViewer({ container, modelUrl = './models3d/due-lumi.glb', onReady } = {}) {
  if (!container) throw new Error('Viewer container missing');
  let renderer;
  const canvas = document.createElement('canvas');
  canvas.className = 'lumi-viewer-canvas';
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
  renderer.toneMappingExposure = STATE_LOOK.title.exposure;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.environment = makeEnvironment(renderer);

  scene.add(new THREE.AmbientLight(0xdcecff, 0.55));
  const key = new THREE.DirectionalLight(0xfff2df, 1.8);
  key.position.set(-3, 5, 5.5);
  scene.add(key);
  const gold = new THREE.PointLight(0xffc95c, 15, 14, 2);
  gold.position.set(-1.7, 2.0, 3.2);
  scene.add(gold);
  const coral = new THREE.PointLight(0xff7d62, 13, 14, 2);
  coral.position.set(1.8, 1.9, 3.0);
  scene.add(coral);
  const teal = new THREE.PointLight(0x66e6e0, 12, 12, 2);
  teal.position.set(0.2, 0.6, 3.5);
  scene.add(teal);

  const group = new THREE.Group();
  scene.add(group);

  const mats = new Map();
  const orbs = [];
  const flies = [];
  let milo = null, tito = null;
  const disposables = [];
  let state = 'title';
  let active = true;
  let dragging = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  let angleY = -0.1;
  let angleX = 0;
  let spin = 0;
  let baseDist = 9.4;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(modelUrl);
  if (destroyed) throw new Error('Viewer disposed');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 4.7 / Math.max(size.x, 0.001);
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  root.position.y += 0.18;
  group.add(root);

  root.traverse(obj => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (!mat) continue;
        mats.set(mat.name, mat);
        disposables.push(mat);
        if (mat.isMeshPhysicalMaterial) {
          mat.envMapIntensity = 0.95;
          if (mat.transmission > 0.2) {
            mat.thickness = Math.max(mat.thickness || 0, 0.35);
            mat.ior = mat.ior || 1.45;
            mat.side = THREE.FrontSide;
          }
        }
      }
      if (obj.geometry) disposables.push(obj.geometry);
    }
    if (obj.name === 'MiloSpirit') milo = obj;
    if (obj.name === 'TitoSpirit') tito = obj;
    if (/^MemoryOrb_\d+$/.test(obj.name)) {
      orbs.push({ mesh: obj, base: obj.position.clone(), index: orbs.length });
    }
    if (/^Firefly_\d+$/.test(obj.name)) {
      flies.push({ mesh: obj, base: obj.position.clone(), index: flies.length });
    }
  });
  orbs.sort((a, b) => a.index - b.index);
  flies.sort((a, b) => a.index - b.index);

  function applyState() {
    const look = STATE_LOOK[state] || STATE_LOOK.title;
    const glow = (name, color, strength, base) => {
      const mat = mats.get(name);
      if (!mat) return;
      mat.color.setHex(base || color);
      if (mat.emissive) {
        mat.emissive.setHex(color);
        mat.emissiveIntensity = strength;
      }
    };
    glow('MiloCore', look.milo[0], look.milo[1]);
    glow('TitoCore', look.tito[0], look.tito[1]);
    glow('MemoryOrb', look.memory[1], look.memory[0]);
    glow('HaloGlow', look.halo[1], look.halo[0]);
    glow('LabelInk', look.label[1], look.label[0]);
    glow('MiloWing', look.milo[0], look.milo[1] * 0.18);
    glow('TitoWing', look.tito[0], look.tito[1] * 0.18);
    glow('Firefly', look.memory[1], look.memory[0] * 1.25);
    renderer.toneMappingExposure = look.exposure;
    key.intensity = look.key;
    gold.intensity = look.gold;
    coral.intensity = look.coral;
    teal.intensity = look.teal;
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
    baseDist = Math.max((4.8 / 2) / Math.tan(hFov / 2), (3.3 / 2) / Math.tan(vFov / 2)) * 1.1;
    camera.position.set(0, baseDist * 0.27, baseDist);
    camera.lookAt(0, 0.22, 0);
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
    if (!dragging) spin += dt * 0.12;
    angleX += ((dragging ? angleX : 0) - angleX) * 0.04;
    group.rotation.y = angleY + spin;
    group.rotation.x = angleX;
    if (milo) {
      milo.position.y = Math.sin(t * 1.1) * 0.045 + 0.02;
      milo.rotation.z = Math.sin(t * 0.8) * 0.035;
    }
    if (tito) {
      tito.position.y = Math.sin(t * 1.1 + Math.PI) * 0.045 + 0.02;
      tito.rotation.z = Math.sin(t * 0.8 + Math.PI) * 0.035;
    }
    for (const orb of orbs) {
      const s = 1 + 0.18 * Math.sin(t * 2.1 + orb.index * 0.7);
      orb.mesh.scale.setScalar(s);
      orb.mesh.position.y = orb.base.y + Math.sin(t * 1.4 + orb.index * 0.55) * 0.025;
    }
    for (const fly of flies) {
      fly.mesh.position.y = fly.base.y + Math.sin(t * 1.7 + fly.index * 1.3) * 0.07;
      fly.mesh.position.x = fly.base.x + Math.cos(t * 0.9 + fly.index * 0.8) * 0.05;
    }
    for (let i = 0; i < flies.length; i++) {
      const m = mats.get('Firefly');
      if (m) m.emissiveIntensity = (STATE_LOOK[state] || STATE_LOOK.title).memory[0] * (0.8 + 0.35 * Math.sin(t * 2.4 + i));
    }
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
      state = STATE_LOOK[next] ? next : 'title';
      applyState();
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
