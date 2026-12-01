/**
 * Fidenza 3D — shows the city built in Blender by blender/build_city.py as a
 * model to fly over: models/fidenza.glb (the centre and every place of
 * interest) first, then models/fidenza-periferia.glb. Units are metres:
 * x grows east, z grows south, y is up.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight,
  MeshLambertMaterial, MeshBasicMaterial, Mesh, PlaneGeometry, Vector3, Box3, MathUtils,
  SRGBColorSpace, NeutralToneMapping, PCFSoftShadowMap, Timer, MOUSE, TOUCH,
  GLTFLoader, MapControls, MeshoptDecoder,
} from '../vendor/three.js';
import { PLACES, CATEGORY, HIDDEN, GROUPS, KIND, hours } from './places.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#view');
const loader = $('#loader');
const BOUNDS = { minX: -1450, maxX: 1390, minZ: -600, maxZ: 1400 }; // grows when the outskirts arrive
const HOME = { target: new Vector3(-130, 0, 20), offset: new Vector3(-250, 260, 360) };
const SKY = new Color('#cfe0ea');
const phone = matchMedia('(pointer: coarse)').matches;

const app = { ready: false, outskirts: false, places: [], flying: null, group: 'vedere' };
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
scene.fog = new Fog(SKY, 1200, 7000);
const camera = new PerspectiveCamera(45, innerWidth / innerHeight, 1.5, 14000);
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
const far = new Mesh(new PlaneGeometry(40000, 40000), new MeshBasicMaterial({ color: '#b9c690', fog: true }));
far.rotation.x = -Math.PI / 2;
far.position.set(-30, -0.2, 400);
scene.add(far);

const controls = new MapControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.screenSpacePanning = false;
controls.minDistance = 25;
controls.maxDistance = 5200;
controls.maxPolarAngle = MathUtils.degToRad(82);
controls.zoomToCursor = true;
controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
controls.update();

/* ---------------------------------------------------------------- the model */
const material = new MeshLambertMaterial({ vertexColors: true });
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const FLAT = /^(terreno|aree|strade|acqua|ferrovia|insegne)(_periferia)?$/;
const status = $('#status');

function adopt(g) {
  g.scene.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      o.castShadow = !FLAT.test(o.name);
      o.receiveShadow = true;
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    } else if (o.name.startsWith('poi_')) {
      const id = o.name.slice(4);
      if (HIDDEN.has(id)) return;
      const d = o.userData;
      const words = PLACES[id] || {};
      const small = d.category === 'shop' || d.category === 'food';
      app.places.push({
        id, name: d.name, category: d.category, kind: d.kind || '', address: d.address || '', hours: d.hours || '',
        phone: d.phone || '', website: d.website || '', curated: !!d.curated, pos: o.position.clone(),
        y: words.y ?? (small ? 6 : d.category === 'district' ? 30 : 12), main: words.main || d.category === 'district',
        text: words.text || '', from: words.from,
      });
    }
  });
  scene.add(g.scene);
}

gltf.load('models/fidenza.glb', (g) => {
  adopt(g);
  buildPins();
  buildChips();
  buildList();
  app.ready = true;
  document.documentElement.dataset.ready = '1';
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 600);
  showHint();
  wake();
  loadOutskirts();
}, (e) => {
  const total = e.total || 3.5e6;
  loader.querySelector('.track i').style.width = `${Math.min(100, (e.loaded / total) * 100).toFixed(0)}%`;
}, () => fail('Non riesco a caricare il modello della città. Controlla la connessione e riprova.'));

/** The outskirts come second: the centre is already explorable while they load. */
function loadOutskirts() {
  status.textContent = 'Carico la periferia…';
  status.hidden = false;
  gltf.load('models/fidenza-periferia.glb', (g) => {
    adopt(g);
    const box = new Box3().setFromObject(g.scene);
    BOUNDS.minX = Math.min(BOUNDS.minX, box.min.x); BOUNDS.maxX = Math.max(BOUNDS.maxX, box.max.x);
    BOUNDS.minZ = Math.min(BOUNDS.minZ, box.min.z); BOUNDS.maxZ = Math.max(BOUNDS.maxZ, box.max.z);
    app.outskirts = true;
    document.documentElement.dataset.outskirts = '1';
    status.hidden = true;
    wake();
  }, (e) => {
    if (e.total) status.textContent = `Carico la periferia… ${Math.round((e.loaded / e.total) * 100)}%`;
  }, () => { status.textContent = 'Periferia non disponibile offline'; setTimeout(() => { status.hidden = true; }, 4000); });
}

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
    // shops and bars are many: from afar they appear only when their filter is on
    const range = p.main ? Math.max(3600, dist * 1.8) : p.category === 'shop' || p.category === 'food' ? (app.group === 'vedere' ? 520 : 1600) : 1000;
    const ok = inGroup(p) && v.z < 1 && Math.abs(v.x) < 1.1 && p.sy > 80 && p.sy < h - 20 && p.d < range; // not under the top bar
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

