/* Expanded 3D Oak Hill Cemetery Engine (Three.js + Blender GLBs & Skeletal Animations)
 * Renders all 246 monuments, 15 sculpted landmarks, 8 interactive sittable stone benches,
 * pooled dynamic lighting, pooled animated spirit wisps, perched ravens, and Spoon River valley.
 */
import * as T from '../../vendor/three.js';
import { BENCH_BY_ID, BENCHES, LANDMARKS, MONUMENTS, MONUMENT_BY_ID, PATHS, THREADS } from '../data/anthology.js';
import { SPIRIT_POOL, spiritOf } from '../data/spirits.js';
import { VILLAGERS } from '../data/villagers.js';
import { atmosphereAt, bellStrokes, discAt, PRESET_HOURS, SECONDS_PER_HOUR, windowsAt } from '../world/clock.js';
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
import { createWeather } from '../world/weather.js';
import { loadAnimatedCharacter, loadLibrary, setMaterialTier } from './assets.js';
import {
  ATMOSPHERES,
  batchStaticMeshes,
  createDistantScenery,
  createFlock,
  createGrass,
  createGroundMist,
  createLiveAtmosphere,
  createSky,
  prefersReducedMotion,
  QUALITY_PRESETS,
  resolveQuality,
} from './atmosphere.js';
import { createEpitaphs } from './epitaphs.js';
import { film, toScene } from './film.js';
import { createGroundMaterial } from './ground.js';
import { createStoryThreads, createVigil } from './lights.js';
import { canPost, createPost } from './post.js';
import { createRiver } from './river.js';
import { surface } from './surface.js';
import { setTextureTier, textureMemory, texturesReady } from './textures.js';
import { createWeatherFx } from './weather-fx.js';

