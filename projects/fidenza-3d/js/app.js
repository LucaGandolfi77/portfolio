/**
 * Fidenza 3D — shows models/fidenza.glb, the city built in Blender by
 * blender/build_city.py, as a model to fly over. Units are metres:
 * x grows east, z grows south, y is up.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight,
  MeshLambertMaterial, MeshBasicMaterial, Mesh, PlaneGeometry, Vector3, MathUtils,
  SRGBColorSpace, NeutralToneMapping, PCFSoftShadowMap, Timer, MOUSE, TOUCH,
  GLTFLoader, MapControls, MeshoptDecoder,
} from '../vendor/three.js';
import { PLACES, CATEGORY, HIDDEN } from './places.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#view');
const loader = $('#loader');
const BOUNDS = { minX: -1450, maxX: 1390, minZ: -600, maxZ: 1400 };
const HOME = { target: new Vector3(-130, 0, 20), offset: new Vector3(-250, 260, 360) };
const SKY = new Color('#cfe0ea');
const phone = matchMedia('(pointer: coarse)').matches;

const app = { ready: false, places: [], flying: null };
let awake = 0; // frames still to draw; the view only renders when something moves
function wake() { awake = 2; }
window.__fidenza = app;

function fail(msg) {
  loader.classList.add('error');
  loader.querySelector('.status').textContent = msg;
}

let renderer;
try {
  renderer = new WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
} catch {
  fail('Questo dispositivo non riesce a mostrare grafica 3D (WebGL).');
  throw new Error('WebGL non disponibile');
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.75 : 2));
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;

const scene = new Scene();
scene.background = SKY;
scene.fog = new Fog(SKY, 900, 4200);
const camera = new PerspectiveCamera(45, innerWidth / innerHeight, 1.5, 9000);
/** A tall phone screen sees less across, so views step back a little. */
const fit = () => Math.max(1, 0.8 / camera.aspect) ** 0.75;
camera.position.copy(HOME.target).addScaledVector(HOME.offset, fit());

scene.add(new HemisphereLight('#e4eef6', '#a89a7c', 1.05));
const sun = new DirectionalLight('#fff0d8', 2.9);
const SUN_DIR = new Vector3(-0.55, 0.78, 0.42).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

// the countryside beyond the data, so the horizon is never empty
const far = new Mesh(new PlaneGeometry(24000, 24000), new MeshBasicMaterial({ color: '#b9c690', fog: true }));
far.rotation.x = -Math.PI / 2;
far.position.set(-30, -0.2, 400);
scene.add(far);

const controls = new MapControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.screenSpacePanning = false;
controls.minDistance = 25;
controls.maxDistance = 2600;
controls.maxPolarAngle = MathUtils.degToRad(82);
controls.zoomToCursor = true;
controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
controls.update();

/* ---------------------------------------------------------------- the model */
const material = new MeshLambertMaterial({ vertexColors: true });
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
gltf.load('models/fidenza.glb', (g) => {
  g.scene.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      const flat = /^(terreno|aree|strade|acqua|ferrovia)$/.test(o.name);
      o.castShadow = !flat;
      o.receiveShadow = true;
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    } else if (o.name.startsWith('poi_')) {
      const id = o.name.slice(4);
      if (!HIDDEN.has(id)) app.places.push({ id, name: o.userData.name, category: o.userData.category, pos: o.position.clone(), ...(PLACES[id] || { y: 10, text: '' }) });
    }
  });
  scene.add(g.scene);
  buildPins();
  buildList();
  app.ready = true;
  document.documentElement.dataset.ready = '1';
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 600);
  showHint();
  wake();
}, (e) => {
  const total = e.total || 3.5e6;
  loader.querySelector('.track i').style.width = `${Math.min(100, (e.loaded / total) * 100).toFixed(0)}%`;
}, () => fail('Non riesco a caricare il modello della città. Controlla la connessione e riprova.'));

