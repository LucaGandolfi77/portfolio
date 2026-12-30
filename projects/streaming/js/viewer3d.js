/* Streaming — live Three.js Cinema Prism Mk II diorama (local vendor, GLB from Blender) */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/three-addons/GLTFLoader.js';

const STATE_LOOK = {
  idle: {
    play: 0x62e4ff, playPower: 2.0, halo: 0x4bb8ff, haloPower: 0.9, lens: 0x65d6ff, lensPower: 1.7,
    reel: 0x62e4ff, reelPower: 1.4, scan: 0x8fd8ff, scanPower: 0.5,
    beam: 0x58d0ff, beamPower: 0.9, dust: 0xffd58c, dustPower: 1.6, marqueePower: 1.5,
    frames: [0x4ed4ff, 0x9a86ff, 0xff7ab8, 0x6fefc0], exposure: 0.99,
    key: 1.7, cyan: 11, pink: 9, rimCyan: 12, rimPink: 9
  },
  searching: {
    play: 0xffd166, playPower: 2.5, halo: 0xffb347, haloPower: 1.4, lens: 0xffc76a, lensPower: 2.2,
    reel: 0xffd166, reelPower: 1.9, scan: 0xffd98c, scanPower: 1.0,
    beam: 0xffbe55, beamPower: 1.8, dust: 0xffd166, dustPower: 2.2, marqueePower: 1.9,
    frames: [0xffd166, 0xff9f6e, 0xff7a8f, 0xffe09a], exposure: 1.01,
    key: 1.6, cyan: 8, pink: 8, rimCyan: 7, rimPink: 11
  },
  playing: {
    play: 0x7affd0, playPower: 2.8, halo: 0x54f0c0, haloPower: 1.5, lens: 0x7affd8, lensPower: 2.4,
    reel: 0x7affd0, reelPower: 2.1, scan: 0xa8ffe4, scanPower: 0.8,
    beam: 0x62f2c8, beamPower: 2.0, dust: 0xc8ffe0, dustPower: 2.4, marqueePower: 2.2,
    frames: [0x6fefc0, 0x5ad9ff, 0xa98bff, 0xff8fb0], exposure: 1.02,
    key: 1.7, cyan: 12, pink: 9, rimCyan: 12, rimPink: 10
  },
  paused: {
    play: 0xffc472, playPower: 1.8, halo: 0xffa54e, haloPower: 1.0, lens: 0xffbe6a, lensPower: 1.7,
    reel: 0xffb45a, reelPower: 1.4, scan: 0xffd8a0, scanPower: 0.4,
    beam: 0xffb45a, beamPower: 0.8, dust: 0xffd28e, dustPower: 1.6, marqueePower: 1.3,
    frames: [0xffc472, 0xffa86e, 0xff8f82, 0xffe0a0], exposure: 0.94,
    key: 1.5, cyan: 8, pink: 8, rimCyan: 7, rimPink: 9
  },
  error: {
    play: 0xff6b7a, playPower: 2.4, halo: 0xff4d6d, haloPower: 1.4, lens: 0xff7384, lensPower: 2.0,
    reel: 0xff6172, reelPower: 1.7, scan: 0xff8f9d, scanPower: 0.8,
    beam: 0xff5c6e, beamPower: 1.4, dust: 0xff9a8f, dustPower: 2.0, marqueePower: 1.8,
    frames: [0xff6b7a, 0xff8f7a, 0xffa0b0, 0xffd0c0], exposure: 0.98,
    key: 1.5, cyan: 7, pink: 10, rimCyan: 7, rimPink: 12
  }
};

const REEL_CENTER = new THREE.Vector3(1.02, 0.16, 0.06);
const MATERIAL_KEYS = [
  'PlayCyan', 'PlayHalo', 'LensCore', 'ReelRing', 'ScanLine', 'BeamCyan', 'DustMote',
  'FrameCyan', 'FrameViolet', 'FrameCoral', 'FrameMint', 'MarqueeCyan', 'MarqueePink', 'MarqueeGold'
];

