/* The living garden diorama: menu and garden screens share one canvas and one scene. */
import * as T from '../../vendor/three.js';
import { loadAnimatedCat, loadLibrary } from './assets.js';

const FLOWER_BEDS = {
  primavera: ['fibonacci', 'pitagora', 'euclide', 'calcolo', 'statistica'],
  estate: ['galilea', 'newton', 'keplero', 'maxwell', 'faraday'],
  autunno: ['schrodinger', 'eratostene', 'pascal', 'termodinamica', 'archimede'],
  inverno: ['leopardi', 'einstein', 'godel', 'turing', 'lorenz'],
};

/* I due fiori aggiunti in 0.3.0 non hanno ancora un GLB dedicato: il diorama
   riusa i modelli di due fiori d'inverno (la scheda 2D e il minigioco restano
   originali). Basta rimuovere la mappa quando i GLB saranno rigenerati. */
const FLOWER_MODELS = { godel: 'leopardi', turing: 'lorenz' };

const BEDS = {
  primavera: { x: -3.0, z: 3.0, offsets: [[-0.65, 0.55], [0.65, 0.55], [-0.65, -0.55], [0.65, -0.55], [0, 0]] },
  estate: { x: 3.0, z: 3.0, offsets: [[-0.65, 0.55], [0.65, 0.55], [-0.65, -0.55], [0.65, -0.55], [0, 0]] },
  autunno: { x: -3.0, z: -3.0, offsets: [[-0.65, 0.55], [0.65, 0.55], [-0.65, -0.55], [0.65, -0.55], [0, 0]] },
  inverno: { x: 3.0, z: -3.0, offsets: [[-0.65, 0.55], [0.65, 0.55], [-0.65, -0.55], [0.65, -0.55], [0, 0]] },
};

const SEASON_PALETTE = {
  primavera: { skyTop: 0xbfd8df, skyBottom: 0xf7ead7, fog: 0xf7ead7, hemiSky: 0xcfdfe8, hemiGround: 0x8fae7e, sun: 0xffe0b0, sunInt: 2.3, particle: 0xf3c0cf, particleSize: 0.11 },
  estate: { skyTop: 0xa9d4e8, skyBottom: 0xfbe9c8, fog: 0xfbe9c8, hemiSky: 0xb9d9e8, hemiGround: 0x9db88a, sun: 0xffe6b0, sunInt: 2.6, particle: 0xf2d49b, particleSize: 0.09 },
  autunno: { skyTop: 0xd8b6a0, skyBottom: 0xf7ead7, fog: 0xf7ead7, hemiSky: 0xe8c7b0, hemiGround: 0x8a7768, sun: 0xffcf9a, sunInt: 2.0, particle: 0xc47a5a, particleSize: 0.13 },
  inverno: { skyTop: 0xb9cfe0, skyBottom: 0xf1f4f6, fog: 0xf1f4f6, hemiSky: 0xcfe3ee, hemiGround: 0xb8c4cc, sun: 0xe8f0ff, sunInt: 1.7, particle: 0xffffff, particleSize: 0.10 },
};

const NIGHT = { skyTop: 0x0b1026, skyBottom: 0x1c2a44, fog: 0x101c34, hemiSky: 0x53698c, hemiGround: 0x171a22, sun: 0xb9d0ff, sunInt: 0.8 };

function isWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

