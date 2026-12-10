/*
 * GRIMM: Cenere e Briciole · 2.5D / 3D Three.js + Blender GLB Renderer
 * -------------------------------------------------------------------
 * Renders the Black Forest, Blender-exported .glb characters & props,
 * dynamic shadows, lantern lighting, 3D combat VFX, and snow/ash particles.
 */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';

const MODEL_KEYS = [
  'player', 'hound', 'puppet', 'crow', 'wolf',
  'tree', 'lantern', 'hut', 'fern', 'stone', 'briar',
  'weapon_axe', 'weapon_shears', 'weapon_bell',
  'witch', 'cinder', 'woodcutter', 'brazier'
];

const MODEL_SCALES = {
  player: 34,
  hound: 34,
  puppet: 32,
  crow: 32,
  wolf: 54,
  lantern: 52,
  hut: 108,
  witch: 44,
  cinder: 30,
  woodcutter: 36,
  brazier: 42
};

class Grimm3DRenderer {
  constructor() {
    this.canvas = document.getElementById('gameCanvas3d');
    this.ready = false;
    this.loading = false;
    this.failed = false;
    this.mode = '2.5d'; // '2.5d' | '3d'

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.loader = new GLTFLoader();
    this.templates = {};
    this.animations = {};
    this.mixers = {};
    this.lastRenderTime = 0;

    this.worldGroup = null;
    this.staticBuilt = false;
    this.fogGateMesh = null;
    this.fogGate2Mesh = null;
    this.crumbsMesh = null;
    this.lanternLight = null;
    this.playerLight = null;
    this.bossRimLight = null;
    this.moonLight = null;

    this.playerNode = null;
    this.playerWeaponHolder = null;
    this.equippedWeaponId = null;
    this.playerSlash = null;
    this.playerParry = null;
    this.lockRing = null;

    this.enemyNodes = new Map();
    this.bossNode = null;
    this.witchNode = null;
    this.projectileMeshes = [];
    this.shockwaveMeshes = [];
    this.afterimageMeshes = [];
    this.bloodstainMeshes = [];
    this.burstMeshes = [];
    this.treeNodes = [];
    this.shardMeshes = [];
    this.crateMeshes = [];
    this.ventMeshes = [];
    this.shortcutGateMesh = null;
    this.returnGateMesh = null;
    this.snowPoints = null;
    this.highQuality = true;

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitVec = new THREE.Vector3();
    this._ndc = new THREE.Vector2();
    this._projVec = new THREE.Vector3();
  }

  init() {
    if (this.scene || !this.canvas) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.45;
      if ('outputColorSpace' in this.renderer) {
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b0e10);
      this.scene.fog = new THREE.FogExp2(0x0c1012, 0.00042);

      this.camera = new THREE.PerspectiveCamera(
        38,
        window.innerWidth / Math.max(1, window.innerHeight),
        10,
        3500
      );

      this._setupLights();
      this._setupGround();
      this._setupSnow();
      this._setupPlayerVFX();
      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);