function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1b2a6e');
  g.addColorStop(0.42, '#1a1550');
  g.addColorStop(0.74, '#3a1a54');
  g.addColorStop(1, '#0b0d28');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const glow = (x, y, r, color) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(110, 66, 102, 'rgba(90,217,255,.9)');
  glow(388, 72, 98, 'rgba(255,122,184,.82)');
  glow(258, 192, 96, 'rgba(255,209,102,.55)');
  glow(448, 198, 78, 'rgba(143,123,255,.55)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export async function createViewer({ container, modelUrl = './models3d/cinema-prism.glb', onReady } = {}) {
  if (!container) throw new Error('Viewer container missing');
  const canvas = document.createElement('canvas');
  canvas.className = 'cinema-viewer-canvas';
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

  scene.add(new THREE.AmbientLight(0xe6eeff, 0.62));
  const key = new THREE.DirectionalLight(0xfff2df, 1.7);
  key.position.set(-3, 4.6, 5.2);
  scene.add(key);
  const cyan = new THREE.PointLight(0x5ad9ff, 11, 14, 2);
  cyan.position.set(-2.4, 1.4, 3.2);
  scene.add(cyan);
  const pink = new THREE.PointLight(0xff7ab8, 9, 14, 2);
  pink.position.set(2.5, -0.4, 3.0);
  scene.add(pink);
  const rimCyan = new THREE.PointLight(0x6fe8ff, 12, 16, 2);
  rimCyan.position.set(2.2, 2.4, -1.8);
  scene.add(rimCyan);
  const rimPink = new THREE.PointLight(0xff7ab8, 9, 14, 2);
  rimPink.position.set(-2.4, 0.4, -1.6);
  scene.add(rimPink);

  const group = new THREE.Group();
  scene.add(group);

  const mats = new Map();
  const marqueeMats = [];
  const spokes = [];
  const bubbles = [];
  const cards = [];
  const tickets = [];
  const motes = [];
  const disposables = [];
  let playMesh = null;
  let haloMesh = null;
  let lensMesh = null;
  let beamMesh = null;
  let state = 'idle';
  let active = true;
  let dragging = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  let angleY = -0.12;
  let spin = 0;
  let baseDist = 8.0;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(modelUrl);
  if (destroyed) throw new Error('Viewer disposed');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 4.9 / Math.max(size.x, 0.001);
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  root.position.y += 0.02;
  group.add(root);
  root.updateMatrixWorld(true);

  root.traverse(obj => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      const mat = obj.material;
      if (mat && !Array.isArray(mat)) {
        if (mat.name && !mats.has(mat.name)) mats.set(mat.name, mat);
        disposables.push(mat);
        if (mat.isMeshPhysicalMaterial || mat.isMeshStandardMaterial) {
          mat.envMapIntensity = 0.95;
          if (mat.transmission > 0.2) {
            mat.thickness = Math.max(mat.thickness || 0, 0.3);
            mat.ior = mat.ior || 1.46;
          }
        }
      }
      if (obj.geometry) disposables.push(obj.geometry);
    }
    if (obj.name === 'PlayGlyph') playMesh = obj;
    if (obj.name === 'PlayHalo') haloMesh = obj;
    if (obj.name === 'LensCore') lensMesh = obj;
    if (obj.name === 'ProjectorBeam') beamMesh = obj;
    if (/^ReelSpoke_(\d+)$/.test(obj.name)) spokes.push(obj);
    if (/^ReelBubble_(\d+)$/.test(obj.name)) bubbles.push(obj);
    if (/^FilmCard_(\d+)$/.test(obj.name)) cards.push(obj);
    if (/^Ticket_(\d+)$/.test(obj.name)) tickets.push(obj);
    if (/^DustMote_(\d+)$/.test(obj.name)) motes.push(obj);
    if (/^Marquee_(\d+)$/.test(obj.name) && obj.isMesh && obj.material) {
      const clone = obj.material.clone();
      clone.name = 'MarqueeClone_' + marqueeMats.length;
      obj.material = clone;
      disposables.push(clone);
      marqueeMats.push(clone);
    }
  });

  if (beamMesh && beamMesh.material) {
    const bm = beamMesh.material;
    bm.transparent = true;
    bm.depthWrite = false;
    bm.opacity = 0.13;
    if (!mats.has('BeamCyan')) mats.set('BeamCyan', bm);
  }

  function applyState() {
    const look = STATE_LOOK[state] || STATE_LOOK.idle;
    const paint = (name, color, strength, base) => {
      const m = mats.get(name);
      if (!m) return;
      if (base !== null && m.color) m.color.setHex(base);
      if (m.emissive) {
        m.emissive.setHex(color);
        m.emissiveIntensity = strength;
      }
    };
    paint('PlayCyan', look.play, look.playPower, look.play);
    paint('PlayHalo', look.halo, look.haloPower, look.halo);
    paint('LensCore', look.lens, look.lensPower, look.lens);
    paint('ReelRing', look.reel, look.reelPower, look.reel);
    paint('ReelHubGlow', look.lens, look.lensPower, look.lens);
    paint('ScanLine', look.scan, look.scanPower, look.scan);
    paint('BeamCyan', look.beam, look.beamPower, look.beam);
    paint('DustMote', look.dust, look.dustPower, look.dust);
    const frameNames = ['FrameCyan', 'FrameViolet', 'FrameCoral', 'FrameMint'];
    frameNames.forEach((name, i) => paint(name, look.frames[i], 1.4, look.frames[i]));
    const marqueeNames = ['MarqueeCyan', 'MarqueePink', 'MarqueeGold'];
    marqueeNames.forEach((name, i) => paint(name, look.frames[i % 4], look.marqueePower, look.frames[i % 4]));
    renderer.toneMappingExposure = look.exposure;
    key.intensity = look.key;
    cyan.intensity = look.cyan;
    pink.intensity = look.pink;
    rimCyan.intensity = look.rimCyan;
    rimPink.intensity = look.rimPink;
    if (beamMesh && beamMesh.material) beamMesh.material.opacity = state === 'idle' ? 0.11 : state === 'paused' ? 0.1 : 0.2;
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
    baseDist = Math.max((5.2 / 2) / Math.tan(hFov / 2), (3.2 / 2) / Math.tan(vFov / 2)) * 1.06;
    camera.position.set(0, baseDist * 0.12, baseDist);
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
    if (!dragging) spin += dt * (state === 'playing' ? 0.16 : 0.06);
    group.rotation.y = angleY + spin;
    const look = STATE_LOOK[state] || STATE_LOOK.idle;

    const reelSpeed = state === 'playing' ? 1.9 : state === 'searching' ? 0.8 : state === 'paused' ? 0 : 0.25;
    const a = t * reelSpeed;
    const cos = Math.cos(a), sin = Math.sin(a);
    for (const spoke of spokes) {
      const base = spoke.userData.base || (spoke.userData.base = spoke.position.clone());
      const ox = base.x - REEL_CENTER.x, oy = base.y - REEL_CENTER.y;
      spoke.position.x = REEL_CENTER.x + ox * cos - oy * sin;
      spoke.position.y = REEL_CENTER.y + ox * sin + oy * cos;
      spoke.rotation.z = (spoke.userData.rot || (spoke.userData.rot = spoke.rotation.z)) + a;
    }
    for (const bubble of bubbles) {
      const base = bubble.userData.base || (bubble.userData.base = bubble.position.clone());
      const ox = base.x - REEL_CENTER.x, oy = base.y - REEL_CENTER.y;
      bubble.position.x = REEL_CENTER.x + ox * cos - oy * sin;
      bubble.position.y = REEL_CENTER.y + ox * sin + oy * cos;
    }

    if (playMesh) {
      const p = 1 + Math.sin(t * (state === 'playing' ? 3.4 : 2.0)) * 0.045;
      playMesh.scale.setScalar(p);
    }
    if (haloMesh) {
      const m = mats.get('PlayHalo');
      if (m && m.emissive) m.emissiveIntensity = look.haloPower * (0.75 + 0.35 * Math.sin(t * 2.4));
    }
    if (lensMesh) {
      const m = mats.get('LensCore');
      if (m && m.emissive) m.emissiveIntensity = look.lensPower * (0.85 + 0.25 * Math.sin(t * (state === 'playing' ? 5.2 : 2.2)));
    }
    const scan = mats.get('ScanLine');
    if (scan && scan.emissive) scan.emissiveIntensity = look.scanPower * (0.65 + 0.45 * Math.sin(t * (state === 'searching' ? 4.6 : 1.8)));
    if (beamMesh) {
      const m = mats.get('BeamCyan');
      if (m && m.emissive) m.emissiveIntensity = look.beamPower * (0.8 + 0.22 * Math.sin(t * 2.1));
      beamMesh.rotation.z = Math.sin(t * 0.8) * 0.015;
    }
    marqueeMats.forEach((m, i) => {
      if (!m || !m.emissive) return;
      const wave = 0.5 + 0.5 * Math.sin(t * (state === 'playing' ? 4.2 : 2.2) - i * 0.55);
      m.emissiveIntensity = look.marqueePower * (0.55 + wave * 0.85);
    });
    cards.forEach((card, i) => {
      const base = card.userData.pos || (card.userData.pos = card.position.clone());
      card.position.y = base.y + Math.sin(t * 1.25 + i * 1.8) * 0.045;
      card.position.x = base.x + Math.cos(t * 0.8 + i * 1.2) * 0.03;
    });
    tickets.forEach((ticket, i) => {
      const base = ticket.userData.pos || (ticket.userData.pos = ticket.position.clone());
      ticket.position.y = base.y + Math.sin(t * 1.4 + i * 2.1) * 0.05;
    });
    motes.forEach((mote, i) => {
      const base = mote.userData.pos || (mote.userData.pos = mote.position.clone());
      mote.position.y = base.y + Math.sin(t * 1.7 + i * 1.35) * 0.07;
      mote.position.x = base.x + Math.cos(t * 0.85 + i * 0.9) * 0.045;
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
      state = STATE_LOOK[next] ? next : 'idle';
      applyState();
    },
    setActive(value) { active = !!value; last = 0; },
    setDragging(value) { dragging = !!value; },
    rotateBy(delta) {
      if (dragging) angleY += Number(delta) || 0;
      else spin += Number(delta) || 0;
    },
    reset() { angleY = -0.12; spin = 0; },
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
