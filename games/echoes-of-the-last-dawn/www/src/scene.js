import * as THREE from "three";
import { loadGLB, instantiateGLB, playClip, getCharUrl, getEnvUrl } from "./assets3d.js";

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const THEMES = {
  soglia: {
    ground: 0x181d2e, path: 0x283048, fog: 0x0e1426, bg: 0x0c1122,
    skyTop: 0x0a1024, skyMid: 0x1e2c52, skyHor: 0x3f3c62,
    hemiSky: 0xa4c0f8, hemiGnd: 0x1b1e2e, sunCol: 0xffecd0, sunInt: 1.75,
    rimCol: 0x8668c8, rimInt: 1.25, fillCol: 0xf4c672,
    moteColor: 0xf2d389, moteDir: 0.28, snow: false, runeCol: "#d4af5a"
  },
  sala: {
    ground: 0x171b2e, path: 0x262c44, fog: 0x111528, bg: 0x0d1020,
    skyTop: 0x090e22, skyMid: 0x1a284c, skyHor: 0x2c3c60,
    hemiSky: 0x98c2f4, hemiGnd: 0x151828, sunCol: 0xdcecff, sunInt: 1.45,
    rimCol: 0x5292d6, rimInt: 1.1, fillCol: 0x8ad8ec,
    moteColor: 0x9bd4f8, moteDir: 0.18, snow: false, runeCol: "#8abcf0"
  },
  galleria: {
    ground: 0x1d1a2c, path: 0x2d2944, fog: 0x161324, bg: 0x110e1d,
    skyTop: 0x100b1e, skyMid: 0x2a1d42, skyHor: 0x452d52,
    hemiSky: 0xc29ef0, hemiGnd: 0x1b1524, sunCol: 0xf7e0ff, sunInt: 1.5,
    rimCol: 0x9e5cd8, rimInt: 1.15, fillCol: 0xe6b0ff,
    moteColor: 0xdcb4f8, moteDir: 0.14, snow: false, runeCol: "#cfa2f0"
  },
  cripta: {
    ground: 0x15111a, path: 0x241d29, fog: 0x100b14, bg: 0x0c0810,
    skyTop: 0x0b0710, skyMid: 0x24121c, skyHor: 0x4a221c,
    hemiSky: 0xd48e6a, hemiGnd: 0x160e14, sunCol: 0xffc088, sunInt: 1.4,
    rimCol: 0xd4582a, rimInt: 1.2, fillCol: 0xff8b38,
    moteColor: 0xffa652, moteDir: 0.55, snow: false, runeCol: "#e88a4a"
  },
  vetta: {
    ground: 0x22293e, path: 0x333f5c, fog: 0x12192b, bg: 0x0e1526,
    skyTop: 0x091024, skyMid: 0x1c2c4f, skyHor: 0x3b4d70,
    hemiSky: 0xcce0ff, hemiGnd: 0x1b2236, sunCol: 0xfff4d8, sunInt: 1.75,
    rimCol: 0x82b4f8, rimInt: 1.25, fillCol: 0xf7d888,
    moteColor: 0xf0f6ff, moteDir: -0.95, snow: true, runeCol: "#f2d389"
  }
};

/* ═══════════════ PROCEDURAL PBR TEXTURES & ENV MAP ═══════════════ */

function buildProceduralEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x13192c);

  const domeGeo = new THREE.SphereGeometry(20, 16, 12);
  const domeMat = new THREE.MeshBasicMaterial({ color: 0x192340, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Warm gold & cool moon studio reflection panels for crisp metallic sheen
  const panels = [
    { col: 0xffdfa0, pos: [7, 8, 5], size: [6, 6] },
    { col: 0x8ab8ff, pos: [-8, 7, -5], size: [8, 6] },
    { col: 0xd496ff, pos: [0, 9, -8], size: [7, 4] },
    { col: 0xffa858, pos: [-5, 2, 7], size: [4, 4] }
  ];
  for (const p of panels) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: p.col, side: THREE.DoubleSide })
    );
    m.position.set(...p.pos);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function makeStoneFloorTextures(baseHex, runeHex) {
  const size = 512;
  const cDiff = document.createElement("canvas");
  cDiff.width = cDiff.height = size;
  const ctx = cDiff.getContext("2d");

  const cBump = document.createElement("canvas");
  cBump.width = cBump.height = size;
  const btx = cBump.getContext("2d");

  const baseCol = new THREE.Color(baseHex);
  const r = Math.round(baseCol.r * 255);
  const g = Math.round(baseCol.g * 255);
  const b = Math.round(baseCol.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = "#888";
  btx.fillRect(0, 0, size, size);

  // Subtle cobbled flagstone masonry pattern
  const rows = 8;
  const rh = size / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 4;
    const cw = size / cols;
    const offset = (row % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset;
      const y = row * rh;
      const shade = ((row * 31 + col * 17) % 15) - 7;
      ctx.fillStyle = `rgb(${clamp(r + shade, 0, 255)},${clamp(g + shade, 0, 255)},${clamp(b + shade + 2, 0, 255)})`;
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      ctx.strokeStyle = "rgba(5,7,14,0.55)";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);

      btx.fillStyle = `rgb(${155 + shade * 3},${155 + shade * 3},${155 + shade * 3})`;
      btx.fillRect(x + 4, y + 4, cw - 8, rh - 8);
      btx.strokeStyle = "#222";
      btx.lineWidth = 4;
      btx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  // Fine stone grain speckles
  for (let i = 0; i < 2400; i++) {
    const px = (i * 97) % size;
    const py = (i * 53 + Math.floor(i / 4) * 19) % size;
    const alpha = (i % 5) * 0.018;
    ctx.fillStyle = i % 2 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
    ctx.fillRect(px, py, 2, 2);
  }

  const diffTex = new THREE.CanvasTexture(cDiff);
  diffTex.wrapS = diffTex.wrapT = THREE.RepeatWrapping;
  diffTex.repeat.set(9, 9);
  diffTex.colorSpace = THREE.SRGBColorSpace;

  const bumpTex = new THREE.CanvasTexture(cBump);
  bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(9, 9);

  // Arena central clockwork / runic decal texture
  const cRune = document.createElement("canvas");
  cRune.width = cRune.height = 512;
  const rtx = cRune.getContext("2d");
  const cx = 256, cy = 256;

  rtx.clearRect(0, 0, 512, 512);
  const grad = rtx.createRadialGradient(cx, cy, 40, cx, cy, 250);
  grad.addColorStop(0, "rgba(255,255,255,0.06)");
  grad.addColorStop(0.7, "rgba(0,0,0,0.02)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  rtx.fillStyle = grad;
  rtx.fillRect(0, 0, 512, 512);

  rtx.strokeStyle = runeHex;
  rtx.globalAlpha = 0.38;
  for (const rad of [236, 224, 155, 76]) {
    rtx.lineWidth = rad === 236 ? 4 : 2;
    rtx.beginPath();
    rtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rtx.stroke();
  }
  // 12 bell-clock dial spokes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rtx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    rtx.beginPath();
    rtx.moveTo(cx + Math.cos(a) * 155, cy + Math.sin(a) * 155);
    rtx.lineTo(cx + Math.cos(a) * 236, cy + Math.sin(a) * 236);
    rtx.stroke();
  }
  const runeTex = new THREE.CanvasTexture(cRune);
  runeTex.colorSpace = THREE.SRGBColorSpace;

  return { diffTex, bumpTex, runeTex };
}

function makeSkyDome(cfg) {
  const geo = new THREE.SphereGeometry(85, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(cfg.skyTop) },
      midColor: { value: new THREE.Color(cfg.skyMid) },
      horColor: { value: new THREE.Color(cfg.skyHor) }
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horColor;
      varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y, 0.0, 1.0);
        vec3 col = mix(horColor, midColor, smoothstep(0.0, 0.35, h));
        col = mix(col, topColor, smoothstep(0.32, 0.88, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

/* ═══════════════ CREATE SCENE ═══════════════ */

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090c17);
  scene.fog = new THREE.FogExp2(0x0b0f1c, 0.022);
  scene.environment = buildProceduralEnvMap(renderer);

  const camera = new THREE.PerspectiveCamera(45, (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight), 0.1, 160);
  camera.position.set(0, 2.4, 6.4);
  const camTarget = new THREE.Vector3(0, 1.25, -0.6);
  const desiredCamPos = new THREE.Vector3(0, 2.4, 6.4);
  const desiredCamTarget = new THREE.Vector3(0, 1.25, -0.6);

  // Core 3-point + hemisphere theatrical rig (re-colored per zone)
  const hemi = new THREE.HemisphereLight(0x8aa8e8, 0x161822, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe8c2, 1.55);
  sun.position.set(6, 11, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 42;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x6b4ea8, 1.0);
  rim.position.set(-7, 5, -9);
  scene.add(rim);

  const fillLight = new THREE.PointLight(0xf0be66, 1.1, 22);
  fillLight.position.set(0, 3.2, 3.2);
  scene.add(fillLight);

  // Dynamic Boss Aura Light
  const bossLight = new THREE.PointLight(0xb78ad4, 0, 14);
  bossLight.position.set(0, 2.2, -2.3);
  scene.add(bossLight);

  // Dynamic Flash Light for hits / parries / casts
  const impactLight = new THREE.PointLight(0xf2d389, 0, 16);
  impactLight.position.set(0, 1.6, 0);
  scene.add(impactLight);

  const world = new THREE.Group();
  scene.add(world);
  const envMixers = [];
  const flickerLights = [];
  let skyDome = null;

  // Starfield & Moon (persistent across zones)
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  buildSkyExtras(skyGroup);

  const fx = {
    bursts: [],
    slashes: [],
    motes: null,
    time: 0,
    moteDir: 0.25,
    snowMode: false,
    shakeT: 0,
    shakeDur: 0,
    shakeMag: 0,
    hitStopT: 0,
    impactFade: 0
  };
  buildMotes(scene, fx);

  // Active turn highlight ring (layered double ring)
  const turnRingGroup = new THREE.Group();
  const turnRingMat = new THREE.MeshBasicMaterial({ color: 0xf6da8a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const turnRingOuter = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.64, 32), turnRingMat);
  turnRingOuter.rotation.x = -Math.PI / 2;
  const turnRingInner = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.37, 32), turnRingMat);
  turnRingInner.rotation.x = -Math.PI / 2;
  turnRingGroup.add(turnRingOuter, turnRingInner);
  turnRingGroup.position.y = 0.04;
  turnRingGroup.visible = false;
  scene.add(turnRingGroup);

  // Boss windup telegraph ground ring
  const telegraphMat = new THREE.MeshBasicMaterial({ color: 0xe84a40, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.45, 36), telegraphMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.set(0, 0.05, -2.3);
  scene.add(telegraphRing);

  const chars = new Map();
  let mode = "title";
  let battleCam = { mode: "idle", focusKey: null, timer: 0 };
  let player = null;
  const triggerPoints = new Map();
  const beaconRings = new Map();
  const shards = new Map();
  let currentTheme = "soglia";
  let bossAccentHex = 0xb78ad4;
  let bossTelegraph = 0;

  applyTheme("soglia");

  const NPC_COLORS = {
    renzo: 0xd4af5a, nino: 0xe0b45f, argo: 0xcfd4e6, araldo: 0xb0a88a,
    adele: 0xffd98a, cera: 0xb7c4d8, notturno: 0x8a93a8, sibilla: 0xdfe2f0
  };

  function spawnGLBCharacter(key, modelName, pos, facingYaw, fallbackOpts) {
    const group = new THREE.Group();
    const base = new THREE.Vector3(pos.x, 0, pos.z);
    group.position.copy(base);
    group.rotation.y = facingYaw;

    // Ground contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    group.add(shadowDisc);

    const fallback = makeFallbackHumanoid(fallbackOpts);
    group.add(fallback);

    const c = {
      key,
      group,
      base,
      baseYaw: facingYaw,
      mats: fallback.userData.mats || [],
      inst: null,
      anim: null,
      dead: false,
      moving: false,
      sprinting: false,
      isGLB: false,
      stepTimer: 0
    };
    scene.add(group);
    chars.set(key, c);

    loadGLB(getCharUrl(modelName)).then((entry) => {
      if (!entry || chars.get(key) !== c) return;
      const inst = instantiateGLB(entry);
      if (!inst) return;
      group.remove(fallback);
      disposeObject(fallback);
      group.add(inst.root);
      c.inst = inst;
      c.mats = inst.mats;
      c.isGLB = true;
      if (c.dead) {
        playClip(inst, "KO", { loop: false, fade: 0.05 });
      } else {
        playClip(inst, c.moving ? "Walk" : "Idle", { loop: true, fade: 0.1 });
      }
    });

    return c;
  }

  function addCharacter(key, opts) {
    const yaw = key === "enemy" ? 0 : Math.PI;
    const modelName = key === "enemy" ? (opts.enemyKey || "echo") : key;
    if (key === "enemy") {
      bossAccentHex = opts.accent || 0xb78ad4;
      bossLight.color.setHex(bossAccentHex);
      bossLight.position.set(opts.x, 2.2, opts.z);
      bossLight.intensity = 1.8;
    }
    return spawnGLBCharacter(key, modelName, { x: opts.x, z: opts.z }, yaw, opts);
  }

  function addPlayer(opts) {
    const c = spawnGLBCharacter("player", "elia", { x: opts.x, z: opts.z }, Math.PI, {
      kind: "person", cloth: 0x7e2a2e, accent: 0xd4af5a, skin: 0xe3c09b
    });
    player = c;
    return c;
  }

  function clearCharacters() {
    for (const c of chars.values()) {
      scene.remove(c.group);
      disposeObject(c.group);
    }
    for (const k of Array.from(beaconRings.keys())) removeBeacon(k);
    for (const s of shards.values()) {
      scene.remove(s.group);
      disposeObject(s.group);
    }
    chars.clear();
    triggerPoints.clear();
    shards.clear();
    turnRingGroup.visible = false;
    bossLight.intensity = 0;
    bossTelegraph = 0;
  }

  function setupTitleDiorama() {
    clearCharacters();
    applyTheme("soglia");
    mode = "title";
    spawnGLBCharacter("title_elia", "elia", { x: 0, z: 1.8 }, Math.PI, { cloth: 0x7e2a2e, accent: 0xd4af5a });
    spawnGLBCharacter("title_toma", "toma", { x: -1.45, z: 2.35 }, Math.PI * 0.92, { cloth: 0x2f3e68, accent: 0x7c9dd8 });
    spawnGLBCharacter("title_iria", "iria", { x: 1.45, z: 2.35 }, Math.PI * 1.08, { cloth: 0x255e43, accent: 0xe4b862 });
    bossLight.intensity = 0;
  }

  function addBeaconRing(key, pos, color, radius = 0.78) {
    const g = new THREE.RingGeometry(radius - 0.11, radius, 32);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(g, m);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.04, pos.z);
    scene.add(ring);

    // Subtle vertical light pillar beacon
    const pGeo = new THREE.CylinderGeometry(radius * 0.25, radius * 0.55, 2.2, 12, 1, true);
    const pMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
    const pillar = new THREE.Mesh(pGeo, pMat);
    pillar.position.set(pos.x, 1.1, pos.z);
    scene.add(pillar);

    beaconRings.set(key, { ring, mat: m, pillar, pMat, baseColor: color });
  }

  function addEnemyFigure(kind, pos, label) {
    const c = spawnGLBCharacter("enemy", kind || "echo", pos, 0.4, {
      kind: kind || "echo", cloth: 0x4a3a63, accent: 0xb78ad4
    });
    triggerPoints.set("enemy", { pos: new THREE.Vector3(pos.x, 0, pos.z), kind: "enemy", label: label || kind });
    addBeaconRing("enemy", pos, 0xd84c40, 1.08);
    bossLight.color.setHex(0xd84c40);
    bossLight.position.set(pos.x, 2.2, pos.z);
    bossLight.intensity = 1.6;
    return c;
  }

  function addNpc(key, pos, type, spoken = false, label = "") {
    const c = spawnGLBCharacter(key, `npc_${type}`, pos, -0.35, {
      kind: "person", cloth: 0x5a4632, accent: NPC_COLORS[type] || 0xd4af5a
    });
    triggerPoints.set(key, { pos: new THREE.Vector3(pos.x, 0, pos.z), kind: "npc", spoken, label: label || key });
    if (!spoken) {
      addBeaconRing(key, pos, NPC_COLORS[type] || 0xd4af5a, 0.72);
    }
    return c;
  }

  function addShard(id, pos, label = "Frammento di Memoria") {
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    const light = new THREE.PointLight(0x7ae6e4, 1.3, 6.5);
    light.position.y = 1.2;
    group.add(light);
    scene.add(group);
    shards.set(id, { group, light, mixer: null });
    triggerPoints.set(`shard:${id}`, { pos: new THREE.Vector3(pos.x, 0, pos.z), kind: "shard", id, label });
    addBeaconRing(`shard:${id}`, pos, 0x7ae6e4, 0.62);

    loadGLB(getEnvUrl("prop_crystal")).then((entry) => {
      const s = shards.get(id);
      if (!entry || !s) return;
      const inst = instantiateGLB(entry);
      if (!inst) return;
      group.add(inst.root);
      s.mixer = inst.mixer;
      if (entry.animations.length > 0) {
        playClip(inst, entry.animations[0].name, { loop: true, fade: 0 });
      }
    });
  }

  function collectShard(id) {
    const s = shards.get(id);
    const key = `shard:${id}`;
    if (s) {
      burst(s.group.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x7ae6e4);
      scene.remove(s.group);
      disposeObject(s.group);
      shards.delete(id);
    }
    triggerPoints.delete(key);
    removeBeacon(key);
  }

  function removeBeacon(key) {
    const b = beaconRings.get(key);
    if (b) {
      scene.remove(b.ring);
      scene.remove(b.pillar);
      b.ring.geometry.dispose(); b.mat.dispose();
      b.pillar.geometry.dispose(); b.pMat.dispose();
      beaconRings.delete(key);
    }
  }

  function markNpcSpoken(key) {
    removeBeacon(key);
    const tp = triggerPoints.get(key);
    if (tp) tp.spoken = true;
  }

  function removeFigure(key) {
    const c = chars.get(key);
    if (c) {
      scene.remove(c.group);
      disposeObject(c.group);
      chars.delete(key);
    }
    triggerPoints.delete(key);
    removeBeacon(key);
  }

  function updatePlayer(dt, input, onFootstep) {
    if (!player || mode !== "explore") return;
    const sprint = !!input.sprint;
    const speed = sprint ? 5.0 : 3.2;
    let ix = input.x, iz = input.z;
    const len = Math.hypot(ix, iz);
    if (len > 0.05) {
      ix /= len; iz /= len;
      const cam = camera.position;
      let fxDir = player.group.position.x - cam.x;
      let fzDir = player.group.position.z - cam.z;
      const fl = Math.hypot(fxDir, fzDir) || 1;
      fxDir /= fl; fzDir /= fl;
      const rx = -fzDir, rz = fxDir;
      const mx = fxDir * iz + rx * ix;
      const mz = fzDir * iz + rz * ix;
      const ml = Math.hypot(mx, mz) || 1;
      player.group.position.x += (mx / ml) * speed * dt;
      player.group.position.z += (mz / ml) * speed * dt;
      player.group.position.x = clamp(player.group.position.x, -12.5, 12.5);
      player.group.position.z = clamp(player.group.position.z, -11.5, 7.0);
      const targetYaw = Math.atan2(mx, mz);
      player.group.rotation.y = lerpAngle(player.group.rotation.y, targetYaw, 1 - Math.exp(-dt * 12));
      if (!player.moving || player.sprinting !== sprint) {
        player.moving = true;
        player.sprinting = sprint;
        if (player.inst) playClip(player.inst, "Walk", { loop: true, fade: 0.12, timeScale: sprint ? 1.55 : 1.1 });
      }
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        player.stepTimer = sprint ? 0.28 : 0.42;
        if (onFootstep) onFootstep();
      }
    } else {
      if (player.moving) {
        player.moving = false;
        player.sprinting = false;
        if (player.inst) playClip(player.inst, "Idle", { loop: true, fade: 0.18 });
      }
    }

    const lookAheadX = player.moving ? Math.sin(player.group.rotation.y) * 0.7 : 0;
    const lookAheadZ = player.moving ? Math.cos(player.group.rotation.y) * 0.5 : 0;
    desiredCamPos.set(
      player.group.position.x * 0.85 + lookAheadX * 0.45,
      3.8,
      player.group.position.z + 6.0
    );
    desiredCamTarget.set(
      player.group.position.x + lookAheadX,
      1.25,
      player.group.position.z + lookAheadZ - 0.6
    );
  }

  function setBattleCamera(camMode, focusKey = null, dur = 0.85) {
    battleCam = { mode: camMode, focusKey, timer: dur };
  }

  function setActiveTurn(key) {
    const c = key ? chars.get(key) : null;
    if (!c || c.dead) {
      turnRingGroup.visible = false;
      return;
    }
    turnRingGroup.visible = true;
    turnRingGroup.position.set(c.group.position.x, 0.04, c.group.position.z);
  }

  function setBossTelegraph(level) {
    bossTelegraph = clamp(level, 0, 1);
  }

  function hitStop(ms = 65) {
    fx.hitStopT = Math.max(fx.hitStopT, ms / 1000);
  }

  function shake(mag = 0.16, durMs = 280) {
    fx.shakeMag = Math.max(fx.shakeMag, mag);
    fx.shakeDur = durMs;
    fx.shakeT = durMs;
  }

  function projectToScreen(worldPos) {
    const v = worldPos.clone().project(camera);
    const w = container.clientWidth;
    const h = container.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1
    };
  }

  const api = {
    renderer, scene, camera,
    addCharacter,
    addPlayer,
    addEnemyFigure,
    addNpc,
    addShard,
    collectShard,
    markNpcSpoken,
    removeFigure,
    setupTitleDiorama,
    updatePlayer,
    setMode: (m) => {
      mode = m;
      if (m !== "battle") {
        turnRingGroup.visible = false;
        bossTelegraph = 0;
      }
    },
    getMode: () => mode,
    setBattleCamera,
    setActiveTurn,
    setBossTelegraph,
    hitStop,
    shake,
    projectToScreen,
    applyTheme,
    getPlayerPos: () => (player ? player.group.position.clone() : null),
    getTriggers: () => Array.from(triggerPoints.entries()).map(([key, v]) => ({
      key, pos: v.pos.clone(), kind: v.kind, spoken: !!v.spoken, id: v.id, label: v.label
    })),
    getPos: (key) => {
      const c = chars.get(key);
      return c ? c.group.position.clone() : new THREE.Vector3(0, 1.2, -2.3);
    },
    clearCharacters,
    resetPose: (key) => {
      const c = chars.get(key);
      if (!c) return;
      c.dead = false;
      c.anim = null;
      c.group.position.copy(c.base);
      c.group.rotation.set(0, c.baseYaw, 0);
      if (c.inst) playClip(c.inst, "Idle", { loop: true, fade: 0.2 });
      for (const m of c.mats) {
        if (m.emissive) { m.emissive.setHex(m.userData.eHex); m.emissiveIntensity = m.userData.eInt; }
      }
    },
    play, flash, ko, healGlow,
    slashArc, burst, update, resize, dispose
  };

  return api;

  /* ---------------- world (Blender GLB environments + PBR floors) ---------------- */

  function disposeObject(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          if (m.map) m.map.dispose();
          if (m.bumpMap) m.bumpMap.dispose();
          m.dispose();
        }
      }
    });
  }

  function buildSkyExtras(parent) {
    // Twinkling starfield
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82);
      const r = 74;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xeaf0ff, size: 0.42, transparent: true, opacity: 0.78, fog: false });
    parent.add(new THREE.Points(geo, mat));

    // Luminous Moon behind the Tower
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xfbf2dc, fog: false })
    );
    moon.position.set(-14, 26, -64);
    parent.add(moon);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 9.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xd8c89c, transparent: true, opacity: 0.14, side: THREE.DoubleSide, fog: false, depthWrite: false })
    );
    halo.position.copy(moon.position);
    halo.lookAt(0, 2, 0);
    parent.add(halo);

    // Distant Alpine Valley Mountain Silhouette Ring
    const mGeo = new THREE.CylinderGeometry(58, 62, 18, 48, 1, true);
    const posAttr = mGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      if (y > 0) {
        const x = posAttr.getX(i), z = posAttr.getZ(i);
        const a = Math.atan2(z, x);
        const peak = Math.abs(Math.sin(a * 5.0)) * 7.5 + Math.abs(Math.cos(a * 11.0 + 1.2)) * 4.2;
        posAttr.setY(i, peak - 1.5);
      } else {
        posAttr.setY(i, -4);
      }
    }
    mGeo.computeVertexNormals();
    const mMat = new THREE.MeshBasicMaterial({ color: 0x0e1222, side: THREE.BackSide, fog: true });
    const mountains = new THREE.Mesh(mGeo, mMat);
    mountains.position.y = 1.5;
    parent.add(mountains);
  }

  function placeEnvProp(modelName, pos, rotY = 0, scale = 1, animate = false) {
    loadGLB(getEnvUrl(modelName)).then((entry) => {
      if (!entry) return;
      const inst = instantiateGLB(entry);
      if (!inst) return;
      inst.root.position.set(pos.x, pos.y || 0, pos.z);
      inst.root.rotation.y = rotY;
      inst.root.scale.setScalar(scale);
      world.add(inst.root);
      if (animate && entry.animations.length > 0) {
        playClip(inst, entry.animations[0].name, { loop: true, fade: 0 });
        envMixers.push(inst.mixer);
      }
    });
  }

  function addFlickerLight(x, y, z, color, intensity = 1.6, dist = 11) {
    const l = new THREE.PointLight(color, intensity, dist);
    l.position.set(x, y, z);
    world.add(l);
    flickerLights.push({ light: l, base: intensity, phase: Math.random() * 10 });
  }

  function applyTheme(t) {
    currentTheme = t;
    while (world.children.length) {
      const c = world.children.pop();
      world.remove(c);
      disposeObject(c);
    }
    envMixers.length = 0;
    flickerLights.length = 0;

    const cfg = THEMES[t] || THEMES.soglia;
    scene.background = new THREE.Color(cfg.bg);
    scene.fog = new THREE.FogExp2(cfg.fog, t === "vetta" ? 0.018 : 0.021);

    hemi.color.setHex(cfg.hemiSky);
    hemi.groundColor.setHex(cfg.hemiGnd);
    sun.color.setHex(cfg.sunCol);
    sun.intensity = cfg.sunInt;
    rim.color.setHex(cfg.rimCol);
    rim.intensity = cfg.rimInt;
    fillLight.color.setHex(cfg.fillCol);

    if (skyDome) {
      scene.remove(skyDome);
      skyDome.geometry.dispose();
      skyDome.material.dispose();
    }
    skyDome = makeSkyDome(cfg);
    scene.add(skyDome);

    fx.moteDir = cfg.moteDir;
    fx.snowMode = !!cfg.snow;
    if (fx.motes) {
      fx.motes.points.material.color.setHex(cfg.moteColor);
      fx.motes.points.material.size = cfg.snow ? 0.085 : 0.065;
    }

    const { diffTex, bumpTex, runeTex } = makeStoneFloorTextures(cfg.path, cfg.runeCol);

    // Outer textured terrain
    const groundMat = new THREE.MeshStandardMaterial({
      color: cfg.ground, roughness: 0.94, metalness: 0.05
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    world.add(ground);

    // Sculpted cobblestone arena terrace
    const pathMat = new THREE.MeshStandardMaterial({
      map: diffTex, bumpMap: bumpTex, bumpScale: 0.04,
      roughness: 0.78, metalness: 0.14
    });
    const path = new THREE.Mesh(new THREE.CylinderGeometry(15.6, 16.2, 0.08, 48), pathMat);
    path.position.y = -0.038;
    path.receiveShadow = true;
    world.add(path);

    // Engraved clockwork-rune arena medallion
    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex, transparent: true, opacity: 0.85, depthWrite: false
    });
    const runePlane = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), runeMat);
    runePlane.rotation.x = -Math.PI / 2;
    runePlane.position.y = 0.012;
    world.add(runePlane);

    // Raised metallic stone border ring
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x3f4762, roughness: 0.55, metalness: 0.45 });
    const arenaRing = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.24, 10, 48), ringMat);
    arenaRing.rotation.x = Math.PI / 2;
    arenaRing.position.y = 0.02;
    world.add(arenaRing);

    buildProps(t);
  }

  function buildProps(t) {
    // Stratified basalt rocks framing outer rim
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      const rad = 12.2 + (i % 3) * 2.4;
      placeEnvProp("prop_rock", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 3.5 }, a * 1.9, 1.0 + (i % 4) * 0.28);
    }

    if (t === "soglia") {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.45;
        const rad = 11.2 + (i % 2) * 3.0;
        placeEnvProp("prop_tree_dead", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, a, 1.15 + (i % 3) * 0.22);
      }
      placeEnvProp("prop_arch", { x: 0, z: -13.2 }, 0, 1.45);
      placeEnvProp("prop_banner", { x: -3.2, z: -11.5 }, 0.15, 1.15, true);
      placeEnvProp("prop_banner", { x: 3.2, z: -11.5 }, -0.15, 1.15, true);
      placeEnvProp("prop_lantern_post", { x: -5.2, z: 3.8 }, 0.6, 1.05);
      placeEnvProp("prop_lantern_post", { x: 5.5, z: -1.6 }, -0.8, 1.05);
      placeEnvProp("prop_brazier", { x: -3.4, z: -4.2 }, 0, 1.05);
      placeEnvProp("prop_brazier", { x: 3.4, z: -4.2 }, 0, 1.05);
      addFlickerLight(-3.4, 1.8, -4.2, 0xffaa44, 2.2, 12);
      addFlickerLight(3.4, 1.8, -4.2, 0xffaa44, 2.2, 12);
      addFlickerLight(-5.2, 2.8, 3.8, 0xffd27a, 1.7, 10);
      addFlickerLight(5.5, 2.8, -1.6, 0xffd27a, 1.7, 10);
    }

    if (t === "sala") {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const rad = 10.5 + (i % 2) * 2.2;
        placeEnvProp("prop_pillar", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 3.5 }, a, 1.2);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.2;
        placeEnvProp("prop_memorial", { x: Math.cos(a) * 7.8, z: Math.sin(a) * 6.4 - 2.2 }, -a + Math.PI / 2, 1.0);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.7;
        const lx = Math.cos(a) * 6.4, lz = Math.sin(a) * 5.2 - 2.0;
        placeEnvProp("prop_candelabra", { x: lx, z: lz }, a, 1.15);
        addFlickerLight(lx, 1.6, lz, 0xffe09a, 1.6, 10);
      }
      placeEnvProp("prop_banner", { x: -4.2, z: -10.5 }, 0.2, 1.15, true);
      placeEnvProp("prop_banner", { x: 4.2, z: -10.5 }, -0.2, 1.15, true);
    }

    if (t === "galleria") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        const rad = 8.4 + (i % 2) * 2.0;
        placeEnvProp("prop_easel", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 3.2 }, -a + Math.PI / 2, 1.18);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        placeEnvProp("prop_pillar", { x: Math.cos(a) * 11.8, z: Math.sin(a) * 11.8 - 3.5 }, 0, 1.25);
      }
      placeEnvProp("prop_candelabra", { x: -3.5, z: -3.8 }, 0, 1.18);
      placeEnvProp("prop_candelabra", { x: 3.5, z: -3.8 }, 0, 1.18);
      addFlickerLight(-3.5, 1.7, -3.8, 0xdcaeff, 2.0, 12);
      addFlickerLight(3.5, 1.7, -3.8, 0xffd288, 2.0, 12);
    }

    if (t === "cripta") {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.6;
        const rad = 10.0 + (i % 2) * 2.2;
        placeEnvProp("prop_arch", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 3.8 }, -a + Math.PI / 2, 1.15);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const bx = Math.cos(a) * 6.8, bz = Math.sin(a) * 5.8 - 2.2;
        placeEnvProp("prop_brazier", { x: bx, z: bz }, a, 1.12);
        if (i < 4) addFlickerLight(bx, 1.8, bz, 0xff7b32, 2.4, 13);
      }
    }

    if (t === "vetta") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.35;
        const rad = 11.0 + (i % 2) * 2.8;
        placeEnvProp("prop_pine_snow", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, a, 1.2 + (i % 3) * 0.25);
      }
      placeEnvProp("prop_summit_bell", { x: 0, z: -13.2 }, 0, 1.38, true);
      placeEnvProp("prop_brazier", { x: -4.2, z: -5.5 }, 0, 1.15);
      placeEnvProp("prop_brazier", { x: 4.2, z: -5.5 }, 0, 1.15);
      addFlickerLight(0, 4.2, -13.0, 0xf8dc88, 2.8, 18);
      addFlickerLight(-4.2, 1.8, -5.5, 0xffbe68, 2.1, 13);
      addFlickerLight(4.2, 1.8, -5.5, 0xffbe68, 2.1, 13);
    }

    // Iconic Gothic Cathedral Tower of Tolls towering in background
    placeEnvProp("tower", { x: 0, z: t === "vetta" ? -25 : -26 }, 0, 1.65, true);
  }

  function buildMotes(s, fxState) {
    const n = 260;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 24 - 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xf2d389, size: 0.065, transparent: true, opacity: 0.78, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    s.add(points);
    fxState.motes = { points, pos, n };
  }

  function makeFallbackHumanoid(o) {
    const g = new THREE.Group();
    const mats = [];
    const mat = (color) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
      m.userData = { eHex: m.emissive.getHex(), eInt: m.emissiveIntensity };
      mats.push(m);
      return m;
    };
    const cloth = mat(o.cloth || 0x4a3a63);
    const accent = mat(o.accent || 0xd4af5a);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.0, 10), cloth);
    body.position.y = 0.65;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), accent);
    head.position.y = 1.42;
    g.add(body, head);
    g.userData = { mats };
    return g;
  }

  /* ---------------- animations & VFX ---------------- */

  function setAnim(c, type, dur = 450) {
    c.anim = { type, t: 0, dur };
    if (c.inst) {
      const clipMap = {
        attack: "Attack",
        cast: "Cast",
        parry: "Parry",
        hit: "Hit",
        ko: "KO",
        idle: "Idle"
      };
      const clipName = clipMap[type] || "Idle";
      playClip(c.inst, clipName, {
        loop: type === "idle",
        fade: 0.09,
        timeScale: type === "attack" ? (850 / dur) : 1.0
      });
    }
  }

  function play(key, action, dur) {
    const c = chars.get(key);
    if (!c) return Promise.resolve();
    setAnim(c, action, dur || 480);
    return new Promise((res) => setTimeout(res, (dur || 480) + 40));
  }

  function flash(key) {
    const c = chars.get(key);
    if (!c) return;
    setAnim(c, "hit", 320);
  }

  function ko(key) {
    const c = chars.get(key);
    if (!c) return;
    c.dead = true;
    setAnim(c, "ko", 900);
  }

  function healGlow(key) {
    const c = chars.get(key);
    if (!c) return;
    for (const m of c.mats) {
      if (m.emissive) {
        m.emissive.setHex(0x6fb98b);
        m.emissiveIntensity = 1.0;
      }
    }
    setTimeout(() => {
      for (const m of c.mats) {
        if (m.emissive) {
          m.emissive.setHex(m.userData.eHex);
          m.emissiveIntensity = m.userData.eInt;
        }
      }
    }, 450);
  }

  function slashArc(pos, color = 0xf6da8a, tilt = 0.45, scale = 1.15) {
    const geo = new THREE.RingGeometry(0.65 * scale, 1.15 * scale, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.position.y += 1.25;
    mesh.rotation.set(Math.PI * 0.22, 0, tilt);
    scene.add(mesh);
    fx.slashes.push({ mesh, mat, t: 0, dur: 290 });
  }

  function burst(pos, color = 0xf2d389, big = false) {
    const mult = big ? 1.65 : 1.0;
    const ringGeo = new THREE.RingGeometry(0.14 * mult, 0.56 * mult, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y += 0.45;
    scene.add(ring);

    impactLight.color.setHex(color);
    impactLight.position.set(pos.x, pos.y + 1.4, pos.z);
    impactLight.intensity = big ? 4.8 : 2.8;
    fx.impactFade = big ? 0.55 : 0.32;

    const n = big ? 76 : 48;
    const posArr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      posArr[i * 3] = pos.x;
      posArr[i * 3 + 1] = pos.y + 0.85;
      posArr[i * 3 + 2] = pos.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    const pMat = new THREE.PointsMaterial({ color, size: big ? 0.11 : 0.085, transparent: true, opacity: 1, depthWrite: false });
    const points = new THREE.Points(geo, pMat);
    scene.add(points);
    const vels = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (0.45 + Math.random() * 1.05) * mult;
      vels.push(new THREE.Vector3(Math.cos(a) * r * 3.6, Math.random() * 3.2 * mult + 0.7, Math.sin(a) * r * 3.6));
    }
    fx.bursts.push({ ring, ringMat, points, pMat, geo, vels, t: 0, dur: big ? 820 : 650, mult });
  }

  function updateBattleCamera(dt, t) {
    if (battleCam.timer > 0) {
      battleCam.timer -= dt;
      if (battleCam.timer <= 0) battleCam.mode = "idle";
    }

    const focus = battleCam.focusKey ? chars.get(battleCam.focusKey) : null;
    if (battleCam.mode === "partyAttack" && focus) {
      desiredCamPos.set(focus.base.x * 0.55 + 1.65, 2.0, 4.1);
      desiredCamTarget.set(0, 1.3, -1.35);
    } else if (battleCam.mode === "partyCast" && focus) {
      desiredCamPos.set(focus.base.x - 1.35, 1.9, 3.7);
      desiredCamTarget.set(focus.base.x, 1.3, focus.base.z);
    } else if (battleCam.mode === "enemyWindup") {
      desiredCamPos.set(Math.sin(t * 2.2) * 0.55, 1.8, 4.75);
      desiredCamTarget.set(0, 1.45, -1.85);
    } else if (battleCam.mode === "parryCounter") {
      desiredCamPos.set(-1.95, 1.65, 2.35);
      desiredCamTarget.set(0, 1.3, -1.55);
    } else if (battleCam.mode === "unison") {
      const ang = t * 2.4;
      desiredCamPos.set(Math.sin(ang) * 4.4, 2.35, Math.cos(ang) * 4.2 - 0.5);
      desiredCamTarget.set(0, 1.35, -1.0);
    } else if (battleCam.mode === "bossIntro") {
      desiredCamPos.set(Math.sin(t * 0.8) * 1.4, 2.0, 1.8);
      desiredCamTarget.set(0, 1.75, -2.3);
    } else {
      desiredCamPos.set(0.95 + Math.sin(t * 0.42) * 0.42, 2.75 + Math.sin(t * 0.35) * 0.08, 6.25);
      desiredCamTarget.set(-0.15, 1.38, -0.95);
    }
  }

  function update(rawDt) {
    // Visceral hit-stop freeze
    let dt = rawDt;
    if (fx.hitStopT > 0) {
      fx.hitStopT = Math.max(0, fx.hitStopT - rawDt);
      dt = rawDt * 0.08;
    }

    fx.time += dt;
    const t = fx.time;

    for (const m of envMixers) m.update(dt);
    for (const s of shards.values()) {
      if (s.mixer) s.mixer.update(dt);
      s.light.intensity = 1.2 + Math.sin(t * 4.2) * 0.35;
    }

    // Flickering torch & brazier lights
    for (const fl of flickerLights) {
      fl.light.intensity = fl.base + Math.sin(t * 9.5 + fl.phase) * 0.22 + Math.sin(t * 17.3 + fl.phase * 2) * 0.12;
    }

    // Dynamic impact flash decay
    if (fx.impactFade > 0) {
      fx.impactFade = Math.max(0, fx.impactFade - rawDt);
      impactLight.intensity = Math.max(0, impactLight.intensity * Math.exp(-rawDt * 8));
    }

    // Boss aura pulse + telegraph ring
    if (bossLight.intensity > 0) {
      bossLight.intensity = (1.6 + bossTelegraph * 2.2) + Math.sin(t * (3.2 + bossTelegraph * 8)) * 0.35;
    }
    if (bossTelegraph > 0.01) {
      telegraphRing.visible = true;
      telegraphMat.opacity = bossTelegraph * 0.72;
      const sc = 1.3 - bossTelegraph * 0.38;
      telegraphRing.scale.set(sc, sc, 1);
      telegraphMat.color.setHex(bossTelegraph > 0.6 ? 0xf6da8a : 0xe84a40);
    } else {
      telegraphRing.visible = false;
    }

    if (mode === "title") {
      desiredCamPos.set(Math.sin(t * 0.18) * 3.8, 2.75 + Math.sin(t * 0.24) * 0.2, 6.9 + Math.cos(t * 0.18) * 0.8);
      desiredCamTarget.set(0, 2.2, -6.5);
    } else if (mode === "battle") {
      updateBattleCamera(dt, t);
    }

    const camLerp = 1 - Math.exp(-rawDt * 5.8);
    camera.position.lerp(desiredCamPos, camLerp);
    camTarget.lerp(desiredCamTarget, camLerp);

    let sx = 0, sy = 0;
    if (fx.shakeT > 0) {
      fx.shakeT = Math.max(0, fx.shakeT - rawDt * 1000);
      const decay = fx.shakeT / (fx.shakeDur || 1);
      sx = (Math.random() - 0.5) * fx.shakeMag * decay;
      sy = (Math.random() - 0.5) * fx.shakeMag * decay;
    }
    camera.position.x += sx;
    camera.position.y += sy;
    camera.lookAt(camTarget);

    if (turnRingGroup.visible) {
      const s = 1 + Math.sin(t * 5.2) * 0.08;
      turnRingGroup.scale.set(s, 1, s);
      turnRingGroup.rotation.y = t * 0.85;
      turnRingMat.opacity = 0.6 + Math.sin(t * 5.2) * 0.25;
    }

    for (const [k, b] of beaconRings.entries()) {
      const s = 1 + Math.sin(t * 3.2 + (k === "enemy" ? 0 : 1.5)) * 0.11;
      b.ring.scale.set(s, s, 1);
      b.mat.opacity = 0.5 + Math.sin(t * 3.2) * 0.25;
      b.pMat.opacity = 0.10 + Math.sin(t * 2.6) * 0.06;
    }

    for (const c of chars.values()) {
      if (c.inst) c.inst.mixer.update(dt);
      const group = c.group;
      if (c.anim) {
        c.anim.t += dt * 1000;
        const p = Math.min(c.anim.t / c.anim.dur, 1);
        if (c.anim.type === "attack") {
          const lunge = Math.sin(Math.PI * p);
          const dir = c.key === "enemy" ? 1 : -1;
          group.position.z = c.base.z + dir * lunge * 1.95;
          if (!c.isGLB) group.rotation.x = dir * lunge * 0.2;
        } else if (c.anim.type === "parry") {
          const lunge = Math.sin(Math.PI * p);
          group.position.z = c.base.z - lunge * 0.65;
        } else if (c.anim.type === "hit") {
          group.position.x = c.base.x + Math.sin(c.anim.t * 0.09) * 0.11 * (1 - p);
          for (const m of c.mats) {
            if (m.emissive) { m.emissive.setHex(0xff5242); m.emissiveIntensity = 1.05; }
          }
        } else if (c.anim.type === "ko") {
          if (!c.isGLB) {
            group.rotation.z = -1.45 * p;
            group.position.y = c.base.y - p * 0.25;
          }
        }
        if (c.anim.type !== "hit") {
          for (const m of c.mats) {
            if (m.emissive) { m.emissive.setHex(m.userData.eHex); m.emissiveIntensity = m.userData.eInt; }
          }
        }
        if (p >= 1 && c.anim.type !== "ko") {
          group.position.copy(c.base);
          group.rotation.set(0, c.baseYaw, 0);
          for (const m of c.mats) {
            if (m.emissive) { m.emissive.setHex(m.userData.eHex); m.emissiveIntensity = m.userData.eInt; }
          }
          c.anim = null;
          if (c.inst && !c.dead) {
            playClip(c.inst, c.moving ? "Walk" : "Idle", { loop: true, fade: 0.16 });
          }
        }
      } else if (!c.isGLB) {
        const moving = c.key === "player" && c.moving;
        group.position.y = c.base.y + (moving ? Math.sin(t * 9) * 0.07 : Math.sin(t * 2.2 + group.position.x) * 0.03);
      }
    }

    if (fx.motes) {
      const p = fx.motes;
      for (let i = 0; i < p.n; i++) {
        p.pos[i * 3 + 1] += fx.moteDir * dt + Math.sin(t * 0.7 + i) * 0.002;
        if (fx.snowMode) {
          p.pos[i * 3] += Math.sin(t * 1.1 + i) * 0.45 * dt;
        }
        if (p.pos[i * 3 + 1] > 8.0) p.pos[i * 3 + 1] = 0.1;
        if (p.pos[i * 3 + 1] < 0.05) p.pos[i * 3 + 1] = 7.8;
      }
      p.points.geometry.attributes.position.needsUpdate = true;
      p.points.rotation.y = t * 0.015;
    }

    // Slash arcs
    for (let i = fx.slashes.length - 1; i >= 0; i--) {
      const s = fx.slashes[i];
      s.t += dt * 1000;
      const p = s.t / s.dur;
      if (p >= 1) {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mat.dispose();
        fx.slashes.splice(i, 1);
        continue;
      }
      s.mesh.rotation.y = -0.9 + p * 2.1;
      const sc = 0.8 + p * 0.75;
      s.mesh.scale.setScalar(sc);
      s.mat.opacity = Math.sin(p * Math.PI) * 0.95;
    }

    // Particle bursts
    for (let i = fx.bursts.length - 1; i >= 0; i--) {
      const b = fx.bursts[i];
      b.t += dt * 1000;
      const p = b.t / b.dur;
      if (p >= 1) {
        scene.remove(b.ring); scene.remove(b.points);
        b.ring.geometry.dispose(); b.ringMat.dispose();
        b.geo.dispose(); b.pMat.dispose();
        fx.bursts.splice(i, 1);
        continue;
      }
      const s = 1 + p * 4.8 * b.mult;
      b.ring.scale.set(s, s, s);
      b.ringMat.opacity = 0.95 * (1 - p);
      const attr = b.points.geometry.attributes.position;
      for (let j = 0; j < attr.count; j++) {
        attr.array[j * 3] += b.vels[j].x * dt;
        attr.array[j * 3 + 1] += b.vels[j].y * dt;
        b.vels[j].y -= 2.8 * dt;
        attr.array[j * 3 + 2] += b.vels[j].z * dt;
      }
      attr.needsUpdate = true;
      b.pMat.opacity = 1 - p;
    }

    if (container.clientWidth === 0 || container.clientHeight === 0) return;
    renderer.render(scene, camera);
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function dispose() {
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
}
