// The battlefield: hillside, backdrop, wall, castle, lights and the two cameras.
//
// Space: 1 unit = 10 game pixels. X is screen x from the middle, Y runs up the screen from the wall top, and
// the simulation's plane is z = 0, seen exactly face on. That plane is a steep hillside, so world "up" for
// everything standing on it leans towards the camera by TILT. A shifted frustum keeps the hill undistorted
// while the top of the view still looks over the crest to the sky.
import * as THREE from '../vendor/three.js';
import { clamp, wallTopFor } from './config.js';
import { applyPalette, groundMaterial, shared, skyMaterial, slotMaterial } from './materials.js';

export const PX = 0.1;
export const TILT = Math.PI / 6;
export const UP = new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT));
const DIST = 1.25;
const CREST = 0.135;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// model, how many per 100x100 units, scale range, where: field = anywhere low, edge = sides, crest = skyline
const PLANTS = {
  royal: [['tuft', 130, 0.7, 1.2, 'field'], ['pebbles', 26, 0.5, 1, 'field'], ['rock', 5, 0.5, 0.9, 'edge'], ['bush', 9, 0.7, 1.1, 'edge'],
    ['pineA', 9, 0.7, 1.05, 'edge'], ['pineB', 8, 0.7, 1.1, 'edge'], ['ruin', 3, 0.8, 1, 'edge'], ['lamp', 4, 0.9, 1.1, 'edge'],
    ['pineA', 9, 0.6, 1, 'crest'], ['pineB', 7, 0.6, 1, 'crest']],
  neon: [['tuft', 40, 0.6, 1, 'field'], ['pebbles', 14, 0.5, 0.9, 'field'], ['rock', 5, 0.6, 1, 'edge'], ['crystalA', 7, 0.6, 1, 'edge'],
    ['crystalB', 9, 0.6, 1, 'edge'], ['palm', 9, 0.75, 1.05, 'edge'], ['obelisk', 4, 0.8, 1, 'edge'], ['palm', 6, 0.7, 1, 'crest'],
    ['crystalA', 4, 0.7, 1.1, 'crest'], ['portal', 1.5, 1, 1.2, 'crest']],
  forest: [['tuft', 130, 0.7, 1.2, 'field'], ['flower', 22, 0.6, 0.9, 'field'], ['pebbles', 18, 0.5, 1, 'field'], ['rock', 5, 0.5, 0.9, 'edge'],
    ['fern', 14, 0.6, 1, 'edge'], ['mushroom', 9, 0.6, 1.1, 'edge'], ['stump', 3, 0.8, 1, 'edge'], ['oakA', 7, 0.7, 1, 'edge'],
    ['oakB', 9, 0.7, 1.1, 'edge'], ['oakA', 9, 0.6, 1, 'crest'], ['oakB', 8, 0.7, 1.1, 'crest']],
  ocean: [['tuft', 60, 0.6, 1.1, 'field'], ['pebbles', 24, 0.5, 1, 'field'], ['starfish', 8, 0.6, 0.9, 'field'], ['rock', 5, 0.5, 0.9, 'edge'],
    ['coralA', 11, 0.7, 1.1, 'edge'], ['coralB', 7, 0.5, 0.9, 'edge'], ['kelp', 13, 0.6, 1, 'edge'], ['shell', 4, 0.7, 1, 'edge'],
    ['ruin', 3, 0.8, 1, 'edge'], ['kelp', 10, 0.6, 1, 'crest'], ['coralA', 5, 0.8, 1.2, 'crest']]
};

