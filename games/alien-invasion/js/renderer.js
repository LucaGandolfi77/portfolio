import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { BIOPOD_POS, getChapter } from './world_map.js';

export async function createRenderer(canvas, initialChapterId = 1) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050711);
  scene.fog = new THREE.FogExp2(0x050711, 0.014);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 140);
  camera.position.set(0, 15, 12);

  const hemi = new THREE.HemisphereLight(0x88ccff, 0x0b1020, 1.15);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xeef6ff, 1.45);
  dir.position.set(14, 24, 16);
  scene.add(dir);
  const rim = new THREE.DirectionalLight(0x00ff9d, 0.55);
  rim.position.set(-16, 10, -14);
  scene.add(rim);

  const loader = new GLTFLoader();
  const [alienGltf, humansGltf, propsGltf] = await Promise.all([
    loader.loadAsync('./models/alien.glb'),
    loader.loadAsync('./models/humans.glb'),
    loader.loadAsync('./models/props.glb')
  ]);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const podSrc = propsGltf.scene.getObjectByName('BioPod');
  const bioPod = podSrc.clone();
  bioPod.position.set(BIOPOD_POS.x, 0, BIOPOD_POS.z);
  scene.add(bioPod);
  const podRing = bioPod.getObjectByName('PodRing');
  const podCore = bioPod.getObjectByName('PodCore');

  const gateMeshes = new Map();
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

  function buildWorld(chapter) {
    while (worldGroup.children.length > 0) {
      worldGroup.remove(worldGroup.children[0]);
    }
    gateMeshes.clear();

    const b = chapter.bounds;
    const width = b.maxX - b.minX + 12;
    const depth = b.maxZ - b.minZ + 12;
    const cx = (b.minX + b.maxX) / 2;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ color: chapter.floorColor, roughness: 0.78, metalness: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, 0);
    worldGroup.add(floor);

    const grid = new THREE.GridHelper(width, Math.floor(width / 2), chapter.gridColor, 0x0f1d33);
    grid.position.set(cx, 0.015, 0);
    worldGroup.add(grid);

    const colors = [chapter.accentColor, 0x00ff9d, 0xff2e63];
    chapter.sectors.forEach((sec, idx) => {
      const sw = sec.maxX - sec.minX;
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(sw - 1, 0.35),
        new THREE.MeshBasicMaterial({ color: colors[idx % colors.length], transparent: true, opacity: 0.40 })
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
    new THREE.SphereGeometry(1.15, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.22, wireframe: true })
  );
  shieldMesh.position.y = 0.65;
  shieldMesh.visible = false;
  alien.add(shieldMesh);

  // Attack Radius Ring
  const ringGeo = new THREE.RingGeometry(0.96, 1.0, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ff9d, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  const radiusRing = new THREE.Mesh(ringGeo, ringMat);
  radiusRing.position.y = 0.05;
  scene.add(radiusRing);

  const droneMesh = alienGltf.scene.getObjectByName('DroneRoot').clone();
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
  const projGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const projMat = new THREE.MeshBasicMaterial({ color: 0xff3b6b });
  const bossProjMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

  const tentacleGroup = new THREE.Group();
  scene.add(tentacleGroup);
  const segGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const segMat = new THREE.MeshBasicMaterial({ color: 0x00ff9d });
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

  const particles = [];
  const partGeo = new THREE.SphereGeometry(0.12, 6, 6);

  function spawnBurst(x, z, color = 0x00ff9d, count = 10) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
      m.position.set(x, 0.7, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      scene.add(m);
      particles.push({ mesh: m, vx: Math.cos(ang) * spd, vy: 2.5 + Math.random() * 3, vz: Math.sin(ang) * spd, life: 0.45 });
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

  function render(sim, dt) {
    const p = sim.player;
    const st = sim.stats;

    if (podRing) podRing.rotation.z += dt * 0.9;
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
    shieldMesh.rotation.y += dt * 2.0;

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
    ringMat.color.setHex(sim.activePowerups.frenzy > 0 ? 0xff3b6b : st.ringColor);
    segMat.color.setHex(sim.activePowerups.frenzy > 0 ? 0xff3b6b : st.ringColor);
    ringMat.opacity = 0.28 + Math.sin(sim.time * 3.2) * 0.08 + (sim.tethers.length > 0 ? 0.14 : 0);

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
        const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x111111 }));
        const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.09), new THREE.MeshBasicMaterial({ color: 0xff2e63 }));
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
          new THREE.OctahedronGeometry(0.38, 0),
          new THREE.MeshBasicMaterial({ color: pw.color })
        );
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.05, 8, 24),
          new THREE.MeshBasicMaterial({ color: pw.color, transparent: true, opacity: 0.7 })
        );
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
      pt.mesh.material.opacity = pt.life / 0.45;
    }

    shake = Math.max(0, shake - dt * 1.4);
    const sx = (Math.random() - 0.5) * shake;
    const sz = (Math.random() - 0.5) * shake;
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
