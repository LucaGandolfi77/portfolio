/* Loads the Blender models (models/bird.glb, models/props.glb) and falls back to procedural shapes if they are missing or broken,
 * so the game always starts. `?glb=0` in the URL forces the fallback (used by the tests and for comparison).
 * Contract with blender/make_*.py: node names, vertex colours (COLOR_0) carrying the baked light, materials 'Base' (lit) and 'Glow' (unlit). */
import * as THREE from './three.js';
import { GLTFLoader } from '../../../games/_vendor/three-addons/GLTFLoader.js';
import { mergeGeometries } from '../../../games/_vendor/three-addons/BufferGeometryUtils.js';

export const PROP_NAMES = ['pine', 'tree_round', 'tree_autumn', 'bush', 'rock_a', 'rock_b', 'rock_c', 'cloud_a', 'cloud_b', 'cloud_c', 'ring',
  'windmill', 'windmill_blades', 'lighthouse', 'hut', 'balloon', 'sailboat'];

export const mats = {
  base: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glowDim: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb8a070 }),
  bird: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a2a14 }),   // a little self-light so the hero never goes dark against the sun
};

const load = (url, ms = 9000) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout ' + url)), ms);
  new GLTFLoader().load(url, (g) => { clearTimeout(t); resolve(g); }, undefined, (e) => { clearTimeout(t); reject(e); });
});

function retarget(root, base = mats.base) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const glow = o.material && o.material.name === 'Glow';
    o.material = glow ? mats.glow : base;
    if (!o.geometry.attributes.color) throw new Error('no vertex colours on ' + o.name);
  });
}

async function glbBird(url) {
  const g = await load(url);
  retarget(g.scene, mats.bird);
  const group = g.scene.getObjectByName('Bird');
  const wingL = g.scene.getObjectByName('WingL'), wingR = g.scene.getObjectByName('WingR'), tail = g.scene.getObjectByName('Tail');
  if (!group || !wingL || !wingR) throw new Error('bird nodes missing');
  group.parent && group.parent.remove(group);
  return { group, wingL, wingR, tail, source: 'glb' };
}

async function glbProps(url) {
  const g = await load(url);
  retarget(g.scene);
  const out = {};
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (o.isMesh && PROP_NAMES.includes(o.name)) out[o.name] = { geometry: o.geometry, position: o.position.clone(), source: 'glb' };
  });
  for (const n of ['pine', 'tree_round', 'rock_a', 'cloud_a', 'ring']) if (!out[n]) throw new Error('prop missing: ' + n);
  return out;
}

/* ---------- procedural fallbacks (the 0.1.0 look, a little nicer) ---------- */
function paint(geo, hex, hexTop) {
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  geo.computeBoundingBox();
  const lo = geo.boundingBox.min.y, hi = geo.boundingBox.max.y, a = new THREE.Color(hex), b = new THREE.Color(hexTop || hex), t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    t.copy(a).lerp(b, hi === lo ? 0 : (pos.getY(i) - lo) / (hi - lo));
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
const at = (geo, x, y, z) => geo.translate(x, y, z);
const merge = (list) => { for (const g of list) { g.deleteAttribute('uv'); if (g.index) { /* keep */ } } return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))); };

