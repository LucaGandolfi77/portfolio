/* Casa Meridiana — live Three.js watch viewer, Blender GLB loader and dial overlays. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const DIGIT_SEGMENTS = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
  '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', '-': 'g', ' ': ''
};

const HAND_NAMES = ['HourHand', 'MinuteHand', 'SecondHand', 'GMT', 'ChronoSecond', 'ChronoMinute', 'ChronoHour', 'Balance', 'Tourbillon', 'Bezel', 'Crown', 'PusherA', 'PusherB', 'Caseback', 'Crystal'];
const TAP_NAMES = ['Bezel', 'Crown', 'PusherA', 'PusherB', 'Balance', 'Tourbillon', 'BtnMode', 'BtnLight', 'BtnStart', 'BtnReset'];

function makeMoon(px = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  const cx = px / 2, cy = px / 2, r = px * 0.36;
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fbf1c9');
  g.addColorStop(0.7, '#ecd28e');
  g.addColorStop(1, '#c8a656');
  ctx.clearRect(0, 0, px, px);
  const bg = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.25);
  bg.addColorStop(0, '#12264b');
  bg.addColorStop(1, '#071126');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(cx, cy, px * 0.44, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a656'; ctx.lineWidth = px * 0.015;
  ctx.beginPath(); ctx.arc(cx, cy, px * 0.43, 0, TAU); ctx.stroke();
  // a few stars
  ctx.fillStyle = '#f4e3b0';
  for (let i = 0; i < 18; i += 1) {
    const a = i * 2.399 + 0.4;
    const rr = px * (0.29 + 0.12 * ((i * 7) % 5) / 5);
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, px * 0.006 + (i % 3) * 1.2, 0, TAU); ctx.fill();
  }
  const drawMoon = (fraction) => {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
    ctx.fillStyle = '#0a1730'; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    // craters barely visible on the lit area
    if (fraction > 0.02 && fraction < 0.98) {
      ctx.fillStyle = g;
      ctx.beginPath();
      if (fraction <= 0.5) {
        ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
        const rx = r * Math.abs(Math.cos(2 * Math.PI * fraction));
        ctx.ellipse(cx, cy, rx, r, 0, Math.PI / 2, -Math.PI / 2, fraction < 0.25);
      } else {
        ctx.arc(cx, cy, r, Math.PI / 2, 1.5 * Math.PI, false);
        const rx = r * Math.abs(Math.cos(2 * Math.PI * fraction));
        ctx.ellipse(cx, cy, rx, r, 0, -Math.PI / 2, Math.PI / 2, fraction > 0.75);
      }
      ctx.closePath(); ctx.fill();
    } else if (fraction >= 0.98 || fraction <= 0.02) {
      if (fraction >= 0.98) { ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,240,200,.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  };
  return { canvas: c, ctx, drawMoon };
}

function makeSky(px = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  const stars = [];
  for (let i = 0; i < 140; i += 1) {
    const a = (i * 2.399963) % TAU;
    const rr = Math.sqrt((i + 1) / 141) * 0.46 * px;
    stars.push({ a, rr, s: 1.1 + (i % 5) * 0.45, b: 0.5 + ((i * 13) % 7) / 14 });
  }
  const drawSky = (angle) => {
    const cx = px / 2, cy = px / 2, R = px * 0.47;
    ctx.clearRect(0, 0, px, px);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    const bg = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
    bg.addColorStop(0, '#162f5c'); bg.addColorStop(0.7, '#0a1936'); bg.addColorStop(1, '#050d1e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, px, px);
    // constellation lines
    ctx.strokeStyle = 'rgba(241,212,138,.34)'; ctx.lineWidth = 2;
    const lines = [[0, 9], [9, 27], [27, 58], [58, 91], [91, 120], [27, 77], [77, 101], [101, 132]];
    lines.forEach(([a, b]) => {
      const s1 = stars[a % stars.length], s2 = stars[b % stars.length];
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(s1.a + angle) * s1.rr, cy + Math.sin(s1.a + angle) * s1.rr);
      ctx.lineTo(cx + Math.cos(s2.a + angle) * s2.rr, cy + Math.sin(s2.a + angle) * s2.rr);
      ctx.stroke();
    });
    stars.forEach((s) => {
      const a = s.a + angle;
      const x = cx + Math.cos(a) * s.rr;
      const y = cy + Math.sin(a) * s.rr;
      ctx.fillStyle = `rgba(245,228,176,${s.b})`;
      ctx.beginPath(); ctx.arc(x, y, s.s, 0, TAU); ctx.fill();
    });
    // faint meridian line and compass marks
    ctx.strokeStyle = 'rgba(241,212,138,.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    ctx.restore();
    void angle;
  };
  return { canvas: c, ctx, drawSky };
}

export function createWatchViewer(canvas, { onTap, onLoaded, onError } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 0, 4.35);

  // Procedural studio environment for believable metal reflections.
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x13211f);
    const addPanel = (color, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m);
    };
    addPanel(0xfff0cf, 3.2, 3.6, 4.2, 4.2, 3.2);
    addPanel(0x8fc4ff, -4.0, 1.2, 3.2, 3.4, 4.0);
    addPanel(0xffc478, -2.0, -3.5, 2.4, 3.0, 3.0);
    addPanel(0xe8e1cc, 0.2, 4.4, -3.2, 5.0, 4.0);
    const env = pmrem.fromScene(envScene, 0.04).texture;
    scene.environment = env;
  } catch (e) { /* environment is optional */ }

  const hemi = new THREE.HemisphereLight(0xfff2da, 0x162825, 1.1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffedc9, 2.0);
  key.position.set(3.4, 4.6, 5.4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9ac7ff, 0.7);
  fill.position.set(-4.0, 1.0, 3.6);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffc27a, 1.1);
  rim.position.set(-2.2, -3.0, 2.2);
  scene.add(rim);

  const watchPivot = new THREE.Group();
  scene.add(watchPivot);
  const loader = new GLTFLoader();
  const cache = new Map();

  let cfg = null;
  let model = null;
  let currentRoot = null;
  let loading = false;
  let runtime = {
    now: new Date(), lume: false, bezelMinutes: 0, gmtOffset: 9, hacking: false,
    frozenSecond: 0, chronoMs: 0, reserve: 68, showcase: false, skyAngle: 0,
    digital: { mode: 'time', alarm: true, backlight: false, chord: null, chordStart: 0, timerSeconds: 0, chronoMs: 0, date: new Date() }
  };
  let lumeOn = false;
  let viewMode = 'front';
  let exploded = false;
  let explodeT = 0;
  let explodeTarget = 0;
  let targetRotX = -0.10;
  let targetRotY = -0.24;
  let curRotX = targetRotX;
  let curRotY = targetRotY;
  let zoom = 4.35;
  let targetZoom = 4.35;
  let lastOverlaySig = {};
  let lastMoonFraction = -1;
  let lastSkyAngle = -99;
  let lcdDirty = true;
  let raf = 0;

  const pointers = new Map();
  let dragStart = null;
  let pinchStart = null;
  let moved = false;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(80, rect.width);
    const h = Math.max(80, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);

  function makeOverlayPlane(width, height, x, y, z, pxW, pxH) {
    const c = document.createElement('canvas');
    c.width = pxW; c.height = pxH;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 4;
    return { canvas: c, ctx, texture: tex, mesh };
  }

  function prepareModel(gltf, watchCfg) {
    const root = gltf.scene;
    const nodes = {};
    const materials = {};
    root.traverse((obj) => {
      if (obj.name) nodes[obj.name] = obj;
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => { if (m.name) materials[m.name] = m; });
      }
    });
    Object.values(materials).forEach((m) => {
      if (m.name === 'Glass') {
        m.transparent = true; m.opacity = 0.13; m.depthWrite = false; m.roughness = 0.04; m.metalness = 0;
      }
      if (m.name === 'Lume') {
        m.emissive = new THREE.Color(0x79f3c7);
        m.emissiveIntensity = 0.35;
        m.toneMapped = false;
      }
    });
    // Hide Blender's static 7-segment digits; the live LCD overlay replaces them.
    Object.keys(nodes).forEach((name) => {
      if (name.indexOf('LCDStatic') === 0) nodes[name].visible = false;
    });
    const R = watchCfg.R;
    const overlays = { date: [], moon: [], perpetual: [], lcd: null, sky: null };
    if ((watchCfg.overlays || []).includes('date')) {
      const o = makeOverlayPlane(0.185, 0.115, R * 0.43, 0, 0.066, 256, 160);
      root.add(o.mesh);
      overlays.date.push({ ...o, kind: 'date' });
    }
    if ((watchCfg.overlays || []).includes('moon')) {
      const cv = watchCfg.id === 'annuario' ? -R * 0.36 : -R * 0.40;
      const size = watchCfg.id === 'annuario' ? 0.50 : 0.56;
      const o = makeOverlayPlane(size, size, 0, cv, 0.068, 384, 384);
      root.add(o.mesh);
      overlays.moon.push({ ...o, kind: 'moon', size });
    }
    if ((watchCfg.overlays || []).includes('perpetual')) {
      const defs = [
        ['month', 0, R * 0.36], ['date', R * 0.36, 0], ['day', -R * 0.36, 0], ['moon', 0, -R * 0.36]
      ];
      defs.forEach(([kind, u, v]) => {
        const o = makeOverlayPlane(0.50, 0.50, u, v, 0.094, 320, 320);
        root.add(o.mesh);
        overlays.perpetual.push({ ...o, kind });
      });
    }
    if ((watchCfg.overlays || []).includes('lcd')) {
      const o = makeOverlayPlane(1.42, 0.96, 0, 0.02, 0.266, 568, 384);
      o.mesh.material.transparent = false;
      root.add(o.mesh);
      overlays.lcd = o;
    }
    if ((watchCfg.overlays || []).includes('sky')) {
      const o = makeOverlayPlane(R * 1.58, R * 1.58, 0, 0, 0.041, 512, 512);
      o.sky = makeSky(512);
      root.add(o.mesh);
      overlays.sky = o;
    }
    root.visible = false;
    watchPivot.add(root);
    return { id: watchCfg.id, root, nodes, materials, overlays, cfg: watchCfg };
  }

  async function load(watchCfg) {
    cfg = watchCfg;
    loading = true;
    resetView(false);
    exploded = false; explodeTarget = 0; explodeT = 0;
    lumeOn = false;
    lastOverlaySig = {};
    lastMoonFraction = -1;
    lastSkyAngle = -99;
    if (currentRoot) currentRoot.visible = false;
    if (cache.has(watchCfg.id)) {
      model = cache.get(watchCfg.id);
      model.root.visible = true;
      currentRoot = model.root;
      loading = false;
      applyLume();
      if (onLoaded) onLoaded(model);
      return model;
    }
    const gltf = await loader.loadAsync(watchCfg.model);
    model = prepareModel(gltf, watchCfg);
    cache.set(watchCfg.id, model);
    currentRoot = model.root;
    currentRoot.visible = true;
    loading = false;
    applyLume();
    if (onLoaded) onLoaded(model);
    return model;
  }

  function setRuntime(patch) {
    const prevLume = lumeOn;
    runtime = { ...runtime, ...patch };
    if (patch.digital) runtime.digital = { ...runtime.digital, ...patch.digital };
    if (runtime.lume !== prevLume) { lumeOn = !!runtime.lume; applyLume(); }
  }

  function applyLume() {
    if (!model) return;
    const m = model.materials.Lume;
    if (m) m.emissiveIntensity = lumeOn ? 4.2 : 0.35;
    const star = model.materials.Star;
    if (star) star.emissiveIntensity = lumeOn ? 2.2 : 0.35;
    if (model.overlays.sky) model.overlays.sky.mesh.material.opacity = lumeOn ? 0.78 : 1;
  }

  function setView(mode) {
    viewMode = mode === 'back' ? 'back' : 'front';
    if (viewMode === 'back') {
      targetRotX = -0.06;
      targetRotY = Math.PI + 0.20;
    } else {
      targetRotX = -0.10;
      targetRotY = -0.24;
    }
  }

  function resetView(updateMode = true) {
    targetZoom = 4.35;
    if (updateMode) viewMode = 'front';
    targetRotX = -0.10;
    targetRotY = -0.24;
  }

  function setExploded(value) {
    exploded = !!value;
    explodeTarget = exploded ? 1 : 0;
  }

  function setLume(value) {
    lumeOn = !!value;
    runtime.lume = lumeOn;
    applyLume();
  }

  function zoomBy(delta) {
    targetZoom = Math.max(2.9, Math.min(8.2, targetZoom + delta));
  }

  // Interaction -------------------------------------------------------------
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    targetZoom = Math.max(2.9, Math.min(8.2, targetZoom + event.deltaY * 0.0022));
  }, { passive: false });

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture && canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      dragStart = { x: event.clientX, y: event.clientY, rx: targetRotX, ry: targetRotY, moved: false, t: performance.now() };
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      pinchStart = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: targetZoom };
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && pinchStart) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      targetZoom = Math.max(2.9, Math.min(8.2, pinchStart.zoom * (pinchStart.dist / Math.max(10, dist))));
      return;
    }
    if (pointers.size === 1 && dragStart) {
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 4) moved = true;
      if (Math.hypot(dx, dy) > 4) {
        targetRotY = dragStart.ry + dx * 0.007;
        targetRotX = Math.max(-1.25, Math.min(1.25, dragStart.rx + dy * 0.007));
      }
    }
  });
  function releasePointer(event) {
    if (!pointers.has(event.pointerId)) return;
    const wasSingle = pointers.size === 1;
    const start = dragStart;
    pointers.delete(event.pointerId);
    moved = false;
    if (pointers.size === 0) {
      dragStart = null;
      pinchStart = null;
      if (wasSingle && start && !start.moved && event.type === 'pointerup') {
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        if (Math.hypot(dx, dy) < 6 && performance.now() - start.t < 650) {
          handleTap(event.clientX, event.clientY);
        }
      }
    } else if (pointers.size === 1) {
      const only = Array.from(pointers.values())[0];
      dragStart = { x: only.x, y: only.y, rx: targetRotX, ry: targetRotY, moved: true, t: performance.now() };
      pinchStart = null;
    }
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('dblclick', () => resetView(true));

  const raycaster = new THREE.Raycaster();
  function handleTap(clientX, clientY) {
    if (!currentRoot) return;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(currentRoot, true);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj) {
        const n = obj.name || '';
        const match = TAP_NAMES.find((name) => n === name || n.indexOf(name) === 0);
        if (match) { if (onTap) onTap(match); return; }
        obj = obj.parent;
      }
    }
  }

  // Dial overlay drawing -----------------------------------------------------
  function drawDate(ctx, date, w, h) {
    const d = date.getDate();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0b0c0e';
    roundRect(ctx, 3, 3, w - 6, h - 6, 20); ctx.fill();
    ctx.strokeStyle = '#d8b86a'; ctx.lineWidth = 4;
    roundRect(ctx, 6, 6, w - 12, h - 12, 16); ctx.stroke();
    ctx.fillStyle = '#f3e8cd';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 92px Georgia, serif';
    ctx.fillText(String(d), w / 2, h / 2 + 4);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function drawMoonOverlay(o, fraction) {
    const ctx = o.ctx, px = o.canvas.width;
    ctx.clearRect(0, 0, px, px);
    const moon = makeMoonFor(o);
    moon.drawMoon(fraction);
    ctx.drawImage(moon.canvas, 0, 0);
  }
  const moonCache = new WeakMap();
  function makeMoonFor(o) {
    if (!moonCache.has(o)) moonCache.set(o, makeMoon(o.canvas.width));
    return moonCache.get(o);
  }

  function drawPerpetual(o, date) {
    const ctx = o.ctx, px = o.canvas.width, cx = px / 2;
    ctx.clearRect(0, 0, px, px);
    const bg = ctx.createRadialGradient(cx, cx, px * 0.05, cx, cx, px * 0.49);
    bg.addColorStop(0, '#13243f'); bg.addColorStop(1, '#081426');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cx, px * 0.47, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c8a656'; ctx.lineWidth = px * 0.02;
    ctx.beginPath(); ctx.arc(cx, cx, px * 0.47, 0, TAU); ctx.stroke();
    if (o.kind === 'moon') {
      const moon = makeMoonFor(o);
      moon.drawMoon(timeCore.moonPhase(date).fraction);
      ctx.drawImage(moon.canvas, 0, 0);
      return;
    }
    const monthsIt = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'];
    const monthsEn = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const daysIt = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];
    const daysEn = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const it = runtime.lang !== 'en';
    ctx.fillStyle = '#e7d5aa';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (o.kind === 'month') {
      ctx.font = '700 24px Inter, sans-serif'; ctx.fillText(it ? 'MESE' : 'MONTH', cx, px * 0.24);
      ctx.font = '700 82px Georgia, serif'; ctx.fillText((it ? monthsIt : monthsEn)[date.getMonth()], cx, px * 0.58);
    } else if (o.kind === 'date') {
      ctx.font = '700 24px Inter, sans-serif'; ctx.fillText(it ? 'DATA' : 'DATE', cx, px * 0.24);
      ctx.font = '700 96px Georgia, serif'; ctx.fillText(String(date.getDate()), cx, px * 0.58);
    } else if (o.kind === 'day') {
      ctx.font = '700 24px Inter, sans-serif'; ctx.fillText(it ? 'GIORNO' : 'DAY', cx, px * 0.24);
      ctx.font = '700 64px Georgia, serif'; ctx.fillText((it ? daysIt : daysEn)[date.getDay()], cx, px * 0.58);
    }
  }

  function drawSevenSegment(ctx, text, x, y, height, color, align = 'left') {
    const segW = height * 0.11;
    const segL = height * 0.42;
    const digitW = height * 0.56;
    const gap = height * 0.17;
    let total = 0;
    const widths = [];
    for (const ch of text) { const w = ch === ':' || ch === '.' ? height * 0.20 : digitW; widths.push(w); total += w; }
    total += gap * Math.max(0, text.length - 1);
    let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    ctx.fillStyle = color;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i], cw = widths[i];
      if (ch === ':' || ch === '.') {
        ctx.beginPath(); ctx.arc(cursor + cw / 2, y + height * (ch === ':' ? 0.36 : 0.82), height * 0.045, 0, TAU); ctx.fill();
        if (ch === ':') { ctx.beginPath(); ctx.arc(cursor + cw / 2, y + height * 0.64, height * 0.045, 0, TAU); ctx.fill(); }
      } else {
        const segs = DIGIT_SEGMENTS[ch];
        if (segs) {
          const cx = cursor + cw / 2, cy = y + height / 2;
          const map = {
            a: [cx, cy - height * 0.45, segL + segW, segW], d: [cx, cy + height * 0.45, segL + segW, segW],
            g: [cx, cy, segL + segW, segW], f: [cx - digitW / 2 + segW / 2, cy - height * 0.23, segL, segW],
            b: [cx + digitW / 2 - segW / 2, cy - height * 0.23, segL, segW], e: [cx - digitW / 2 + segW / 2, cy + height * 0.23, segL, segW],
            c: [cx + digitW / 2 - segW / 2, cy + height * 0.23, segL, segW]
          };
          for (const key of segs) {
            const [sx, sy, sw, sh] = map[key];
            if (key === 'b' || key === 'c' || key === 'e' || key === 'f') ctx.fillRect(sx - segW / 2, sy - sh / 2, segW, sh);
            else ctx.fillRect(sx - sw / 2, sy - sh / 2, sw, sh);
          }
        }
      }
      cursor += cw + gap;
    }
  }

  function drawLcd(o) {
    const ctx = o.ctx, W = o.canvas.width, H = o.canvas.height;
    const digital = runtime.digital || {};
    const now = runtime.now;
    const chord = digital.chord;
    const elapsed = chord ? (performance.now() - digital.chordStart) : 0;
    const chordActive = chord && elapsed < 3200;
    ctx.clearRect(0, 0, W, H);
    // LCD glass background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#223b25'); bg.addColorStop(1, '#13231a');
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 46); ctx.fill();
    ctx.strokeStyle = '#0a120d'; ctx.lineWidth = 12;
    roundRect(ctx, 8, 8, W - 16, H - 16, 40); ctx.stroke();
    ctx.save();
    roundRect(ctx, 20, 20, W - 40, H - 40, 32); ctx.clip();
    const ink = digital.backlight ? '#e2ffd0' : '#a9e56b';
    const glow = digital.backlight ? '#d8ffd0' : '#6fd84a';
    ctx.shadowColor = digital.backlight ? 'rgba(210,255,190,.9)' : 'rgba(111,216,74,.45)';
    ctx.shadowBlur = digital.backlight ? 22 : 8;

    // Static frame + labels
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(160,220,120,.48)';
    ctx.font = '700 22px Inter, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const modeNames = ['TIME', 'DATE', 'ALARM', 'CHRONO', 'TIMER'];
    const modeIdx = Math.max(0, ['time', 'date', 'alarm', 'chrono', 'timer'].indexOf(digital.mode));
    ctx.fillText(modeNames[modeIdx], 42, 52);
    ctx.textAlign = 'right';
    ctx.fillText(digital.alarm ? 'AL ●' : 'AL ○', W - 42, 52);
    ctx.fillText(digital.backlight ? '☀' : '☾', W - 42, H - 46);

    if (chordActive) drawChordEffect(ctx, W, H, chord, elapsed, ink, glow);
    else {
      ctx.shadowColor = glow; ctx.shadowBlur = digital.backlight ? 26 : 10; ctx.fillStyle = ink;
      if (digital.mode === 'time') {
        const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        drawSevenSegment(ctx, hhmm, 40, H * 0.27, 120, ink, 'left');
        ctx.shadowBlur = 0; ctx.font = '700 78px Georgia, serif'; ctx.textAlign = 'right'; ctx.fillStyle = ink;
        ctx.fillText(String(now.getSeconds()).padStart(2, '0'), W - 44, H * 0.56);
        ctx.font = '700 24px Inter, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(169,229,107,.75)';
        const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
        ctx.fillText(days[now.getDay()] + ' ' + String(now.getDate()).padStart(2, '0') + '.' + String(now.getMonth() + 1).padStart(2, '0'), 44, H - 46);
      } else if (digital.mode === 'date') {
        const label = String(now.getFullYear()) + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
        drawSevenSegment(ctx, label, W / 2, H * 0.29, 108, ink, 'center');
        ctx.shadowBlur = 0; ctx.font = '700 28px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(169,229,107,.8)';
        const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
        ctx.fillText(days[now.getDay()], W / 2, H - 52);
      } else if (digital.mode === 'alarm') {
        drawSevenSegment(ctx, '07:30', W / 2, H * 0.24, 116, ink, 'center');
        ctx.shadowBlur = 0; ctx.font = '700 27px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(169,229,107,.8)';
        ctx.fillText(digital.alarm ? (runtime.lang === 'en' ? 'ALARM ON' : 'SVEGLIA ON') : (runtime.lang === 'en' ? 'ALARM OFF' : 'SVEGLIA OFF'), W / 2, H - 52);
      } else if (digital.mode === 'chrono') {
        drawSevenSegment(ctx, formatChronoCanvas(digital.chronoMs || 0), W / 2, H * 0.29, 104, ink, 'center');
        ctx.shadowBlur = 0; ctx.font = '700 25px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(169,229,107,.8)';
        ctx.fillText(digital.chronoRunning ? 'RUN' : 'STOP', W / 2, H - 52);
      } else if (digital.mode === 'timer') {
        const total = Math.max(0, digital.timerMs || 0);
        const mm = Math.floor(total / 60000), ss = Math.floor(total / 1000) % 60, cs = Math.floor(total / 10) % 100;
        drawSevenSegment(ctx, String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'), W / 2, H * 0.25, 110, ink, 'center');
        ctx.shadowBlur = 0; ctx.font = '700 27px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(169,229,107,.8)';
        ctx.fillText((digital.timerRunning ? 'RUN ' : 'PAUSE ') + String(cs).padStart(2, '0'), W / 2, H - 52);
      }
    }
    ctx.restore();
    o.texture.needsUpdate = true;
  }

  function formatChronoCanvas(ms) {
    const total = Math.max(0, ms || 0);
    const m = Math.floor(total / 60000), s = Math.floor(total / 1000) % 60, c = Math.floor(total / 10) % 100;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
  }

  function drawChordEffect(ctx, W, H, chord, elapsed, ink, glow) {
    const t = Math.min(1, elapsed / 3200);
    ctx.save();
    if (chord === 'rainbow') {
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      ['#ff6b6b', '#ffd166', '#79f2c0', '#6ec8ff', '#c79bff'].forEach((c, i) => grad.addColorStop(i / 4, c));
      ctx.fillStyle = grad; ctx.shadowColor = 'rgba(255,255,255,.6)'; ctx.shadowBlur = 20;
      const xoff = Math.sin(elapsed / 140) * 46;
      drawSevenSegment(ctx, '88:88', W / 2 + xoff, H * 0.28, 128, grad, 'center');
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '700 28px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('~ ~ ~', W / 2, H - 52);
    } else if (chord === 'pixel-rain') {
      ctx.fillStyle = '#0d1a12'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 54; i += 1) {
        const x = ((i * 97) % (W - 40)) + 20;
        const speed = 180 + (i % 7) * 90;
        const y = ((elapsed / 1000) * speed + (i * 53) % H) % (H + 40) - 20;
        ctx.fillStyle = ['#a9e56b', '#79f2c0', '#6ec8ff', '#ffd166'][i % 4];
        ctx.fillRect(x, y, 10 + (i % 3) * 4, 10 + (i % 3) * 4);
      }
      ctx.fillStyle = 'rgba(10,20,14,.8)'; ctx.fillRect(W / 2 - 160, H / 2 - 52, 320, 104);
      drawSevenSegment(ctx, '84', W / 2, H / 2 - 44, 88, '#a9e56b', 'center');
    } else if (chord === 'glitch') {
      ctx.fillStyle = '#08120c'; ctx.fillRect(0, 0, W, H);
      const glitch = Math.sin(elapsed / 38) > 0 ? 18 : -12;
      ctx.save(); ctx.translate(glitch * (0.5 + t), 0);
      drawSevenSegment(ctx, '00:00', W / 2, H * 0.28, 128, '#ff8b8b', 'center');
      ctx.restore();
      ctx.fillStyle = 'rgba(110,200,255,.22)';
      for (let y = 0; y < H; y += 14) ctx.fillRect(0, y + (elapsed / 12) % 14, W, 4);
      ctx.fillStyle = '#a9e56b'; ctx.font = '700 28px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('ERR // 84', W / 2, H - 48);
    } else {
      // wormhole: concentric perspective rings + warped digits
      ctx.fillStyle = '#050b14'; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      for (let i = 0; i < 12; i += 1) {
        const p = ((i / 12) + (elapsed / 2500)) % 1;
        const rad = 12 + p * (W * 0.62);
        ctx.strokeStyle = `hsla(${(200 + i * 24 + elapsed / 8) % 360}, 90%, 68%, ${0.85 * (1 - p)})`;
        ctx.lineWidth = 4 + (1 - p) * 8;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < 18; i += 1) {
        const a = i * 2.399 + elapsed / 420;
        const rr = 30 + ((i * 47 + elapsed / 5) % (W * 0.55));
        ctx.fillStyle = '#f1dfaa';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6, 3, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#f6efdd'; ctx.font = '700 34px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('W O R M H O L E', cx, H - 46);
    }
    ctx.restore();
  }

  // Frame loop ---------------------------------------------------------------
  function updateOverlays(now) {
    if (!model) return;
    const ov = model.overlays;
    const dateStr = now.getFullYear() + '-' + now.getMonth() + '-' + now.getDate();
    ov.date.forEach((o) => {
      if (lastOverlaySig.date !== dateStr) { drawDate(o.ctx, now, o.canvas.width, o.canvas.height); o.texture.needsUpdate = true; }
    });
    if (ov.date.length) lastOverlaySig.date = dateStr;
    const phase = timeCore.moonPhase(now);
    ov.moon.forEach((o) => {
      if (Math.abs(phase.fraction - lastMoonFraction) > 0.006 || lastMoonFraction < 0) {
        drawMoonOverlay(o, phase.fraction);
        o.texture.needsUpdate = true;
      }
    });
    if (ov.moon.length) lastMoonFraction = phase.fraction;
    if (ov.perpetual.length) {
      const sig = dateStr + '|' + runtime.lang + '|' + Math.floor(phase.fraction * 200);
      if (lastOverlaySig.perpetual !== sig) {
        ov.perpetual.forEach((o) => { drawPerpetual(o, now); o.texture.needsUpdate = true; });
        lastOverlaySig.perpetual = sig;
      }
    }
    if (ov.sky) {
      const angle = runtime.skyAngle || 0;
      if (Math.abs(angle - lastSkyAngle) > 0.004) {
        ov.sky.sky.drawSky(angle);
        ov.sky.texture.needsUpdate = true;
        lastSkyAngle = angle;
      }
    }
    if (ov.lcd) {
      const nowSec = Math.floor(now.getTime() / 1000);
      const digital = runtime.digital || {};
      const chordActive = digital.chord && performance.now() - digital.chordStart < 3200;
      const sig = nowSec + '|' + digital.mode + '|' + digital.alarm + '|' + digital.backlight + '|' + (digital.chronoRunning ? 1 : 0);
      if (chordActive || digital.mode === 'chrono' || digital.mode === 'timer' || lcdDirty || lastOverlaySig.lcd !== sig) {
        drawLcd(ov.lcd);
        lastOverlaySig.lcd = sig;
        lcdDirty = false;
      }
    }
  }

  function setHand(name, deg) {
    if (!model) return;
    const node = model.nodes[name];
    if (node) node.rotation.z = -deg * DEG;
  }

  function setNodeRotation(name, rad) {
    if (!model) return;
    const node = model.nodes[name];
    if (node) node.rotation.z = rad;
  }

  function updateHands() {
    if (!model) return;
    const now = runtime.now;
    const p = timeCore.localParts(now);
    const hours = p.hours % 12 + p.minutes / 60 + p.seconds / 3600;
    const minutes = p.minutes + p.seconds / 60 + p.milliseconds / 60000;
    const seconds = p.seconds + p.milliseconds / 1000;
    if (cfg.type === 'solar') {
      const charge = runtime.solarCharge === undefined ? 82 : runtime.solarCharge;
      setHand('HourHand', hours * 30 + charge * 0.0);
      setHand('MinuteHand', minutes * 6);
      setHand('SecondHand', runtime.solarSleep ? 0 : seconds * 6);
    } else if (cfg.type === 'digital') {
      // no hands
    } else {
      const freeze = cfg.type === 'field' && runtime.hacking;
      setHand('HourHand', hours * 30);
      setHand('MinuteHand', minutes * 6);
      if (!freeze) setHand('SecondHand', seconds * 6);
    }
    if (cfg.type === 'gmt') {
      const shifted = new Date(now.getTime() + (runtime.gmtOffset || 0) * 3600000);
      const gh = shifted.getUTCHours() + shifted.getUTCMinutes() / 60 + shifted.getUTCSeconds() / 3600;
      setHand('GMT', (gh % 24) * 15);
    }
    if (cfg.type === 'pilot') {
      const uh = now.getUTCHours() % 12 + now.getUTCMinutes() / 60;
      setHand('GMT', uh * 30);
    }
    if (cfg.type === 'chrono') {
      const ms = Math.max(0, runtime.chronoMs || 0);
      setHand('ChronoSecond', (ms / 1000 % 60) * 6);
      setHand('ChronoMinute', (ms / 60000 % 30) * 12);
      setHand('ChronoHour', (ms / 3600000 % 12) * 30);
    }
    if (cfg.type === 'dive') {
      setNodeRotation('Bezel', -(runtime.bezelMinutes || 0) / 60 * TAU);
    } else if (cfg.type === 'pilot') {
      setNodeRotation('Bezel', -(runtime.bezelDeg || 0) * DEG);
    }
    // Balance wheel and tourbillon are alive across all mechanical pieces.
    const t = performance.now() / 1000;
    const boost = runtime.showcase ? 6 : 1;
    if (model.nodes.Balance) {
      model.nodes.Balance.rotation.z = Math.sin(t * 10.5 * boost) * 0.55;
    }
    if (model.nodes.Tourbillon) {
      const secs = p.seconds + p.minutes * 60 + p.hours * 3600;
      model.nodes.Tourbillon.rotation.z = -(secs / 60) * TAU * boost;
    }
  }

  function applyExplode(dt) {
    if (!model) return;
    explodeT += (explodeTarget - explodeT) * Math.min(1, dt * 6);
    const pairs = [
      ['Caseback', -1.15 * explodeT],
      ['Bezel', 0.50 * explodeT],
      ['Crystal', 0.92 * explodeT]
    ];
    pairs.forEach(([name, off]) => {
      const node = model.nodes[name];
      if (!node) return;
      if (node.userData.baseZ === undefined) node.userData.baseZ = node.position.z;
      node.position.z = node.userData.baseZ + off;
    });
  }

  let last = performance.now();
  function frame(nowMs) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (nowMs - last) / 1000 || 0.016);
    last = nowMs;
    curRotX += (targetRotX - curRotX) * Math.min(1, dt * 7);
    curRotY += (targetRotY - curRotY) * Math.min(1, dt * 7);
    zoom += (targetZoom - zoom) * Math.min(1, dt * 7);
    watchPivot.rotation.set(curRotX, curRotY, 0);
    camera.position.z = zoom;
    applyExplode(dt);
    updateHands();
    updateOverlays(runtime.now);
    renderer.render(scene, camera);
  }

  const timeCore = window.TimeCore;
  resize();
  raf = requestAnimationFrame(frame);

  return {
    load, resize, setRuntime, setView, resetView, setExploded, setLume, zoomBy,
    get loadedId() { return model ? model.id : null; },
    get loading() { return loading; },
    get viewMode() { return viewMode; },
    get exploded() { return exploded; },
    get lume() { return lumeOn; },
    get currentModel() { return model; },
    get pose() { return { curRotX, curRotY, targetRotX, targetRotY, zoom, targetZoom, explodeT }; },
    invalidateLcd() { lcdDirty = true; },
    dispose() { cancelAnimationFrame(raf); renderer.dispose(); }
  };
}
