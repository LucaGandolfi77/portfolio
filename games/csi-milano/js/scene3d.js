/* 3D crime scene: Blender sets and characters (models/*.glb), an orbit camera for touch and mouse,
   tappable markers as real buttons, weather, and gestures. Quality scales for mid-range phones. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';

const WEATHER = {
  fog:  { bg: '#9aa7ac', fog: '#9aa7ac', density: 0.045, exposure: 1.0 },
  rain: { bg: '#0e141c', fog: '#141c26', density: 0.03, exposure: 1.1 },
  sun:  { bg: '#e8c99a', fog: '#e6c9a0', density: 0.012, exposure: 1.05 },
  snow: { bg: '#2a3248', fog: '#4a5470', density: 0.03, exposure: 1.1 }
};
const loader = new GLTFLoader();
const cache = new Map();
const loadGLB = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); };
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export async function createScene3D(container, { quality = 'auto', reducedMotion = false } = {}) {
  const lowEnd = quality === 'low' || (quality === 'auto' && ((navigator.hardwareConcurrency || 4) < 4 || (navigator.deviceMemory || 4) <= 2));
  const renderer = new THREE.WebGLRenderer({ antialias: !lowEnd, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(devicePixelRatio || 1, quality === 'high' ? 2 : lowEnd ? 1 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = quality === 'high';
  container.append(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
  const markers = document.createElement('div'); markers.className = 'poi-layer'; container.append(markers);

  let pickCb = () => {}; let labelFn = (id) => id;
  const pois = new Map();      // id -> { pos: Vector3, btn }
  const people = new Map();    // id -> { obj, parts, gesture, t0, base }
  let weather = null, particles = null, home = null, motionOff = reducedMotion, running = true;

  // camera orbit state
  const orbit = { target: new THREE.Vector3(), theta: 0, phi: 1.1, dist: 9, minD: 1.2, maxD: 14 };
  let tween = null;
  function setFromOrbit() {
    const s = Math.sin(orbit.phi);
    camera.position.set(orbit.target.x + orbit.dist * s * Math.sin(orbit.theta), orbit.target.y + orbit.dist * Math.cos(orbit.phi), orbit.target.z + orbit.dist * s * Math.cos(orbit.theta));
    camera.lookAt(orbit.target);
  }
  function flyTo(target, dist, theta, phi, ms = 900) {
    const from = { target: orbit.target.clone(), dist: orbit.dist, theta: orbit.theta, phi: orbit.phi };
    let dTheta = theta - from.theta; dTheta = ((dTheta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const to = { target: target.clone(), dist, theta: from.theta + dTheta, phi };
    if (motionOff) { Object.assign(orbit, { target: to.target, dist, theta: to.theta, phi }); tween = null; return; }
    tween = { from, to, t0: performance.now(), ms };
  }

  // input: drag to orbit, pinch / wheel to zoom
  const el = renderer.domElement; const ptrs = new Map(); let pinch0 = 0, dist0 = 0;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); tween = null; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = orbit.dist; } });
  el.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 1) {
      orbit.theta -= (e.clientX - p.x) * 0.006; orbit.phi = Math.min(1.45, Math.max(0.35, orbit.phi - (e.clientY - p.y) * 0.005));
    } else if (ptrs.size === 2) {
      p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()];
      orbit.dist = Math.min(orbit.maxD, Math.max(orbit.minD, dist0 * pinch0 / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)))); return;
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = (e) => ptrs.delete(e.pointerId);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); tween = null; orbit.dist = Math.min(orbit.maxD, Math.max(orbit.minD, orbit.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });

  function resize() {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 62 : 48; camera.updateProjectionMatrix();
  }

  function makeWeather(kind) {
    if (particles) { scene.remove(particles); particles.geometry.dispose(); particles = null; }
    if (kind !== 'rain' && kind !== 'snow' && kind !== 'fog') return;
    const n = lowEnd ? 500 : 1400; const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 30; pos[i * 3 + 1] = Math.random() * 12; pos[i * 3 + 2] = (Math.random() - 0.5) * 24; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(kind === 'fog' ? 0.2 : 0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    const m = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), color: kind === 'rain' ? 0x9fb8d0 : kind === 'snow' ? 0xffffff : 0xdfe6e8, size: kind === 'rain' ? 0.05 : kind === 'snow' ? 0.08 : 0.5, transparent: true, opacity: kind === 'fog' ? 0.06 : 0.75, depthWrite: false });
    if (kind === 'fog') { m.size = 2.2; m.sizeAttenuation = true; }
    particles = new THREE.Points(g, m); particles.userData.kind = kind; scene.add(particles);
  }

  function buildLights(root) {
    let any = false;
    root.traverse((o) => {
      if (!o.name.startsWith('light_')) return;
      const x = o.userData; const col = new THREE.Color(x.color || '#ffffff');
      let L;
      if (x.kind === 'hemi') L = new THREE.HemisphereLight(col, 0x3a3028, x.intensity ?? 1);
      else if (x.kind === 'dir') {
        L = new THREE.DirectionalLight(col, (x.intensity ?? 1) * 1.6);
        if (x.target) { const t = new THREE.Object3D(); t.position.set(x.target[0], x.target[2], -x.target[1]); scene.add(t); L.target = t; }
        if (renderer.shadowMap.enabled) { L.castShadow = true; L.shadow.mapSize.set(1024, 1024); Object.assign(L.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); }
      } else L = new THREE.PointLight(col, (x.intensity ?? 1) * 1.2, x.distance || 8, 1.6);
      o.getWorldPosition(L.position); scene.add(L); any = true;
    });
    if (!any) scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 1));
  }

  function findParts(obj) {
    const parts = {};
    obj.traverse((o) => { for (const k of ['spine', 'neck', 'head', 'brow_l', 'brow_r', 'mouth', 'arm_l', 'arm_r', 'fore_l', 'fore_r']) if (o.name === k || o.name.startsWith(k + '0') || o.name.replace(/\d+$/, '') === k) parts[k] ||= o; });
    const base = {}; for (const [k, o] of Object.entries(parts)) base[k] = { r: o.rotation.clone(), s: o.scale.clone(), p: o.position.clone() };
    return { parts, base };
  }

  function animatePeople(t) {
    for (const [, P] of people) {
      const { parts: p, base: b } = P; if (!p.spine) continue;
      const g = P.gesture, k = Math.min(1, (t - P.t0) / 350), s = Math.sin;
      // reset to base
      for (const key in p) { p[key].rotation.copy(b[key].r); p[key].scale.copy(b[key].s); }
      if (!motionOff) p.spine.rotation.x = b.spine.r.x + s(t * 0.0016 + P.phase) * 0.015; // breathing
      if (g === 'talk' || g === 'evasive' || g === 'caught') { if (p.mouth && !motionOff) p.mouth.scale.y = b.mouth.s.y * (1 + Math.abs(s(t * 0.018)) * 1.6); }
      if (g === 'talk' && p.fore_r) { p.arm_r.rotation.x = b.arm_r.r.x - 0.35 * k; p.fore_r.rotation.x = b.fore_r.r.x - 0.9 * k + (motionOff ? 0 : s(t * 0.006) * 0.15); p.neck.rotation.z = b.neck.r.z + (motionOff ? 0 : s(t * 0.003) * 0.06); }
      if (g === 'evasive') { p.neck.rotation.y = b.neck.r.y + 0.45 * k; p.neck.rotation.x = b.neck.r.x + 0.12 * k; if (p.brow_l) { p.brow_l.position.z = b.brow_l.p.z; p.brow_l.rotation.y = 0.25 * k; p.brow_r.rotation.y = -0.25 * k; } if (p.arm_l) { p.arm_l.rotation.x = b.arm_l.r.x - 0.5 * k; p.fore_l.rotation.x = b.fore_l.r.x - 1.6 * k; } }
      if (g === 'caught') { p.neck.rotation.x = b.neck.r.x - 0.18 * k; if (p.brow_l) { p.brow_l.position.copy(b.brow_l.p).add(new THREE.Vector3(0, 0.015 * k, 0)); p.brow_r.position.copy(b.brow_r.p).add(new THREE.Vector3(0, 0.015 * k, 0)); } p.arm_r.rotation.x = b.arm_r.r.x - 1.2 * k; p.fore_r.rotation.x = b.fore_r.r.x - 1.0 * k; }
      if (g === 'shrug') { p.arm_l.rotation.z = b.arm_l.r.z - 0.5 * k; p.arm_r.rotation.z = b.arm_r.r.z + 0.5 * k; p.fore_l.rotation.x = b.fore_l.r.x - 1.2 * k; p.fore_r.rotation.x = b.fore_r.r.x - 1.2 * k; p.neck.rotation.z = b.neck.r.z + 0.15 * k; }
      if (g === 'idle' && p.neck && !motionOff) p.neck.rotation.y = b.neck.r.y + s(t * 0.0007 + P.phase) * 0.18;
      if (g !== 'idle' && t - P.t0 > 4200) P.gesture = 'idle';
    }
  }

  const v = new THREE.Vector3();
  function placeMarkers() {
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    for (const [, P] of pois) {
      v.copy(P.pos).project(camera);
      const off = v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1;
      P.btn.classList.toggle('off', off);
      if (!off) P.btn.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
  }

  let frames = 0, fpsT0 = performance.now(), adapted = quality !== 'auto';
  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    if (document.hidden) return;
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.ms), e = ease(k);
      orbit.target.lerpVectors(tween.from.target, tween.to.target, e);
      for (const key of ['dist', 'theta', 'phi']) orbit[key] = tween.from[key] + (tween.to[key] - tween.from[key]) * e;
      if (k >= 1) tween = null;
    }
    setFromOrbit();
    if (particles && !motionOff) {
      const a = particles.geometry.attributes.position, kind = particles.userData.kind, sp = kind === 'rain' ? 0.25 : kind === 'snow' ? 0.012 : 0.002;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - sp; if (kind === 'fog') a.setX(i, a.getX(i) + 0.004);
        if (kind === 'snow') a.setX(i, a.getX(i) + Math.sin(now * 0.001 + i) * 0.004);
        if (y < 0) y = 12; a.setY(i, kind === 'fog' ? a.getY(i) : y);
      }
      a.needsUpdate = true;
    }
    animatePeople(now);
    renderer.render(scene, camera);
    placeMarkers();
    // adaptive quality: if the first seconds run slow, drop resolution once
    if (!adapted && ++frames === 90) {
      const fps = 90000 / (now - fpsT0); adapted = true;
      if (fps < 40 && pixelRatio > 1) { pixelRatio = 1; renderer.setPixelRatio(1); resize(); }
    }
  }

  const api = {
    kind: '3d',
    async load(c, cast) {
      const W = WEATHER[c.weather] || WEATHER.fog; weather = c.weather;
      scene.background = new THREE.Color(W.bg); scene.fog = new THREE.FogExp2(W.fog, W.density); renderer.toneMappingExposure = W.exposure;
      const set = await loadGLB(`models/${c.scene}.glb`);
      const root = set.scene.clone(true); scene.add(root);
      if (renderer.shadowMap.enabled) root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      buildLights(root);
      const camP = new THREE.Vector3(), camT = new THREE.Vector3();
      root.getObjectByName('cam_overview')?.getWorldPosition(camP); root.getObjectByName('cam_target')?.getWorldPosition(camT);
      const off = camP.clone().sub(camT); const d = off.length() || 9;
      home = { target: camT.clone(), dist: d, theta: Math.atan2(off.x, off.z), phi: Math.acos(Math.min(1, Math.max(-1, off.y / d))) };
      resize();
      if (camera.aspect < 0.8) home.dist *= 1.45;
      Object.assign(orbit, { target: home.target.clone(), dist: home.dist, theta: home.theta, phi: home.phi, maxD: home.dist * 1.4 });
      for (const it of c.items) {
        const node = root.getObjectByName(`poi_${it.id}`); if (!node) continue;
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'poi3d'; btn.dataset.id = it.id;
        btn.addEventListener('click', (e) => { e.stopPropagation(); pickCb(it.id); });
        markers.append(btn); const pos = new THREE.Vector3(); node.getWorldPosition(pos); pois.set(it.id, { pos, btn });
      }
      // characters
      await Promise.all(cast.map(async (pid) => {
        const sp = root.getObjectByName(`spot_${pid}`); const P = c.people[pid] || { model: `c_${pid}` };
        if (!sp || !P.model) return;
        try {
          const g = await loadGLB(`models/${P.model}.glb`);
          const obj = g.scene.clone(true); sp.getWorldPosition(obj.position); sp.getWorldQuaternion(obj.quaternion);
          if (renderer.shadowMap.enabled) obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
          scene.add(obj); const { parts, base } = findParts(obj);
          people.set(pid, { obj, parts, base, gesture: 'idle', t0: 0, phase: Math.random() * 6 });
        } catch (e) { /* a missing character must not block the case */ }
      }));
      makeWeather(c.weather);
      resize(); setFromOrbit(); renderer.render(scene, camera);
      requestAnimationFrame(loop);
    },
    setLabels(fn) { labelFn = fn; for (const [id, P] of pois) { const t = labelFn(id); P.btn.setAttribute('aria-label', t); P.btn.title = t; } },
    setItemState(id, st) { const P = pois.get(id); if (!P) return; P.btn.classList.toggle('done', !!st.done); P.btn.classList.toggle('hl', !!st.highlight); P.btn.classList.toggle('hidden-hl', !st.highlight && !st.done); },
    onPick(fn) { pickCb = fn; },
    focusItem(id) {
      const P = pois.get(id); if (!P) return;
      const off = camera.position.clone().sub(P.pos); off.y = 0; const theta = Math.atan2(off.x, off.z);
      flyTo(P.pos, 2.2, theta, 1.05);
    },
    focusPerson(id) {
      const P = people.get(id); if (!P) return;
      const head = new THREE.Vector3(); (P.parts.head || P.obj).getWorldPosition(head); const tall = innerHeight > innerWidth; head.y -= tall ? 0.42 : 0.2;
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(P.obj.quaternion);
      flyTo(head, tall ? 2.6 : 2.1, Math.atan2(fwd.x, fwd.z) + 0.35, 1.42);
    },
    gesture(id, g) { const P = people.get(id); if (P) { P.gesture = g; P.t0 = performance.now(); } },
    overview() { if (home) flyTo(home.target, home.dist, home.theta, home.phi); },
    setReducedMotion(v2) { motionOff = !!v2; },
    resize,
    dispose() { running = false; renderer.dispose(); renderer.domElement.remove(); markers.remove(); } // geometry stays cached for the next visit
  };
  return api;
}
