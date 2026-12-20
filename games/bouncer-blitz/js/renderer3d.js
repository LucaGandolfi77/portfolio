// Three.js Third-Person 3D Renderer powered by Blender .glb models (100% offline via vendored Three.js).
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { WORLD, PLAYER_CFG } from './config.js';
import { drawComicBurst } from './pools.js';
import { QUALITY_PRESETS } from './quality.js';

// World pixel -> 3D meter scale (3200px arena = 76.2m wide courtyard)
const SCALE = 1 / 42;
const HALF_W = WORLD.WIDTH * 0.5;
const HALF_H = WORLD.HEIGHT * 0.5;

const GLB_MANIFEST = {
  player: 'models/player.glb',
  bouncer_classic: 'models/bouncer_classic.glb',
  bouncer_enforcer: 'models/bouncer_enforcer.glb',
  bouncer_master: 'models/bouncer_master.glb',
  bouncer_vip: 'models/bouncer_vip.glb',
  bouncer_tracksuit: 'models/bouncer_tracksuit.glb',
  bouncer_chef: 'models/bouncer_chef.glb',
  bouncer_biker: 'models/bouncer_biker.glb',
  bouncer_samurai: 'models/bouncer_samurai.glb',
  bouncer_titan: 'models/bouncer_titan.glb',
  bouncer_boss: 'models/bouncer_boss.glb',
  prop_bollard: 'models/prop_bollard.glb',
  prop_crate: 'models/prop_crate.glb',
  prop_barrel: 'models/prop_barrel.glb',
  prop_table: 'models/prop_table.glb',
  prop_planter: 'models/prop_planter.glb',
  prop_velvet: 'models/prop_velvet.glb',
  prop_van: 'models/prop_van.glb',
  pickup_medkit: 'models/pickup_medkit.glb',
  pickup_overdrive: 'models/pickup_overdrive.glb',
  pickup_piercing: 'models/pickup_piercing.glb',
  pickup_speed: 'models/pickup_speed.glb',
};

function wx(x) { return (x - HALF_W) * SCALE; }
function wz(y) { return (y - HALF_H) * SCALE; }
function angleToYaw3D(canvasAngle) { return Math.PI * 0.5 - canvasAngle; }

function cloneRigInstance(template, cloneMaterials = false) {
  const root = template.clone(true);
  const parts = {};
  const mats = [];
  root.traverse((obj) => {
    if (obj.name) {
      // Normalize Blender duplicate suffixes if any
      const clean = obj.name.replace(/\.\d+$/, '');
      if (!parts[clean]) parts[clean] = obj;
    }
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      if (cloneMaterials && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => {
            const cm = m.clone();
            mats.push({ mat: cm, origEmissive: cm.emissive ? cm.emissive.clone() : new THREE.Color(0), origIntensity: cm.emissiveIntensity || 0 });
            return cm;
          });
        } else {
          const cm = obj.material.clone();
          obj.material = cm;
          mats.push({ mat: cm, origEmissive: cm.emissive ? cm.emissive.clone() : new THREE.Color(0), origIntensity: cm.emissiveIntensity || 0 });
        }
      }
    }
  });
  return { root, parts, mats };
}

/** Colour-wash a cloned enemy rig (its materials are already per-instance clones). */
function tintRig(rig, hex) {
  const tint = new THREE.Color(hex);
  for (const entry of rig.mats) {
    const m = entry.mat;
    if (m.color) m.color.lerp(tint, 0.45);
    if (m.emissive) {
      m.emissive.copy(tint).multiplyScalar(0.18);
      entry.origEmissive = m.emissive.clone();
      entry.origIntensity = 1;
      m.emissiveIntensity = 1;
    }
  }
  if (!rig.mats.length) {
    rig.root.traverse((o) => {
      if (o.isMesh && o.material && o.material.color) {
        o.material = o.material.clone();
        o.material.color.lerp(tint, 0.45);
      }
    });
  }
}

const GEAR_MATS = {};
function gearMat(key, opts) {
  if (!GEAR_MATS[key]) GEAR_MATS[key] = new THREE.MeshStandardMaterial(opts);
  return GEAR_MATS[key];
}

/** Small procedural props that make each new crew readable in 3D: riot shield, fuse, medic cross, bottle. */
function attachGear(rig, e) {
  const b = e.cfg.behavior;
  const gear = {};
  if (b === 'shield') {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.25, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.4, roughness: 0.35, transparent: true, opacity: 0.85 })
    );
    m.position.set(0, 1.1, 0.55);
    rig.root.add(m);
    gear.shield = m;
  } else if (b === 'bomber') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    m.position.set(0, 2.35, 0);
    rig.root.add(m);
    gear.fuse = m;
  } else if (b === 'healer') {
    const g = new THREE.Group();
    const mat = gearMat('cross', { color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.8 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.13), mat);
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.13), mat);
    g.add(a, c);
    g.position.set(0, 2.55, 0);
    rig.root.add(g);
    gear.cross = g;
  } else if (b === 'ranged') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.32, 8), gearMat('bottle', { color: 0x16a34a, roughness: 0.15 }));
    m.position.set(0.42, 1.25, 0.2);
    rig.root.add(m);
    gear.bottle = m;
  }
  rig.gear = gear;
}

/** Fallback 3D pickups for items without a Blender model: ammo can, gun case, glowing power-up gem. */
function buildProceduralPickupMesh(pk) {
  const g = new THREE.Group();
  if (pk.type === 'ammo') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.34), gearMat('ammoBox', { color: 0x4d5a26, roughness: 0.7 }));
    g.add(box);
    const brass = gearMat('brass', { color: 0xfacc15, metalness: 0.85, roughness: 0.25, emissive: 0x854d0e, emissiveIntensity: 0.4 });
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 6), brass);
      r.position.set(-0.2 + i * 0.13, 0.28, 0);
      g.add(r);
    }
  } else if (pk.type === 'weapon') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.42), gearMat('gunCase', { color: 0x334155, metalness: 0.5, roughness: 0.4 }));
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.44), gearMat('gunStripe', { color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.8 }));
    stripe.position.y = 0.16;
    g.add(box, stripe);
  } else {
    const col = new THREE.Color(pk.cfg.color);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 })
    );
    g.add(gem);
  }
  return g;
}

function setFlash(mats, active) {
  for (let i = 0; i < mats.length; i++) {
    const entry = mats[i];
    if (!entry.mat.emissive) continue;
    if (active) {
      entry.mat.emissive.setHex(0xffffff);
      entry.mat.emissiveIntensity = 1.6;
    } else {
      entry.mat.emissive.copy(entry.origEmissive);
      entry.mat.emissiveIntensity = entry.origIntensity;
    }
  }
}

export class Renderer3D {
  constructor(glCanvas, hudCanvas, world) {
    this.glCanvas = glCanvas;
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext('2d');
    this.world = world;

    this.templates = {};
    this.loaded = false;
    this.loadingPromise = null;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.quality = QUALITY_PRESETS.medium;
    this.dpr = Math.min(this.quality.dprCap3d, window.devicePixelRatio || 1);

    this.renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.quality.exposure;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1324);
    this.scene.fog = new THREE.FogExp2(0x0d1324, 0.0175);

    this.camera = new THREE.PerspectiveCamera(58, this.width / this.height, 0.15, 160);

    // Smooth camera state
    this.camPos = new THREE.Vector3(0, 3.2, -5.0);
    this.camLook = new THREE.Vector3(0, 1.2, 2.0);
    this.camYaw = 0;