export function createStage(renderer, core) {
  const scene = new THREE.Scene();
  const view = { w: 390, h: 844, W: 39, H: 84.4, wallTop: 0, footY: 0, D: 100, crestY: 50 };
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = false;
  const titleCam = new THREE.PerspectiveCamera(34, 1, 1, 2500);

  // --- lights -----------------------------------------------------------------------------------
  const key = new THREE.DirectionalLight('#fff', 2.5);
  key.castShadow = true;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.06;
  key.shadow.radius = 3;
  const fill = new THREE.HemisphereLight('#88f', '#324', 1);
  fill.position.copy(UP);
  const lampA = new THREE.PointLight('#fa5', 0, 34, 1.4);
  const lampB = lampA.clone();
  scene.add(key, key.target, fill, lampA, lampB);

  // --- sky and backdrop: leans with the world, turned round for the title view --------------------
  const backdrop = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), skyMaterial());
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  const farMat = slotMaterial({ rim: 0.1 });
  const far = new THREE.Mesh(undefined, farMat);
  const near = new THREE.Mesh(undefined, farMat);
  const moon = new THREE.Mesh(undefined, slotMaterial({ rim: 0 }));
  const clouds = Array.from({ length: 5 }, () => new THREE.Mesh(undefined, slotMaterial({ rim: 0.5 })));
  backdrop.add(sky, far, near, moon, ...clouds);
  scene.add(backdrop);

  // --- hill ---------------------------------------------------------------------------------------
  const hill = new THREE.Mesh();
  hill.receiveShadow = true;
  scene.add(hill);
  const plants = new THREE.Group();
  scene.add(plants);
  const plantMat = slotMaterial({ rim: 0.25, mist: 0.85, side: THREE.DoubleSide });

  // --- wall: one group leaning with the world, deck level at its origin ---------------------------
  const wall = new THREE.Group();
  wall.rotation.x = TILT;
  scene.add(wall);
  const stoneMat = slotMaterial({ map: core.stoneColor, normalMap: core.stoneNormal, rim: 0.12, normalScale: 1.1 });
  const trimMat = slotMaterial({ rim: 0.2 });
  const c = core.castle;
  const fixed = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const gate = new THREE.Group();
  gate.add(fixed(c.gate_stone, stoneMat), fixed(c.gate_trim, trimMat));
  wall.add(gate);
  const MAX = 48;
  const many = (geometry, material, n = MAX) => {
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  };
  const segStone = many(c.wall_stone, stoneMat);
  const segTrim = many(c.wall_trim, trimMat);
  const turStone = many(c.turret_stone, stoneMat, 2);
  const turTrim = many(c.turret_trim, trimMat, 2);
  const flags = many(c.banner, trimMat, 2);
  const flames = many(core.props.flame, trimMat, 2);
  flames.castShadow = false;
  wall.add(segStone, segTrim, turStone, turTrim, flags, flames);
  const castle = new THREE.Group();
  castle.add(fixed(c.castle_stone, stoneMat), fixed(c.castle_trim, trimMat));
  castle.position.z = 30;
  castle.scale.setScalar(0.8);
  wall.add(castle);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const e = new THREE.Euler();

  let look = null;
  let models = null;
  let envTarget = null;
  let title = true;
  hill.visible = plants.visible = false;

  /** World position whose screen image is exactly pixel (sx, sy) at depth z; returns the matching scale. */
  function place(sx, sy, z, out) {
    const f = (view.D - z) / view.D;
    const x = (sx - view.w / 2) * PX;
    const y = (view.wallTop - sy) * PX;
    out.set(x * f, view.footY + (y - view.footY) * f, z);
    return f;
  }

  function layoutWall() {
    const f = place(view.w / 2, view.wallTop + 20, 8, wall.position);
    wall.scale.setScalar(f);
    const half = view.W / 2;
    let n = 0;
    for (let x = 15.5; x - 5.5 < half + 6 && n < MAX - 1; x += 11) {
      for (const side of [-1, 1]) {
        m4.makeTranslation(side * x, 0, 0);
        segStone.setMatrixAt(n, m4);
        segTrim.setMatrixAt(n, m4);
        n += 1;
      }
    }
    segStone.count = segTrim.count = n;
    const tx = Math.max(13.6, view.W * 0.36);
    [-1, 1].forEach((side, i) => {
      m4.makeTranslation(side * tx, 0, -2.2);
      turStone.setMatrixAt(i, m4);
      turTrim.setMatrixAt(i, m4);
      m4.makeTranslation(side * tx, 2.3, -2.2);
      flames.setMatrixAt(i, m4);
      m4.makeTranslation(side * (tx - 0.2), 0, 1.1).scale(s.set(0.92, 0.92, 0.92));
      flags.setMatrixAt(i, m4);
    });
    for (const mesh of [turStone, turTrim, flags, flames]) mesh.count = 2;
    for (const mesh of [segStone, segTrim, turStone, turTrim, flags, flames]) mesh.instanceMatrix.needsUpdate = true;
  }

  function layoutPlants() {
    for (const child of plants.children) child.dispose();
    plants.clear();
    if (!models) return;
    const rng = seeded(4177);
    const half = view.W / 2 + 4;
    const fieldH = view.crestY;
    const area = (half * 2 * fieldH) / 1e4;
    q.setFromEuler(e.set(TILT, 0, 0));
    const turn = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 1, 0);
    const put = (name, list) => {
      if (!models[name] || !list.length) return;
      const mesh = new THREE.InstancedMesh(models[name], plantMat, list.length);
      list.forEach(([x, y, z, k, a], i) => {
        turn.setFromAxisAngle(axis, a).premultiply(q);
        mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), turn, s.setScalar(k)));
      });
      const low = name === 'tuft' || name === 'flower' || name === 'pebbles' || name === 'starfish';
      mesh.castShadow = !low;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      plants.add(mesh);
    };
    const groups = {};
    for (const [name, density, lo, hi, zone] of PLANTS[view.theme]) {
      const list = (groups[name] ||= []);
      const edge = Math.max(5, Math.min(16, view.W * 0.14));
      let n = Math.round(density * area);
      if (zone === 'edge') n = Math.max(1, Math.round(density * ((edge * 2 * fieldH) / 1e4) * 4.2));
      if (zone === 'crest') n = Math.max(1, Math.round(density * (half / 64) * 1.6));
      for (let i = 0; i < n; i += 1) {
        const k = lo + (hi - lo) * rng();
        const a = (rng() - 0.5) * 2.4;
        if (zone === 'crest') {
          list.push([(rng() * 2 - 1) * half, fieldH + 0.5 + rng() * 2.5, -0.6 - rng() * 3, k, a]);
        } else if (zone === 'edge') {
          const side = i % 2 ? 1 : -1;
          const inset = edge * rng() ** 1.5;
          list.push([side * (half - 1.5 - inset), 4 + (fieldH - 9) * ((i + rng()) / n), 0, k * (0.72 + 0.28 * Math.min(1, view.W / 100)), a]);
        } else {
          list.push([(rng() * 2 - 1) * half, 1 + rng() * (fieldH - 2), 0, k, a * 2]);
        }
      }
    }
    for (const [name, list] of Object.entries(groups)) put(name, list);
    // the horde's camp along the skyline
    const camp = { tent: [], stakes: [], totem: [] };
    const step = 21;
    for (let i = 0, x = -half + 4; x < half; x += step, i += 1) {
      camp.tent.push([x + rng() * 6, fieldH + 1.2, -1.5, 0.72 + rng() * 0.25, (rng() - 0.5) * 0.9]);
      camp.totem.push([x + 9 + rng() * 4, fieldH + 0.2, -0.4, 0.8 + rng() * 0.2, (rng() - 0.5) * 0.6]);
      camp.stakes.push([x + 13 + rng() * 4, fieldH - 1.2, 0, 0.8, (rng() - 0.5) * 0.4]);
    }
    for (const [name, list] of Object.entries(camp)) put(name, list);
  }

  function layoutBackdrop() {
    backdrop.rotation.set(TILT, title ? Math.PI : 0, 0, 'XYZ');
    const at = look?.moonAt || [0.3, 1];
    if (title) {
      wall.updateWorldMatrix(true, false);
      backdrop.position.copy(wall.position);
      far.position.set(0, -26, -420);
      near.position.set(0, -30, -300);
      far.scale.set(1.7, 1.9, 1);
      near.scale.set(1.5, 1.5, 1);
      const portrait = view.w < view.h;
      moon.position.set(portrait ? 62 : -95, portrait ? 210 : 165, -560);
      if (view.theme === 'neon') moon.position.set(portrait ? 40 : -70, portrait ? 130 : 110, -560);
      moon.scale.setScalar(view.theme === 'neon' ? 92 : 46);
    } else {
      backdrop.position.copy(camera.position);
      const wide = Math.max(1, view.W / 95);
      far.position.set(0, -9 + 0, -330);
      near.position.set(30, -7, -250);
      far.scale.set(1.15 * wide, 1.05, 1);
      near.scale.set(1.05 * wide, 0.9, 1);
      const spread = (view.W / 2 / view.D) * 560;
      moon.position.set(at[0] * spread * 1.6, 50 * at[1], -560);
      moon.scale.setScalar(view.theme === 'neon' ? 46 : 26);
    }
    sky.material.uniforms.uSunDir.value.copy(moon.position);
    clouds.forEach((cloud, i) => {
      cloud.userData.x = (i - 2) * 120 + 30;
      cloud.position.set(cloud.userData.x, title ? 70 + ((i * 53) % 90) : 62 + ((i * 7) % 18), -480 + i * 6);
      cloud.scale.set(3.4 + (i % 3), 1.5 + (i % 2) * 0.5, 2);
    });
  }

  function layoutLights() {
    const l = look;
    key.color.set(l.key[0]);
    key.intensity = l.key[1] * (title ? 0.75 : 1);
    fill.color.set(l.fill[0]);
    fill.groundColor.set(l.fill[1]);
    fill.intensity = l.fill[2];
    const cy = title ? wall.position.y : (view.crestY + view.footY) / 2;
    key.target.position.set(0, cy, 0);
    const dir = title ? v.set(-0.7, 1.25, -0.55).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT) : v.set(0.5, 0.95, 1.25);
    key.position.copy(key.target.position).addScaledVector(dir.normalize(), 120);
    const cam = key.shadow.camera;
    const span = title ? 48 : Math.max(view.W, view.H) * 0.62;
    cam.left = -(title ? span : view.W * 0.5 + 14);
    cam.right = -cam.left;
    cam.top = title ? span : view.H * 0.56 + 6;
    cam.bottom = -cam.top;
    cam.near = 10;
    cam.far = 260;
    cam.updateProjectionMatrix();
    key.shadow.needsUpdate = true;
    lampA.color.set(l.lamp);
    lampB.color.set(l.lamp);
  }

  function aimCamera(dx = 0, dy = 0) {
    const n = 20;
    const k = (n / view.D) * 1;
    const half = view.W / 2;
    camera.position.set(0, view.footY, view.D);
    camera.matrix.makeTranslation(dx * PX, view.footY + dy * PX, view.D);
    camera.matrixWorldNeedsUpdate = true;
    camera.projectionMatrix.makePerspective(-half * k, half * k, view.H * k, 0, n, 2600);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  function aimTitle(t = 0) {
    const portrait = view.w < view.h;
    titleCam.aspect = view.w / view.h;
    titleCam.fov = portrait ? 50 : 31;
    titleCam.updateProjectionMatrix();
    wall.updateWorldMatrix(true, false);
    const sway = Math.sin(t * 0.22) * 1.1;
    const short = portrait ? clamp((800 - view.h) / 160, 0, 1) : 0;     // little room above the menu
    const eye = portrait ? v.set(-8 + sway, 3.6, -30 - 7 * short) : v.set(-13 + sway, 3.4, -38);
    titleCam.position.copy(eye).applyMatrix4(wall.matrixWorld);
    titleCam.up.copy(UP);
    // the king stands in the upper band on phones and to the right of the menu on wide screens
    const aim = portrait ? s.set(0.1, -1.2 - 4.6 * short, 0) : s.set(view.h < 620 ? 14 : 8.2, 8.2, 0);
    titleCam.lookAt(aim.applyMatrix4(wall.matrixWorld));
  }

  function buildEnvironment() {
    const env = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), sky.material);
    env.add(dome);
    const panel = (color, power, x, y, z, size) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      env.add(mesh);
    };
    panel(look.key[0], 7, 14, 26, 24, 16);
    panel(look.rim, 3, -30, 12, 4, 16);
    panel(look.lamp, 2.5, 6, -20, 20, 12);
    const gen = new THREE.PMREMGenerator(renderer);
    const next = gen.fromScene(env, 0.03, 1, 100);
    gen.dispose();
    envTarget?.dispose();
    envTarget = next;
    scene.environment = next.texture;
    scene.environmentIntensity = look.env;
  }

  function relayout() {
    aimCamera();
    layoutWall();
    hill.position.set(0, view.crestY, 0);
    shared.uMistY.value.set(title ? 1e5 : view.crestY - 9, title ? 2e5 : view.crestY + 3);
    if (!look) return;
    layoutBackdrop();
    layoutLights();
    aimTitle();
  }

  return {
    scene, view, wall, place, key,
    get camera() {
      return title ? titleCam : camera;
    },
    get title() {
      return title;
    },
    shake: aimCamera,
    resize(w, h) {
      Object.assign(view, { w, h, W: w * PX, H: h * PX, wallTop: wallTopFor(h), D: h * PX * DIST });
      view.footY = (view.wallTop - h) * PX;
      view.crestY = (view.wallTop - h * CREST) * PX;
      relayout();
      layoutPlants();
    },
    setTheme(theme, pack) {
      view.theme = theme;
      look = applyPalette(theme).look;
      models = pack.models;
      hill.geometry = models.hill;
      hill.material?.dispose?.();
      hill.material = groundMaterial(pack.color, pack.normal);
      far.geometry = models.ridgeFar;
      near.geometry = models.ridgeNear;
      moon.geometry = models.moon;
      for (const cloud of clouds) cloud.geometry = models.cloud;
      const u = sky.material.uniforms;
      u.uTop.value.set(look.sky[0]);
      u.uMid.value.set(look.sky[1]);
      u.uLow.value.set(look.sky[2]);
      u.uSun.value.set(look.sun);
      u.uStars.value = look.stars;
      buildEnvironment();
      relayout();
      layoutPlants();
    },
    setTitle(value) {
      if (title === value) return;
      title = value;
      castle.visible = title;
      hill.visible = plants.visible = !title;
      relayout();
    },
    setShadows(size) {
      key.castShadow = size > 0;
      if (size > 0 && key.shadow.mapSize.x !== size) {
        key.shadow.mapSize.set(size, size);
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
    },
    update(time, calm) {
      const flick = calm ? 1 : 0.86 + 0.1 * Math.sin(time * 11) + 0.07 * Math.sin(time * 23 + 1);
      lampA.intensity = lampB.intensity = (title ? 16 : 62) * flick;
      const z = title ? -7 : 7.6;
      lampA.position.set(8, title ? 3.5 : -4.2, z).applyMatrix4(wall.matrixWorld);
      lampB.position.set(-8, title ? 3.5 : -4.2, z).applyMatrix4(wall.matrixWorld);
      if (!calm) for (const cloud of clouds) cloud.position.x = ((cloud.userData.x + time * 1.5 + 420) % 840) - 420;
      if (title) aimTitle(calm ? 0 : time);
    },
    clampX: (x) => clamp(x, 0, view.w)
  };
}
