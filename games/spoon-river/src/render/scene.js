/* Expanded 3D Oak Hill Cemetery Engine (Three.js + Blender GLBs & Skeletal Animations)
 * Renders all 246 monuments, 15 sculpted landmarks, 8 interactive sittable stone benches,
 * pooled dynamic lighting, pooled animated spirit wisps, perched ravens, and Spoon River valley.
 */
import * as T from '../../vendor/three.js';
import { BENCH_BY_ID, BENCHES, DISTRICTS, LANDMARKS, MONUMENTS, MONUMENT_BY_ID } from '../data/anthology.js';
import {
  buildColliders,
  buildFencePlacements,
  distanceToPath,
  PROP_PLACEMENTS,
  RAVEN_PLACEMENTS,
  resolveMovement,
  SPAWN_POS,
  terrainHeight,
} from '../world/layout.js';
import { loadAnimatedCharacter, loadLibrary } from './assets.js';

const ATMOSPHERES = {
  dusk: {
    sky: 0x161b2e,
    fog: 0x191f33,
    fogDensity: 0.0135,
    hemiSky: 0x7a8fc7,
    hemiGround: 0x2c2520,
    hemiInt: 0.74,
    moonCol: 0xffd5a6,
    moonInt: 1.05,
    moonPos: [-36, 28, -68],
    lanternInt: 5.0,
    riverCol: 0x26344d,
  },
  night: {
    sky: 0x0a0e1b,
    fog: 0x0c1120,
    fogDensity: 0.0165,
    hemiSky: 0x4b6399,
    hemiGround: 0x171a22,
    hemiInt: 0.52,
    moonCol: 0xb9d0ff,
    moonInt: 0.95,
    moonPos: [-28, 34, -70],
    lanternInt: 6.4,
    riverCol: 0x17243b,
  },
  dawn: {
    sky: 0x3b3348,
    fog: 0x4b3f52,
    fogDensity: 0.0115,
    hemiSky: 0xf4c29f,
    hemiGround: 0x3d3832,
    hemiInt: 0.94,
    moonCol: 0xffc796,
    moonInt: 1.35,
    moonPos: [34, 22, -64],
    lanternInt: 3.5,
    riverCol: 0x524c64,
  },
};

