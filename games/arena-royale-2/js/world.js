/* Arena Royale 2 — Three.js arena, Blender props, loot, secrets and collisions */

import * as THREE from 'three';
import { G } from './state.js';
import {
  MAP_HALF, AMMO_NEED, PICKUP_DIST, PICKUP_NEED, LEG_CHANCE,
  LOOT_WEIGHTS, LOOT_PICKUPS, PICKUPS, WEAPONS, clamp, rand, rollWeapon
} from './config.js';
import { disposeObject } from './dispose.js';
import { sfx } from './audio.js';
import { showToast } from './ui.js';
import { poof } from './effects.js';
import { createProp, treeGeometry, templates } from './models.js';

const PROJ_MAT = new THREE.MeshBasicMaterial({ color: 0xffe27a });
const SUP_MAT = new THREE.MeshBasicMaterial({ color: 0xff9a3a });
PROJ_MAT.userData.shared = true;
SUP_MAT.userData.shared = true;
const ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
ringGeo.userData.shared = true;
const ringCache = new Map();
function lootRing(color, opacity = 0.55) {
  let mat = ringCache.get(color + ':' + opacity);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    mat.userData.shared = true;
    ringCache.set(color + ':' + opacity, mat);
  }
  const ring = new THREE.Mesh(ringGeo, mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  return ring;
}

let stormLineGeo = null, dangerGeo = null, targetLineGeo = null;
let stormLine = null, dangerRing = null, targetLine = null;

export function initThree(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  G.curDpr = G.targetDpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(G.curDpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  G.renderer = renderer;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1124);
  scene.fog = new THREE.Fog(0x141c3a, 95, 230);
  G.scene = scene;
  G.camera = new THREE.PerspectiveCamera(54, 1, 0.1, 800);

  scene.add(new THREE.HemisphereLight(0xd5e4ff, 0x343b55, 1.05));
  const sun = new THREE.DirectionalLight(0xffe6c0, 1.15);
  sun.position.set(40, 70, 30);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x7ab8ff, 0.35);
  rim.position.set(-45, 30, -35);
  scene.add(rim);

  const gGeo = new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2, 90, 90);
  gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  const gCol = new Float32Array(gPos.count * 3);
  const cA = new THREE.Color(0.24, 0.42, 0.26);
  const cB = new THREE.Color(0.17, 0.32, 0.24);
  const cC = new THREE.Color(0.15, 0.24, 0.23);
  const tmp = new THREE.Color();
  for (let i = 0; i < gPos.count; i++) {
    const d = Math.hypot(gPos.getX(i), gPos.getZ(i)) / MAP_HALF;
    if (d < 0.75) tmp.copy(cA).lerp(cB, d / 0.75);
    else tmp.copy(cB).lerp(cC, (d - 0.75) / 0.25);
    gCol[i * 3] = tmp.r; gCol[i * 3 + 1] = tmp.g; gCol[i * 3 + 2] = tmp.b;
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

  const wallMat = new THREE.MeshLambertMaterial({ color: 0x4a5570, flatShading: true });
  const wl = MAP_HALF + 1;
  const wb = new THREE.BoxGeometry(wl * 2, 3, 1.2);
  const ws = new THREE.BoxGeometry(1.2, 3, wl * 2);
  for (const [geo, x, z] of [[wb, 0, -wl], [wb, 0, wl], [ws, -wl, 0], [ws, wl, 0]]) {
    const m = new THREE.Mesh(geo, wallMat);
    m.position.set(x, 1.5, z);
    scene.add(m);
  }

  buildStormVisuals();

  const aimGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1)
  ]);
  G.aimLine = new THREE.Line(aimGeo, new THREE.LineBasicMaterial({ color: 0x78dcff, transparent: true, opacity: 0.75 }));
  scene.add(G.aimLine);
  resize();
}

export function resize() {
  if (!G.renderer || !G.camera) return;
  const canvas = G.renderer.domElement;
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  G.renderer.setSize(w, h, false);
  G.camera.aspect = w / h;
  G.camera.updateProjectionMatrix();
}

/* ------------------------------------------------------------------ forest */

