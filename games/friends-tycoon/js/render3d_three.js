/* RENDER3D_THREE — motore 3D WebGL (Three.js + 14 personaggi e arredi Blender GLB).
   Armonizzato con lo stile Dark Liquid Glass della PWA. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';

const MODEL_BASE = './assets/models/';

/* Temi arredamento personalizzabili (palette armonizzata Dark Liquid Glass) */
const ROOM_THEMES = {
  pastello: {
    name: 'Midnight Rose', floor: '#8f6754', wall: '#2c2242', trim: '#ff70a6',
    rugA: '#ff4d8d', rugB: '#35224d', skyDay: '#141128', skyEve: '#191029', skyNight: '#090714',
    winDay: '#7ad7ff', winEve: '#ff926b', winNight: '#4358b8',
    ambient: 0xf4e4ff, accent: '#ff4d8d'
  },
  loft: {
    name: 'Obsidian Loft', floor: '#5e493b', wall: '#222634', trim: '#ffb400',
    rugA: '#364a70', rugB: '#1c2438', skyDay: '#101421', skyEve: '#161321', skyNight: '#080a12',
    winDay: '#98d2ff', winEve: '#ff9d5c', winNight: '#334d8a',
    ambient: 0xe6ecff, accent: '#ffb400'
  },
  tropicale: {
    name: 'Laguna Notturna', floor: '#7d6247', wall: '#183340', trim: '#38e8d6',
    rugA: '#1ab8a8', rugB: '#143844', skyDay: '#0d1d29', skyEve: '#17142b', skyNight: '#07111a',
    winDay: '#7ef3ff', winEve: '#ff7a7a', winNight: '#285e85',
    ambient: 0xdffbff, accent: '#38e8d6'
  },
  cyber: {
    name: 'Cyber Liquid', floor: '#231d3b', wall: '#1f163b', trim: '#4deeff',
    rugA: '#ff3d9a', rugB: '#281c52', skyDay: '#120a2e', skyEve: '#19082e', skyNight: '#070414',
    winDay: '#6ee7ff', winEve: '#ff52b8', winNight: '#4f38b8',
    ambient: 0xe3d4ff, accent: '#4deeff'
  },
  reale: {
    name: 'Velluto Reale', floor: '#734b30', wall: '#2f1933', trim: '#ffd042',
    rugA: '#b8255f', rugB: '#4a1b3d', skyDay: '#170f24', skyEve: '#1f1126', skyNight: '#0d0717',
    winDay: '#ffdca8', winEve: '#ff9a52', winNight: '#5e3d8c',
    ambient: 0xfff0d6, accent: '#ffd042'
  }
};

const CHAR_QUIPS = {
  dario:     ['Stasera si fa storia! 🎉', 'L\'amicizia vince sempre!', 'Chi porta il ghiaccio? 🧊'],
  armandino: ['*squittio sospetto* 🐹', '*rosicchia un cavo* ⚡', 'Alle 3 scappo! 🌙'],
  doris:     ['Questa stanza chiede stile ✨', 'Outfit approvato! 💅', 'Aperitivo alle 19? 🥂'],
  tommy:     ['Alza i bassi! 🎸', 'Ho scritto un riff nuovo!', 'Dormire è sopravvalutato ⚡'],
  ricca:     ['La felpa non si toglie! 🧥', 'Un giro di birre? 🍺', 'Ho una storia assurda…'],
  luca:      ['Zzz… aspetta, si parte?! ✈️', 'Divano 10/10 🛋️', 'Ho già lo zaino pronto!'],
  fede:      ['Vassoio in arrivo! 🍻', 'Conosco il posto giusto!', 'Faccio io lo sconto 😉'],
  ruben:     ['Ho il coupon su Excel 📊', 'Matematicamente perfetto 🤓', 'Partita veloce? 🎮'],
  coppe:     ['Aspetta, mi chiama Franci 📱', 'Classe pura, amici ✨', 'Serata elegante? 🥂'],
  franci:    ['Ho portato le patatine! 🥔', 'Armandino mi sorride! 🐹', 'Relax totale 💖'],
  gando:     ['Il bot fattura da solo 💻', 'Un commit e arrivo!', 'Sistema 100% stabile… circa'],
  pietro:    ['Lavoro da remoto dalla spiaggia 🏖️', 'Quando partiamo?! ✈️', 'Arrivo tra 5 minuti (45)'],
  tubo:      ['Non toccate il sugo! 🍝', 'La griglia è sacra! 🔥', 'Salsa segreta pronta 👨‍🍳'],
  marci:     ['Passala! ⚽', 'C\'è sempre un posto in auto!', 'Torneo stasera? 🏆']
};

