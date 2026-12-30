/* Scale Puzzle — live Three.js Prism Stair diorama (local vendor, GLB from Blender) */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/three-addons/GLTFLoader.js';

const STATE_LOOK = {
  title: {
    path: 0xffc95c, beacon: 0xffb347, halo: 0xffd27a, cyan: 0x4de8ff, violet: 0xa98bff, gold: 0xffd166,
    mint: 0x5ef0a8, coral: 0xff8f7a, glow: 1.6, pathPower: 1.6, exposure: 0.98, goldLight: 13, cyanLight: 12, violetLight: 11
  },
  preview: {
    path: 0x4de8ff, beacon: 0x7fdcff, halo: 0x4de8ff, cyan: 0x4de8ff, violet: 0x8c9cff, gold: 0x9beeff,
    mint: 0x6ef2c4, coral: 0xffa58f, glow: 2.3, pathPower: 2.2, exposure: 0.98, goldLight: 9, cyanLight: 16, violetLight: 13
  },
  playing: {
    path: 0xa98bff, beacon: 0xbea6ff, halo: 0xa98bff, cyan: 0x6fd8ff, violet: 0xa98bff, gold: 0xffd166,
    mint: 0x5ef0a8, coral: 0xff8f7a, glow: 1.8, pathPower: 1.6, exposure: 0.96, goldLight: 10, cyanLight: 12, violetLight: 16
  },
  victory: {
    path: 0xffd166, beacon: 0xffe09a, halo: 0xffd166, cyan: 0x8ff2ff, violet: 0xc3a8ff, gold: 0xffd166,
    mint: 0x8cf6c8, coral: 0xffb09a, glow: 2.6, pathPower: 2.4, exposure: 1.04, goldLight: 20, cyanLight: 12, violetLight: 12
  }
};