/* ---------------------------------------------------------------- pins */
const pinLayer = $('#pins');
function buildPins() {
  for (const p of app.places) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin';
    el.innerHTML = `<i>${CATEGORY[p.category]?.icon || '📍'}</i><b></b>`;
    el.querySelector('b').textContent = p.name;
    el.setAttribute('aria-label', p.name);
    el.addEventListener('click', () => openCard(p));
    p.el = el;
    p.anchor = new Vector3(p.pos.x, p.y, p.pos.z);
    pinLayer.appendChild(el);
  }
}
const v = new Vector3();
/** Projects the pins; nearer and main places win, the others shrink to a dot or hide when they would overlap. */
function placePins() {
  const w = innerWidth, h = innerHeight;
  const dist = camera.position.distanceTo(controls.target);
  const shown = [];
  for (const p of app.places) {
    v.copy(p.anchor).project(camera);
    p.d = camera.position.distanceTo(p.anchor);
    p.sx = (v.x * 0.5 + 0.5) * w;
    p.sy = (-v.y * 0.5 + 0.5) * h;
    const ok = v.z < 1 && Math.abs(v.x) < 1.1 && p.sy > 80 && p.sy < h - 20 && (p.main ? p.d < 3200 : p.d < 900); // not under the top bar
    if (ok) shown.push(p); else p.el.style.display = 'none';
  }
  shown.sort((a, b) => (Number(!!b.main) - Number(!!a.main)) || a.d - b.d);
  const boxes = [];
  const hits = (r) => boxes.some((q) => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h);
  for (const p of shown) {
    const full = { x: p.sx - 14, y: p.sy - 38, w: 18 + p.name.length * 7.2, h: 28 };
    const dot = { x: p.sx - 14, y: p.sy - 38, w: 28, h: 28 };
    let mode = p.main || dist < 420 ? 'full' : 'dot';
    if (mode === 'full' && hits(full)) mode = 'dot';
    if (mode === 'dot' && hits(dot)) mode = 'none';
    if (mode === 'none') { p.el.style.display = 'none'; continue; }
    boxes.push(mode === 'full' ? full : dot);
    p.el.style.display = '';
    p.el.classList.toggle('dot', mode === 'dot');
    // a label that would run off the right edge slides back in
    const width = mode === 'full' ? full.w : dot.w;
    const x = Math.max(4, Math.min(p.sx - 14, w - width - 4));
    p.el.style.transform = `translate(${x}px, ${p.sy - 38}px)`;
    p.el.style.zIndex = String(10000 - Math.round(p.d));
  }
}

/* ---------------------------------------------------------------- sheets */
const card = $('#card'), list = $('#list');
let current = null;
function openCard(p) {
  current = p;
  list.hidden = true;
  card.querySelector('.cat').textContent = `${CATEGORY[p.category]?.icon || ''} ${CATEGORY[p.category]?.label || ''}`;
  card.querySelector('h2').textContent = p.name;
  card.querySelector('.text').textContent = p.text;
  card.hidden = false;
}
card.querySelector('.go').addEventListener('click', () => current && flyTo(current));
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { b.closest('.sheet').hidden = true; });

function buildList() {
  const ul = list.querySelector('ul');
  const sorted = [...app.places].sort((a, b) => a.name.localeCompare(b.name, 'it'));
  for (const p of sorted) {
    const li = document.createElement('li');
    li.innerHTML = '<button type="button"><span></span><span><b></b><small></small></span></button>';
    li.querySelector('span').textContent = CATEGORY[p.category]?.icon || '📍';
    li.querySelector('b').textContent = p.name;
    li.querySelector('small').textContent = CATEGORY[p.category]?.label || '';
    li.querySelector('button').addEventListener('click', () => { flyTo(p); openCard(p); });
    ul.appendChild(li);
  }
}
$('#btn-places').addEventListener('click', () => { card.hidden = true; list.hidden = !list.hidden; });
$('#btn-home').addEventListener('click', () => { card.hidden = list.hidden = true; flyTo(null); });
const topBtn = $('#btn-top');
topBtn.setAttribute('aria-pressed', 'false');
topBtn.addEventListener('click', () => {
  const on = topBtn.getAttribute('aria-pressed') !== 'true';
  topBtn.setAttribute('aria-pressed', String(on));
  const t = controls.target.clone();
  const dist = Math.max(camera.position.distanceTo(t), 500);
  const az = Math.atan2(camera.position.x - t.x, camera.position.z - t.z);
  const polar = on ? 0.02 : 0.95;
  const pos = new Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az)).multiplyScalar(on ? dist * 1.4 : dist).add(t);
  fly(t, pos);
});
$('#compass').addEventListener('click', () => {
  const t = controls.target.clone();
  const off = camera.position.clone().sub(t);
  const horiz = Math.hypot(off.x, off.z);
  fly(t, new Vector3(t.x, t.y + off.y, t.z + horiz));
});