function proceduralProps() {
  const P = {};
  const add = (n, geo) => { P[n] = { geometry: geo, position: new THREE.Vector3(), source: 'procedural' }; };
  add('pine', merge([paint(at(new THREE.CylinderGeometry(0.3, 0.4, 1.5, 6), 0, 0.75, 0), 0x6b4a32),
    paint(at(new THREE.ConeGeometry(2.1, 3.2, 8), 0, 2.5, 0), 0x245c35, 0x3f8a4a), paint(at(new THREE.ConeGeometry(1.5, 2.8, 8), 0, 4.2, 0), 0x2a6a3b, 0x4a9a55)]));
  const round = (n, a, b) => add(n, merge([paint(at(new THREE.CylinderGeometry(0.3, 0.4, 2.4, 6), 0, 1.2, 0), 0x6b4a32), paint(at(new THREE.IcosahedronGeometry(1.9, 0), 0, 3.9, 0), a, b)]));
  round('tree_round', 0x3a7a34, 0x86c453); round('tree_autumn', 0xc4561f, 0xf2b04a);
  add('bush', paint(at(new THREE.IcosahedronGeometry(1.1, 0), 0, 0.6, 0), 0x2f6c30, 0x6fb04a));
  for (const n of ['rock_a', 'rock_b', 'rock_c']) add(n, paint(at(new THREE.DodecahedronGeometry(1.4, 0), 0, 0.7, 0), 0x6d675f, 0xa8a094));
  for (const [n, k] of [['cloud_a', 3], ['cloud_b', 4], ['cloud_c', 2]]) {
    const parts = []; for (let i = 0; i < k; i++) { const s = new THREE.IcosahedronGeometry(7 + i, 1); s.scale(1, 0.55, 0.8); parts.push(paint(at(s, (i - k / 2) * 8, 3, (i % 2) * 3), 0xdccfd0, 0xffffff)); }
    add(n, merge(parts));
  }
  add('ring', paint(new THREE.TorusGeometry(2.2, 0.3, 8, 24), 0xffb52e, 0xffe27a));
  return P;
}

function proceduralBird() {
  const group = new THREE.Group();
  const part = (geo, hex, x, y, z, sx = 1, sy = 1, sz = 1) => { paint(geo, hex); const m = new THREE.Mesh(geo, mats.bird); m.position.set(x, y, z); m.scale.set(sx, sy, sz); group.add(m); return m; };
  part(new THREE.SphereGeometry(1, 10, 8), 0xff9f5a, 0, 0, 0, 1, 0.72, 1.5);
  part(new THREE.SphereGeometry(0.72, 8, 6), 0xfff3da, 0, -0.28, 0.35, 1, 0.55, 1.25);
  part(new THREE.SphereGeometry(0.55, 8, 6), 0xff9f5a, 0, 0.6, 1.05);
  const beak = part(new THREE.ConeGeometry(0.2, 0.75, 6), 0xf7b32b, 0, 0.52, 1.62); beak.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.1, 6, 5), 0x2e2118, 0.28 * s, 0.74, 1.32);
  const wing = (s) => {
    const pivot = new THREE.Group(); pivot.position.set(0.9 * s, 0.06, 0.12);
    const geo = paint(new THREE.BoxGeometry(2.3, 0.14, 1.1), 0x7a4a2e, 0xd49a62); geo.translate(1.15 * s, 0, -0.2);
    pivot.add(new THREE.Mesh(geo, mats.bird)); group.add(pivot); return pivot;
  };
  const wingL = wing(-1), wingR = wing(1);
  const tail = part(new THREE.ConeGeometry(0.55, 1.4, 4), 0x7a4a2e, 0, 0.1, -1.75, 0.8, 1, 0.7); tail.rotation.x = -Math.PI / 2;
  return { group, wingL, wingR, tail, source: 'procedural' };
}

export async function loadModels(base = './models/', { forceFallback = false } = {}) {
  const res = { bird: null, props: null, source: 'glb', errors: [] };
  if (!forceFallback) {
    try { res.bird = await glbBird(base + 'bird.glb'); } catch (e) { res.errors.push(String(e && e.message || e)); }
    try { res.props = await glbProps(base + 'props.glb'); } catch (e) { res.errors.push(String(e && e.message || e)); }
  }
  if (!res.bird) res.bird = proceduralBird();
  if (!res.props) res.props = proceduralProps();
  res.source = res.bird.source === 'glb' && res.props.ring.source === 'glb' ? 'glb' : res.bird.source === 'glb' || res.props.ring.source === 'glb' ? 'mixed' : 'procedural';
  return res;
}