export function buildForest() {
  if (G.forestMesh) {
    G.scene.remove(G.forestMesh);
    G.forestMesh = null;
  }
  G.trees = [];
  const variants = ['Tree_Pine_A', 'Tree_Pine_B', 'Tree_Pine_C'];
  const geos = variants.map(v => treeGeometry(v));
  const count = 900;
  if (geos.every(Boolean)) {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const perVariant = Math.ceil(count / 3) + 2;
    const meshes = variants.map((_, i) => {
      const inst = new THREE.InstancedMesh(geos[i], mat, perVariant);
      inst.count = 0;
      inst.frustumCulled = false;
      group.add(inst);
      return inst;
    });
    const counts = [0, 0, 0];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let placed = 0;
    const cell = 8.6;
    for (let gx = -MAP_HALF + 4; gx < MAP_HALF - 4; gx += cell) {
      for (let gz = -MAP_HALF + 4; gz < MAP_HALF - 4; gz += cell) {
        if (placed >= count) break;
        const x = gx + rand(-3, 3), z = gz + rand(-3, 3);
        if (Math.hypot(x, z) < 10 || Math.abs(x) > MAP_HALF - 2 || Math.abs(z) > MAP_HALF - 2) continue;
        const sc = 0.8 + Math.random() * 0.85;
        const variant = placed % 3;
        if (counts[variant] >= perVariant) continue;
        s.set(sc, sc * (0.9 + Math.random() * 0.5), sc);
        p.set(x, -0.15, z);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
        m.compose(p, q, s);
        meshes[variant].setMatrixAt(counts[variant], m);
        counts[variant]++;
        G.trees.push({ x, z, r: 0.62 * sc });
        placed++;
      }
    }
    meshes.forEach((mesh, i) => { mesh.count = counts[i]; mesh.instanceMatrix.needsUpdate = true; });
    G.scene.add(group);
    G.forestMesh = group;
    return;
  }
  // Fallback procedural forest.
  const geo = new THREE.ConeGeometry(1.3, 6, 6);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x2e6b3a, flatShading: true }), 900);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let placed = 0;
  const cell = 8.6;
  for (let gx = -MAP_HALF + 4; gx < MAP_HALF - 4; gx += cell) {
    for (let gz = -MAP_HALF + 4; gz < MAP_HALF - 4; gz += cell) {
      if (placed >= 900) break;
      const x = gx + rand(-3, 3), z = gz + rand(-3, 3);
      if (Math.hypot(x, z) < 10 || Math.abs(x) > MAP_HALF - 2 || Math.abs(z) > MAP_HALF - 2) continue;
      const sc = 0.8 + Math.random() * 0.8;
      s.set(sc, sc * (0.9 + Math.random() * 0.5), sc);
      p.set(x, 2.4 * sc, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
      m.compose(p, q, s);
      inst.setMatrixAt(placed, m);
      G.trees.push({ x, z, r: 0.7 });
      placed++;
    }
  }
  inst.count = placed;
  G.scene.add(inst);
  G.forestMesh = inst;
}

/* ------------------------------------------------------------------ obstacles */

/* Procedural stand-ins used when the Blender props pack is unavailable. */
function fallbackProp(name) {
  const g = new THREE.Group();
  const add = (geo, color, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }));
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  if (name === 'Rock_A' || name === 'Rock_B') {
    add(new THREE.DodecahedronGeometry(name === 'Rock_A' ? 1.1 : 1.25, 0), 0x6b7684, 0, 0.65, 0);
  } else if (name === 'Prop_ArenaPillar') {
    add(new THREE.CylinderGeometry(0.55, 0.65, 3.4, 8), 0x7b88a8, 0, 1.7, 0);
    add(new THREE.BoxGeometry(1.5, 0.3, 1.5), 0x4a5570, 0, 3.5, 0);
  } else if (name === 'Prop_Crate') {
    add(new THREE.BoxGeometry(1.25, 1.25, 1.25), 0xb07a3e, 0, 0.62, 0);
    add(new THREE.BoxGeometry(1.34, 0.16, 1.34), 0x6f4a22, 0, 0.62, 0);
  } else if (name === 'Prop_Barrel') {
    add(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 10), 0xd85a2a, 0, 0.52, 0);
    add(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 10), 0xffd166, 0, 0.72, 0);
  } else if (name === 'Prop_Monolith42') {
    add(new THREE.BoxGeometry(1.1, 3.2, 0.35), 0x14161c, 0, 1.6, 0);
  } else if (name === 'Prop_GoldenDuck') {
    add(new THREE.SphereGeometry(0.38, 10, 8), 0xffd166, 0, 0.32, 0);
    add(new THREE.SphereGeometry(0.24, 10, 8), 0xffd166, 0, 0.72, 0.1);
    const beak = add(new THREE.ConeGeometry(0.09, 0.22, 8), 0xff9a3a, 0, 0.7, 0.36);
    beak.rotation.x = Math.PI / 2;
  } else return null;
  g.userData.fallback = true;
  return g;
}

