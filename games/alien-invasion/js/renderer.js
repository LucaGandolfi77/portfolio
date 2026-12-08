import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { BIOPOD_POS, getChapter } from './world_map.js';

const BG = 0x2b2a5c;          // dusky violet space
const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Soft low poly look: flat shaded Lambert materials, no bloom/glow, warm directional light.
function toLambert(root) {
  const cache = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.material;
    let m = cache.get(src);
    if (!m) {
      const transparent = src.transparent || src.opacity < 1;
      m = new THREE.MeshLambertMaterial({
        color: src.color.clone(),
        emissive: src.emissive ? src.emissive.clone() : new THREE.Color(0),
        emissiveIntensity: src.emissiveIntensity ?? 1,
        transparent,
        opacity: src.opacity,
        depthWrite: !transparent
      });
      cache.set(src, m);
    }
    o.material = m;
  });
}

function makeStarfield(minX, maxX) {
  const geo = new THREE.TetrahedronGeometry(0.22, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0xfff1c9 });
  const count = 140;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < count; i++) {
    e.set(rnd() * 6, rnd() * 6, rnd() * 6);
    q.setFromEuler(e);
    const sc = 0.5 + rnd() * 1.3;
    m.compose(
      new THREE.Vector3(minX - 50 + rnd() * (maxX - minX + 100), -6 - rnd() * 24, (rnd() - 0.5) * 120),
      q,
      new THREE.Vector3(sc, sc, sc)
    );
    inst.setMatrixAt(i, m);
  }
  return inst;
}

function lowPolyBody(radius, color, detail = 1) {
  return new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius, detail),
    new THREE.MeshLambertMaterial({ color, flatShading: true })
  );
}

// Planets, asteroids and puffy clouds floating below/around the station (few polygons, flat colours).
function makeSpaceScenery(minX, maxX) {
  const g = new THREE.Group();
  const planets = [
    { x: minX - 26, z: -34, y: -22, r: 12, c: 0xff9a76, ring: 0xffe0a8 },
    { x: (minX + maxX) * 0.5 + 10, z: 52, y: -34, r: 16, c: 0x7fd6c4, ring: 0xfff0c8 },
    { x: maxX + 30, z: -30, y: -26, r: 10, c: 0xc79bff, ring: null },
    { x: (minX + maxX) * 0.25, z: -60, y: -40, r: 18, c: 0xffc86b, ring: 0xff9a76 }
  ];
  for (const p of planets) {
    const body = lowPolyBody(p.r, p.c, 1);
    body.position.set(p.x, p.y, p.z);
    g.add(body);
    if (p.ring) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.r * 1.55, p.r * 0.06, 3, 14),
        new THREE.MeshLambertMaterial({ color: p.ring, flatShading: true })
      );
      ring.rotation.x = Math.PI / 2 + 0.35;
      ring.position.copy(body.position);
      g.add(ring);
    }
  }
  const rockMat = new THREE.MeshLambertMaterial({ color: 0xb59ad6, flatShading: true });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 34; i++) {
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const side = rnd() < 0.5 ? -1 : 1;
    rock.position.set(minX - 20 + rnd() * (maxX - minX + 40), -4 - rnd() * 14, side * (24 + rnd() * 30));
    const sc = 0.7 + rnd() * 2.6;
    rock.scale.set(sc, sc * (0.6 + rnd() * 0.5), sc * (0.8 + rnd() * 0.4));
    rock.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    g.add(rock);
  }
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xfff3ef, flatShading: true });
  const puff = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(puff, cloudMat);
      m.position.set(k * 1.7 - 2.5, (k % 2) * 0.5, (rnd() - 0.5) * 1.2);
      m.scale.setScalar(1.3 + rnd() * 0.9);
      cloud.add(m);
    }
    const side = i % 2 ? 1 : -1;
    cloud.position.set(minX + (i / 9) * (maxX - minX), -8 - rnd() * 4, side * (27 + rnd() * 10));
    cloud.scale.setScalar(1.2 + rnd());
    g.add(cloud);
  }
  g.add(makeStarfield(minX, maxX));
  return g;
}

