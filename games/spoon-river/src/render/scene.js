/* Full 3D Oak Hill Cemetery Renderer (Three.js + Blender GLBs & Skeletal Animations) */
import * as T from '../../vendor/three.js';
import { MONUMENTS, MONUMENT_BY_ID } from '../data/anthology.js';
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
    fogDensity: 0.0175,
    hemiSky: 0x7a8fc7,
    hemiGround: 0x2c2520,
    hemiInt: 0.72,
    moonCol: 0xffd5a6,
    moonInt: 1.05,
    moonPos: [-28, 22, -46],
    lanternInt: 4.8,
    riverCol: 0x26344d,
  },
  night: {
    sky: 0x0a0e1b,
    fog: 0x0c1120,
    fogDensity: 0.021,
    hemiSky: 0x4b6399,
    hemiGround: 0x171a22,
    hemiInt: 0.50,
    moonCol: 0xb9d0ff,
    moonInt: 0.95,
    moonPos: [-20, 28, -48],
    lanternInt: 6.2,
    riverCol: 0x17243b,
  },
  dawn: {
    sky: 0x3b3348,
    fog: 0x4b3f52,
    fogDensity: 0.0145,
    hemiSky: 0xf4c29f,
    hemiGround: 0x3d3832,
    hemiInt: 0.92,
    moonCol: 0xffc796,
    moonInt: 1.35,
    moonPos: [26, 18, -44],
    lanternInt: 3.4,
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

  const camera = new T.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.15, 160);

  // --- Lighting ---
  const hemi = new T.HemisphereLight(initialAtmo.hemiSky, initialAtmo.hemiGround, initialAtmo.hemiInt);
  scene.add(hemi);

  const moonLight = new T.DirectionalLight(initialAtmo.moonCol, initialAtmo.moonInt);
  moonLight.position.set(...initialAtmo.moonPos);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 110;
  const sBound = 36;
  moonLight.shadow.camera.left = -sBound;
  moonLight.shadow.camera.right = sBound;
  moonLight.shadow.camera.top = sBound;
  moonLight.shadow.camera.bottom = -sBound;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);

  // Subtle rim light from the valley mist
  const rimLight = new T.DirectionalLight(0x88a2d6, 0.32);
  rimLight.position.set(18, 10, 32);
  scene.add(rimLight);

  // --- Sky: Crescent Moon & Twinkling Stars ---
  const moonMesh = new T.Mesh(
    new T.SphereGeometry(2.6, 20, 14),
    new T.MeshBasicMaterial({ color: 0xfff1cf, fog: false }),
  );
  moonMesh.position.set(-24, 24, -74);
  scene.add(moonMesh);

  const moonHalo = new T.Mesh(
    new T.RingGeometry(2.7, 5.2, 32),
    new T.MeshBasicMaterial({ color: 0xffe4b5, transparent: true, opacity: 0.16, side: T.DoubleSide, fog: false, depthWrite: false }),
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.lookAt(0, 4, 0);
  scene.add(moonHalo);

  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 82 + Math.random() * 14;
    starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 4;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
  }
  // Soft radial glow sprite texture so stars, fireflies, and spirit guide motes render as soft orbs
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

  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const stars = new T.Points(
    starGeo,
    new T.PointsMaterial({ color: 0xe6eaff, size: 0.72, map: glowTex, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending, fog: false }),
  );
  scene.add(stars);

  // --- Oak Hill Terrain with Vertex-Painted Gravel Paths & Mossy Turf ---
  const terrainGeo = new T.PlaneGeometry(110, 120, 96, 104);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const grassA = new T.Color(0x283629);
  const grassB = new T.Color(0x37422c);
  const gravel = new T.Color(0x6c6354);
  const valley = new T.Color(0x1f2b27);
  const tmpCol = new T.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) - 4; // shift slightly north to cover valley overlook
    posAttr.setZ(i, z);
    const y = terrainHeight(x, z);
    posAttr.setY(i, y);

    const pd = distanceToPath(x, z);
    const noise = (Math.sin(x * 0.37 + z * 0.29) + Math.cos(x * 0.19 - z * 0.41)) * 0.25 + 0.5;
    tmpCol.copy(grassA).lerp(grassB, noise);
    if (z < -29) {
      const vt = Math.min(1, (-29 - z) / 14);
      tmpCol.lerp(valley, vt);
    }
    if (pd < 1.9 && z > -25.5 && z < 30.5) {
      const pt = 1 - Math.max(0, (pd - 0.95) / 0.95);
      tmpCol.lerp(gravel, pt * 0.85);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new T.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 });
  const terrain = new T.Mesh(terrainGeo, terrainMat);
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
  const river = new T.Mesh(new T.PlaneGeometry(140, 26), riverMat);
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(0, -3.3, -48);
  scene.add(river);

  // Distant Illinois wooded bluff across the Spoon River
  const farHillGeo = new T.PlaneGeometry(160, 32, 40, 8);
  farHillGeo.rotateX(-Math.PI * 0.5);
  const fPos = farHillGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const ridge = Math.max(0, -z * 0.28) + Math.sin(x * 0.06) * 2.4 + Math.cos(x * 0.13) * 1.1;
    fPos.setY(i, -3.5 + ridge);
  }
  farHillGeo.computeVertexNormals();
  const farHills = new T.Mesh(farHillGeo, new T.MeshStandardMaterial({ color: 0x1c2529, roughness: 0.95 }));
  farHills.position.set(0, 0, -72);
  scene.add(farHills);

  // --- Load All Blender GLB Libraries & Rigged Animated Characters ---
  const [tombsLib, propsLib, walker] = await Promise.all([
    loadLibrary('tombs'),
    loadLibrary('props'),
    loadAnimatedCharacter('walker'),
  ]);

  // --- Place All 23 Monuments + Interactive Hit Targets + Offering Candles + Spirit Echoes ---
  const monumentEntries = new Map();
  const monumentHitMeshes = [];
  const spirits = [];

  // Shared ground ring geometry for highlighting active/guided tombs
  const ringGeo = new T.RingGeometry(0.95, 1.12, 32);
  ringGeo.rotateX(-Math.PI * 0.5);

  const spiritLoads = [];
  for (const m of MONUMENTS) {
    const group = new T.Group();
    const y = terrainHeight(m.x, m.z);
    group.position.set(m.x, y, m.z);
    group.rotation.y = m.rotY;

    const mesh = tombsLib.clone(m.model) || tombsLib.clone('headstone_arch');
    group.add(mesh);

    // Invisible click hit cylinder for effortless tap/click-to-read
    const hit = new T.Mesh(
      new T.CylinderGeometry(m.radius * 0.95, m.radius * 0.95, m.id === 'the-hill' ? 3.8 : 2.4, 10),
      new T.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1.2;
    hit.userData.monumentId = m.id;
    group.add(hit);
    monumentHitMeshes.push(hit);

    // Subtle ground highlight ring (pulses when player approaches or guides lantern here)
    const ringMat = new T.MeshBasicMaterial({
      color: 0xe9c46a,
      transparent: true,
      opacity: 0.0,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.position.y = 0.08;
    if (m.id === 'the-hill') ring.scale.setScalar(1.9);
    group.add(ring);

    // Vigil candle & wildflowers offering (visible once player honors this soul)
    const offering = propsLib.clone('candle_offering');
    offering.position.set(m.id === 'the-hill' ? 0.65 : 0.42, 0.02, m.id === 'the-hill' ? 0.65 : 0.48);
    offering.visible = state.hasCandle(m.id);
    group.add(offering);

    // Warm subtle candle glow sprite/halo when lit
    const candleHalo = new T.Mesh(
      new T.SphereGeometry(0.18, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffc864, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending }),
    );
    candleHalo.position.set(offering.position.x, 0.34, offering.position.z);
    candleHalo.visible = offering.visible;
    group.add(candleHalo);

    scene.add(group);
    monumentEntries.set(m.id, { data: m, group, ring, ringMat, offering, candleHalo, spirit: null });

    // Load a Blender-rigged animated Spirit Echo hovering beside key unread monuments
    spiritLoads.push(
      loadAnimatedCharacter('spirit', { castShadow: false, receiveShadow: false, spiritOpacity: 0.85 }).then(sp => {
        sp.root.position.set(m.id === 'the-hill' ? 0 : -0.62, 0.25, m.id === 'the-hill' ? 0.3 : 0.38);
        sp.root.scale.setScalar(0.75);
        sp.play('hover', { timeScale: 0.75 + Math.random() * 0.35 });
        group.add(sp.root);
        monumentEntries.get(m.id).spirit = sp;
        spirits.push({ id: m.id, rig: sp, phase: Math.random() * Math.PI * 2 });
      }),
    );
  }
  await Promise.all(spiritLoads);

  // --- Place Trees, Lantern Posts, Benches, Chisel Bench, Weeds & Fences ---
  const lampLights = [];
  for (const p of [...PROP_PLACEMENTS, ...buildFencePlacements()]) {
    const obj = propsLib.clone(p.type);
    if (!obj) continue;
    const y = terrainHeight(p.x, p.z);
    obj.position.set(p.x, y, p.z);
    obj.rotation.y = p.rotY || 0;
    if (p.scale && p.scale !== 1) obj.scale.setScalar(p.scale);
    scene.add(obj);
    if (p.light) {
      const lx = p.x + Math.cos(-(p.rotY || 0)) * 0.52;
      const lz = p.z + Math.sin(-(p.rotY || 0)) * 0.52;
      const pt = new T.PointLight(0xffb85c, 2.4, 11.5, 1.6);
      pt.position.set(lx, y + 2.5, lz);
      scene.add(pt);
      lampLights.push({ light: pt, base: 2.4, phase: Math.random() * Math.PI * 2 });
    }
  }
  // Entrance arch lantern light
  const archLight = new T.PointLight(0xffbe66, 3.0, 14, 1.5);
  archLight.position.set(0, terrainHeight(0, 22.5) + 2.2, 22.5);
  scene.add(archLight);
  lampLights.push({ light: archLight, base: 3.0, phase: 0.5 });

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

  // --- Place the Playable Chronicler (Walker) + Dynamic Brass Lantern Light ---
  const player = {
    x: SPAWN_POS.x,
    z: SPAWN_POS.z,
    y: terrainHeight(SPAWN_POS.x, SPAWN_POS.z),
    rotY: SPAWN_POS.rotY,
    speed: 0,
    walkTarget: null,
    readingId: null,
    stepTimer: 0,
  };
  walker.root.position.set(player.x, player.y, player.z);
  walker.root.rotation.y = player.rotY;
  walker.play('idle');
  scene.add(walker.root);

  const lanternLight = new T.PointLight(0xffc366, initialAtmo.lanternInt, 13.5, 1.45);
  lanternLight.castShadow = false;
  scene.add(lanternLight);

  // Subtle brass lantern volumetric halo
  const lanternHalo = new T.Mesh(
    new T.SphereGeometry(0.22, 10, 8),
    new T.MeshBasicMaterial({ color: 0xffcf70, transparent: true, opacity: 0.24, depthWrite: false, blending: T.AdditiveBlending }),
  );
  scene.add(lanternHalo);

  // --- Particle Systems: Drifting Autumn Leaves & Firefly Spirit Motes ---
  const leafCount = 90;
  const leafGeo = new T.PlaneGeometry(0.14, 0.09);
  const leafMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
  const leafMesh = new T.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafPalette = [0xc85a2e, 0xdc8832, 0x9e3824, 0xe2b24b];
  const leaves = [];
  const dummy = new T.Object3D();
  for (let i = 0; i < leafCount; i++) {
    leafMesh.setColorAt(i, new T.Color(leafPalette[i % leafPalette.length]));
    leaves.push({
      x: (Math.random() - 0.5) * 58,
      y: 1 + Math.random() * 9,
      z: (Math.random() - 0.5) * 56,
      vx: 0.22 + Math.random() * 0.25,
      vy: -(0.35 + Math.random() * 0.35),
      vz: -0.1 + (Math.random() - 0.5) * 0.2,
      spin: (Math.random() - 0.5) * 2.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
  leafMesh.instanceColor.needsUpdate = true;
  scene.add(leafMesh);

  const moteCount = 110;
  const motePos = new Float32Array(moteCount * 3);
  const moteBase = [];
  for (let i = 0; i < moteCount; i++) {
    const x = (Math.random() - 0.5) * 56;
    const z = (Math.random() - 0.5) * 58;
    const y = terrainHeight(x, z) + 0.5 + Math.random() * 3.4;
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
    moteBase.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.8 });
  }
  const moteGeo = new T.BufferGeometry();
  moteGeo.setAttribute('position', new T.BufferAttribute(motePos, 3));
  const motes = new T.Points(
    moteGeo,
    new T.PointsMaterial({ color: 0xffe094, size: 0.36, map: glowTex, transparent: true, opacity: 0.88, depthWrite: false, blending: T.AdditiveBlending }),
  );
  scene.add(motes);

  // --- Spirit Guide Firefly Ribbon (guides the lantern to any chosen or connected grave) ---
  const guideCount = 32;
  const guidePos = new Float32Array(guideCount * 3);
  const guideGeo = new T.BufferGeometry();
  guideGeo.setAttribute('position', new T.BufferAttribute(guidePos, 3));
  const guidePoints = new T.Points(
    guideGeo,
    new T.PointsMaterial({ color: 0xffdc7d, size: 0.48, map: glowTex, transparent: true, opacity: 0.92, depthWrite: false, blending: T.AdditiveBlending }),
  );
  guidePoints.visible = false;
  scene.add(guidePoints);

  // --- Click-to-walk destination ring ---
  const destRing = new T.Mesh(
    new T.RingGeometry(0.28, 0.38, 24).rotateX(-Math.PI * 0.5),
    new T.MeshBasicMaterial({ color: 0xf4d078, transparent: true, opacity: 0.65, side: T.DoubleSide, depthWrite: false }),
  );
  destRing.visible = false;
  scene.add(destRing);

  // --- Camera Orbit & Smooth Follow State ---
  const camState = {
    yaw: 0,           // 0 = behind player facing north (-Z)
    pitch: 0.36,      // gentle elevated third-person literary angle
    dist: 6.4,
    lookAt: new T.Vector3(player.x, player.y + 1.2, player.z),
  };

  const colliders = buildColliders();
  const raycaster = new T.Raycaster();
  const pointerNdc = new T.Vector2();
  const tmpVec = new T.Vector3();

  // Sync visual state when monuments are read or candles lit
  function syncMonumentVisuals() {
    for (const [id, entry] of monumentEntries) {
      const lit = state.hasCandle(id);
      entry.offering.visible = lit;
      entry.candleHalo.visible = lit;
      if (entry.spirit) {
        const read = state.isRead(id);
        const guided = state.guidedId === id;
        // Unread tombs shimmer with a beckoning spirit; read tombs dim softly unless guided
        entry.spirit.root.visible = !read || guided;
        entry.spirit.root.scale.setScalar(guided ? 0.95 : 0.72);
      }
    }
  }
  syncMonumentVisuals();
  state.subscribe(syncMonumentVisuals);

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
    moonLight.position.set(...a.moonPos);
  }

  let nearestMonument = null;
  let elapsed = 0;

  function findNearestMonument() {
    let best = null;
    let bestDist = Infinity;
    for (const m of MONUMENTS) {
      const d = Math.hypot(player.x - m.x, player.z - m.z);
      const reach = m.id === 'the-hill' ? 4.4 : 3.45;
      if (d < reach && d < bestDist) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  function faceMonument(m) {
    const dx = m.x - player.x;
    const dz = m.z - player.z;
    if (dx * dx + dz * dz > 0.01) {
      player.rotY = Math.atan2(dx, dz);
    }
  }

  function update(dt, moveInput) {
    const clampedDt = Math.min(dt, 0.05);
    elapsed += clampedDt;

    // Smooth atmosphere blending
    if (state.atmosphere !== currentAtmoKey) {
      applyAtmosphereTarget(state.atmosphere);
    }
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

    // Movement vector relative to camera yaw
    let mx = moveInput.x;
    let mz = moveInput.z;
    const hasManualInput = Math.hypot(mx, mz) > 0.08;

    if (hasManualInput) {
      player.walkTarget = null;
      destRing.visible = false;
    }

    let vx = 0;
    let vz = 0;
    const walkSpeed = 4.25;

    if (!player.readingId && !walker.busy) {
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
        const stopDist = player.walkTarget.monumentId ? 2.15 : 0.35;
        if (dist <= stopDist) {
          const targetMonId = player.walkTarget.monumentId;
          player.walkTarget = null;
          destRing.visible = false;
          if (targetMonId && callbacks.onArriveMonument) {
            callbacks.onArriveMonument(targetMonId);
          }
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

      // Smooth turn toward movement direction
      const desiredYaw = Math.atan2(vx, vz);
      let diff = desiredYaw - player.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.rotY += diff * Math.min(1, clampedDt * 11);

      walker.play('walk', { timeScale: 0.92 + (speed / walkSpeed) * 0.25 });

      player.stepTimer += clampedDt;
      if (player.stepTimer >= 0.44) {
        player.stepTimer = 0;
        if (callbacks.onFootstep) {
          callbacks.onFootstep(distanceToPath(player.x, player.z) < 1.8 ? 'gravel' : 'grass');
        }
      }
    } else {
      player.stepTimer = 0.32;
      if (player.readingId) {
        walker.play('read');
      } else {
        walker.play('idle');
      }
    }

    walker.root.position.set(player.x, player.y, player.z);
    walker.root.rotation.y = player.rotY;
    walker.update(clampedDt);

    // Position brass lantern point light right at the animated Blender `lantern` bone!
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

    // Gentle flicker on cemetery lamp posts
    for (const lp of lampLights) {
      lp.light.intensity = lp.base * (0.94 + Math.sin(elapsed * 4.5 + lp.phase) * 0.06);
    }

    // Update Spirit Echo Blender animations
    for (const sp of spirits) {
      if (sp.rig.root.visible) {
        sp.rig.update(clampedDt);
      }
    }

    // Update Oak Hill Ravens (react with `caw` clip when player walks close!)
    for (const rv of ravens) {
      rv.rig.update(clampedDt);
      if (rv.cooldown > 0) rv.cooldown -= clampedDt;
      const d = Math.hypot(player.x - rv.x, player.z - rv.z);
      if (d < 5.5 && rv.cooldown <= 0 && !rv.rig.busy) {
        rv.rig.play('caw', { once: true });
        rv.cooldown = 14 + Math.random() * 10;
      }
    }

    // Animate drifting autumn leaves
    for (let i = 0; i < leafCount; i++) {
      const l = leaves[i];
      l.x += (l.vx + Math.sin(elapsed * 0.9 + l.phase) * 0.25) * clampedDt;
      l.y += l.vy * clampedDt;
      l.z += (l.vz + Math.cos(elapsed * 0.7 + l.phase) * 0.18) * clampedDt;
      const ground = terrainHeight(l.x, l.z);
      if (l.y < ground + 0.05) {
        l.x = player.x + (Math.random() - 0.5) * 44;
        l.z = player.z + (Math.random() - 0.5) * 44;
        l.y = terrainHeight(l.x, l.z) + 6 + Math.random() * 5;
      }
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(elapsed * l.spin + l.phase, elapsed * 0.8 + l.phase, Math.sin(elapsed + l.phase) * 0.9);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;

    // Animate firefly spirit motes
    const mArr = moteGeo.attributes.position.array;
    for (let i = 0; i < moteCount; i++) {
      const b = moteBase[i];
      mArr[i * 3] = b.x + Math.sin(elapsed * b.speed + b.phase) * 0.7;
      mArr[i * 3 + 1] = b.y + Math.sin(elapsed * b.speed * 1.3 + b.phase) * 0.35;
      mArr[i * 3 + 2] = b.z + Math.cos(elapsed * b.speed * 0.8 + b.phase) * 0.7;
    }
    moteGeo.attributes.position.needsUpdate = true;

    // Animate Spirit Guide Firefly Ribbon toward guided monument
    if (state.guidedId && MONUMENT_BY_ID[state.guidedId]) {
      const target = MONUMENT_BY_ID[state.guidedId];
      guidePoints.visible = true;
      const gArr = guideGeo.attributes.position.array;
      for (let i = 0; i < guideCount; i++) {
        const rawT = ((i / guideCount) + (elapsed * 0.22)) % 1.0;
        const gx = player.x + (target.x - player.x) * rawT + Math.sin(rawT * Math.PI * 3 + elapsed * 2) * 0.45 * Math.sin(rawT * Math.PI);
        const gz = player.z + (target.z - player.z) * rawT + Math.cos(rawT * Math.PI * 2 + elapsed * 1.8) * 0.35 * Math.sin(rawT * Math.PI);
        const gy = terrainHeight(gx, gz) + 0.9 + Math.sin(rawT * Math.PI) * 1.1;
        gArr[i * 3] = gx;
        gArr[i * 3 + 1] = gy;
        gArr[i * 3 + 2] = gz;
      }
      guideGeo.attributes.position.needsUpdate = true;
    } else {
      guidePoints.visible = false;
    }

    // Nearest tomb detection + ground ring pulse
    const prevNearest = nearestMonument;
    nearestMonument = findNearestMonument();
    if (prevNearest?.id !== nearestMonument?.id && callbacks.onNearMonument) {
      callbacks.onNearMonument(nearestMonument);
    }

    for (const [id, entry] of monumentEntries) {
      const isNear = nearestMonument?.id === id;
      const isGuided = state.guidedId === id;
      const targetOpacity = isNear ? 0.65 + Math.sin(elapsed * 4) * 0.15 : isGuided ? 0.42 + Math.sin(elapsed * 3) * 0.15 : 0.0;
      entry.ringMat.opacity += (targetOpacity - entry.ringMat.opacity) * Math.min(1, clampedDt * 8);
      entry.ringMat.color.setHex(isGuided && !isNear ? 0x9cd0ff : 0xe9c46a);
      if (entry.candleHalo.visible) {
        entry.candleHalo.scale.setScalar(0.88 + Math.sin(elapsed * 8 + entry.data.x) * 0.14);
      }
    }

    if (destRing.visible) {
      destRing.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.12);
    }

    // Gentle third-person orbit camera follow (pulls closer and slightly aside when reading a tomb)
    const desiredDist = player.readingId ? 4.3 : camState.dist;
    const desiredLookY = player.y + (player.readingId ? 1.35 : 1.25);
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
      camState.dist = Math.max(3.6, Math.min(11.5, camState.dist + delta * 0.004));
    },
    handleTap(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hitMon = raycaster.intersectObjects(monumentHitMeshes, false);
      if (hitMon.length) {
        const id = hitMon[0].object.userData.monumentId;
        const m = MONUMENT_BY_ID[id];
        if (m) {
          const d = Math.hypot(player.x - m.x, player.z - m.z);
          if (d <= (id === 'the-hill' ? 4.4 : 3.45)) {
            if (callbacks.onArriveMonument) callbacks.onArriveMonument(id);
          } else {
            player.walkTarget = { x: m.x, z: m.z, monumentId: id };
            destRing.position.set(m.x, terrainHeight(m.x, m.z) + 0.08, m.z);
            destRing.visible = true;
          }
          return true;
        }
      }

      const hitGround = raycaster.intersectObject(terrain, false);
      if (hitGround.length) {
        const pt = hitGround[0].point;
        const clamped = resolveMovement(pt.x, pt.z, colliders);
        player.walkTarget = { x: clamped.x, z: clamped.z, monumentId: null };
        destRing.position.set(clamped.x, terrainHeight(clamped.x, clamped.z) + 0.08, clamped.z);
        destRing.visible = true;
        return true;
      }
      return false;
    },
    startReading(monumentId) {
      const m = MONUMENT_BY_ID[monumentId];
      if (!m) return;
      player.readingId = monumentId;
      player.walkTarget = null;
      destRing.visible = false;
      faceMonument(m);
      walker.play('read');
      const entry = monumentEntries.get(monumentId);
      if (entry?.spirit) entry.spirit.play('rise', { once: true });
    },
    stopReading() {
      player.readingId = null;
      walker.play('idle');
    },
    playBow() {
      walker.play('bow', { once: true });
    },
    teleportNear(monumentId) {
      const m = MONUMENT_BY_ID[monumentId];
      if (!m) return;
      const offsetDist = m.id === 'the-hill' ? 3.2 : 2.3;
      const angle = m.rotY;
      const tx = m.x + Math.sin(angle) * offsetDist;
      const tz = m.z + Math.cos(angle) * offsetDist;
      const pos = resolveMovement(tx, tz, colliders);
      player.x = pos.x;
      player.z = pos.z;
      player.y = terrainHeight(pos.x, pos.z);
      player.walkTarget = null;
      destRing.visible = false;
      faceMonument(m);
    },
    getPlayerPose() {
      return { x: player.x, z: player.z, rotY: player.rotY, yaw: camState.yaw };
    },
    getNearestMonument() {
      return nearestMonument;
    },
  };
}
