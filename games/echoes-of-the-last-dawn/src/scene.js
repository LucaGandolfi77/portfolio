import * as THREE from "three";
import { loadGLB, instantiateGLB, playClip, getCharUrl, getEnvUrl } from "./assets3d.js";

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const THEMES = {
  soglia: { ground: 0x171a26, path: 0x222738, fog: 0x0b0e17, bg: 0x0b0e17, moteColor: 0xd4af5a, moteDir: 0.25 },
  sala: { ground: 0x1a1c2a, path: 0x25283d, fog: 0x14151f, bg: 0x10111a, moteColor: 0x9bb8e8, moteDir: 0.15 },
  galleria: { ground: 0x201f2c, path: 0x2c2b44, fog: 0x181725, bg: 0x141320, moteColor: 0xc89be8, moteDir: 0.1 },
  cripta: { ground: 0x14121c, path: 0x1e1c2b, fog: 0x0d0c14, bg: 0x0b0a12, moteColor: 0xff9a52, moteDir: 0.45 },
  vetta: { ground: 0x23283a, path: 0x313d57, fog: 0x10151f, bg: 0x0e131d, moteColor: 0xe6eefc, moteDir: -0.75 }
};

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e17);
  scene.fog = new THREE.Fog(0x0b0e17, 14, 52);

  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 120);
  camera.position.set(0, 2.3, 6.2);
  const camTarget = new THREE.Vector3(0, 1.2, -0.6);
  const desiredCamPos = new THREE.Vector3(0, 2.3, 6.2);
  const desiredCamTarget = new THREE.Vector3(0, 1.2, -0.6);

  const hemi = new THREE.HemisphereLight(0x7a9ce0, 0x14161f, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf7ecd0, 1.25);
  sun.position.set(4, 7, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x523b7a, 0.75);
  rim.position.set(-5, 3, -6);
  scene.add(rim);
  const fillLight = new THREE.PointLight(0xd4af5a, 0.8, 18);
  fillLight.position.set(0, 2.5, 2.5);
  scene.add(fillLight);

  const world = new THREE.Group();
  scene.add(world);
  const envMixers = [];

  const fx = { bursts: [], motes: null, time: 0, moteDir: 0.2, shakeT: 0, shakeDur: 0, shakeMag: 0 };
  buildMotes(scene, fx);

  // Active turn highlight ring
  const turnRingGeo = new THREE.RingGeometry(0.45, 0.58, 28);
  const turnRingMat = new THREE.MeshBasicMaterial({ color: 0xf2d389, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
  const turnRing = new THREE.Mesh(turnRingGeo, turnRingMat);
  turnRing.rotation.x = -Math.PI / 2;
  turnRing.position.y = 0.03;
  turnRing.visible = false;
  scene.add(turnRing);

  const chars = new Map();
  let mode = "battle";
  let battleCam = { mode: "idle", focusKey: null, timer: 0 };
  let player = null;
  const triggerPoints = new Map();
  const beaconRings = new Map();
  let currentTheme = "soglia";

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

    // Temporary lightweight placeholder while async GLB resolves (usually <5ms from preload cache)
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
      isGLB: false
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
    // Party members face -Z (toward enemy at z=-2.3)
    const yaw = key === "enemy" ? 0 : Math.PI;
    const modelName = key === "enemy" ? (opts.enemyKey || "echo") : key;
    return spawnGLBCharacter(key, modelName, { x: opts.x, z: opts.z }, yaw, opts);
  }

  function addPlayer(opts) {
    const c = spawnGLBCharacter("player", "elia", { x: opts.x, z: opts.z }, 0, {
      kind: "person", cloth: 0x7a3030, accent: 0xd4af5a, skin: 0xe3c09b
    });
    player = c;
    return c;
  }

  function addBeaconRing(key, pos, color, radius = 0.72) {
    const g = new THREE.RingGeometry(radius - 0.1, radius, 28);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(g, m);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.035, pos.z);
    scene.add(ring);
    beaconRings.set(key, { ring, mat: m, baseColor: color });
  }

  function addEnemyFigure(kind, pos) {
    const c = spawnGLBCharacter("enemy", kind || "echo", pos, 0, {
      kind: kind || "echo", cloth: 0x4a3a63, accent: 0xb78ad4
    });
    triggerPoints.set("enemy", new THREE.Vector3(pos.x, 0, pos.z));
    addBeaconRing("enemy", pos, 0xc14b3f, 0.95);
    return c;
  }

  function addNpc(key, pos, type, spoken = false) {
    const c = spawnGLBCharacter(key, `npc_${type}`, pos, 0, {
      kind: "person", cloth: 0x5a4632, accent: NPC_COLORS[type] || 0xd4af5a
    });
    triggerPoints.set(key, new THREE.Vector3(pos.x, 0, pos.z));
    if (!spoken) {
      addBeaconRing(key, pos, NPC_COLORS[type] || 0xd4af5a, 0.68);
    }
    return c;
  }

  function markNpcSpoken(key) {
    const b = beaconRings.get(key);
    if (b) {
      scene.remove(b.ring);
      b.ring.geometry.dispose();
      b.mat.dispose();
      beaconRings.delete(key);
    }
  }

  function removeFigure(key) {
    const c = chars.get(key);
    if (c) {
      scene.remove(c.group);
      disposeObject(c.group);
      chars.delete(key);
    }
    triggerPoints.delete(key);
    markNpcSpoken(key);
  }

  function updatePlayer(dt, input) {
    if (!player || mode !== "explore") return;
    const sprint = !!input.sprint;
    const speed = sprint ? 4.3 : 2.8;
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
      player.group.position.x = clamp(player.group.position.x, -13, 13);
      player.group.position.z = clamp(player.group.position.z, -12, 6.5);
      const targetYaw = Math.atan2(mx, mz);
      player.group.rotation.y = lerpAngle(player.group.rotation.y, targetYaw, 1 - Math.exp(-dt * 12));
      if (!player.moving || player.sprinting !== sprint) {
        player.moving = true;
        player.sprinting = sprint;
        if (player.inst) playClip(player.inst, "Walk", { loop: true, fade: 0.12, timeScale: sprint ? 1.5 : 1.05 });
      }
    } else {
      if (player.moving) {
        player.moving = false;
        player.sprinting = false;
        if (player.inst) playClip(player.inst, "Idle", { loop: true, fade: 0.18 });
      }
    }

    // Dynamic exploration camera with look-ahead
    const lookAheadX = player.moving ? Math.sin(player.group.rotation.y) * 0.6 : 0;
    const lookAheadZ = player.moving ? Math.cos(player.group.rotation.y) * 0.4 : 0;
    desiredCamPos.set(
      player.group.position.x + lookAheadX * 0.4,
      3.5,
      player.group.position.z + 5.4
    );
    desiredCamTarget.set(
      player.group.position.x + lookAheadX,
      1.15,
      player.group.position.z + lookAheadZ
    );
  }

  function setBattleCamera(camMode, focusKey = null, dur = 0.8) {
    battleCam = { mode: camMode, focusKey, timer: dur };
  }

  function setActiveTurn(key) {
    const c = key ? chars.get(key) : null;
    if (!c || c.dead) {
      turnRing.visible = false;
      return;
    }
    turnRing.visible = true;
    turnRing.position.set(c.group.position.x, 0.035, c.group.position.z);
  }

  function shake(mag = 0.14, durMs = 280) {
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
      y: (-v.y * 0.5 + 0.5) * h
    };
  }

  const api = {
    renderer, scene, camera,
    addCharacter,
    addPlayer,
    addEnemyFigure,
    addNpc,
    markNpcSpoken,
    removeFigure,
    updatePlayer,
    setMode: (m) => { mode = m; if (m === "explore") turnRing.visible = false; },
    getMode: () => mode,
    setBattleCamera,
    setActiveTurn,
    shake,
    projectToScreen,
    applyTheme,
    getPlayerPos: () => (player ? player.group.position.clone() : null),
    getTriggers: () => Array.from(triggerPoints.entries()).map(([key, pos]) => ({ key, pos: pos.clone() })),
    getTrigger: () => {
      const e = triggerPoints.get("enemy");
      return e ? e.clone() : null;
    },
    getPos: (key) => {
      const c = chars.get(key);
      return c ? c.group.position.clone() : new THREE.Vector3(0, 1.2, -2.3);
    },
    clearCharacters: () => {
      for (const c of chars.values()) {
        scene.remove(c.group);
        disposeObject(c.group);
      }
      for (const b of beaconRings.values()) {
        scene.remove(b.ring);
        b.ring.geometry.dispose();
        b.mat.dispose();
      }
      chars.clear();
      triggerPoints.clear();
      beaconRings.clear();
      turnRing.visible = false;
    },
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
    burst, update, resize, dispose
  };

  return api;

  /* ---------------- world (Blender GLB environments) ---------------- */

  function disposeObject(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) m.dispose();
      }
    });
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

  function applyTheme(t) {
    currentTheme = t;
    while (world.children.length) {
      const c = world.children.pop();
      world.remove(c);
      disposeObject(c);
    }
    envMixers.length = 0;

    const cfg = THEMES[t] || THEMES.soglia;
    scene.background = new THREE.Color(cfg.bg);
    scene.fog = new THREE.Fog(cfg.fog, 15, 54);
    fx.moteDir = cfg.moteDir;
    if (fx.motes) {
      fx.motes.points.material.color.setHex(cfg.moteColor);
    }

    const groundMat = new THREE.MeshStandardMaterial({ color: cfg.ground, roughness: 0.95, flatShading: true });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    world.add(ground);

    const pathMat = new THREE.MeshStandardMaterial({ color: cfg.path, roughness: 0.9 });
    const path = new THREE.Mesh(new THREE.CircleGeometry(15.5, 36), pathMat);
    path.rotation.x = -Math.PI / 2;
    path.position.y = 0.002;
    path.receiveShadow = true;
    world.add(path);

    // Subtle stone arena ring
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x383e54, roughness: 0.7, metalness: 0.2 });
    const arenaRing = new THREE.Mesh(new THREE.RingGeometry(14.8, 15.5, 36), ringMat);
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.y = 0.01;
    world.add(arenaRing);

    buildProps(t);
  }

  function buildProps(t) {
    // Rocks around perimeter
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const rad = 10.5 + (i % 3) * 2.5;
      placeEnvProp("prop_rock", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, a * 1.7, 0.9 + (i % 4) * 0.25);
    }

    if (t === "soglia") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        const rad = 9.5 + (i % 2) * 3.2;
        placeEnvProp("prop_tree_dead", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, a, 1.1 + (i % 3) * 0.2);
      }
      placeEnvProp("prop_arch", { x: 0, z: -13 }, 0, 1.35);
      placeEnvProp("prop_candelabra", { x: -3.2, z: 3.5 }, 0.3, 1.1);
      placeEnvProp("prop_candelabra", { x: 4.5, z: -1.5 }, -0.4, 1.1);
    }

    if (t === "sala") {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const rad = 9.5 + (i % 2) * 2.5;
        placeEnvProp("prop_pillar", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, a, 1.15);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        placeEnvProp("prop_memorial", { x: Math.cos(a) * 7.2, z: Math.sin(a) * 6.0 - 2 }, -a, 0.95);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        placeEnvProp("prop_candelabra", { x: Math.cos(a) * 6.5, z: Math.sin(a) * 5.2 - 2 }, a, 1.0);
      }
    }

    if (t === "galleria") {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.5;
        const rad = 8.0 + (i % 2) * 2.2;
        placeEnvProp("prop_easel", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 3.5 }, -a + Math.PI / 2, 1.15);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        placeEnvProp("prop_pillar", { x: Math.cos(a) * 11, z: Math.sin(a) * 11 - 4 }, 0, 1.2);
      }
    }

    if (t === "cripta") {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.6;
        const rad = 9.0 + (i % 2) * 2.5;
        placeEnvProp("prop_arch", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, -a + Math.PI / 2, 1.1);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        placeEnvProp("prop_candelabra", { x: Math.cos(a) * 7.0, z: Math.sin(a) * 6.0 - 2 }, a, 1.1);
      }
    }

    if (t === "vetta") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.35;
        const rad = 10.0 + (i % 2) * 3.0;
        placeEnvProp("prop_pine_snow", { x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4 }, a, 1.15 + (i % 3) * 0.2);
      }
      placeEnvProp("prop_summit_bell", { x: 0, z: -13.5 }, 0, 1.35, true);
    }

    // Iconic Torre dei Rintocchi in the background
    placeEnvProp("tower", { x: 0, z: t === "vetta" ? -23 : -24 }, 0, 1.45, true);
  }

  function buildMotes(s, fxState) {
    const n = 160;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 1] = Math.random() * 6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xd4af5a, size: 0.055, transparent: true, opacity: 0.72, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    s.add(points);
    fxState.motes = { points, pos, n };
  }

  /* ---------------- fallback placeholder ---------------- */

  function makeFallbackHumanoid(o) {
    const g = new THREE.Group();
    const mats = [];
    const mat = (color) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });
      m.userData = { eHex: m.emissive.getHex(), eInt: m.emissiveIntensity };
      mats.push(m);
      return m;
    };
    const cloth = mat(o.cloth || 0x4a3a63);
    const accent = mat(o.accent || 0xd4af5a);
    const body = box(0.36, 0.9, 0.24, cloth, 0, 0.7, 0);
    const head = box(0.24, 0.24, 0.24, accent, 0, 1.32, 0);
    g.add(body, head);
    g.userData = { mats };
    return g;
  }

  /* ---------------- animations ---------------- */

  function setAnim(c, type, dur = 450) {
    c.anim = { type, t: 0, dur };
    if (c.inst) {
      const clipMap = {
        attack: "Attack",
        cast: "Cast",
        hit: "Hit",
        ko: "KO",
        idle: "Idle"
      };
      const clipName = clipMap[type] || "Idle";
      playClip(c.inst, clipName, {
        loop: type === "idle",
        fade: 0.1,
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
        m.emissiveIntensity = 0.85;
      }
    }
    setTimeout(() => {
      for (const m of c.mats) {
        if (m.emissive) {
          m.emissive.setHex(m.userData.eHex);
          m.emissiveIntensity = m.userData.eInt;
        }
      }
    }, 420);
  }

  function burst(pos, color = 0xf2d389) {
    const ringGeo = new THREE.RingGeometry(0.12, 0.5, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y += 0.45;
    scene.add(ring);

    const n = 42;
    const posArr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      posArr[i * 3] = pos.x;
      posArr[i * 3 + 1] = pos.y + 0.55;
      posArr[i * 3 + 2] = pos.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    const pMat = new THREE.PointsMaterial({ color, size: 0.08, transparent: true, opacity: 1, depthWrite: false });
    const points = new THREE.Points(geo, pMat);
    scene.add(points);
    const vels = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 0.9;
      vels.push(new THREE.Vector3(Math.cos(a) * r * 3.2, Math.random() * 2.4 + 0.6, Math.sin(a) * r * 3.2));
    }
    fx.bursts.push({ ring, ringMat, points, pMat, geo, vels, t: 0 });
  }

  function updateBattleCamera(dt, t) {
    if (battleCam.timer > 0) {
      battleCam.timer -= dt;
      if (battleCam.timer <= 0) battleCam.mode = "idle";
    }

    const focus = battleCam.focusKey ? chars.get(battleCam.focusKey) : null;
    if (battleCam.mode === "partyAttack" && focus) {
      desiredCamPos.set(focus.base.x * 0.5 + 1.5, 2.05, 4.2);
      desiredCamTarget.set(0, 1.25, -1.2);
    } else if (battleCam.mode === "partyCast" && focus) {
      desiredCamPos.set(focus.base.x - 1.3, 1.85, 3.8);
      desiredCamTarget.set(focus.base.x, 1.25, focus.base.z);
    } else if (battleCam.mode === "enemyWindup") {
      desiredCamPos.set(Math.sin(t * 1.5) * 0.6, 1.75, 4.8);
      desiredCamTarget.set(0, 1.3, -1.6);
    } else if (battleCam.mode === "parryCounter") {
      desiredCamPos.set(-1.6, 1.65, 2.6);
      desiredCamTarget.set(0, 1.2, -1.5);
    } else {
      desiredCamPos.set(Math.sin(t * 0.45) * 0.35, 2.25 + Math.sin(t * 0.35) * 0.08, 5.8);
      desiredCamTarget.set(0, 1.2, -0.6);
    }
  }

  function update(dt) {
    fx.time += dt;
    const t = fx.time;

    for (const m of envMixers) m.update(dt);

    if (mode === "battle") {
      updateBattleCamera(dt, t);
    }

    // Smooth camera interpolation
    const camLerp = 1 - Math.exp(-dt * 5.5);
    camera.position.lerp(desiredCamPos, camLerp);
    camTarget.lerp(desiredCamTarget, camLerp);

    // Camera shake
    let sx = 0, sy = 0;
    if (fx.shakeT > 0) {
      fx.shakeT = Math.max(0, fx.shakeT - dt * 1000);
      const decay = fx.shakeT / (fx.shakeDur || 1);
      sx = (Math.random() - 0.5) * fx.shakeMag * decay;
      sy = (Math.random() - 0.5) * fx.shakeMag * decay;
    }
    camera.position.x += sx;
    camera.position.y += sy;
    camera.lookAt(camTarget);

    // Turn ring pulse
    if (turnRing.visible) {
      const s = 1 + Math.sin(t * 5) * 0.08;
      turnRing.scale.set(s, s, 1);
      turnRingMat.opacity = 0.55 + Math.sin(t * 5) * 0.25;
    }

    // Beacon rings pulse in exploration
    for (const [k, b] of beaconRings.entries()) {
      const s = 1 + Math.sin(t * 3 + (k === "enemy" ? 0 : 1.5)) * 0.1;
      b.ring.scale.set(s, s, 1);
      b.mat.opacity = 0.45 + Math.sin(t * 3) * 0.22;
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
          group.position.z = c.base.z + dir * lunge * 1.9;
          if (!c.isGLB) group.rotation.x = dir * lunge * 0.2;
        } else if (c.anim.type === "hit") {
          group.position.x = c.base.x + Math.sin(c.anim.t * 0.08) * 0.09 * (1 - p);
          for (const m of c.mats) {
            if (m.emissive) { m.emissive.setHex(0xff5040); m.emissiveIntensity = 0.9; }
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
        p.pos[i * 3 + 1] += fx.moteDir * dt + Math.sin(t * 0.7 + i) * 0.001;
        if (p.pos[i * 3 + 1] > 6.2) p.pos[i * 3 + 1] = 0.1;
        if (p.pos[i * 3 + 1] < 0.05) p.pos[i * 3 + 1] = 6.0;
      }
      p.points.geometry.attributes.position.needsUpdate = true;
      p.points.rotation.y = t * 0.012;
    }

    for (let i = fx.bursts.length - 1; i >= 0; i--) {
      const b = fx.bursts[i];
      b.t += dt * 1000;
      const p = b.t / 650;
      if (p >= 1) {
        scene.remove(b.ring); scene.remove(b.points);
        b.ring.geometry.dispose(); b.ringMat.dispose();
        b.geo.dispose(); b.pMat.dispose();
        fx.bursts.splice(i, 1);
        continue;
      }
      const s = 1 + p * 4.5;
      b.ring.scale.set(s, s, s);
      b.ringMat.opacity = 0.95 * (1 - p);
      const attr = b.points.geometry.attributes.position;
      for (let j = 0; j < attr.count; j++) {
        attr.array[j * 3] += b.vels[j].x * dt;
        attr.array[j * 3 + 1] += b.vels[j].y * dt;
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