function makeFloorTexture(base, alt) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  x.fillStyle = hex(base); x.fillRect(0, 0, 64, 64);
  x.fillStyle = hex(alt); x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function createRenderer(canvas, initialChapterId = 1) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  let pixelRatio = maxPixelRatio;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 55, 150);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 200);
  camera.position.set(0, 15, 12);

  // Warm sky / cool ground fill + one soft directional "sun"
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x8a7cc8, 1.55));
  const dir = new THREE.DirectionalLight(0xffe9c8, 1.35);
  dir.position.set(-14, 24, 16);
  scene.add(dir);

  const loader = new GLTFLoader();
  const [alienGltf, humansGltf, propsGltf] = await Promise.all([
    loader.loadAsync('./models/alien.glb'),
    loader.loadAsync('./models/humans.glb'),
    loader.loadAsync('./models/props.glb')
  ]);

  [alienGltf, humansGltf, propsGltf].forEach((g) => toLambert(g.scene));

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Soft blob shadow shared by every character (cheap, readable on any floor)
  const shadowGeo = new THREE.CircleGeometry(1, 8);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1d1840, transparent: true, opacity: 0.28, depthWrite: false });
  function makeShadow(r) {
    const m = new THREE.Mesh(shadowGeo, shadowMat);
    m.scale.setScalar(r);
    m.position.y = 0.03;
    return m;
  }

  const podSrc = propsGltf.scene.getObjectByName('BioPod');
  const bioPod = podSrc.clone();
  bioPod.position.set(BIOPOD_POS.x, 0, BIOPOD_POS.z);
  scene.add(bioPod);
  const podRing = bioPod.getObjectByName('PodRing');
  const podCore = bioPod.getObjectByName('PodCore');

  const gateMeshes = new Map();
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });

  function buildWorld(chapter) {
    while (worldGroup.children.length > 0) {
      worldGroup.remove(worldGroup.children[0]);
    }
    gateMeshes.clear();

    const b = chapter.bounds;
    const width = b.maxX - b.minX + 12;
    const depth = b.maxZ - b.minZ + 12;
    const cx = (b.minX + b.maxX) / 2;

    // Floating platform: checker top + faceted slab underneath
    const tex = makeFloorTexture(chapter.floorColor, chapter.gridColor);
    tex.repeat.set(width / 4, depth / 4);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshLambertMaterial({ map: tex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, 0);
    worldGroup.add(floor);

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.2, 1.6, depth + 1.2),
      new THREE.MeshLambertMaterial({ color: chapter.accentColor, flatShading: true })
    );
    slab.position.set(cx, -0.85, 0);
    worldGroup.add(slab);
    const keel = new THREE.Mesh(
      new THREE.CylinderGeometry(depth * 0.5, depth * 0.12, 5, 6),
      new THREE.MeshLambertMaterial({ color: chapter.accentColor, flatShading: true })
    );
    keel.rotation.z = Math.PI;
    keel.scale.x = width / depth * 0.9;
    keel.position.set(cx, -3.8, 0);
    worldGroup.add(keel);

    worldGroup.add(makeSpaceScenery(b.minX, b.maxX));

    const colors = [0xffd86b, 0xff8fb1, 0x8fe3ff];
    chapter.sectors.forEach((sec, idx) => {
      const sw = sec.maxX - sec.minX;
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(sw - 1, 0.45),
        new THREE.MeshBasicMaterial({ color: colors[idx % colors.length], transparent: true, opacity: 0.75 })
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set((sec.minX + sec.maxX) / 2, 0.02, -b.maxZ + 0.5);
      worldGroup.add(strip);
    });

    for (const ob of chapter.obstacles) {
      const src = propsGltf.scene.getObjectByName(ob.type);
      if (!src) continue;
      const mesh = src.clone();
      mesh.position.set(ob.x, 0, ob.z);
      if (ob.hz > 2) mesh.scale.set(1.1, 1.0, ob.hz / 0.7);
      worldGroup.add(mesh);
    }

    for (const g of chapter.gates) {
      const postSrc = propsGltf.scene.getObjectByName('GatePost');
      const p1 = postSrc.clone(); p1.position.set(g.x, 0, -4.5); worldGroup.add(p1);
      const p2 = postSrc.clone(); p2.position.set(g.x, 0, 4.5); worldGroup.add(p2);
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 2.0), beamMat.clone());
      beam.position.set(g.x, 1.2, 0);
      beam.rotation.y = Math.PI / 2;
      worldGroup.add(beam);
      gateMeshes.set(g.id, beam);
    }
  }

  buildWorld(getChapter(initialChapterId));

  // Player Alien
  const alien = alienGltf.scene.getObjectByName('AlienRoot').clone();
  scene.add(alien);
  alien.add(makeShadow(0.95));
  const alienParts = {
    bioSac: alien.getObjectByName('BioSac'),
    jawL: alien.getObjectByName('Jaw_L'),
    jawR: alien.getObjectByName('Jaw_R'),
    spinesT2: alien.getObjectByName('Spines_T2'),
    spinesT3: alien.getObjectByName('Spines_T3'),
    legs: ['L0', 'L1', 'L2', 'R0', 'R1', 'R2'].map((k) => alien.getObjectByName(`Leg_${k}`))
  };

  // Shield Bubble
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15, 1),
    new THREE.MeshLambertMaterial({ color: 0x7cc8ff, emissive: 0x2a5a8a, transparent: true, opacity: 0.38, flatShading: true, depthWrite: false })
  );
  shieldMesh.position.y = 0.65;
  shieldMesh.visible = false;
  alien.add(shieldMesh);

  // Attack Radius Ring
  const ringGeo = new THREE.RingGeometry(0.955, 1.0, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const radiusRing = new THREE.Mesh(ringGeo, ringMat);
  radiusRing.position.y = 0.05;
  scene.add(radiusRing);

  const droneMesh = alienGltf.scene.getObjectByName('DroneRoot').clone();
  droneMesh.add(makeShadow(0.35));
  droneMesh.visible = false;
  scene.add(droneMesh);

  const enemyTemplates = {
    Scientist: humansGltf.scene.getObjectByName('Scientist'),
    Guard: humansGltf.scene.getObjectByName('Guard'),
    Hazmat: humansGltf.scene.getObjectByName('Hazmat'),
    EliteSniper: humansGltf.scene.getObjectByName('EliteSniper'),
    BossMech: humansGltf.scene.getObjectByName('BossMech'),
    CryoWarden: humansGltf.scene.getObjectByName('BossMech'),
    OmegaSentinel: humansGltf.scene.getObjectByName('BossMech')
  };

  const enemyMeshes = new Map();
  const pickupMeshes = new Map();
  const powerupMeshes = new Map();
  const meatTemplate = propsGltf.scene.getObjectByName('MeatPickup');
  const dnaTemplate = propsGltf.scene.getObjectByName('DnaPickup');

  const projGroup = new THREE.Group();
  scene.add(projGroup);
  // Candy-coloured faceted shots: coral = crew, sunny orange = boss (also different size)
  const projGeo = new THREE.IcosahedronGeometry(0.21, 0);
  const projMat = new THREE.MeshLambertMaterial({ color: 0xff5a6e, emissive: 0x8a1630, flatShading: true });
  const bossProjMat = new THREE.MeshLambertMaterial({ color: 0xffa21f, emissive: 0x8a4a00, flatShading: true });

  const tentacleGroup = new THREE.Group();
  scene.add(tentacleGroup);
  const segGeo = new THREE.IcosahedronGeometry(0.13, 0);
  const segMat = new THREE.MeshLambertMaterial({ color: 0x62d6b0, emissive: 0x1f6a55, flatShading: true });
  const tentaclePool = [];
  for (let i = 0; i < 8; i++) {
    const segs = [];
    for (let j = 0; j < 9; j++) {
      const m = new THREE.Mesh(segGeo, segMat);
      m.visible = false;
      tentacleGroup.add(m);
      segs.push(m);
    }
    tentaclePool.push(segs);
  }

  // Burst = polygon shards (no glow). Materials are cached per colour; count capped for phones.
  const particles = [];
  const MAX_PARTICLES = 90;
  let particleScale = REDUCED_MOTION ? 0.4 : 1;
  const partGeo = new THREE.TetrahedronGeometry(0.2, 0);
  const shardMats = new Map();
  function shardMat(color) {
    let m = shardMats.get(color);
    if (!m) { m = new THREE.MeshLambertMaterial({ color, flatShading: true }); shardMats.set(color, m); }
    return m;
  }
  const SOFT = { 0x00ff9d: 0x62d6b0, 0x00e5ff: 0x7cc8ff, 0xffaa00: 0xffc233, 0xff3b6b: 0xff6f91 };

  function spawnBurst(x, z, color = 0x62d6b0, count = 10) {
    color = SOFT[color] || color;
    const n = Math.max(2, Math.round(count * particleScale));
    for (let i = 0; i < n; i++) {
      if (particles.length >= MAX_PARTICLES) {
        const old = particles.shift();
        scene.remove(old.mesh);
      }
      const m = new THREE.Mesh(partGeo, shardMat(i % 3 === 0 ? 0xfff3d6 : color));
      m.position.set(x, 0.7, z);
      m.scale.setScalar(0.6 + Math.random() * 0.9);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      scene.add(m);
      particles.push({
        mesh: m, base: m.scale.x, vx: Math.cos(ang) * spd, vy: 2.5 + Math.random() * 3, vz: Math.sin(ang) * spd,
        sx: (Math.random() - 0.5) * 12, sy: (Math.random() - 0.5) * 12, life: 0.55
      });
    }
  }

  let walkPhase = 0;
  let shake = 0;

  function triggerShake(amount = 0.3) {
    shake = Math.max(shake, amount);
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  function projectToScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  // Adaptive quality: if frames stay slow, drop the pixel ratio (and burst size) step by step.
  let slowTime = 0;
  function adapt(dt) {
    if (dt > 0.032) slowTime += dt; else slowTime = Math.max(0, slowTime - dt * 0.5);
    if (slowTime > 2 && pixelRatio > 0.8) {
      pixelRatio = Math.max(0.8, pixelRatio - 0.25);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      particleScale = Math.max(0.3, particleScale * 0.7);
      slowTime = 0;
    }
  }

  function render(sim, dt) {
    adapt(dt);
    const p = sim.player;
    const st = sim.stats;

    if (podRing && !REDUCED_MOTION) podRing.rotation.z += dt * 0.9;
    if (podCore) {
      podCore.position.y = 2.1 + Math.sin(sim.time * 2.5) * 0.14;
      podCore.rotation.y += dt * 1.2;
    }

    for (const g of sim.chapter.gates) {
      const beam = gateMeshes.get(g.id);
      if (beam) beam.visible = sim.save.level < g.unlockLevel;
    }

    alien.position.set(p.x, 0, p.z);
    alien.rotation.y = p.yaw;
    alien.scale.setScalar(st.scale);

    shieldMesh.visible = sim.activePowerups.shield > 0;
    if (!REDUCED_MOTION) shieldMesh.rotation.y += dt * 2.0;

    if (alienParts.spinesT2) alienParts.spinesT2.visible = st.evo.tier >= 2;
    if (alienParts.spinesT3) alienParts.spinesT3.visible = st.evo.tier >= 3;

    const cargoRatio = Math.min(1, p.cargoCount / Math.max(1, st.capacity));
    if (alienParts.bioSac) {
      const sacScale = 0.85 + cargoRatio * 0.65 + Math.sin(sim.time * 5) * 0.04;
      alienParts.bioSac.scale.setScalar(sacScale);
    }

    const speedMag = Math.hypot(p.vx, p.vz);
    if (speedMag > 0.3) walkPhase += dt * speedMag * 2.4;
    alienParts.legs.forEach((leg, idx) => {
      if (!leg) return;
      const offset = (idx % 2 === 0 ? 0 : Math.PI) + (idx >= 3 ? Math.PI : 0);
      const swing = speedMag > 0.3 ? Math.sin(walkPhase + offset) * 0.28 : Math.sin(sim.time * 2 + idx) * 0.04;
      leg.rotation.y = swing;
    });

    const snap = sim.tethers.length > 0 ? Math.abs(Math.sin(sim.time * 16)) * 0.38 : 0.05;
    if (alienParts.jawL) alienParts.jawL.rotation.y = -snap;
    if (alienParts.jawR) alienParts.jawR.rotation.y = snap;

    const effRadius = st.radius + (sim.activePowerups.magnet > 0 ? 4.0 : 0);
    radiusRing.position.set(p.x, 0.06, p.z);
    radiusRing.scale.setScalar(effRadius);
    ringMat.color.setHex(sim.activePowerups.frenzy > 0 ? 0xff6f91 : st.ringColor);
    segMat.color.setHex(sim.activePowerups.frenzy > 0 ? 0xff6f91 : st.ringColor);
    ringMat.opacity = 0.5 + (REDUCED_MOTION ? 0 : Math.sin(sim.time * 3.2) * 0.08) + (sim.tethers.length > 0 ? 0.14 : 0);

    droneMesh.visible = st.droneLevel > 0;
    if (droneMesh.visible) {
      droneMesh.position.set(sim.drone.x, Math.sin(sim.time * 4) * 0.18, sim.drone.z);
      droneMesh.rotation.y += dt * 3;
    }

    // Sync Enemies
    const activeIds = new Set();
    for (const e of sim.enemies) {
      activeIds.add(e.id);
      let entry = enemyMeshes.get(e.id);
      if (!entry) {
        const mesh = enemyTemplates[e.kind].clone();
        if (e.kind === 'CryoWarden') mesh.scale.setScalar(1.15);
        if (e.kind === 'OmegaSentinel') mesh.scale.setScalar(1.3);
        scene.add(mesh);
        const boss = e.kind === 'BossMech' || e.kind === 'CryoWarden' || e.kind === 'OmegaSentinel';
        mesh.add(makeShadow(boss ? 1.5 : 0.62));
        const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x3b2a5c }));
        const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.09), new THREE.MeshBasicMaterial({ color: 0xff6f91 }));
        hpFill.position.z = 0.01;
        const barGroup = new THREE.Group();
        barGroup.add(hpBg, hpFill);
        barGroup.position.y = (e.kind === 'BossMech' || e.kind === 'CryoWarden' || e.kind === 'OmegaSentinel') ? 3.1 : 1.95;
        mesh.add(barGroup);
        entry = { mesh, barGroup, hpFill };
        enemyMeshes.set(e.id, entry);
      }
      entry.mesh.position.set(e.x, 0, e.z);
      entry.mesh.rotation.y = e.yaw;
      const ratio = Math.max(0.01, e.hp / e.maxHp);
      entry.barGroup.visible = ratio < 0.99;
      entry.barGroup.quaternion.copy(camera.quaternion);
      entry.hpFill.scale.x = ratio;
      entry.hpFill.position.x = -(1 - ratio) * 0.52;
    }
    for (const [id, entry] of enemyMeshes) {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh);
        enemyMeshes.delete(id);
      }
    }

    // Sync Pickups
    const pkIds = new Set();
    for (const pk of sim.pickups) {
      pkIds.add(pk.id);
      let m = pickupMeshes.get(pk.id);
      if (!m) {
        m = (pk.dna > 0 ? dnaTemplate : meatTemplate).clone();
        scene.add(m);
        pickupMeshes.set(pk.id, m);
      }
      m.position.set(pk.x, Math.sin(sim.time * 4 + pk.id) * 0.12, pk.z);
      m.rotation.y += dt * 2.2;
    }
    for (const [id, m] of pickupMeshes) {
      if (!pkIds.has(id)) {
        scene.remove(m);
        pickupMeshes.delete(id);
      }
    }

    // Sync Power-Up Orbs
    const pwIds = new Set();
    for (const pw of sim.powerups) {
      pwIds.add(pw.id);
      let g = powerupMeshes.get(pw.id);
      if (!g) {
        g = new THREE.Group();
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.4, 0),
          new THREE.MeshLambertMaterial({ color: pw.color, emissive: pw.color, emissiveIntensity: 0.25, flatShading: true })
        );
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.58, 0.06, 3, 8),
          new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
        );
        g.add(makeShadow(0.4).translateY(-0.6));
        halo.rotation.x = Math.PI / 2;
        g.add(orb, halo);
        scene.add(g);
        powerupMeshes.set(pw.id, g);
      }
      g.position.set(pw.x, 0.65 + Math.sin(sim.time * 3 + pw.id) * 0.18, pw.z);
      g.rotation.y += dt * 2.5;
    }
    for (const [id, g] of powerupMeshes) {
      if (!pwIds.has(id)) {
        scene.remove(g);
        powerupMeshes.delete(id);
      }
    }

    // Projectiles
    while (projGroup.children.length < sim.projectiles.length) {
      projGroup.add(new THREE.Mesh(projGeo, projMat));
    }
    projGroup.children.forEach((m, idx) => {
      const pr = sim.projectiles[idx];
      if (!pr) { m.visible = false; return; }
      m.visible = true;
      m.material = pr.isBoss ? bossProjMat : projMat;
      m.scale.setScalar(pr.isBoss ? 1.5 : 1.0);
      m.position.set(pr.x, 0.9, pr.z);
    });

    // Dynamic Tentacles
    for (let i = 0; i < tentaclePool.length; i++) {
      const segs = tentaclePool[i];
      const t = sim.tethers[i];
      if (!t) {
        for (const s of segs) s.visible = false;
        continue;
      }
      for (let j = 0; j < segs.length; j++) {
        const u = (j + 1) / (segs.length + 1);
        const wave = Math.sin(sim.time * 18 + j * 0.9 + i * 2) * 0.25 * (1 - Math.abs(u - 0.5) * 2);
        const bx = THREE.MathUtils.lerp(p.x, t.x, u) + wave;
        const bz = THREE.MathUtils.lerp(p.z, t.z, u) - wave * 0.7;
        const by = 0.65 + Math.sin(u * Math.PI) * 0.55;
        const seg = segs[j];
        seg.visible = true;
        seg.position.set(bx, by, bz);
        seg.scale.setScalar(1.25 - u * 0.55);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        particles.splice(i, 1);
        continue;
      }
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.1, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const k = Math.max(0, pt.life / 0.55);
      pt.mesh.scale.setScalar(pt.base * k);
      if (!REDUCED_MOTION) { pt.mesh.rotation.x += pt.sx * dt; pt.mesh.rotation.y += pt.sy * dt; }
    }

    shake = Math.max(0, shake - dt * 1.4);
    const sx = REDUCED_MOTION ? 0 : (Math.random() - 0.5) * shake;
    const sz = REDUCED_MOTION ? 0 : (Math.random() - 0.5) * shake;
    const targetCamX = p.x + sx;
    const targetCamZ = p.z + 11.8 + sz;
    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, 7 * dt);
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, 7 * dt);
    camera.position.y = 14.8;
    camera.lookAt(camera.position.x - sx, 0.4, camera.position.z - 11.8 - sz);

    renderer.render(scene, camera);
  }

  return { render, buildWorld, spawnBurst, triggerShake, projectToScreen };
}
