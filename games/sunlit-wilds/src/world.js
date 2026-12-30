import * as THREE from "three";
import { loadGLB, instantiateGLB, playClip } from "./assets.js";
import { createTerrain, createWater, createWaterfall, getHeight, SHRINE_SPOTS, WATER_LEVEL } from "./terrain.js";
import { createWindGrass } from "./foliage.js";
import { TIME_PRESETS, createSkyAndGodRays, createRainSystem, buildEnvMapForPreset, createPostFX } from "./atmosphere.js";

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const BRIDGES = [
  { x:   0, z:  16.2, rotY: 0 },
  { x:   0, z: -16.2, rotY: Math.PI },
  { x:  16.2, z: 0, rotY: Math.PI / 2 },
  { x: -16.2, z: 0, rotY: -Math.PI / 2 }
];

const SHARD_SPOTS = [
  { x:   0, z:  16.2 }, { x:  16.2, z:   0 }, { x:  -16.2, z:  0 }, { x:   0, z: -16.2 },
  { x:  18, z:  28 },   { x: -18, z:  34 },   { x:  38, z: -14 },   { x: -38, z:  10 },
  { x:  26, z: -32 },   { x: -24, z: -34 },   { x:   6, z:  46 },   { x:  44, z:  22 }
];

// 6 Scenic Wind Updraft Columns for soaring with the Sun Glider!
const UPDRAFTS = [
  { x:  11, z:  23 }, { x: -12, z:  22 },
  { x:  24, z: -11 }, { x: -24, z: -14 },
  { x:  -6, z: -26 }, { x:  26, z:  24 }
];