function skyTexture(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#' + top.toString(16).padStart(6, '0'));
  g.addColorStop(0.58, '#' + top.toString(16).padStart(6, '0'));
  g.addColorStop(0.86, '#' + bottom.toString(16).padStart(6, '0'));
  g.addColorStop(1, '#' + bottom.toString(16).padStart(6, '0'));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export async function createGarden({ onPick } = {}) {
  if (!isWebGL()) throw new Error('WebGL unavailable');
  const menuStage = document.getElementById('menu-stage');
  const gardenStage = document.getElementById('garden-stage');
  if (!menuStage || !gardenStage) throw new Error('3D stages missing');

  const canvas = document.createElement('canvas');
  canvas.id = 'cozy-canvas';
  canvas.className = 'cozy-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  menuStage.appendChild(canvas);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const low = window.innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.35 : 1.8));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  scene.background = new T.Color(0xbfd8df);
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 80);
  scene.fog = new T.Fog(SEASON_PALETTE.primavera.fog, 16, 42);

  const hemi = new T.HemisphereLight(SEASON_PALETTE.primavera.hemiSky, SEASON_PALETTE.primavera.hemiGround, 1.1);
  scene.add(hemi);
  const sun = new T.DirectionalLight(SEASON_PALETTE.primavera.sun, 2.3);
  sun.position.set(8, 13, 7);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 42;
  const s = 13;
  sun.shadow.camera.left = -s;
  sun.shadow.camera.right = s;
  sun.shadow.camera.top = s;
  sun.shadow.camera.bottom = -s;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(sun.target);
  const rim = new T.DirectionalLight(0xcfe3e8, 0.42);
  rim.position.set(-8, 7, -9);
  scene.add(rim);

  // A sky dome with a soft vertical gradient.
  let skyMat = new T.MeshBasicMaterial({ map: skyTexture(SEASON_PALETTE.primavera.skyTop, SEASON_PALETTE.primavera.skyBottom), side: T.BackSide, depthWrite: false, fog: false, toneMapped: false });
  const sky = new T.Mesh(new T.SphereGeometry(38, 24, 16), skyMat);
  scene.add(sky);

  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,244,210,0.85)');
    g.addColorStop(0.75, 'rgba(255,214,130,0.20)');
    g.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }
  const glowTex = makeGlowTexture();

  // Stars and fireflies are Points; only visible in the night palette.
  const starCount = 220;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = Math.random() * Math.PI * 0.42;
    const r = 30 + Math.random() * 5;
    starPos[i * 3] = Math.cos(a) * Math.sin(b) * r;
    starPos[i * 3 + 1] = Math.cos(b) * r + 5;
    starPos[i * 3 + 2] = Math.sin(a) * Math.sin(b) * r;
  }
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const stars = new T.Points(starGeo, new T.PointsMaterial({
    color: 0xe8eaff, size: 0.32, map: glowTex, transparent: true, opacity: 0.9,
    depthWrite: false, blending: T.AdditiveBlending, fog: false,
  }));
  stars.visible = false;
  scene.add(stars);

  const [gardenLib, flowersLib, gatta, propsLib] = await Promise.all([
    loadLibrary('garden'),
    loadLibrary('flowers'),
    loadAnimatedCat('gatta'),
    loadLibrary('props'),
  ]);

  // Static garden roots
  for (const name of ['garden_ground', 'garden_tree', 'garden_bench', 'garden_greenhouse', 'garden_lanterns', 'garden_gate', 'garden_sign']) {
    const obj = gardenLib.clone(name);
    if (obj) scene.add(obj);
  }

  // Cozy props in the garden
  const props = {};
  function placeProp(name, pos, rotY = 0, scale = 1) {
    const obj = propsLib.clone(name);
    if (!obj) return null;
    obj.position.set(...pos);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    scene.add(obj);
    props[name] = obj;
    return obj;
  }
  placeProp('book_stack', [0.48, 0.70, 2.04], -0.45, 0.78);
  placeProp('letter', [0.57, 0.72, 1.76], 0.55, 0.78);
  placeProp('yarn', [1.12, 0.09, 2.34], 0.2, 0.8);
  placeProp('watering_can', [-1.95, 0.16, 2.25], -0.5, 0.8);
  placeProp('picnic_basket', [-1.25, 0.10, -0.35], 0.35, 0.72);
  const bird = placeProp('bird', [1.70, 1.94, -2.25], 0.2, 0.85);
  const butterflies = [];
  for (let i = 0; i < 3; i++) {
    const b = placeProp('butterfly', [-2.6 + i * 2.5, 1.2 + i * 0.25, 1.0 - i * 1.8], 0, 0.65);
    if (b) butterflies.push({ obj: b, phase: i * 2.1, baseY: b.position.y, baseX: b.position.x, baseZ: b.position.z });
  }

  // Lantern lights at the known lantern positions (Blender x, z, -y).
  const lanternLights = [];
  const lanternPositions = [[-4.3, 1.64, 4.3], [4.3, 1.64, 4.3], [-1.9, 1.64, 4.7], [0.85, 1.88, -1.15], [-1.3, 1.34, 0.02]];
  lanternPositions.forEach((p, i) => {
    const light = new T.PointLight(0xffc36b, 0, 6.5, 2);
    light.position.set(p[0], p[1], p[2]);
    scene.add(light);
    lanternLights.push({ light, phase: i * 1.7 });
  });

  // Flower nodes and their hitboxes
  const flowerNodes = new Map();
  const hitMeshes = [];
  const hitMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hitGeo = new T.CylinderGeometry(0.32, 0.32, 0.95, 8);
  for (const [season, ids] of Object.entries(FLOWER_BEDS)) {
    const bed = BEDS[season];
    ids.forEach((id, i) => {
      const [dx, dz] = bed.offsets[i] || [0, 0];
      const x = bed.x + dx;
      const z = bed.z + dz;
      const modelId = FLOWER_MODELS[id] || id;
      const bud = flowersLib.clone(`flower_${modelId}_bud`);
      const bloom = flowersLib.clone(`flower_${modelId}_bloom`);
      if (!bud || !bloom) return;
      const group = new T.Group();
      group.position.set(x, 0.11, z);
      group.rotation.y = hash(id) * Math.PI * 2;
      group.scale.setScalar(1.30 + hash(id + 's') * 0.22);
      group.add(bud);
      bloom.visible = false;
      group.add(bloom);
      scene.add(group);

      const ring = new T.Mesh(
        new T.RingGeometry(0.24, 0.36, 20).rotateX(-Math.PI * 0.5),
        new T.MeshBasicMaterial({ color: 0xf2d49b, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }),
      );
      ring.position.set(0, 0.015, 0);
      group.add(ring);

      const hit = new T.Mesh(hitGeo, hitMat);
      hit.position.set(x, 0.55, z);
      hit.userData.flowerId = id;
      scene.add(hit);
      hitMeshes.push(hit);
      flowerNodes.set(id, { group, bud, bloom, ring, phase: hash(id + 'p') * Math.PI * 2, baseScale: group.scale.x, state: 'seme' });
    });
  }

  function setFlowerState(id, state) {
    const n = flowerNodes.get(id);
    if (!n) return;
    n.state = state || 'seme';
    const open = n.state === 'fiore';
    n.bloom.visible = open;
    n.bud.visible = !open;
    n.ring.material.opacity = open ? 0.42 : n.state === 'germoglio' ? 0.20 : 0.0;
    const target = open ? 1.06 : (n.state === 'germoglio' ? 1.02 : 0.92);
    n.group.scale.setScalar(n.baseScale * target);
  }

  function setFlowers(states) {
    setFlowersCalls++;
    lastStatesArg = states;
    flowerStates = states || {};
    for (const id of flowerNodes.keys()) setFlowerState(id, states[id]);
    refreshCats();
  }

  // Gatta on the bench: the anchor of the menu and garden.
  gatta.root.position.set(0, 0.68, 2.0);
  gatta.root.scale.setScalar(0.92);
  gatta.root.rotation.y = 1.1;
  gatta.play('sit');
  scene.add(gatta.root);
  const gattaHit = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.8, 8), hitMat);
  gattaHit.position.set(0, 1.0, 2.0);
  gattaHit.userData.catId = 'gatta';
  scene.add(gattaHit);
  hitMeshes.push(gattaHit);

  const cats = new Map();
  const loading = new Set();
  let currentSeason = 'primavera';
  let currentScreen = 'screen-menu';
  let flowerStates = {};
  let setFlowersCalls = 0;
  let lastStatesArg = null;
  let night = false;
  let quality = low ? 'low' : 'high';
  let running = true;
  let active = true;
  let focus = null;
  let effects = [];
  const clock = { last: performance.now() };
  const status = { ready: false };

  function catTarget(id) {
    const season = Object.keys(FLOWER_BEDS).find(s => FLOWER_BEDS[s].includes(id));
    const bed = BEDS[season];
    if (!bed) return null;
    const ids = FLOWER_BEDS[season];
    const i = ids.indexOf(id);
    const spread = ids.length === 3 ? 0.60 : 0.38;
    return {
      x: bed.x + (i - (ids.length - 1) / 2) * spread,
      y: 0.19,
      z: bed.z + 1.72,
    };
  }

  async function refreshCats() {
    const currentIds = new Set(FLOWER_BEDS[currentSeason] || []);
    for (const [id, entry] of cats) {
      const visible = currentIds.has(id) && flowerStates[id] === 'fiore';
      entry.rig.root.visible = visible;
      if (entry.hit) entry.hit.visible = visible;
      if (entry.cushion) entry.cushion.visible = visible;
      if (visible) entry.lastSeen = performance.now();
    }
    for (const id of currentIds) {
      if (id === 'leopardi') continue; // the Gatta herself lives on the bench
      if (flowerStates[id] !== 'fiore') continue;
      if (cats.has(id) || loading.has(id)) continue;
      loading.add(id);
      try {
        const rig = await loadAnimatedCat(id);
        const target = catTarget(id);
        if (!target) { loading.delete(id); continue; }
        rig.root.position.set(target.x, target.y, target.z);
        rig.root.scale.setScalar(0.90);
        rig.root.rotation.y = Math.atan2(10 - target.x, 4.5 - target.z);
        rig.play('sit');
        const stillWanted = (FLOWER_BEDS[currentSeason] || []).includes(id) && flowerStates[id] === 'fiore';
        rig.root.visible = stillWanted;
        scene.add(rig.root);
        const cushion = propsLib.clone('cushion');
        if (cushion) {
          cushion.position.set(target.x, 0.10, target.z);
          cushion.scale.setScalar(0.58);
          cushion.visible = stillWanted;
          scene.add(cushion);
        }
        const hit = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.62, 8), hitMat);
        hit.position.set(target.x, 0.5, target.z);
        hit.userData.catId = id;
        hit.visible = stillWanted;
        scene.add(hit);
        hitMeshes.push(hit);
        cats.set(id, { rig, hit, cushion, phase: hash(id) * 6.28, lastSeen: performance.now() });
      } catch (e) {
        console.warn('[garden3d] cat', id, e);
      } finally {
        loading.delete(id);
      }
    }
  }

  function setSeason(season) {
    if (!SEASON_PALETTE[season]) return;
    currentSeason = season;
    focus = null;
    const p = SEASON_PALETTE[season];
    if (!night) {
      hemi.color.setHex(p.hemiSky);
      hemi.groundColor.setHex(p.hemiGround);
      sun.color.setHex(p.sun);
      sun.intensity = p.sunInt;
      scene.fog.color.setHex(p.fog);
      skyMat.map = skyTexture(p.skyTop, p.skyBottom);
      skyMat.needsUpdate = true;
    }
    if (currentScreen === 'screen-garden') setCameraForSeason(season);
    if (particles) {
      particles.material.color.setHex(p.particle);
      particles.material.size = p.particleSize;
      particles.userData.fall = season === 'autunno' ? 0.35 : season === 'inverno' ? 0.45 : 0.12;
      particles.userData.drift = season === 'estate' ? 0.25 : 0.55;
    }
    refreshCats();
  }

  function setNight(on) {
    night = !!on;
    stars.visible = night;
    const p = SEASON_PALETTE[currentSeason];
    if (night) {
      hemi.color.setHex(NIGHT.hemiSky);
      hemi.groundColor.setHex(NIGHT.hemiGround);
      sun.color.setHex(NIGHT.sun);
      sun.intensity = NIGHT.sunInt;
      scene.fog.color.setHex(NIGHT.fog);
      skyMat.map = skyTexture(NIGHT.skyTop, NIGHT.skyBottom);
      fireflies.visible = true;
    } else {
      hemi.color.setHex(p.hemiSky);
      hemi.groundColor.setHex(p.hemiGround);
      sun.color.setHex(p.sun);
      sun.intensity = p.sunInt;
      scene.fog.color.setHex(p.fog);
      skyMat.map = skyTexture(p.skyTop, p.skyBottom);
      fireflies.visible = false;
    }
    skyMat.needsUpdate = true;
    for (const l of lanternLights) l.light.intensity = night ? 1.5 : 0.28;
  }

  function setCameraForSeason(_season) {
    cameraTarget.desiredPos.set(10.0, 11.0, 4.5);
    cameraTarget.desiredLook.set(0, 1.0, -1.0);
  }

  const cameraTarget = {
    pos: new T.Vector3(7.3, 6.0, 11.2),
    look: new T.Vector3(0, 1.15, 1.2),
    desiredPos: new T.Vector3(7.3, 6.0, 11.2),
    desiredLook: new T.Vector3(0, 1.15, 1.2),
  };

  function setCameraForScreen(screen) {
    if (screen === 'screen-menu') {
      cameraTarget.desiredPos.set(10.0, 8.8, 15.0);
      cameraTarget.desiredLook.set(0, 1.1, 0.6);
    } else if (screen === 'screen-garden') {
      if (focus) return;
      setCameraForSeason(currentSeason);
    }
  }

  function focusFlower(id) {
    const n = flowerNodes.get(id);
    if (!n) return;
    focus = id;
    const p = n.group.position;
    cameraTarget.desiredPos.set(p.x + 2.1, 2.9, p.z + 3.1);
    cameraTarget.desiredLook.set(p.x, 0.8, p.z);
  }

  function clearFocus() {
    focus = null;
    if (currentScreen === 'screen-garden') setCameraForSeason(currentSeason);
  }

  // Particles: seasonal petals / pollen / leaves / snow, plus fireflies.
  const particleCount = 90;
  const pPos = new Float32Array(particleCount * 3);
  const pBase = [];
  for (let i = 0; i < particleCount; i++) {
    const x = (Math.random() - 0.5) * 12;
    const y = 0.2 + Math.random() * 5;
    const z = (Math.random() - 0.5) * 12;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pBase.push({ x, y, z, phase: Math.random() * 6.28, speed: 0.3 + Math.random() * 0.6 });
  }
  const pGeo = new T.BufferGeometry();
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  const pMat = new T.PointsMaterial({
    color: SEASON_PALETTE.primavera.particle, size: 0.11, map: glowTex,
    transparent: true, opacity: 0.78, depthWrite: false, blending: T.AdditiveBlending,
  });
  const particles = new T.Points(pGeo, pMat);
  particles.userData = { fall: 0.12, drift: 0.55 };
  particles.frustumCulled = false;
  scene.add(particles);

  const fireflyCount = 34;
  const fPos = new Float32Array(fireflyCount * 3);
  const fBase = [];
  for (let i = 0; i < fireflyCount; i++) {
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 11;
    fPos[i * 3] = x; fPos[i * 3 + 1] = 0.6 + Math.random() * 2.2; fPos[i * 3 + 2] = z;
    fBase.push({ x, z, h: 0.6 + Math.random() * 2.2, phase: Math.random() * 6.28, speed: 0.4 + Math.random() * 0.7 });
  }
  const fGeo = new T.BufferGeometry();
  fGeo.setAttribute('position', new T.BufferAttribute(fPos, 3));
  const fireflies = new T.Points(fGeo, new T.PointsMaterial({
    color: 0xffe094, size: 0.2, map: glowTex, transparent: true, opacity: 0.9,
    depthWrite: false, blending: T.AdditiveBlending,
  }));
  fireflies.visible = false;
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  function resize() {
    const stage = currentScreen === 'screen-garden' ? gardenStage : menuStage;
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    canvas.style.width = '100%';
    canvas.style.height = '100%';
  }

  function setScreen(screen) {
    currentScreen = screen || 'screen-menu';
    const isMenu = currentScreen === 'screen-menu';
    const isGarden = currentScreen === 'screen-garden';
    if (isMenu) {
      if (canvas.parentElement !== menuStage) menuStage.appendChild(canvas);
      menuStage.classList.add('on');
      gardenStage.classList.remove('on');
    } else if (isGarden) {
      if (canvas.parentElement !== gardenStage) gardenStage.appendChild(canvas);
      gardenStage.classList.add('on');
      menuStage.classList.remove('on');
    } else {
      if (canvas.parentElement !== menuStage) menuStage.appendChild(canvas);
      menuStage.classList.remove('on');
      gardenStage.classList.remove('on');
    }
    active = isMenu || isGarden;
    setCameraForScreen(currentScreen);
    resize();
  }

  // A quick flower-bloom reward. The UI drives the state machine; this is juice.
  function bloom(id) {
    const n = flowerNodes.get(id);
    if (!n) return;
    n.bloom.visible = true;
    n.bud.visible = false;
    n.bloom.scale.setScalar(0.05);
    effects.push({ t: 0, id, node: n });
    focusFlower(id);
  }

  function raycast(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ndc = new T.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(hitMeshes, false)[0] || null;
  }

  canvas.addEventListener('pointerdown', e => {
    if (!active) return;
    const hit = raycast(e.clientX, e.clientY);
    if (!hit) return;
    const flowerId = hit.object.userData.flowerId;
    const catId = hit.object.userData.catId;
    if (flowerId && currentScreen === 'screen-garden') {
      if (onPick) onPick(flowerId);
      return;
    }
    if (catId) {
      const entry = catId === 'gatta' ? { rig: gatta } : cats.get(catId);
      if (entry) {
        entry.rig.play(catId === 'gatta' ? 'purr' : 'happy', { once: catId !== 'gatta' });
        if (window.AudioSys) {
          window.AudioSys.meow(catId === 'gatta' ? 1 : 1.1);
          if (catId === 'gatta') {
            window.AudioSys.purrStart();
            setTimeout(() => window.AudioSys?.purrStop?.(), 1600);
          }
        }
      }
    }
  });

  function update(dt, t) {
    // Camera spring
    const k = 1 - Math.pow(0.001, dt);
    cameraTarget.pos.lerp(cameraTarget.desiredPos, k);
    cameraTarget.look.lerp(cameraTarget.desiredLook, k);
    // slow idler drift, not when reduced motion
    const drift = active && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? Math.sin(t * 0.16) * 0.16 : 0;
    camera.position.set(cameraTarget.pos.x + drift, cameraTarget.pos.y, cameraTarget.pos.z);
    camera.lookAt(cameraTarget.look);
    sun.target.position.set(0, 0.8, 0);
    sun.target.updateMatrixWorld();

    // Flower sway and bloom effect
    for (const [id, n] of flowerNodes) {
      const sway = Math.sin(t * 0.8 + n.phase) * 0.018;
      n.group.rotation.z = sway;
      if (n.ring.material.opacity > 0) n.ring.material.opacity = 0.22 + Math.sin(t * 2 + n.phase) * 0.10;
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.t += dt;
      const p = Math.min(1, e.t / 0.8);
      const s = p < 0.7 ? (p / 0.7) * 1.15 : 1.15 - (p - 0.7) / 0.3 * 0.09;
      e.node.bloom.scale.setScalar(s);
      if (p >= 1) effects.splice(i, 1);
    }

    // Cats blink and breathe
    for (const [, c] of cats) {
      if (!c.rig.root.visible) continue;
      c.rig.update(dt);
      if (!c.rig.busy && Math.random() < dt * 0.05) c.rig.play('blink', { once: true });
    }
    gatta.update(dt);
    if (!gatta.busy && Math.random() < dt * 0.035) gatta.play('blink', { once: true });

    // Butterflies and bird
    for (const b of butterflies) {
      b.obj.position.x = b.baseX + Math.sin(t * 0.5 + b.phase) * 0.5;
      b.obj.position.z = b.baseZ + Math.cos(t * 0.4 + b.phase) * 0.5;
      b.obj.position.y = b.baseY + Math.sin(t * 0.7 + b.phase) * 0.16;
      b.obj.rotation.y = Math.sin(t * 0.4 + b.phase) * 0.7;
    }
    if (bird) bird.position.y = 1.94 + Math.sin(t * 1.2) * 0.02;

    // Seasonal particles
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      const b = pBase[i];
      const y = b.y - ((t * particles.userData.fall + b.phase) % 5.5);
      arr[i * 3] = b.x + Math.sin(t * 0.4 + b.phase) * particles.userData.drift;
      arr[i * 3 + 1] = 5.5 - Math.abs(y) + 0.2;
      arr[i * 3 + 2] = b.z + Math.cos(t * 0.35 + b.phase) * particles.userData.drift * 0.7;
    }
    pGeo.attributes.position.needsUpdate = true;

    if (night) {
      const fArr = fGeo.attributes.position.array;
      for (let i = 0; i < fireflyCount; i++) {
        const b = fBase[i];
        fArr[i * 3] = b.x + Math.sin(t * b.speed + b.phase) * 0.6;
        fArr[i * 3 + 1] = b.h + Math.sin(t * b.speed * 1.3 + b.phase) * 0.24;
        fArr[i * 3 + 2] = b.z + Math.cos(t * b.speed * 0.8 + b.phase) * 0.6;
      }
      fGeo.attributes.position.needsUpdate = true;
    }

    for (const l of lanternLights) {
      const flicker = 0.92 + Math.sin(t * 4 + l.phase) * 0.06 + Math.cos(t * 7 + l.phase) * 0.03;
      l.light.intensity = (night ? 1.5 : 0.28) * flicker;
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - clock.last) / 1000);
    clock.last = now;
    if (!running || !active) return;
    update(dt, now / 1000);
    renderer.render(scene, camera);
  }

  // Apply the bridge state that main.js exposes, so a late-loading module
  // matches the already-open screen, season and flowers.
  function applyBridgeState() {
    const bridge = window.Dererum;
    if (!bridge || typeof bridge.state !== 'function') {
      setScreen(document.querySelector('.screen.on')?.id || 'screen-menu');
      setSeason('primavera');
      setFlowers({});
      setNight(false);
      return;
    }
    const s = bridge.state();
    currentSeason = s.season || 'primavera';
    flowerStates = s.flowers || {};
    setScreen(s.screen || 'screen-menu');
    setSeason(currentSeason);
    setFlowers(flowerStates);
    setNight(Boolean(s.night));
  }

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
  });
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => resize());
    ro.observe(menuStage);
    ro.observe(gardenStage);
  }

  applyBridgeState();
  resize();
  status.ready = true;
  document.body.classList.add('has-3d');
  const loader = menuStage.querySelector('.scene-loading');
  if (loader) loader.remove();
  requestAnimationFrame(loop);

  return {
    get ready() { return status.ready; },
    setScreen, setSeason, setFlowers, setNight, focusFlower, clearFocus, bloom,
    setQuality(q) {
      quality = q || 'auto';
      const lowQ = quality === 'low';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowQ ? 1.1 : 1.8));
      renderer.shadowMap.enabled = !lowQ;
      sun.castShadow = !lowQ;
    },
    pause() { running = false; },
    resume() { running = true; clock.last = performance.now(); resize(); },
    resize,
    debug() {
      return {
        flowers: flowerNodes.size,
        cats: [...cats.entries()].map(([id, c]) => ({
          id, visible: c.rig.root.visible, pos: c.rig.root.position.toArray(),
        })),
        gatta: { visible: gatta.root.visible, pos: gatta.root.position.toArray() },
        season: currentSeason, screen: currentScreen, night,
        states: flowerStates,
        setFlowersCalls,
        lastStatesArg,
        loading: [...loading],
      };
    },
    get camera() { return camera; },
    get scene() { return scene; },
  };
}