/* ---------------------------------------------------------------- flights */
function flyTo(p) {
  if (!p) return fly(HOME.target.clone(), HOME.target.clone().addScaledVector(HOME.offset, fit()));
  const t = new Vector3(p.pos.x, 0, p.pos.z);
  const dir = camera.position.clone().sub(controls.target);
  if (p.from !== undefined) dir.set(Math.sin(MathUtils.degToRad(p.from)), 0, -Math.cos(MathUtils.degToRad(p.from)));
  dir.y = 0;
  if (dir.lengthSq() < 1) dir.set(0, 0, 1);
  dir.normalize();
  const dist = (p.category === 'nature' || p.category === 'park' ? 320 : 150) * fit();
  return fly(t, t.clone().add(dir.multiplyScalar(dist * 0.75)).setY(dist * 0.62));
}
function fly(target, position) {
  app.flying = { t: 0, from: [controls.target.clone(), camera.position.clone()], to: [target, position] };
  wake();
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/* ---------------------------------------------------------------- hint */
function showHint() {
  let seen = false;
  try { seen = localStorage.getItem('fidenza3d-hint') === '1'; } catch { /* private mode */ }
  if (seen) return;
  const hint = $('#hint');
  if (!phone) hint.textContent = 'Trascina per spostarti · tasto destro per ruotare · rotella per ingrandire';
  hint.hidden = false;
  const hide = () => { hint.hidden = true; try { localStorage.setItem('fidenza3d-hint', '1'); } catch { /* ignore */ } };
  canvas.addEventListener('pointerdown', hide, { once: true });
  setTimeout(hide, 7000);
}

/* ---------------------------------------------------------------- loop */
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  wake();
}
addEventListener('resize', resize);
resize();

controls.addEventListener('change', wake);
controls.addEventListener('start', () => { topBtn.setAttribute('aria-pressed', 'false'); app.flying = null; });

const compass = $('#compass span');
const timer = new Timer();
let lastShadow = -1;
function frame(now) {
  requestAnimationFrame(frame);
  timer.update(now);
  if (app.flying) {
    const f = app.flying;
    f.t = Math.min(1, f.t + timer.getDelta() / 1.3);
    const k = ease(f.t);
    controls.target.lerpVectors(f.from[0], f.to[0], k);
    camera.position.lerpVectors(f.from[1], f.to[1], k);
    if (f.t >= 1) app.flying = null;
    wake();
  }
  const moved = controls.update();
  if (!moved && !awake) return;
  awake = Math.max(0, awake - 1);
  // keep the view over the city
  const t = controls.target;
  const cx = MathUtils.clamp(t.x, BOUNDS.minX, BOUNDS.maxX), cz = MathUtils.clamp(t.z, BOUNDS.minZ, BOUNDS.maxZ);
  if (cx !== t.x || cz !== t.z) { camera.position.x += cx - t.x; camera.position.z += cz - t.z; t.x = cx; t.z = cz; }
  // the sun follows the view; its shadow box grows with the distance
  const dist = camera.position.distanceTo(t);
  const size = MathUtils.clamp(dist * 0.9, 160, 1100);
  if (Math.abs(size - lastShadow) > 20) {
    const c = sun.shadow.camera;
    c.left = c.bottom = -size; c.right = c.top = size; c.near = 10; c.far = 2400;
    c.updateProjectionMatrix();
    lastShadow = size;
  }
  sun.target.position.set(t.x, 0, t.z);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 1100);
  const az = Math.atan2(camera.position.x - t.x, camera.position.z - t.z);
  compass.style.transform = `rotate(${az}rad)`;
  renderer.render(scene, camera);
  if (app.ready) placePins();
}
requestAnimationFrame(frame);

Object.assign(app, { camera, controls, renderer, scene, flyTo, fly });