function propOrFallback(name) {
  return createProp(name) || fallbackProp(name);
}

export function blockedAt(x, z, minD) {
  if (Math.hypot(x, z) < minD) return true;
  for (const o of G.rocks) if (Math.hypot(x - o.x, z - o.z) < minD + (o.half || 1)) return true;
  for (const c of G.crates) if (Math.hypot(x - c.x, z - c.z) < minD + 0.8) return true;
  for (const b of G.barrels) if (Math.hypot(x - b.x, z - b.z) < minD + 0.45) return true;
  for (const t of G.trees) if (Math.hypot(x - t.x, z - t.z) < minD + t.r) return true;
  for (const s of G.secrets) if (s.id === 'monolith' && Math.hypot(x - s.x, z - s.z) < minD + 1.2) return true;
  return false;
}

function placeProp(name, count, { minCenter = 10, spacing = 4, scaleMin = 0.85, scaleMax = 1.15, half = 0.8 } = {}) {
  let placed = 0, tries = 0;
  while (placed < count && tries < 1600) {
    tries++;
    const x = rand(-MAP_HALF + 5, MAP_HALF - 5), z = rand(-MAP_HALF + 5, MAP_HALF - 5);
    if (Math.hypot(x, z) < minCenter || blockedAt(x, z, spacing)) continue;
    const grp = propOrFallback(name);
    if (!grp) return placed;
    const sc = rand(scaleMin, scaleMax);
    grp.scale.multiplyScalar(sc);
    grp.position.set(x, 0, z);
    grp.rotation.y = rand(0, Math.PI * 2);
    G.scene.add(grp);
    G.rocks.push({ grp, mesh: null, x, z, half: half * sc });
    placed++;
  }
  return placed;
}

export function buildObstacles() {
  placeProp('Rock_A', 10, { minCenter: 11, spacing: 5, scaleMin: 1.15, scaleMax: 1.9, half: 1.5 });
  placeProp('Rock_B', 9, { minCenter: 11, spacing: 5, scaleMin: 1.1, scaleMax: 1.8, half: 1.6 });
  // Arena pillars around the central plaza.
  const spots = [[24, 0], [-24, 0], [0, 24], [0, -24], [18, 18], [-18, 18], [18, -18], [-18, -18]];
  for (const [x, z] of spots) {
    const grp = propOrFallback('Prop_ArenaPillar');
    if (grp) {
      grp.scale.multiplyScalar(0.95);
      grp.position.set(x, 0, z);
      G.scene.add(grp);
      G.rocks.push({ grp, mesh: null, x, z, half: 0.8 });
    }
  }

  // Breakable crates.
  let placed = 0, tries = 0;
  while (placed < 28 && tries < 1800) {
    tries++;
    const x = rand(-MAP_HALF + 6, MAP_HALF - 6), z = rand(-MAP_HALF + 6, MAP_HALF - 6);
    if (Math.hypot(x, z) < 9 || blockedAt(x, z, 3)) continue;
    const grp = propOrFallback('Prop_Crate');
    if (!grp) break;
    const sc = rand(0.82, 1.08);
    grp.scale.multiplyScalar(sc);
    grp.position.set(x, 0, z);
    grp.rotation.y = rand(0, Math.PI * 2);
    G.scene.add(grp);
    G.crates.push({ grp, mesh: null, x, z, half: 0.72 * sc, hp: 30, maxHp: 30 });
    placed++;
  }

  // Explosive barrels.
  placed = 0; tries = 0;
  while (placed < 16 && tries < 1400) {
    tries++;
    const x = rand(-MAP_HALF + 8, MAP_HALF - 8), z = rand(-MAP_HALF + 8, MAP_HALF - 8);
    if (Math.hypot(x, z) < 12 || blockedAt(x, z, 3)) continue;
    const grp = propOrFallback('Prop_Barrel');
    if (!grp) break;
    const sc = rand(0.9, 1.15);
    grp.scale.multiplyScalar(sc);
    grp.position.set(x, 0, z);
    G.scene.add(grp);
    G.barrels.push({ grp, x, z, half: 0.45 * sc, hp: 22, exploded: false });
    placed++;
  }
}

/* ------------------------------------------------------------------ secrets */

