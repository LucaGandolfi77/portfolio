/* Three.js layer: renderer, the beach, the animated athletes, the ball and its shadow, sand puffs and the broadcast camera.
   Kept thin on purpose: all gameplay maths lives in the pure modules. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
import { R } from './ball.js';

export const QUALITY = {
  low: { pr: 0.75, shadow: false, puffs: 8, lights: false },
  medium: { pr: 1.5, shadow: false, puffs: 16, lights: true },
  high: { pr: 2, shadow: true, puffs: 24, lights: true },
};
const LOOPS = new Set(['idle_ready', 'run', 'shuffle_l', 'shuffle_r', 'celebrate', 'dejected', 'wave']);
const loader = new GLTFLoader(), cache = new Map();
/* A soft blob under each athlete: cheap, so it stays on in medium and low quality (high has the real shadow). Shared geometry and texture. */
const blobs = new Set(); let blobGeo = null, blobMat = null, blobHidden = false;
function blobShadow() {
  if (!blobMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobGeo = new THREE.PlaneGeometry(0.9, 0.9); blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  const m = new THREE.Mesh(blobGeo, blobMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = -1; m.name = 'Blob'; m.visible = !blobHidden;
  blobs.add(m); return m;
}
export function loadModel(url) { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); }

/** Contact points measured in Blender, per clip: {t (s into the clip), y, f, x}. */
export async function loadContacts(url = 'models/players.glb') {
  const g = await loadModel(url); let c = null;
  g.scene.traverse((o) => { if (o.userData?.contacts && !c) c = JSON.parse(o.userData.contacts); });
  return c || {};
}

/** One athlete: a clone of the shared rig showing a single body, its kit tinted. play(name, {at}) starts a clip `at` seconds in. */
export async function createAthlete(id, kit, url = 'models/players.glb') {
  const gltf = await loadModel(url), root = SkeletonUtils.clone(gltf.scene), mixer = new THREE.AnimationMixer(root), actions = {};
  const body = 'Athlete_' + id[0].toUpperCase() + id.slice(1);
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip); actions[clip.name] = a;
    if (!LOOPS.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  }
  root.traverse((o) => {
    if (/^Athlete_[A-Za-z]+$/.test(o.name)) o.visible = o.name === body;          // a body node (its primitives are children named Athlete_X_0, _1)
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    if (o.geometry.attributes.color) { o.material = o.material.clone(); o.material.vertexColors = true; }
    if (o.material.name === 'Kit') { o.material = o.material.clone(); o.material.color.set(kit); }
  });
  root.add(blobShadow());
  let current = null;
  function play(name, { fade = 0.15, speed = 1, at = 0, restart = false } = {}) {
    const next = actions[name]; if (!next) return false;
    next.timeScale = speed;
    if (current === next && !restart && LOOPS.has(name)) return true;
    next.reset(); next.time = Math.max(0, at); next.play();
    if (current && current !== next) current.crossFadeTo(next, fade, false); else next.fadeIn(fade);
    current = next; return true;
  }
  /** Turn to look along (dx, dz); athletes look towards -z at rest. */
  function face(dx, dz, k = 1) {
    if (Math.hypot(dx, dz) < 1e-4) return;
    let a = Math.atan2(-dx, -dz), d = a - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * Math.min(1, k);
  }
  return { root, play, face, update: (dt) => mixer.update(dt), duration: (n) => actions[n]?.getClip().duration || 0, get clip() { return current?._clip?.name || null; } };
}