function inGroup(p, group = app.group) {
  if (p === current) return true;
  const g = GROUPS.find((x) => x.id === group);
  if (!g.cats) return true;
  return g.cats.includes(p.category) || (group === 'vedere' && p.curated);
}

/* ---------------------------------------------------------------- sheets */
const card = $('#card'), list = $('#list');
let current = null;
const label = (p) => (p.curated ? CATEGORY[p.category]?.label : KIND[p.kind] || CATEGORY[p.category]?.label) || '';
function openCard(p) {
  current = p;
  list.hidden = true;
  card.querySelector('.cat').textContent = `${CATEGORY[p.category]?.icon || '📍'} ${label(p)}`;
  card.querySelector('h2').textContent = p.name;
  const text = card.querySelector('.text');
  text.textContent = p.text;
  text.hidden = !p.text;
  const meta = card.querySelector('.meta');
  meta.replaceChildren();
  const row = (k, v) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k;
    if (v instanceof Node) dd.append(v); else dd.textContent = v;
    meta.append(dt, dd);
  };
  if (p.address) row('Indirizzo', p.address);
  if (p.hours) row('Orari', hours(p.hours));
  if (p.phone) {
    const a = document.createElement('a');
    a.href = `tel:${p.phone.replace(/[^+\d]/g, '')}`;
    a.textContent = p.phone;
    row('Telefono', a);
  }
  if (/^https?:\/\//.test(p.website)) {
    const a = document.createElement('a');
    a.href = p.website;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    row('Sito', a);
  }
  if (!p.text && !meta.childElementCount) text.hidden = false, text.textContent = 'Dati da OpenStreetMap.';
  card.hidden = false;
  wake();
}
card.querySelector('.go').addEventListener('click', () => current && flyTo(current));
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { b.closest('.sheet').hidden = true; });

const search = list.querySelector('.search');
const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function buildChips() {
  const box = list.querySelector('.chips');
  for (const g of GROUPS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${g.label} (${app.places.filter((p) => inGroup(p, g.id)).length})`;
    b.dataset.group = g.id;
    b.setAttribute('aria-pressed', String(g.id === app.group));
    b.addEventListener('click', () => setGroup(g.id));
    box.append(b);
  }
}
function setGroup(id) {
  app.group = id;
  for (const b of list.querySelectorAll('.chips button')) b.setAttribute('aria-pressed', String(b.dataset.group === id));
  buildList();
  wake();
}
function refreshChips() {
  for (const b of list.querySelectorAll('.chips button')) {
    const g = GROUPS.find((x) => x.id === b.dataset.group);
    b.textContent = `${g.label} (${app.places.filter((p) => inGroup(p, g.id)).length})`;
  }
}
function buildList() {
  const ul = list.querySelector('ul');
  const q = fold(search.value.trim());
  const found = app.places
    .filter((p) => (q ? fold(`${p.name} ${p.address} ${KIND[p.kind] || ''}`).includes(q) : inGroup(p)))
    .sort((a, b) => a.name.localeCompare(b.name, 'it'));
  list.querySelector('.count').textContent = found.length === 1 ? '1 luogo' : `${found.length} luoghi`;
  const items = found.slice(0, 150).map((p) => {
    const li = document.createElement('li');
    li.innerHTML = '<button type="button"><span></span><span><b></b><small></small></span></button>';
    li.querySelector('span').textContent = CATEGORY[p.category]?.icon || '📍';
    li.querySelector('b').textContent = p.name;
    li.querySelector('small').textContent = [label(p), p.address].filter(Boolean).join(' · ');
    li.querySelector('button').addEventListener('click', () => { flyTo(p); openCard(p); });
    return li;
  });
  ul.replaceChildren(...items);
}
search.addEventListener('input', buildList);
$('#btn-places').addEventListener('click', () => {
  card.hidden = true;
  list.hidden = !list.hidden;
  if (!list.hidden) { refreshChips(); buildList(); }
});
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
  const dist = (p.category === 'district' ? 700 : p.category === 'nature' || p.category === 'park' ? 320 : p.category === 'shop' || p.category === 'food' ? 90 : 150) * fit();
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
  // the haze follows the height, so a view of the whole town stays clear
  scene.fog.near = Math.max(1200, dist * 0.9);
  scene.fog.far = Math.max(7000, dist * 3.2);
  const size = MathUtils.clamp(dist * 0.9, 160, 1600);
  if (Math.abs(size - lastShadow) > 20) {
    const c = sun.shadow.camera;
    c.left = c.bottom = -size; c.right = c.top = size; c.near = 10; c.far = 3200;
    c.updateProjectionMatrix();
    lastShadow = size;
  }
  sun.target.position.set(t.x, 0, t.z);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 1500);
  const az = Math.atan2(camera.position.x - t.x, camera.position.z - t.z);
  compass.style.transform = `rotate(${az}rad)`;
  renderer.render(scene, camera);
  if (app.ready) placePins();
}
requestAnimationFrame(frame);

Object.assign(app, { camera, controls, renderer, scene, flyTo, fly, setGroup, openCard });