    // Live entity scene maps
    this.playerRig = null;
    this.playerShadow = null;
    this.muzzleMesh = null;
    this.muzzleLight = null;
    this.enemyMap = new Map();
    this.koMap = new Map();
    this.pickupMap = new Map();
    this.obstacleMap = new Map();

    // Pre-allocated pooled 3D FX meshes (bullets, shells, particles, rings, telegraphs)
    this.bulletMeshes = [];
    this.shellMeshes = [];
    this.particleMeshes = [];
    this.ringMeshes = [];
    this.telegraphMeshes = [];
    this.ghostMeshes = [];

    this._tmpVec = new THREE.Vector3();
    this.floorReceivers = [];
    this.skylineGroup = new THREE.Group();
    this.neonLightGroup = new THREE.Group();
    this._setupLights();
    this._buildArenaEnvironment();
    this._buildFXPools();
    this.setQuality(this.quality);
  }

  setQuality(preset) {
    if (!preset) return;
    this.quality = preset;

    this.renderer.toneMappingExposure = preset.exposure;
    this.renderer.shadowMap.enabled = Boolean(preset.shadows3d);
    this.renderer.shadowMap.needsUpdate = true;

    if (this.scene.fog) {
      this.scene.fog.density = preset.fogDensity;
    }

    if (this.keyLight) {
      this.keyLight.castShadow = Boolean(preset.shadows3d);
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
      this.keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      this.keyLight.shadow.needsUpdate = true;
    }
    if (this.rimLight) {
      this.rimLight.visible = Boolean(preset.rimLight3d);
    }
    if (this.muzzleLight && !preset.muzzleLight3d) {
      this.muzzleLight.intensity = 0;
    }
    if (this.neonLightGroup) {
      this.neonLightGroup.visible = Boolean(preset.neonAccents3d);
    }
    if (this.skylineGroup) {
      this.skylineGroup.visible = Boolean(preset.skylineVisible);
    }

    for (let i = 0; i < this.floorReceivers.length; i++) {
      this.floorReceivers[i].receiveShadow = Boolean(preset.shadows3d);
    }
    const setCast = (rootObj, enabled) => {
      if (!rootObj) return;
      rootObj.traverse((o) => {
        if (o.isMesh) o.castShadow = enabled;
      });
    };
    const cast = Boolean(preset.shadows3d);
    if (this.playerRig) setCast(this.playerRig.root, cast);
    for (const rec of this.enemyMap.values()) setCast(rec.rig.root, cast);
    for (const rec of this.obstacleMap.values()) setCast(rec.mesh, cast);

    this.resize();
  }

  async loadModels(onProgress) {
    if (this.loaded) return this;
    if (this.loadingPromise) return this.loadingPromise;

    const loader = new GLTFLoader();
    const entries = Object.entries(GLB_MANIFEST);
    let done = 0;

    const loadWithRetry = async (url, retries = 3) => {
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const gltf = await loader.loadAsync(attempt > 0 ? `${url}?r=${attempt}` : url);
          return gltf.scene;
        } catch (err) {
          if (attempt === retries) throw err;
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        }
      }
    };

    this.loadingPromise = Promise.all(
      entries.map(async ([key, url]) => {
        const scene = await loadWithRetry(url);
        this.templates[key] = scene;
        done += 1;
        if (onProgress) onProgress(done / entries.length);
      })
    ).then(() => {
      this._syncObstacles();
      this._buildPlayerRig();
      this.loaded = true;
      return this;
    });

    return this.loadingPromise;
  }

  resize() {
    this.dpr = Math.min(this.quality ? this.quality.dprCap3d : 1.5, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();

    // Keep transparent 2D HUD overlay synced for crosshair, damage numbers, and touch joysticks
    this.hudCanvas.width = Math.floor(this.width * this.dpr);
    this.hudCanvas.height = Math.floor(this.height * this.dpr);
    this.hudCanvas.style.width = `${this.width}px`;
    this.hudCanvas.style.height = `${this.height}px`;
  }

  _setupLights() {
    // Natural realistic urban dusk lighting (soft fill, zero plastic glare)
    const hemi = new THREE.HemisphereLight(0x9bc0e8, 0x242938, 1.08);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const key = new THREE.DirectionalLight(0xffe9cf, 1.70);
    key.position.set(16, 28, 14);
    key.castShadow = false;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 75;
    const d = 19;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0008;
    this.scene.add(key);
    this.scene.add(key.target);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(0x52a8e6, 0.94);
    rim.position.set(-24, 16, -26);
    this.scene.add(rim);
    this.rimLight = rim;

    // Subtle HIGH-quality plaza neon accent point lights
    const neonCyan = new THREE.PointLight(0x22d3ee, 1.6, 26, 1.6);
    neonCyan.position.set(-8.5, 4.2, -8.5);
    const neonWarm = new THREE.PointLight(0xf97316, 1.5, 26, 1.6);
    neonWarm.position.set(8.5, 4.2, 8.5);
    this.neonLightGroup.add(neonCyan, neonWarm);
    this.scene.add(this.neonLightGroup);

    // Dynamic muzzle flash point light attached near player
    this.muzzleLight = new THREE.PointLight(0xffae34, 0, 10, 2);
    this.scene.add(this.muzzleLight);
  }

  _buildArenaEnvironment() {
    const arenaW = WORLD.WIDTH * SCALE;
    const arenaH = WORLD.HEIGHT * SCALE;

    // 1. Tiled urban asphalt floor using the shared procedural tile
    const tex = new THREE.CanvasTexture(this.world.groundPatternCanvas);
    this.floorTexture = tex;
    this.floorVersion = this.world.groundVersion;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(WORLD.WIDTH / 512, WORLD.HEIGHT / 512);
    tex.colorSpace = THREE.SRGBColorSpace;

    const floorGeo = new THREE.PlaneGeometry(arenaW, arenaH);
    const floorMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.86,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.y = 0;
    this.scene.add(floor);
    this.floorReceivers.push(floor);

    // 2. Central VIP Club Plaza Pad + Red Carpet Runners + Neon Rings
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(310 * SCALE, 315 * SCALE, 0.03, 48),
      new THREE.MeshStandardMaterial({ color: 0x2d3548, roughness: 0.78 })
    );
    pad.position.y = 0.015;
    this.scene.add(pad);
    this.floorReceivers.push(pad);

    const goldRing = new THREE.Mesh(
      new THREE.RingGeometry(302 * SCALE, 314 * SCALE, 64),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    goldRing.rotation.x = -Math.PI * 0.5;
    goldRing.position.y = 0.036;
    this.scene.add(goldRing);

    const cyanRing = new THREE.Mesh(
      new THREE.RingGeometry(240 * SCALE, 248 * SCALE, 64),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    cyanRing.rotation.x = -Math.PI * 0.5;
    cyanRing.position.y = 0.036;
    this.scene.add(cyanRing);

    const carpetMat = new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.82 });
    const carpetBorderMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.45, metalness: 0.4 });
    const cLen = 610 * SCALE;
    const cWid = 104 * SCALE;

    for (const rotY of [0, Math.PI * 0.5]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(cWid, 0.025, cLen), carpetMat);
      strip.position.y = 0.03;
      strip.rotation.y = rotY;
      this.scene.add(strip);
      this.floorReceivers.push(strip);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(cWid + 0.14, 0.018, cLen + 0.14), carpetBorderMat);
      trim.position.y = 0.024;
      trim.rotation.y = rotY;
      this.scene.add(trim);
    }

    // 3. Street lane markings & Perimeter Curbs + Stylized Urban Night Club Walls / Lamp Posts
    const usableW = (WORLD.WIDTH - WORLD.BORDER * 2) * SCALE;
    const usableH = (WORLD.HEIGHT - WORLD.BORDER * 2) * SCALE;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161d30, roughness: 0.72, metalness: 0.15 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.4, roughness: 0.4 });
    const wallH = 1.65;
    const wallT = 1.4;

    const wallDefs = [
      [0, -usableH * 0.5 - wallT * 0.5, usableW + wallT * 2, wallT],
      [0, usableH * 0.5 + wallT * 0.5, usableW + wallT * 2, wallT],
      [-usableW * 0.5 - wallT * 0.5, 0, wallT, usableH],
      [usableW * 0.5 + wallT * 0.5, 0, wallT, usableH],
    ];
    for (const [x, z, w, d] of wallDefs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
      wall.position.set(x, wallH * 0.5, z);
      this.scene.add(wall);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.18, d + 0.04), hazardMat);
      stripe.position.set(x, wallH - 0.12, z);
      this.scene.add(stripe);
    }

    // Glowing neon streetlamps around the plaza perimeter for 3D depth & orientation landmarks
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x263147, metalness: 0.7, roughness: 0.3 });
    const lampColors = [0x22d3ee, 0xf97316, 0xf43f5e, 0xfacc15];
    const halfSpan = usableW * 0.46;
    let lampIdx = 0;
    for (const side of [-1, 1]) {
      for (const offset of [-halfSpan * 0.7, 0, halfSpan * 0.7]) {
        for (const [lx, lz] of [[offset, side * halfSpan], [side * halfSpan, offset]]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 6.2, 8), poleMat);
          pole.position.set(lx, 3.1, lz);
          this.scene.add(pole);

          const col = lampColors[lampIdx++ % lampColors.length];
          const bulb = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.24, 0.65),
            new THREE.MeshBasicMaterial({ color: col })
          );
          bulb.position.set(lx, 6.25, lz);
          this.scene.add(bulb);
        }
      }
    }

    // Distant twilight city skyline silhouettes outside perimeter for awesome TPS horizon
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x101729, roughness: 0.9 });
    const winCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const winGold = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const dist = usableW * 0.5 + 10 + (i % 3) * 5;
      const bw = 5.5 + (i % 4) * 2.4;
      const bh = 10 + ((i * 7) % 16);
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgMat);
      bldg.position.set(bx, bh * 0.5, bz);
      this.skylineGroup.add(bldg);

      // Neon roof trim line
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.15, 0.25, bw + 0.15),
        i % 2 === 0 ? winCyan : winGold
      );
      roof.position.set(bx, bh - 0.3, bz);
      this.skylineGroup.add(roof);
    }
    this.scene.add(this.skylineGroup);
  }

  _syncObstacles() {
    const activeIds = new Set();
    const obstacles = this.world.obstacles;
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      activeIds.add(ob.id);
      let rec = this.obstacleMap.get(ob.id);
      if (!rec) {
        let modelKey = null;
        let scale = 1.0;
        let rotY = 0;

        if (ob.kind === 'bollard') {
          modelKey = 'prop_bollard';
          scale = 1.45;
        } else if (ob.kind === 'crate') {
          modelKey = 'prop_crate';
          scale = 1.24;
        } else if (ob.kind === 'barrel') {
          modelKey = 'prop_barrel';
          scale = 1.26;
        } else if (ob.kind === 'table') {
          modelKey = 'prop_table';
          scale = 1.28;
        } else if (ob.kind === 'planter') {
          modelKey = 'prop_planter';
          scale = 1.26;
        } else if (ob.kind === 'velvet') {
          modelKey = 'prop_velvet';
          scale = 1.18;
          rotY = ob.sprite === 'prop_velvet_v' ? Math.PI * 0.5 : 0;
        } else if (ob.kind === 'van') {
          modelKey = 'prop_van';
          scale = 1.22;
          rotY = ob.sprite === 'prop_van_v' ? Math.PI * 0.5 : 0;
        }

        const tpl = this.templates[modelKey];
        if (!tpl) continue;
        const inst = cloneRigInstance(tpl, ob.destructible);
        const mesh = inst.root;
        const bx = wx(ob.x);
        const bz = wz(ob.y);
        mesh.position.set(bx, 0, bz);
        mesh.rotation.y = rotY;
        mesh.scale.setScalar(scale);
        if (this.quality && this.quality.shadows3d) {
          mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        }
        this.scene.add(mesh);

        // Crisp dark contact shadow decal under obstacle
        const shW = ob.shape === 'circle' ? ob.r * 2.4 * SCALE : ob.hw * 2.15 * SCALE;
        const shH = ob.shape === 'circle' ? ob.r * 2.4 * SCALE : ob.hh * 2.15 * SCALE;
        const sh = new THREE.Mesh(
          new THREE.CircleGeometry(0.5, 20),
          new THREE.MeshBasicMaterial({ color: 0x05070d, transparent: true, opacity: 0.42, depthWrite: false })
        );
        sh.rotation.x = -Math.PI * 0.5;
        sh.scale.set(shW, shH, 1);
        sh.position.set(bx, 0.04, bz);
        this.scene.add(sh);

        rec = { mesh, mats: inst.mats, shadow: sh, bx, bz, rotY, flashing: false };
        this.obstacleMap.set(ob.id, rec);
      }

      if (ob.destructible) {
        const shouldFlash = ob.hitFlash > 0;
        if (shouldFlash !== rec.flashing) {
          setFlash(rec.mats, shouldFlash);
          rec.flashing = shouldFlash;
        }
        if (ob.shakeTimer > 0) {
          const amp = (ob.shakeTimer / 0.16) * 0.14;
          rec.mesh.position.set(
            rec.bx + Math.sin(ob.shakeTimer * 95) * amp,
            0,
            rec.bz + Math.cos(ob.shakeTimer * 82) * amp * 0.7
          );
          rec.mesh.rotation.z = Math.sin(ob.shakeTimer * 75) * amp * 0.85;
        } else {
          rec.mesh.position.set(rec.bx, 0, rec.bz);
          rec.mesh.rotation.z = 0;
        }
      }
    }

    // Remove destroyed (or reset) obstacle meshes cleanly
    for (const [id, rec] of this.obstacleMap.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rec.mesh);
        this.scene.remove(rec.shadow);
        this.obstacleMap.delete(id);
      }
    }
  }

  _buildPlayerRig() {
    const tpl = this.templates.player;
    if (!tpl) return;
    this.playerRig = cloneRigInstance(tpl, false);
    this.playerRig.root.scale.setScalar(1.08);
    if (this.quality && this.quality.shadows3d) {
      this.playerRig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    }
    this.scene.add(this.playerRig.root);

    this.playerShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 20),
      new THREE.MeshBasicMaterial({ color: 0x05070d, transparent: true, opacity: 0.45, depthWrite: false })
    );
    this.playerShadow.rotation.x = -Math.PI * 0.5;
    this.playerShadow.position.y = 0.045;
    this.scene.add(this.playerShadow);

    // 3D Muzzle flash star mesh
    const flashGeo = new THREE.OctahedronGeometry(0.24, 0);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95 });
    this.muzzleMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleMesh.visible = false;
    this.scene.add(this.muzzleMesh);

    // 3D Sweeping Melee Slash Arc Mesh (Baseball Bat & Katana!)
    const slashGeo = new THREE.RingGeometry(1.15, 2.55, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const slashMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slashMesh = new THREE.Mesh(slashGeo, slashMat);
    this.slashMesh.rotation.x = -Math.PI * 0.5;
    this.slashMesh.visible = false;
    this.scene.add(this.slashMesh);
  }

  _buildFXPools() {
    // Bullets (glowing elongated tracers)
    const bGeo = new THREE.BoxGeometry(0.08, 0.08, 0.95);
    const bMatGold = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const bMatCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const bMatOrange = new THREE.MeshBasicMaterial({ color: 0xff8c1a });
    this._bulletMats = {
      gold: bMatGold,
      cyan: bMatCyan,
      orange: bMatOrange,
      white: new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
      flame: new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.75, depthWrite: false }),
      grenade: new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.6 }),
    };
    this._roundGeo = new THREE.SphereGeometry(0.16, 10, 8);
    // Thrown bottles from the Bottle Throwers
    this.enemyShotMeshes = [];
    const bottleGeo = new THREE.CylinderGeometry(0.07, 0.1, 0.36, 8);
    bottleGeo.rotateX(Math.PI * 0.5);
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.15, metalness: 0.1, emissive: 0x052e16, emissiveIntensity: 0.6 });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(bottleGeo, bottleMat);
      m.visible = false;
      this.scene.add(m);
      this.enemyShotMeshes.push(m);
    }
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(bGeo, bMatGold);
      m.visible = false;
      this.scene.add(m);
      this.bulletMeshes.push(m);
    }

    // Brass shell casings
    const sGeo = new THREE.BoxGeometry(0.045, 0.045, 0.13);
    const sMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 });
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(sGeo, sMat);
      m.visible = false;
      this.scene.add(m);
      this.shellMeshes.push(m);
    }

    // Impact sparks & burst particles
    const pGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      m.visible = false;
      this.scene.add(m);
      this.particleMeshes.push(m);
    }

    // Expanding ground shockwave / pickup rings
    const rGeo = new THREE.RingGeometry(0.84, 1.0, 36);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        rGeo,
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI * 0.5;
      m.visible = false;
      this.scene.add(m);
      this.ringMeshes.push(m);
    }

    // Telegraphed lunge danger strips on the floor
    const tGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        tGeo,
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI * 0.5;
      m.visible = false;
      this.scene.add(m);
      this.telegraphMeshes.push(m);
    }

    // Dash afterimage cyan ghost silhouettes
    const gGeo = new THREE.CapsuleGeometry(0.32, 0.85, 6, 10);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        gGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, depthWrite: false })
      );
      m.visible = false;
      this.scene.add(m);
      this.ghostMeshes.push(m);
    }
  }

  _animatePlayerRig(p, time) {
    if (!this.playerRig) return;
    const { root, parts } = this.playerRig;
    const px = wx(p.x);
    const pz = wz(p.y);
    root.position.set(px, 0, pz);
    root.rotation.y = angleToYaw3D(p.aimAngle);

    // Invulnerability blink visibility
    const blink = p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(time * 24) % 2 === 0;
    root.visible = !blink;

    if (this.playerShadow) {
      this.playerShadow.position.set(px, 0.045, pz);
    }

    const moving = p.moveSpeed > 22;
    const phase = p.runPhase * (Math.PI * 0.5);
    const stride = moving ? Math.sin(phase) : 0;
    const bob = moving ? Math.abs(Math.cos(phase)) * 0.075 : Math.sin(time * 2.5) * 0.015;

    // Toggle active 3D Blender weapon mesh (Bat -> Katana -> AK-47)
    // Every gun uses the rifle mesh; melee weapons map onto the bat / katana meshes.
    const mesh = p.weapon ? p.weapon.mesh : 'bat';
    if (parts.Weapon_Bat) parts.Weapon_Bat.visible = (mesh === 'bat');
    if (parts.Weapon_Katana) parts.Weapon_Katana.visible = (mesh === 'katana');
    if (parts.Weapon_AK47) parts.Weapon_AK47.visible = (mesh === 'rifle');

    if (parts.Pelvis) parts.Pelvis.position.y = 0.76 + bob;
    if (parts.LegL) parts.LegL.rotation.x = stride * 0.70;
    if (parts.LegR) parts.LegR.rotation.x = -stride * 0.70;

    if (p.weapon.kind === 'melee') {
      const swingProg = p.swingTimer > 0 ? (1 - p.swingTimer / Math.max(0.01, p.swingDuration)) : -1;
      if (swingProg >= 0) {
        const arcYaw = (-1.15 + swingProg * 2.35) * p.swingSide;
        if (parts.Torso) {
          parts.Torso.rotation.x = 0.22;
          parts.Torso.rotation.y = arcYaw * 0.52;
        }
        if (parts.GunMount) {
          parts.GunMount.position.set(p.swingSide * 0.08, 0.36, 0.30);
          parts.GunMount.rotation.set(0.45, arcYaw * 1.15, p.swingSide * 0.35);
        }
      } else {
        if (parts.Torso) {
          parts.Torso.rotation.x = 0.09;
          parts.Torso.rotation.y = stride * 0.08;
        }
        if (parts.GunMount) {
          parts.GunMount.position.set(-0.13, 0.34, 0.24);
          parts.GunMount.rotation.set(0, -0.35 + stride * 0.12, 0);
        }
      }
    } else {
      if (parts.Torso) {
        const recoilPitch = p.recoilTimer > 0 ? -0.14 : 0.09;
        parts.Torso.rotation.x = recoilPitch;
        parts.Torso.rotation.y = stride * 0.08;
      }

      if (parts.GunMount) {
        if (p.reloading) {
          const prog = 1 - Math.max(0, p.reloadTimer / Math.max(0.01, p.reloadDuration));
          const tilt = Math.sin(prog * Math.PI);
          parts.GunMount.rotation.set(0.25 * tilt, 0.32 * tilt, -0.55 * tilt);
          parts.GunMount.position.set(-0.10, 0.36, 0.20);
          if (parts.AK_MagPivot) {
            parts.AK_MagPivot.position.y = -0.06 - 0.24 * tilt;
          }
        } else {
          const kick = p.recoilTimer > 0 ? (p.recoilTimer / 0.085) : 0;
          parts.GunMount.rotation.set(0.18 * kick, 0, 0);
          parts.GunMount.position.set(-0.13, 0.34 + 0.03 * kick, 0.24 - 0.13 * kick);
          if (parts.AK_MagPivot) {
            parts.AK_MagPivot.position.y = -0.06;
          }
        }
      }
    }

    // 3D Melee Slash Arc FX
    if (this.slashMesh) {
      if (p.slashEffect) {
        const sl = p.slashEffect;
        const t = 1 - Math.max(0, sl.life / sl.maxLife);
        this.slashMesh.visible = true;
        this.slashMesh.position.set(px, 1.05, pz);
        this.slashMesh.rotation.set(-Math.PI * 0.5, 0, -sl.angle);
        const sc = (sl.range * SCALE) / 2.25;
        this.slashMesh.scale.set(sc * (0.85 + t * 0.22), sc * (0.85 + t * 0.22), 1);
        this.slashMesh.material.color.set(sl.edge);
        this.slashMesh.material.opacity = (1 - t) * 0.85;
      } else {
        this.slashMesh.visible = false;
      }
    }

    // Muzzle flash 3D + dynamic light
    if (p.muzzleTimer > 0) {
      const fx = Math.cos(p.aimAngle);
      const fz = Math.sin(p.aimAngle);
      const mx = px + fx * 1.18;
      const mz = pz + fz * 1.18;
      this.muzzleMesh.visible = true;
      this.muzzleMesh.position.set(mx, 1.12, mz);
      this.muzzleMesh.rotation.set(time * 30, time * 45, 0);
      const s = 0.85 + Math.random() * 0.55;
      this.muzzleMesh.scale.set(s, s, s * 1.6);
      this.muzzleMesh.material.color.setHex(p.buffs.piercing > 0 ? 0x22d3ee : 0xffcc44);

      this.muzzleLight.color.setHex(p.buffs.piercing > 0 ? 0x22d3ee : 0xff9f1c);
      this.muzzleLight.intensity = (this.quality && !this.quality.muzzleLight3d) ? 0 : 6.5;
      this.muzzleLight.position.set(mx, 1.3, mz);
    } else {
      this.muzzleMesh.visible = false;
      this.muzzleLight.intensity = 0;
    }

    // Dash ghosts
    for (let i = 0; i < this.ghostMeshes.length; i++) {
      const gm = this.ghostMeshes[i];
      if (i < p.ghosts.length) {
        const g = p.ghosts[i];
        gm.visible = true;
        gm.position.set(wx(g.x), 0.9, wz(g.y));
        gm.material.opacity = (g.life / g.maxLife) * 0.42;
      } else {
        gm.visible = false;
      }
    }
  }

  _syncEnemies(enemies, time) {
    const aliveIds = new Set();

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      aliveIds.add(e.id);
      let rec = this.enemyMap.get(e.id);
      if (!rec) {
        const tpl = this.templates[e.cfg.sheet];
        if (!tpl) continue;
        const rig = cloneRigInstance(tpl, true);
        // Models are already sculpted taller & broader in Blender; amplify slightly for towering presence over Vitto
        const s = (e.cfg.isBoss ? 1.18 : (e.type === 'titan' ? 1.14 : 1.10)) * e.drawScale * (e.cfg.tint && !e.elite ? 0.94 : 1);
        rig.root.scale.setScalar(s);
        if (e.cfg.tint) tintRig(rig, e.cfg.tint);
        attachGear(rig, e);
        if (this.quality && this.quality.shadows3d) {
          rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        }
        this.scene.add(rig.root);

        const shadow = new THREE.Mesh(
          new THREE.CircleGeometry(e.radius * SCALE * 1.25, 18),
          new THREE.MeshBasicMaterial({ color: 0x05070d, transparent: true, opacity: 0.44, depthWrite: false })
        );
        shadow.rotation.x = -Math.PI * 0.5;
        shadow.position.y = 0.042;
        this.scene.add(shadow);

        // Aura rings: boss teal, titan purple, elite gold, tinted crews in their colour
        let aura = null;
        if (e.cfg.isBoss || e.type === 'titan' || e.elite || e.cfg.tint) {
          aura = new THREE.Mesh(
            new THREE.RingGeometry(e.radius * SCALE * 1.18, e.radius * SCALE * 1.38, 32),
            new THREE.MeshBasicMaterial({
              color: e.elite ? 0xfacc15 : (e.cfg.isBoss ? 0x2dd4bf : (e.type === 'titan' ? 0xc084fc : new THREE.Color(e.cfg.tint))),
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          aura.rotation.x = -Math.PI * 0.5;
          aura.position.y = 0.05;
          this.scene.add(aura);
        }

        rec = { rig, shadow, aura, flashing: false };
        this.enemyMap.set(e.id, rec);
      }

      const ex = wx(e.x);
      const ez = wz(e.y);
      const { root, parts, mats } = rec.rig;
      root.position.set(ex, 0, ez);
      root.rotation.y = angleToYaw3D(e.angle);

      rec.shadow.position.set(ex, 0.042, ez);
      if (rec.aura) {
        rec.aura.position.set(ex, 0.05, ez);
        const pulse = 1 + Math.sin(time * 6) * 0.06;
        rec.aura.scale.setScalar(pulse);
      }

      if (rec.rig.gear) {
        const g = rec.rig.gear;
        if (g.fuse) {
          const armed = e.fuseTimer > 0;
          g.fuse.scale.setScalar(armed ? 1.4 + Math.random() * 0.8 : 1);
        }
        if (g.shield) g.shield.material.color.setHex(e.blockFlash > 0 ? 0xffffff : 0x94a3b8);
        if (g.cross) g.cross.rotation.y = time * 2.4;
      }

      // Hit-flash white emissive pulse
      const shouldFlash = e.hitFlashTimer > 0;
      if (shouldFlash !== rec.flashing) {
        setFlash(mats, shouldFlash);
        rec.flashing = shouldFlash;
      }

      // Procedural articulated animations on Blender rig nodes
      const phase = e.runPhase * (Math.PI * 0.5);
      const stride = Math.sin(phase);
      const stomp = Math.abs(Math.cos(phase)) * 0.08;
      const basePelvisY = e.cfg.isBoss ? 1.16 : (e.type === 'titan' ? 1.12 : (e.type === 'vip' ? 1.03 : 0.97));

      if (e.lungeState === 'windup') {
        if (parts.Pelvis) {
          parts.Pelvis.position.y = basePelvisY - 0.14;
          parts.Pelvis.rotation.set(0, 0, 0);
        }
        if (parts.Torso) parts.Torso.rotation.set(0.35, 0, 0);
        if (parts.ArmL) parts.ArmL.rotation.x = e.type === 'titan' ? 0.9 : -0.5;
        if (parts.ArmR) parts.ArmR.rotation.x = -0.5;
      } else if (e.attackTimer > 0 || e.lungeState === 'dash') {
        if (e.type === 'master' || e.type === 'samurai') {
          if (parts.Pelvis) {
            parts.Pelvis.position.y = basePelvisY + 0.24;
            parts.Pelvis.rotation.set(-0.35, 0.25, 0);
          }
          if (parts.LegR) parts.LegR.rotation.x = 1.65;
          if (parts.LegL) parts.LegL.rotation.x = -0.65;
          if (parts.ArmL) parts.ArmL.rotation.x = 0.9;
          if (parts.ArmR) parts.ArmR.rotation.x = -0.4;
        } else if (e.type === 'boss') {
          // Colossal Snorlax leaping Body Slam!
          if (parts.Pelvis) {
            parts.Pelvis.position.y = basePelvisY + 0.36;
            parts.Pelvis.rotation.set(0.55, 0, 0);
          }
          if (parts.ArmL) parts.ArmL.rotation.x = 1.3;
          if (parts.ArmR) parts.ArmR.rotation.x = 1.3;
        } else if (e.type === 'titan') {
          // Armored Titan Golden Gauntlet smash (left arm)!
          if (parts.Pelvis) {
            parts.Pelvis.position.y = basePelvisY;
            parts.Pelvis.rotation.set(0, 0, 0);
          }
          if (parts.Torso) parts.Torso.rotation.set(0.30, -0.42, 0);
          if (parts.ArmL) parts.ArmL.rotation.x = 1.68;
          if (parts.ArmR) parts.ArmR.rotation.x = -0.42;
        } else {
          if (parts.Pelvis) {
            parts.Pelvis.position.y = basePelvisY;
            parts.Pelvis.rotation.set(0, 0, 0);
          }
          if (parts.Torso) parts.Torso.rotation.set(0.32, 0.42, 0);
          if (parts.ArmR) parts.ArmR.rotation.x = 1.45;
          if (parts.ArmL) parts.ArmL.rotation.x = -0.45;
        }
      } else {
        // Heavy stomping charge cycle
        if (parts.Pelvis) {
          parts.Pelvis.position.y = basePelvisY + stomp;
          parts.Pelvis.rotation.set(0, 0, 0);
        }
        if (parts.Torso) parts.Torso.rotation.set(0.18, stride * 0.15, 0);
        if (parts.LegL) parts.LegL.rotation.x = stride * 0.68;
        if (parts.LegR) parts.LegR.rotation.x = -stride * 0.68;
        if (parts.ArmL) parts.ArmL.rotation.x = -stride * 0.6 + 0.22;
        if (parts.ArmR) parts.ArmR.rotation.x = stride * 0.6 + 0.22;
      }
    }

    // Remove meshes of KO'd enemies
    for (const [id, rec] of this.enemyMap.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(rec.rig.root);
        this.scene.remove(rec.shadow);
        if (rec.aura) this.scene.remove(rec.aura);
        this.enemyMap.delete(id);
      }
    }
  }

  _syncKOBodies(koBodies) {
    const active = new Set();
    for (let i = 0; i < koBodies.length; i++) {
      const b = koBodies[i];
      active.add(b);
      let rec = this.koMap.get(b);
      if (!rec) {
        const tpl = this.templates[b.sheet];
        if (!tpl) continue;
        const rig = cloneRigInstance(tpl, Boolean(b.tint));
        if (b.tint) tintRig(rig, b.tint);
        const s = b.sheet === 'bouncer_boss' ? 1.22 : 1.02;
        rig.root.scale.setScalar(s);
        if (this.quality && this.quality.shadows3d) {
          rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        }
        this.scene.add(rig.root);
        rec = { rig };
        this.koMap.set(b, rec);
      }
      const fade = Math.min(1, b.life / 0.5);
      rec.rig.root.position.set(wx(b.x), 0.22, wz(b.y));
      // Dramatic flat-on-back tumble!
      rec.rig.root.rotation.set(-Math.PI * 0.46, angleToYaw3D(b.angle) + b.spin * 0.5, 0);
      rec.rig.root.scale.setScalar((b.sheet === 'bouncer_boss' ? 1.22 : 1.02) * (0.4 + 0.6 * fade));
    }

    for (const [b, rec] of this.koMap.entries()) {
      if (!active.has(b)) {
        this.scene.remove(rec.rig.root);
        this.koMap.delete(b);
      }
    }
  }

  _syncPickups(pickups, time) {
    const active = new Set();
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      active.add(pk);
      let rec = this.pickupMap.get(pk);
      if (!rec) {
        const key = `pickup_${pk.type}`;
        const tpl = this.templates[key];
        const mesh = tpl ? tpl.clone(true) : buildProceduralPickupMesh(pk);
        mesh.scale.setScalar(tpl ? 1.3 : 1);
        this.scene.add(mesh);

        const glow = new THREE.Mesh(
          new THREE.CircleGeometry(0.72, 24),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(pk.cfg.color),
            transparent: true,
            opacity: 0.35,
            depthWrite: false,
          })
        );
        glow.rotation.x = -Math.PI * 0.5;
        glow.position.y = 0.045;
        this.scene.add(glow);

        rec = { mesh, glow };
        this.pickupMap.set(pk, rec);
      }

      const blink = pk.life < 3.0 && Math.floor(pk.life * 10) % 2 === 0;
      rec.mesh.visible = !blink;
      rec.glow.visible = !blink;

      const bob = Math.sin(time * 4.2 + pk.bobPhase) * 0.16;
      rec.mesh.position.set(wx(pk.x), 0.52 + bob, wz(pk.y));
      rec.mesh.rotation.y = time * 2.1 + pk.bobPhase;
      rec.glow.position.set(wx(pk.x), 0.045, wz(pk.y));
      rec.glow.scale.setScalar(0.88 + Math.sin(time * 5.2 + pk.bobPhase) * 0.14);
    }

    for (const [pk, rec] of this.pickupMap.entries()) {
      if (!active.has(pk)) {
        this.scene.remove(rec.mesh);
        this.scene.remove(rec.glow);
        this.pickupMap.delete(pk);
      }
    }
  }

  _syncFX(state) {
    // 1. Bullets
    let bi = 0;
    const bullets = state.bullets.items;
    for (let i = 0; i < bullets.length && bi < this.bulletMeshes.length; i++) {
      const b = bullets[i];
      if (!b.active) continue;
      const m = this.bulletMeshes[bi++];
      m.visible = true;
      m.position.set(wx(b.x), 1.08, wz(b.y));
      m.rotation.y = angleToYaw3D(b.angle);
      if (b.tracer === 'flame' || b.tracer === 'grenade') {
        if (m.geometry !== this._roundGeo) { m.userData.boxGeo = m.geometry; m.geometry = this._roundGeo; }
        m.material = this._bulletMats[b.tracer];
        const age = b.tracer === 'flame' ? 1 - Math.max(0, b.life / 0.3) : 0;
        m.scale.setScalar(b.tracer === 'flame' ? 1 + age * 2.2 : 0.9);
        if (b.tracer === 'flame') m.position.y = 0.95 + age * 0.4;
      } else {
        if (m.userData.boxGeo) { m.geometry = m.userData.boxGeo; m.userData.boxGeo = null; }
        m.material = this._bulletMats[b.tracer] || (b.pierce > 0
          ? this._bulletMats.cyan
          : (b.overdrive ? this._bulletMats.orange : this._bulletMats.gold));
        const big = b.tracer === 'cyan';
        m.scale.set(big ? 1.4 : 1.0, big ? 1.4 : 1.0, big ? 1.45 : 1.0);
      }
    }
    for (; bi < this.bulletMeshes.length; bi++) this.bulletMeshes[bi].visible = false;

    let ei = 0;
    if (state.enemyShots) {
      for (const b of state.enemyShots.items) {
        if (!b.active || ei >= this.enemyShotMeshes.length) continue;
        const m = this.enemyShotMeshes[ei++];
        m.visible = true;
        m.position.set(wx(b.x), 1.25, wz(b.y));
        m.rotation.set(b.spin, angleToYaw3D(b.angle), 0);
      }
    }
    for (; ei < this.enemyShotMeshes.length; ei++) this.enemyShotMeshes[ei].visible = false;

    // 2. Ejected brass shell casings
    let si = 0;
    const maxShells = Math.min(this.shellMeshes.length, this.quality ? this.quality.maxShells3d : 70);
    const shells = state.shells.items;
    for (let i = 0; i < shells.length && si < maxShells; i++) {
      const s = shells[i];
      if (!s.active) continue;
      const m = this.shellMeshes[si++];
      m.visible = true;
      m.position.set(wx(s.x), Math.max(0.05, s.z * SCALE * 1.4), wz(s.y));
      m.rotation.set(s.rot, s.rot * 0.7, 0);
    }
    for (; si < this.shellMeshes.length; si++) this.shellMeshes[si].visible = false;

    // 3. Sparks & Ground Shockwave Rings
    let pi = 0;
    let ri = 0;
    const maxParticles = Math.min(this.particleMeshes.length, this.quality ? this.quality.maxParticles3d : 160);
    const particles = state.particles.items;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      if (p.kind === 'ring') {
        if (ri >= this.ringMeshes.length) continue;
        const rm = this.ringMeshes[ri++];
        const t = 1 - p.life / p.maxLife;
        const r = (p.size + (p.vx - p.size) * (1 - Math.pow(1 - t, 2))) * SCALE;
        rm.visible = true;
        rm.position.set(wx(p.x), 0.08, wz(p.y));
        rm.scale.setScalar(Math.max(0.1, r));
        rm.material.color.set(p.color);
        rm.material.opacity = (1 - t) * 0.85;
      } else {
        if (pi >= maxParticles) continue;
        const pm = this.particleMeshes[pi++];
        const alpha = Math.max(0, p.life / p.maxLife);
        pm.visible = true;
        if (p.kind === 'debris') {
          const arcY = 0.14 + Math.sin(alpha * Math.PI) * 1.15;
          pm.position.set(wx(p.x), arcY, wz(p.y));
          pm.rotation.set(p.rot, p.rot * 0.72, p.rot * 0.45);
          const sc = (p.size / 3.8) * (0.45 + 0.55 * alpha);
          pm.scale.set(sc * 1.45, sc * 0.72, sc * 0.95);
        } else {
          pm.position.set(wx(p.x), 0.6 + alpha * 0.65, wz(p.y));
          pm.rotation.set(0, 0, 0);
          pm.scale.setScalar((p.size / 4.2) * (0.4 + 0.6 * alpha));
        }
        pm.material.color.set(p.color);
        pm.material.opacity = alpha;
      }
    }
    for (; pi < this.particleMeshes.length; pi++) this.particleMeshes[pi].visible = false;
    for (; ri < this.ringMeshes.length; ri++) this.ringMeshes[ri].visible = false;

    // 4. Telegraphed martial arts lunge strips
    let ti = 0;
    for (let i = 0; i < state.enemies.length && ti < this.telegraphMeshes.length; i++) {
      const e = state.enemies[i];
      if (e.lungeState !== 'windup') continue;
      const tm = this.telegraphMeshes[ti++];
      const progress = 1 - Math.max(0, e.lungeTimer / e.cfg.lungeWindup);
      const len = e.cfg.lungeSpeed * e.cfg.lungeDuration * SCALE;
      const width = (e.cfg.isBoss ? 1.45 : 0.85);
      const cx = wx(e.x) + e.lungeDirX * len * 0.5;
      const cz = wz(e.y) + e.lungeDirY * len * 0.5;
      tm.visible = true;
      tm.position.set(cx, 0.07, cz);
      tm.rotation.set(-Math.PI * 0.5, 0, -Math.atan2(e.lungeDirY, e.lungeDirX) + Math.PI * 0.5);
      tm.scale.set(width, len, 1);
      tm.material.color.setHex(e.cfg.isBoss ? 0x2dd4bf : (e.type === 'titan' ? 0xc084fc : 0xf43f5e));
      tm.material.opacity = 0.28 + progress * 0.55;
    }
    for (; ti < this.telegraphMeshes.length; ti++) this.telegraphMeshes[ti].visible = false;
  }

  _updateCamera(state, camera2d, dt, time) {
    const p = state.player;
    const px = wx(p.x);
    const pz = wz(p.y);

    if (state.mode === 'menu') {
      // Dramatic circling third-person attract camera around the boy + shades-wearing bouncers!
      const orbit = time * 0.38;
      const desiredPos = new THREE.Vector3(
        px + Math.cos(orbit) * 6.4,
        3.2 + Math.sin(time * 0.6) * 0.35,
        pz + Math.sin(orbit) * 6.4
      );
      const desiredLook = new THREE.Vector3(px, 1.15, pz);
      this.camPos.lerp(desiredPos, Math.min(1, dt * 6));
      this.camLook.lerp(desiredLook, Math.min(1, dt * 8));
    } else {
      // Action Third-Person Over-the-Shoulder Camera aligned to aim yaw!
      const yaw = p.aimAngle;
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      // Right vector = forward x up = (-fz, 0, fx)
      const rx = -fz;
      const rz = fx;

      const backDist = 4.35;
      const rightOffset = 0.92;
      const camHeight = 2.45;

      const desiredPos = new THREE.Vector3(
        px - fx * backDist + rx * rightOffset,
        camHeight,
        pz - fz * backDist + rz * rightOffset
      );

      // Keep camera safely inside outer walls
      const boundX = (WORLD.WIDTH * 0.5 - WORLD.BORDER - 20) * SCALE;
      const boundZ = (WORLD.HEIGHT * 0.5 - WORLD.BORDER - 20) * SCALE;
      desiredPos.x = Math.max(-boundX, Math.min(boundX, desiredPos.x));
      desiredPos.z = Math.max(-boundZ, Math.min(boundZ, desiredPos.z));

      const desiredLook = new THREE.Vector3(
        px + fx * 8.0 + rx * 0.24,
        1.32,
        pz + fz * 8.0 + rz * 0.24
      );

      const smoothPos = Math.min(1, dt * 11);
      const smoothLook = Math.min(1, dt * 16);
      this.camPos.lerp(desiredPos, smoothPos);
      this.camLook.lerp(desiredLook, smoothLook);
    }

    // Apply subtle 3D camera shake synced to gunfire & hits
    const shakeAmt = camera2d.shake * 0.012;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shakeAmt,
      this.camPos.y + (Math.random() - 0.5) * shakeAmt,
      this.camPos.z + (Math.random() - 0.5) * shakeAmt
    );
    this.camera.lookAt(this.camLook);

    // Keep real-time shadow camera centered smoothly around Vitto when HIGH quality is active
    if (this.keyLight && this.quality && this.quality.shadows3d) {
      this.keyLight.position.set(px + 12, 24, pz + 10);
      this.keyLight.target.position.set(px, 0, pz);
      this.keyLight.target.updateMatrixWorld();
    }
  }

  _drawHudOverlay(state, input) {
    const ctx = this.hudCtx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Projected 3D enemy health bars (damaged non-boss enemies)
    if (state.mode === 'playing') {
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.cfg.isBoss || e.hp >= e.maxHp) continue;
        this._tmpVec.set(wx(e.x), e.type === 'chef' || e.type === 'samurai' || e.type === 'titan' ? 3.0 : 2.65, wz(e.y)).project(this.camera);
        if (this._tmpVec.z > 1) continue;
        const sx = (this._tmpVec.x * 0.5 + 0.5) * this.width;
        const sy = (-this._tmpVec.y * 0.5 + 0.5) * this.height;
        if (sx < -40 || sx > this.width + 40 || sy < -20 || sy > this.height + 20) continue;

        const bw = 42;
        const bh = 5;
        ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
        ctx.fillRect(sx - bw * 0.5 - 1, sy - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.cfg.accent;
        ctx.fillRect(sx - bw * 0.5, sy, bw * Math.max(0, e.hp / e.maxHp), bh);
      }

      // 1b. Projected damaged breakable prop health bars
      for (let i = 0; i < this.world.obstacles.length; i++) {
        const ob = this.world.obstacles[i];
        if (!ob.destructible || ob.hp >= ob.maxHp) continue;
        this._tmpVec.set(wx(ob.x), 1.65, wz(ob.y)).project(this.camera);
        if (this._tmpVec.z > 1) continue;
        const sx = (this._tmpVec.x * 0.5 + 0.5) * this.width;
        const sy = (-this._tmpVec.y * 0.5 + 0.5) * this.height;
        if (sx < -40 || sx > this.width + 40 || sy < -20 || sy > this.height + 20) continue;
        const bw = 36;
        const bh = 4;
        ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
        ctx.fillRect(sx - bw * 0.5 - 1, sy - 1, bw + 2, bh + 2);
        ctx.fillStyle = ob.explosive ? '#ef4444' : '#f59e0b';
        ctx.fillRect(sx - bw * 0.5, sy, bw * Math.max(0, ob.hp / ob.maxHp), bh);
      }

      // 2. Projected floating score/pickup texts
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < state.texts.items.length; i++) {
        const t = state.texts.items[i];
        if (!t.active) continue;
        const lift = (1 - t.life / t.maxLife) * 1.1;
        this._tmpVec.set(wx(t.x), 1.9 + lift, wz(t.y)).project(this.camera);
        if (this._tmpVec.z > 1) continue;
        const sx = (this._tmpVec.x * 0.5 + 0.5) * this.width;
        const sy = (-this._tmpVec.y * 0.5 + 0.5) * this.height;
        ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.6);
        ctx.font = `900 ${t.size}px system-ui, -apple-system, sans-serif`;
        ctx.strokeStyle = 'rgba(8, 11, 20, 0.9)';
        ctx.lineWidth = 4;
        ctx.strokeText(t.text, sx, sy);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, sx, sy);
      }
      ctx.restore();

      // 2b. Comic-book KO starbursts, Pickup pop clouds & Breakable smashes!
      if (state.comics) {
        for (let i = 0; i < state.comics.items.length; i++) {
          const fx = state.comics.items[i];
          if (!fx.active) continue;
          const lift = (1 - fx.life / fx.maxLife) * 1.25;
          const baseY = fx.kind === 'pickup' ? 2.15 : (fx.kind === 'break' ? 1.55 : 2.35);
          this._tmpVec.set(wx(fx.x), baseY + lift, wz(fx.y)).project(this.camera);
          if (this._tmpVec.z > 1) continue;
          const sx = (this._tmpVec.x * 0.5 + 0.5) * this.width;
          const sy = (-this._tmpVec.y * 0.5 + 0.5) * this.height;
          if (sx < -120 || sx > this.width + 120 || sy < -120 || sy > this.height + 120) continue;
          drawComicBurst(ctx, fx, sx, sy, 0.94);
        }
      }

      // 3. Dynamic TPS Crosshair Reticle at screen center
      this._drawCrosshair(ctx, state.player);

      // 4. Radar / Off-screen threat arrows (especially when bouncers flank from behind in 3D!)
      this._drawThreatArrows(ctx, state);
      if (state.ammoTarget) this._drawAmmoCompass(ctx, state);

      // 5. Damage vignette
      if (state.player.hitFlashTimer > 0) {
        const intensity = state.player.hitFlashTimer / 0.22;
        const grad = ctx.createRadialGradient(
          this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.28,
          this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.72
        );
        grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
        grad.addColorStop(1, `rgba(220, 38, 38, ${0.46 * intensity})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // 6. Floating touch joysticks
      this._drawTouchJoysticks(ctx, input);
    }
  }

  _drawCrosshair(ctx, p) {
    const cx = this.width * 0.5;
    const cy = this.height * 0.48;
    const gap = 8 + (p.spread - ((p.weapon && p.weapon.baseSpread) || 0.045)) * 110;
    const color = p.reloading ? '#38bdf8' : (p.buffs.piercing > 0 ? '#22d3ee' : (p.buffs.overdrive > 0 ? '#ff9f1c' : '#ffffff'));

    ctx.save();
    ctx.strokeStyle = 'rgba(8, 11, 20, 0.78)';
    ctx.lineWidth = 4;
    this._strokeCrosshairLines(ctx, cx, cy, gap, 8);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    this._strokeCrosshairLines(ctx, cx, cy, gap, 8);

    // Center dot
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fill();

    // Reload progress ring around crosshair
    if (p.reloading) {
      const prog = 1 - Math.max(0, p.reloadTimer / Math.max(0.01, p.reloadDuration));
      ctx.beginPath();
      ctx.arc(cx, cy, 22, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  _strokeCrosshairLines(ctx, cx, cy, gap, len) {
    ctx.beginPath();
    ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap, cy);
    ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + len, cy);
    ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
    ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + len);
    ctx.stroke();
  }

  /** Arrow around the crosshair pointing at the nearest ammo box or gun case. */
  _drawAmmoCompass(ctx, state) {
    const p = state.player;
    const pk = state.ammoTarget;
    const dx = pk.x - p.x;
    const dy = pk.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < 140) return;
    const fx = Math.cos(p.aimAngle);
    const fz = Math.sin(p.aimAngle);
    const fwdDot = (dx * fx + dy * fz) / dist;
    const rightDot = (dx * -fz + dy * fx) / dist;
    const screenAng = Math.atan2(-fwdDot, rightDot);
    const ringR = Math.min(this.width, this.height) * 0.34;
    const cx = this.width * 0.5 + Math.cos(screenAng) * ringR;
    const cy = this.height * 0.48 + Math.sin(screenAng) * ringR;
    const col = pk.type === 'weapon' ? '#38bdf8' : '#facc15';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(10, 14, 24, 0.75)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(dist / 40)}m`, 0, 0);
    ctx.rotate(screenAng);
    ctx.beginPath();
    ctx.moveTo(27, 0);
    ctx.lineTo(19, -6);
    ctx.lineTo(19, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawThreatArrows(ctx, state) {
    const p = state.player;
    const cx = this.width * 0.5;
    const cy = this.height * 0.48;
    const ringR = Math.min(this.width, this.height) * 0.27;
    const fx = Math.cos(p.aimAngle);
    const fz = Math.sin(p.aimAngle);
    const rx = -fz;
    const rz = fx;

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (!e.cfg.isBoss && dist > 460) continue;

      // Relative angle in player's camera frame (dot with forward & right)
      const fwdDot = (dx * fx + dy * fz) / (dist || 1);
      if (fwdDot > 0.55 && !e.cfg.isBoss) continue; // Already clearly in front
      const rightDot = (dx * rx + dy * rz) / (dist || 1);
      const screenAng = Math.atan2(-fwdDot, rightDot);

      const ax = cx + Math.cos(screenAng) * ringR;
      const ay = cy + Math.sin(screenAng) * ringR;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(screenAng);
      ctx.fillStyle = e.cfg.isBoss ? '#f59e0b' : 'rgba(244, 63, 94, 0.82)';
      const s = e.cfg.isBoss ? 11 : 7;
      ctx.beginPath();
      ctx.moveTo(s, 0);
      ctx.lineTo(-s * 0.8, -s * 0.65);
      ctx.lineTo(-s * 0.8, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawTouchJoysticks(ctx, input) {
    const drawJoy = (joy, color) => {
      if (joy.id === null) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(joy.originX, joy.originY, input.maxJoyRadius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(joy.x, joy.y, 24, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    };
    drawJoy(input.leftJoy, 'rgba(56, 189, 248, 0.75)');
    drawJoy(input.rightJoy, 'rgba(251, 146, 60, 0.80)');
  }

  draw(state, camera2d, input, time, dt) {
    if (!this.loaded) return;
    if (this.floorTexture && this.floorVersion !== this.world.groundVersion) {
      this.floorTexture.needsUpdate = true;
      this.floorVersion = this.world.groundVersion;
    }
    this._syncObstacles();
    this._animatePlayerRig(state.player, time);
    this._syncEnemies(state.enemies, time);
    this._syncKOBodies(state.koBodies);
    this._syncPickups(state.pickups, time);
    this._syncFX(state);
    this._updateCamera(state, camera2d, dt, time);

    this.renderer.render(this.scene, this.camera);
    this._drawHudOverlay(state, input);
  }
}