function makeDecalTexture(colorHex) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const col = new THREE.Color(colorHex);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, `rgba(255,248,220,0.88)`);
  g.addColorStop(0.32, `rgba(${rgb},0.68)`);
  g.addColorStop(0.68, `rgba(24,16,12,0.55)`);
  g.addColorStop(1, `rgba(0,0,0,0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = `rgba(${rgb},0.85)`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(64, 64, 42, 0, Math.PI * 2); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorld(container, callbacks = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88b4dc);
  scene.fog = new THREE.FogExp2(0xdfb88a, 0.0082);

  const camera = new THREE.PerspectiveCamera(
    52,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.15,
    260
  );

  // Lighting Rig
  const flatAmbient = new THREE.AmbientLight(0xffffff, 0.0);
  scene.add(flatAmbient);

  const hemi = new THREE.HemisphereLight(0x8ab8f0, 0x4e4230, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd288, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;   sun.shadow.camera.bottom = -42;
  sun.shadow.camera.near = 1;   sun.shadow.camera.far = 140;
  scene.add(sun);
  scene.add(sun.target);

  const rim = new THREE.DirectionalLight(0x6ea6e8, 0.85);
  scene.add(rim);

  const impactLight = new THREE.PointLight(0xffd478, 0, 28);
  scene.add(impactLight);

  // World Systems
  const terrain = createTerrain();
  scene.add(terrain.mesh);

  const water = createWater(renderer);
  scene.add(water.mesh);

  const waterfall = createWaterfall();
  scene.add(waterfall.group);

  const foliage = createWindGrass(11000);
  scene.add(foliage.group);

  const atmo = createSkyAndGodRays(scene);
  const rain = createRainSystem(scene);
  const postFX = createPostFX(renderer);

  // Graphics Lab State (All 6 Stages ON + Rain toggle + Auto Sky Progression!)
  const gfx = {
    stage1_lighting: true,
    stage2_pbr: true,
    stage3_grass: true,
    stage4_water: true,
    stage5_atmosphere: true,
    stage6_polish: true,
    rain: false,
    timeOfDay: "golden",
    manualTod: false
  };

  let currentEnvTex = null;
  const managedPBRMats = [];
  const flickerLights = [];
  const solidColliders = [];
  const shrines = [];
  const sealCrystals = [];
  const enemies = [];      // sentinels, archers, brutes
  const projectiles = [];  // violet bolts (reflectable!)
  const shockwaves = [];   // boss ground-slam rings
  const shards = [];
  const updraftMeshes = [];
  const birds = [];
  const decals = [];
  const bursts = [];
  let sanctuary = null;
  let sanctuaryBeam = null;

  // Eclipse Colossus Final Boss State
  const boss = {
    active: false,
    defeated: false,
    group: new THREE.Group(),
    inst: null,
    pos: new THREE.Vector3(0, getHeight(0, 0) + 1.0, 0),
    hp: 320, maxHp: 320,
    stagger: 0, staggerMax: 100,
    staggerTimer: 0,
    attackTimer: 2.4,
    phase: 1,
    flashT: 0,
    glow: new THREE.PointLight(0xd832ff, 3.2, 24)
  };
  boss.glow.position.y = 3.2;
  boss.group.add(boss.glow);
  boss.group.visible = false;
  scene.add(boss.group);

  // Player State
  const player = {
    group: new THREE.Group(),
    inst: null,
    pos: new THREE.Vector3(0, getHeight(0, 25), 25),
    vel: new THREE.Vector3(),
    yaw: Math.PI,
    grounded: true,
    gliding: false,
    jumpsLeft: 2,
    hp: 100, maxHp: 100,
    dashTimer: 0, dashCd: 0, lastDashAge: 9.0,
    pulseCd: 0,
    charging: false, chargeTime: 0,
    invuln: 0,
    stepTimer: 0,
    clip: "Idle",
    inWater: false,
    perks: { swiftDash: false, radiantReach: false, skybound: false, solarMastery: false }
  };
  scene.add(player.group);
  player.group.position.copy(player.pos);
  player.group.rotation.y = player.yaw;

  const pShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
  );
  pShadow.rotation.x = -Math.PI / 2;
  pShadow.position.y = 0.04;
  player.group.add(pShadow);

  // Charging Aura Ring beneath player while holding Solar Pulse
  const chargeRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe484, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.9, 32), chargeRingMat);
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.y = 0.14;
  player.group.add(chargeRing);

  // Target Lock-On Ring beneath nearest threat
  const lockRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd268, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false
  });
  const lockRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 28), lockRingMat);
  lockRing.rotation.x = -Math.PI / 2;
  lockRing.visible = false;
  scene.add(lockRing);

  const camState = {
    yaw: 0, pitch: 0.34, dist: 8.6,
    pos: new THREE.Vector3(0, 6, 34),
    target: new THREE.Vector3(0, 2.5, 25),
    shakeT: 0, shakeDur: 0, shakeMag: 0,
    hitStopT: 0, impactFade: 0, flashAmt: 0,
    photoMode: false
  };

  let gameMode = "title"; // "title" | "play" | "victory"
  let time = 0;
  let runTimer = 0;
  let shrinesLit = 0;
  let shardsCollected = 0;
  let enemiesBanished = 0;
  let lockedTarget = null;

  const goldDecalTex = makeDecalTexture(0xffcc58);
  const violetDecalTex = makeDecalTexture(0xc85cff);

  /* ═══════════════ HELPERS ═══════════════ */

  function getWalkHeight(x, z) {
    let h = getHeight(x, z);
    for (const b of BRIDGES) {
      const dx = x - b.x, dz = z - b.z;
      const c = Math.cos(-b.rotY), s = Math.sin(-b.rotY);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < 1.35 && Math.abs(lz) < 3.9) {
        const t = lz / 3.7;
        const archY = 0.38 + (1.0 - t * t) * 0.56;
        if (archY > h) h = archY;
      }
    }
    return h;
  }

  function projectToScreen(worldPos) {
    const v = worldPos.clone().project(camera);
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.z > -1 && v.z < 1 };
  }

  function emitPopup(worldPos, text, cls = "gold") {
    if (!callbacks.onPopup) return;
    const pt = projectToScreen(worldPos.clone().add(new THREE.Vector3(0, 2.2, 0)));
    if (pt.visible) callbacks.onPopup(pt.x, pt.y, text, cls);
  }

  /* ═══════════════ WORLD POPULATION ═══════════════ */

  function trackMaterials(inst) {
    if (!inst) return;
    for (const m of inst.mats) managedPBRMats.push(m);
  }

  function addStaticProp(name, x, z, rotY = 0, scale = 1, yOff = 0, colliderR = 0) {
    const y = getHeight(x, z) + yOff;
    if (colliderR > 0) solidColliders.push({ x, z, r: colliderR });
    loadGLB(name).then((entry) => {
      const inst = instantiateGLB(entry);
      if (!inst) return;
      inst.root.position.set(x, y, z);
      inst.root.rotation.y = rotY;
      inst.root.scale.setScalar(scale);
      scene.add(inst.root);
      trackMaterials(inst);
      applyMaterialsStage();
    });
  }

  function populateWorld() {
    // Player Wayfarer
    loadGLB("wayfarer").then((entry) => {
      const inst = instantiateGLB(entry);
      if (!inst) return;
      player.inst = inst;
      player.group.add(inst.root);
      trackMaterials(inst);
      playClip(inst, "Idle", { loop: true, fade: 0 });
      applyMaterialsStage();
    });

    // Eclipse Colossus (pre-mounted at Sanctuary, hidden until 5/5 Shrines lit!)
    loadGLB("colossus").then((entry) => {
      const inst = instantiateGLB(entry);
      if (!inst) return;
      boss.inst = inst;
      boss.group.add(inst.root);
      boss.group.position.copy(boss.pos);
      trackMaterials(inst);
      playClip(inst, "Idle", { loop: true, fade: 0 });
      applyMaterialsStage();
    });

    // Central Sanctuary Spire
    const sy = getHeight(0, 0);
    solidColliders.push({ x: 0, z: 0, r: 2.2 });
    loadGLB("sanctuary_spire").then((entry) => {
      const inst = instantiateGLB(entry);
      if (!inst) return;
      inst.root.position.set(0, sy - 0.1, 0);
      inst.root.scale.setScalar(1.05);
      scene.add(inst.root);
      sanctuary = inst;
      trackMaterials(inst);
      applyMaterialsStage();
    });

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe494, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    sanctuaryBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 52, 16, 1, true), beamMat);
    sanctuaryBeam.position.set(0, sy + 27, 0);
    scene.add(sanctuaryBeam);

    // 4 Bridges
    for (const b of BRIDGES) {
      loadGLB("bridge").then((entry) => {
        const inst = instantiateGLB(entry);
        if (!inst) return;
        inst.root.position.set(b.x, 0.28, b.z);
        inst.root.rotation.y = b.rotY;
        scene.add(inst.root);
        trackMaterials(inst);
        applyMaterialsStage();
      });
    }

    // 6 Swirling Wind Updraft Currents for the Sun Glider!
    for (const u of UPDRAFTS) {
      const uy = getHeight(u.x, u.z);
      const uGroup = new THREE.Group();
      uGroup.position.set(u.x, uy, u.z);
      const cylMat = new THREE.MeshBasicMaterial({
        color: 0x9cf4f0, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 12.0, 14, 1, true), cylMat);
      cyl.position.y = 6.0;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.0, 24),
        new THREE.MeshBasicMaterial({ color: 0xbefcf8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.2;
      uGroup.add(cyl, ring);
      scene.add(uGroup);
      updraftMeshes.push({ x: u.x, y: uy, z: u.z, group: uGroup, ring });
    }

    // 5 Ancient Shrines + Seal Crystal Micro-Puzzles + Diverse Enemy Guardians
    for (const sp of SHRINE_SPOTS) {
      const y = getHeight(sp.x, sp.z);
      const yaw = Math.atan2(-sp.x, -sp.z);
      solidColliders.push({ x: sp.x, z: sp.z, r: 1.5 });

      const shrineLight = new THREE.PointLight(sp.sealed ? 0x58c4ff : 0x9b58e8, 1.8, 15);
      shrineLight.position.set(sp.x, y + 3.2, sp.z);
      scene.add(shrineLight);

      const sBeamMat = new THREE.MeshBasicMaterial({
        color: sp.sealed ? 0x58c4ff : 0xb668ff, transparent: true, opacity: 0.18,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
      });
      const sBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.85, 34, 14, 1, true), sBeamMat);
      sBeam.position.set(sp.x, y + 17.5, sp.z);
      scene.add(sBeam);

      const sObj = {
        ...sp, y, lit: false, sealsLeft: sp.sealed ? 3 : 0,
        light: shrineLight, beam: sBeam, beamMat: sBeamMat, inst: null
      };
      shrines.push(sObj);
      flickerLights.push({ light: shrineLight, base: 1.8, phase: sp.id * 1.7, ref: sObj });

      loadGLB("shrine").then((entry) => {
        const inst = instantiateGLB(entry);
        if (!inst) return;
        inst.root.position.set(sp.x, y - 0.08, sp.z);
        inst.root.rotation.y = yaw;
        scene.add(inst.root);
        sObj.inst = inst;
        trackMaterials(inst);
        applyMaterialsStage();
      });

      // Shrine Seal Micro-Puzzle: 3 Tethered Resonance Crystals around sealed shrines!
      if (sp.sealed) {
        for (let k = 0; k < 3; k++) {
          const ca = yaw + (k / 3) * Math.PI * 2;
          const cx = sp.x + Math.cos(ca) * 6.2;
          const cz = sp.z + Math.sin(ca) * 6.2;
          const cy = getHeight(cx, cz) + 1.4;
          const cMat = new THREE.MeshStandardMaterial({
            color: 0x70e8ff, emissive: 0x48c8ff, emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.3
          });
          const cMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), cMat);
          cMesh.position.set(cx, cy, cz);
          scene.add(cMesh);

          // Glowing tether line to Shrine
          const lineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(cx, cy, cz),
            new THREE.Vector3(sp.x, y + 2.5, sp.z)
          ]);
          const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x70e8ff, transparent: true, opacity: 0.65 }));
          scene.add(line);
          sealCrystals.push({ shrine: sObj, x: cx, y: cy, z: cz, broken: false, mesh: cMesh, line });
        }
      }

      // Diverse Enemy Archetypes per Shrine!
      if (sp.id === 0) {
        spawnEnemy("sentinel", sp.x + 4.2, sp.z - 2.0, sp.id);
      } else if (sp.id === 1) {
        spawnEnemy("archer", sp.x - 4.5, sp.z + 3.2, sp.id);
        spawnEnemy("sentinel", sp.x + 3.6, sp.z - 3.6, sp.id);
      } else if (sp.id === 2) {
        spawnEnemy("brute", sp.x, sp.z + 5.0, sp.id);
        spawnEnemy("archer", sp.x - 4.8, sp.z - 2.2, sp.id);
      } else if (sp.id === 3) {
        spawnEnemy("archer", sp.x + 4.5, sp.z + 3.5, sp.id);
        spawnEnemy("brute", sp.x + 3.2, sp.z - 4.2, sp.id);
      } else {
        spawnEnemy("sentinel", sp.x + 4.2, sp.z - 2.5, sp.id);
        spawnEnemy("archer", sp.x - 3.5, sp.z - 4.0, sp.id);
      }
    }

    // 12 Sun Shards
    SHARD_SPOTS.forEach((pt, idx) => {
      const y = getWalkHeight(pt.x, pt.z) + 0.15;
      const group = new THREE.Group();
      group.position.set(pt.x, y, pt.z);
      const l = new THREE.PointLight(0xffd466, 1.5, 8);
      l.position.y = 1.4;
      group.add(l);
      scene.add(group);
      const sh = { id: idx, x: pt.x, y, z: pt.z, collected: false, group, mixer: null };
      shards.push(sh);

      loadGLB("sun_shard").then((entry) => {
        if (sh.collected) return;
        const inst = instantiateGLB(entry);
        if (!inst) return;
        group.add(inst.root);
        sh.mixer = inst.mixer;
        if (entry.animations.length > 0) playClip(inst, entry.animations[0].name, { loop: true, fade: 0 });
        trackMaterials(inst);
        applyMaterialsStage();
      });
    });

    // Soaring Sky Bird Flock circling high above the Sanctuary Spire
    for (let i = 0; i < 7; i++) {
      const b = {
        ang: (i / 7) * Math.PI * 2,
        rad: 14 + (i % 3) * 8,
        y: 15 + (i % 4) * 3.2,
        speed: 0.24 + (i % 3) * 0.05,
        group: new THREE.Group(),
        inst: null
      };
      scene.add(b.group);
      birds.push(b);
      loadGLB("bird").then((entry) => {
        const inst = instantiateGLB(entry);
        if (!inst) return;
        b.inst = inst;
        b.group.add(inst.root);
        b.group.scale.setScalar(0.9 + (i % 3) * 0.18);
        playClip(inst, "Flap", { loop: true, fade: 0, timeScale: 1.0 + (i % 3) * 0.2 });
        trackMaterials(inst);
        applyMaterialsStage();
      });
    }

    // Ruin Arches, Stone Lanterns, Trees & Boulders
    const rand = seededRand(8831);
    for (const a of [
      { x: 0, z: 24.5, rot: 0 }, { x: 24.5, z: 0, rot: Math.PI / 2 },
      { x: -24.5, z: 0, rot: Math.PI / 2 }, { x: 0, z: -24.5, rot: 0 }, { x: 22, z: 22, rot: -Math.PI / 4 }
    ]) addStaticProp("ruin_arch", a.x, a.z, a.rot, 1.05, -0.15, 0);

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.18;
      const rad = i % 2 === 0 ? 25.5 : 8.2;
      const lx = Math.cos(a) * rad, lz = Math.sin(a) * rad;
      const ly = getHeight(lx, lz);
      if (ly < 0.4) continue;
      addStaticProp("lantern_stone", lx, lz, a, 1.0, -0.05, 0.45);
      const pl = new THREE.PointLight(0xffb44c, 1.5, 11);
      pl.position.set(lx, ly + 1.9, lz);
      scene.add(pl);
      flickerLights.push({ light: pl, base: 1.5, phase: i * 1.1 });
    }

    let treesPlaced = 0;
    for (let i = 0; i < 220 && treesPlaced < 52; i++) {
      const a = rand() * Math.PI * 2, rad = 26 + rand() * 36;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const y = getHeight(x, z);
      if (y < 0.9 || y > 8.5) continue;
      if (SHRINE_SPOTS.some((s) => Math.hypot(x - s.x, z - s.z) < 7.5)) continue;
      if (Math.hypot(x + 15, z + 26) < 9.0) continue; // keep waterfall cliff clear
      const card = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      if (card > 0.94 && rad < 34) continue;
      const isOak = treesPlaced < 28;
      const sc = isOak ? (0.85 + rand() * 0.55) : (0.9 + rand() * 0.65);
      addStaticProp(isOak ? "oak_tree" : "cypress_tree", x, z, rand() * Math.PI * 2, sc, -0.1, 0.65 * sc);
      treesPlaced++;
    }

    let rocksPlaced = 0;
    for (let i = 0; i < 140 && rocksPlaced < 26; i++) {
      const a = rand() * Math.PI * 2;
      const rad = rand() < 0.4 ? (21.5 + rand() * 4.5) : (30 + rand() * 28);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const y = getHeight(x, z);
      if (y < -0.15 || y > 9.0) continue;
      if (SHRINE_SPOTS.some((s) => Math.hypot(x - s.x, z - s.z) < 5.5)) continue;
      const sc = 0.8 + rand() * 1.1;
      addStaticProp("boulder", x, z, rand() * Math.PI * 2, sc, -0.18, 0.85 * sc);
      rocksPlaced++;
    }
  }

  function spawnEnemy(kind, x, z, shrineId) {
    const y = getHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const glowCol = kind === "brute" ? 0xff5a2c : (kind === "archer" ? 0xff52d8 : 0xc848ff);
    const glow = new THREE.PointLight(glowCol, 1.5, 9.5);
    glow.position.y = 1.6;
    group.add(glow);
    scene.add(group);

    const e = {
      kind, shrineId, group,
      home: new THREE.Vector3(x, y, z),
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      hp: kind === "brute" ? 3 : 2,
      armored: kind === "brute",
      alive: true,
      attackCd: 1.8 + Math.random() * 1.2,
      lungeT: 0,
      inst: null, glow, flashT: 0
    };
    enemies.push(e);

    loadGLB(kind).then((entry) => {
      if (!e.alive) return;
      const inst = instantiateGLB(entry);
      if (!inst) return;
      group.add(inst.root);
      e.inst = inst;
      playClip(inst, "Idle", { loop: true, fade: 0 });
      trackMaterials(inst);
      applyMaterialsStage();
    });
  }

  function spawnProjectile(origin, dir, speed = 15.5, fromBoss = false) {
    const geo = new THREE.IcosahedronGeometry(fromBoss ? 0.36 : 0.26, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xe658ff });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    const light = new THREE.PointLight(0xe658ff, 1.6, 7);
    mesh.add(light);
    scene.add(mesh);
    projectiles.push({
      mesh, mat, light,
      pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(speed),
      reflected: false,
      fromBoss,
      age: 0,
      life: 5.0
    });
  }

  function spawnBossShockwave(origin, maxR = 22.0, speed = 10.5) {
    const geo = new THREE.RingGeometry(0.6, 1.35, 42);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff52a8, transparent: true, opacity: 0.92,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, origin.y + 0.32, origin.z);
    scene.add(mesh);
    shockwaves.push({ mesh, mat, origin: origin.clone(), r: 1.0, maxR, speed, hitPlayer: false });
  }

  /* ═══════════════ THE "3-TOUCH RULE" VFX SYSTEM ═══════════════ */

  function spawnGroundDecal(x, z, radius = 3.2, isGold = true) {
    if (!gfx.stage6_polish) return;
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, 10, 10);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, getWalkHeight(x + pos.getX(i), z + pos.getZ(i)) + 0.06);
    }
    const mat = new THREE.MeshBasicMaterial({
      map: isGold ? goldDecalTex : violetDecalTex,
      transparent: true, opacity: 0.88, depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0, z);
    mesh.renderOrder = 3;
    scene.add(mesh);
    decals.push({ mesh, mat, age: 0, life: 16.0 });
    if (decals.length > 20) {
      const old = decals.shift();
      scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mat.dispose();
    }
  }

  function triggerThreeTouchImpact(pos, colorHex = 0xffd268, radius = 3.4, big = false) {
    // Touch 1: Subject / Particle Burst & Expanding Shockwave Ring
    const ringGeo = new THREE.RingGeometry(0.25, big ? 1.18 : 0.72, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.95,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.35, pos.z);
    scene.add(ring);

    const n = big ? 76 : 42;
    const pArr = new Float32Array(n * 3);
    const vels = [];
    for (let i = 0; i < n; i++) {
      pArr[i * 3] = pos.x; pArr[i * 3 + 1] = pos.y + 0.8; pArr[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2;
      const sp = (2.2 + Math.random() * 4.5) * (big ? 1.5 : 1.0);
      vels.push(new THREE.Vector3(Math.cos(a) * sp, 2.0 + Math.random() * 4.4, Math.sin(a) * sp));
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
    const pMat = new THREE.PointsMaterial({
      color: colorHex, size: big ? 0.25 : 0.17, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const pts = new THREE.Points(pGeo, pMat);
    scene.add(pts);
    bursts.push({ ring, ringMat, pts, pGeo, pMat, vels, age: 0, dur: big ? 0.95 : 0.65, maxScale: radius * 1.48 });

    // Touch 2: Dynamic Environmental Light Flash
    if (gfx.stage6_polish) {
      impactLight.color.setHex(colorHex);
      impactLight.position.set(pos.x, pos.y + 2.2, pos.z);
      impactLight.intensity = big ? 8.2 : 4.5;
      camState.impactFade = big ? 0.78 : 0.45;
      camState.flashAmt = big ? 0.92 : 0.45;
      postFX.compUniforms.uFlashColor.value.setHex(colorHex);
      shakeCamera(big ? 0.36 : 0.18, big ? 380 : 220);
      if (big) camState.hitStopT = 0.065;
    }

    // Touch 3: Persistent Ground Scorch / Golden Rune Decal
    spawnGroundDecal(pos.x, pos.z, radius, colorHex !== 0xc848ff);
  }

  function shakeCamera(mag, durMs) {
    if (!gfx.stage6_polish) return;
    camState.shakeMag = Math.max(camState.shakeMag, mag);
    camState.shakeDur = durMs / 1000;
    camState.shakeT = durMs / 1000;
  }

  /* ═══════════════ GRAPHICS UPGRADE LAB & RAIN / SKY PROGRESSION ═══════════════ */

  function applyMaterialsStage() {
    for (const m of managedPBRMats) {
      if (!m || !m.isMeshStandardMaterial) continue;
      if (gfx.stage2_pbr) {
        const baseR = m.userData.origRoughness ?? 0.7;
        m.roughness = gfx.rain ? Math.max(0.18, baseR * 0.52) : baseR;
        m.metalness = m.userData.origMetalness ?? 0.05;
        m.envMapIntensity = (m.userData.origEnvInt ?? 1.35) * (gfx.rain ? 1.25 : 1.0);
      } else {
        m.roughness = 0.92;
        m.metalness = 0.0;
        m.envMapIntensity = 0.0;
      }
      m.needsUpdate = true;
    }
  }

  function applyGraphicsConfig(patch = {}) {
    if (patch.timeOfDay && patch.manual !== false) gfx.manualTod = true;
    Object.assign(gfx, patch);
    const preset = TIME_PRESETS[gfx.timeOfDay] || TIME_PRESETS.golden;
    const sunDir = new THREE.Vector3(...preset.sunDir).normalize();
    const storm = gfx.rain ? 1.0 : 0.0;

    // Stage 1: Lighting & Soft Shadows
    renderer.shadowMap.enabled = gfx.stage1_lighting;
    sun.castShadow = gfx.stage1_lighting;
    if (gfx.stage1_lighting) {
      flatAmbient.intensity = 0.0;
      sun.color.setHex(preset.sunColor);
      sun.intensity = preset.sunInt * (gfx.rain ? 0.58 : 1.0);
      hemi.color.setHex(preset.hemiSky);
      hemi.groundColor.setHex(preset.hemiGnd);
      hemi.intensity = preset.hemiInt * (gfx.rain ? 0.82 : 1.0);
      rim.color.setHex(preset.rimColor);
      rim.intensity = preset.rimInt;
      rim.position.copy(sunDir).multiplyScalar(-40).setY(18);
      for (const fl of flickerLights) fl.light.visible = true;
      pShadow.visible = true;
    } else {
      flatAmbient.intensity = 1.45;
      sun.intensity = 0.35; hemi.intensity = 0.0; rim.intensity = 0.0;
      for (const fl of flickerLights) fl.light.visible = false;
      pShadow.visible = false;
    }

    // Stage 2: PBR Terrain + Wetness + Reflections
    terrain.setPBR(gfx.stage2_pbr);
    terrain.setWetness(gfx.rain && gfx.stage2_pbr);
    if (gfx.stage2_pbr) {
      if (currentEnvTex) currentEnvTex.dispose();
      currentEnvTex = buildEnvMapForPreset(renderer, preset);
      scene.environment = currentEnvTex;
    } else {
      scene.environment = null;
    }
    applyMaterialsStage();

    // Stage 3: Instanced Wind Grass + Rain Gust Boost
    foliage.setVisible(gfx.stage3_grass);
    foliage.uniforms.uSunDir.value.copy(sunDir);
    foliage.uniforms.uSunColor.value.setHex(preset.sunColor);
    foliage.uniforms.uFogColor.value.setHex(preset.fogColor);
    foliage.uniforms.uFogDensity.value = gfx.stage5_atmosphere ? (preset.fogDensity + storm * 0.004) : 0.0;
    foliage.uniforms.uWindBoost.value = gfx.rain ? 2.15 : 1.0;

    // Stage 4: Planar Reflective Water + Rain Ripples
    water.setEnhanced(gfx.stage4_water);
    water.uniforms.uSunDir.value.copy(sunDir);
    water.uniforms.uSunColor.value.setHex(preset.sunColor);
    water.uniforms.uSkyColor.value.setHex(preset.skyMid);
    water.uniforms.uHorizonColor.value.setHex(preset.skyHor);
    water.uniforms.uFogColor.value.setHex(preset.fogColor);
    water.uniforms.uFogDensity.value = gfx.stage5_atmosphere ? (preset.fogDensity + storm * 0.004) : 0.0;
    water.uniforms.uRain.value = storm;

    // Stage 5: Sky Dome, Rain, Fog, God Rays & Bloom
    rain.setEnabled(gfx.rain && gfx.stage5_atmosphere);
    if (gfx.stage5_atmosphere) {
      scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity + storm * 0.0045);
      atmo.setVisible(true, !gfx.rain && gfx.timeOfDay !== "moonlit");
      atmo.skyUniforms.uTopColor.value.setHex(preset.skyTop);
      atmo.skyUniforms.uMidColor.value.setHex(preset.skyMid);
      atmo.skyUniforms.uHorColor.value.setHex(preset.skyHor);
      atmo.skyUniforms.uSunDir.value.copy(sunDir);
      atmo.skyUniforms.uSunColor.value.setHex(preset.sunColor);
      atmo.skyUniforms.uStarVis.value = preset.starVis;
      atmo.skyUniforms.uStorm.value = storm;
      atmo.rayUniforms.uColor.value.setHex(preset.sunColor);
      postFX.brightUniforms.uThreshold.value = preset.bloomThreshold;
      postFX.compUniforms.uBloomStrength.value = preset.bloomStrength;
      postFX.compUniforms.uExposure.value = preset.exposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = preset.exposure;
    } else {
      scene.fog = null;
      scene.background = new THREE.Color(0x8bb6dd);
      atmo.setVisible(false, false);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.0;
    }

    return { ...gfx };
  }

  /* ═══════════════ PLAYER COMBAT, CHARGED PULSE, GLIDER & BOSS ═══════════════ */

  function triggerJump() {
    if (gameMode !== "play" || camState.photoMode) return;
    if (player.jumpsLeft <= 0) return;
    const isDouble = !player.grounded;
    player.vel.y = isDouble ? 10.8 : 11.6;
    player.grounded = false;
    player.jumpsLeft--;
    if (player.inst) playClip(player.inst, "Jump", { loop: false, fade: 0.08 });
    if (isDouble) triggerThreeTouchImpact(player.pos, 0xffe49a, 1.8, false);
    if (callbacks.onJump) callbacks.onJump(isDouble);
  }

  function triggerDash() {
    if (gameMode !== "play" || camState.photoMode || player.dashCd > 0) return;
    player.dashTimer = 0.24;
    player.dashCd = player.perks.swiftDash ? 0.58 : 0.85;
    player.lastDashAge = 0;
    player.invuln = 0.36;
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    player.vel.x = fx * 22.5;
    player.vel.z = fz * 22.5;
    if (player.inst) playClip(player.inst, "Dash", { loop: false, fade: 0.06 });
    triggerThreeTouchImpact(player.pos, 0xffd874, 2.0, false);
    if (callbacks.onDash) callbacks.onDash();
  }

  function startPulseCharge() {
    if (gameMode !== "play" || camState.photoMode || player.pulseCd > 0) return;
    player.charging = true;
    player.chargeTime = 0;
  }

  function cancelPulseCharge() {
    player.charging = false;
    player.chargeTime = 0;
  }

  function releaseSolarPulse() {
    if (gameMode !== "play" || camState.photoMode) { player.charging = false; return; }
    if (player.pulseCd > 0) { player.charging = false; return; }

    const chargeThresh = player.perks.radiantReach ? 0.36 : 0.48;
    const isCharged = player.charging && player.chargeTime >= chargeThresh;
    const isDashSlam = player.lastDashAge < 0.48;
    player.charging = false;
    player.chargeTime = 0;
    player.pulseCd = isCharged ? 0.78 : 0.55;

    if (player.inst) playClip(player.inst, "Pulse", { loop: false, fade: 0.06, timeScale: isCharged ? 1.0 : 1.3 });

    const reachMul = player.perks.radiantReach ? 1.3 : 1.0;
    const pulseRadius = (6.4 + shrinesLit * 0.42) * reachMul * (isCharged ? 1.65 : (isDashSlam ? 1.28 : 1.0));
    const heavy = isCharged || isDashSlam;

    triggerThreeTouchImpact(player.pos, isCharged ? 0xfff08a : 0xffd66a, pulseRadius * 0.62, true);
    if (isCharged) emitPopup(player.pos, "SUPERNOVA PULSE!", "gold");
    else if (isDashSlam) emitPopup(player.pos, "SOLAR SLAM!", "gold");
    if (callbacks.onPulse) callbacks.onPulse(isCharged);

    // 1. REFLECT nearby enemy Shadow Bolts right back at enemies / Colossus!
    for (const pr of projectiles) {
      if (pr.reflected) continue;
      if (pr.pos.distanceTo(player.pos) < pulseRadius * 0.95) {
        pr.reflected = true;
        pr.age = 0;
        pr.mat.color.setHex(0xffe67a);
        pr.light.color.setHex(0xffe67a);
        // Aim back at Colossus or nearest alive enemy
        let targetPos = null;
        if (boss.active && !boss.defeated) {
          targetPos = boss.pos.clone().add(new THREE.Vector3(0, 2.5, 0));
        } else {
          let bestD = 999;
          for (const e of enemies) {
            if (!e.alive) continue;
            const d = e.pos.distanceTo(pr.pos);
            if (d < bestD) { bestD = d; targetPos = e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)); }
          }
        }
        if (targetPos) pr.vel.copy(targetPos.sub(pr.pos).normalize().multiplyScalar(28));
        else pr.vel.multiplyScalar(-1.8);
        emitPopup(pr.pos, "REFLECT!", "cyan");
        if (callbacks.onReflect) callbacks.onReflect();
      }
    }

    // 2. Break Shrine Seal Crystals
    for (const sc of sealCrystals) {
      if (sc.broken) continue;
      if (Math.hypot(player.pos.x - sc.x, player.pos.z - sc.z) < pulseRadius + 1.0) {
        sc.broken = true;
        scene.remove(sc.mesh);
        scene.remove(sc.line);
        triggerThreeTouchImpact(new THREE.Vector3(sc.x, sc.y, sc.z), 0x70e8ff, 2.4, false);
        sc.shrine.sealsLeft = Math.max(0, sc.shrine.sealsLeft - 1);
        emitPopup(new THREE.Vector3(sc.x, sc.y, sc.z), sc.shrine.sealsLeft === 0 ? "SHRINE UNSEALED!" : `SEAL ${3 - sc.shrine.sealsLeft}/3`, "cyan");
        if (sc.shrine.sealsLeft === 0) {
          sc.shrine.sealed = false;
          sc.shrine.light.color.setHex(0xb668ff);
          sc.shrine.beamMat.color.setHex(0xb668ff);
          if (callbacks.onShrineUnsealed) callbacks.onShrineUnsealed(sc.shrine);
        }
      }
    }

    // 3. Damage Enemies (Gloom Brute armor broken by Charged / Dash-Slam!)
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.pos.distanceTo(player.pos) < pulseRadius + 1.2) {
        if (e.armored && !heavy) {
          emitPopup(e.pos, "ARMORED! HOLD F", "violet");
          const push = e.pos.clone().sub(player.pos).setY(0).normalize().multiplyScalar(5);
          e.vel.add(push);
          continue;
        }
        if (e.armored && heavy) {
          e.armored = false;
          emitPopup(e.pos, "ARMOR BREAK!", "gold");
        }
        const dmg = isCharged ? 2 : 1;
        damageEnemy(e, dmg, player.pos);
      }
    }

    // 4. Damage the Eclipse Colossus Final Boss
    if (boss.active && !boss.defeated) {
      const dist = Math.hypot(player.pos.x - boss.pos.x, player.pos.z - boss.pos.z);
      if (dist < pulseRadius + 2.8) {
        const baseDmg = isCharged ? 42 : (isDashSlam ? 28 : 18);
        const stagGain = isCharged ? 30 : (isDashSlam ? 20 : 12);
        damageBoss(baseDmg, stagGain);
      }
    }

    // 5. Rekindle nearby unsealed Ancient Shrines
    for (const sh of shrines) {
      if (sh.lit) continue;
      if (Math.hypot(player.pos.x - sh.x, player.pos.z - sh.z) < 6.4) {
        if (sh.sealed) {
          emitPopup(new THREE.Vector3(sh.x, sh.y + 2, sh.z), `BREAK ${sh.sealsLeft} SEAL CRYSTALS!`, "cyan");
        } else {
          rekindleShrine(sh);
        }
      }
    }
  }

  function damageEnemy(e, dmg, srcPos) {
    e.hp -= dmg;
    e.flashT = 0.28;
    const push = e.pos.clone().sub(srcPos).setY(0).normalize().multiplyScalar(11);
    e.vel.add(push);
    if (e.hp <= 0) {
      e.alive = false;
      enemiesBanished++;
      triggerThreeTouchImpact(e.pos, 0xc848ff, 3.8, true);
      emitPopup(e.pos, "BANISHED!", "violet");
      scene.remove(e.group);
      if (callbacks.onEnemyBanished) callbacks.onEnemyBanished(enemiesBanished);
    } else {
      triggerThreeTouchImpact(e.pos, 0xffc864, 2.2, false);
      emitPopup(e.pos, `-${dmg * 25}`, "gold");
    }
  }

  function damageBoss(rawDmg, stagGain) {
    const isStaggered = boss.staggerTimer > 0;
    const dmg = Math.round(rawDmg * (isStaggered ? 2.0 : 1.0));
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.flashT = 0.26;
    emitPopup(boss.pos, isStaggered ? `CRIT -${dmg}!` : `-${dmg}`, isStaggered ? "gold" : "violet");
    triggerThreeTouchImpact(boss.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), isStaggered ? 0xffe484 : 0xd832ff, 4.2, isStaggered);

    if (!isStaggered && boss.hp > 0) {
      boss.stagger = Math.min(boss.staggerMax, boss.stagger + stagGain);
      if (boss.stagger >= boss.staggerMax) {
        boss.stagger = 0;
        boss.staggerTimer = 4.8;
        if (boss.inst) playClip(boss.inst, "Stagger", { loop: false, fade: 0.1 });
        emitPopup(boss.pos, "COLOSSUS STAGGERED! 2x DMG", "gold");
        if (callbacks.onBossStagger) callbacks.onBossStagger();
      }
    }

    if (boss.hp <= boss.maxHp * 0.5 && boss.phase === 1) {
      boss.phase = 2;
      emitPopup(boss.pos, "PHASE II · ECLIPSE FURY!", "violet");
    }

    if (boss.hp <= 0 && !boss.defeated) {
      boss.defeated = true;
      boss.active = false;
      boss.group.visible = false;
      gameMode = "victory";
      triggerThreeTouchImpact(boss.pos.clone().add(new THREE.Vector3(0, 2, 0)), 0xfff09c, 11.0, true);
      if (!gfx.manualTod) applyGraphicsConfig({ timeOfDay: "golden", manual: false });
      if (sanctuaryBeam) {
        sanctuaryBeam.material.color.setHex(0xfff0a0);
        sanctuaryBeam.material.opacity = 0.45;
      }
      if (callbacks.onVictory) callbacks.onVictory({ shrinesLit, shardsCollected, enemiesBanished, runTimer });
    }
  }

  function rekindleShrine(sh) {
    sh.lit = true;
    shrinesLit++;
    sh.light.color.setHex(0xffc652);
    sh.light.intensity = 3.6;
    sh.beamMat.color.setHex(0xffe492);
    sh.beamMat.opacity = 0.28;
    player.hp = Math.min(player.maxHp, player.hp + 35);

    triggerThreeTouchImpact(new THREE.Vector3(sh.x, sh.y + 0.4, sh.z), 0xffe07a, 5.4, true);
    if (sanctuaryBeam) sanctuaryBeam.material.opacity = 0.14 + (shrinesLit / shrines.length) * 0.30;

    // Automatic Shrine-driven sky progression (unless user chose manual override in Lab)
    if (!gfx.manualTod) {
      if (shrinesLit === 2) applyGraphicsConfig({ timeOfDay: "golden", manual: false });
      else if (shrinesLit === 4) applyGraphicsConfig({ timeOfDay: "noon", manual: false });
    }

    if (callbacks.onShrineLit) callbacks.onShrineLit(sh, shrinesLit, shrines.length);

    // All 5 Shrines Lit -> Awaken THE ECLIPSE COLOSSUS at Central Sanctuary!
    if (shrinesLit >= shrines.length && !boss.active && !boss.defeated) {
      boss.active = true;
      boss.group.visible = true;
      boss.hp = boss.maxHp;
      boss.stagger = 0;
      boss.attackTimer = 2.2;
      if (!gfx.manualTod) applyGraphicsConfig({ timeOfDay: "sunset", manual: false });
      if (sanctuaryBeam) sanctuaryBeam.material.color.setHex(0xd848ff);
      triggerThreeTouchImpact(boss.pos, 0xd832ff, 8.5, true);
      if (callbacks.onBossSpawn) callbacks.onBossSpawn();
    }
  }

  function checkShardPerks() {
    if (shardsCollected >= 3 && !player.perks.swiftDash) {
      player.perks.swiftDash = true;
      if (callbacks.onPerkUnlocked) callbacks.onPerkUnlocked("Swift Wind (-30% Dash Cooldown)");
    }
    if (shardsCollected >= 6 && !player.perks.radiantReach) {
      player.perks.radiantReach = true;
      if (callbacks.onPerkUnlocked) callbacks.onPerkUnlocked("Radiant Reach (+30% Solar Pulse Radius & Faster Charge)");
    }
    if (shardsCollected >= 9 && !player.perks.skybound) {
      player.perks.skybound = true;
      if (callbacks.onPerkUnlocked) callbacks.onPerkUnlocked("Skybound (+35% Sun Glider Lift & Updraft Boost)");
    }
    if (shardsCollected >= 12 && !player.perks.solarMastery) {
      player.perks.solarMastery = true;
      player.maxHp = 140;
      player.hp = 140;
      if (callbacks.onPerkUnlocked) callbacks.onPerkUnlocked("Solar Mastery (+40 Max HP & Full Heal)");
    }
  }

  /* ═══════════════ FRAME UPDATE LOOP ═══════════════ */

  function update(rawDt, input) {
    let dt = Math.min(rawDt, 0.05);
    if (camState.hitStopT > 0) {
      camState.hitStopT = Math.max(0, camState.hitStopT - rawDt);
      dt *= 0.12;
    }
    time += dt;
    if (gameMode === "play" && !camState.photoMode) runTimer += dt;

    const preset = TIME_PRESETS[gfx.timeOfDay] || TIME_PRESETS.golden;
    const sunDir = new THREE.Vector3(...preset.sunDir).normalize();

    atmo.update(time, sunDir);
    waterfall.update(dt, time);
    rain.update(dt, player.pos);
    water.uniforms.uTime.value = time;
    water.uniforms.uPlayerPos.value.copy(player.pos);
    water.uniforms.uPlayerRipple.value = THREE.MathUtils.lerp(
      water.uniforms.uPlayerRipple.value, player.inWater ? 1.0 : 0.0, 1 - Math.exp(-dt * 6)
    );
    foliage.update(dt, time, player.pos);

    if (sanctuary) sanctuary.root.rotation.y = Math.sin(time * 0.15) * 0.05;

    // Update Seal Crystals spin
    for (const sc of sealCrystals) {
      if (sc.broken) continue;
      sc.mesh.rotation.y = time * 2.2;
      sc.mesh.position.y = sc.y + Math.sin(time * 3.0 + sc.x) * 0.22;
    }

    // Update Swirling Updrafts
    for (const u of updraftMeshes) {
      u.group.rotation.y = time * 2.4;
      const s = 1 + Math.sin(time * 4.0 + u.x) * 0.08;
      u.ring.scale.set(s, s, 1);
    }

    // Update Soaring Bird Flock
    for (const b of birds) {
      b.ang += b.speed * dt;
      const x = Math.cos(b.ang) * b.rad, z = Math.sin(b.ang) * b.rad;
      const y = b.y + Math.sin(time * 1.4 + b.rad) * 1.2;
      b.group.position.set(x, y, z);
      b.group.rotation.y = Math.atan2(-Math.sin(b.ang), Math.cos(b.ang));
      if (b.inst) b.inst.mixer.update(dt);
    }

    for (const fl of flickerLights) {
      const base = fl.ref && fl.ref.lit ? 3.5 : fl.base;
      fl.light.intensity = base + Math.sin(time * 8.5 + fl.phase) * 0.25 + Math.cos(time * 15 + fl.phase) * 0.1;
    }

    // Shards pickup
    for (const sh of shards) {
      if (sh.collected) continue;
      if (sh.mixer) sh.mixer.update(dt);
      if (gameMode === "play" && !camState.photoMode && Math.hypot(player.pos.x - sh.x, player.pos.z - sh.z) < 1.95) {
        sh.collected = true;
        shardsCollected++;
        scene.remove(sh.group);
        triggerThreeTouchImpact(new THREE.Vector3(sh.x, sh.y, sh.z), 0xffe68a, 2.5, false);
        emitPopup(new THREE.Vector3(sh.x, sh.y, sh.z), `✦ SHARD ${shardsCollected}/12`, "gold");
        if (callbacks.onShardCollected) callbacks.onShardCollected(shardsCollected, shards.length);
        checkShardPerks();
      }
    }

    if (gameMode === "play" && !camState.photoMode) {
      updatePlayer(dt, input);
      updateEnemies(dt);
      updateBoss(dt);
      updateProjectiles(dt);
      updateShockwaves(dt);
      updateLockOn();
    } else if (player.inst) {
      player.inst.mixer.update(dt);
      lockRing.visible = false;
    }

    // Center shadow frustum around player
    sun.position.copy(player.pos).addScaledVector(sunDir, 58);
    sun.target.position.copy(player.pos);
    sun.target.updateMatrixWorld();

    if (camState.impactFade > 0) {
      camState.impactFade = Math.max(0, camState.impactFade - rawDt);
      impactLight.intensity = Math.max(0, impactLight.intensity * Math.exp(-rawDt * 6.5));
    }
    if (camState.flashAmt > 0) camState.flashAmt = Math.max(0, camState.flashAmt - rawDt * 2.4);
    postFX.compUniforms.uFlash.value = camState.flashAmt;

    // Bursts & Decals
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const p = b.age / b.dur;
      if (p >= 1) {
        scene.remove(b.ring); scene.remove(b.pts);
        b.ring.geometry.dispose(); b.ringMat.dispose(); b.pGeo.dispose(); b.pMat.dispose();
        bursts.splice(i, 1);
        continue;
      }
      const sc = 1 + p * b.maxScale;
      b.ring.scale.set(sc, sc, sc);
      b.ringMat.opacity = (1 - p) * 0.92;
      const attr = b.pts.geometry.attributes.position;
      for (let j = 0; j < attr.count; j++) {
        attr.array[j * 3] += b.vels[j].x * dt;
        attr.array[j * 3 + 1] += b.vels[j].y * dt;
        b.vels[j].y -= 7.8 * dt;
        attr.array[j * 3 + 2] += b.vels[j].z * dt;
      }
      attr.needsUpdate = true;
      b.pMat.opacity = 1 - p;
    }

    for (let i = decals.length - 1; i >= 0; i--) {
      const d = decals[i];
      d.age += dt;
      if (d.age >= d.life) {
        scene.remove(d.mesh); d.mesh.geometry.dispose(); d.mat.dispose();
        decals.splice(i, 1);
        continue;
      }
      if (d.age > d.life - 4) d.mat.opacity = 0.88 * ((d.life - d.age) / 4);
    }

    updateCamera(rawDt, input);

    // STAGE 4: Render REAL Planar Water Reflection before main pass!
    water.renderPlanarReflection(scene, camera, gfx.stage4_water);

    // STAGE 5: Render main scene + multi-pass Bloom/ACES PostFX
    postFX.render(scene, camera, gfx.stage5_atmosphere);
  }

  function updatePlayer(dt, input) {
    player.dashCd = Math.max(0, player.dashCd - dt);
    player.lastDashAge += dt;
    player.pulseCd = Math.max(0, player.pulseCd - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    if (player.charging) {
      player.chargeTime += dt;
      const tCharge = clamp(player.chargeTime / (player.perks.radiantReach ? 0.36 : 0.48), 0, 1);
      chargeRingMat.opacity = 0.25 + tCharge * 0.72;
      const sc = 0.65 + tCharge * 1.15;
      chargeRing.scale.set(sc, sc, 1);
      chargeRingMat.color.setHex(tCharge >= 1 ? 0xfff4a8 : 0xffc858);
    } else {
      chargeRingMat.opacity = 0;
    }

    if (input.camYawDelta) camState.yaw += input.camYawDelta;

    const moveX = input.x || 0, moveZ = input.z || 0;
    const mag = Math.hypot(moveX, moveZ);

    // Sun Glider activation: hold Space while descending!
    player.gliding = !player.grounded && !!input.glideHold && player.vel.y < -0.4;

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vel.x *= Math.exp(-dt * 4.5);
      player.vel.z *= Math.exp(-dt * 4.5);
    } else if (mag > 0.05) {
      const nx = moveX / mag, nz = moveZ / mag;
      const fwdX = -Math.sin(camState.yaw), fwdZ = -Math.cos(camState.yaw);
      const rgtX =  Math.cos(camState.yaw), rgtZ = -Math.sin(camState.yaw);
      const dirX = fwdX * nz + rgtX * nx;
      const dirZ = fwdZ * nz + rgtZ * nx;
      const speed = player.gliding ? (player.perks.skybound ? 12.2 : 10.2) : (input.sprint ? 11.4 : 7.4);
      const accel = 1 - Math.exp(-dt * (player.gliding ? 5.5 : 12));
      player.vel.x = THREE.MathUtils.lerp(player.vel.x, dirX * speed, accel);
      player.vel.z = THREE.MathUtils.lerp(player.vel.z, dirZ * speed, accel);
      player.yaw = lerpAngle(player.yaw, Math.atan2(dirX, dirZ), 1 - Math.exp(-dt * 14));
    } else {
      const drag = Math.exp(-dt * (player.gliding ? 2.5 : 11));
      player.vel.x *= drag;
      player.vel.z *= drag;
    }

    // Wind Updraft Launch!
    for (const u of updraftMeshes) {
      if (Math.hypot(player.pos.x - u.x, player.pos.z - u.z) < 2.2 && player.pos.y < u.y + 13) {
        const lift = player.perks.skybound ? 23.0 : 18.5;
        if (player.vel.y < lift * 0.85) {
          player.vel.y = THREE.MathUtils.lerp(player.vel.y, lift, 1 - Math.exp(-dt * 8));
          player.grounded = false;
          player.jumpsLeft = Math.max(player.jumpsLeft, 1);
        }
      }
    }

    // Gravity vs Sun Glider gentle descent
    if (player.gliding) {
      const maxFall = player.perks.skybound ? -1.75 : -2.65;
      player.vel.y = Math.max(maxFall, player.vel.y - 8.5 * dt);
    } else {
      player.vel.y -= 28.0 * dt;
    }

    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;
    player.pos.y += player.vel.y * dt;

    const r = Math.hypot(player.pos.x, player.pos.z);
    if (r > 61) { player.pos.x = (player.pos.x / r) * 61; player.pos.z = (player.pos.z / r) * 61; }

    for (const c of solidColliders) {
      const dx = player.pos.x - c.x, dz = player.pos.z - c.z;
      const d = Math.hypot(dx, dz), minD = c.r + 0.45;
      if (d < minD && d > 0.001) {
        player.pos.x = c.x + (dx / d) * minD;
        player.pos.z = c.z + (dz / d) * minD;
      }
    }

    const groundY = getWalkHeight(player.pos.x, player.pos.z);
    const floorY = Math.max(groundY, WATER_LEVEL - 0.55);
    if (player.pos.y <= floorY) {
      player.pos.y = floorY;
      player.vel.y = 0;
      player.grounded = true;
      player.gliding = false;
      player.jumpsLeft = 2;
    } else {
      player.grounded = false;
    }

    player.inWater = player.pos.y < WATER_LEVEL + 0.14 && groundY < WATER_LEVEL + 0.05;
    player.group.position.copy(player.pos);
    player.group.rotation.y = player.yaw;

    const hSpeed = Math.hypot(player.vel.x, player.vel.z);
    if (player.inst) {
      player.inst.mixer.update(dt);
      if (player.pulseCd <= 0.30 && player.dashTimer <= 0) {
        if (player.gliding) {
          if (player.clip !== "Glide") { player.clip = "Glide"; playClip(player.inst, "Glide", { loop: true, fade: 0.12 }); }
        } else if (!player.grounded) {
          if (player.clip !== "Jump") { player.clip = "Jump"; playClip(player.inst, "Jump", { loop: false, fade: 0.1 }); }
        } else if (hSpeed > 0.8) {
          player.clip = "Run";
          playClip(player.inst, "Run", { loop: true, fade: 0.12, timeScale: clamp(hSpeed / 6.2, 0.85, 1.85) });
        } else if (player.clip !== "Idle") {
          player.clip = "Idle";
          playClip(player.inst, "Idle", { loop: true, fade: 0.16 });
        }
      }
    }

    if (player.grounded && hSpeed > 1.2) {
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        player.stepTimer = input.sprint ? 0.25 : 0.36;
        if (callbacks.onFootstep) callbacks.onFootstep(player.inWater);
      }
    }
  }

  function damagePlayer(amt, srcPos) {
    if (player.invuln > 0 || player.dashTimer > 0) return;
    player.hp = Math.max(0, player.hp - amt);
    player.invuln = 1.1;
    const knock = player.pos.clone().sub(srcPos).setY(0).normalize().multiplyScalar(10);
    player.vel.x = knock.x; player.vel.z = knock.z; player.vel.y = 4.6;
    triggerThreeTouchImpact(player.pos, 0xc848ff, 2.2, false);
    emitPopup(player.pos, `-${amt}`, "violet");
    if (callbacks.onPlayerHit) callbacks.onPlayerHit(player.hp, player.maxHp);
    if (player.hp <= 0) {
      player.hp = player.maxHp;
      player.pos.set(0, getHeight(0, 25), 25);
      player.vel.set(0, 0, 0);
      if (callbacks.onPlayerRespawn) callbacks.onPlayerRespawn();
    }
  }

  function updateEnemies(dt) {
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.inst) e.inst.mixer.update(dt);

      const toP = player.pos.clone().sub(e.pos);
      const dist = Math.hypot(toP.x, toP.z);

      if (dist < 17.5) {
        const dir = toP.clone().setY(0).normalize();
        e.group.rotation.y = lerpAngle(e.group.rotation.y, Math.atan2(dir.x, dir.z), 1 - Math.exp(-dt * 6));
        e.attackCd -= dt;

        if (e.kind === "archer") {
          // Keeps mid-range & fires reflectable violet Shadow Bolts!
          if (dist < 6.5) {
            e.vel.x = THREE.MathUtils.lerp(e.vel.x, -dir.x * 3.0, dt * 3);
            e.vel.z = THREE.MathUtils.lerp(e.vel.z, -dir.z * 3.0, dt * 3);
          }
          if (e.attackCd <= 0 && dist < 16.5) {
            e.attackCd = 2.8;
            const origin = e.pos.clone().add(new THREE.Vector3(0, 1.65, 0));
            const aim = player.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin);
            spawnProjectile(origin, aim, 15.0, false);
          }
        } else {
          // Sentinel & Gloom Brute melee chase/lunge
          const moveSpd = e.kind === "brute" ? 2.6 : 4.0;
          if (dist < 5.2 && e.attackCd <= 0) {
            e.attackCd = e.kind === "brute" ? 3.1 : 2.5;
            e.lungeT = 0.4;
            e.vel.copy(dir).multiplyScalar(e.kind === "brute" ? 10.5 : 13.5);
            if (e.inst) playClip(e.inst, "Attack", { loop: false, fade: 0.08 });
          } else if (e.lungeT <= 0 && dist > 2.4) {
            e.vel.x = THREE.MathUtils.lerp(e.vel.x, dir.x * moveSpd, dt * 4);
            e.vel.z = THREE.MathUtils.lerp(e.vel.z, dir.z * moveSpd, dt * 4);
          }
        }
      } else {
        const ang = time * 0.65 + e.shrineId * 2.1;
        const tx = e.home.x + Math.cos(ang) * 3.4, tz = e.home.z + Math.sin(ang) * 3.4;
        e.vel.x = THREE.MathUtils.lerp(e.vel.x, (tx - e.pos.x) * 1.3, dt * 3);
        e.vel.z = THREE.MathUtils.lerp(e.vel.z, (tz - e.pos.z) * 1.3, dt * 3);
      }

      if (e.lungeT > 0) e.lungeT -= dt;
      e.vel.multiplyScalar(Math.exp(-dt * 3.2));
      e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
      e.pos.y = Math.max(getHeight(e.pos.x, e.pos.z), WATER_LEVEL) + 0.15;
      e.group.position.copy(e.pos);

      if (e.flashT > 0 && e.inst) {
        e.flashT -= dt;
        for (const m of e.inst.mats) {
          if (m.emissive) {
            m.emissive.setHex(e.flashT > 0 ? 0xffe490 : (m.userData.origEmissiveHex || 0));
            m.emissiveIntensity = e.flashT > 0 ? 2.8 : (m.userData.origEmissiveInt || 0);
          }
        }
      }

      if (dist < (e.kind === "brute" ? 1.85 : 1.35)) {
        damagePlayer(e.kind === "brute" ? 24 : 16, e.pos);
      }
    }
  }

  function updateBoss(dt) {
    if (!boss.active || boss.defeated) return;
    if (boss.inst) boss.inst.mixer.update(dt);

    const toP = player.pos.clone().sub(boss.pos);
    const dist = Math.hypot(toP.x, toP.z);
    boss.group.rotation.y = lerpAngle(boss.group.rotation.y, Math.atan2(toP.x, toP.z), 1 - Math.exp(-dt * 3.2));

    if (boss.flashT > 0 && boss.inst) {
      boss.flashT -= dt;
      for (const m of boss.inst.mats) {
        if (m.emissive) {
          m.emissive.setHex(boss.flashT > 0 ? 0xfff0a0 : (m.userData.origEmissiveHex || 0));
          m.emissiveIntensity = boss.flashT > 0 ? 3.2 : (m.userData.origEmissiveInt || 0);
        }
      }
    }

    if (boss.staggerTimer > 0) {
      boss.staggerTimer -= dt;
      if (boss.staggerTimer <= 0 && boss.inst) playClip(boss.inst, "Idle", { loop: true, fade: 0.2 });
      return;
    }

    if (dist < 32) {
      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        boss.attackTimer = boss.phase === 2 ? 2.4 : 3.2;
        if (Math.random() < 0.5) {
          // Ground Slam Shockwave (Jump / Glide over it!)
          if (boss.inst) playClip(boss.inst, "Slam", { loop: false, fade: 0.1 });
          setTimeout(() => {
            if (!boss.active || boss.defeated) return;
            spawnBossShockwave(boss.pos, 24.0, boss.phase === 2 ? 12.0 : 9.6);
            triggerThreeTouchImpact(boss.pos, 0xff52a8, 5.5, true);
            if (callbacks.onBossSlam) callbacks.onBossSlam();
          }, 420);
        } else {
          // Reflectable Eclipse Orb Barrage!
          const count = boss.phase === 2 ? 4 : 3;
          const baseDir = toP.clone().setY(0).normalize();
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.22;
            const c = Math.cos(spread), s = Math.sin(spread);
            const dVec = new THREE.Vector3(baseDir.x * c - baseDir.z * s, -0.1, baseDir.x * s + baseDir.z * c);
            const orig = boss.pos.clone().add(new THREE.Vector3(0, 2.8, 0));
            spawnProjectile(orig, dVec, 15.5, true);
          }
        }
      }
    }
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.age += dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      pr.mesh.rotation.y += dt * 8;

      let remove = pr.age >= pr.life;
      if (!remove && !pr.reflected) {
        if (pr.pos.distanceTo(player.pos.clone().add(new THREE.Vector3(0, 1.0, 0))) < 1.15) {
          damagePlayer(pr.fromBoss ? 20 : 14, pr.pos);
          remove = true;
        }
      } else if (!remove && pr.reflected) {
        // Reflected golden bolt hits Colossus or enemies!
        if (boss.active && !boss.defeated && pr.pos.distanceTo(boss.pos.clone().add(new THREE.Vector3(0, 2.4, 0))) < 2.6) {
          damageBoss(40, 36);
          remove = true;
        } else {
          for (const e of enemies) {
            if (!e.alive) continue;
            if (pr.pos.distanceTo(e.pos.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.65) {
              e.armored = false;
              damageEnemy(e, 3, pr.pos);
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        scene.remove(pr.mesh);
        pr.mesh.geometry.dispose();
        pr.mat.dispose();
        projectiles.splice(i, 1);
      }
    }
  }

  function updateShockwaves(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += sw.speed * dt;
      sw.mesh.scale.setScalar(sw.r);
      sw.mat.opacity = Math.max(0, (1 - sw.r / sw.maxR) * 0.92);

      // Jump or Glide cleanly over the ground ring!
      if (!sw.hitPlayer) {
        const pd = Math.hypot(player.pos.x - sw.origin.x, player.pos.z - sw.origin.z);
        const heightAbove = player.pos.y - sw.origin.y;
        if (Math.abs(pd - sw.r) < 1.1 && heightAbove < 1.25) {
          sw.hitPlayer = true;
          damagePlayer(22, sw.origin);
        }
      }

      if (sw.r >= sw.maxR) {
        scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        shockwaves.splice(i, 1);
      }
    }
  }

  function updateLockOn() {
    let best = null, bestD = 14.0;
    if (boss.active && !boss.defeated) {
      const d = Math.hypot(player.pos.x - boss.pos.x, player.pos.z - boss.pos.z);
      if (d < 22) { best = { pos: boss.pos, scale: 2.2 }; bestD = d; }
    }
    if (!best) {
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
        if (d < bestD) { bestD = d; best = { pos: e.pos, scale: e.kind === "brute" ? 1.45 : 1.0 }; }
      }
    }
    lockedTarget = best;
    if (best) {
      lockRing.visible = true;
      lockRing.position.set(best.pos.x, best.pos.y + 0.14, best.pos.z);
      const s = best.scale * (1 + Math.sin(time * 6) * 0.08);
      lockRing.scale.set(s, s, 1);
    } else {
      lockRing.visible = false;
    }
  }

  function updateCamera(rawDt, input) {
    if (gameMode === "title") {
      const a = time * 0.13 + 0.5;
      const desiredPos = new THREE.Vector3(Math.sin(a) * 28, 12.5 + Math.sin(time * 0.25) * 1.4, Math.cos(a) * 28);
      camera.position.lerp(desiredPos, 1 - Math.exp(-rawDt * 3.5));
      camera.lookAt(0, 3.8, 0);
      return;
    }

    const hSpeed = Math.hypot(player.vel.x, player.vel.z);
    const targetFov = gfx.stage6_polish
      ? (52 + clamp(hSpeed * 0.65, 0, 9) + (player.dashTimer > 0 ? 7 : 0) + (player.gliding ? 5 : 0))
      : 52;
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-rawDt * 7));
    camera.updateProjectionMatrix();

    const dist = camState.photoMode ? 12.5 : (player.gliding ? 10.2 : camState.dist);
    const offsetX = Math.sin(camState.yaw) * Math.cos(camState.pitch) * dist;
    const offsetZ = Math.cos(camState.yaw) * Math.cos(camState.pitch) * dist;
    const offsetY = Math.sin(camState.pitch) * dist + 1.95;

    const lookAheadX = (gfx.stage6_polish && !camState.photoMode) ? player.vel.x * 0.14 : 0;
    const lookAheadZ = (gfx.stage6_polish && !camState.photoMode) ? player.vel.z * 0.14 : 0;

    const desiredPos = new THREE.Vector3(player.pos.x + offsetX, player.pos.y + offsetY, player.pos.z + offsetZ);
    const minCamY = getHeight(desiredPos.x, desiredPos.z) + 1.4;
    if (desiredPos.y < minCamY) desiredPos.y = minCamY;

    const desiredTgt = new THREE.Vector3(player.pos.x + lookAheadX, player.pos.y + 1.75, player.pos.z + lookAheadZ);

    if (gfx.stage6_polish) {
      camState.pos.lerp(desiredPos, 1 - Math.exp(-rawDt * 7.2));
      camState.target.lerp(desiredTgt, 1 - Math.exp(-rawDt * 10.5));
    } else {
      camState.pos.copy(desiredPos);
      camState.target.copy(desiredTgt);
    }

    camera.position.copy(camState.pos);
    if (camState.shakeT > 0) {
      camState.shakeT = Math.max(0, camState.shakeT - rawDt);
      const decay = camState.shakeT / (camState.shakeDur || 0.01);
      camera.position.x += (Math.random() - 0.5) * camState.shakeMag * decay;
      camera.position.y += (Math.random() - 0.5) * camState.shakeMag * decay;
    }
    camera.lookAt(camState.target);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    postFX.resize(renderer.domElement.width, renderer.domElement.height);
  }

  function startPlay() {
    gameMode = "play";
    runTimer = 0;
    player.pos.set(0, getHeight(0, 25), 25);
    player.vel.set(0, 0, 0);
    camState.pos.set(0, player.pos.y + 5.5, 34);
    camState.target.copy(player.pos);
    if (!gfx.manualTod) applyGraphicsConfig({ timeOfDay: "dawn", manual: false });
  }

  function continueFreeRoam() { gameMode = "play"; }

  function setPhotoMode(on) { camState.photoMode = !!on; }

  function getNearbyShrine() {
    for (const sh of shrines) {
      if (!sh.lit && Math.hypot(player.pos.x - sh.x, player.pos.z - sh.z) < 6.4) return sh;
    }
    return null;
  }

  function getShrineScreenMarkers() {
    const list = [];
    for (const sh of shrines) {
      if (sh.lit) continue;
      const dist = Math.round(Math.hypot(player.pos.x - sh.x, player.pos.z - sh.z));
      if (dist < 10) continue;
      const pt = projectToScreen(new THREE.Vector3(sh.x, sh.y + 6.2, sh.z));
      if (pt.visible) list.push({ id: sh.id, name: sh.name, dist, sealed: sh.sealed, x: pt.x, y: pt.y });
    }
    return list;
  }

  populateWorld();
  applyGraphicsConfig();

  return {
    update,
    resize,
    startPlay,
    continueFreeRoam,
    setPhotoMode,
    triggerJump,
    triggerDash,
    startPulseCharge,
    cancelPulseCharge,
    releaseSolarPulse,
    applyGraphicsConfig,
    getGraphicsConfig: () => ({ ...gfx }),
    getNearbyShrine,
    getShrineScreenMarkers,
    rotateCamera: (dyaw, dpitch) => {
      camState.yaw += dyaw;
      camState.pitch = clamp(camState.pitch + dpitch, 0.14, 0.92);
    },
    getState: () => ({
      hp: player.hp, maxHp: player.maxHp,
      gliding: player.gliding,
      charging: player.charging,
      chargePct: clamp(player.chargeTime / (player.perks.radiantReach ? 0.36 : 0.48), 0, 1),
      perks: { ...player.perks },
      runTimer,
      shrinesLit, shrinesTotal: shrines.length,
      shardsCollected, shardsTotal: shards.length,
      enemiesBanished,
      boss: boss.active && !boss.defeated ? {
        hp: boss.hp, maxHp: boss.maxHp,
        stagger: boss.stagger, staggerMax: boss.staggerMax,
        staggered: boss.staggerTimer > 0, phase: boss.phase
      } : null,
      playerPos: player.pos,
      playerYaw: player.yaw,
      camYaw: camState.yaw,
      shrines,
      shards,
      enemies
    })
  };
}
