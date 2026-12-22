/* Three.js layer: renderer, the beach, the animated athletes, the ball and its shadow, sand puffs and the broadcast camera.
   Kept thin on purpose: all gameplay maths lives in the pure modules. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
import { R } from './ball.js';
import { shared, sandMaterial, netMaterial, seaMaterial, skyMaterial, swayMaterial, buildCrowd, rim } from './scenery.js';
import { createFx } from './fx.js';

export const QUALITY = {
  low: { pr: 1, shadow: 0, lights: false, crowd: 0.45, env: false },
  medium: { pr: 2, shadow: 1024, lights: true, crowd: 0.8, env: true },
  high: { pr: 2.5, shadow: 2048, lights: true, crowd: 1, env: true },
};
const rimColor = new THREE.Color('#cfe8ff');
const LOOPS = new Set(['idle_ready', 'run', 'shuffle_l', 'shuffle_r', 'celebrate', 'dejected', 'wave']);
const loader = new GLTFLoader(), cache = new Map();
/* A soft blob under each athlete: cheap, for the low quality only (the others have the real shadow). Shared geometry and texture. */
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
    o.receiveShadow = false; o.material.roughness = o.material.name === 'Kit' ? 0.62 : 0.55; o.material.envMapIntensity = 0.55; rim(o.material, rimColor);
    if (o.material.name === 'Kit') o.material.color.set(kit);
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