export function spawnSecrets() {
  G.secrets = [];
  const corners = [[-108, -102], [104, -108], [-102, 108], [108, 104]];
  const c = corners[Math.floor(Math.random() * corners.length)];
  const mono = propOrFallback('Prop_Monolith42');
  if (mono) {
    mono.position.set(c[0], 0, c[1]);
    mono.rotation.y = Math.atan2(-c[0], -c[1]);
    G.scene.add(mono);
    G.secrets.push({ id: 'monolith', grp: mono, x: c[0], z: c[1], r: 2.3, found: false });
  }
  let duck = null;
  for (let i = 0; i < 80 && !duck; i++) {
    const x = rand(-MAP_HALF + 10, MAP_HALF - 10), z = rand(-MAP_HALF + 10, MAP_HALF - 10);
    if (Math.hypot(x, z) < 24 || Math.hypot(x - c[0], z - c[1]) < 18) continue;
    if (blockedAt(x, z, 2.4) || lootNear(x, z, 3)) continue;
    duck = { x, z };
  }
  if (duck) {
    const grp = propOrFallback('Prop_GoldenDuck');
    if (grp) {
      grp.scale.multiplyScalar(1.45);
      grp.position.set(duck.x, 0.05, duck.z);
      G.scene.add(grp);
      G.secrets.push({ id: 'duck', grp, x: duck.x, z: duck.z, r: 1.35, found: false });
    }
  }
}

/* ------------------------------------------------------------------ storm visuals */

function makeCircleLine(r) {
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export function buildStormVisuals() {
  if (!G.scene) return;
  if (stormLineGeo) { stormLineGeo.dispose(); dangerGeo.dispose(); targetLineGeo.dispose(); }
  for (const obj of [stormLine, dangerRing, targetLine]) if (obj) disposeObject(obj);

  stormLineGeo = makeCircleLine(G.storm.r);
  stormLine = new THREE.LineLoop(stormLineGeo, new THREE.LineBasicMaterial({ color: G.chaosParty ? 0xb7ff3c : 0xff5a45 }));
  stormLine.position.y = 0.18;
  G.scene.add(stormLine);

  const outer = Math.hypot(MAP_HALF, MAP_HALF) + 5;
  dangerGeo = new THREE.RingGeometry(G.storm.r, outer, 64);
  dangerRing = new THREE.Mesh(dangerGeo, new THREE.MeshBasicMaterial({
    color: G.chaosParty ? 0xff4fd8 : 0xff3b2a, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false
  }));
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.12;
  G.scene.add(dangerRing);

  targetLineGeo = makeCircleLine(G.storm.targetR);
  targetLine = new THREE.LineLoop(targetLineGeo, new THREE.LineBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.9 }));
  targetLine.position.y = 0.16;
  targetLine.visible = G.storm.state === 'wait';
  G.scene.add(targetLine);
}

export function setTargetLineVisible(visible) {
  if (targetLine) targetLine.visible = visible;
}

/* ------------------------------------------------------------------ loot */

function buildLootMesh(kind, weaponKey, leg) {
  const grp = new THREE.Group();
  let model = null;
  if (kind === 'weapon' && weaponKey && weaponKey !== 'fists') {
    model = createPropFromWeapon(weaponKey);
    if (model) {
      model.scale.multiplyScalar(1.45);
      model.position.y = 0.32;
      grp.add(model);
    }
  } else {
    const propName = {
      ammo: 'Prop_AmmoBox', medkit: 'Prop_Medkit', shield: 'Prop_ShieldCell',
      adrenaline: 'Prop_Adrenaline', overclock: 'Prop_Overclock', grenade: 'Prop_Grenade'
    }[kind];
    model = propName ? createProp(propName) : null;
    if (model) {
      model.scale.multiplyScalar(kind === 'ammo' ? 1.1 : 1.35);
      model.position.y = kind === 'ammo' ? 0 : 0.05;
      grp.add(model);
    }
  }
  if (!model) {
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshBasicMaterial({ color: kind === 'ammo' ? 0x7ce08a : 0xffd166 })
    );
    fallback.position.y = 0.4;
    grp.add(fallback);
  }
  let ringColor = 0x7ce08a;
  if (kind === 'weapon') ringColor = leg ? 0xffd75e : (WEAPONS[weaponKey] ? WEAPONS[weaponKey].color : 0x78dcff);
  else if (PICKUPS[kind]) ringColor = PICKUPS[kind].color;
  grp.add(lootRing(ringColor, leg ? 0.85 : 0.45));
  if (leg) grp.add(lootRing(0xffd75e, 0.85));
  return grp;
}