export function createWorld(canvas, quality = 'medium') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // iOS can take the GPU away after a long background: stop drawing meanwhile, carry on when it comes back
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, false);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; setQuality(q); }, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  scene.background = new THREE.Color(0xbfe6ff); scene.fog = new THREE.Fog(0xcfeaff, 60, 220);
  const hemi = new THREE.HemisphereLight(0xbcdcff, 0xd8b884, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.6); sun.position.set(-8, 16, 10); scene.add(sun); scene.add(sun.target);
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  let lamps = [];

  let q = quality, size = { w: 1, h: 1 };
  function setQuality(name) {
    q = QUALITY[name] ? name : 'medium'; const Q = QUALITY[q];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr)); renderer.shadowMap.enabled = Q.shadow; sun.castShadow = Q.shadow; blobHidden = !!Q.shadow; for (const b of blobs) b.visible = !blobHidden; lamps.forEach((l) => { l.visible = !!Q.lights; });
    resize(size.w, size.h);
  }
  function resize(w = innerWidth, h = innerHeight) { size = { w, h }; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  setQuality(q);

  const courtGroup = new THREE.Group(); scene.add(courtGroup);
  let info = { w: 8, l: 16, net: 2.43 }, cams = {};
  async function setCourt(id) {
    const gltf = await loadModel(`models/court-${id}.glb`), root = gltf.scene.clone(true);
    courtGroup.clear(); lamps.forEach((l) => scene.remove(l)); lamps = []; cams = {};
    root.traverse((o) => {
      const x = o.userData || {};
      if (x.role === 'info') info = { ...info, ...x };
      if (x.cam) cams[x.cam] = { pos: o.position.clone(), look: new THREE.Vector3(...(x.look_at || [0, 1, 0])) };
      if (x.light && lamps.length < 2) { const l = new THREE.PointLight(new THREE.Color(x.light), x.intensity * 4, 40, 1.4); l.position.copy(o.position); lamps.push(l); scene.add(l); }
      if (!o.isMesh) return;
      if (o.geometry.attributes.color) o.material.vertexColors = true;
      if (x.role === 'sky') { o.material = new THREE.MeshBasicMaterial({ vertexColors: !!o.geometry.attributes.color, color: o.material.color, fog: false, side: THREE.BackSide }); if (o.name === 'SkyDisc') o.material.side = THREE.FrontSide; }
      if (o.name === 'Net_Mesh') { o.material.transparent = true; o.material.depthWrite = false; o.material.side = THREE.DoubleSide; }
      o.receiveShadow = x.role === 'floor' || x.role === 'line'; o.castShadow = x.role === 'net';
    });
    courtGroup.add(root); lamps.forEach((l) => { l.visible = !!QUALITY[q].lights; });
    scene.background = new THREE.Color(info.sky_horizon || '#bfe6ff'); scene.fog.color.set(info.fog || '#cfeaff');
    hemi.color.set(info.amb || '#bcdcff'); hemi.intensity = info.amb_i ?? 1.1; sun.color.set(info.sun || '#fff4dc'); sun.intensity = info.sun_i ?? 2.6;
    return info;
  }

  /* the ball and a soft blob shadow on the sand */
  const ballGroup = new THREE.Group(); scene.add(ballGroup);
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  let ball = null;
  async function makeBall() {
    const g = await loadModel('models/ball.glb'); ball = g.scene.clone(true);
    ball.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.geometry.attributes.color) o.material.vertexColors = true; } });
    ballGroup.add(ball); return ball;
  }
  function setBall(p, spin = 0, visible = true) {
    if (!ball) return; ball.visible = shadow.visible = visible; ball.position.set(p[0], p[1], p[2]); ball.rotation.set(spin * 9, spin * 4, 0);
    const s = 0.5 + Math.min(1.2, p[1] * 0.12); shadow.scale.set(s, s, s); shadow.position.set(p[0], 0.02, p[2]); shadow.material.opacity = Math.max(0.25, 1 - p[1] * 0.08);
  }

  /* sand puffs: a small pool of sprites that burst and fade */
  const puffMat = new THREE.SpriteMaterial({ color: 0xf3e0b5, transparent: true, depthWrite: false, opacity: 0.8 }), puffs = [];
  for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(puffMat.clone()); s.visible = false; scene.add(s); puffs.push({ s, life: 0, v: new THREE.Vector3() }); }
  function puff(x, z, n = 10) {
    const max = QUALITY[q].puffs; let k = 0;
    for (const p of puffs) {
      if (k >= Math.min(n, max)) break; if (p.life > 0) continue;
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 1.2; p.life = 0.7; p.v.set(Math.cos(a) * sp, 1 + Math.random() * 1.4, Math.sin(a) * sp);
      p.s.position.set(x, 0.1, z); p.s.scale.setScalar(0.15); p.s.visible = true; k++;
    }
  }
  function stepPuffs(dt) {
    for (const p of puffs) {
      if (p.life <= 0) continue; p.life -= dt; p.v.y -= 4 * dt; p.s.position.addScaledVector(p.v, dt); p.s.scale.addScalar(dt * 0.5);
      p.s.material.opacity = Math.max(0, p.life / 0.7) * 0.8; if (p.life <= 0) p.s.visible = false;
    }
  }

  /* broadcast camera: a raised shot from behind the home baseline that drifts with the ball. A tall (portrait) screen gets a
     higher, steeper view so the court fills the height; the two framings blend between aspect 0.75 and 1.2. */
  const SHOTS = { wide: { pos: [0, 5.0, 13.4], look: [0, 1.0, 0.2], fov: 44 }, tall: { pos: [0, 10.5, 15.5], look: [0, 0.2, 0.6], fov: 64 } };
  const camPos = new THREE.Vector3(0, 5.4, 14.2), camLook = new THREE.Vector3(0, 0.9, -0.2), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let zoomNow = 1, kick = 0;
  /** A short push-in (the camera dips towards the action and comes back). */
  function punch(k = 1) { kick = Math.max(kick, k); }
  function follow(dt, ballP, { reduce = false, flip = 1, zoom = 1 } = {}) {
    const k = Math.max(0, Math.min(1, (1.2 - camera.aspect) / 0.45)), W = SHOTS.wide, T = SHOTS.tall, m = (a, b) => a + (b - a) * k;
    const bx = ballP ? ballP[0] * flip : 0;      // flip = -1 when the player's team stands on the far half: the camera turns 180 degrees round the net
    tmp.set(flip * (m(W.pos[0], T.pos[0]) + bx * m(0.3, 0.15)), m(W.pos[1], T.pos[1]), flip * m(W.pos[2], T.pos[2]));
    tmp2.set(flip * (m(W.look[0], T.look[0]) + bx * m(0.45, 0.25)), m(W.look[1], T.look[1]), flip * m(W.look[2], T.look[2]));
    const f = reduce ? 1 : 1 - Math.exp(-dt * 2.5);
    zoomNow += (zoom - zoomNow) * (reduce ? 1 : 1 - Math.exp(-dt * 3)); kick = Math.max(0, kick - dt * 2.2);
    tmp.sub(tmp2).multiplyScalar(zoomNow).add(tmp2);                       // closer to (or further from) what the camera looks at
    camPos.lerp(tmp, f); camLook.lerp(tmp2, f); camera.fov = m(W.fov, T.fov) * (1 - (reduce ? 0 : kick) * 0.12);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.updateProjectionMatrix();
  }
  /** Screen position (css px) of a world point, or null when behind the camera. */
  function project(p) {
    tmp.set(p[0], p[1], p[2]).project(camera); if (tmp.z > 1) return null;
    return { x: (tmp.x * 0.5 + 0.5) * size.w, y: (-tmp.y * 0.5 + 0.5) * size.h };
  }
  const actors = new THREE.Group(); scene.add(actors);
  function render(dt) { if (lost) return; stepPuffs(dt); renderer.render(scene, camera); }
  return { renderer, scene, camera, setQuality, get lost() { return lost; }, resize, setCourt, makeBall, setBall, puff, follow, punch, project, render, actors, get info() { return info; }, get quality() { return q; }, R };
}