export async function createCemeteryScene(canvas, state, callbacks = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new T.Scene();
  const initialAtmo = ATMOSPHERES[state.atmosphere] || ATMOSPHERES.dusk;
  scene.background = new T.Color(initialAtmo.sky);
  scene.fog = new T.FogExp2(initialAtmo.fog, initialAtmo.fogDensity);

  const camera = new T.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.15, 118);

  // --- Lighting ---
  const hemi = new T.HemisphereLight(initialAtmo.hemiSky, initialAtmo.hemiGround, initialAtmo.hemiInt);
  scene.add(hemi);

  const moonLight = new T.DirectionalLight(initialAtmo.moonCol, initialAtmo.moonInt);
  moonLight.position.set(...initialAtmo.moonPos);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 160;
  const sBound = 42;
  moonLight.shadow.camera.left = -sBound;
  moonLight.shadow.camera.right = sBound;
  moonLight.shadow.camera.top = sBound;
  moonLight.shadow.camera.bottom = -sBound;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);
  scene.add(moonLight.target);

  const rimLight = new T.DirectionalLight(0x88a2d6, 0.30);
  rimLight.position.set(24, 14, 48);
  scene.add(rimLight);

  // --- Soft Radial Glow Sprite Texture ---
  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,244,210,0.85)');
    g.addColorStop(0.7, 'rgba(255,214,130,0.22)');
    g.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }
  const glowTex = makeGlowTexture();

  // --- Sky: Crescent Moon & Twinkling Stars ---
  const moonMesh = new T.Mesh(
    new T.SphereGeometry(3.4, 20, 14),
    new T.MeshBasicMaterial({ color: 0xfff1cf, fog: false }),
  );
  moonMesh.position.set(-34, 32, -108);
  scene.add(moonMesh);

  const moonHalo = new T.Mesh(
    new T.RingGeometry(3.5, 6.8, 32),
    new T.MeshBasicMaterial({ color: 0xffe4b5, transparent: true, opacity: 0.16, side: T.DoubleSide, fog: false, depthWrite: false }),
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.lookAt(0, 4, 0);
  scene.add(moonHalo);

  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 118 + Math.random() * 18;
    starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 6;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
  }
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const stars = new T.Points(
    starGeo,
    new T.PointsMaterial({ color: 0xe6eaff, size: 0.95, map: glowTex, transparent: true, opacity: 0.84, depthWrite: false, blending: T.AdditiveBlending, fog: false }),
  );
  scene.add(stars);

  // --- Expanded Oak Hill Terrain with Vertex-Painted Gravel Avenues & Mossy Turf ---
  const terrainGeo = new T.PlaneGeometry(176, 176, 128, 128);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const grassA = new T.Color(0x273528);
  const grassB = new T.Color(0x36412b);
  const gravel = new T.Color(0x6e6454);
  const plaza = new T.Color(0x787061);
  const valley = new T.Color(0x1c2824);
  const tmpCol = new T.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) - 6;
    posAttr.setZ(i, z);
    const y = terrainHeight(x, z);
    posAttr.setY(i, y);

    const pd = distanceToPath(x, z);
    const noise = (Math.sin(x * 0.27 + z * 0.23) + Math.cos(x * 0.16 - z * 0.31)) * 0.25 + 0.5;
    tmpCol.copy(grassA).lerp(grassB, noise);
    if (z < -53) {
      tmpCol.lerp(valley, Math.min(1, (-53 - z) / 16));
    }
    // Stone plaza circle around the Tiered Stone Fountain
    const fDist = Math.hypot(x, z - 14);
    if (fDist < 5.6) {
      tmpCol.lerp(plaza, Math.min(1, (5.6 - fDist) / 2.2) * 0.85);
    }
    if (pd < 2.05 && z > -50.5 && z < 53) {
      const pt = 1 - Math.max(0, (pd - 1.0) / 1.05);
      tmpCol.lerp(gravel, pt * 0.85);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new T.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new T.Mesh(terrainGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // --- The Spoon River Shimmering in the Valley Below ---
  const riverMat = new T.MeshStandardMaterial({
    color: initialAtmo.riverCol,
    roughness: 0.22,
    metalness: 0.55,
    emissive: 0x162238,
    emissiveIntensity: 0.45,
  });
  const river = new T.Mesh(new T.PlaneGeometry(240, 34), riverMat);
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(0, -4.6, -78);
  scene.add(river);

  const farHillGeo = new T.PlaneGeometry(250, 44, 48, 8);
  farHillGeo.rotateX(-Math.PI * 0.5);
  const fPos = farHillGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const ridge = Math.max(0, -z * 0.30) + Math.sin(x * 0.045) * 3.0 + Math.cos(x * 0.11) * 1.4;
    fPos.setY(i, -4.8 + ridge);
  }
  farHillGeo.computeVertexNormals();
  const farHills = new T.Mesh(farHillGeo, new T.MeshStandardMaterial({ color: 0x1c2529, roughness: 0.95 }));
  farHills.position.set(0, 0, -108);
  scene.add(farHills);

  // --- Load All Blender GLB Libraries & Rigged Animated Characters ---
  const [tombsLib, propsLib, walker] = await Promise.all([
    loadLibrary('tombs'),
    loadLibrary('props'),
    loadAnimatedCharacter('walker'),
  ]);

  // --- Place All 246 Monuments ---
  const monumentEntries = new Map();
  const hitMeshes = [];
  const hitCylGeo = new T.CylinderGeometry(1.0, 1.0, 2.3, 8);
  const hitArchGeo = new T.CylinderGeometry(0.85, 0.85, 1.15, 8);
  const hitMat = new T.MeshBasicMaterial({ visible: false });

  const offeringTemplate = propsLib.clone('candle_offering');
  const candleHaloGeo = new T.SphereGeometry(0.18, 8, 6);
  const candleHaloMat = new T.MeshBasicMaterial({
    color: 0xffc864, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending,
  });

  // Shared active highlight ring moved dynamically to nearest/guided monument or bench
  const ringGeo = new T.RingGeometry(0.92, 1.10, 32).rotateX(-Math.PI * 0.5);
  const nearRingMat = new T.MeshBasicMaterial({ color: 0xe9c46a, transparent: true, opacity: 0.0, side: T.DoubleSide, depthWrite: false });
  const nearRing = new T.Mesh(ringGeo, nearRingMat);
  scene.add(nearRing);

  const guidedRingMat = new T.MeshBasicMaterial({ color: 0x9cd0ff, transparent: true, opacity: 0.0, side: T.DoubleSide, depthWrite: false });
  const guidedRing = new T.Mesh(ringGeo, guidedRingMat);
  scene.add(guidedRing);

  for (const m of MONUMENTS) {
    const group = new T.Group();
    const y = terrainHeight(m.x, m.z);
    group.position.set(m.x, y, m.z);
    group.rotation.y = m.rotY;

    const mesh = tombsLib.clone(m.model) || tombsLib.clone('headstone_arch');
    group.add(mesh);

    const hit = new T.Mesh(m.id === 'the-hill' ? hitArchGeo : hitCylGeo, hitMat);
    hit.position.y = m.id === 'the-hill' ? 0.58 : 1.15;
    hit.userData.monumentId = m.id;
    group.add(hit);
    hitMeshes.push(hit);

    scene.add(group);
    monumentEntries.set(m.id, { data: m, group, offering: null, candleHalo: null });
  }

  function ensureCandleVisual(id) {
    const entry = monumentEntries.get(id);
    if (!entry) return;
    const lit = state.hasCandle(id);
    if (lit && !entry.offering) {
      const off = offeringTemplate.clone(true);
      off.position.set(id === 'the-hill' ? 0.65 : 0.42, 0.02, id === 'the-hill' ? 0.65 : 0.48);
      entry.group.add(off);
      const halo = new T.Mesh(candleHaloGeo, candleHaloMat);
      halo.position.set(off.position.x, 0.34, off.position.z);
      entry.group.add(halo);
      entry.offering = off;
      entry.candleHalo = halo;
    } else if (entry.offering) {
      entry.offering.visible = lit;
      entry.candleHalo.visible = lit;
    }
  }
  for (const m of MONUMENTS) ensureCandleVisual(m.id);

  // --- Place All 8 Interactive Sittable Stone Benches ---
  const benchHitGeo = new T.BoxGeometry(2.1, 1.3, 1.2);
  for (const b of BENCHES) {
    const group = new T.Group();
    const y = terrainHeight(b.x, b.z);
    group.position.set(b.x, y, b.z);
    group.rotation.y = b.rotY;

    const obj = propsLib.clone('stone_bench');
    if (obj) group.add(obj);

    const hit = new T.Mesh(benchHitGeo, hitMat);
    hit.position.y = 0.65;
    hit.userData.benchId = b.id;
    group.add(hit);
    hitMeshes.push(hit);

    scene.add(group);
  }

  // --- Place Named Landmarks, Trees, Lamps, Weeds & Entrance Fences ---
  const lightSources = [
    { x: 0, y: terrainHeight(0, 44) + 2.2, z: 44, color: 0xffbe66, base: 3.2, dist: 15, phase: 0.4 },
  ];
  for (const p of [...PROP_PLACEMENTS, ...buildFencePlacements()]) {
    const obj = propsLib.clone(p.type);
    if (!obj) continue;
    const y = terrainHeight(p.x, p.z);
    obj.position.set(p.x, y, p.z);
    obj.rotation.y = p.rotY || 0;
    if (p.scale && p.scale !== 1) obj.scale.setScalar(p.scale);
    if (p.type === 'iron_fence' || p.type === 'wild_weeds') {
      obj.traverse(c => { if (c.isMesh) c.castShadow = false; });
    }
    scene.add(obj);
    if (p.light) {
      const lx = p.type === 'lantern_post' ? p.x + Math.cos(-(p.rotY || 0)) * 0.52 : p.x;
      const lz = p.type === 'lantern_post' ? p.z + Math.sin(-(p.rotY || 0)) * 0.52 : p.z;
      lightSources.push({
        x: lx,
        y: y + (p.lightY || 2.5),
        z: lz,
        color: p.lightColor || 0xffb85c,
        base: p.type === 'hillside_chapel' ? 3.8 : 2.6,
        dist: p.type === 'hillside_chapel' ? 18 : 13,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  // Pool of 6 dynamic PointLights bound to the 6 nearest lamp/landmark light sources for silky 60fps!
  const pooledLights = [];
  for (let i = 0; i < 6; i++) {
    const pt = new T.PointLight(0xffb85c, 2.4, 14, 1.5);
    scene.add(pt);
    pooledLights.push({ light: pt, src: null });
  }

  // --- Pool of 10 Blender-Rigged Animated Spirit Echoes occupying nearest unread tombs ---
  const spiritPool = [];
  for (let i = 0; i < 10; i++) {
    const sp = await loadAnimatedCharacter('spirit', { castShadow: false, receiveShadow: false, spiritOpacity: 0.85 });
    sp.root.scale.setScalar(0.74);
    sp.root.visible = false;
    sp.play('hover', { timeScale: 0.78 + Math.random() * 0.3 });
    scene.add(sp.root);
    spiritPool.push({ rig: sp, monumentId: null });
  }

  // --- Place Animated Blender Ravens ---
  const ravens = [];
  for (const rp of RAVEN_PLACEMENTS) {
    const r = await loadAnimatedCharacter('raven');
    if (rp.onMonument && monumentEntries.has(rp.onMonument)) {
      const entry = monumentEntries.get(rp.onMonument);
      r.root.position.set(...rp.localPos);
      r.root.rotation.y = rp.rotY;
      entry.group.add(r.root);
    } else {
      r.root.position.set(rp.x, terrainHeight(rp.x, rp.z) + rp.yOffset, rp.z);
      r.root.rotation.y = rp.rotY;
      scene.add(r.root);
    }
    r.play('idle', { timeScale: 0.8 + Math.random() * 0.3 });
    ravens.push({ rig: r, x: rp.x, z: rp.z, cooldown: 0 });
  }

  // --- Playable Chronicler (Walker) + Dynamic Brass Lantern Light ---
  const player = {
    x: SPAWN_POS.x,
    z: SPAWN_POS.z,
    y: terrainHeight(SPAWN_POS.x, SPAWN_POS.z),
    rotY: SPAWN_POS.rotY,
    speed: 0,
    walkTarget: null,
    readingId: null,
    sittingBenchId: null,
    stepTimer: 0,
  };
  walker.root.position.set(player.x, player.y, player.z);
  walker.root.rotation.y = player.rotY;
  walker.play('idle');
  scene.add(walker.root);

  const lanternLight = new T.PointLight(0xffc366, initialAtmo.lanternInt, 14.5, 1.45);
  scene.add(lanternLight);

  const lanternHalo = new T.Mesh(
    new T.SphereGeometry(0.22, 10, 8),
    new T.MeshBasicMaterial({ color: 0xffcf70, transparent: true, opacity: 0.24, depthWrite: false, blending: T.AdditiveBlending }),
  );
  scene.add(lanternHalo);

  // --- Particles: Drifting Autumn Leaves & Firefly Spirit Motes (follow around player!) ---
  const leafCount = 110;
  const leafGeo = new T.PlaneGeometry(0.14, 0.09);
  const leafMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
  const leafMesh = new T.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafPalette = [0xc85a2e, 0xdc8832, 0x9e3824, 0xe2b24b];
  const leaves = [];
  const dummy = new T.Object3D();
  for (let i = 0; i < leafCount; i++) {
    leafMesh.setColorAt(i, new T.Color(leafPalette[i % leafPalette.length]));
    const lx = player.x + (Math.random() - 0.5) * 48;
    const lz = player.z + (Math.random() - 0.5) * 48;
    leaves.push({
      x: lx,
      y: terrainHeight(lx, lz) + 1 + Math.random() * 9,
      z: lz,
      vx: 0.22 + Math.random() * 0.25,
      vy: -(0.35 + Math.random() * 0.35),
      vz: -0.1 + (Math.random() - 0.5) * 0.2,
      spin: (Math.random() - 0.5) * 2.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
  leafMesh.instanceColor.needsUpdate = true;
  scene.add(leafMesh);

  const moteCount = 120;
  const motePos = new Float32Array(moteCount * 3);
  const moteBase = [];
  for (let i = 0; i < moteCount; i++) {
    const ox = (Math.random() - 0.5) * 60;
    const oz = (Math.random() - 0.5) * 60;
    moteBase.push({ ox, oz, h: 0.6 + Math.random() * 3.4, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.8 });
  }
  const moteGeo = new T.BufferGeometry();
  moteGeo.setAttribute('position', new T.BufferAttribute(motePos, 3));
  const motes = new T.Points(
    moteGeo,
    new T.PointsMaterial({ color: 0xffe094, size: 0.36, map: glowTex, transparent: true, opacity: 0.88, depthWrite: false, blending: T.AdditiveBlending }),
  );
  motes.frustumCulled = false;
  scene.add(motes);

  // --- Spirit Guide Firefly Ribbon (only shown when explicitly guiding to a tomb) ---
  const guideCount = 34;
  const guidePos = new Float32Array(guideCount * 3);
  const guideGeo = new T.BufferGeometry();
  guideGeo.setAttribute('position', new T.BufferAttribute(guidePos, 3));
  const guidePoints = new T.Points(
    guideGeo,
    new T.PointsMaterial({ color: 0xffdc7d, size: 0.48, map: glowTex, transparent: true, opacity: 0.92, depthWrite: false, blending: T.AdditiveBlending }),
  );
  guidePoints.visible = false;
  guidePoints.frustumCulled = false;
  scene.add(guidePoints);

  const destRing = new T.Mesh(
    new T.RingGeometry(0.28, 0.38, 24).rotateX(-Math.PI * 0.5),
    new T.MeshBasicMaterial({ color: 0xf4d078, transparent: true, opacity: 0.65, side: T.DoubleSide, depthWrite: false }),
  );
  destRing.visible = false;
  scene.add(destRing);

  // --- Camera Orbit & Smooth Follow State ---
  const camState = {
    yaw: 0,
    pitch: 0.36,
    dist: 6.4,
    lookAt: new T.Vector3(player.x, player.y + 1.2, player.z),
  };

  const colliders = buildColliders();
  const raycaster = new T.Raycaster();
  const pointerNdc = new T.Vector2();
  const tmpVec = new T.Vector3();

  state.subscribe(() => {
    for (const m of MONUMENTS) ensureCandleVisual(m.id);
    reassignPools(true);
  });

  // Atmosphere target transition
  let currentAtmoKey = state.atmosphere;
  const targetSky = new T.Color(initialAtmo.sky);
  const targetFog = new T.Color(initialAtmo.fog);
  const targetHemiSky = new T.Color(initialAtmo.hemiSky);
  const targetHemiGnd = new T.Color(initialAtmo.hemiGround);
  const targetMoon = new T.Color(initialAtmo.moonCol);
  const targetRiver = new T.Color(initialAtmo.riverCol);

  function applyAtmosphereTarget(mode) {
    const a = ATMOSPHERES[mode] || ATMOSPHERES.dusk;
    currentAtmoKey = mode;
    targetSky.setHex(a.sky);
    targetFog.setHex(a.fog);
    targetHemiSky.setHex(a.hemiSky);
    targetHemiGnd.setHex(a.hemiGround);
    targetMoon.setHex(a.moonCol);
    targetRiver.setHex(a.riverCol);
  }

  let nearestInteract = null; // { kind: 'monument'|'bench', data }
  let activeDistrictId = 'gate';
  let elapsed = 0;
  let poolTimer = 0;

  function reassignPools(force = false) {
    // 1. Bind 6 pooled lights to 6 nearest lamp/landmark light sources
    const sortedLights = lightSources
      .map(s => ({ s, d: (s.x - player.x) ** 2 + (s.z - player.z) ** 2 }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < pooledLights.length; i++) {
      const item = sortedLights[i]?.s;
      if (!item) continue;
      pooledLights[i].src = item;
      pooledLights[i].light.position.set(item.x, item.y, item.z);
      pooledLights[i].light.color.setHex(item.color);
      pooledLights[i].light.distance = item.dist;
    }

    // 2. Bind 10 pooled animated Spirit Echoes to nearest unread monuments (plus guided)
    const candidates = [];
    for (const m of MONUMENTS) {
      const guided = state.guidedId === m.id;
      if (state.isRead(m.id) && !guided) continue;
      const dSq = (m.x - player.x) ** 2 + (m.z - player.z) ** 2;
      if (dSq < 34 * 34 || guided) {
        candidates.push({ m, score: guided ? -1 : dSq });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    const chosen = candidates.slice(0, spiritPool.length);
    for (let i = 0; i < spiritPool.length; i++) {
      const slot = spiritPool[i];
      const pick = chosen[i]?.m;
      if (!pick) {
        slot.rig.root.visible = false;
        slot.monumentId = null;
        continue;
      }
      slot.rig.root.visible = true;
      if (slot.monumentId !== pick.id || force) {
        slot.monumentId = pick.id;
        const y = terrainHeight(pick.x, pick.z);
        const ox = pick.id === 'the-hill' ? 0 : -0.62 * Math.cos(pick.rotY) + 0.36 * Math.sin(pick.rotY);
        const oz = pick.id === 'the-hill' ? 0.3 : 0.62 * Math.sin(pick.rotY) + 0.36 * Math.cos(pick.rotY);
        slot.rig.root.position.set(pick.x + ox, y + 0.24, pick.z + oz);
        slot.rig.root.scale.setScalar(state.guidedId === pick.id ? 0.94 : 0.72);
      }
    }
  }
  reassignPools(true);

  function findNearestInteractable() {
    let best = null;
    let bestDist = Infinity;
    for (const m of MONUMENTS) {
      const d = Math.hypot(player.x - m.x, player.z - m.z);
      const reach = m.id === 'the-hill' ? 4.4 : 3.15;
      if (d < reach && d < bestDist) {
        best = { kind: 'monument', data: m };
        bestDist = d;
      }
    }
    for (const b of BENCHES) {
      const d = Math.hypot(player.x - b.x, player.z - b.z);
      if (d < 2.9 && d - 0.35 < bestDist) {
        best = { kind: 'bench', data: b };
        bestDist = d - 0.35;
      }
    }
    return best;
  }

  function detectDistrictAndLandmark() {
    let bestLm = LANDMARKS[0];
    let bestD = Infinity;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(player.x - lm.x, player.z - lm.z);
      if (d < bestD) {
        bestD = d;
        bestLm = lm;
      }
    }
    if (bestLm && bestLm.district !== activeDistrictId) {
      activeDistrictId = bestLm.district;
      callbacks.onDistrictChange?.(activeDistrictId, bestLm);
    }
  }

  function faceTarget(tx, tz) {
    const dx = tx - player.x;
    const dz = tz - player.z;
    if (dx * dx + dz * dz > 0.01) {
      player.rotY = Math.atan2(dx, dz);
    }
  }

  function sitOnBench(benchId) {
    const b = BENCH_BY_ID[benchId];
    if (!b) return;
    player.sittingBenchId = benchId;
    player.walkTarget = null;
    player.readingId = null;
    destRing.visible = false;
    // Place walker smoothly on the bench seat facing outward along bench.rotY
    const seatForward = 0.08;
    player.x = b.x + Math.sin(b.rotY) * seatForward;
    player.z = b.z + Math.cos(b.rotY) * seatForward;
    player.y = terrainHeight(b.x, b.z) + 0.02;
    player.rotY = b.rotY;
    walker.play('sit', { fade: 0.3 });
    callbacks.onSitChange?.(b);
  }

  function standUp() {
    if (!player.sittingBenchId) return;
    const b = BENCH_BY_ID[player.sittingBenchId];
    player.sittingBenchId = null;
    if (b) {
      // Step cleanly in front of the bench
      const sx = b.x + Math.sin(b.rotY) * 1.15;
      const sz = b.z + Math.cos(b.rotY) * 1.15;
      const pos = resolveMovement(sx, sz, colliders);
      player.x = pos.x;
      player.z = pos.z;
      player.y = terrainHeight(pos.x, pos.z);
    }
    walker.play('idle', { fade: 0.25 });
    callbacks.onSitChange?.(null);
  }

  function update(dt, moveInput) {
    const clampedDt = Math.min(dt, 0.10);
    elapsed += clampedDt;
    poolTimer += clampedDt;

    if (state.atmosphere !== currentAtmoKey) applyAtmosphereTarget(state.atmosphere);
    const atmo = ATMOSPHERES[currentAtmoKey] || ATMOSPHERES.dusk;
    const lerpA = Math.min(1, clampedDt * 2.2);
    scene.background.lerp(targetSky, lerpA);
    scene.fog.color.lerp(targetFog, lerpA);
    scene.fog.density += (atmo.fogDensity - scene.fog.density) * lerpA;
    hemi.color.lerp(targetHemiSky, lerpA);
    hemi.groundColor.lerp(targetHemiGnd, lerpA);
    hemi.intensity += (atmo.hemiInt - hemi.intensity) * lerpA;
    moonLight.color.lerp(targetMoon, lerpA);
    moonLight.intensity += (atmo.moonInt - moonLight.intensity) * lerpA;
    riverMat.color.lerp(targetRiver, lerpA);

    // Keep shadow frustum centered near the player across the expanded 130m hilltop!
    moonLight.target.position.set(player.x, player.y, player.z);
    moonLight.position.set(player.x + atmo.moonPos[0] * 0.85, player.y + atmo.moonPos[1], player.z + atmo.moonPos[2] * 0.85);

    const mx = moveInput.x;
    const mz = moveInput.z;
    const hasManualInput = Math.hypot(mx, mz) > 0.08;

    // Pressing movement keys while seated smoothly stands up from the stone bench!
    if (player.sittingBenchId && hasManualInput) {
      standUp();
    }

    if (hasManualInput) {
      player.walkTarget = null;
      destRing.visible = false;
    }

    let vx = 0;
    let vz = 0;
    const walkSpeed = 5.1; // brisk, comfortable stroll across the expanded cemetery

    if (!player.readingId && !player.sittingBenchId && !walker.busy) {
      if (hasManualInput) {
        const len = Math.min(1, Math.hypot(mx, mz));
        const nx = mx / (Math.hypot(mx, mz) || 1);
        const nz = mz / (Math.hypot(mx, mz) || 1);
        const sinY = Math.sin(camState.yaw);
        const cosY = Math.cos(camState.yaw);
        vx = (nx * cosY + nz * sinY) * walkSpeed * len;
        vz = (-nx * sinY + nz * cosY) * walkSpeed * len;
      } else if (player.walkTarget) {
        const dx = player.walkTarget.x - player.x;
        const dz = player.walkTarget.z - player.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = player.walkTarget.monumentId ? 2.1 : (player.walkTarget.benchId ? 1.85 : 0.35);
        if (dist <= stopDist) {
          const monId = player.walkTarget.monumentId;
          const benchId = player.walkTarget.benchId;
          player.walkTarget = null;
          destRing.visible = false;
          if (monId && callbacks.onArriveMonument) callbacks.onArriveMonument(monId);
          else if (benchId) sitOnBench(benchId);
        } else {
          vx = (dx / dist) * walkSpeed;
          vz = (dz / dist) * walkSpeed;
        }
      }
    }

    const speed = Math.hypot(vx, vz);
    player.speed = speed;

    if (speed > 0.08) {
      const next = resolveMovement(player.x + vx * clampedDt, player.z + vz * clampedDt, colliders);
      player.x = next.x;
      player.z = next.z;
      player.y = terrainHeight(player.x, player.z);

      const desiredYaw = Math.atan2(vx, vz);
      let diff = desiredYaw - player.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.rotY += diff * Math.min(1, clampedDt * 11);

      walker.play('walk', { timeScale: 0.96 + (speed / walkSpeed) * 0.28 });

      player.stepTimer += clampedDt;
      if (player.stepTimer >= 0.40) {
        player.stepTimer = 0;
        callbacks.onFootstep?.(distanceToPath(player.x, player.z) < 1.9 ? 'gravel' : 'grass');
      }
    } else {
      player.stepTimer = 0.28;
      if (player.sittingBenchId) walker.play('sit');
      else if (player.readingId) walker.play('read');
      else walker.play('idle');
    }

    walker.root.position.set(player.x, player.y, player.z);
    walker.root.rotation.y = player.rotY;
    walker.update(clampedDt);

    // Dynamic brass lantern light tracked to the Blender `lantern` bone
    if (walker.bones.lantern) {
      walker.bones.lantern.getWorldPosition(tmpVec);
      tmpVec.y -= 0.16;
    } else {
      tmpVec.set(player.x, player.y + 1.1, player.z);
    }
    const flicker = 1.0 + Math.sin(elapsed * 7.3) * 0.06 + Math.cos(elapsed * 13.1) * 0.04;
    lanternLight.position.copy(tmpVec);
    lanternLight.intensity = atmo.lanternInt * flicker;
    lanternHalo.position.copy(tmpVec);
    lanternHalo.scale.setScalar(0.92 + flicker * 0.12);

    // Refresh light & spirit pools periodically as player explores
    if (poolTimer >= 0.45) {
      poolTimer = 0;
      reassignPools(false);
      detectDistrictAndLandmark();
    }

    for (const p of pooledLights) {
      if (p.src) {
        p.light.intensity = p.src.base * (0.94 + Math.sin(elapsed * 4.5 + p.src.phase) * 0.06);
      }
    }

    for (const sp of spiritPool) {
      if (sp.rig.root.visible) sp.rig.update(clampedDt);
    }

    for (const rv of ravens) {
      rv.rig.update(clampedDt);
      if (rv.cooldown > 0) rv.cooldown -= clampedDt;
      const d = Math.hypot(player.x - rv.x, player.z - rv.z);
      if (d < 5.5 && rv.cooldown <= 0 && !rv.rig.busy) {
        rv.rig.play('caw', { once: true });
        rv.cooldown = 14 + Math.random() * 10;
      }
    }

    // Drifting autumn leaves recycling gently around the player
    for (let i = 0; i < leafCount; i++) {
      const l = leaves[i];
      l.x += (l.vx + Math.sin(elapsed * 0.9 + l.phase) * 0.25) * clampedDt;
      l.y += l.vy * clampedDt;
      l.z += (l.vz + Math.cos(elapsed * 0.7 + l.phase) * 0.18) * clampedDt;
      const ground = terrainHeight(l.x, l.z);
      if (l.y < ground + 0.05 || Math.abs(l.x - player.x) > 32 || Math.abs(l.z - player.z) > 32) {
        l.x = player.x + (Math.random() - 0.5) * 48;
        l.z = player.z + (Math.random() - 0.5) * 48;
        l.y = terrainHeight(l.x, l.z) + 6 + Math.random() * 6;
      }
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(elapsed * l.spin + l.phase, elapsed * 0.8 + l.phase, Math.sin(elapsed + l.phase) * 0.9);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;

    // Firefly spirit motes orbiting around player's region of Oak Hill
    const mArr = moteGeo.attributes.position.array;
    const baseCellX = Math.round(player.x / 18) * 18;
    const baseCellZ = Math.round(player.z / 18) * 18;
    for (let i = 0; i < moteCount; i++) {
      const b = moteBase[i];
      const mxp = baseCellX + b.ox + Math.sin(elapsed * b.speed + b.phase) * 0.8;
      const mzp = baseCellZ + b.oz + Math.cos(elapsed * b.speed * 0.8 + b.phase) * 0.8;
      mArr[i * 3] = mxp;
      mArr[i * 3 + 1] = terrainHeight(mxp, mzp) + b.h + Math.sin(elapsed * b.speed * 1.3 + b.phase) * 0.35;
      mArr[i * 3 + 2] = mzp;
    }
    moteGeo.attributes.position.needsUpdate = true;

    // Optional Spirit Guide Firefly Ribbon (only active if user explicitly asked to guide lantern)
    if (state.guidedId && MONUMENT_BY_ID[state.guidedId]) {
      const target = MONUMENT_BY_ID[state.guidedId];
      guidePoints.visible = true;
      const gArr = guideGeo.attributes.position.array;
      for (let i = 0; i < guideCount; i++) {
        const rawT = ((i / guideCount) + (elapsed * 0.20)) % 1.0;
        const gx = player.x + (target.x - player.x) * rawT + Math.sin(rawT * Math.PI * 4 + elapsed * 2) * 0.55 * Math.sin(rawT * Math.PI);
        const gz = player.z + (target.z - player.z) * rawT + Math.cos(rawT * Math.PI * 3 + elapsed * 1.8) * 0.45 * Math.sin(rawT * Math.PI);
        const gy = terrainHeight(gx, gz) + 0.95 + Math.sin(rawT * Math.PI) * 1.35;
        gArr[i * 3] = gx;
        gArr[i * 3 + 1] = gy;
        gArr[i * 3 + 2] = gz;
      }
      guideGeo.attributes.position.needsUpdate = true;
      guidedRing.position.set(target.x, terrainHeight(target.x, target.z) + 0.08, target.z);
      guidedRing.scale.setScalar(target.id === 'the-hill' ? 1.9 : 1.0);
      guidedRingMat.opacity = 0.48 + Math.sin(elapsed * 3.5) * 0.16;
    } else {
      guidePoints.visible = false;
      guidedRingMat.opacity = 0.0;
    }

    // Nearest tomb or bench detection
    const prevKey = nearestInteract ? `${nearestInteract.kind}:${nearestInteract.data.id}` : null;
    nearestInteract = player.sittingBenchId ? null : findNearestInteractable();
    const nextKey = nearestInteract ? `${nearestInteract.kind}:${nearestInteract.data.id}` : null;
    if (prevKey !== nextKey) {
      callbacks.onNearInteractable?.(nearestInteract);
    }

    if (nearestInteract) {
      const d = nearestInteract.data;
      nearRing.position.set(d.x, terrainHeight(d.x, d.z) + 0.08, d.z);
      nearRing.scale.setScalar(d.id === 'the-hill' ? 1.9 : 1.0);
      nearRingMat.color.setHex(nearestInteract.kind === 'bench' ? 0x9cd8b8 : 0xe9c46a);
      nearRingMat.opacity = 0.65 + Math.sin(elapsed * 4) * 0.15;
    } else {
      nearRingMat.opacity += (0 - nearRingMat.opacity) * Math.min(1, clampedDt * 8);
    }

    if (destRing.visible) {
      destRing.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.12);
    }

    // Smooth third-person orbit camera (pulls slightly closer when reading, serene wider view when seated on a bench)
    const desiredDist = player.readingId ? 4.3 : (player.sittingBenchId ? 5.6 : camState.dist);
    const desiredLookY = player.y + (player.sittingBenchId ? 1.05 : (player.readingId ? 1.35 : 1.25));
    camState.lookAt.x += (player.x - camState.lookAt.x) * Math.min(1, clampedDt * 6.5);
    camState.lookAt.y += (desiredLookY - camState.lookAt.y) * Math.min(1, clampedDt * 6.5);
    camState.lookAt.z += (player.z - camState.lookAt.z) * Math.min(1, clampedDt * 6.5);

    const hDist = Math.cos(camState.pitch) * desiredDist;
    const vDist = Math.sin(camState.pitch) * desiredDist;
    const cx = camState.lookAt.x + Math.sin(camState.yaw) * hDist;
    const cz = camState.lookAt.z + Math.cos(camState.yaw) * hDist;
    const minGroundY = terrainHeight(cx, cz) + 0.65;
    const cy = Math.max(minGroundY, camState.lookAt.y + vDist);

    camera.position.set(cx, cy, cz);
    camera.lookAt(camState.lookAt);

    renderer.render(scene, camera);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);

  return {
    update,
    resize,
    orbit(dx, dy) {
      camState.yaw -= dx * 0.0055;
      camState.pitch = Math.max(0.14, Math.min(0.95, camState.pitch + dy * 0.0045));
    },
    zoom(delta) {
      camState.dist = Math.max(3.6, Math.min(12.5, camState.dist + delta * 0.004));
    },
    handleTap(clientX, clientY) {
      if (player.sittingBenchId) standUp();
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length) {
        const ud = hits[0].object.userData;
        if (ud.monumentId) {
          const m = MONUMENT_BY_ID[ud.monumentId];
          if (m) {
            const d = Math.hypot(player.x - m.x, player.z - m.z);
            if (d <= (m.id === 'the-hill' ? 4.4 : 3.2)) {
              callbacks.onArriveMonument?.(m.id);
            } else {
              player.walkTarget = { x: m.x, z: m.z, monumentId: m.id, benchId: null };
              destRing.position.set(m.x, terrainHeight(m.x, m.z) + 0.08, m.z);
              destRing.visible = true;
            }
            return true;
          }
        }
        if (ud.benchId) {
          const b = BENCH_BY_ID[ud.benchId];
          if (b) {
            const d = Math.hypot(player.x - b.x, player.z - b.z);
            if (d <= 2.7) {
              sitOnBench(b.id);
            } else {
              player.walkTarget = { x: b.x, z: b.z, monumentId: null, benchId: b.id };
              destRing.position.set(b.x, terrainHeight(b.x, b.z) + 0.08, b.z);
              destRing.visible = true;
            }
            return true;
          }
        }
      }

      const hitGround = raycaster.intersectObject(terrain, false);
      if (hitGround.length) {
        const pt = hitGround[0].point;
        const clamped = resolveMovement(pt.x, pt.z, colliders);
        player.walkTarget = { x: clamped.x, z: clamped.z, monumentId: null, benchId: null };
        destRing.position.set(clamped.x, terrainHeight(clamped.x, clamped.z) + 0.08, clamped.z);
        destRing.visible = true;
        return true;
      }
      return false;
    },
    startReading(monumentId) {
      const m = MONUMENT_BY_ID[monumentId];
      if (!m) return;
      if (player.sittingBenchId) standUp();
      player.readingId = monumentId;
      player.walkTarget = null;
      destRing.visible = false;
      faceTarget(m.x, m.z);
      walker.play('read');
      const sp = spiritPool.find(s => s.monumentId === monumentId);
      if (sp) sp.rig.play('rise', { once: true });
    },
    stopReading() {
      player.readingId = null;
      walker.play('idle');
    },
    playBow() {
      walker.play('bow', { once: true });
    },
    sitOnBench,
    standUp,
    get isSitting() { return Boolean(player.sittingBenchId); },
    get sittingBench() { return player.sittingBenchId ? BENCH_BY_ID[player.sittingBenchId] : null; },
    teleportNear(monumentId) {
      const m = MONUMENT_BY_ID[monumentId];
      if (!m) return;
      if (player.sittingBenchId) standUp();
      const offsetDist = m.id === 'the-hill' ? 3.2 : 2.25;
      const angle = m.rotY;
      const tx = m.x + Math.sin(angle) * offsetDist;
      const tz = m.z + Math.cos(angle) * offsetDist;
      const pos = resolveMovement(tx, tz, colliders);
      player.x = pos.x;
      player.z = pos.z;
      player.y = terrainHeight(pos.x, pos.z);
      player.walkTarget = null;
      destRing.visible = false;
      faceTarget(m.x, m.z);
      reassignPools(true);
      detectDistrictAndLandmark();
    },
    getPlayerPose() {
      return { x: player.x, z: player.z, rotY: player.rotY, yaw: camState.yaw };
    },
    getNearestInteractable() {
      return nearestInteract;
    },
    getDistrictName() {
      return DISTRICTS.find(d => d.id === activeDistrictId)?.name || 'Oak Hill Cemetery';
    },
  };
}