function createPropFromWeapon(key) {
  const template = templates.weapons && templates.weapons[key];
  if (!template) return null;
  return template.clone(true);
}

export function spawnLoot(kind, weaponKey, leg, x, z, readyT = 0, supply = false) {
  const grp = buildLootMesh(kind, weaponKey, leg);
  const baseY = kind === 'weapon' ? 0.15 : 0.05;
  grp.position.set(x, baseY, z);
  const item = {
    grp, kind, weapon: weaponKey, leg,
    pos: new THREE.Vector3(x, 0, z),
    t: rand(0, 6), readyT, prog: 0,
    need: kind === 'weapon' ? PICKUP_NEED : AMMO_NEED,
    supply, fallT: 0, baseY
  };
  if (supply) {
    // Supply drop: reinforced crate halo around the special weapon.
    const crate = createProp('Prop_SupplyCrate');
    if (crate) {
      crate.scale.multiplyScalar(0.85);
      crate.position.set(0, 0.55, -0.25);
      grp.add(crate);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), SUP_MAT);
      box.position.y = 0.6;
      grp.add(box);
    }
    grp.position.y = 55;
    G.dropActive = true;
    showToast('supplyIncoming', 2000);
    sfx(200, 0.8, 'sawtooth', 0.06);
  }
  G.loot.push(item);
  return item;
}

export function spawnPickup(kind, x, z, readyT = 0.2) {
  if (!PICKUPS[kind] || kind === 'ammo') return spawnLoot(kind, null, false, x, z, readyT);
  return spawnLoot(kind, null, false, x, z, readyT);
}

function lootNear(x, z, minD) {
  return G.loot.some(it => Math.hypot(it.pos.x - x, it.pos.z - z) < minD) ||
    G.secrets.some(s => Math.hypot(s.x - x, s.z - z) < minD);
}

function randomLootSpot(minCenter, spacing) {
  for (let i = 0; i < 120; i++) {
    const x = rand(-MAP_HALF + 8, MAP_HALF - 8), z = rand(-MAP_HALF + 8, MAP_HALF - 8);
    if (Math.hypot(x, z) < minCenter || blockedAt(x, z, spacing) || lootNear(x, z, 2.1)) continue;
    return { x, z };
  }
  return null;
}

export function spawnInitialLoot() {
  const luck = G.diff && G.diff.lootBoost ? G.diff.lootBoost : 0;
  let placed = 0, tries = 0;
  while (placed < 46 && tries < 8000) {
    tries++;
    const spot = randomLootSpot(13, 2.4);
    if (!spot) continue;
    spawnLoot('weapon', rollWeapon(LOOT_WEIGHTS), Math.random() < Math.min(0.5, LEG_CHANCE + luck * 0.05), spot.x, spot.z, 0);
    placed++;
  }
  placed = 0; tries = 0;
  while (placed < 52 && tries < 8000) {
    tries++;
    const spot = randomLootSpot(13, 2.0);
    if (!spot) continue;
    spawnLoot('ammo', null, false, spot.x, spot.z, 0);
    placed++;
  }
  const counts = { medkit: 12, shield: 10, adrenaline: 8, overclock: 6, grenade: 10 };
  for (const [kind, count] of Object.entries(counts)) {
    let n = 0; tries = 0;
    while (n < count && tries < 5000) {
      tries++;
      const spot = randomLootSpot(14, 1.9);
      if (!spot) continue;
      spawnLoot(kind, null, false, spot.x, spot.z, 0.15);
      n++;
    }
  }
}

export function dropWeaponAt(entity, x, z) {
  if (!entity.gunWeapon || entity.gunWeapon === 'fists') return;
  spawnLoot('weapon', entity.gunWeapon, entity.gunLeg, x + rand(-1.6, 1.6), z + rand(-1.6, 1.6), 1.2);
}

export function startSupplyDrop() {
  const spot = randomLootSpot(18, 3) || { x: 0, z: 0 };
  const w = ['minigun', 'bazooka', 'quadzooka', 'plasma', 'launcher'][Math.floor(Math.random() * 5)];
  spawnLoot('weapon', w, true, spot.x, spot.z, 2.2, true);
}

export function removeLoot(item) {
  const i = G.loot.indexOf(item);
  if (i >= 0) G.loot.splice(i, 1);
  if (item.grp && item.grp.parent) item.grp.parent.remove(item.grp);
  if (item.supply) G.dropActive = false;
}

/* ------------------------------------------------------------------ collision */