function makeWoodTexture(baseHex) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = baseHex;
  c.fillRect(0, 0, 256, 256);
  const rows = 8, cols = 4;
  const rh = 256 / rows, cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let k = -1; k <= cols; k++) {
      const shade = ((r * 7 + k * 13) % 5) * 0.035 - 0.07;
      c.fillStyle = shade >= 0 ? `rgba(255,255,255,${shade})` : `rgba(10,5,18,${-shade})`;
      c.fillRect(k * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      c.strokeStyle = 'rgba(15,8,24,0.28)';
      c.lineWidth = 1.5;
      c.strokeRect(k * cw + off, r * rh, cw, rh);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRugTexture(colA, colB) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 192;
  const c = cv.getContext('2d');
  c.fillStyle = colA;
  c.fillRect(0, 0, 256, 192);
  c.fillStyle = colB;
  c.fillRect(16, 16, 224, 160);
  c.strokeStyle = colA;
  c.lineWidth = 5;
  c.strokeRect(26, 26, 204, 140);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = 48; x <= 208; x += 32) {
    for (let y = 48; y <= 144; y += 32) {
      c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const R3D = (() => {
  let canvas = null;
  let overlayEl = null;
  let renderer = null;
  let threeScene = null;
  let camera = null;
  let houseGroup = null;
  let charGroup = null;
  let pickupGroup = null;
  let fxGroup = null;

  let sceneDef = null;
  let Wf = 7, Df = 6;

  /* Lights */
  let hemiLight = null, sunLight = null, fillLight = null, lampLight = null, discoLightA = null, discoLightB = null;
  let windowMats = [];
  let waterMeshes = [];
  let discoBalls = [];

  /* Orbit camera */
  let baseYaw = 0.24;
  let pitch = 0.62;
  let zoomFactor = 0.94;
  let swayT = 0;
  let camTarget = new THREE.Vector3(3.5, 0.95, 3.0);
  let baseDist = 13.0;

  /* Pointer / raycast */
  let dragging = false, moved = false;
  let startX = 0, startY = 0, dragYaw = 0, dragPitch = 0;
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();

  /* GLB Cache — arredi + tutti i 14 personaggi Blender dedicati! */
  const loader = new GLTFLoader();
  const modelCache = new Map();
  let preloadStarted = false;
  const CHAR_IDS = [
    'dario', 'armandino', 'doris', 'tommy', 'ricca', 'luca', 'fede',
    'ruben', 'coppe', 'franci', 'gando', 'pietro', 'tubo', 'marci'
  ];
  const MODEL_NAMES = [
    'divano', 'divano_lux', 'tavolo', 'sedia', 'tv', 'tv_cinema',
    'cucina', 'bagno', 'pianta', 'piscina', 'dj', 'bar', 'scaffale',
    'lampada', 'cassa', 'barbecue', 'car_parked',
    'pickup_coin', 'pickup_gift', 'pickup_coffee',
    ...CHAR_IDS.map(id => 'char_' + id)
  ];

  const charMeshes = new Map();
  let pickups = [];
  let pickupTimer = 5;
  let confetti = [];
  let partyTimer = 0;
  let clockT = 0;
  let lastSlotKey = '';

  function preloadModels() {
    if (preloadStarted) return;
    preloadStarted = true;
    const jobs = MODEL_NAMES.map(name => new Promise(resolve => {
      loader.load(
        MODEL_BASE + name + '.glb',
        gltf => {
          gltf.scene.traverse(obj => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          modelCache.set(name, gltf.scene);
          resolve();
        },
        undefined,
        () => resolve()
      );
    }));
    Promise.all(jobs).then(() => {
      if (threeScene && sceneDef) rebuild();
    });
  }

  function cloneModel(name) {
    const src = modelCache.get(name);
    if (!src) return null;
    const c = src.clone(true);
    c.traverse(o => {
      if (o.isMesh && o.material) {
        o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
      }
    });
    return c;
  }

  function getTheme() {
    const id = (typeof G !== 'undefined' && G.roomTheme && ROOM_THEMES[G.roomTheme]) ? G.roomTheme : 'pastello';
    return ROOM_THEMES[id];
  }

  function initThree(canvasEl) {
    if (renderer && renderer.domElement === canvasEl) return true;
    if (renderer) {
      try { renderer.dispose(); } catch (_) {}
      renderer = null;
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      console.warn('WebGL unavailable:', e);
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    /* Reset cached scene-bound references! (FIX: characters always rebuild on tab switch!) */
    charMeshes.clear();
    pickups = [];
    confetti = [];
    lastSlotKey = '';

    threeScene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1.38, 0.2, 120);

    /* Bright, crisp studio lighting so characters & furniture pop against dark glass */
    hemiLight = new THREE.HemisphereLight(0xf6ecff, 0x3b2c59, 1.35);
    threeScene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff4e6, 1.65);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 36;
    sunLight.shadow.camera.left = -10;
    sunLight.shadow.camera.right = 10;
    sunLight.shadow.camera.top = 10;
    sunLight.shadow.camera.bottom = -10;
    sunLight.shadow.bias = -0.0008;
    threeScene.add(sunLight);

    fillLight = new THREE.DirectionalLight(0x88d8ff, 0.65);
    fillLight.position.set(-7, 6, 9);
    threeScene.add(fillLight);

    lampLight = new THREE.PointLight(0xffcb77, 2.2, 11, 1.4);
    threeScene.add(lampLight);

    discoLightA = new THREE.PointLight(0xff4da6, 0, 14, 1.3);
    discoLightB = new THREE.PointLight(0x4deeff, 0, 14, 1.3);
    threeScene.add(discoLightA);
    threeScene.add(discoLightB);

    houseGroup = new THREE.Group();
    charGroup = new THREE.Group();
    pickupGroup = new THREE.Group();
    fxGroup = new THREE.Group();
    threeScene.add(houseGroup, charGroup, pickupGroup, fxGroup);

    preloadModels();
    return true;
  }

  function clearGroup(grp) {
    if (!grp) return;
    while (grp.children.length) grp.remove(grp.children[0]);
  }

  function to3D(x, z) {
    return { x: x, z: Df - z };
  }

  /* ---- Build dollhouse scene ---- */
  function rebuild() {
    const hDef = typeof currentHouse === 'function' ? currentHouse() : null;
    if (!hDef || typeof SCENES === 'undefined' || !SCENES[hDef.id]) {
      sceneDef = null;
      return null;
    }
    const s = SCENES[hDef.id];
    sceneDef = s;
    Wf = s.floorW;
    Df = s.floorD;
    camTarget.set(Wf / 2, 0.95, Df / 2);
    baseDist = Math.max(Wf, Df) * 1.42 + 3.1;

    if (!threeScene) return sceneDef;

    clearGroup(houseGroup);
    /* Force-rebuild characters whenever scene rebuilds (ensures real GLBs always replace fallbacks!) */
    clearGroup(charGroup);
    charMeshes.clear();
    windowMats = [];
    waterMeshes = [];
    discoBalls = [];

    const theme = getTheme();
    const hEntry = (typeof G !== 'undefined' && G.houses) ? G.houses[G.mainHouse] : null;
    const divanoLv = hEntry && typeof ownedRoom === 'function' ? ownedRoom(hEntry, 'divano') : 0;
    const tvLv = hEntry && typeof ownedRoom === 'function' ? ownedRoom(hEntry, 'tv') : 0;
    const giardinoLv = hEntry && typeof ownedRoom === 'function' ? ownedRoom(hEntry, 'giardino') : 0;

    /* 1. Obsidian-rimmed dollhouse plinth + wood floor */
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(Wf + 0.56, 0.44, Df + 0.56),
      new THREE.MeshStandardMaterial({ color: '#1b152b', roughness: 0.38, metalness: 0.25 })
    );
    plinth.position.set(Wf / 2, -0.23, Df / 2);
    plinth.receiveShadow = true;
    houseGroup.add(plinth);

    // Subtle luminous trim around base
    const trimRim = new THREE.Mesh(
      new THREE.BoxGeometry(Wf + 0.60, 0.04, Df + 0.60),
      new THREE.MeshStandardMaterial({ color: theme.trim, emissive: theme.trim, emissiveIntensity: 0.55, roughness: 0.25 })
    );
    trimRim.position.set(Wf / 2, -0.03, Df / 2);
    houseGroup.add(trimRim);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(Wf, Df),
      new THREE.MeshStandardMaterial({ map: makeWoodTexture(theme.floor), roughness: 0.48, metalness: 0.06 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(Wf / 2, 0.002, Df / 2);
    floor.receiveShadow = true;
    houseGroup.add(floor);

    /* 2. Cutaway walls */
    const H_ = 3.1;
    const wt = 0.22;
    const wallMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.65, metalness: 0.08 });
    const trimMat = new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.32, emissive: theme.trim, emissiveIntensity: 0.18 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(Wf + wt * 2, H_, wt), wallMat);
    backWall.position.set(Wf / 2, H_ / 2, -wt / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    houseGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wt, H_, Df + wt), wallMat);
    leftWall.position.set(-wt / 2, H_ / 2, Df / 2 - wt / 2);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    houseGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wt, H_ * 0.36, Df + wt), wallMat);
    rightWall.position.set(Wf + wt / 2, H_ * 0.18, Df / 2 - wt / 2);
    rightWall.receiveShadow = true;
    houseGroup.add(rightWall);

    const bbBack = new THREE.Mesh(new THREE.BoxGeometry(Wf, 0.14, 0.05), trimMat);
    bbBack.position.set(Wf / 2, 0.07, 0.025);
    const bbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, Df), trimMat);
    bbLeft.position.set(0.025, 0.07, Df / 2);
    houseGroup.add(bbBack, bbLeft);

    /* 3. Glowing windows */
    const frameMat = new THREE.MeshStandardMaterial({ color: '#e6e0f5', roughness: 0.35 });
    for (const fx of [Wf * 0.28, Wf * 0.72]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.24, 0.09), frameMat);
      frame.position.set(fx, 1.85, 0.02);
      houseGroup.add(frame);

      const paneMat = new THREE.MeshStandardMaterial({
        color: theme.winEve, emissive: theme.winEve, emissiveIntensity: 0.85, roughness: 0.1
      });
      windowMats.push(paneMat);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.04, 0.05), paneMat);
      pane.position.set(fx, 1.85, 0.05);
      houseGroup.add(pane);

      const mV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.08, 0.09), frameMat);
      mV.position.set(fx, 1.85, 0.06);
      const mH = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 0.09), frameMat);
      mH.position.set(fx, 1.85, 0.06);
      houseGroup.add(mV, mH);
    }

    /* 4. Glowing framed neon art on left wall */
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 1.38), frameMat);
    artFrame.position.set(0.03, 1.88, Df * 0.48);
    const artCanvas = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.80, 1.22),
      new THREE.MeshStandardMaterial({ color: theme.accent, roughness: 0.25, emissive: theme.accent, emissiveIntensity: 0.55 })
    );
    artCanvas.position.set(0.035, 1.88, Df * 0.48);
    houseGroup.add(artFrame, artCanvas);

    /* 5. Furniture */
    let hasLamp = false;
    for (const f of s.furniture) {
      const p = to3D(f.x, f.z);
      if (f.type === 'tappeto') {
        const rug = new THREE.Mesh(
          new THREE.BoxGeometry(f.w || 2.6, 0.025, f.d || 1.7),
          new THREE.MeshStandardMaterial({ map: makeRugTexture(theme.rugA, theme.rugB), roughness: 0.78 })
        );
        rug.position.set(p.x, 0.015, p.z);
        rug.receiveShadow = true;
        houseGroup.add(rug);
        continue;
      }
      if (f.type === 'entrata') {
        const matMesh = new THREE.Mesh(
          new THREE.BoxGeometry(f.w || 1.4, 0.025, f.d || 0.7),
          new THREE.MeshStandardMaterial({ color: '#45365e', roughness: 0.85 })
        );
        matMesh.position.set(p.x, 0.015, p.z);
        matMesh.receiveShadow = true;
        houseGroup.add(matMesh);
        continue;
      }
      if (f.type === 'prato') {
        const lawn = new THREE.Mesh(
          new THREE.BoxGeometry(f.w || 2.6, 0.04, f.d || 1.2),
          new THREE.MeshStandardMaterial({ color: '#46b55e', roughness: 0.82 })
        );
        lawn.position.set(p.x, 0.02, p.z);
        lawn.receiveShadow = true;
        houseGroup.add(lawn);
        const fcols = ['#ff5d8f', '#ffd166', '#ffffff', '#6ee7ff'];
        for (let i = 0; i < 6; i++) {
          const fl = new THREE.Mesh(
            new THREE.SphereGeometry(0.075, 8, 6),
            new THREE.MeshStandardMaterial({ color: fcols[i % fcols.length], emissive: fcols[i % fcols.length], emissiveIntensity: 0.25, roughness: 0.4 })
          );
          fl.position.set(p.x + ((i % 3) - 1) * (f.w * 0.28), 0.08, p.z + (i < 3 ? -0.25 : 0.25));
          houseGroup.add(fl);
        }
        if (giardinoLv >= 1 || hDef.id === 'villa' || hDef.id === 'mega_villa') {
          const bbq = cloneModel('barbecue');
          if (bbq) {
            bbq.position.set(p.x + (f.w || 2.4) * 0.24, 0.04, p.z);
            houseGroup.add(bbq);
          }
        }
        continue;
      }

      let modelKey = f.type;
      if (f.type === 'divano' && divanoLv >= 3) modelKey = 'divano_lux';
      if (f.type === 'tv' && tvLv >= 2) modelKey = 'tv_cinema';

      const m = cloneModel(modelKey);
      if (m) {
        m.position.set(p.x, 0, p.z);
        if (f.type === 'divano') {
          m.scale.set((f.w || 2.4) / 2.0, 1, (f.d || 1.0) / 0.95);
          if (f.x < Wf * 0.35) m.rotation.y = Math.PI * 0.12;
        } else if (f.type === 'tv') {
          m.rotation.y = -Math.PI / 2;
          if (tvLv >= 2) m.scale.setScalar(1.05);
        } else if (f.type === 'tavolo') {
          m.scale.set((f.w || 1.6) / 1.6, 1, (f.d || 1.1) / 1.05);
        } else if (f.type === 'cucina') {
          m.scale.set((f.w || 1.9) / 1.9, 1, (f.d || 0.78) / 0.78);
        } else if (f.type === 'bagno') {
          m.scale.set((f.w || 1.35) / 1.35, 1, (f.d || 0.78) / 0.78);
        } else if (f.type === 'piscina') {
          m.scale.set((f.w || 2.6) / 2.6, 1, (f.d || 1.85) / 1.85);
          m.traverse(o => { if (o.isMesh && o.name.includes('Water')) waterMeshes.push(o); });
        } else if (f.type === 'dj') {
          m.rotation.y = -Math.PI * 0.25;
          m.traverse(o => { if (o.isMesh && o.name.includes('DiscoBall')) discoBalls.push(o); });
        } else if (f.type === 'bar') {
          m.rotation.y = -Math.PI / 2;
        } else if (f.type === 'scaffale') {
          m.rotation.y = Math.PI / 2;
        } else if (f.type === 'lampada') {
          hasLamp = true;
          lampLight.position.set(p.x, 1.9, p.z);
        } else if (f.type === 'sedia') {
          const tz = s.zones && s.zones.tavolo ? to3D(s.zones.tavolo.x, s.zones.tavolo.z) : { x: Wf / 2, z: Df / 2 };
          m.rotation.y = Math.atan2(tz.x - p.x, tz.z - p.z);
        }
        houseGroup.add(m);
      }
    }

    if (!hasLamp) lampLight.position.set(Wf - 1.0, 2.0, Df - 1.2);
    discoLightA.position.set(Wf * 0.35, 2.6, Df * 0.45);
    discoLightB.position.set(Wf * 0.68, 2.6, Df * 0.55);

    if (typeof G !== 'undefined' && G.vehicles && G.vehicles.length >= 2) {
      const car = cloneModel('car_parked');
      if (car) {
        car.scale.setScalar(0.74);
        car.position.set(Wf + 1.45, -0.35, Df - 0.8);
        car.rotation.y = -0.35;
        houseGroup.add(car);
      }
    }

    applyLighting(true);
    syncCharMeshes();
    return sceneDef;
  }

  function applyLighting(force) {
    if (!threeScene || !sunLight) return;
    const slotId = (typeof slotDef === 'function' && typeof G !== 'undefined') ? slotDef(G.slotIndex).id : 'sera';
    const themeId = (typeof G !== 'undefined' && G.roomTheme) ? G.roomTheme : 'pastello';
    const fever = (typeof G !== 'undefined' && G.fever) ? 1 : 0;
    const key = `${slotId}:${themeId}:${fever}`;
    if (!force && key === lastSlotKey) return;
    lastSlotKey = key;

    const theme = getTheme();
    const isNight = slotId === 'notte';
    const isSera = slotId === 'sera';
    const isPom = slotId === 'pomeriggio';

    const bgHex = isNight ? theme.skyNight : (isSera ? theme.skyEve : theme.skyDay);
    threeScene.background = new THREE.Color(bgHex);

    if (isNight) {
      hemiLight.color.setHex(0xd4ccff);
      hemiLight.groundColor.setHex(0x46356b);
      hemiLight.intensity = 1.28;
      sunLight.color.setHex(0xc4d8ff);
      sunLight.intensity = 1.15;
      sunLight.position.set(-4, 11, 7);
      lampLight.intensity = 4.2;
    } else if (isSera) {
      hemiLight.color.setHex(0xffe0cc);
      hemiLight.groundColor.setHex(0x523966);
      hemiLight.intensity = 1.35;
      sunLight.color.setHex(0xffbe88);
      sunLight.intensity = 1.55;
      sunLight.position.set(8, 9, 7);
      lampLight.intensity = 2.8;
    } else if (isPom) {
      hemiLight.color.setHex(0xfff6eb);
      hemiLight.groundColor.setHex(0x5d4770);
      hemiLight.intensity = 1.42;
      sunLight.color.setHex(0xfff0cc);
      sunLight.intensity = 1.7;
      sunLight.position.set(7, 11, 8);
      lampLight.intensity = 1.0;
    } else {
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x63507a);
      hemiLight.intensity = 1.5;
      sunLight.color.setHex(0xfffaf0);
      sunLight.intensity = 1.75;
      sunLight.position.set(-6, 12, 8);
      lampLight.intensity = 0.6;
    }

    const winCol = isNight ? theme.winNight : (isSera ? theme.winEve : theme.winDay);
    const winEm = isNight ? 0.9 : 1.05;
    for (const wm of windowMats) {
      wm.color.set(winCol);
      wm.emissive.set(winCol);
      wm.emissiveIntensity = winEm;
    }
  }

  /* ---- 3D Bespoke Blender Characters ---- */
  function buildCharMesh(friendId) {
    const base = typeof getCharacter === 'function' ? getCharacter(friendId) : null;
    const isHamster = friendId === 'armandino';
    const root = new THREE.Group();
    root.userData = { friendId };

    const model = cloneModel('char_' + friendId);
    const parts = {};
    const usesGLB = !!model;

    if (model) {
      model.scale.setScalar(isHamster ? 1.12 : 1.08);
      model.traverse(o => {
        if (!o.isMesh) return;
        const n = o.name || '';
        if (n === 'LegL') parts.legL = o;
        if (n === 'LegR') parts.legR = o;
        if (n === 'ArmL') parts.armL = o;
        if (n === 'ArmR') parts.armR = o;
      });
      root.add(model);
    } else {
      // Bright temporary figurine while GLB streams in
      const col = base ? base.color : '#ff5d8f';
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 0.52, 8, 12),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      body.position.y = 0.52;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 14, 10),
        new THREE.MeshStandardMaterial({ color: '#ffd6b0', roughness: 0.45 })
      );
      head.position.y = 1.08;
      root.add(body, head);
    }

    /* Luminous Liquid Glass neon floor ring under every character so they stand out crisply! */
    const auraColor = base ? base.color : '#ff5d8f';
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(isHamster ? 0.30 : 0.34, isHamster ? 0.40 : 0.44, 24),
      new THREE.MeshBasicMaterial({ color: auraColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.03;
    root.add(aura);

    root.traverse(o => { if (o.isMesh) o.userData.friendId = friendId; });
    charGroup.add(root);

    const entry = {
      root, model, parts, aura, isHamster, usesGLB,
      facing: 0, bubble: null, bubbleT: 0, jumpT: 0, petCooldown: 0,
      prevX: null, prevZ: null
    };
    charMeshes.set(friendId, entry);
    return entry;
  }

  function syncCharMeshes() {
    if (!charGroup || typeof CHARSCENE === 'undefined') return;
    const list = CHARSCENE.collect();
    const activeIds = new Set(list.map(c => c.id));
    for (const [id, ent] of charMeshes.entries()) {
      if (!activeIds.has(id)) {
        charGroup.remove(ent.root);
        charMeshes.delete(id);
      }
    }
    for (const c of list) {
      const existing = charMeshes.get(c.id);
      if (!existing) {
        buildCharMesh(c.id);
      } else if (!existing.usesGLB && modelCache.has('char_' + c.id)) {
        // Hot-swap fallback for real Blender GLB as soon as it arrives!
        charGroup.remove(existing.root);
        charMeshes.delete(c.id);
        buildCharMesh(c.id);
      }
    }
  }

  function updateCharacters(dt) {
    if (!charGroup || typeof CHARSCENE === 'undefined') return;
    syncCharMeshes();
    for (const c of CHARSCENE.collect()) {
      const ent = charMeshes.get(c.id);
      if (!ent) continue;
      const p = to3D(c.x, c.z);

      if (ent.prevX != null) {
        const vx = p.x - ent.prevX;
        const vz = p.z - ent.prevZ;
        if (Math.hypot(vx, vz) > 0.002) {
          const targetAngle = Math.atan2(vx, vz);
          let diff = targetAngle - ent.facing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.facing += diff * Math.min(1, dt * 10);
        }
      }
      ent.prevX = p.x;
      ent.prevZ = p.z;

      const t = c.animT;
      let bob = 0;
      let scaleY = 1;
      if (ent.jumpT > 0) {
        ent.jumpT = Math.max(0, ent.jumpT - dt);
        bob += Math.sin(ent.jumpT * Math.PI * 3) * 0.48;
        ent.facing += dt * 9;
      } else if (c.anim === 'walk') {
        bob = Math.abs(Math.sin(t * 10)) * (ent.isHamster ? 0.16 : 0.10);
      } else if (c.anim === 'dance' || c.anim === 'party' || partyTimer > 0) {
        bob = Math.abs(Math.sin(t * 9 + c.x)) * 0.28;
        scaleY = 1 + Math.sin(t * 18) * 0.06;
      } else if (c.anim === 'sit' || c.anim === 'eat') {
        bob = 0;
        scaleY = 0.92;
      } else if (c.anim === 'swim') {
        bob = 0.25 + Math.sin(t * 5) * 0.05;
      } else {
        bob = Math.sin(t * 2.4) * 0.03;
      }

      ent.root.position.set(p.x, Math.max(0, bob), p.z);
      ent.root.rotation.y = ent.facing;
      ent.root.scale.set(1, scaleY, 1);

      // Gentle pulse on floor aura ring
      if (ent.aura) {
        const pulse = 0.94 + Math.sin(clockT * 3 + c.x) * 0.08;
        ent.aura.scale.set(pulse, pulse, 1);
      }

      const p0 = ent.parts;
      if (p0.armL && p0.armR) {
        if (c.anim === 'dance' || c.anim === 'party' || partyTimer > 0) {
          p0.armL.rotation.x = -2.2 + Math.sin(t * 10) * 0.4;
          p0.armR.rotation.x = -2.2 - Math.sin(t * 10) * 0.4;
        } else if (c.anim === 'walk') {
          p0.armL.rotation.x = Math.sin(t * 10) * 0.5;
          p0.armR.rotation.x = -Math.sin(t * 10) * 0.5;
        } else {
          p0.armL.rotation.x *= 0.85;
          p0.armR.rotation.x *= 0.85;
        }
      }
      if (p0.legL && p0.legR) {
        if (c.anim === 'walk') {
          p0.legL.rotation.x = -Math.sin(t * 10) * 0.45;
          p0.legR.rotation.x = Math.sin(t * 10) * 0.45;
        } else {
          p0.legL.rotation.x *= 0.85;
          p0.legR.rotation.x *= 0.85;
        }
      }
      if (ent.bubbleT > 0) ent.bubbleT = Math.max(0, ent.bubbleT - dt);
      if (ent.petCooldown > 0) ent.petCooldown = Math.max(0, ent.petCooldown - dt);
    }
  }

  /* ---- Interactive 3D pickups ---- */
  function spawnPickup(forceKind) {
    if (!pickupGroup || !sceneDef || pickups.length >= 2) return;
    const kinds = [
      { kind: 'coin', model: 'pickup_coin' },
      { kind: 'gift', model: 'pickup_gift' },
      { kind: 'coffee', model: 'pickup_coffee' }
    ];
    const k = forceKind ? (kinds.find(x => x.kind === forceKind) || kinds[0]) : kinds[Math.floor(Math.random() * kinds.length)];
    const m = cloneModel(k.model);
    if (!m) return;
    const pos = typeof CHARSCENE !== 'undefined' && CHARSCENE.freePos ? CHARSCENE.freePos() : { x: Wf / 2, z: Df / 2 };
    const p3 = to3D(pos.x, pos.z);
    const holder = new THREE.Group();
    holder.position.set(p3.x, 0.35, p3.z);
    holder.scale.setScalar(1.1);
    holder.add(m);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.30, 0.40, 20),
      new THREE.MeshBasicMaterial({ color: k.kind === 'coin' ? '#ffd042' : (k.kind === 'gift' ? '#ff4d8d' : '#4deeff'), side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.32;
    holder.add(ring);

    const pid = 'pk_' + Math.random().toString(36).slice(2, 8);
    holder.traverse(o => { if (o.isMesh) o.userData.pickupId = pid; });
    pickupGroup.add(holder);
    pickups.push({ id: pid, mesh: holder, ring, kind: k.kind, x: p3.x, z: p3.z, phase: Math.random() * 6 });
  }

  function collectPickup(pid) {
    const idx = pickups.findIndex(p => p.id === pid);
    if (idx === -1) return;
    const pk = pickups[idx];
    pickups.splice(idx, 1);
    pickupGroup.remove(pk.mesh);

    spawnConfettiAt(pk.x, 0.85, pk.z, 20);
    if (typeof audio !== 'undefined') audio.buy();

    if (pk.kind === 'coin') {
      const bonus = Math.round((25 + (typeof G !== 'undefined' ? G.houses.length * 30 : 0)) * (0.8 + Math.random() * 0.7));
      G.money += bonus;
      G.stats.moneyEarned += bonus;
      if (typeof UI !== 'undefined') { UI.tickerPop(`💰 +€${bonus}`, 'var(--accent2)'); UI.renderTopbar(); }
      if (typeof toast === 'function') toast(`🪙 Hai trovato €${bonus} tra i cuscini del divano!`);
    } else if (pk.kind === 'coffee') {
      for (const f of G.friends) { f.energy = clamp(f.energy + 12, 0, 100); if (typeof recomputeMood === 'function') recomputeMood(f); }
      if (typeof UI !== 'undefined') { UI.tickerPop('☕ +12% Energia!', 'var(--good)'); UI.renderTopbar(); }
      if (typeof toast === 'function') toast('☕ Giro di caffè espresso! +12% energia a tutta la compagnia!');
    } else {
      const hGain = 22 + G.friends.length * 4;
      const rGain = 3;
      G.happy += hGain;
      G.rep += rGain;
      if (typeof addHype === 'function') addHype(12);
      if (typeof UI !== 'undefined') { UI.tickerPop(`🎁 +${hGain} ❤️`, 'var(--accent)'); UI.renderTopbar(); }
      if (typeof toast === 'function') toast(`🎁 Pacco a sorpresa! +${hGain} ❤️, +${rGain} ⭐ e +Hype!`);
    }
    if (typeof autosave === 'function') autosave();
  }

  function spawnConfettiAt(x, y, z, count = 28) {
    if (!fxGroup) return;
    const cols = ['#ff4d8d', '#ffd166', '#4deeff', '#34e89e', '#b388ff', '#ffffff'];
    const geo = new THREE.BoxGeometry(0.11, 0.02, 0.15);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: cols[i % cols.length], emissive: cols[i % cols.length], emissiveIntensity: 0.65, roughness: 0.25
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      fxGroup.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.4;
      confetti.push({
        mesh: m, vx: Math.cos(ang) * spd, vy: 2.3 + Math.random() * 3.0, vz: Math.sin(ang) * spd,
        vr: (Math.random() - 0.5) * 12, life: 1.4 + Math.random() * 0.9
      });
    }
  }

  function celebrate(intensity = 1) {
    partyTimer = Math.max(partyTimer, 5.5 * intensity);
    spawnConfettiAt(Wf / 2, 1.8, Df / 2, Math.round(36 * intensity));
    if (intensity > 1) {
      spawnConfettiAt(Wf * 0.25, 1.6, Df * 0.4, 20);
      spawnConfettiAt(Wf * 0.75, 1.6, Df * 0.6, 20);
    }
    for (const ent of charMeshes.values()) ent.jumpT = 0.65;
  }

  function updateOverlay() {
    if (!overlayEl || !camera || !canvas) return;
    const W = canvas.clientWidth || 300;
    const H = canvas.clientHeight || 220;
    const proj = new THREE.Vector3();
    let html = '';

    for (const [id, ent] of charMeshes.entries()) {
      const f = typeof getFriend === 'function' ? getFriend(id) : null;
      const base = typeof getCharacter === 'function' ? getCharacter(id) : null;
      if (!f || !base) continue;

      proj.copy(ent.root.position);
      proj.y += ent.isHamster ? 1.05 : 2.02;
      proj.project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * W;
      const sy = (-proj.y * 0.5 + 0.5) * H;
      if (sx < -30 || sx > W + 30 || sy < -20 || sy > H + 20) continue;

      const moodE = (typeof MOOD_EMOJI !== 'undefined' && MOOD_EMOJI[f.mood]) || '🙂';
      if (ent.bubble && ent.bubbleT > 0) {
        html += `<div class="c3d-bubble" style="left:${sx.toFixed(1)}px;top:${(sy - 10).toFixed(1)}px">${ent.bubble}</div>`;
      } else {
        html += `<div class="c3d-tag" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px"><span class="dot" style="background:${base.color}"></span>${base.name} ${moodE}</div>`;
      }
    }

    for (const pk of pickups) {
      proj.copy(pk.mesh.position);
      proj.y += 0.72;
      proj.project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * W;
      const sy = (-proj.y * 0.5 + 0.5) * H;
      const ico = pk.kind === 'coin' ? '🪙' : (pk.kind === 'gift' ? '🎁' : '☕');
      html += `<div class="c3d-pickup-badge" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px">${ico}</div>`;
    }

    overlayEl.innerHTML = html;
  }

  function handleTap(clientX, clientY) {
    if (!canvas || !camera) return;
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    if (pickupGroup && pickupGroup.children.length) {
      const hits = raycaster.intersectObjects(pickupGroup.children, true);
      if (hits.length) {
        const pid = hits[0].object.userData.pickupId;
        if (pid) { collectPickup(pid); return; }
      }
    }
    if (charGroup && charGroup.children.length) {
      const hits = raycaster.intersectObjects(charGroup.children, true);
      if (hits.length) {
        const fid = hits[0].object.userData.friendId;
        if (fid) { petFriend(fid); return; }
      }
    }
  }

  function petFriend(fid) {
    const ent = charMeshes.get(fid);
    const f = typeof getFriend === 'function' ? getFriend(fid) : null;
    const base = typeof getCharacter === 'function' ? getCharacter(fid) : null;
    if (!ent || !f || !base) return;

    ent.jumpT = 0.72;
    const list = CHAR_QUIPS[fid] || ['Che serata! 🎉'];
    ent.bubble = list[Math.floor(Math.random() * list.length)];
    ent.bubbleT = 3.2;

    if (typeof audio !== 'undefined') {
      if (fid === 'armandino') audio.squeak ? audio.squeak() : audio.happy();
      else audio.happy();
    }

    if (ent.petCooldown <= 0) {
      ent.petCooldown = 8;
      const h = 4 + Math.floor(f.level / 2);
      G.happy += h;
      f.energy = clamp(f.energy + 3, 0, 100);
      if (typeof recomputeMood === 'function') recomputeMood(f);
      if (typeof addHype === 'function') addHype(4);
      spawnConfettiAt(ent.root.position.x, 1.4, ent.root.position.z, 10);
      if (typeof UI !== 'undefined') {
        UI.tickerPop(`${base.emoji} +${h} ❤️`, 'var(--accent)');
        UI.renderTopbar();
      }
    }
  }

  function bindPointer(cv) {
    if (cv.__r3dBound) return;
    cv.__r3dBound = true;
    cv.addEventListener('pointerdown', e => {
      dragging = true; moved = false;
      startX = e.clientX; startY = e.clientY;
      dragYaw = baseYaw; dragPitch = pitch;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    });
    cv.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 6) moved = true;
      baseYaw = Math.max(-0.95, Math.min(0.95, dragYaw - dx * 0.006));
      pitch = Math.max(0.32, Math.min(1.05, dragPitch + dy * 0.004));
    });
    const end = e => {
      if (!dragging) return;
      dragging = false;
      if (!moved) handleTap(e.clientX, e.clientY);
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', () => { dragging = false; });
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      zoomFactor = Math.max(0.65, Math.min(1.35, zoomFactor + e.deltaY * 0.0008));
    }, { passive: false });
  }

  function attach(canvasEl) {
    if (!canvasEl) { canvas = null; overlayEl = null; return; }
    canvas = canvasEl;
    overlayEl = document.getElementById('house3d-overlay');
    if (!initThree(canvasEl)) return;
    bindPointer(canvasEl);
    resize();
    rebuild();
  }

  function resize() {
    if (!canvas || !renderer || !camera) return;
    const cw = canvas.clientWidth || 320;
    const ch = Math.max(240, Math.round(cw * 0.70));
    const curW = Math.round(canvas.width / renderer.getPixelRatio());
    const curH = Math.round(canvas.height / renderer.getPixelRatio());
    if (Math.abs(curW - cw) > 2 || Math.abs(curH - ch) > 2) {
      renderer.setSize(cw, ch, false);
      canvas.style.height = ch + 'px';
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    }
  }

  function tick(dt) {
    if (!canvas || !renderer || !threeScene || !sceneDef) return;
    resize();
    clockT += dt;
    swayT += dt * (dragging ? 0 : 0.42);
    applyLighting(false);

    const yaw = baseYaw + Math.sin(swayT) * 0.14;
    const dist = baseDist * zoomFactor;
    camera.position.set(
      camTarget.x + dist * Math.cos(pitch) * Math.sin(yaw),
      camTarget.y + dist * Math.sin(pitch),
      camTarget.z + dist * Math.cos(pitch) * Math.cos(yaw)
    );
    camera.lookAt(camTarget);

    for (const w of waterMeshes) w.position.y = 0.32 + Math.sin(clockT * 2.8) * 0.015;
    for (const d of discoBalls) d.rotation.y += dt * (partyTimer > 0 ? 3.5 : 0.8);

    const isFever = (typeof G !== 'undefined' && G.fever);
    if (partyTimer > 0 || isFever) {
      if (partyTimer > 0) partyTimer = Math.max(0, partyTimer - dt);
      const pwr = isFever ? 4.5 : 3.5;
      discoLightA.intensity = pwr * (0.7 + 0.3 * Math.sin(clockT * 9));
      discoLightB.intensity = pwr * (0.7 + 0.3 * Math.cos(clockT * 8));
      discoLightA.position.x = Wf * 0.5 + Math.cos(clockT * 2.5) * (Wf * 0.25);
      discoLightB.position.z = Df * 0.5 + Math.sin(clockT * 2.9) * (Df * 0.25);
    } else {
      discoLightA.intensity *= 0.9;
      discoLightB.intensity *= 0.9;
    }

    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      pickupTimer = 11 + Math.random() * 9;
      spawnPickup();
    }
    for (const pk of pickups) {
      pk.phase += dt;
      pk.mesh.rotation.y += dt * 1.9;
      pk.mesh.position.y = 0.34 + Math.sin(pk.phase * 3.2) * 0.10;
      const sc = 0.9 + Math.sin(pk.phase * 4) * 0.12;
      pk.ring.scale.set(sc, sc, 1);
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= dt;
      c.vy -= 5.8 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.vr * dt;
      c.mesh.rotation.y += c.vr * 0.7 * dt;
      if (c.mesh.position.y < 0.04) { c.mesh.position.y = 0.04; c.vy *= -0.3; c.vx *= 0.7; c.vz *= 0.7; }
      if (c.life <= 0) {
        fxGroup.remove(c.mesh);
        c.mesh.geometry.dispose();
        c.mesh.material.dispose();
        confetti.splice(i, 1);
      }
    }

    if (typeof CHARSCENE !== 'undefined' && CHARSCENE.update) CHARSCENE.update(dt);
    updateCharacters(dt);

    renderer.render(threeScene, camera);
    updateOverlay();
  }

  function zoom(delta) { zoomFactor = Math.max(0.65, Math.min(1.35, zoomFactor + delta)); }
  function resetCam() { baseYaw = 0.24; pitch = 0.62; zoomFactor = 0.94; }

  return {
    attach, rebuild, tick, scene: () => sceneDef,
    celebrate, spawnPickup, zoom, resetCam,
    themes: ROOM_THEMES,
    refreshTheme: () => { lastSlotKey = ''; rebuild(); }
  };
})();

window.R3D = R3D;
window.ROOM_THEMES = ROOM_THEMES;

if (typeof document !== 'undefined') {
  const existingCv = document.getElementById('house3d');
  if (existingCv) R3D.attach(existingCv);
}