export async function createCemeteryScene(canvas, state, callbacks = {}) {
  // --- Quality tier (auto-detected or chosen in the HUD) & motion preference ---
  let tierKey = resolveQuality(state.quality);
  let tier = QUALITY_PRESETS[tierKey];
  const bootTier = tier;
  let reducedMotion = prefersReducedMotion();
  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  motionQuery?.addEventListener?.('change', e => { reducedMotion = e.matches; });

  const renderer = new T.WebGLRenderer({ canvas, antialias: tierKey !== 'low' && !canPost(), powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, tier.pixelCap);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = tier.shadows;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.info.autoReset = false; // one count per frame, shadows and effects included

  // --- Developing the frame: multisampling, contact shadows, bloom and the film curve (Medium and High) ---
  const post = createPost(renderer);
  function applyFilm() {
    post.setMode(tier.post);
    setTextureTier(tierKey, renderer.capabilities.getMaxAnisotropy());
    setMaterialTier(tierKey, { linear: post.active });
  }
  applyFilm();

  const scene = new T.Scene();
  const cycling = () => state.atmosphere === 'cycle';
  const bootKey = cycling() ? atmosphereAt(state.hour).key : state.atmosphere;
  const atmoCtl = createLiveAtmosphere(bootKey);
  const live = atmoCtl.live;
  const initialAtmo = ATMOSPHERES[bootKey] || ATMOSPHERES.dusk;
  const weather = createWeather(state.weather);
  if (cycling()) {
    atmoCtl.setBlend(atmosphereAt(state.hour), discAt(state.hour), windowsAt(state.hour));
    atmoCtl.step(1);
  }
  scene.background = new T.Color(initialAtmo.fog);
  scene.fog = new T.FogExp2(initialAtmo.fog, initialAtmo.fogDensity);

  const camera = new T.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 520);

  // --- Lighting ---
  const hemi = new T.HemisphereLight(initialAtmo.hemiSky, initialAtmo.hemiGround, initialAtmo.hemiInt);
  scene.add(hemi);

  // Key light: moonlight at dusk/night, low rising sun at dawn (long raking shadows)
  const moonLight = new T.DirectionalLight(initialAtmo.keyCol, initialAtmo.keyInt);
  moonLight.position.set(...initialAtmo.keyPos);
  moonLight.castShadow = tier.shadows;
  moonLight.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 170;
  function fitShadow(bound) {
    moonLight.shadow.camera.left = -bound;
    moonLight.shadow.camera.right = bound;
    moonLight.shadow.camera.top = bound;
    moonLight.shadow.camera.bottom = -bound;
    moonLight.shadow.camera.updateProjectionMatrix();
  }
  fitShadow(tier.shadowBound);
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.02;
  scene.add(moonLight);
  scene.add(moonLight.target);

  const rimLight = new T.DirectionalLight(0x88a2d6, 0.30);
  rimLight.position.set(24, 14, 48);
  scene.add(rimLight);

  // Camera-side fill so the dark-coated lantern-bearer and stone faces never read as flat black
  const fillLight = new T.DirectionalLight(initialAtmo.fillCol, initialAtmo.fillInt);
  scene.add(fillLight);
  scene.add(fillLight.target);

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

  // --- Sky dome (gradient + afterglow), moon / rising sun, stars & shooting stars ---
  const sky = createSky(scene, glowTex, live);

  // Baked environment light per atmosphere (gives brass, marble and the river a sky reflection)
  const pmrem = new T.PMREMGenerator(renderer);
  const envCache = {};
  function envFor(key) {
    if (!envCache[key]) {
      const { envScene, dispose } = sky.makeEnvScene(ATMOSPHERES[key] || ATMOSPHERES.dusk);
      envCache[key] = pmrem.fromScene(envScene, 0.04).texture;
      dispose();
    }
    return envCache[key];
  }
  function applyEnvironment() {
    scene.environment = tier.env ? envFor(live.key) : null;
  }
  applyEnvironment();

  // --- Expanded Oak Hill Terrain: turf and gravel, with the broad changes of tone painted in the vertices ---
  const terrainGeo = new T.PlaneGeometry(176, 176, 128, 128);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const grassA = new T.Color(0xc9cfc0);
  const grassB = new T.Color(0xf2ecd2);
  const valley = new T.Color(0x8f9c94);
  const tmpCol = new T.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) - 6;
    posAttr.setZ(i, z);
    const y = terrainHeight(x, z);
    posAttr.setY(i, y);

    const noise = (Math.sin(x * 0.27 + z * 0.23) + Math.cos(x * 0.16 - z * 0.31)) * 0.25 + 0.5;
    tmpCol.copy(grassA).lerp(grassB, noise);
    if (z < -53) tmpCol.lerp(valley, Math.min(1, (-53 - z) / 16));
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new T.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const feet = [...MONUMENTS, ...BENCHES].map(m => ({ x: m.x, z: m.z, r: m.radius || 0.9 }));
  for (const p of PROP_PLACEMENTS) if (p.radius) feet.push({ x: p.x, z: p.z, r: p.radius });
  const terrain = new T.Mesh(terrainGeo, createGroundMaterial({
    size: 176,
    offsetZ: -6,
    feet,
    gravelAt(x, z) {
      // the avenues, and the round plaza of the tiered fountain
      const path = z > -50.5 && z < 53 ? (2.35 - distanceToPath(x, z)) / 1.3 : 0;
      return Math.min(1, Math.max(0, path, (6.1 - Math.hypot(x, z - 14)) / 1.3));
    },
  }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // --- The Spoon River Shimmering in the Valley Below ---
  const river = createRiver(scene, glowTex, live);

  // --- Layered distance: valley treeline, an original prairie town across the river, far ridges ---
  const distant = createDistantScenery(scene, glowTex, live);
  const flock = createFlock(scene, live);

  // --- Load All Blender GLB Libraries & Rigged Animated Characters ---
  const [tombsLib, propsLib, walker, ...villagerRigs] = await Promise.all([
    loadLibrary('tombs'),
    loadLibrary('props'),
    loadAnimatedCharacter('walker', { rim: 0.8 }),
    ...VILLAGERS.map(v => loadAnimatedCharacter(v.model)),
  ]);

  // --- Place All 246 Monuments ---
  const monumentEntries = new Map();
  const hitMeshes = [];
  const hitCylGeo = new T.CylinderGeometry(1.0, 1.0, 2.3, 8);
  const hitArchGeo = new T.CylinderGeometry(0.85, 0.85, 1.15, 8);
  const hitMat = new T.MeshBasicMaterial({ visible: false });

  const staticRoots = [];
  const offeringTemplate = propsLib.clone('candle_offering');
  const vigil = createVigil(scene, glowTex, offeringTemplate, MONUMENT_BY_ID, terrainHeight, MONUMENTS.length);
  const storyThreads = createStoryThreads(scene, THREADS, MONUMENT_BY_ID, terrainHeight);
  const epitaphs = createEpitaphs(scene, MONUMENTS, terrainHeight, {
    max: QUALITY_PRESETS.high.epitaphs,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  epitaphs.setBudget(tier.epitaphs);
  const weatherFx = createWeatherFx(scene, { terrainHeight, paths: PATHS, max: QUALITY_PRESETS.high.drops });
  weatherFx.setBudget(tier.drops, tier.puddles);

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
    staticRoots.push(mesh);

    const hit = new T.Mesh(m.id === 'the-hill' ? hitArchGeo : hitCylGeo, hitMat);
    hit.position.y = m.id === 'the-hill' ? 0.58 : 1.15;
    hit.userData.monumentId = m.id;
    group.add(hit);
    hitMeshes.push(hit);

    scene.add(group);
    monumentEntries.set(m.id, { data: m, group });
  }

  // Flames of the vigil: they also feed the pool of real point lights
  let candleLights = [];
  let vigilGlow = 0;
  function syncStoryLights() {
    const lights = state.vigil();
    vigilGlow = lights.glow;
    candleLights = vigil.sync(lights).map((f, i) => ({ x: f.x, y: f.y, z: f.z, color: 0xffa850, base: 1.0, dist: 6, phase: i * 1.3, candle: true }));
    storyThreads.sync(state.isRead, state.threadsShown);
  }
  syncStoryLights();

  // --- Place All 8 Interactive Sittable Stone Benches ---
  const benchHitGeo = new T.BoxGeometry(2.1, 1.3, 1.2);
  for (const b of BENCHES) {
    const group = new T.Group();
    const y = terrainHeight(b.x, b.z);
    group.position.set(b.x, y, b.z);
    group.rotation.y = b.rotY;

    const obj = propsLib.clone('stone_bench');
    if (obj) { group.add(obj); staticRoots.push(obj); }

    const hit = new T.Mesh(benchHitGeo, hitMat);
    hit.position.y = 0.65;
    hit.userData.benchId = b.id;
    group.add(hit);
    hitMeshes.push(hit);

    scene.add(group);
  }

  // --- Place Named Landmarks, Trees, Lamps, Weeds & Entrance Fences ---
  const lightSources = [
    { x: 0, y: terrainHeight(0, 44) + 2.2, z: 44, color: 0xffbe66, base: 3.2, dist: 15, phase: 0.4, noGlow: true },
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
    staticRoots.push(obj);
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
        glowScale: p.type === 'hillside_chapel' ? 3.0 : (p.type === 'lantern_post' ? 1.0 : 1.2),
      });
    }
  }

  // Merge ~1,000 cloned static meshes into a few dozen batches (per material × 24 m chunk):
  // far fewer draw calls for phones, while groups stay as anchors for candles, ravens and hit areas.
  const batched = batchStaticMeshes(scene, staticRoots, 24);

  // Soft glow halos on every lamp head, the chapel windows and the fountain (cheap fake bloom)
  const glowSpriteMat = new T.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
  const lampGlows = lightSources.filter(src => !src.noGlow).map(src => {
    const mat = glowSpriteMat.clone();
    mat.color.setHex(src.color);
    const sp = new T.Sprite(mat);
    sp.position.set(src.x, src.y, src.z);
    sp.userData.baseScale = src.glowScale || 1.4;
    sp.scale.setScalar(sp.userData.baseScale);
    sp.renderOrder = 3;
    scene.add(sp);
    return { sprite: sp, src };
  });

  // Pool of dynamic PointLights bound to the nearest lamp/landmark light sources (count fixed per tier at boot)
  const pooledLights = [];
  for (let i = 0; i < bootTier.lights; i++) {
    const pt = new T.PointLight(0xffb85c, 2.4, 14, 1.5);
    scene.add(pt);
    pooledLights.push({ light: pt, src: null });
  }

  // --- Pool of 10 Blender-Rigged Spirits beside the nearest unread tombs: women, men and hooded shades ---
  const spiritPool = [];
  let spiritMat = null;
  for (const kind of SPIRIT_POOL) {
    const sp = await loadAnimatedCharacter(kind, { castShadow: false, receiveShadow: false, spiritOpacity: 0.85 });
    sp.root.visible = false;
    sp.play('hover', { timeScale: 0.78 + Math.random() * 0.3 });
    scene.add(sp.root);
    spiritPool.push({ rig: sp, kind, monumentId: null });
    sp.root.traverse(o => { if (o.isMesh && o.material.colorWrite) spiritMat = o.material; });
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

  // --- The living: three original townspeople, each at their own spot ---
  const villagers = VILLAGERS.map((v, i) => {
    const rig = villagerRigs[i];
    rig.root.position.set(v.x, terrainHeight(v.x, v.z), v.z);
    rig.root.scale.setScalar(v.scale);
    rig.play('idle', { timeScale: 0.85 + i * 0.1 });
    scene.add(rig.root);
    const hit = new T.Mesh(hitCylGeo, hitMat);
    hit.position.set(v.x, terrainHeight(v.x, v.z) + 1.0, v.z);
    hit.scale.set(0.7, 0.9, 0.7);
    hit.userData.villagerId = v.id;
    scene.add(hit);
    hitMeshes.push(hit);
    const home = Math.atan2(-v.x, 14 - v.z); // at rest they look towards the heart of the cemetery
    rig.root.rotation.y = home;
    return { data: v, rig, home };
  });

  /** Far figures cast no shadow (the shadow map ends before them) and, beyond `reach`, are not drawn at all. */
  function thinOut(rig, distance, reach) {
    rig.root.visible = distance < reach;
    const near = distance < 34;
    if (rig.near === near) return;
    rig.near = near;
    rig.root.traverse(o => { if (o.isMesh) o.castShadow = near && !o.material.userData.glow; });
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
    talkingId: null,
    stepTimer: 0,
  };
  walker.root.position.set(player.x, player.y, player.z);
  walker.root.rotation.y = player.rotY;
  walker.play('idle');
  scene.add(walker.root);

  const lanternLight = new T.PointLight(0xffc366, initialAtmo.lanternInt, 14.5, 1.45);
  scene.add(lanternLight);

  const lanternHalo = new T.Sprite(new T.SpriteMaterial({
    map: glowTex, color: 0xffc45e, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, fog: false,
  }));
  lanternHalo.renderOrder = 4;
  scene.add(lanternHalo);

  // --- Ground mist & wind-swayed grass (scaled by quality tier) ---
  const mist = createGroundMist(scene, live, terrainHeight, QUALITY_PRESETS.high.mist);
  mist.setCount(tier.mist);
  const tallColliders = [];
  for (const m of MONUMENTS) tallColliders.push({ x: m.x, z: m.z, r: (m.radius || 1) * 0.55 });
  const built = { gazebo: 2.9, stone_bridge: 3.4, hillside_chapel: 3.4, mausoleum: 3.2 };
  const floors = PROP_PLACEMENTS.filter(p => built[p.type]).map(p => ({ x: p.x, z: p.z, r: built[p.type] }));
  const grass = createGrass(scene, {
    terrainHeight,
    distanceToPath,
    avoid: (x, z) => {
      if (Math.hypot(x, z - 14) < 5.8 || z < -52) return true;
      for (const f of floors) if (Math.hypot(x - f.x, z - f.z) < f.r) return true;
      for (const c of tallColliders) {
        if (Math.abs(x - c.x) < c.r && Math.abs(z - c.z) < c.r) return true;
      }
      return false;
    },
    max: QUALITY_PRESETS.high.grass,
  });
  grass.setBudget(tier.grass);

  // --- Particles: Drifting Autumn Leaves & Firefly Spirit Motes (follow around player!) ---
  const leafCount = QUALITY_PRESETS.high.leaves;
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
  leafMesh.count = tier.leaves;
  scene.add(leafMesh);

  const moteCount = QUALITY_PRESETS.high.motes;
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
  moteGeo.setDrawRange(0, Math.round(tier.motes * (0.5 + vigilGlow * 0.5)));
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
    pitch: 0.3,
    dist: 6.6,
    smoothDist: 6.6,
    lookAt: new T.Vector3(player.x, player.y + 1.2, player.z),
  };

  const colliders = buildColliders();
  for (const v of VILLAGERS) colliders.push({ x: v.x, z: v.z, r: 0.42 });

  // Bench framings (0 = free orbit) and photo mode
  const shot = { view: 0, idle: 0, blend: 0, pos: new T.Vector3(), look: new T.Vector3(), fov: 48 };
  const photo = { active: false, figure: true };
  const raycaster = new T.Raycaster();
  const pointerNdc = new T.Vector2();
  const tmpVec = new T.Vector3();

  state.subscribe(() => {
    syncStoryLights();
    reassignPools(true);
    moteGeo.setDrawRange(0, moteBudget());
  });

  // Atmosphere target transition (all colours, lights, sky and haze glide together)
  let currentAtmoKey = state.atmosphere;
  let phaseKey = bootKey;
  let envKey = bootKey;
  let envSwapTimer = 0;
  function applyAtmosphereTarget(mode) {
    if (mode === 'cycle') state.setHour(PRESET_HOURS[currentAtmoKey] ?? state.hour, true);
    else atmoCtl.setTarget(mode);
    currentAtmoKey = mode;
  }

  // The living hours: the clock moves, the sky follows, the church counts
  let hourSaveTimer = 0;
  function stepClock(dt) {
    if (cycling()) {
      const before = state.hour;
      hourSaveTimer += dt;
      state.setHour(before + dt / SECONDS_PER_HOUR, hourSaveTimer > 15);
      if (hourSaveTimer > 15) hourSaveTimer = 0;
      const strokes = bellStrokes(before, state.hour);
      if (strokes) callbacks.onBell?.(strokes);
      atmoCtl.setBlend(atmosphereAt(state.hour), discAt(state.hour), windowsAt(state.hour));
    }
    if (live.key !== phaseKey) {
      phaseKey = live.key;
      envSwapTimer = 0.7; // swap the baked environment halfway through the cross-fade
      callbacks.onPhase?.(phaseKey);
    }
  }
  const darkness = () => Math.max(0, Math.min(1, (live.lanternInt - 1.4) / 3.8));
  const moteBudget = () => Math.round(tier.motes * (0.5 + vigilGlow * 0.5));

  // Camera occluders: only tall things (landmarks, trees, the gate pillars) pull the camera in
  const camOccluders = [
    ...PROP_PLACEMENTS.filter(p => p.radius > 0.6).map(p => ({ x: p.x, z: p.z, r: p.radius + 0.35 })),
  ];
  const gate = MONUMENT_BY_ID['the-hill'];
  if (gate) camOccluders.push({ x: gate.x - 1.95, z: gate.z, r: 0.95 }, { x: gate.x + 1.95, z: gate.z, r: 0.95 });

  function occludedDistance(lx, lz, dirX, dirZ, maxDist) {
    let best = maxDist;
    for (const c of camOccluders) {
      // ray-circle intersection on the ground plane
      const ox = lx - c.x, oz = lz - c.z;
      const b = ox * dirX + oz * dirZ;
      const cc = ox * ox + oz * oz - c.r * c.r;
      if (cc < 0) continue; // the player is inside the radius: ignore
      const disc = b * b - cc;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < best) best = t;
    }
    return Math.max(2.4, best - 0.25);
  }

  function baseFov() {
    const aspect = camera.aspect;
    if (aspect >= 1) return 48;
    // Portrait phones: keep a comfortable horizontal field of view instead of a 24° keyhole
    const hTarget = 52 * Math.PI / 180;
    const v = 2 * Math.atan(Math.tan(hTarget / 2) / aspect) * 180 / Math.PI;
    return Math.min(74, Math.max(48, v));
  }

  // Adaptive resolution (only in Auto quality): trade pixels for a steady frame rate
  const perf = { acc: 0, frames: 0, slow: 0, fast: 0 };
  function adaptResolution(dt) {
    if (state.quality !== 'auto') return;
    perf.acc += dt;
    perf.frames += 1;
    if (perf.acc < 1.0) return;
    const fps = perf.frames / perf.acc;
    perf.acc = 0;
    perf.frames = 0;
    if (document.hidden) return;
    if (fps < 38) { perf.slow += 1; perf.fast = 0; } else if (fps > 57) { perf.fast += 1; perf.slow = 0; } else { perf.slow = 0; perf.fast = 0; }
    const cap = Math.min(window.devicePixelRatio || 1, tier.pixelCap);
    if (perf.slow >= 3 && pixelRatio > 0.75) {
      pixelRatio = Math.max(0.75, pixelRatio - 0.25);
      renderer.setPixelRatio(pixelRatio);
      perf.slow = 0;
    } else if (perf.fast >= 6 && pixelRatio < cap) {
      pixelRatio = Math.min(cap, pixelRatio + 0.25);
      renderer.setPixelRatio(pixelRatio);
      perf.fast = 0;
    }
  }

  function applyQuality(mode) {
    const nextKey = resolveQuality(mode);
    const next = QUALITY_PRESETS[nextKey];
    const shadowsChanged = next.shadows !== tier.shadows;
    tierKey = nextKey;
    tier = next;
    pixelRatio = Math.min(window.devicePixelRatio || 1, tier.pixelCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = tier.shadows;
    moonLight.castShadow = tier.shadows;
    if (moonLight.shadow.mapSize.x !== tier.shadowSize) {
      moonLight.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
      moonLight.shadow.map?.dispose();
      moonLight.shadow.map = null;
    }
    fitShadow(tier.shadowBound);
    if (shadowsChanged) {
      scene.traverse(o => {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; });
      });
    }
    grass.setBudget(tier.grass);
    mist.setCount(tier.mist);
    leafMesh.count = tier.leaves;
    moteGeo.setDrawRange(0, moteBudget());
    weatherFx.setBudget(tier.drops, tier.puddles);
    epitaphs.setBudget(tier.epitaphs);
    applyFilm();
    applyEnvironment();
  }
  let appliedQualityMode = state.quality;

  let nearestInteract = null; // { kind: 'monument'|'bench', data }
  let activeDistrictId = 'gate';
  let elapsed = 0;
  let poolTimer = 0;
  let carveTimer = 0;

  function reassignPools(force = false) {
    // 1. Bind the pooled lights to the nearest lamps, letting a close candle compete with a far lamp
    const sortedLights = [...lightSources, ...candleLights]
      .map(s => ({ s, d: (s.x - player.x) ** 2 + (s.z - player.z) ** 2 + (s.candle ? 40 : 0) }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < pooledLights.length; i++) {
      const item = i < tier.lights ? sortedLights[i]?.s : null;
      if (!item) { pooledLights[i].src = null; pooledLights[i].light.intensity = 0; continue; }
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
    // whoever already stands by a chosen grave stays there; the free ones take the rest, each by its kind
    const places = { spirit_man: [], spirit_woman: [], spirit: [] };
    for (const { m } of candidates) {
      const list = places[spiritOf(m.id)];
      if (list.length < SPIRIT_POOL.filter(k => k === spiritOf(m.id)).length) list.push(m);
    }
    const settled = new Set();
    for (const slot of spiritPool) {
      slot.pick = places[slot.kind].find(m => m.id === slot.monumentId);
      if (slot.pick) settled.add(slot.pick.id);
    }
    for (const slot of spiritPool) {
      const pick = slot.pick ??= places[slot.kind].find(m => !settled.has(m.id));
      if (pick) settled.add(pick.id);
      if (!pick) {
        slot.rig.root.visible = false;
        slot.monumentId = null;
        continue;
      }
      slot.rig.root.visible = true;
      if (slot.monumentId !== pick.id || force) {
        slot.monumentId = pick.id;
        const y = terrainHeight(pick.x, pick.z);
        // on the left of the stone, or on the right where a lamp, a fence or a tree is already there
        const beside = s => [-0.86 * s * Math.cos(pick.rotY) + 0.30 * Math.sin(pick.rotY), 0.86 * s * Math.sin(pick.rotY) + 0.30 * Math.cos(pick.rotY)];
        const free = ([dx, dz]) => !colliders.some(c => Math.hypot(c.x - pick.x, c.z - pick.z) > 0.2 && Math.hypot(c.x - pick.x - dx, c.z - pick.z - dz) < c.r + 0.3);
        const side = !free(beside(1)) && free(beside(-1)) ? -1 : 1;
        const [ox, oz] = pick.id === 'the-hill' ? [0, 0.3] : beside(side);
        slot.rig.root.position.set(pick.x + ox, y + 0.10, pick.z + oz);
        slot.rig.root.rotation.y = pick.rotY + 0.4 * side;      // turned to whoever comes to read
        slot.rig.root.scale.setScalar(state.guidedId === pick.id ? 1.04 : 0.94);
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
    for (const v of VILLAGERS) {
      const d = Math.hypot(player.x - v.x, player.z - v.z);
      if (d < 2.8 && d - 0.6 < bestDist) {
        best = { kind: 'villager', data: v };
        bestDist = d - 0.6;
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
    shot.view = 0;
    shot.idle = 0;
    callbacks.onSitChange?.(b);
  }

  function standUp() {
    if (!player.sittingBenchId) return;
    const b = BENCH_BY_ID[player.sittingBenchId];
    player.sittingBenchId = null;
    shot.view = 0;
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

  /** Cinematic framings for whoever rests on a bench; after a moment of stillness the first one opens by itself. */
  const tmpLook = new T.Vector3();
  function frameBench(dt) {
    const b = player.sittingBenchId ? BENCH_BY_ID[player.sittingBenchId] : null;
    if (b && !photo.active) {
      shot.idle += dt;
      if (shot.idle > 4 && shot.idle - dt <= 4 && shot.view === 0 && !reducedMotion) {
        shot.view = 1;
        callbacks.onBenchView?.(1);
      }
    }
    const on = Boolean(b) && shot.view > 0 && !photo.active;
    const goal = on ? 1 : 0;
    shot.blend = reducedMotion ? goal : shot.blend + (goal - shot.blend) * Math.min(1, dt * 1.6);
    if (on) {
      const fx = Math.sin(b.rotY), fz = Math.cos(b.rotY);
      const y = terrainHeight(b.x, b.z);
      const drift = reducedMotion ? 0 : Math.sin(elapsed * 0.13) * 0.45;
      // [back, side, up] of the camera, then [ahead, up] of the point it looks at, then the lens
      const [back, side, up, ahead, lookUp, fov] = {
        1: [5.4, 1.6 + drift, 2.7, 16, -0.4, 44],
        2: [-1.5, 3.3 + drift * 0.4, 1.25, 0.5, 1.0, 38],
        3: [1.7, 0.75 + drift * 0.3, 1.75, 14, 0.7, 46],
      }[shot.view];
      const px = b.x - fx * back + fz * side, pz = b.z - fz * back - fx * side;
      const ease = shot.blend < 0.05 || reducedMotion ? 1 : Math.min(1, dt * 1.4);
      shot.pos.lerp(tmpVec.set(px, Math.max(terrainHeight(px, pz) + 0.5, y + up), pz), ease);
      shot.look.lerp(tmpVec.set(b.x + fx * ahead, y + lookUp, b.z + fz * ahead), ease);
      shot.fov += (fov - shot.fov) * ease;
    }
    if (shot.blend > 0.001) {
      camera.position.lerp(shot.pos, shot.blend);
      tmpLook.lerp(shot.look, shot.blend);
    }
    const lens = baseFov();
    const fov = lens + (Math.min(lens, shot.fov * (camera.aspect < 1 ? 1.4 : 1)) - lens) * shot.blend;
    if (Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function update(dt, moveInput) {
    const clampedDt = Math.min(dt, 0.10);
    elapsed += clampedDt;
    poolTimer += clampedDt;

    if (state.atmosphere !== currentAtmoKey) applyAtmosphereTarget(state.atmosphere);
    stepClock(clampedDt);
    weather.setMode(state.weather);
    weather.step(clampedDt);
    const w = weather.now;
    const dark = darkness();
    if (state.quality !== appliedQualityMode) {
      appliedQualityMode = state.quality;
      applyQuality(state.quality);
    }
    atmoCtl.step(Math.min(1, clampedDt * 1.8));
    if (envSwapTimer > 0) {
      envSwapTimer -= clampedDt;
      if (envSwapTimer <= 0 && envKey !== phaseKey) { envKey = phaseKey; applyEnvironment(); }
    }
    film.uExposure.value = renderer.toneMappingExposure = live.exposure;
    scene.fog.color.copy(toScene(scene.background.copy(live.fog)));
    scene.fog.density = live.fogDensity * (1 + w.rain * 0.4 + w.snow * 0.55);
    hemi.color.copy(live.hemiSky);
    hemi.groundColor.copy(live.hemiGround);
    hemi.intensity = live.hemiInt * (tier.env ? 0.82 : 1.0) * (1 + vigilGlow * 0.3 * dark);
    scene.environmentIntensity = live.envInt;
    moonLight.color.copy(live.keyCol);
    moonLight.intensity = live.keyInt * (1 - w.cloud * 0.55);
    fillLight.color.copy(live.fillCol);
    fillLight.intensity = live.fillInt;

    // Keep shadow frustum centred near the player across the expanded hilltop
    moonLight.target.position.set(player.x, player.y, player.z);
    const kp = live.keyPos;
    moonLight.position.set(player.x + kp.x * 0.85, player.y + kp.y, player.z + kp.z * 0.85);

    const mx = moveInput.x;
    const mz = moveInput.z;
    const hasManualInput = !photo.active && Math.hypot(mx, mz) > 0.08;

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

    if (!player.readingId && !player.talkingId && !player.sittingBenchId && !photo.active && !walker.busy) {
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
        const stopDist = player.walkTarget.monumentId ? 2.1 : (player.walkTarget.benchId ? 1.85 : (player.walkTarget.villagerId ? 1.7 : 0.35));
        if (dist <= stopDist) {
          const monId = player.walkTarget.monumentId;
          const benchId = player.walkTarget.benchId;
          const villagerId = player.walkTarget.villagerId;
          player.walkTarget = null;
          destRing.visible = false;
          if (monId && callbacks.onArriveMonument) callbacks.onArriveMonument(monId);
          else if (benchId) sitOnBench(benchId);
          else if (villagerId) callbacks.onArriveVillager?.(villagerId);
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
    const flicker = reducedMotion ? 1.0 : 1.0 + Math.sin(elapsed * 7.3) * 0.06 + Math.cos(elapsed * 13.1) * 0.04;
    lanternLight.position.copy(tmpVec);
    lanternLight.intensity = live.lanternInt * flicker;
    lanternHalo.position.copy(tmpVec);
    lanternHalo.scale.setScalar((0.5 + flicker * 0.08) * (0.7 + live.lanternInt * 0.06));
    lanternHalo.material.opacity = Math.min(1, 0.35 + live.lanternInt * 0.1) * (post.active ? 0.5 : 1);

    // Refresh light & spirit pools periodically as player explores
    if (poolTimer >= 0.45) {
      poolTimer = 0;
      reassignPools(false);
      detectDistrictAndLandmark();
    }
    carveTimer += clampedDt;
    if (carveTimer > 0.12) {
      carveTimer = 0;
      epitaphs.update(player.x, player.z);
    }

    // Townspeople turn to whoever comes near, and go back to their thoughts afterwards
    for (const v of villagers) {
      const dx = player.x - v.data.x, dz = player.z - v.data.z;
      const d = Math.hypot(dx, dz);
      thinOut(v.rig, d, 80);
      if (d > 45) continue;
      const talking = player.talkingId === v.data.id;
      const want = d < 5 || talking ? Math.atan2(dx, dz) : v.home;
      const diff = Math.atan2(Math.sin(want - v.rig.root.rotation.y), Math.cos(want - v.rig.root.rotation.y));
      v.rig.root.rotation.y += diff * Math.min(1, clampedDt * 3);
      v.rig.play(talking ? 'talk' : 'idle');
      v.rig.update(clampedDt);
    }

    const lampFlick = reducedMotion ? 0 : 0.06;
    for (const p of pooledLights) {
      if (p.src) {
        p.light.intensity = p.src.base * (1 + Math.sin(elapsed * 4.5 + p.src.phase) * lampFlick) * (0.55 + live.lanternInt * 0.08);
      }
    }
    // Lamp halos: brighter in the dark, fading with distance (they ignore fog, so fade by hand)
    const haloStrength = Math.min(1, 0.25 + live.lanternInt * 0.12) * (post.active ? 0.5 : 1);
    for (const g of lampGlows) {
      const d = Math.hypot(g.src.x - camera.position.x, g.src.z - camera.position.z);
      const fade = Math.exp(-Math.pow(d * live.fogDensity * 0.9, 2));
      g.sprite.material.opacity = haloStrength * fade * (1 + Math.sin(elapsed * 4.5 + g.src.phase) * lampFlick);
      g.sprite.visible = g.sprite.material.opacity > 0.02;
    }

    if (spiritMat) spiritMat.opacity = 0.56 + dark * 0.22;   // faint by day, clear at night
    for (const sp of spiritPool) {
      if (sp.rig.root.visible) sp.rig.update(clampedDt);
    }

    for (const rv of ravens) {
      const d = Math.hypot(player.x - rv.x, player.z - rv.z);
      thinOut(rv.rig, d, 55);
      if (rv.rig.root.visible) rv.rig.update(clampedDt);
      if (rv.cooldown > 0) rv.cooldown -= clampedDt;
      if (d < 5.5 && rv.cooldown <= 0 && !rv.rig.busy) {
        rv.rig.play('caw', { once: true });
        rv.cooldown = 14 + Math.random() * 10;
      }
    }

    // Drifting autumn leaves recycling gently around the player
    const leafPace = reducedMotion ? 0.35 : 1;
    for (let i = 0; i < leafCount; i++) {
      const l = leaves[i];
      l.x += (l.vx * w.wind * w.wind + Math.sin(elapsed * 0.9 + l.phase) * 0.25) * clampedDt * leafPace;
      l.y += l.vy * clampedDt * leafPace;
      l.z += (l.vz + Math.cos(elapsed * 0.7 + l.phase) * 0.18) * clampedDt * leafPace;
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
    motes.material.opacity = (0.15 + dark * 0.73) * (1 - w.rain * 0.6);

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
    nearestInteract = player.sittingBenchId || photo.active ? null : findNearestInteractable();
    const nextKey = nearestInteract ? `${nearestInteract.kind}:${nearestInteract.data.id}` : null;
    if (prevKey !== nextKey) {
      callbacks.onNearInteractable?.(nearestInteract);
    }

    if (nearestInteract) {
      const d = nearestInteract.data;
      nearRing.position.set(d.x, terrainHeight(d.x, d.z) + 0.08, d.z);
      nearRing.scale.setScalar(d.id === 'the-hill' ? 1.9 : 1.0);
      nearRingMat.color.setHex(nearestInteract.kind === 'monument' ? 0xe9c46a : 0x9cd8b8);
      nearRingMat.opacity = 0.65 + Math.sin(elapsed * 4) * 0.15;
    } else {
      nearRingMat.opacity += (0 - nearRingMat.opacity) * Math.min(1, clampedDt * 8);
    }

    if (destRing.visible) {
      destRing.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.12);
    }

    // Smooth third-person orbit camera (pulls slightly closer when reading, serene wider view when seated on a bench)
    const portrait = camera.aspect < 1;
    const userDist = camState.dist * (portrait ? 1.12 : 1);
    let desiredDist = photo.active ? camState.dist : (player.readingId ? 4.3 : (player.talkingId ? 4.4 : (player.sittingBenchId ? 5.8 : userDist)));
    const desiredLookY = player.y + (player.sittingBenchId ? 1.15 : (player.readingId ? 1.35 : 1.4));
    const follow = Math.min(1, clampedDt * (reducedMotion ? 9 : 6.5));
    camState.lookAt.x += (player.x - camState.lookAt.x) * follow;
    camState.lookAt.y += (desiredLookY - camState.lookAt.y) * follow;
    camState.lookAt.z += (player.z - camState.lookAt.z) * follow;

    // Pull in before passing through tall landmarks and the gate pillars, ease back out slowly
    const dirX = Math.sin(camState.yaw);
    const dirZ = Math.cos(camState.yaw);
    const horiz = Math.cos(camState.pitch);
    const allowed = occludedDistance(camState.lookAt.x, camState.lookAt.z, dirX, dirZ, desiredDist * horiz) / Math.max(0.2, horiz);
    desiredDist = Math.min(desiredDist, allowed);
    const camEase = desiredDist < camState.smoothDist ? 10 : 2.2;
    camState.smoothDist += (desiredDist - camState.smoothDist) * Math.min(1, clampedDt * camEase);

    const hDist = Math.cos(camState.pitch) * camState.smoothDist;
    const vDist = Math.sin(camState.pitch) * camState.smoothDist;
    const cx = camState.lookAt.x + dirX * hDist;
    const cz = camState.lookAt.z + dirZ * hDist;
    const minGroundY = terrainHeight(cx, cz) + 0.65;
    const cy = Math.max(minGroundY, camState.lookAt.y + vDist);
    camera.position.set(cx, cy, cz);
    tmpLook.copy(camState.lookAt);
    frameBench(clampedDt);
    camera.lookAt(tmpLook);

    // Fill light rides with the camera so faces turned toward the viewer are softly lit
    fillLight.position.set(cx, cy + 3, cz);
    fillLight.target.position.copy(camState.lookAt);

    // Sky, distant layers, mist, grass and birds
    walker.root.visible = !photo.active || photo.figure;
    lanternHalo.visible = walker.root.visible;
    sky.update(camera, clampedDt, { reducedMotion, cloud: w.cloud });
    river.update(clampedDt, elapsed, { reducedMotion, wind: w.wind, cloud: w.cloud });
    weatherFx.update(clampedDt, elapsed, camera, live, w, { reducedMotion, viewHeight: canvas.height });
    vigil.update(elapsed, dark, reducedMotion);
    storyThreads.update(clampedDt, dark, canvas.height, reducedMotion);
    distant.update(clampedDt, { reducedMotion });
    mist.update(clampedDt, player.x, player.z, { reducedMotion });
    grass.update(elapsed, player.x, player.z, { reducedMotion, wind: w.wind });
    flock.update(clampedDt, elapsed, camera.position, { reducedMotion });

    surface.uTime.value = elapsed;
    surface.uSway.value = reducedMotion ? 0 : Math.min(2.2, w.wind);
    batched.update(camera.position, tier.lod);

    adaptResolution(dt);
    renderer.info.reset();
    post.render(scene, camera);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.fov = baseFov();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);
  resize();
  await texturesReady();

  return {
    update,
    resize,
    orbit(dx, dy) {
      camState.yaw -= dx * 0.0055;
      camState.pitch = Math.max(photo.active ? -0.12 : 0.14, Math.min(photo.active ? 1.25 : 0.95, camState.pitch + dy * 0.0045));
      shot.idle = 10; // the player took the camera: no automatic framing
      if (shot.view) { shot.view = 0; callbacks.onBenchView?.(0); }
    },
    zoom(delta) {
      camState.dist = Math.max(photo.active ? 1.8 : 3.6, Math.min(photo.active ? 18 : 12.5, camState.dist + delta * 0.004));
    },
    handleTap(clientX, clientY) {
      if (photo.active || player.talkingId) return false;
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
        if (ud.villagerId) {
          const v = VILLAGERS.find(o => o.id === ud.villagerId);
          if (Math.hypot(player.x - v.x, player.z - v.z) <= 2.8) callbacks.onArriveVillager?.(v.id);
          else {
            player.walkTarget = { x: v.x, z: v.z, monumentId: null, benchId: null, villagerId: v.id };
            destRing.position.set(v.x, terrainHeight(v.x, v.z) + 0.08, v.z);
            destRing.visible = true;
          }
          return true;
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
      if (sp) sp.rig.play('rise', { once: true, weight: 5 });
    },
    stopReading() {
      player.readingId = null;
      walker.play('idle');
    },
    startTalking(villagerId) {
      const v = VILLAGERS.find(o => o.id === villagerId);
      if (!v) return;
      if (player.sittingBenchId) standUp();
      player.talkingId = villagerId;
      player.walkTarget = null;
      destRing.visible = false;
      faceTarget(v.x, v.z);
    },
    stopTalking() { player.talkingId = null; },
    /** Bench framing: 0 = free camera, 1..3 = composed views. Returns the view now shown. */
    nextBenchView() {
      if (!player.sittingBenchId) return 0;
      shot.view = (shot.view + 1) % 4;
      shot.idle = 10;
      return shot.view;
    },
    setPhotoMode(on) {
      photo.active = Boolean(on);
      photo.figure = true;
      if (!on) {
        camState.pitch = Math.max(0.14, Math.min(0.95, camState.pitch));
        camState.dist = Math.max(3.6, Math.min(12.5, camState.dist));
      } else player.walkTarget = null;
    },
    setPhotoFigure(v) { photo.figure = Boolean(v); },
    get photoFigure() { return photo.figure; },
    /** Renders one frame and copies it to a 2D canvas at once (the GL buffer is not preserved). */
    capture() {
      post.render(scene, camera);
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height;
      out.getContext('2d').drawImage(canvas, 0, 0);
      return out;
    },
    /** What the ears need to know: place, heading, hour, light and weather. */
    getAmbience() {
      const n = weather.now;
      return { x: player.x, z: player.z, yaw: camState.yaw, phase: phaseKey, hour: cycling() ? state.hour : PRESET_HOURS[state.atmosphere], cycling: cycling(), rain: n.rain, snow: n.snow, wind: n.wind, cover: n.cover, kind: n.kind };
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
    /** Debug/QA: draw calls, triangles and the active quality tier. */
    getRenderInfo() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        tier: tierKey,
        memory: { textures: textureMemory(), targets: post.memory },
        pixelRatio,
        batchedMeshes: batched.sourceCount,
        batches: batched.meshes.length,
        epitaphs: epitaphs.shown,
        candles: candleLights.length,
        threadLinks: storyThreads.links,
        view: shot.view,
        weather: { ...weather.now },
        phase: phaseKey,
      };
    },
    /** Debug/QA: the Three.js scene graph (only exposed through ?debug). */
    get debugScene() {
      return { scene, camera, camState, player, live };
    },
    get qualityTier() { return tierKey; },
  };
}