      this.loadModels();
    } catch (err) {
      console.warn('Grimm3D init failed:', err);
      this.failed = true;
    }
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0x6e85ad, 0x1e1a20, 1.15);
    this.scene.add(hemi);

    this.moonLight = new THREE.DirectionalLight(0xb2c9f7, 1.85);
    this.moonLight.position.set(220, 460, 260);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 50;
    this.moonLight.shadow.camera.far = 1400;
    const d = 520;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0008;
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);

    this.playerLight = new THREE.PointLight(0xffd699, 1.3, 260, 0);
    this.playerLight.position.set(0, 65, 920);
    this.scene.add(this.playerLight);

    this.bossRimLight = new THREE.PointLight(0xc92a34, 0.0, 520, 0);
    this.bossRimLight.position.set(0, 160, -640);
    this.scene.add(this.bossRimLight);
  }

  _setupGround() {
    // Base forest floor
    const floorGeo = new THREE.PlaneGeometry(2400, 3200, 32, 32);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x162019,
      roughness: 0.94,
      metalness: 0.04
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, 0, 100);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Lantern clearing
    const clearingGeo = new THREE.CircleGeometry(310, 48);
    clearingGeo.rotateX(-Math.PI / 2);
    const clearingMat = new THREE.MeshStandardMaterial({
      color: 0x1d2b20,
      roughness: 0.9
    });
    const clearing = new THREE.Mesh(clearingGeo, clearingMat);
    clearing.position.set(0, 0.4, 920);
    clearing.receiveShadow = true;
    this.scene.add(clearing);

    // Golden ritual ring around Lantern
    const ringGeo = new THREE.RingGeometry(66, 72, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc9a24b,
      transparent: true,
      opacity: 0.42
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0.9, 860);
    this.scene.add(ring);

    // Sinuous forest path (north-south)
    const pathPts = [];
    for (let y = 920; y >= -250; y -= 45) {
      pathPts.push(new THREE.Vector3(Math.sin(y * 0.01) * 40, 0.5, y));
    }
    const curve = new THREE.CatmullRomCurve3(pathPts);
    const pathGeo = new THREE.TubeGeometry(curve, 48, 34, 6, false);
    pathGeo.scale(1, 0.03, 1);
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0x332f28,
      roughness: 0.95
    });
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.receiveShadow = true;
    this.scene.add(pathMesh);

    // Boss Arena floor & crimson boundary
    const arenaGeo = new THREE.CircleGeometry(370, 56);
    arenaGeo.rotateX(-Math.PI / 2);
    const arenaMat = new THREE.MeshStandardMaterial({
      color: 0x1e1820,
      roughness: 0.92
    });
    const arena = new THREE.Mesh(arenaGeo, arenaMat);
    arena.position.set(0, 0.5, -640);
    arena.receiveShadow = true;
    this.scene.add(arena);

    const arenaRingGeo = new THREE.RingGeometry(364, 372, 56);
    arenaRingGeo.rotateX(-Math.PI / 2);
    const arenaRingMat = new THREE.MeshBasicMaterial({
      color: 0xa81c24,
      transparent: true,
      opacity: 0.35
    });
    const arenaRing = new THREE.Mesh(arenaRingGeo, arenaRingMat);
    arenaRing.position.set(0, 1.0, -640);
    this.scene.add(arenaRing);

    // Biome 2: Furnace Stone Corridor & Witch Arena
    const fCorridorGeo = new THREE.PlaneGeometry(350, 760);
    fCorridorGeo.rotateX(-Math.PI / 2);
    const fCorridorMat = new THREE.MeshStandardMaterial({ color: 0x201818, roughness: 0.9 });
    const fCorridor = new THREE.Mesh(fCorridorGeo, fCorridorMat);
    fCorridor.position.set(0, 0.45, -1380);
    fCorridor.receiveShadow = true;
    this.scene.add(fCorridor);

    const fArenaGeo = new THREE.CircleGeometry(370, 56);
    fArenaGeo.rotateX(-Math.PI / 2);
    const fArenaMat = new THREE.MeshStandardMaterial({ color: 0x221414, roughness: 0.88 });
    const fArena = new THREE.Mesh(fArenaGeo, fArenaMat);
    fArena.position.set(0, 0.5, -2120);
    fArena.receiveShadow = true;
    this.scene.add(fArena);

    const fRingGeo = new THREE.RingGeometry(364, 372, 56);
    fRingGeo.rotateX(-Math.PI / 2);
    const fRingMat = new THREE.MeshBasicMaterial({ color: 0xff6a28, transparent: true, opacity: 0.45 });
    const fRing = new THREE.Mesh(fRingGeo, fRingMat);
    fRing.position.set(0, 1.0, -2120);
    this.scene.add(fRing);
  }

  _setupSnow() {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1100;
      pos[i * 3 + 1] = Math.random() * 260 + 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 1100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe8dec8,
      size: 3.2,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this.snowPoints = new THREE.Points(geo, mat);
    this.scene.add(this.snowPoints);
  }

  _setupPlayerVFX() {
    // Slash arc
    const slashGeo = new THREE.RingGeometry(28, 48, 24, 1, -1.1, 2.2);
    slashGeo.rotateX(-Math.PI / 2);
    const slashMat = new THREE.MeshBasicMaterial({
      color: 0xe8dec8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    this.playerSlash = new THREE.Mesh(slashGeo, slashMat);
    this.playerSlash.position.y = 28;
    this.playerSlash.visible = false;
    this.scene.add(this.playerSlash);

    // Parry arc
    const parryGeo = new THREE.RingGeometry(20, 26, 20, 1, -0.9, 1.8);
    parryGeo.rotateX(-Math.PI / 2);
    const parryMat = new THREE.MeshBasicMaterial({
      color: 0xf0c869,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    this.playerParry = new THREE.Mesh(parryGeo, parryMat);
    this.playerParry.position.y = 30;
    this.playerParry.visible = false;
    this.scene.add(this.playerParry);

    // Lock-on reticle ring
    const lockGeo = new THREE.RingGeometry(24, 29, 32);
    lockGeo.rotateX(-Math.PI / 2);
    const lockMat = new THREE.MeshBasicMaterial({
      color: 0xf0c869,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false
    });
    this.lockRing = new THREE.Mesh(lockGeo, lockMat);
    this.lockRing.position.y = 2.5;
    this.lockRing.visible = false;
    this.scene.add(this.lockRing);
  }

  loadModels() {
    if (this.loading || this.ready) return;
    this.loading = true;
    Promise.all(
      MODEL_KEYS.map(
        (key) =>
          new Promise((resolve) => {
            this.loader.load(
              `assets/models/${key}.glb`,
              (gltf) => {
                const root = gltf.scene;
                root.traverse((obj) => {
                  if (obj.isMesh) {
                    obj.castShadow = true;
                    obj.receiveShadow = true;
                  }
                });
                this.templates[key] = root;
                this.animations[key] = gltf.animations || [];
                resolve();
              },
              undefined,
              (err) => {
                console.warn(`Failed to load ${key}.glb`, err);
                resolve();
              }
            );
          })
      )
    ).then(() => {
      this.loading = false;
      this.ready = Object.keys(this.templates).length > 0;
    });
  }

  _cloneModel(key, scale) {
    const tpl = this.templates[key];
    if (!tpl) {
      const g = new THREE.Mesh(
        new THREE.CylinderGeometry(10, 12, 32, 12),
        new THREE.MeshStandardMaterial({ color: 0x8a1620 })
      );
      g.position.y = 16;
      g.castShadow = true;
      return g;
    }
    const clone = tpl.clone(true);
    // Clone materials per dynamic instance so hit-flash doesn't affect siblings
    clone.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material = obj.material.clone();
        if (obj.material.emissive) {
          obj.userData.baseEmissive = obj.material.emissive.clone();
          obj.userData.baseEmissiveIntensity = obj.material.emissiveIntensity ?? 1;
        }
      }
    });
    if (scale) clone.scale.setScalar(scale);
    return clone;
  }

  _buildStaticWorld(state) {
    if (!this.ready || this.staticBuilt) return;
    this.staticBuilt = true;

    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    // Trees
    this.treeNodes = [];
    for (const t of state.trees) {
      const mesh = this._cloneModel('tree', t.r * 2.15);
      mesh.position.set(t.x, 0, t.y);
      mesh.rotation.y = (t.x * 0.17 + t.y * 0.31) % (Math.PI * 2);
      mesh.userData.tx = t.x;
      mesh.userData.tz = t.y;
      this.worldGroup.add(mesh);
      this.treeNodes.push(mesh);
    }

    // Floor decor (ferns, stones, briars)
    for (const d of state.decor) {
      const key = d.type === 'stone' ? 'stone' : d.type === 'briar' ? 'briar' : 'fern';
      const mesh = this._cloneModel(key, d.size * 1.45);
      mesh.position.set(d.x, 0, d.y);
      mesh.rotation.y = ((d.x + d.y) * 0.23) % (Math.PI * 2);
      this.worldGroup.add(mesh);
    }

    // Lantern of Ash
    const lantern = this._cloneModel('lantern', MODEL_SCALES.lantern);
    lantern.position.set(state.lanternPos.x, 0, state.lanternPos.y);
    this.worldGroup.add(lantern);

    this.lanternLight = new THREE.PointLight(0xffb45a, 2.5, 340, 0);
    this.lanternLight.position.set(state.lanternPos.x, 78, state.lanternPos.y);
    this.lanternLight.castShadow = false;
    this.worldGroup.add(this.lanternLight);

    // Gingerbread Hut
    const hut = this._cloneModel('hut', MODEL_SCALES.hut);
    hut.position.set(state.hutPos.x, 0, state.hutPos.y);
    this.worldGroup.add(hut);

    const hutLight = new THREE.PointLight(0xffa042, 2.2, 340, 0);
    hutLight.position.set(state.hutPos.x, 60, state.hutPos.y + 115);
    this.worldGroup.add(hutLight);

    // Blind Woodcutter NPC beside Lantern
    if (state.woodcutterPos) {
      const npc = this._cloneModel('woodcutter', MODEL_SCALES.woodcutter);
      npc.position.set(state.woodcutterPos.x, 0, state.woodcutterPos.y);
      npc.rotation.y = -0.3;
      this.worldGroup.add(npc);
    }

    // Furnace Braziers along Biome 2 corridor
    for (let bz = -1180; bz >= -1660; bz -= 240) {
      for (const side of [-1, 1]) {
        const br = this._cloneModel('brazier', MODEL_SCALES.brazier);
        br.position.set(side * 145, 0, bz);
        this.worldGroup.add(br);
      }
      const bLight = new THREE.PointLight(0xff6622, 2.0, 280, 0);
      bLight.position.set(0, 55, bz);
      this.worldGroup.add(bLight);
    }

    // Fog Gate 1 (Wolf)
    const fgGeo = new THREE.PlaneGeometry(state.fogGate.width, 130, 12, 4);
    const fgMat = new THREE.MeshBasicMaterial({
      color: 0xe2dbd0,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.fogGateMesh = new THREE.Mesh(fgGeo, fgMat);
    this.fogGateMesh.position.set(state.fogGate.x, 65, state.fogGate.y);
    this.worldGroup.add(this.fogGateMesh);

    // Fog Gate 2 (Witch)
    const fg2Mat = new THREE.MeshBasicMaterial({
      color: 0xff8844,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.fogGate2Mesh = new THREE.Mesh(fgGeo, fg2Mat);
    this.fogGate2Mesh.position.set(0, 65, -1750);
    this.worldGroup.add(this.fogGate2Mesh);

    // Dropped Crumbs soul-stain
    const cGeo = new THREE.OctahedronGeometry(11, 0);
    const cMat = new THREE.MeshStandardMaterial({
      color: 0xf0d58c,
      emissive: 0xffb45a,
      emissiveIntensity: 2.2,
      roughness: 0.2
    });
    this.crumbsMesh = new THREE.Mesh(cGeo, cMat);
    this.crumbsMesh.visible = false;
    this.worldGroup.add(this.crumbsMesh);

    // Shortcut Waystones (Furnace <-> Clearing)
    const gateGeo = new THREE.TorusGeometry(22, 3.5, 8, 20, Math.PI);
    const gateMat = new THREE.MeshStandardMaterial({ color: 0xc9a24b, emissive: 0x5c4212, emissiveIntensity: 0.8, roughness: 0.35 });
    this.shortcutGateMesh = new THREE.Mesh(gateGeo, gateMat);
    if (state.shortcutPos) {
      this.shortcutGateMesh.position.set(state.shortcutPos.x, 12, state.shortcutPos.y);
      this.worldGroup.add(this.shortcutGateMesh);
    }
    this.returnGateMesh = new THREE.Mesh(gateGeo, gateMat.clone());
    if (state.returnPos) {
      this.returnGateMesh.position.set(state.returnPos.x, 12, state.returnPos.y);
      this.worldGroup.add(this.returnGateMesh);
    }

    // Player
    this.playerNode = new THREE.Group();
    const pModel = this._cloneModel('player', MODEL_SCALES.player);
    // Hide baked default axe so we can swap weapons dynamically
    pModel.traverse((obj) => {
      if (obj.isMesh && obj.name && obj.name.indexOf('axe') >= 0) {
        obj.visible = false;
      }
    });
    this.playerWeaponHolder = new THREE.Group();
    this.playerWeaponHolder.position.set(0.26, 0.78, 0.04);
    pModel.add(this.playerWeaponHolder);
    this.equippedWeaponId = null;
    this.playerNode.add(pModel);
    this.playerNode.userData.model = pModel;
    this.worldGroup.add(this.playerNode);
    this._initMixer('player', pModel);
  }

  _initMixer(key, model) {
    const clips = this.animations[key];
    if (!clips || !clips.length) return;
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const clip of clips) {
      actions[clip.name] = mixer.clipAction(clip);
    }
    this.mixers[key] = { mixer, actions, current: null };
  }

  _playClip(key, name) {
    const entry = this.mixers[key];
    if (!entry || !entry.actions[name] || entry.current === name) return;
    const next = entry.actions[name];
    if (entry.current && entry.actions[entry.current]) {
      entry.actions[entry.current].fadeOut(0.12);
    }
    next.reset().fadeIn(0.12).play();
    entry.current = name;
  }

  _setFlash(node, flashing, tintHex = 0xffffff) {
    node.traverse((obj) => {
      if (!obj.isMesh || !obj.material || !obj.material.emissive) return;
      if (flashing) {
        obj.material.emissive.setHex(tintHex);
        obj.material.emissiveIntensity = 1.6;
      } else if (obj.userData.baseEmissive) {
        obj.material.emissive.copy(obj.userData.baseEmissive);
        obj.material.emissiveIntensity = obj.userData.baseEmissiveIntensity ?? 1;
      }
    });
  }

  _syncDynamic(state) {
    const t = state.time;

    // Lantern flicker
    if (this.lanternLight) {
      this.lanternLight.intensity = 2.6 + Math.sin(t * 9) * 0.35 + Math.cos(t * 15) * 0.15;
    }

    // Fog gate
    if (this.fogGateMesh) {
      this.fogGateMesh.visible = !state.bossDefeated;
      if (this.fogGateMesh.visible) {
        this.fogGateMesh.material.opacity = 0.28 + Math.sin(t * 3.2) * 0.08;
      }
    }
    if (this.fogGate2Mesh) {
      this.fogGate2Mesh.visible = !!state.bossDefeated && !state.witchDefeated;
      if (this.fogGate2Mesh.visible) {
        this.fogGate2Mesh.material.opacity = 0.28 + Math.sin(t * 3.6) * 0.1;
      }
    }

    // Dropped crumbs
    if (this.crumbsMesh) {
      if (state.droppedCrumbs) {
        this.crumbsMesh.visible = true;
        this.crumbsMesh.position.set(
          state.droppedCrumbs.x,
          20 + Math.sin(t * 4) * 6,
          state.droppedCrumbs.y
        );
        this.crumbsMesh.rotation.y = t * 2.2;
      } else {
        this.crumbsMesh.visible = false;
      }
    }

    // Player
    const p = state.player;
    if (this.playerNode) {
      this.playerNode.visible = p.state !== 'dead';
      this.playerNode.position.set(p.x, 0, p.y);
      this.playerNode.rotation.y = -p.angle;

      const model = this.playerNode.userData.model;
      const speed = Math.hypot(p.vx || 0, p.vy || 0);
      if (p.state === 'dodge') {
        this._playClip('player', 'dodge');
      } else if (p.state === 'attack' || p.state === 'heavy') {
        this._playClip('player', 'attack');
      } else if (speed > 10) {
        this._playClip('player', 'walk');
      } else {
        this._playClip('player', 'idle');
      }
      if (!this.mixers.player) {
        if (p.state === 'dodge') {
          model.rotation.z = -t * 18;
          model.position.y = 14;
        } else {
          model.rotation.z = speed > 10 ? -0.08 : 0;
          model.position.y = speed > 10 ? Math.abs(Math.sin(t * 15)) * 4.5 : Math.sin(t * 2.4) * 1.0;
        }
      }

      const blink = p.invulnTimer > 0 && Math.floor(t * 25) % 2 === 0;
      this._setFlash(model, blink, 0x882222);

      // Equip weapon model if changed
      const wId = p.weapon || 'axe';
      if (this.playerWeaponHolder && this.equippedWeaponId !== wId) {
        this.equippedWeaponId = wId;
        while (this.playerWeaponHolder.children.length > 0) {
          this.playerWeaponHolder.remove(this.playerWeaponHolder.children[0]);
        }
        const wKey = 'weapon_' + wId;
        if (this.templates[wKey]) {
          this.playerWeaponHolder.add(this._cloneModel(wKey, 1));
        }
      }
      if (this.playerWeaponHolder) {
        if (p.state === 'attack' || p.state === 'heavy') {
          const dir = p.comboStep === 1 ? -1 : 1;
          this.playerWeaponHolder.rotation.y = dir * 0.9;
        } else {
          this.playerWeaponHolder.rotation.y = 0;
        }
      }

      this.playerLight.position.set(p.x, 65, p.y);
    }

    // Tree occlusion fade in 3D Profonda mode
    const doFade = this.mode === '3d';
    for (const tm of this.treeNodes) {
      const inFront = doFade && tm.userData.tz > p.y + 18 && tm.userData.tz < p.y + 280 && Math.abs(tm.userData.tx - p.x) < 110;
      const targetOp = inFront ? 0.28 : 1.0;
      tm.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (targetOp < 1.0) {
          obj.material.transparent = true;
          obj.material.opacity = targetOp;
        } else if (obj.material.transparent) {
          obj.material.transparent = false;
          obj.material.opacity = 1.0;
        }
      });
    }

    // Shortcut waystone glow
    if (this.shortcutGateMesh) {
      this.shortcutGateMesh.material.emissiveIntensity = state.shortcutOpen ? 1.8 : 0.25;
    }
    if (this.returnGateMesh) {
      this.returnGateMesh.visible = !!state.shortcutOpen;
    }

    // Honey Shards
    this._syncPool(
      this.shardMeshes,
      (state.honeyShards || []).filter((s) => !s.collected),
      () => new THREE.Mesh(
        new THREE.OctahedronGeometry(10, 0),
        new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffa020, emissiveIntensity: 2.0, roughness: 0.2 })
      ),
      (mesh, s) => {
        mesh.position.set(s.x, 18 + Math.sin(t * 3.5 + s.x) * 5, s.y);
        mesh.rotation.y = t * 2.4;
      }
    );

    // Destructible Crates
    this._syncPool(
      this.crateMeshes,
      (state.destructibles || []).filter((c) => !c.broken),
      () => new THREE.Mesh(
        new THREE.BoxGeometry(26, 24, 26),
        new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 })
      ),
      (mesh, c) => {
        mesh.position.set(c.x, 12, c.y);
      }
    );

    // Ember Vents
    this._syncPool(
      this.ventMeshes,
      state.emberVents || [],
      () => {
        const g = new THREE.CylinderGeometry(28, 32, 3, 16);
        return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2a1814, emissive: 0xff4410, emissiveIntensity: 0.4 }));
      },
      (mesh, v) => {
        mesh.position.set(v.x, 1.5, v.y);
        const active = v.phase === 'erupt';
        const warn = v.phase === 'warn';
        mesh.material.emissiveIntensity = active ? 3.5 : (warn ? 1.6 : 0.35);
      }
    );

    // Lock-on target reticle
    if (this.lockRing) {
      if (state.lockedTarget && state.lockedTarget.state !== 'dead') {
        this.lockRing.visible = true;
        this.lockRing.position.set(state.lockedTarget.x, 2.5, state.lockedTarget.y);
        const s = (state.lockedTarget.radius / 18) * (1 + Math.sin(t * 6) * 0.08);
        this.lockRing.scale.setScalar(Math.max(0.8, s));
        this.lockRing.rotation.y = t * 1.8;
      } else {
        this.lockRing.visible = false;
      }
    }

    // Player slash & parry VFX
    if (this.playerSlash) {
      if (p.state === 'attack' || p.state === 'heavy') {
        this.playerSlash.visible = true;
        this.playerSlash.position.set(p.x, 26, p.y);
        this.playerSlash.rotation.y = -p.angle;
        const heavy = p.state === 'heavy';
        this.playerSlash.scale.setScalar(heavy ? 1.25 : 0.96);
        this.playerSlash.material.color.setHex(p.emberBuff > 0 ? 0xff7b2e : (heavy ? 0xf0c869 : 0xe8dec8));
      } else {
        this.playerSlash.visible = false;
      }
    }
    if (this.playerParry) {
      if (p.state === 'parry') {
        this.playerParry.visible = true;
        this.playerParry.position.set(p.x, 28, p.y);
        this.playerParry.rotation.y = -p.angle;
        this.playerParry.material.color.setHex(p.parryWindow > 0 ? 0xffe599 : 0xc9a24b);
      } else {
        this.playerParry.visible = false;
      }
    }

    // Enemies
    const activeIds = new Set();
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.state === 'dead') continue;
      activeIds.add(e);
      let node = this.enemyNodes.get(e);
      if (!node) {
        node = new THREE.Group();
        const m = this._cloneModel(e.type, MODEL_SCALES[e.type] || 32);
        node.add(m);
        node.userData.model = m;
        // Ground windup ring
        const rGeo = new THREE.RingGeometry(e.radius + 3, e.radius + 7, 24);
        rGeo.rotateX(-Math.PI / 2);
        const rMat = new THREE.MeshBasicMaterial({
          color: 0xe64952,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.position.y = 1.5;
        ring.visible = false;
        node.add(ring);
        node.userData.ring = ring;
        this.worldGroup.add(node);
        this.enemyNodes.set(e, node);
      }
      node.visible = true;
      node.position.set(e.x, 0, e.y);
      node.rotation.y = -e.angle;
      node.userData.ring.visible = e.state === 'windup';

      const m = node.userData.model;
      if (e.type === 'crow') {
        m.position.y = 6 + Math.sin(t * 6 + i) * 5;
      } else if (e.type === 'puppet') {
        m.rotation.x = Math.sin(t * 5 + i) * 0.08;
      } else {
        m.position.y = Math.abs(Math.sin(t * 8 + i)) * 2.5;
      }
      this._setFlash(m, e.flashTimer > 0, 0xffffff);
    }
    for (const [e, node] of this.enemyNodes.entries()) {
      if (!activeIds.has(e)) {
        node.visible = false;
      }
    }

    // Boss (Grande Lupo Nero)
    const b = state.boss;
    if (b && b.state !== 'dead') {
      if (!this.bossNode) {
        this.bossNode = new THREE.Group();
        const bm = this._cloneModel('wolf', MODEL_SCALES.wolf);
        this.bossNode.add(bm);
        this.bossNode.userData.model = bm;

        const rGeo = new THREE.RingGeometry(b.radius + 4, b.radius + 11, 32);
        rGeo.rotateX(-Math.PI / 2);
        const rMat = new THREE.MeshBasicMaterial({
          color: 0xe64952,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.position.y = 2;
        ring.visible = false;
        this.bossNode.add(ring);
        this.bossNode.userData.ring = ring;
        this.worldGroup.add(this.bossNode);
        this._initMixer('wolf', bm);
      }
      this.bossNode.visible = true;
      this.bossNode.position.set(b.x, 0, b.y);
      this.bossNode.rotation.y = -b.angle;
      this.bossNode.userData.ring.visible = b.state === 'windup' || b.state === 'howl';

      const bm = this.bossNode.userData.model;
      this._playClip('wolf', b.state === 'leap' ? 'lunge' : 'idle');
      if (!this.mixers.wolf) {
        bm.position.y = b.state === 'leap' ? 28 : Math.abs(Math.sin(t * 6)) * 3;
      }
      this._setFlash(bm, b.flashTimer > 0, b.phase === 2 ? 0xff4455 : 0xffffff);

      if (this.bossRimLight) {
        this.bossRimLight.position.set(b.x, 140, b.y);
        this.bossRimLight.intensity = state.bossFightActive ? (b.phase === 2 ? 3.2 : 1.4) : 0;
      }
      if (this.scene && this.scene.fog) {
        this.scene.fog.color.setHex(b.phase === 2 && state.bossFightActive ? 0x18090d : 0x0b0e0d);
      }
    } else if (this.bossNode) {
      this.bossNode.visible = false;
      if (this.bossRimLight) this.bossRimLight.intensity = 0;
    }

    // Witch Boss (Biome 2)
    const wBoss = state.witchBoss;
    if (wBoss && wBoss.state !== 'dead') {
      if (!this.witchNode) {
        this.witchNode = new THREE.Group();
        const wm = this._cloneModel('witch', MODEL_SCALES.witch);
        this.witchNode.add(wm);
        this.witchNode.userData.model = wm;
        const rGeo = new THREE.RingGeometry(wBoss.radius + 4, wBoss.radius + 11, 32);
        rGeo.rotateX(-Math.PI / 2);
        const ring = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ color: 0xff6a28, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
        ring.position.y = 2;
        ring.visible = false;
        this.witchNode.add(ring);
        this.witchNode.userData.ring = ring;
        this.worldGroup.add(this.witchNode);
      }
      this.witchNode.visible = true;
      this.witchNode.position.set(wBoss.x, 0, wBoss.y);
      this.witchNode.rotation.y = -wBoss.angle;
      this.witchNode.userData.ring.visible = wBoss.state === 'windup' || wBoss.state === 'nova';
      this.witchNode.userData.model.position.y = 4 + Math.sin(t * 4) * 4;
      this._setFlash(this.witchNode.userData.model, wBoss.flashTimer > 0, 0xffaa44);
    } else if (this.witchNode) {
      this.witchNode.visible = false;
    }

    // Advance AnimationMixers
    const dt = this.lastRenderTime ? Math.min(0.05, Math.max(0.001, t - this.lastRenderTime)) : 0.016;
    this.lastRenderTime = t;
    for (const k of Object.keys(this.mixers)) {
      this.mixers[k].mixer.update(dt);
    }

    // Shockwaves
    this._syncPool(
      this.shockwaveMeshes,
      state.shockwaves,
      () => {
        const g = new THREE.RingGeometry(0.86, 1.0, 32);
        g.rotateX(-Math.PI / 2);
        return new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({ color: 0xc92a34, transparent: true, side: THREE.DoubleSide, depthWrite: false })
        );
      },
      (mesh, sw) => {
        mesh.position.set(sw.x, 3, sw.y);
        mesh.scale.setScalar(Math.max(1, sw.r));
        mesh.material.opacity = Math.max(0, 1 - sw.r / Math.max(1, sw.maxR));
      }
    );

    // Projectiles
    this._syncPool(
      this.projectileMeshes,
      state.projectiles,
      () =>
        new THREE.Mesh(
          new THREE.OctahedronGeometry(6, 0),
          new THREE.MeshBasicMaterial({ color: 0xff3b47 })
        ),
      (mesh, pr) => {
        mesh.position.set(pr.x, 28, pr.y);
        mesh.rotation.y = t * 8;
        mesh.rotation.x = t * 6;
      }
    );

    // Afterimages
    this._syncPool(
      this.afterimageMeshes,
      state.afterimages,
      () => {
        const g = new THREE.SphereGeometry(12, 10, 10);
        return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xa81c24, transparent: true, depthWrite: false }));
      },
      (mesh, a) => {
        mesh.position.set(a.x, 22, a.y);
        mesh.material.opacity = a.alpha;
      }
    );

    // 3D Burst Particles (hits, parries, ripostes, healing)
    this._syncPool(
      this.burstMeshes,
      state.particles || [],
      () =>
        new THREE.Mesh(
          new THREE.DodecahedronGeometry(2.8, 0),
          new THREE.MeshBasicMaterial({ color: 0xf0d58c, transparent: true, depthWrite: false })
        ),
      (mesh, pt) => {
        const lifeFrac = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
        mesh.position.set(pt.x, 26 + (1 - lifeFrac) * 18, pt.y);
        mesh.scale.setScalar(Math.max(0.2, pt.size * 0.45 * lifeFrac));
        mesh.material.color.set(pt.color || '#f0d58c');
        mesh.material.opacity = lifeFrac;
      }
    );

    // Snow / Ash particles around camera
    if (this.snowPoints) {
      const pos = this.snowPoints.geometry.attributes.position;
      const cx = state.camera.x;
      const cz = state.camera.y;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + Math.sin(t + i) * 0.15;
        let y = pos.getY(i) - 0.35;
        let z = pos.getZ(i) + 0.1;
        if (y < 2) y = 260;
        if (x < cx - 550) x += 1100;
        else if (x > cx + 550) x -= 1100;
        if (z < cz - 550) z += 1100;
        else if (z > cz + 550) z -= 1100;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }
  }

  _syncPool(pool, items, factory, updater) {
    while (pool.length < items.length) {
      const m = factory();
      this.worldGroup.add(m);
      pool.push(m);
    }
    for (let i = 0; i < pool.length; i++) {
      if (i < items.length) {
        pool[i].visible = true;
        updater(pool[i], items[i]);
      } else {
        pool[i].visible = false;
      }
    }
  }

  resize(width, height) {
    if (!this.renderer || !this.camera) return;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  setMode(mode) {
    this.mode = mode === '3d' ? '3d' : '2.5d';
  }

  setQuality(high) {
    this.highQuality = !!high;
    if (this.renderer) {
      this.renderer.shadowMap.enabled = this.highQuality;
      this.renderer.setPixelRatio(this.highQuality ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    }
    if (this.snowPoints) this.snowPoints.visible = this.highQuality;
  }

  screenToWorld(clientX, clientY) {
    if (!this.camera || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(this._ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this._hitVec);
    if (!hit) return null;
    return { x: hit.x, y: hit.z };
  }

  worldToScreen(wx, wy, wz, width, height) {
    if (!this.camera) return null;
    this._projVec.set(wx, wy, wz).project(this.camera);
    return {
      x: (this._projVec.x * 0.5 + 0.5) * width,
      y: (-this._projVec.y * 0.5 + 0.5) * height,
      visible: this._projVec.z < 1
    };
  }

  render(state) {
    if (!this.scene || !this.renderer) return;
    if (!this.ready) {
      this.loadModels();
      return;
    }
    this._buildStaticWorld(state);
    this._syncDynamic(state);

    const sx = (Math.random() - 0.5) * state.shake * 0.85;
    const sy = (Math.random() - 0.5) * state.shake * 0.85;
    const cx = state.camera.x + sx;
    const cz = state.camera.y + sy;

    if (this.mode === '3d') {
      if (this.camera.fov !== 48) {
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(cx, 245, cz + 315);
      this.camera.lookAt(cx, 28, cz - 42);
    } else {
      if (this.camera.fov !== 38) {
        this.camera.fov = 38;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(cx, 540, cz + 430);
      this.camera.lookAt(cx, 18, cz - 10);
    }

    if (this.moonLight) {
      this.moonLight.position.set(cx + 220, 460, cz + 260);
      this.moonLight.target.position.set(cx, 0, cz);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.Grimm3D = new Grimm3DRenderer();