const PATH_ORDER = [0, 1, 2, 5, 4, 3, 6, 7, 8];
const MODE_COLORS = [0x4de8ff, 0xa98bff, 0xffd166, 0x5ef0a8, 0xff8f7a];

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
  glow(118, 66, 100, 'rgba(77,232,255,.9)');
  glow(392, 74, 96, 'rgba(169,139,255,.85)');
  glow(258, 190, 96, 'rgba(255,209,102,.6)');
  glow(448, 196, 76, 'rgba(255,143,122,.5)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export async function createViewer({ container, modelUrl = './models3d/puzzle-scale.glb', onReady } = {}) {
  if (!container) throw new Error('Viewer container missing');
  const canvas = document.createElement('canvas');
  canvas.className = 'sp-viewer-canvas';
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
  renderer.toneMappingExposure = STATE_LOOK.title.exposure;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.environment = makeEnvironment(renderer);

  scene.add(new THREE.AmbientLight(0xdde8ff, 0.55));
  const key = new THREE.DirectionalLight(0xfff2df, 1.8);
  key.position.set(-3, 5, 5.5);
  scene.add(key);
  const gold = new THREE.PointLight(0xffc95c, 13, 16, 2);
  gold.position.set(0, 2.8, 2.6);
  scene.add(gold);
  const cyan = new THREE.PointLight(0x4de8ff, 12, 14, 2);
  cyan.position.set(-2.5, 1.6, 3.0);
  scene.add(cyan);
  const violet = new THREE.PointLight(0xa98bff, 11, 14, 2);
  violet.position.set(2.6, 1.8, 2.8);
  scene.add(violet);

  const group = new THREE.Group();
  scene.add(group);

  const mats = new Map();
  const tiles = [];
  const glows = [];
  const prisms = [];
  const stars = [];
  const motes = [];
  const disposables = [];
  let beaconCenter = new THREE.Vector3(0, 1.12, 0);
  let beaconMesh = null;
  let haloRing = null;
  let pathMesh = null;
  let state = 'title';
  let active = true;
  let dragging = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  let angleY = -0.1;
  let spin = 0;
  let baseDist = 8.2;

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
  root.position.y += 0.1;
  group.add(root);
  root.updateMatrixWorld(true);

  root.traverse(obj => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      let mat = obj.material;
      if (obj.name === 'BeaconCore' && mat && mat.name === 'GlowGold') {
        mat = mat.clone();
        mat.name = 'BeaconCoreClone';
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
      if (obj.name === 'BeaconCore') beaconMesh = obj;
      if (obj.name === 'BeaconGlass') beaconMesh = beaconMesh || obj;
      if (obj.name === 'HaloRing') haloRing = obj;
      if (obj.name === 'PathThread') pathMesh = obj;
    }
    if (/^TileGlow_(\d+)$/.test(obj.name)) glows[Number(obj.name.split('_')[1])] = obj;
    if (/^Tile_(\d+)$/.test(obj.name)) tiles[Number(obj.name.split('_')[1])] = obj;
    if (/^ModePrism_(\d+)$/.test(obj.name)) {
      prisms.push({ mesh: obj, base: obj.position.clone(), index: prisms.length });
    }
    if (/^Star_(\d+)$/.test(obj.name)) stars.push({ mesh: obj, base: obj.position.clone(), index: stars.length });
    if (/^Mote_(\d+)$/.test(obj.name)) motes.push({ mesh: obj, base: obj.position.clone(), index: motes.length });
  });
  const beaconObj = root.getObjectByName('BeaconGlass') || root.getObjectByName('BeaconCore');
  if (beaconObj) {
    beaconObj.updateWorldMatrix(true, false);
    beaconObj.getWorldPosition(beaconCenter);
    group.worldToLocal(beaconCenter);
  }

  function applyState() {
    const look = STATE_LOOK[state] || STATE_LOOK.title;
    const paint = (name, color, strength, base) => {
      const m = mats.get(name);
      if (!m) return;
      if (base && m.color) m.color.setHex(base);
      if (m.emissive) {
        m.emissive.setHex(color);
        m.emissiveIntensity = strength;
      }
    };
    paint('PathGlow', look.path, look.pathPower, look.path);
    paint('BeaconCoreClone', look.beacon, look.glow * 2.2, look.beacon);
    paint('BeaconGlass', look.beacon, look.glow * 0.24, look.beacon);
    paint('HaloGlass', look.halo, look.glow * 0.5, look.halo);
    paint('StarGold', look.gold, look.glow * 1.9, look.gold);
    paint('Mote', look.gold, look.glow * 2.4, look.gold);
    paint('GlowCyan', look.cyan, look.glow, look.cyan);
    paint('GlowViolet', look.violet, look.glow, look.violet);
    paint('GlowGold', look.gold, look.glow * 1.1, look.gold);
    paint('GlowMint', look.mint, look.glow * 0.95, look.mint);
    paint('GlowCoral', look.coral, look.glow, look.coral);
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
    baseDist = Math.max((4.9 / 2) / Math.tan(hFov / 2), (3.4 / 2) / Math.tan(vFov / 2)) * 1.08;
    camera.position.set(0, baseDist * 0.28, baseDist);
    camera.lookAt(0, 0.12, 0);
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
    if (!dragging) spin += dt * 0.1;
    group.rotation.y = angleY + spin;
    if (beaconMesh) {
      beaconMesh.rotation.y += dt * (state === 'victory' ? 0.8 : 0.28);
      const s = 1 + Math.sin(t * 1.6) * 0.03;
      beaconMesh.scale.setScalar(s);
    }
    if (haloRing) {
      haloRing.rotation.z += dt * 0.16;
    }
    if (pathMesh) {
      const look = STATE_LOOK[state] || STATE_LOOK.title;
      const m = mats.get('PathGlow');
      if (m && m.emissive) m.emissiveIntensity = look.pathPower * (0.82 + 0.22 * Math.sin(t * 3.2));
    }
    tiles.forEach((tile, i) => {
      if (!tile) return;
      const order = PATH_ORDER.indexOf(i);
      const wave = 0.5 + 0.5 * Math.sin(t * 2.2 - order * 0.55);
      const look = STATE_LOOK[state] || STATE_LOOK.title;
      if (tile.position) tile.position.y = (tile.userData.baseY ?? (tile.userData.baseY = tile.position.y)) + (state === 'preview' ? wave * 0.022 : 0);
    });
    glows.forEach((glow, i) => {
      if (!glow) return;
      const order = Math.max(0, PATH_ORDER.indexOf(i));
      const wave = 0.5 + 0.5 * Math.sin(t * (state === 'preview' ? 4.2 : 2.0) - order * 0.6);
      const base = glow.userData.baseScale ?? (glow.userData.baseScale = glow.scale.clone());
      const s = 0.86 + wave * (state === 'preview' ? 0.28 : 0.16);
      glow.scale.copy(base).multiplyScalar(s);
    });
    prisms.forEach((p, i) => {
      if (!p.mesh) return;
      const off = p.base.clone().sub(beaconCenter);
      const a = t * 0.28 + i * (Math.PI * 2 / 5);
      const cos = Math.cos(a), sin = Math.sin(a);
      const rx = off.x * cos - off.z * sin;
      const rz = off.x * sin + off.z * cos;
      p.mesh.position.set(
        beaconCenter.x + rx,
        p.base.y + Math.sin(t * 1.3 + i * 1.4) * 0.035,
        beaconCenter.z + rz
      );
      p.mesh.rotation.y += dt * 0.5;
      const m = p.mesh.material;
      if (m && m.emissive) {
        const look = STATE_LOOK[state] || STATE_LOOK.title;
        m.emissive.setHex(MODE_COLORS[i % MODE_COLORS.length]);
        m.emissiveIntensity = look.glow * (0.85 + 0.25 * Math.sin(t * 2.4 + i));
      }
    });
    stars.forEach((s, i) => {
      if (!s.mesh) return;
      s.mesh.position.y = s.base.y + Math.sin(t * 1.4 + i * 1.7) * 0.045;
      s.mesh.rotation.y += dt * 0.7;
    });
    motes.forEach((m, i) => {
      if (!m.mesh) return;
      m.mesh.position.y = m.base.y + Math.sin(t * 1.8 + i * 1.25) * 0.07;
      m.mesh.position.x = m.base.x + Math.cos(t * 0.9 + i * 0.8) * 0.04;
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