/** soft: the browser draws without a graphics card, so every pixel counts: fewer of them, no smoothing of edges. */
export function createWorld(canvas, quality = 'medium', { soft = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !soft, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // iOS can take the GPU away after a long background: stop drawing meanwhile, carry on when it comes back
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, false);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; setQuality(q); makeEnv(); }, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  scene.background = new THREE.Color(0xbfe6ff); scene.fog = new THREE.Fog(0xcfeaff, 60, 260);
  const hemi = new THREE.HemisphereLight(0xbcdcff, 0xd8b884, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.6); scene.add(sun); scene.add(sun.target);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -13, near: 1, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  const fx = createFx(scene), sunDir = new THREE.Vector3(-8, 16, 10);
  let lamps = [], crowd = null; const floors = [], dressFloor = (f) => { f.mesh.material = QUALITY[q].env ? f.full : f.lite; };      // the plain sand of low quality has no relief

  let q = quality, size = { w: 1, h: 1 };
  function setQuality(name) {
    q = QUALITY[name] ? name : 'medium'; const Q = QUALITY[q];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr) * (soft ? 0.6 : 1)); const was = renderer.shadowMap.enabled; renderer.shadowMap.enabled = !!Q.shadow; sun.castShadow = !!Q.shadow;
    if (Q.shadow && sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    if (was !== !!Q.shadow) scene.traverse((o) => { if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; });      // shaders are built with or without shadows
    blobHidden = !!Q.shadow; for (const b of blobs) b.visible = !blobHidden; lamps.forEach((l) => { l.visible = !!Q.lights; }); crowd?.setDensity(Q.crowd); scene.environment = Q.env ? envTex : null;
    floors.forEach(dressFloor); resize(size.w, size.h);
  }
  function resize(w = innerWidth, h = innerHeight) { size = { w, h }; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

  /* light from all around, made from the colours of the sky and the sand (no image to download) */
  let envTex = null, pmrem = null;
  function makeEnv() {
    const es = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), p = g.attributes.position, c = new Float32Array(p.count * 3), top = new THREE.Color(info.sky_top || '#3f8ee0'), hor = new THREE.Color(info.sky_horizon || '#bfe6ff'), gr = new THREE.Color(info.ground || '#d8b884'), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y >= 0) k.copy(hor).lerp(top, Math.pow(y, 0.6)); else k.copy(hor).lerp(gr, Math.min(1, -y * 4)); k.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); es.add(new THREE.Mesh(g, m));
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(info.sun || '#fff4dc').multiplyScalar(info.id === 'night' ? 1.5 : 12) })); s.position.copy(sunDir).normalize().multiplyScalar(8); es.add(s);
    pmrem = pmrem || new THREE.PMREMGenerator(renderer); const old = envTex; envTex = pmrem.fromScene(es, 0.03).texture; old?.dispose(); g.dispose(); m.dispose(); scene.environment = QUALITY[q].env ? envTex : null;
  }

  const courtGroup = new THREE.Group(); scene.add(courtGroup);
  let info = { w: 8, l: 16, net: 2.43 }; const built = new Map();
  setQuality(q);
  /* where the sun stands, how strong each light is, the exposure: one mood per beach */
  const MOOD = {
    day: { dir: [-7, 13, 8], sun: 3.3, amb: 0.7, exp: 1.02, fogFar: 330, rim: '#d8eeff', ground: '#d9b782' },
    sunset: { dir: [9, 6.5, -13], sun: 3.4, amb: 0.95, exp: 0.95, fogFar: 280, rim: '#ffb27a', ground: '#b87e58' },
    night: { dir: [-7, 13, -7], sun: 1.9, amb: 0.75, exp: 0.98, fogFar: 260, rim: '#8fb4ff', ground: '#4a4a66' },
  };
  async function buildCourt(id) {
    const gltf = await loadModel(`models/court-${id}.glb`), root = gltf.scene, c = { root, info: {}, lamps: [], crowd: null }, fans = {}, drop = []; let seats = null, sea = null, sky = null;
    root.traverse((o) => {
      const x = o.userData || {};
      if (x.role === 'info') c.info = { ...x };
      if (x.role === 'seats') seats = x;
      if (x.light && c.lamps.length < 2) { const l = new THREE.PointLight(new THREE.Color(x.light), x.intensity * 0.8, 44, 1.2); l.position.copy(o.position); c.lamps.push(l); }
      if (!o.isMesh) return;
      const vc = !!o.geometry.attributes.color;
      if (x.role === 'fan') { fans[x.part] = o; drop.push(o); return; }
      if (x.role === 'sky' && o.name !== 'SkyDisc') { sky = o; return; }
      if (o.name === 'SkyDisc') { o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(id === 'night' ? '#f4f6ff' : '#ffb050').multiplyScalar(id === 'night' ? 1.6 : 2.4), fog: false }); return; }
      if (x.role === 'sea') { sea = [o, x]; return; }
      if (x.role === 'glow') { o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd596').multiplyScalar(2.2) }); return; }
      if (x.role === 'sway') { o.material = swayMaterial(x.k); o.castShadow = x.k === 0; return; }
      if (x.role === 'floor') { const full = sandMaterial(o.geometry), f = { mesh: o, full, lite: new THREE.MeshLambertMaterial({ vertexColors: true, map: full.map }) }; floors.push(f); dressFloor(f); }
      else if (o.name === 'Net_Mesh') o.material = netMaterial(o.geometry);
      else if (o.name === 'Lamps') o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1c4').multiplyScalar(3) });
      else o.material = new THREE.MeshLambertMaterial({ color: o.material.color, vertexColors: vc, side: o.name === 'Scenery' ? THREE.DoubleSide : THREE.FrontSide });
      o.receiveShadow = x.role === 'floor' || x.role === 'line' || o.name === 'Scenery'; o.castShadow = o.name !== 'Net_Mesh' && (x.role === 'net' || x.role === 'antenna' || o.name === 'Scenery');
    });
    const D = new THREE.Vector3(...MOOD[id].dir), disc = root.getObjectByName('SkyDisc'), glow = disc ? disc.position : D;
    if (sky) { sky.material = skyMaterial(c.info, glow); sky.scale.multiplyScalar(1.9); sky.frustumCulled = false; sky.renderOrder = -10; }
    if (sea) sea[0].material = seaMaterial(sea[1], c.info, disc ? disc.position : new THREE.Vector3(-0.35, 0.42, -1));
    for (const o of drop) o.removeFromParent();
    if (seats) { c.crowd = buildCrowd(fans, seats); root.add(c.crowd.group); }
    return c;
  }
  async function setCourt(id) {
    if (!built.has(id)) built.set(id, await buildCourt(id));
    const c = built.get(id), M = MOOD[id]; courtGroup.clear(); lamps.forEach((l) => scene.remove(l)); lamps = c.lamps; lamps.forEach((l) => { scene.add(l); l.visible = !!QUALITY[q].lights; });
    info = { w: 8, l: 16, net: 2.43, ...c.info, ground: M.ground }; crowd = c.crowd; crowd?.setDensity(QUALITY[q].crowd); courtGroup.add(c.root);
    scene.background = new THREE.Color(info.sky_horizon || '#bfe6ff'); scene.fog.color.set(info.fog || '#cfeaff'); scene.fog.far = M.fogFar;
    hemi.color.set(info.amb || '#bcdcff'); hemi.groundColor.set(M.ground); hemi.intensity = M.amb; sun.color.set(info.sun || '#fff4dc'); sun.intensity = M.sun; sunDir.set(...M.dir); sun.position.copy(sunDir).multiplyScalar(1.6); rimColor.set(M.rim); renderer.toneMappingExposure = M.exp;
    fx.puffColor(id === 'night' ? '#b9b2a6' : id === 'sunset' ? '#f0c090' : '#f3dcae'); makeEnv();
    return info;
  }

  /* the ball and a soft blob shadow on the sand */
  const ballGroup = new THREE.Group(); scene.add(ballGroup);
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  let ball = null, ballAt = null;
  async function makeBall() {
    const g = await loadModel('models/ball.glb'); ball = g.scene.clone(true);
    ball.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material.vertexColors = true; o.material.roughness = 0.4; o.material.envMapIntensity = 0.7; } });
    ballGroup.add(ball); return ball;
  }
  function setBall(p, spin = 0, visible = true) {
    if (!ball) return; ball.visible = shadow.visible = visible; ballAt = visible ? p : null; ball.position.set(p[0], p[1], p[2]); ball.rotation.set(spin * 9, spin * 4, 0);
    const s = 0.5 + Math.min(1.2, p[1] * 0.12); shadow.scale.set(s, s, s); shadow.position.set(p[0], 0.02, p[2]); shadow.material.opacity = Math.max(0.25, 1 - p[1] * 0.08);
  }

  /* broadcast camera: a raised shot from behind the home baseline that drifts with the ball. A tall (portrait) screen gets a
     higher, steeper view so the court fills the height; the two framings blend between aspect 0.75 and 1.2. */
  const SHOTS = { wide: { pos: [0, 5.0, 13.4], look: [0, 1.0, 0.2], fov: 44 }, tall: { pos: [0, 10.5, 15.5], look: [0, 0.2, 0.6], fov: 64 } };
  const camPos = new THREE.Vector3(0, 5.4, 14.2), camLook = new THREE.Vector3(0, 0.9, -0.2), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let zoomNow = 1, kick = 0, snap = true, shake = 0;
  /** A short push-in (the camera dips towards the action and comes back). */
  function punch(k = 1) { kick = Math.max(kick, k); shake = Math.max(shake, k * 0.09); }
  /** `focus` [x, z] frames one athlete close up (after a point); `orbit` (seconds) drifts slowly round the beach (behind the menus). */
  const closeUp = ([x, z], flip) => [x - Math.sign(x || 1) * 4.2, flip * Math.max(3.4, Math.abs(z) + 1.6)];
  function follow(dt, ballP, { reduce = false, flip = 1, zoom = 1, focus = null, orbit = null } = {}) {
    const k = Math.max(0, Math.min(1, (1.2 - camera.aspect) / 0.45)), W = SHOTS.wide, T = SHOTS.tall, m = (a, b) => a + (b - a) * k;
    const bx = ballP ? ballP[0] * flip : 0;      // flip = -1 when the player's team stands on the far half: the camera turns 180 degrees round the net
    tmp.set(flip * (m(W.pos[0], T.pos[0]) + bx * m(0.3, 0.15)), m(W.pos[1], T.pos[1]), flip * m(W.pos[2], T.pos[2]));
    tmp2.set(flip * (m(W.look[0], T.look[0]) + bx * m(0.45, 0.25)), m(W.look[1], T.look[1]), flip * m(W.look[2], T.look[2]));
    if (focus) { const [cx, cz] = closeUp(focus, flip); tmp.set(focus[0] + (cx - focus[0]) * (1 + k * 0.35), 1.9 + k * 0.5, cz); tmp2.set(focus[0], 1.3, focus[1]); }      // from the hero's own half, so the net is never in the way
    if (orbit !== null) { const a = Math.sin(orbit * 0.05) * 0.5; tmp.set(Math.sin(a) * 11, 2.7 + Math.sin(orbit * 0.09) * 0.4, 3.4 + Math.cos(a) * 7.6); tmp2.set(0, 1.35, 2); }
    /* behind the menus the picture slides away from the panel: to the right of it on a wide screen, above it on a tall one */
    if (orbit !== null) camera.setViewOffset(size.w, size.h, -size.w * 0.24 * (1 - k), size.h * 0.36 * k, size.w, size.h); else if (camera.view?.enabled) camera.clearViewOffset();
    const f = reduce || snap ? 1 : 1 - Math.exp(-dt * (focus ? 3.4 : 2.5)); snap = false;
    zoomNow += (zoom - zoomNow) * (reduce ? 1 : 1 - Math.exp(-dt * 3)); kick = Math.max(0, kick - dt * 2.2);
    tmp.sub(tmp2).multiplyScalar(zoomNow).add(tmp2);                       // closer to (or further from) what the camera looks at
    camPos.lerp(tmp, f); camLook.lerp(tmp2, f); camera.fov = m(W.fov, T.fov) * (1 - (reduce ? 0 : kick) * 0.12) * (orbit !== null ? 0.92 : 1);
    camera.position.copy(camPos); if (!reduce && shake > 0.001) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= Math.exp(-dt * 9); } camera.lookAt(camLook); camera.updateProjectionMatrix();
  }
  /** Screen position (css px) of a world point, or null when behind the camera. */
  function project(p) {
    tmp.set(p[0], p[1], p[2]).project(camera); if (tmp.z > 1) return null;
    return { x: (tmp.x * 0.5 + 0.5) * size.w, y: (-tmp.y * 0.5 + 0.5) * size.h };
  }
  const actors = new THREE.Group(); scene.add(actors);
  let cheerTo = 0;
  /** The crowd gets up: k 0..1, then calms down by itself. */
  function cheer(k) { cheerTo = Math.max(cheerTo, k); }
  function render(dt) {
    if (lost) return; shared.time.value += dt; shared.cheer.value += (cheerTo - shared.cheer.value) * Math.min(1, dt * 6); cheerTo = Math.max(0, cheerTo - dt * 0.42);
    fx.trail(ballAt, camera); fx.step(dt); renderer.render(scene, camera);
  }
  return { renderer, scene, camera, setQuality, get lost() { return lost; }, resize, setCourt, makeBall, setBall, puff: fx.puff, fx, cheer, cut() { snap = true; }, follow, punch, project, render, actors, closeUp, get info() { return info; }, get quality() { return q; }, R };
}