export function circleBlocked(x, z, r) {
  for (const o of G.rocks) {
    const dx = Math.max(Math.abs(x - o.x) - o.half, 0);
    const dz = Math.max(Math.abs(z - o.z) - o.half, 0);
    if (dx * dx + dz * dz < r * r) return o;
  }
  for (const c of G.crates) {
    const dx = Math.max(Math.abs(x - c.x) - c.half, 0);
    const dz = Math.max(Math.abs(z - c.z) - c.half, 0);
    if (dx * dx + dz * dz < r * r) return c;
  }
  for (const b of G.barrels) {
    const dx = Math.max(Math.abs(x - b.x) - b.half, 0);
    const dz = Math.max(Math.abs(z - b.z) - b.half, 0);
    if (dx * dx + dz * dz < r * r) return b;
  }
  for (const t of G.trees) {
    if ((x - t.x) ** 2 + (z - t.z) ** 2 < (r + t.r) ** 2) return t;
  }
  for (const s of G.secrets) {
    if (s.id === 'monolith' && !s.found) {
      const dx = Math.max(Math.abs(x - s.x) - 0.6, 0);
      const dz = Math.max(Math.abs(z - s.z) - 0.6, 0);
      if (dx * dx + dz * dz < r * r) return { x: s.x, z: s.z, half: 0.6, secret: s };
    }
  }
  return null;
}

export function resolveEntity(e, r) {
  const hit = circleBlocked(e.pos.x, e.pos.z, r);
  if (hit) {
    if (hit.half !== undefined) {
      const px = clamp(e.pos.x, hit.x - hit.half, hit.x + hit.half);
      const pz = clamp(e.pos.z, hit.z - hit.half, hit.z + hit.half);
      const dx = e.pos.x - px, dz = e.pos.z - pz;
      if (Math.abs(dx) > Math.abs(dz)) e.pos.x = px + (dx >= 0 ? r : -r);
      else e.pos.z = pz + (dz >= 0 ? r : -r);
    } else {
      const dx = e.pos.x - hit.x, dz = e.pos.z - hit.z;
      const d = Math.hypot(dx, dz) || 1;
      e.pos.x = hit.x + (dx / d) * (r + hit.r);
      e.pos.z = hit.z + (dz / d) * (r + hit.r);
    }
  }
  e.pos.x = clamp(e.pos.x, -MAP_HALF + 0.6, MAP_HALF - 0.6);
  e.pos.z = clamp(e.pos.z, -MAP_HALF + 0.6, MAP_HALF - 0.6);
}

export function inStorm(p) {
  return Math.hypot(p.x - G.storm.cx, p.z - G.storm.cz) > G.storm.r;
}

function segmentHitsBox(ax, az, bx, bz, cx, cz, half, pad = 0) {
  const minX = cx - half - pad, maxX = cx + half + pad;
  const minZ = cz - half - pad, maxZ = cz + half + pad;
  const dx = bx - ax, dz = bz - az;
  let t0 = 0, t1 = 1;
  if (Math.abs(dx) < 1e-9) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let a = (minX - ax) / dx, b = (maxX - ax) / dx;
    if (a > b) { const tmp = a; a = b; b = tmp; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-9) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let a = (minZ - az) / dz, b = (maxZ - az) / dz;
    if (a > b) { const tmp = a; a = b; b = tmp; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return t0 <= t1;
}

export function hasLineOfSight(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const dist = Math.hypot(dx, dz) || 1;
  const trim = Math.min(0.35, dist * 0.2) / dist;
  const sx = ax + dx * trim, sz = az + dz * trim;
  const ex = bx - dx * trim, ez = bz - dz * trim;
  for (const o of G.rocks) if (segmentHitsBox(sx, sz, ex, ez, o.x, o.z, o.half, 0.25)) return false;
  for (const c of G.crates) if (segmentHitsBox(sx, sz, ex, ez, c.x, c.z, c.half, 0.2)) return false;
  for (const b of G.barrels) if (!b.exploded && segmentHitsBox(sx, sz, ex, ez, b.x, b.z, b.half, 0.12)) return false;
  const ldx = ex - sx, ldz = ez - sz;
  const len2 = ldx * ldx + ldz * ldz || 1;
  for (const t of G.trees) {
    const r = t.r + 0.22;
    let u = ((t.x - sx) * ldx + (t.z - sz) * ldz) / len2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = sx + ldx * u, pz = sz + ldz * u;
    if ((t.x - px) ** 2 + (t.z - pz) ** 2 < r * r) return false;
  }
  return true;
}

export { PROJ_MAT };
