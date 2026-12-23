/* ===== MORFALIA 3D · Cozy Three.js Diorama Renderer ===== */
import * as THREE from '../../vendor/three.js';
import { MAP_W, MAP_H, TILES, POWERS, REGIONS, getTimePeriod, getHarmonyLevel } from '../data/config.js';
import { BIOMINI_BY_ID } from '../data/biomini.js';
import { createMimoMesh, createProfessorMesh, createBiominoMesh, getMat } from './models3d.js';
import { flatten, bakeParts, windTime, solidMaterial, swayMaterial, glassMaterial } from './bake.js';
import { guideFor } from './guide.js';
import { ObjectBatches } from './objectbatches.js';
import { loadCharacters } from './characters.js';
import { VISITORS_BY_ID } from '../data/visitors.js';

const REGIONS_BY_ID = Object.fromEntries(REGIONS.map((x) => [x.id, x]));

/** Name tags above the tall Biomini. */
const TAG_HEIGHT = { lantern_moth: 1.35, cairn: 1.02, cricket: 1.02, snail: 1.02 };

/** A repeatable random number in 0..1 for a tile (or any pair). */
function hash2(x, y, k = 0) {
  let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Soft patches a few tiles wide, 0..1. */
function patch(x, y, size) {
  const gx = Math.floor(x / size), gy = Math.floor(y / size);
  const s = (t) => t * t * (3 - 2 * t);
  const fx = s(x / size - gx), fy = s(y / size - gy);
  const a = hash2(gx, gy, 7), b = hash2(gx + 1, gy, 7), c = hash2(gx, gy + 1, 7), d = hash2(gx + 1, gy + 1, 7);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

function makeGrainTexture(hexA, hexB, pattern = 'speckle') {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d');
  c.fillStyle = hexA;
  c.fillRect(0, 0, S, S);
  c.fillStyle = hexB;
  if (pattern === 'planks') {
    for (let y = 0; y < S; y += 32) c.fillRect(0, y, S, 5);
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 28; y < S; y += 32) c.fillRect(0, y, S, 4);
  } else if (pattern === 'soil') {
    for (let y = 12; y < S; y += 28) c.fillRect(6, y, S - 12, 12);
  } else if (pattern === 'path') {
    // paving stones, slightly irregular
    c.globalAlpha = 0.75;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const j = hash2(col, row, 3);
        c.beginPath();
        c.roundRect(4 + col * 42 + (row % 2) * 10 - 5, 4 + row * 32, 30 + j * 8, 24, 7);
        c.fill();
      }
    }
  } else {
    // soft grains of three sizes: nothing lines up from one tile to the next
    for (let i = 0; i < 150; i++) {
      c.globalAlpha = 0.16 + hash2(i, 1) * 0.3;
      c.beginPath();
      c.arc(hash2(i, 2) * S, hash2(i, 3) * S, 1.2 + hash2(i, 4) ** 3 * 7, 0, Math.PI * 2);
      c.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const WHITE = [1, 1, 1];
const GREEN = new Set(['grass', 'tall_grass', 'flowers']);
const BARE = new Set(['withered', 'ash', 'rock', 'crystal_floor']);
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // turned by k * 90 degrees, +z first

export class WorldRenderer3D {
  constructor(canvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas;
    this.octx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.time = 0;

    // Camera orbit angles (4 cozy diorama views)
    this.camAngleIndex = 0;
    this.camYaw = 0;
    this.targetCamYaw = 0;
    this.camDist = 11.2;
    this.camHeight = 9.4;

    // Three.js core
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6ca87d');
    this.scene.fog = new THREE.FogExp2('#6ca87d', 0.017);

    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.2, 95);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x3b5944, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d9, 1.45);
    this.sunLight.position.set(14, 22, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 55;
    const d = 21;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Pooled warm dynamic lights for dusk/night campfires, lanterns, sanctuaries
    this.pointLights = Array.from({ length: 5 }, () => {
      const pl = new THREE.PointLight(0xffcb78, 0, 7.5, 1.8);
      pl.visible = false;
      this.scene.add(pl);
      return pl;
    });

    // Raycaster & invisible ground plane at y = 0
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Tile materials with procedural textures
    this.tileMaterials = this.buildTileMaterials();
    this.tileGeo = new THREE.BoxGeometry(1, 0.45, 1);

    // Scene groups
    this.terrainGroup = new THREE.Group();
    this.decoGroup = new THREE.Group();
    this.objectGroup = new THREE.Group();
    this.residentGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.terrainGroup, this.decoGroup, this.objectGroup, this.residentGroup, this.fxGroup);

    // Diorama island base skirt
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_W + 0.6, 1.6, MAP_H + 0.6),
      getMat(0x4a3d33, { roughness: 0.9 })
    );
    skirt.position.set(MAP_W / 2, -1.03, MAP_H / 2);
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    // Shimmering animated water surface sheet
    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0x3ea2cf,
      roughness: 0.16,
      metalness: 0.15,
      transparent: true,
      opacity: 0.84
    });
    this.waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W, MAP_H), this.waterMat);
    this.waterPlane.rotation.x = -Math.PI / 2;
    this.waterPlane.position.set(MAP_W / 2, -0.14, MAP_H / 2);
    this.waterPlane.receiveShadow = true;
    this.scene.add(this.waterPlane);

    // Core actors
    this.mimoMesh = createMimoMesh();
    this.scene.add(this.mimoMesh);
    {
      const src = createProfessorMesh();
      const { root, parts } = flatten(src, [src.userData.beacon]);
      root.userData = { beacon: parts[0] };
      this.profMesh = root;
    }
    this.scene.add(this.profMesh);
    // Kenney Mini Characters replace the sculpted Gemma and Professor once loaded
    this.cast = null;
    this.mimo = null;
    this.prof = null;
    this.visitors = new Map();   // id -> { actor, ... } for the Custodi here
    this.lastPlayer = null;
    this.seenGesture = { mimo: 0, prof: 0 };
    this.charactersReady = loadCharacters()
      .then((cast) => this.useCharacters(cast))
      .catch((err) => console.warn('Morfalia: characters not loaded, sculpted ones kept', err));

    // Target tile glowing reticle & walk target marker
    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    this.reticle.rotation.x = -Math.PI / 2;
    this.reticle.rotation.z = Math.PI / 4;
    this.reticle.position.y = 0.03;
    this.scene.add(this.reticle);

    this.walkRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.28, 18),
      new THREE.MeshBasicMaterial({ color: 0xffe680, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.walkRing.rotation.x = -Math.PI / 2;
    this.walkRing.position.y = 0.04;
    this.walkRing.visible = false;
    this.scene.add(this.walkRing);

    // Orsola's guide: a little brass bell hopping over the next thing to do
    {
      const g = new THREE.Group();
      const brass = getMat(0xffcf5a, { emissive: 0xffa92e, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.3 });
      for (const [geo, y] of [[new THREE.CylinderGeometry(0.05, 0.2, 0.26, 12), 0], [new THREE.CylinderGeometry(0.2, 0.24, 0.05, 12), -0.15], [new THREE.SphereGeometry(0.06, 8, 6), 0.16], [new THREE.SphereGeometry(0.055, 8, 6), -0.2]]) {
        const m = new THREE.Mesh(geo, brass);
        m.position.y = y;
        g.add(m);
      }
      this.guideBell = flatten(g).root;
      this.guideBell.visible = false;
      this.scene.add(this.guideBell);
    }
    this.guide = null;
    this._air = Array.from({ length: 4 }, () => new THREE.Color());
    this.airRegion = null;

    // Caches for incremental syncing
    this.currentRegionId = null;
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this.tileInstanced = {};
    for (const [id, mat] of Object.entries(this.tileMaterials)) {
      const im = new THREE.InstancedMesh(this.tileGeo, mat, MAP_W * MAP_H);
      im.receiveShadow = true;
      im.count = 0;
      im.setColorAt(0, this._color.set(0xffffff));   // the shader must know from the start
      im.frustumCulled = false;
      this.terrainGroup.add(im);
      this.tileInstanced[id] = im;
    }
    this.tileCopy = new Array(MAP_W * MAP_H).fill('');
    this.batches = new ObjectBatches(this.objectGroup);
    this.worldRev = -1;
    this.nextScan = 0;
    this.bioCache = new Map(); // Biomino id -> its baked figure, reused in every region
    this.resMeshes = new Map(); // resId -> figure on screen
    this.initDeco();
    this.initParticles();
    this.ringMeshes = new Map();
    this.weatherGroup = new THREE.Group();
    this.scene.add(this.weatherGroup);
    this.weatherDrops = [];
    this.initWeather3D();

    this.camLookAt = new THREE.Vector3(MAP_W / 2, 0, MAP_H / 2);
    this.resize();
  }

  buildTileMaterials() {
    const out = {};
    for (const [id, info] of Object.entries(TILES)) {
      const pat = id === 'bridge' || id === 'wood_floor' ? 'planks' : id === 'soil' ? 'soil' : id === 'path' ? 'path' : 'speckle';
      const tex = makeGrainTexture(info.colors[0], info.colors[1], pat);
      out[id] = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: id === 'crystal_floor' ? 0.3 : 0.82,
        metalness: id === 'crystal_floor' ? 0.2 : 0.02
      });
    }
    return out;
  }

  initWeather3D() {
    this.weatherMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
    this.weatherMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 6), this.weatherMat, 110);
    this.weatherMesh.frustumCulled = false;
    this.weatherGroup.add(this.weatherMesh);
    for (let i = 0; i < 110; i++) {
      this.weatherDrops.push({
        x: Math.random() * MAP_W, y: 1 + Math.random() * 8, z: Math.random() * MAP_H,
        spd: 1.5 + Math.random() * 2.5, phase: Math.random() * Math.PI * 2
      });
    }
  }

  /** Grass tufts, wildflowers and spores: one instanced mesh each, one instance per tile. */
  initDeco() {
    const tile = (build) => {
      const g = new THREE.Group();
      build(g);
      const b = bakeParts(g);
      g.traverse((o) => o.geometry && o.geometry.dispose());
      return b;
    };
    const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    const grass = tile((g) => {
      const greens = [0x3b8c47, 0x4a9c50, 0x317a40];
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const r = 0.12 + (i % 3) * 0.13;
        const h = 0.3 + (i % 4) * 0.05;
        const m = add(g, new THREE.ConeGeometry(0.045, h, 4), getMat(greens[i % 3], { roughness: 0.75 }), Math.cos(a) * r, h / 2, Math.sin(a) * r);
        m.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
      }
    });
    const flowers = tile((g) => {
      const cols = [0xffe46b, 0xff9ec4, 0x8ce8ff, 0xfff6e0];
      for (let i = 0; i < 4; i++) {
        const x = -0.26 + (i % 2) * 0.48;
        const z = -0.26 + Math.floor(i / 2) * 0.48;
        const h = 0.13 + (i % 3) * 0.04;
        add(g, new THREE.CylinderGeometry(0.01, 0.014, h, 4), getMat(0x3b8c47), x, h / 2, z);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          add(g, new THREE.OctahedronGeometry(0.045, 0), getMat(cols[i]), x + Math.cos(a) * 0.045, h, z + Math.sin(a) * 0.045).scale.y = 0.55;
        }
        add(g, new THREE.OctahedronGeometry(0.03, 0), getMat(0xf5b731), x, h + 0.018, z);
      }
    });
    const mist = tile((g) => {
      const mm = getMat(0x9a70c9, { opacity: 0.55, roughness: 0.8 });
      add(g, new THREE.SphereGeometry(0.28, 8, 6), mm, -0.12, 0.28, -0.08);
      add(g, new THREE.SphereGeometry(0.22, 8, 6), mm, 0.18, 0.34, 0.12);
    });
    const inst = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, MAP_W * MAP_H);
      m.count = 0;
      m.frustumCulled = false;
      m.receiveShadow = mat !== glassMaterial;
      this.decoGroup.add(m);
      return m;
    };
    // The seams between grass and bare ground, and between water and land
    const edge = tile((g) => {
      for (let i = 0; i < 9; i++) {
        const h = 0.09 + hash2(i, 5) * 0.1;
        const m = add(g, new THREE.ConeGeometry(0.035, h, 4), getMat(i % 2 ? 0x5aa75f : 0x4a9552, { roughness: 0.8 }), -0.46 + i * 0.115, h / 2 - 0.01, 0.47 + (hash2(i, 6) - 0.5) * 0.12);
        m.rotation.x = 0.35 * hash2(i, 8);
      }
    });
    const foam = tile((g) => {
      const f = getMat(0xeefaff, { roughness: 0.9, opacity: 0.5 });
      for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(1, 1, 0.012, 8), f, -0.37 + i * 0.25, -0.1, 0.42 + hash2(i, 9) * 0.05).scale.set(0.15, 1, 0.055 + hash2(i, 10) * 0.03);
    });
    // Small things on the bare ground, different in every region
    const bits = {
      landa: tile((g) => {
        for (let i = 0; i < 5; i++) { const m = add(g, new THREE.ConeGeometry(0.018, 0.2 + hash2(i, 1) * 0.14, 3), getMat(0xd2b173, { roughness: 0.95 }), Math.cos(i * 2.2) * 0.07 - 0.2, 0.1, Math.sin(i * 2.2) * 0.07 + 0.1); m.rotation.set(Math.sin(i * 2.2) * 0.4, 0, -Math.cos(i * 2.2) * 0.4); }
        for (let i = 0; i < 4; i++) add(g, new THREE.DodecahedronGeometry(0.035 + hash2(i, 2) * 0.04, 0), getMat(0xb8a284, { roughness: 0.9 }), 0.1 + hash2(i, 3) * 0.3, 0.015, -0.3 + hash2(i, 4) * 0.55);
        // a crack in the dry earth
        for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(0.2, 0.004, 0.022), getMat(0x5f4a32, { roughness: 1 }), -0.3 + i * 0.16, 0.003, -0.26 + (i % 2) * 0.07).rotation.y = i % 2 ? 0.55 : -0.5;
      }),
      costa: tile((g) => {
        for (let i = 0; i < 3; i++) add(g, new THREE.TorusGeometry(0.34 + i * 0.09, 0.011, 3, 14, 1.3), getMat(0x9d9aa3, { roughness: 1 }), -0.1, 0.003, 0.1).rotation.set(-Math.PI / 2, 0, 0.6);
        const w = add(g, new THREE.CylinderGeometry(0.025, 0.035, 0.42, 5), getMat(0xc9bfae, { roughness: 0.95 }), 0.18, 0.03, -0.26); w.rotation.set(0, 0.5, Math.PI / 2);
        for (let i = 0; i < 3; i++) add(g, new THREE.SphereGeometry(0.035, 6, 4), getMat(i ? 0xf0dcd0 : 0xe3a99c), -0.3 + i * 0.13, 0.015, -0.12 + hash2(i, 5) * 0.2).scale.y = 0.5;
      }),
      creste: tile((g) => {
        // the heads of basalt columns
        [[-0.2, -0.16, 0.13, 0.1], [0.02, -0.24, 0.12, 0.2], [-0.05, 0, 0.13, 0.06], [0.28, 0.24, 0.09, 0.05]].forEach(([x, z, rad, h], i) => { add(g, new THREE.CylinderGeometry(rad, rad, h, 6), getMat(i % 2 ? 0x59515f : 0x6b6272, { roughness: 0.85 }), x, h / 2, z).rotation.y = i * 0.2; });
        for (let i = 0; i < 3; i++) add(g, new THREE.OctahedronGeometry(0.03, 0), getMat(0xd08a4c, { emissive: 0xc4602a, emissiveIntensity: 0.25 }), 0.12 + i * 0.1, 0.02, 0.1 - i * 0.09);
      }),
      foresta: tile((g) => {
        for (let i = 0; i < 3; i++) {
          const h = 0.09 + i * 0.035;
          add(g, new THREE.CylinderGeometry(0.012, 0.016, h, 5), getMat(0xd9d0e6), -0.22 + i * 0.09, h / 2, 0.16 - i * 0.07);
          add(g, new THREE.SphereGeometry(0.045, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), getMat(0x9d7be0, { emissive: 0x6d4fd0, emissiveIntensity: 0.35 }), -0.22 + i * 0.09, h, 0.16 - i * 0.07);
        }
        for (let i = 0; i < 6; i++) { const m = add(g, new THREE.ConeGeometry(0.03, 0.24, 3), getMat(0x47705f, { roughness: 0.9 }), 0.2 + Math.cos(i) * 0.06, 0.07, -0.18 + Math.sin(i) * 0.06); m.rotation.set(Math.sin(i) * 1.05, 0, -Math.cos(i) * 1.05); }
      }),
      isole: tile((g) => {
        for (let i = 0; i < 4; i++) { const m = add(g, new THREE.OctahedronGeometry(0.05 + hash2(i, 7) * 0.05, 0), getMat(i % 2 ? 0xbfd0ff : 0xe3c8ff, { emissive: 0x8f9cff, emissiveIntensity: 0.3, roughness: 0.2 }), -0.18 + hash2(i, 8) * 0.3, 0.06, -0.12 + hash2(i, 9) * 0.3); m.scale.y = 1.9; m.rotation.z = (hash2(i, 10) - 0.5) * 0.7; }
        add(g, new THREE.TorusGeometry(0.16, 0.008, 3, 20), getMat(0xe9f0ff, { roughness: 0.4 }), 0.26, 0.004, 0.24).rotation.x = -Math.PI / 2;
      })
    };
    this.bitsGeo = Object.fromEntries(Object.entries(bits).map(([k, b]) => [k, b.solid]));
    this.edges = inst(edge.solid, swayMaterial);
    this.foam = inst(foam.glass, glassMaterial);
    this.bits = inst(this.bitsGeo.landa, solidMaterial);

    this.deco = { tall_grass: inst(grass.solid, swayMaterial), flowers: inst(flowers.solid, swayMaterial), mist: inst(mist.glass, glassMaterial) };
  }

  initParticles() {
    this.particleMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 256);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.fxGroup.add(this.particleMesh);
  }

  rotateCamera() {
    this.camAngleIndex = (this.camAngleIndex + 1) % 4;
    this.targetCamYaw = (this.camAngleIndex * Math.PI) / 2;
  }

  getCameraYaw() {
    return this.camYaw;
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);

    if (this.overlayCanvas && this.octx) {
      this.overlayCanvas.width = Math.floor(this.width * dpr);
      this.overlayCanvas.height = Math.floor(this.height * dpr);
      this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  screenToWorld(sx, sy) {
    const ndc = new THREE.Vector2(
      (sx / this.width) * 2 - 1,
      -(sy / this.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x, y: hit.z };
    }
    return { x: 13, y: 11 };
  }

  /**
   * Pick a placed object under the finger. The ground-plane raycast used by
   * screenToWorld() lands several tiles in front of a tall mesh (the
   * sanctuary is a good example), so tapping the visible building used to
   * select the path in front of it instead. Raycasting the object meshes
   * first makes touch interaction match what the player sees.
   */
  pickObjectAt(sx, sy) {
    if (!this.batches.objs.length) return null;
    const ndc = new THREE.Vector2(
      (sx / this.width) * 2 - 1,
      -(sy / this.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const obj = this.batches.pick(this.raycaster);
    return obj ? { x: obj.x + 0.5, y: obj.y + 0.5, obj } : null;
  }

  /** The character under the finger: the nearest body on screen, within its own size. */
  pickActorAt(sx, sy, sim) {
    const all = [{ x: sim.profPos.x, y: sim.profPos.y, h: 0.6 }, ...(sim.visitorsHere || []).map((v) => ({ x: v.x, y: v.y, h: 0.5 })), ...sim.region.residents.map((r) => ({ x: r.x, y: r.y, h: 0.38 }))];
    let best = null, bd = Infinity;
    for (const a of all) {
      const c = this.projectToScreen(a.x, a.h, a.y);
      const foot = this.projectToScreen(a.x, 0, a.y);
      if (!c || !foot) continue;
      const d = Math.hypot(sx - c.x, sy - c.y);
      if (d < Math.max(24, (foot.y - c.y) * 1.25) && d < bd) { bd = d; best = a; }
    }
    return best;
  }

  projectToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height
    };
  }

  rebuildRegionScene(region) {
    this.currentRegionId = region.id;
    for (const mesh of this.resMeshes.values()) this.residentGroup.remove(mesh);
    this.resMeshes.clear();

    // Water: a sea of clouds on the Isole, ash-grey on a Costa still asleep
    if (region.id === 'isole') {
      this.waterMat.color.setHex(0xcfe2ff);
      this.waterMat.opacity = 0.72;
    } else {
      this.waterMat.color.setHex(0x3ba0cf);
      this.waterMat.opacity = 0.84;
    }

    this.syncTerrainInstances(region);
    this.batches.sync(region);
  }

  /** Any tile changed since the last sync? Compared with a flat copy: no strings built. */
  tilesChanged(region) {
    let i = 0;
    for (let y = 0; y < MAP_H; y++) {
      const row = region.tiles[y];
      for (let x = 0; x < MAP_W; x++) if (this.tileCopy[i++] !== row[x]) return true;
    }
    return false;
  }

  syncTerrainInstances(region) {
    const counts = {};
    const deco = { tall_grass: 0, flowers: 0, mist: 0 };
    const soil = REGIONS_BY_ID[region.id].air.soil || WHITE;
    const extra = [0, 0, 0];   // edges, foam, bits
    this.bits.geometry = this.bitsGeo[region.id] || this.bitsGeo.landa;
    for (const id of Object.keys(this.tileInstanced)) counts[id] = 0;

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const tid = region.tiles[y][x];
        this.tileCopy[y * MAP_W + x] = tid;
        const im = this.tileInstanced[tid] || this.tileInstanced.withered;
        const key = this.tileInstanced[tid] ? tid : 'withered';
        const idx = counts[key]++;
        let ty = -0.225;
        if (tid === 'water') ty = -0.52;
        else if (tid === 'bridge') ty = -0.18;
        else if (tid === 'soil') ty = -0.25;
        this._dummy.position.set(x + 0.5, ty, y + 0.5);
        // natural ground is turned and tinted tile by tile; laid stone and planks stay in line
        const laid = tid === 'path' || tid === 'bridge' || tid === 'soil' || tid === 'wood_floor';
        this._dummy.rotation.y = laid ? 0 : Math.floor(hash2(x, y, 1) * 4) * (Math.PI / 2);
        this._dummy.updateMatrix();
        im.setMatrixAt(idx, this._dummy.matrix);
        const shade = laid ? 0.94 + hash2(x, y, 2) * 0.12 : 0.84 + patch(x, y, 5) * 0.24 + hash2(x, y, 2) * 0.07;
        const warm = (patch(x + 40, y, 7) - 0.5) * 0.12;
        const [sr, sg, sb] = tid === 'withered' ? soil : WHITE;
        im.setColorAt(idx, this._color.setRGB(shade * (1 + warm) * sr, shade * sg, shade * (1 - warm) * sb));
        this._dummy.position.y = 0;
        const green = GREEN.has(tid);
        const wet = tid === 'water';
        if (green || wet) {
          for (let k = 0; k < 4; k++) {
            const nt = region.tiles[y + SIDES[k][1]]?.[x + SIDES[k][0]];
            if (!nt || nt === 'bridge' || nt === tid || (green && (GREEN.has(nt) || nt === 'water')) || (wet && nt === 'mist')) continue;
            this._dummy.rotation.y = k * (Math.PI / 2);
            this._dummy.updateMatrix();
            const m = green ? this.edges : this.foam;
            if (extra[green ? 0 : 1] < MAP_W * MAP_H) m.setMatrixAt(extra[green ? 0 : 1]++, this._dummy.matrix);
          }
        } else if (BARE.has(tid) && hash2(x, y, 11) < 0.2) {
          this._dummy.rotation.y = hash2(x, y, 12) * Math.PI * 2;
          this._dummy.scale.setScalar(0.75 + hash2(x, y, 13) * 0.5);
          this._dummy.updateMatrix();
          this.bits.setMatrixAt(extra[2]++, this._dummy.matrix);
          this._dummy.scale.setScalar(1);
        }
        if (tid in deco) {
          this._dummy.position.y = 0;
          this._dummy.rotation.y = ((x * 7 + y * 13) % 8) * (Math.PI / 4);
          this._dummy.updateMatrix();
          this.deco[tid].setMatrixAt(deco[tid]++, this._dummy.matrix);
          this._dummy.rotation.y = 0;
        }
      }
    }
    for (const [id, im] of Object.entries(this.tileInstanced)) {
      im.count = counts[id];
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    [this.edges, this.foam, this.bits].forEach((m, i) => { m.count = extra[i]; m.instanceMatrix.needsUpdate = true; });
    for (const [id, n] of Object.entries(deco)) {
      this.deco[id].count = n;
      this.deco[id].instanceMatrix.needsUpdate = true;
    }
  }

  /** A Biomino's figure, sculpted and baked once. */
  biominoFigure(bio) {
    if (!this.bioCache.has(bio.id)) {
      const src = createBiominoMesh(bio);
      const { body, giftBox } = src.userData;
      const wings = body.userData.wings || [];
      const { root, parts } = flatten(src, [...wings, giftBox]);
      root.userData = { giftBox: parts[parts.length - 1], wings: wings.length ? parts.slice(0, 2) : null, wingAxis: body.userData.wingAxis };
      this.bioCache.set(bio.id, root);
    }
    return this.bioCache.get(bio.id);
  }

  syncResidents(region) {
    const activeIds = new Set();
    for (const res of region.residents) {
      activeIds.add(res.id);
      if (!this.resMeshes.has(res.id)) {
        const bio = BIOMINI_BY_ID[res.id];
        if (!bio) continue;
        const mesh = this.biominoFigure(bio);
        this.residentGroup.add(mesh);
        this.resMeshes.set(res.id, mesh);
      }
      const mesh = this.resMeshes.get(res.id);
      const bob = Math.abs(Math.sin(this.time * 4.5 + res.x)) * 0.08;
      mesh.position.set(res.x, bob, res.y);
      const dx = res.targetX - res.x;
      const dy = res.targetY - res.y;
      if (Math.hypot(dx, dy) > 0.08) {
        mesh.rotation.y = Math.atan2(dx, dy);
      }
      if (mesh.userData.giftBox) {
        mesh.userData.giftBox.visible = !!res.hasGift;
        mesh.userData.giftBox.rotation.y = this.time * 2.2;
      }
      if (mesh.userData.wings) {
        const flap = Math.sin(this.time * 12) * 0.35;
        const [lw, rw] = mesh.userData.wings;
        if (mesh.userData.wingAxis === 'y') {
          const slow = Math.sin(this.time * 3) * 0.5;      // big glass wings fold like doors
          lw.rotation.y = -0.35 - slow * 0.6;
          rw.rotation.y = 0.35 + slow * 0.6;
        } else {
          lw.rotation.z = 0.35 + flap;
          rw.rotation.z = -0.35 - flap;
        }
      }
    }
    for (const [id, mesh] of this.resMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.residentGroup.remove(mesh);
        this.resMeshes.delete(id);
      }
    }
  }

  updateAtmosphere(state, region, dt) {
    const period = getTimePeriod(state.timeOfDay);
    const harm = getHarmonyLevel(region.harmony).level;
    const lushRatio = (harm - 1) / 4; // 0..1

    const air = REGIONS_BY_ID[region.id].air;
    const [sky, sun, ground, tmp] = this._air;
    sky.set(air.dry).lerp(tmp.set(air.lush), lushRatio);
    ground.set(air.ground);
    sun.setHex(0xfff5dc);
    let sunIntensity = 1.45 + lushRatio * 0.15;
    let hemiIntensity = 0.85;
    if (period.id === 'alba') {
      sky.lerp(tmp.set('#f3b48b'), 0.45);
      sun.setHex(0xffcca3);
      sunIntensity = 1.15;
    } else if (period.id === 'sera') {
      sky.lerp(tmp.set('#dd8263'), 0.55);
      sun.setHex(0xffa673);
      sunIntensity = 1.05;
    } else if (period.id === 'notte') {
      sky.lerp(tmp.set('#141d3d'), 0.86);
      sun.setHex(0x88a8ff);
      sunIntensity = 0.45;
      hemiIntensity = 0.5;
    }
    if (state.weather === 'rain') { sky.lerp(tmp.set('#66788a'), 0.35); sunIntensity *= 0.7; }

    // the light changes slowly through the day, at once when travelling
    const k = this.airRegion === region.id ? Math.min(1, dt * 0.9) : 1;
    this.airRegion = region.id;
    this.scene.background.lerp(sky, k);
    this.scene.fog.color.copy(this.scene.background);
    this.scene.fog.density += (air.fog * (1 - lushRatio * 0.35) - this.scene.fog.density) * k;
    this.sunLight.color.lerp(sun, k);
    this.sunLight.intensity += (sunIntensity - this.sunLight.intensity) * k;
    this.hemiLight.groundColor.lerp(ground, k);
    this.hemiLight.intensity += (hemiIntensity - this.hemiLight.intensity) * k;

    // Position pooled warm PointLights on nearest emissive structures at dusk/night
    const showLights = period.id === 'notte' || period.id === 'sera';
    let idx = 0;
    if (showLights) {
      const p = state.player;
      const emitters = [];
      for (const o of this.batches.objs) {
        if (o.lit || o.powered || o.type === 'mushroom_lamp' || o.type === 'crystal_pillar' || (o.type === 'sanctuary' && o.repaired) || o.type === 'prof_greenhouse') {
          emitters.push({ o, dist: Math.hypot(o.x - p.x, o.y - p.y) });
        }
      }
      emitters.sort((a, b) => a.dist - b.dist);
      for (const em of emitters.slice(0, this.pointLights.length)) {
        const pl = this.pointLights[idx++];
        pl.visible = true;
        pl.position.set(em.o.x + 0.5, 1.1, em.o.y + 0.5);
        pl.color.setHex(em.o.type === 'mushroom_lamp' ? 0x70f5bc : em.o.type === 'crystal_pillar' ? 0xc29eff : 0xffc773);
        pl.intensity = period.id === 'notte' ? 2.6 : 1.4;
      }
    }
    while (idx < this.pointLights.length) {
      this.pointLights[idx++].visible = false;
    }
  }

  /** Rain, wind, fireflies, or the dust, sparks and spores of the region: always around the camera. */
  updateWeather3D(weather, periodId, dt, air) {
    const q = this._dummy;
    const kind = weather === 'rain' ? 'rain' : weather === 'breeze' ? 'breeze' : weather === 'aurora' || periodId === 'notte' ? 'firefly' : air.drift;
    const colour = { rain: '#a8dbff', breeze: '#ffeeb5', firefly: '#a8ffbe' }[kind] || air.mote;
    this.weatherMat.color.set(colour);
    this.weatherMat.opacity = kind === 'dust' ? 0.45 : 0.7;
    const n = kind === 'rain' ? this.weatherDrops.length : 44;
    const W = 26, D = 24;
    const x0 = this.camLookAt.x - W / 2, z0 = this.camLookAt.z - D / 2 - 2;
    const wrap = (v, lo, size) => lo + ((((v - lo) % size) + size) % size);
    for (let i = 0; i < n; i++) {
      const d = this.weatherDrops[i];
      const t = this.time + d.phase * 3;
      const blink = 0.55 + 0.45 * Math.sin(t * 2.3);
      if (kind === 'rain') {
        q.scale.set(0.35, 4.2, 0.35);
        d.y -= d.spd * dt * 4.5;
        if (d.y < 0) d.y = 8;
      } else if (kind === 'breeze' || kind === 'dust') {
        q.scale.set(1.2, 0.35, 0.8).multiplyScalar(kind === 'dust' ? 0.55 : 1);
        d.x += d.spd * dt * (kind === 'dust' ? 0.35 : 0.9);
        d.y = (kind === 'dust' ? 0.5 : 1.6) + (d.phase / 6.3) * 1.2 + Math.sin(t * 1.1) * 0.35;
      } else if (kind === 'sea') {
        q.scale.setScalar(0.5 * blink);                       // glints, low
        d.y = 0.12 + (d.phase / 6.3) * 0.7;
        d.x += dt * 0.12;
      } else if (kind === 'ember') {
        q.scale.setScalar(0.42 * blink + 0.12);
        d.y += d.spd * dt * 0.35;
        d.x += Math.sin(t * 1.7) * dt * 0.4;
        if (d.y > 4) d.y = 0.1;
      } else if (kind === 'star') {
        q.scale.setScalar(0.5 * blink + 0.05);
        d.y = 0.6 + (d.phase / 6.3) * 3.4 + Math.sin(t * 0.5) * 0.3;
      } else {
        // spores and fireflies float up, swaying
        q.scale.setScalar(kind === 'spore' ? 0.75 : 0.3 + 0.6 * blink);
        d.y += dt * (kind === 'spore' ? 0.18 : 0.3);
        d.x += Math.sin(t * 1.5) * dt * 0.3;
        if (d.y > 5) d.y = 0.3;
      }
      q.position.set(wrap(d.x, x0, W), d.y, wrap(d.z, z0, D));
      q.updateMatrix();
      this.weatherMesh.setMatrixAt(i, q.matrix);
    }
    q.scale.set(1, 1, 1);
    this.weatherMesh.count = n;
    this.weatherMesh.instanceMatrix.needsUpdate = true;
  }

  syncFx3D(sim) {
    // Particle bursts: they shrink as they fade
    const n = Math.min(sim.particles.length, 256);
    const q = this._dummy;
    for (let i = 0; i < n; i++) {
      const pt = sim.particles[i];
      const left = Math.max(0, pt.life / pt.maxLife);
      q.position.set(pt.x, Math.max(0.15, left * 1.15), pt.y);
      q.scale.setScalar((0.5 + pt.size / 7) * Math.min(1, left * 1.6));
      q.updateMatrix();
      this.particleMesh.setMatrixAt(i, q.matrix);
      this.particleMesh.setColorAt(i, this._color.set(pt.color));
    }
    q.scale.set(1, 1, 1);
    this.particleMesh.count = n;
    if (n) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Sync expanding Habitat golden rings
    for (const [hr, mesh] of this.ringMeshes.entries()) {
      if (!sim.habitatRings.includes(hr)) {
        this.fxGroup.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        this.ringMeshes.delete(hr);
      }
    }
    for (const hr of sim.habitatRings) {
      if (!this.ringMeshes.has(hr)) {
        const rm = new THREE.Mesh(
          new THREE.RingGeometry(0.82, 1.0, 28),
          new THREE.MeshBasicMaterial({ color: hr.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        );
        rm.rotation.x = -Math.PI / 2;
        rm.position.set(hr.x, 0.08, hr.y);
        this.fxGroup.add(rm);
        this.ringMeshes.set(hr, rm);
      }
      const rm = this.ringMeshes.get(hr);
      rm.scale.setScalar(Math.max(0.2, hr.r));
      rm.material.opacity = Math.max(0, Math.min(1, hr.life));
    }
  }

  renderOverlay2D(sim, joystick) {
    if (!this.octx) return;
    const ctx = this.octx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle crisp floating nameplates for Orsola & Biomini
    ctx.font = 'bold 11px -apple-system, sans-serif';
    ctx.textAlign = 'center';

    const drawTag = (wx, wy, wz, text, fill = '#fff5d1') => {
      const p = this.projectToScreen(wx, wy, wz);
      if (!p || p.x < -60 || p.x > this.width + 60 || p.y < 0 || p.y > this.height) return;
      ctx.fillStyle = 'rgba(15, 24, 19, 0.65)';
      const w = ctx.measureText(text).width + 12;
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - 11, w, 16, 8);
      ctx.fill();
      ctx.fillStyle = fill;
      ctx.fillText(text, p.x, p.y + 1);
    };

    drawTag(sim.profPos.x, 1.05, sim.profPos.y, 'Orsola', '#ffe89c');
    for (const v of sim.visitorsHere || []) {
      const meta = VISITORS_BY_ID[v.id];
      const st = sim.visitorStatus(v.id);
      if (meta) drawTag(v.x, 1.05, v.y, `${st.fresh ? '❗ ' : st.ready ? '✅ ' : ''}${meta.name}`, '#cfe8ff');
    }
    for (const res of sim.region.residents) {
      const bio = BIOMINI_BY_ID[res.id];
      if (bio) drawTag(res.x, TAG_HEIGHT[bio.shape] || 0.85, res.y, res.hasGift ? `🎁 ${bio.name}` : bio.name, '#eef7e6');
    }

    // Floating combat/gather texts
    ctx.font = 'bold 14px -apple-system, sans-serif';
    for (const ft of sim.floatingTexts) {
      const p = this.projectToScreen(ft.x, 1.1 + (1 - ft.life / ft.maxLife) * 0.9, ft.y);
      if (!p) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = 'rgba(12, 20, 16, 0.78)';
      ctx.fillText(ft.text, p.x + 1, p.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, p.x, p.y);
      ctx.restore();
    }

    // The next thing to do is off screen: an arrow on the edge points at it
    if (this.guide && this.guide.x !== undefined) {
      const look = this.camLookAt;
      const p = this.projectToScreen(this.guide.x, 0.6, this.guide.y);
      const top = 118, bottom = this.height - 170;
      if (!p || p.x < 16 || p.x > this.width - 16 || p.y < top || p.y > bottom) {
        const wx = this.guide.x - look.x, wz = this.guide.y - look.z;
        const c = Math.cos(this.camYaw), s = Math.sin(this.camYaw);
        const ang = Math.atan2(wx * s + wz * c, wx * c - wz * s);      // the ground seen from the camera
        const cx = this.width / 2, cy = (top + bottom) / 2;
        const k = Math.min((cx - 34) / Math.max(0.001, Math.abs(Math.cos(ang))), ((bottom - top) / 2 - 12) / Math.max(0.001, Math.abs(Math.sin(ang))));
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * (k + Math.sin(this.time * 5) * 3), cy + Math.sin(ang) * (k + Math.sin(this.time * 5) * 3));
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(28, 34, 22, 0.86)';
        ctx.fill();
        ctx.strokeStyle = '#f7cf6a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(-5, -8); ctx.lineTo(-1, 0); ctx.lineTo(-5, 8);
        ctx.closePath();
        ctx.fillStyle = '#ffdf7e';
        ctx.fill();
        ctx.restore();
      }
    }

    // Virtual joystick overlay when dragging
    if (joystick && joystick.active) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(joystick.originX, joystick.originY, 44, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20, 34, 27, 0.38)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 232, 198, 0.52)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(joystick.curX, joystick.curY, 19, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(126, 227, 155, 0.78)';
      ctx.fill();
      ctx.restore();
    }
  }

  useCharacters(cast) {
    this.cast = cast;
    // Mimo: the purple one, a sprout on the head and the aura of the active power
    const mimo = cast.make('mimo');
    mimo.mesh.material = mimo.mesh.material.clone();   // tinted by the powers, alone
    mimo.baseColor = mimo.mesh.material.color.clone();
    if (mimo.core) {
      // the own model: the powers light up the chest core, the body keeps its colours
      mimo.core.material = mimo.core.material.clone();
      mimo.coreEmissive = mimo.core.material.emissive.clone();
      mimo.coreIntensity = mimo.core.material.emissiveIntensity;
    }
    const sprout = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.12, 6), getMat(0x459c52, { roughness: 0.5 }));
    stem.position.y = 0.06;
    sprout.add(stem);
    const leafGeo = new THREE.SphereGeometry(0.075, 8, 6);
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(leafGeo, getMat(0x7be87f, { roughness: 0.45 }));
      leaf.position.set(sx * 0.07, 0.13, 0);
      leaf.rotation.z = -sx * 0.45;
      leaf.scale.set(1.25, 0.42, 0.7);
      sprout.add(leaf);
    }
    if (!mimo.custom) mimo.attach('head', sprout, 0, 0.96, 0);   // the own model has its leaves
    const auraMat = new THREE.MeshBasicMaterial({ color: 0x79e087, transparent: true, opacity: 0.3, depthWrite: false });
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), auraMat);
    aura.position.y = 0.48;
    aura.visible = false;
    mimo.root.add(aura);
    mimo.aura = aura;
    mimo.auraMat = auraMat;
    mimo.play('idle');
    // Orsola: glasses and lab coat, a crown of leaves, the quest beacon
    const prof = cast.make('prof', 1.12);
    const crown = new THREE.Group();
    const tuft = new THREE.SphereGeometry(0.09, 8, 6);
    const greens = [0x2f6b43, 0x4a945f, 0x74c27c];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const t = new THREE.Mesh(tuft, getMat(greens[i % 3], { roughness: 0.6 }));
      t.position.set(Math.sin(a) * 0.17, 0, Math.cos(a) * 0.15);
      t.scale.set(1, 0.7, 1);
      crown.add(t);
    }
    prof.attach('head', crown, 0, 1.12, 0);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), getMat(0xe0a54a, { roughness: 0.6 }));
    scarf.rotation.x = Math.PI / 2;
    prof.attach('torso', scarf, 0, 0.62, 0);
    const beacon = this.profMesh.userData.beacon;
    beacon.position.y = 0.05;
    prof.root.add(beacon);
    prof.play('idle');
    this.scene.remove(this.mimoMesh);
    this.scene.remove(this.profMesh);
    this.scene.add(mimo.root, prof.root);
    this.mimo = mimo;
    this.prof = prof;
  }

  animateCast(sim, dt, joystick) {
    const player = sim.state.player;
    const m = this.mimo;
    // speed from the real movement: the clip follows the feet
    const last = this.lastPlayer || { x: player.x, y: player.y };
    const speed = dt > 0 ? Math.hypot(player.x - last.x, player.y - last.y) / dt : 0;
    this.lastPlayer = { x: player.x, y: player.y };
    m.root.position.set(player.x, 0, player.y);
    if (Math.hypot(player.facingX, player.facingY) > 0.01) {
      const target = Math.atan2(player.facingX, player.facingY);
      let d = target - m.root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      m.root.rotation.y += d * Math.min(1, dt * 14);
    }
    if (speed > 3) m.play('sprint', 0.15, speed / 4.6);
    else if (speed > 0.3) m.play('walk', 0.15, Math.max(0.7, speed / 1.6));
    else m.play('idle', 0.25);
    const g = sim.gestures;
    if (g && g.mimo.seq !== this.seenGesture.mimo) { this.seenGesture.mimo = g.mimo.seq; m.gesture(g.mimo.name); }
    if (g && g.prof.seq !== this.seenGesture.prof) { this.seenGesture.prof = g.prof.seq; this.prof.gesture(g.prof.name); }
    const pMeta = player.morphPower ? POWERS.find((p) => p.id === player.morphPower) : null;
    if (pMeta && m.core) {
      m.core.material.emissive.set(pMeta.color);
      m.core.material.emissiveIntensity = 1.1 + Math.sin(this.time * 16) * 0.35;
      m.aura.visible = true;
      m.auraMat.color.set(pMeta.color);
      m.aura.scale.setScalar(1 + Math.sin(this.time * 16) * 0.12);
    } else if (m.core) {
      m.core.material.emissive.copy(m.coreEmissive);
      m.core.material.emissiveIntensity = m.coreIntensity * (0.85 + Math.sin(this.time * 2.2) * 0.15);
      m.aura.visible = false;
    } else if (pMeta) {
      m.mesh.material.color.copy(m.baseColor).lerp(new THREE.Color(pMeta.color), 0.45);
      m.aura.visible = true;
      m.auraMat.color.set(pMeta.color);
      m.aura.scale.setScalar(1 + Math.sin(this.time * 16) * 0.12);
    } else {
      m.mesh.material.color.copy(m.baseColor);
      m.aura.visible = false;
    }
    m.update(dt);

    const p = this.prof;
    p.root.position.set(sim.profPos.x, 0, sim.profPos.y);
    p.root.rotation.y = Math.atan2(player.x - sim.profPos.x, player.y - sim.profPos.y);
    const beacon = this.profMesh.userData.beacon;
    beacon.visible = !!sim.getCurrentQuest();
    beacon.rotation.y = this.time * 2;
    p.update(dt);

    // the Custodi come back: their place comes from the simulation, here only body and gestures
    const here = new Set();
    for (const v of sim.visitorsHere || []) {
      here.add(v.id);
      let e = this.visitors.get(v.id);
      if (!e) {
        if (!this.cast.ids.includes(v.id)) continue;
        e = { actor: this.cast.make(v.id), last: { x: v.x, y: v.y }, seen: 0, waved: -99 };
        e.actor.root.position.set(v.x, 0, v.y);
        e.actor.play('idle');
        this.scene.add(e.actor.root);
        this.visitors.set(v.id, e);
      }
      const a = e.actor;
      const sp = dt > 0 ? Math.hypot(v.x - e.last.x, v.y - e.last.y) / dt : 0;
      if (sp > 0.05) a.root.rotation.y = Math.atan2(v.x - e.last.x, v.y - e.last.y);
      e.last = { x: v.x, y: v.y };
      a.root.position.set(v.x, 0, v.y);
      const near = Math.hypot(player.x - v.x, player.y - v.y) < 1.6;
      if (near) {
        // turn to Mimo, and wave the first time
        const want = Math.atan2(player.x - v.x, player.y - v.y);
        let d = want - a.root.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        a.root.rotation.y += d * Math.min(1, dt * 8);
        if (this.time - e.waved > 12) { e.waved = this.time; a.gesture('emote-yes', 1.1); }
      }
      if (sp > 0.3) a.play('walk', 0.2, Math.max(0.6, sp / 1.6));
      else a.play('idle', 0.3);
      const gs = g && g[v.id];
      if (gs && gs.seq !== e.seen) { e.seen = gs.seq; a.gesture(gs.name, 1.2); }
      a.update(dt);
    }
    for (const [id, e] of this.visitors) {
      if (!here.has(id)) { this.scene.remove(e.actor.root); this.visitors.delete(id); }
    }
  }

  render(sim, dt, joystick = null) {
    this.time += dt;
    const state = sim.state;
    const region = sim.region;
    const player = state.player;

    // 1. Rebuild terrain on region change, otherwise incremental tile sync
    windTime.value = this.time;
    if (this.currentRegionId !== region.id) {
      this.rebuildRegionScene(region);
    } else if (sim.worldRev !== this.worldRev || this.time >= this.nextScan) {
      // the simulation bumps worldRev on every change it makes; the slow scan catches the rest
      this.nextScan = this.time + 0.4;
      if (this.tilesChanged(region)) this.syncTerrainInstances(region);
      this.batches.sync(region);
    }
    this.worldRev = sim.worldRev;

    // 2. Residents & 3D FX
    this.syncResidents(region);
    this.syncFx3D(sim);

    // 3-4. Gemma and Orsola: Kenney characters, or the sculpted ones while loading
    if (this.mimo) this.animateCast(sim, dt, joystick);
    else {
      // 3. Animate Gemma (squash-stretch hop, facing yaw, morph aura)
      const moving = Math.hypot(player.facingX, player.facingY) > 0.01 && (sim.walkTarget || (joystick && joystick.active));
      const hop = Math.abs(Math.sin(this.time * 9)) * (moving ? 0.14 : 0.025);
      this.mimoMesh.position.set(player.x, hop, player.y);
      const targetYaw = Math.atan2(player.facingX, player.facingY);
      this.mimoMesh.rotation.y = targetYaw;

      const ud = this.mimoMesh.userData;
      const pMeta = player.morphPower ? POWERS.find((p) => p.id === player.morphPower) : null;
      if (pMeta) {
        ud.bodyMat.color.set(pMeta.color);
        ud.aura.visible = true;
        ud.auraMat.color.set(pMeta.color);
        ud.aura.scale.setScalar(1 + Math.sin(this.time * 16) * 0.12);
      } else {
        ud.bodyMat.color.setHex(0xd0a8f7);
        ud.aura.visible = false;
      }

      // 4. Animate Orsola
      this.profMesh.position.set(sim.profPos.x, Math.sin(this.time * 2.5) * 0.04, sim.profPos.y);
      this.profMesh.rotation.y = Math.atan2(player.x - sim.profPos.x, player.y - sim.profPos.y);
      if (this.profMesh.userData.beacon) {
        this.profMesh.userData.beacon.visible = !!sim.getCurrentQuest();
        this.profMesh.userData.beacon.rotation.y = this.time * 2;
      }

    }

    // 5. Animate dynamic objects (windmills, campfires, floating crystals, water)
    this.waterPlane.position.y = -0.14 + Math.sin(this.time * 2.2) * 0.025;
    this.batches.animate(this.time);

    // 6. Reticle & Walk Ring
    const len = Math.hypot(player.facingX, player.facingY) || 1;
    const fx = Math.floor(player.x + (player.facingX / len) * 0.95);
    const fy = Math.floor(player.y + (player.facingY / len) * 0.95);
    if (fx >= 0 && fy >= 0 && fx < MAP_W && fy < MAP_H) {
      this.reticle.visible = true;
      this.reticle.position.set(fx + 0.5, 0.04, fy + 0.5);
      this.reticle.material.color.setHex(state.buildItemId ? 0x86f7a4 : 0xffffff);
      this.reticle.material.opacity = state.buildItemId ? 0.85 : 0.42;
    } else {
      this.reticle.visible = false;
    }

    if (sim.walkTarget) {
      this.walkRing.visible = true;
      this.walkRing.position.set(sim.walkTarget.x, 0.05, sim.walkTarget.y);
      this.walkRing.scale.setScalar(0.9 + Math.sin(this.time * 7) * 0.15);
    } else {
      this.walkRing.visible = false;
    }

    // the guide is read five times a second, the bell hops every frame
    if (!(this.time < this.nextGuide)) { this.nextGuide = this.time + 0.2; this.guide = this.showGuide === false ? null : guideFor(sim); }
    const at = this.guide && this.guide.x !== undefined ? this.guide : null;
    this.guideBell.visible = !!at;
    if (at) {
      const tall = this.guide.x === sim.regionMeta.sanctuaryPos.x + 0.5 && this.guide.y === sim.regionMeta.sanctuaryPos.y + 0.5;
      this.guideBell.position.set(at.x, (tall ? 3.1 : 1.35) + Math.abs(Math.sin(this.time * 3.2)) * 0.22, at.y);
      this.guideBell.rotation.z = Math.sin(this.time * 6.4) * 0.22;
    }

    // 7. Smooth Camera Orbit Follow + Shadow Sun Tracking
    let diff = this.targetCamYaw - this.camYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.camYaw += diff * Math.min(1, dt * 7);

    const k = Math.min(1, dt * 7);
    this.camLookAt.x += (player.x - this.camLookAt.x) * k;
    this.camLookAt.z += (player.y - this.camLookAt.z) * k;

    this.camera.position.set(
      this.camLookAt.x + Math.sin(this.camYaw) * this.camDist,
      this.camHeight,
      this.camLookAt.z + Math.cos(this.camYaw) * this.camDist
    );
    this.camera.lookAt(this.camLookAt.x, 0.2, this.camLookAt.z);

    this.sunLight.position.set(this.camLookAt.x + 10, 19, this.camLookAt.z + 9);
    this.sunLight.target.position.set(this.camLookAt.x, 0, this.camLookAt.z);

    // 8. Atmosphere & Weather
    const period = getTimePeriod(state.timeOfDay);
    this.updateAtmosphere(state, region, dt);
    this.updateWeather3D(state.weather, period.id, dt, REGIONS_BY_ID[region.id].air);

    // 9. Render 3D scene + 2D HUD overlay
    this.renderer.render(this.scene, this.camera);
    this.renderOverlay2D(sim, joystick);
  }
}
