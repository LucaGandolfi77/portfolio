/**
 * DarkOrbit Reborn — 2.5D Three.js Renderer + Blender GLB Animation Engine
 */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { clone as cloneSkinned } from '../../_vendor/three-addons/SkeletonUtils.js';
import { DRONE_DESIGNS, FACTIONS, MAPS, SHIP_SKINS, WORLD } from './data.js';

export const WORLD_SCALE = 0.05; // 3600x2600 -> 180x130 Three.js units

const MODEL_PATHS = {
  phoenix:      './assets/models/ships/phoenix.glb',
  liberator:    './assets/models/ships/liberator.glb',
  piranha:      './assets/models/ships/piranha.glb',
  vengeance:    './assets/models/ships/vengeance.glb',
  bigboy:       './assets/models/ships/bigboy.glb',
  hecate:       './assets/models/ships/hecate.glb',
  spearhead:    './assets/models/ships/spearhead.glb',
  goliath:      './assets/models/ships/goliath.glb',
  aegis:        './assets/models/ships/aegis.glb',
  citadel:      './assets/models/ships/citadel.glb',
  drone_iris:   './assets/models/ships/drone_iris.glb',
  pet10:        './assets/models/ships/pet10.glb',
  streuner:     './assets/models/aliens/streuner.glb',
  lordakia:     './assets/models/aliens/lordakia.glb',
  saimon:       './assets/models/aliens/saimon.glb',
  mordon:       './assets/models/aliens/mordon.glb',
  devolarium:   './assets/models/aliens/devolarium.glb',
  sibelon:      './assets/models/aliens/sibelon.glb',
  kristallin:   './assets/models/aliens/kristallin.glb',
  kristallon:   './assets/models/aliens/kristallon.glb',
  cubikon:      './assets/models/aliens/cubikon.glb',
  protegit:     './assets/models/aliens/protegit.glb',
  singularitas: './assets/models/aliens/singularitas.glb',
  interceptor:  './assets/models/aliens/interceptor.glb',
  barracuda:    './assets/models/aliens/barracuda.glb',
  saboteur:     './assets/models/aliens/saboteur.glb',
  annihilator:  './assets/models/aliens/annihilator.glb',
  battleray:    './assets/models/aliens/battleray.glb',
  uber_boss:          './assets/models/aliens/uber_boss.glb',
  blacklight_invoke:  './assets/models/aliens/blacklight_invoke.glb',
  ice_meteoroid:      './assets/models/aliens/ice_meteoroid.glb',
  emperor_kristallon: './assets/models/aliens/emperor_kristallon.glb',
  portal:       './assets/models/structures/portal.glb',
  station:      './assets/models/structures/station.glb',
  blackhole:    './assets/models/structures/blackhole.glb',
  cbs_station:  './assets/models/structures/cbs_station.glb',
  spaceball:    './assets/models/structures/spaceball.glb',
  dreadnought_titan: './assets/models/structures/dreadnought_titan.glb',
  dreadnought_node:  './assets/models/structures/dreadnought_node.glb',
  leviathan_head:    './assets/models/aliens/leviathan_head.glb',
  leviathan_segment: './assets/models/aliens/leviathan_segment.glb',
  beacon:            './assets/models/structures/beacon.glb',
  planet_mars:  './assets/models/structures/planet_mars.glb',
  planet_earth: './assets/models/structures/planet_earth.glb',
  planet_venus: './assets/models/structures/planet_venus.glb',
  planet_nebula:'./assets/models/structures/planet_nebula.glb',
  hangar_bay:   './assets/models/structures/hangar_bay.glb',
  bonus_box:          './assets/models/props/bonus_box.glb',
  cargo_box:          './assets/models/props/cargo_box.glb',
  instant_shield:     './assets/models/vfx/instant_shield.glb',
  smart_bomb:         './assets/models/vfx/smart_bomb.glb',
  emp_pulse:          './assets/models/vfx/emp_pulse.glb',
  mine_tactical:      './assets/models/vfx/mine_tactical.glb',
  repair_pod:         './assets/models/vfx/repair_pod.glb',
};

const SPRITE_2D_KEYS = [
  'phoenix', 'liberator', 'piranha', 'vengeance', 'bigboy', 'hecate', 'spearhead', 'goliath', 'aegis', 'citadel',
  'drone_iris', 'pet10',
  'streuner', 'lordakia', 'saimon', 'mordon', 'devolarium', 'sibelon', 'kristallin', 'kristallon',
  'cubikon', 'protegit', 'singularitas', 'interceptor', 'barracuda', 'saboteur', 'annihilator', 'battleray',
  'uber_boss', 'blacklight_invoke', 'ice_meteoroid', 'emperor_kristallon', 'leviathan_head', 'leviathan_segment',
  'station', 'portal', 'cbs_station', 'spaceball', 'beacon', 'dreadnought_titan', 'dreadnought_node',
  'bonus_box', 'cargo_box', 'repair_pod',
  'planet_mars', 'planet_earth', 'planet_venus', 'planet_nebula',
];

const SPINNING_ALIEN_MODELS = new Set([
  'streuner', 'saimon', 'sibelon', 'kristallin', 'kristallon', 'cubikon', 'protegit',
  'singularitas', 'uber_boss', 'blacklight_invoke', 'ice_meteoroid', 'emperor_kristallon',
]);

export class SpaceRenderer {
  constructor(canvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlay = overlayCanvas;
    this.ctx2d = overlayCanvas.getContext('2d');
    this.templates = new Map();
    this.instances = new Map();
    this.sprites2d = new Map();
    this.tintedSprites2d = new Map();
    this.sprites2dStarted = false;
    this.dmgNums = [];
    this.particles = [];
    this.shockwaves = [];
    this.vfxModels = [];
    this.fx2dParticles = [];
    this.fx2dRings = [];
    this.fx2dExplosions = [];
    this.trails = new Map();
    this.trailAccum = 0;
    this.damageSparkAccum = 0;
    this.shake = 0;
    this.cineCam = false;
    this.mode2d = false;
    this.zoom = 1.0;
    this.cam2d = { x: 400, y: 2000 };
    this.currentMapId = null;
    this.starLayers2d = this._build2DStarLayers();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050816);
    this.scene.fog = new THREE.FogExp2(0x050816, 0.0036);

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.5, 450);
    this.camera.position.set(0, 34, 24);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this._setupLights();
    this._setupEnvironment();

    this.worldGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.scene.add(this.vfxGroup);

    this.laserPool = [];
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const retGeo = new THREE.RingGeometry(1.4, 1.7, 24);
    retGeo.rotateX(-Math.PI / 2);
    this.reticle = new THREE.Mesh(
      retGeo,
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    const wpGeo = new THREE.RingGeometry(0.6, 0.85, 16);
    wpGeo.rotateX(-Math.PI / 2);
    this.waypointMesh = new THREE.Mesh(
      wpGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.waypointMesh.visible = false;
    this.scene.add(this.waypointMesh);

    const invGeo = new THREE.IcosahedronGeometry(2.1, 1);
    this.invulnBubble = new THREE.Mesh(
      invGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.55 })
    );
    this.invulnBubble.visible = false;
    this.scene.add(this.invulnBubble);

    const stormGeo = new THREE.RingGeometry(0.988, 1.0, 72);
    stormGeo.rotateX(-Math.PI / 2);
    this.jpStormRing3D = new THREE.Mesh(
      stormGeo,
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    this.jpStormRing3D.visible = false;
    this.scene.add(this.jpStormRing3D);

    const orbitGeo = new THREE.RingGeometry(0.975, 1.0, 56);
    orbitGeo.rotateX(-Math.PI / 2);
    this.orbitRing3D = new THREE.Mesh(
      orbitGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
    );
    this.orbitRing3D.visible = false;
    this.scene.add(this.orbitRing3D);

    const warpGeo = new THREE.TorusGeometry(2.1, 0.09, 10, 32);
    warpGeo.rotateX(Math.PI / 2);
    this.warpRing = new THREE.Mesh(
      warpGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.warpRing.visible = false;
    this.scene.add(this.warpRing);

    const rngGeo = new THREE.RingGeometry(0.985, 1.0, 64);
    rngGeo.rotateX(-Math.PI / 2);
    this.rangeRing = new THREE.Mesh(
      rngGeo,
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
    );
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);

    this.shieldFlash = 0;
    this.turntable = null;
    this.resize();
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 1.85);
    dir.position.set(25, 45, 20);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rim.position.set(-30, 18, -25);
    this.scene.add(rim);
  }

  _setupEnvironment() {
    const count = 2000;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 480 + (WORLD.WIDTH * WORLD_SCALE) / 2;
      pos[i * 3 + 1] = -4 - Math.random() * 52;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 380 + (WORLD.HEIGHT * WORLD_SCALE) / 2;
      const b = 0.55 + Math.random() * 0.45;
      col[i * 3] = b * (0.85 + Math.random() * 0.15);
      col[i * 3 + 1] = b * (0.88 + Math.random() * 0.12);
      col[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.45, vertexColors: true, transparent: true, opacity: 0.9 })));

    const w = WORLD.WIDTH * WORLD_SCALE;
    const h = WORLD.HEIGHT * WORLD_SCALE;
    const pts = [
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, 0, 0),
      new THREE.Vector3(w, 0, h), new THREE.Vector3(0, 0, h), new THREE.Vector3(0, 0, 0),
    ];
    this.scene.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.7 })
    ));
  }

  _build2DStarLayers() {
    // Deterministic 3-depth irregular parallax starfield (authentic DarkOrbit 2D space feel, zero grid artifacts)
    const layers = [
      { parallax: 0.14, tile: 960, count: 72, stars: [] },
      { parallax: 0.30, tile: 860, count: 54, stars: [] },
      { parallax: 0.52, tile: 780, count: 32, stars: [] },
    ];
    let seed = 133742;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const palette = ['#e2e8f0', '#cbd5e1', '#bae6fd', '#fde68a', '#c7d2fe', '#ffffff'];
    for (let li = 0; li < layers.length; li++) {
      const lyr = layers[li];
      for (let i = 0; i < lyr.count; i++) {
        lyr.stars.push({
          x: rnd() * lyr.tile,
          y: rnd() * lyr.tile,
          r: li === 0 ? (0.7 + rnd() * 0.8) : li === 1 ? (1.0 + rnd() * 0.9) : (1.3 + rnd() * 1.1),
          a: 0.32 + rnd() * 0.62,
          color: palette[Math.floor(rnd() * palette.length)],
        });
      }
    }
    return layers;
  }

  _preload2DSprites() {
    if (this.sprites2dStarted || typeof Image === 'undefined') return;
    this.sprites2dStarted = true;
    for (const key of SPRITE_2D_KEYS) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { this.sprites2d.set(key, img); };
      img.src = `./assets/sprites2d/${key}.png`;
    }
  }

  _get2DSprite(key, tintColor = null) {
    const base = this.sprites2d.get(key);
    if (!base) return null;
    if (!tintColor) return base;
    const cacheKey = `${key}|${tintColor}`;
    const cached = this.tintedSprites2d.get(cacheKey);
    if (cached) return cached;
    if (typeof document === 'undefined') return base;
    const c = document.createElement('canvas');
    c.width = base.naturalWidth || base.width || 128;
    c.height = base.naturalHeight || base.height || 128;
    const g = c.getContext('2d');
    g.drawImage(base, 0, 0, c.width, c.height);
    // Preserve Blender metallic lighting while applying the chosen skin hue cleanly
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.44;
    g.fillStyle = tintColor;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.14;
    g.drawImage(base, 0, 0, c.width, c.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    this.tintedSprites2d.set(cacheKey, c);
    return c;
  }

  async preloadModels(onProgress) {
    this._preload2DSprites();
    const loader = new GLTFLoader();
    const entries = Object.entries(MODEL_PATHS);
    let done = 0;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const gltf = await loader.loadAsync(url);
          this.templates.set(key, gltf);
        } catch (err) {
          console.warn(`[renderer] Fallback for ${key}:`, err);
        } finally {
          done++;
          if (onProgress) onProgress(done / entries.length);
        }
      })
    );
  }

  resize() {
    const ref = this.mode2d ? this.overlay : this.canvas;
    const w = ref.clientWidth || window.innerWidth;
    const h = ref.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.width = Math.floor(w * dpr);
    this.overlay.height = Math.floor(h * dpr);
    this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setMode2D(enabled) {
    this.mode2d = !!enabled;
    this.canvas.style.display = this.mode2d ? 'none' : 'block';
    if (this.mode2d) this._preload2DSprites();
  }

  setZoom(factor) {
    this.zoom = Math.max(0.62, Math.min(1.65, factor));
  }

  adjustZoom(mult) {
    this.setZoom(this.zoom * mult);
  }

  screenToWorld(clientX, clientY) {
    const rect = (this.mode2d ? this.overlay : this.canvas).getBoundingClientRect();
    if (this.mode2d) {
      const dx = ((clientX - rect.left) - rect.width / 2) / this.zoom;
      const dy = ((clientY - rect.top) - rect.height / 2) / this.zoom;
      return { x: this.cam2d.x + dx, y: this.cam2d.y + dy };
    }
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x / WORLD_SCALE, y: hit.z / WORLD_SCALE };
    }
    return null;
  }

  _applyTint(group, primaryHex, accentHex) {
    if (!primaryHex && !accentHex) return;
    group.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const m = obj.material;
      if (primaryHex && m.name === 'MAT_Primary') {
        obj.material = m.clone();
        obj.material.color.set(primaryHex);
      } else if (accentHex && m.name === 'MAT_Accent') {
        obj.material = m.clone();
        obj.material.color.set(accentHex);
      }
    });
  }

  _spawnInstance(id, modelKey, scale = 1.0, tintKey = '', primaryHex = null, accentHex = null) {
    const tpl = this.templates.get(modelKey);
    let group;
    let mixer = null;
    if (tpl) {
      group = cloneSkinned(tpl.scene);
      group.scale.setScalar(scale);
      this._applyTint(group, primaryHex, accentHex);
      if (tpl.animations && tpl.animations.length) {
        mixer = new THREE.AnimationMixer(group);
        for (const clip of tpl.animations) {
          mixer.clipAction(clip).play();
        }
      }
    } else {
      group = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.9 * scale, 0),
        new THREE.MeshStandardMaterial({ color: primaryHex || 0x38bdf8, roughness: 0.4 })
      );
    }
    this.worldGroup.add(group);
    const rec = { group, mixer, modelKey, tintKey };
    this.instances.set(id, rec);
    return rec;
  }

  _syncEntity(id, modelKey, x, y, angle, bank = 0, scale = 1.0, dt = 0.016, timeScale = 1.0, primaryHex = null, accentHex = null) {
    const tintKey = `${primaryHex || ''}_${accentHex || ''}`;
    let rec = this.instances.get(id);
    if (!rec || rec.modelKey !== modelKey || rec.tintKey !== tintKey) {
      if (rec) {
        this.worldGroup.remove(rec.group);
        this.instances.delete(id);
      }
      rec = this._spawnInstance(id, modelKey, scale, tintKey, primaryHex, accentHex);
    }
    rec.group.position.set(x * WORLD_SCALE, 0, y * WORLD_SCALE);
    rec.group.rotation.set(0, -angle - Math.PI / 2, bank);
    if (rec.mixer) {
      rec.mixer.timeScale = timeScale;
      rec.mixer.update(dt);
    }
    return rec;
  }

  _droneOffset(formation, idx, count, baseAngle, shipAngle) {
    if (formation === 'arrow') {
      const side = idx % 2 === 0 ? 1 : -1;
      const row = Math.floor(idx / 2) + 1;
      const ang = shipAngle + Math.PI + side * 0.55;
      return { dx: Math.cos(ang) * (44 * row), dy: Math.sin(ang) * (44 * row) };
    }
    if (formation === 'turtle') {
      const ang = baseAngle * 0.4 + (idx / count) * Math.PI * 2;
      return { dx: Math.cos(ang) * 42, dy: Math.sin(ang) * 42 };
    }
    if (formation === 'diamond') {
      const ang = (idx / Math.max(1, count)) * Math.PI * 2;
      return { dx: Math.cos(ang) * 68, dy: Math.sin(ang) * 68 };
    }
    if (formation === 'moth') {
      const side = idx % 2 === 0 ? 1 : -1;
      const ang = shipAngle + (Math.PI / 2) * side;
      return { dx: Math.cos(ang) * (54 + idx * 10), dy: Math.sin(ang) * (54 + idx * 10) };
    }
    const ang = baseAngle + (idx / Math.max(1, count)) * Math.PI * 2;
    return { dx: Math.cos(ang) * 58, dy: Math.sin(ang) * 58 };
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'explosion') {
        this.shake = Math.min(1.2, this.shake + 0.45);
        this._spawnBurst(ev.x, ev.y, 0xf97316, 22);
        if (this.mode2d) {
          this.fx2dExplosions.push({ x: ev.x, y: ev.y, r: 10, maxR: 54, life: 0.65, maxLife: 0.65, color: '#fb923c' });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 6, maxR: 72, life: 0.55, maxLife: 0.55, color: '#facc15', width: 2.5 });
        }
      } else if (ev.type === 'nuke' || ev.type === 'smartbomb') {
        this.shake = 1.6;
        this._spawnBurst(ev.x, ev.y, 0xf43f5e, 34);
        this._spawnShockwave(ev.x, ev.y, 0xfb923c, (ev.radius || 280) * WORLD_SCALE);
        this._spawnBlenderVfx('smart_bomb', ev.x, ev.y, 1.0, 1.0);
        if (this.mode2d) {
          this.fx2dExplosions.push({ x: ev.x, y: ev.y, r: 18, maxR: Math.min(260, (ev.radius || 260) * 0.7), life: 0.85, maxLife: 0.85, color: '#f43f5e' });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 14, maxR: ev.radius || 320, life: 0.85, maxLife: 0.85, color: '#fb923c', width: 5 });
        }
      } else if (ev.type === 'empPulse') {
        this.shake = 1.2;
        this._spawnShockwave(ev.x, ev.y, 0x38bdf8, (ev.radius || 340) * WORLD_SCALE);
        this._spawnBlenderVfx('emp_pulse', ev.x, ev.y, 1.0, 1.0);
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 12, maxR: ev.radius || 360, life: 0.8, maxLife: 0.8, color: '#38bdf8', width: 4.5 });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 6, maxR: (ev.radius || 360) * 0.65, life: 0.65, maxLife: 0.65, color: '#e0f2fe', width: 2 });
        }
      } else if (ev.type === 'instantShield') {
        this._spawnBurst(ev.x, ev.y, 0xfacc15, 14);
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 14, maxR: 62, life: 0.55, maxLife: 0.55, color: '#facc15', width: 3 });
        }
      } else if (ev.type === 'shieldHit') {
        this.shieldFlash = 0.28;
      } else if (ev.type === 'shieldBreak') {
        this.shake = Math.min(1.4, this.shake + 0.32);
        this._spawnBurst(ev.x, ev.y, 0x38bdf8, 18);
        this._spawnShockwave(ev.x, ev.y, 0x7dd3fc, Math.max(2.2, (ev.size || 28) * 2.2 * WORLD_SCALE));
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 10, maxR: (ev.size || 28) * 2.4, life: 0.42, maxLife: 0.42, color: '#7dd3fc', width: 3.5 });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 6, maxR: (ev.size || 28) * 1.6, life: 0.3, maxLife: 0.3, color: '#ffffff', width: 2 });
        }
      } else if (ev.type === 'shake') {
        this.shake = Math.min(1.6, Math.max(this.shake, ev.intensity || 0.35));
      } else if (ev.type === 'pulsar') {
        this.shake = 1.1;
        this._spawnShockwave(ev.x, ev.y, 0xc084fc, 38);
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 22, maxR: 520, life: 0.95, maxLife: 0.95, color: '#c084fc', width: 4 });
        }
      } else if (ev.type === 'impact') {
        if (this.mode2d) {
          if (ev.shieldHit) {
            this.fx2dRings.push({ x: ev.x, y: ev.y, r: Math.max(10, (ev.size || 24) * 0.55), maxR: Math.max(26, (ev.size || 24) * 1.15), life: 0.24, maxLife: 0.24, color: '#38bdf8', width: 2.6 });
          }
          this._spawnBurst(ev.x, ev.y, ev.shieldHit ? 0x38bdf8 : 0xf97316, ev.shieldHit ? 5 : 7);
        } else {
          this._spawnBurst(ev.x, ev.y, ev.shieldHit ? 0x38bdf8 : 0xf97316, 4);
        }
      } else if (ev.type === 'muzzleFlash') {
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 3, maxR: 15, life: 0.12, maxLife: 0.12, color: ev.color || '#38bdf8', width: 2.2 });
        }
      } else if (ev.type === 'dmgNum') {
        const isNumeric = typeof ev.amount === 'number' || /^\d+$/.test(String(ev.amount));
        this.dmgNums.push({
          x: ev.x + (Math.random() - 0.5) * 20,
          y: ev.y - 10,
          vx: (Math.random() - 0.5) * 24,
          txt: `${ev.amount}`,
          // All numeric combat damage renders in bold classic DarkOrbit / War Universe crimson red!
          color: isNumeric ? '#ff2e2e' : (ev.color || '#facc15'),
          isNumeric,
          isCrit: !!ev.isCrit,
          life: 0.95,
          maxLife: 0.95,
        });
      }
    }
  }

  _spawnBlenderVfx(modelKey, wx, wy, scale = 1.0, life = 1.0) {
    if (this.mode2d) return;
    const tpl = this.templates.get(modelKey);
    if (!tpl) return;
    const group = cloneSkinned(tpl.scene);
    group.scale.setScalar(scale);
    group.position.set(wx * WORLD_SCALE, 0.1, wy * WORLD_SCALE);
    let mixer = null;
    if (tpl.animations && tpl.animations.length) {
      mixer = new THREE.AnimationMixer(group);
      for (const clip of tpl.animations) mixer.clipAction(clip).play();
    }
    this.vfxGroup.add(group);
    this.vfxModels.push({ group, mixer, life });
  }

  _spawnShockwave(wx, wy, color, maxRadius) {
    if (this.mode2d) return;
    const geo = new THREE.RingGeometry(0.7, 1.0, 48);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    mesh.position.set(wx * WORLD_SCALE, 0.12, wy * WORLD_SCALE);
    this.vfxGroup.add(mesh);
    this.shockwaves.push({ mesh, maxRadius, life: 0.9, maxLife: 0.9 });
  }

  _spawnBurst(wx, wy, color, count) {
    if (this.mode2d) {
      const hex = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color;
      const n = Math.min(26, count);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 35 + Math.random() * 140;
        const life = 0.35 + Math.random() * 0.45;
        this.fx2dParticles.push({
          x: wx, y: wy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 2.6,
          color: hex,
          life, maxLife: life,
        });
      }
      if (this.fx2dParticles.length > 220) this.fx2dParticles.splice(0, this.fx2dParticles.length - 220);
      return;
    }
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 8;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      mesh.position.set(wx * WORLD_SCALE, 0.2, wy * WORLD_SCALE);
      this.vfxGroup.add(mesh);
      this.particles.push({ mesh, vx: Math.cos(ang) * spd, vz: Math.sin(ang) * spd, vy: (Math.random() - 0.5) * 3, life: 0.6 });
    }
  }

  render(state, dt, timeNow) {
    if (!state) return;
    const m = MAPS[state.mapId];

    // Battery-saver flat 2D mode: skips all WebGL rendering completely!
    if (this.mode2d) {
      this._render2D(state, m, dt, timeNow);
      return;
    }

    if (this.currentMapId !== state.mapId) {
      this.currentMapId = state.mapId;
      const tint = m.bgTint || 0x050816;
      this.scene.background.setHex(tint);
      this.scene.fog.color.setHex(tint);
    }

    const activeIds = new Set();

    // Background 3D Planet
    if (m.planet) {
      const pid = `planet_${m.id}`;
      activeIds.add(pid);
      const rec = this._syncEntity(pid, m.planet, WORLD.WIDTH * 0.52, WORLD.HEIGHT * 0.45, 0, 0, 2.6, dt, 0.35);
      rec.group.position.y = -28;
    }

    // Player Ship + Skin
    const p = state.player;
    const skin = SHIP_SKINS[state.skinId] || SHIP_SKINS.default;
    if (p.alive) {
      activeIds.add('player');
      const rec = this._syncEntity('player', state.shipId, p.x, p.y, p.angle, p.bank, 1.0, dt, p.boosting ? 2.2 : 1.0, skin.primary, skin.accent);
      rec.group.visible = p.cloakTimer <= 0 || Math.floor(timeNow * 10) % 2 === 0;
      if (state.jumpTimer > 0) {
        const prog = 1 - Math.min(1, state.jumpTimer / 3.0);
        rec.group.scale.set(1 - prog * 0.25, 1, 1 + prog * 1.1);
        this.warpRing.visible = true;
        this.warpRing.position.set(p.x * WORLD_SCALE, 0.25, p.y * WORLD_SCALE);
        this.warpRing.rotation.z = timeNow * 6;
        const s = 1.6 - prog * 0.9;
        this.warpRing.scale.setScalar(Math.max(0.35, s));
      } else {
        rec.group.scale.setScalar(1.0);
        this.warpRing.visible = false;
      }

      const droneDesign = DRONE_DESIGNS[state.droneDesign] || DRONE_DESIGNS.none;
      for (let i = 0; i < state.drones; i++) {
        const did = `drone_${i}`;
        activeIds.add(did);
        const { dx, dy } = this._droneOffset(state.droneFormation, i, state.drones, state.droneAngle, p.angle);
        this._syncEntity(did, 'drone_iris', p.x + dx, p.y + dy, p.angle, 0, 0.9, dt, 1.0, droneDesign.color, droneDesign.color);
      }

      if (state.pet?.owned && state.pet.respawnTimer <= 0) {
        activeIds.add('pet10');
        this._syncEntity('pet10', 'pet10', state.pet.x, state.pet.y, state.pet.angle, 0, 1.05, dt, 1.2);
      }
    }

    if (p.alive && p.invulnTimer > 0) {
      activeIds.add('player_shield_vfx');
      this._syncEntity('player_shield_vfx', 'instant_shield', p.x, p.y, 0, 0, 1.15, dt, 1.4);
    }

    // Rival & Allied AI Pilots (with unique skins, cloak shimmer & PRO drone formations!)
    for (const pl of state.pilots) {
      if (pl.cloakTimer > 0 && pl.faction !== state.faction) continue;
      activeIds.add(pl.id);
      const skin = SHIP_SKINS[pl.skinId] || SHIP_SKINS.default;
      const facColor = FACTIONS[pl.faction]?.color || '#e2e8f0';
      const rec = this._syncEntity(pl.id, pl.model, pl.x, pl.y, pl.angle, pl.bank, 1.0, dt, pl.cfg === 2 ? 1.8 : 1.0, skin.primary, skin.accent || facColor);
      rec.group.visible = pl.cloakTimer <= 0 || Math.floor(timeNow * 10) % 2 === 0;
      if (pl.isPro && pl.drones > 0 && state.pilots.length <= 24) {
        const dCount = Math.min(3, pl.drones);
        for (let i = 0; i < dCount; i++) {
          const did = `${pl.id}_dr_${i}`;
          activeIds.add(did);
          const { dx, dy } = this._droneOffset(pl.formation || 'arrow', i, dCount, state.droneAngle, pl.angle);
          this._syncEntity(did, 'drone_iris', pl.x + dx * 0.85, pl.y + dy * 0.85, pl.angle, 0, 0.72, dt, 1.0, facColor, facColor);
        }
      }
      if (pl.invulnTimer > 0) {
        const shId = `${pl.id}_shield_vfx`;
        activeIds.add(shId);
        this._syncEntity(shId, 'instant_shield', pl.x, pl.y, 0, 0, 1.1, dt, 1.4);
      }
    }

    if (m.station) {
      const sid = `station_${m.id}`;
      activeIds.add(sid);
      this._syncEntity(sid, 'station', m.station.x, m.station.y, 0, 0, 2.2, dt, 1.0);
    }
    for (const portal of m.portals) {
      activeIds.add(portal.id);
      this._syncEntity(portal.id, 'portal', portal.x, portal.y, 0, 0, 1.5, dt, 1.0);
    }
    if (m.blackHole) {
      const bid = `bh_${m.id}`;
      activeIds.add(bid);
      this._syncEntity(bid, 'blackhole', m.blackHole.x, m.blackHole.y, 0, 0, 2.4, dt, 1.0);
    }

    if (state.cbs?.built && state.mapId === '4-4') {
      activeIds.add('cbs_44');
      this._syncEntity('cbs_44', 'cbs_station', state.cbs.x, state.cbs.y, 0, 0, 2.0, dt, 1.0, null, FACTIONS[state.cbs.faction]?.color);
    }

    if (state.spaceball) {
      activeIds.add('spaceball');
      this._syncEntity('spaceball', 'spaceball', state.spaceball.x, state.spaceball.y, 0, 0, 1.6, dt, 1.2);
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      activeIds.add('dread_core');
      this._syncEntity('dread_core', 'dreadnought_titan', dn.x, dn.y, -Math.PI / 2, 0, 2.5, dt, 1.0);
      if (!dn.shieldsDown) {
        activeIds.add('dread_shield_dome');
        this._syncEntity('dread_shield_dome', 'instant_shield', dn.x, dn.y, 0, 0, 5.2, dt, 0.7);
      }
      for (const nd of dn.nodes) {
        if (!nd.alive) continue;
        activeIds.add(nd.id);
        this._syncEntity(nd.id, 'dreadnought_node', nd.x, nd.y, 0, 0, 1.4, dt, 1.4);
      }
    }

    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      activeIds.add('lev_head');
      this._syncEntity('lev_head', 'leviathan_head', lv.x, lv.y, lv.angle, 0, 1.95, dt, 1.25);
      for (let i = 0; i < lv.segments.length; i++) {
        const sg = lv.segments[i];
        if (!sg.alive) continue;
        activeIds.add(sg.id);
        this._syncEntity(sg.id, 'leviathan_segment', sg.x, sg.y, sg.angle, 0, Math.max(1.05, 1.75 - i * 0.1), dt, 1.1);
      }
    }

    for (const bc of state.beacons || []) {
      activeIds.add(bc.id);
      const bCol = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#94a3b8';
      this._syncEntity(bc.id, 'beacon', bc.x, bc.y, 0, 0, 1.5, dt, 1.0, null, bCol);
    }

    for (const mn of state.mines || []) {
      activeIds.add(mn.id);
      this._syncEntity(mn.id, 'mine_tactical', mn.x, mn.y, 0, 0, 1.0, dt, 1.4);
    }

    if (state.repairPod) {
      activeIds.add('repair_pod');
      this._syncEntity('repair_pod', 'repair_pod', state.repairPod.x, state.repairPod.y, 0, 0, 1.35, dt, 1.2);
    }

    for (const a of state.aliens) {
      activeIds.add(a.id);
      this._syncEntity(a.id, a.model, a.x, a.y, a.angle, 0, a.size / 22, dt, a.attackAnim > 0 ? 2.4 : 1.0);
    }

    for (const box of state.boxes) {
      activeIds.add(box.id);
      const mKey = box.kind === 'cargoBox' ? 'cargo_box' : 'bonus_box';
      const tint = box.kind === 'palladium' ? '#c084fc' : box.kind === 'pirateBootyBox' ? '#facc15' : null;
      this._syncEntity(box.id, mKey, box.x, box.y, 0, 0, box.kind === 'palladium' ? 0.85 : 0.95, dt, 1.0, tint, tint);
    }

    for (const [id, rec] of this.instances.entries()) {
      if (!activeIds.has(id)) {
        this.worldGroup.remove(rec.group);
        this.instances.delete(id);
      }
    }

    const dn = state.dreadnought?.alive ? state.dreadnought : null;
    const lv = state.leviathan?.alive ? state.leviathan : null;
    const tgt = (dn && state.targetId === dn.id ? dn : null)
      || (dn ? dn.nodes.find((n) => n.alive && n.id === state.targetId) : null)
      || (lv && state.targetId === lv.id ? lv : null)
      || (lv ? lv.segments.find((sg) => sg.alive && sg.id === state.targetId) : null)
      || state.aliens.find((a) => a.id === state.targetId)
      || state.pilots.find((pl) => pl.id === state.targetId);
    if (tgt) {
      this.reticle.visible = true;
      this.reticle.position.set(tgt.x * WORLD_SCALE, 0.05, tgt.y * WORLD_SCALE);
      this.reticle.rotation.z = timeNow * 2.2;
      const effRange = (tgt.id === 'dread_core' || tgt.id?.startsWith('dread_node') || tgt.id === 'lev_head' || tgt.id?.startsWith('lev_seg'))
        ? (state.playerRangeHint || 330) + 130
        : (state.playerRangeHint || 330);
      const inRange = Math.hypot(tgt.x - p.x, tgt.y - p.y) <= effRange;
      this.rangeRing.visible = p.alive;
      this.rangeRing.position.set(p.x * WORLD_SCALE, 0.04, p.y * WORLD_SCALE);
      this.rangeRing.scale.setScalar(effRange * WORLD_SCALE);
      this.rangeRing.material.color.setHex(inRange ? 0x4ade80 : 0xf59e0b);
      if (state.autoOrbit && p.alive) {
        const isGiant = tgt.id === 'dread_core' || tgt.id?.startsWith('dread_node') || tgt.id === 'lev_head' || tgt.id?.startsWith('lev_seg');
        const orbR = Math.max(245, (state.playerRangeHint || 330) - 45 + (isGiant ? 115 : 0));
        this.orbitRing3D.visible = true;
        this.orbitRing3D.position.set(tgt.x * WORLD_SCALE, 0.06, tgt.y * WORLD_SCALE);
        this.orbitRing3D.scale.setScalar(orbR * WORLD_SCALE);
        this.orbitRing3D.material.opacity = 0.45 + Math.sin(timeNow * 5) * 0.2;
      } else {
        this.orbitRing3D.visible = false;
      }
    } else {
      this.reticle.visible = false;
      this.rangeRing.visible = false;
      this.orbitRing3D.visible = false;
    }

    // 3D Jackpot Shrinking Radiation Storm Ring
    if (state.event?.type === 'jackpot' && state.event.zoneCenter && state.event.zoneRadius) {
      this.jpStormRing3D.visible = true;
      this.jpStormRing3D.position.set(
        state.event.zoneCenter.x * WORLD_SCALE,
        0.12,
        state.event.zoneCenter.y * WORLD_SCALE,
      );
      this.jpStormRing3D.scale.setScalar(state.event.zoneRadius * WORLD_SCALE);
      this.jpStormRing3D.material.opacity = 0.55 + Math.sin(timeNow * 5) * 0.25;
    } else {
      this.jpStormRing3D.visible = false;
    }

    if (state.waypoint) {
      this.waypointMesh.visible = true;
      this.waypointMesh.position.set(state.waypoint.x * WORLD_SCALE, 0.04, state.waypoint.y * WORLD_SCALE);
      const s = 1 + Math.sin(timeNow * 6) * 0.15;
      this.waypointMesh.scale.set(s, s, 1);
    } else {
      this.waypointMesh.visible = false;
    }

    while (this.laserPool.length) {
      this.vfxGroup.remove(this.laserPool.pop());
    }

    // Update & render glowing thruster engine trails + low-HP hull smoke/sparks
    this._updateTrailsAndSparks(state, dt, true);
    for (const [, pts] of this.trails.entries()) {
      if (pts.length < 2) continue;
      const vecs = pts.map((pt) => new THREE.Vector3(pt.x * WORLD_SCALE, 0.08, pt.y * WORLD_SCALE));
      const last = pts[pts.length - 1];
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(vecs),
        new THREE.LineBasicMaterial({ color: last.color, transparent: true, opacity: last.boost ? 0.9 : 0.55 })
      );
      this.vfxGroup.add(line);
      this.laserPool.push(line);
    }
    const fatLevel = state.skills?.fatLaser || 0;
    for (const l of state.lasers) {
      const v0 = new THREE.Vector3(l.x0 * WORLD_SCALE, 0.25, l.y0 * WORLD_SCALE);
      const v1 = new THREE.Vector3(l.x1 * WORLD_SCALE, 0.25, l.y1 * WORLD_SCALE);
      const scale = l.scale || (fatLevel > 0 ? 1 + fatLevel * 0.25 : 1.0);
      if (scale > 1.15) {
        const dir = new THREE.Vector3().subVectors(v1, v0);
        const len = dir.length();
        if (len > 0.01) {
          const radius = 0.045 * scale;
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, len, 6),
            new THREE.MeshBasicMaterial({ color: l.color })
          );
          beam.position.copy(v0).addScaledVector(dir, 0.5);
          beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          this.vfxGroup.add(beam);
          this.laserPool.push(beam);
          if (scale >= 2.1) {
            const glow = new THREE.Mesh(
              new THREE.CylinderGeometry(radius * 2.1, radius * 2.1, len, 6),
              new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: 0.28 })
            );
            glow.position.copy(beam.position);
            glow.quaternion.copy(beam.quaternion);
            this.vfxGroup.add(glow);
            this.laserPool.push(glow);
          }
        }
      } else {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([v0, v1]),
          new THREE.LineBasicMaterial({ color: l.color })
        );
        this.vfxGroup.add(line);
        this.laserPool.push(line);
      }
    }

    // Magnetic Tractor Beams pulling Bonus Boxes
    for (const tb of state.tractorBeams || []) {
      const v0 = new THREE.Vector3(tb.x0 * WORLD_SCALE, 0.2, tb.y0 * WORLD_SCALE);
      const v1 = new THREE.Vector3(tb.x1 * WORLD_SCALE, 0.2, tb.y1 * WORLD_SCALE);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([v0, v1]),
        new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
      );
      this.vfxGroup.add(line);
      this.laserPool.push(line);
    }

    for (const pr of state.projectiles) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(pr.isHellstorm ? 0.32 : 0.28, 6, 6),
        new THREE.MeshBasicMaterial({ color: pr.color })
      );
      dot.position.set(pr.x * WORLD_SCALE, 0.3, pr.y * WORLD_SCALE);
      this.vfxGroup.add(dot);
      this.laserPool.push(dot);
      if (pr.trail && pr.trail.length >= 2) {
        const vecs = pr.trail.map((pt) => new THREE.Vector3(pt.x * WORLD_SCALE, 0.28, pt.y * WORLD_SCALE));
        const tLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(vecs),
          new THREE.LineBasicMaterial({ color: pr.color, transparent: true, opacity: 0.72 })
        );
        this.vfxGroup.add(tLine);
        this.laserPool.push(tLine);
      }
    }

    for (let i = this.vfxModels.length - 1; i >= 0; i--) {
      const vm = this.vfxModels[i];
      vm.life -= dt;
      if (vm.life <= 0) {
        this.vfxGroup.remove(vm.group);
        this.vfxModels.splice(i, 1);
      } else if (vm.mixer) {
        vm.mixer.update(dt);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.vfxGroup.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      } else {
        const t = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(1 + t * sw.maxRadius);
        sw.mesh.material.opacity = 1 - t;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.vfxGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      } else {
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.material.opacity = pt.life / 0.6;
      }
    }

    // Camera: Classic 2.5D with subtle Look-Ahead & Zoom OR Cine-Cam behind thrusters!
    const leadX = (p.vx || 0) * 0.24;
    const leadY = (p.vy || 0) * 0.24;
    const camX = (p.x + leadX) * WORLD_SCALE;
    const camZ = (p.y + leadY) * WORLD_SCALE;
    this.shake = Math.max(0, this.shake - dt * 3.5);
    const sx = (Math.random() - 0.5) * this.shake;
    const sz = (Math.random() - 0.5) * this.shake;

    if (this.cineCam) {
      const backX = p.x * WORLD_SCALE - Math.cos(p.angle) * 9.5;
      const backZ = p.y * WORLD_SCALE - Math.sin(p.angle) * 9.5;
      this.camera.position.lerp(new THREE.Vector3(backX + sx, 4.2, backZ + sz), Math.min(1, dt * 7));
      this.camera.lookAt(p.x * WORLD_SCALE + Math.cos(p.angle) * 10, 0.4, p.y * WORLD_SCALE + Math.sin(p.angle) * 10);
    } else {
      const zoomDist = (p.boosting ? 38 : 34) / this.zoom;
      const zOff = 22 / this.zoom;
      this.camera.position.lerp(new THREE.Vector3(camX + sx, zoomDist, camZ + zOff + sz), Math.min(1, dt * 8));
      this.camera.lookAt(camX, 0, camZ);
    }

    this.renderer.render(this.scene, this.camera);
    this._renderOverlay(state, m, dt);
  }

  _project(wx, wy, heightOffset = 1.2) {
    const v = new THREE.Vector3(wx * WORLD_SCALE, heightOffset, wy * WORLD_SCALE);
    v.project(this.camera);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1,
    };
  }

  _renderOverlay(state, m, dt) {
    const ctx = this.ctx2d;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const portal of m.portals) {
      const sc = this._project(portal.x, portal.y, 2.2);
      if (!sc.visible) continue;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`⬡ ${portal.label}`, sc.x, sc.y);
    }

    const drawUnitHud = (u, label, color) => {
      const sc = this._project(u.x, u.y, 1.8);
      if (!sc.visible || sc.x < -60 || sc.x > w + 60 || sc.y < -40 || sc.y > h + 40) return;
      const bw = 48;
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(sc.x - bw / 2, sc.y - 10, bw, 7);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sc.x - bw / 2, sc.y - 10, bw * Math.max(0, u.hp / u.maxHp), 4);
      if (u.maxShield > 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sc.x - bw / 2, sc.y - 6, bw * Math.max(0, u.shield / u.maxShield), 3);
      }
      ctx.fillStyle = u.id === state.targetId ? '#f43f5e' : color;
      ctx.fillText(label, sc.x, sc.y - 14);
    };

    for (const a of state.aliens) {
      drawUnitHud(a, a.name, '#cbd5e1');
    }
    for (const pl of state.pilots) {
      if (pl.cloakTimer > 0 && pl.faction !== state.faction) continue;
      const col = pl.isAceBounty ? '#facc15' : (pl.faction === state.faction ? '#4ade80' : '#fb923c');
      const tag = pl.aiState === 'repairing_at_base' ? `🔧 ${pl.callsign}` : pl.callsign;
      drawUnitHud(pl, tag, col);
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      const sc = this._project(dn.x, dn.y, 3.6);
      if (sc.visible) {
        const bw = 130;
        ctx.fillStyle = 'rgba(15,23,42,0.9)';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw, 9);
        ctx.fillStyle = dn.shieldsDown ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw * Math.max(0, dn.hp / dn.maxHp), 9);
        ctx.fillStyle = dn.shieldsDown ? '#facc15' : '#7dd3fc';
        ctx.fillText(dn.shieldsDown ? `🔥 ${dn.name} (VULNERABLE)` : `🛡 ${dn.name} (DESTROY GENERATORS)`, sc.x, sc.y - 18);
      }
      for (const nd of dn.nodes) {
        if (!nd.alive) continue;
        drawUnitHud(nd, `⚡ ${nd.name}`, '#38bdf8');
      }
    }

    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      const aliveSegs = lv.segments.filter((sg) => sg.alive).length;
      const sc = this._project(lv.x, lv.y, 2.8);
      if (sc.visible) {
        const bw = 126;
        ctx.fillStyle = 'rgba(15,23,42,0.9)';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw, 9);
        ctx.fillStyle = aliveSegs === 0 ? '#f43f5e' : '#c084fc';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw * Math.max(0, lv.hp / lv.maxHp), 6);
        if (lv.maxShield > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sc.x - bw / 2, sc.y - 6, bw * Math.max(0, lv.shield / lv.maxShield), 3);
        }
        ctx.fillStyle = '#e879f9';
        ctx.fillText(aliveSegs === 0 ? `🔥 ${lv.name} (EXPOSED)` : `🐉 ${lv.name} (${aliveSegs} SEGS)`, sc.x, sc.y - 17);
      }
      for (const sg of lv.segments) {
        if (sg.alive) drawUnitHud(sg, sg.name, '#a855f7');
      }
    }

    for (const bc of state.beacons || []) {
      const sc = this._project(bc.x, bc.y, 2.6);
      if (!sc.visible) continue;
      const col = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#cbd5e1';
      ctx.fillStyle = col;
      ctx.fillText(`🚩 ${bc.name} · ${bc.owner ? bc.owner.toUpperCase() : 'NEUTRAL'} (${Math.round(bc.progress)}%)`, sc.x, sc.y - 8);
    }

    // Player Auto-Repair glowing green ring + Pilot Nameplate underneath the ship
    if (state.player?.alive) {
      const pSc = this._project(state.player.x, state.player.y, -0.35);
      if (pSc.visible) {
        if (state.player.autoRepairing || state.player.repairTimer > 0) {
          const tNow = performance.now() * 0.005;
          ctx.save();
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.8)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(pSc.x, pSc.y - 6, 30 + Math.sin(tNow * 2) * 3, tNow, tNow + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        const tag = `[${state.faction.toUpperCase()}] ${state.callsign}`;
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(tag).width + 12;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(pSc.x - tw / 2, pSc.y + 14, tw, 17);
        ctx.fillStyle = FACTIONS[state.faction]?.color || '#38bdf8';
        ctx.fillText(tag, pSc.x, pSc.y + 27);
      }
    }

    // Classic Red Floating Damage Numbers (rise upward, shrink & fade transparently)
    ctx.textAlign = 'center';
    for (let i = this.dmgNums.length - 1; i >= 0; i--) {
      const d = this.dmgNums[i];
      d.life -= dt;
      const maxL = d.maxLife || 0.95;
      const prog = Math.min(1, Math.max(0, 1 - d.life / maxL));
      d.x += (d.vx || 0) * dt;
      d.y -= (44 + prog * 18) * dt;
      if (d.life <= 0) {
        this.dmgNums.splice(i, 1);
        continue;
      }
      const sc = this._project(d.x, d.y, 2.0);
      if (!sc.visible) continue;
      const basePx = d.isCrit ? 22 : (d.isNumeric ? 17 : 14);
      const shrinkScale = 1.25 - 0.73 * prog;
      const fontPx = Math.max(8, Math.round(basePx * shrinkScale));
      const alpha = Math.pow(1 - prog, 1.35);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
      ctx.lineWidth = Math.max(1.8, fontPx * 0.16);
      ctx.strokeStyle = 'rgba(26, 3, 6, 0.92)';
      ctx.strokeText(d.txt, sc.x, sc.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.txt, sc.x, sc.y);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Off-screen edge directional arrows (Target / Portal / Ace / Boss)
    this._drawOffscreenArrows(ctx, w, h, state, m, (wx, wy) => this._project(wx, wy, 1.0));

    if (this.shieldFlash > 0) {
      this.shieldFlash = Math.max(0, this.shieldFlash - dt);
      ctx.strokeStyle = `rgba(56, 189, 248, ${this.shieldFlash * 1.4})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (state.inRadiation || (state.player?.alive && state.player.hp < (state.playerMaxHpHint || 4000) * 0.28)) {
      const pulse = 0.22 + Math.sin(performance.now() * 0.008) * 0.14;
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 16;
      ctx.strokeRect(0, 0, w, h);
    }
  }

  _render2D(state, m, dt, timeNow) {
    const ctx = this.ctx2d;
    const w = this.overlay.clientWidth || window.innerWidth;
    const h = this.overlay.clientHeight || window.innerHeight;
    const p = state.player;
    // Camera Look-Ahead: smoothly lead slightly in direction of flight so mobile players see ahead!
    const targetCamX = p.x + (p.vx || 0) * 0.24;
    const targetCamY = p.y + (p.vy || 0) * 0.24;
    this.cam2d.x += (targetCamX - this.cam2d.x) * Math.min(1, dt * 8);
    this.cam2d.y += (targetCamY - this.cam2d.y) * Math.min(1, dt * 8);
    this.shake = Math.max(0, this.shake - dt * 3.5);
    const sx = (Math.random() - 0.5) * this.shake * 8;
    const sy = (Math.random() - 0.5) * this.shake * 8;

    // 1. Deep space backdrop tinted by sector bgTint
    const tint = m.bgTint || 0x050816;
    const tr = (tint >> 16) & 255;
    const tg = (tint >> 8) & 255;
    const tb = tint & 255;
    ctx.fillStyle = `rgb(${Math.max(4, Math.floor(tr * 0.48))},${Math.max(7, Math.floor(tg * 0.48))},${Math.max(18, Math.floor(tb * 0.52))})`;
    ctx.fillRect(0, 0, w, h);

    // 2. Classic DarkOrbit 2D soft parallax sector nebula clouds
    const nebX1 = w * 0.5 + (WORLD.WIDTH * 0.35 - this.cam2d.x) * 0.12;
    const nebY1 = h * 0.5 + (WORLD.HEIGHT * 0.32 - this.cam2d.y) * 0.12;
    const nebR1 = Math.max(w, h) * 0.62;
    const ng1 = ctx.createRadialGradient(nebX1, nebY1, 10, nebX1, nebY1, nebR1);
    ng1.addColorStop(0, `rgba(${Math.min(255, tr * 2 + 24)},${Math.min(255, tg * 2 + 28)},${Math.min(255, tb * 2 + 52)},0.34)`);
    ng1.addColorStop(0.55, `rgba(${Math.min(255, tr + 14)},${Math.min(255, tg + 18)},${Math.min(255, tb + 38)},0.12)`);
    ng1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng1;
    ctx.fillRect(0, 0, w, h);

    const nebX2 = w * 0.5 + (WORLD.WIDTH * 0.72 - this.cam2d.x) * 0.16;
    const nebY2 = h * 0.5 + (WORLD.HEIGHT * 0.72 - this.cam2d.y) * 0.16;
    const ng2 = ctx.createRadialGradient(nebX2, nebY2, 10, nebX2, nebY2, nebR1 * 0.78);
    ng2.addColorStop(0, `rgba(${Math.min(255, tr + 40)},${Math.min(255, tg + 55)},${Math.min(255, tb + 95)},0.22)`);
    ng2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng2;
    ctx.fillRect(0, 0, w, h);

    // 3. Multi-layer irregular parallax starfield (3 depth bands, zero grid look)
    for (const lyr of this.starLayers2d) {
      const tile = lyr.tile;
      const ox = -(((this.cam2d.x * lyr.parallax) % tile) + tile) % tile;
      const oy = -(((this.cam2d.y * lyr.parallax) % tile) + tile) % tile;
      for (let tx = ox; tx < w + tile; tx += tile) {
        for (let ty = oy; ty < h + tile; ty += tile) {
          for (let i = 0; i < lyr.stars.length; i++) {
            const st = lyr.stars[i];
            const px = tx + st.x;
            const py = ty + st.y;
            if (px < -4 || px > w + 4 || py < -4 || py > h + 4) continue;
            ctx.globalAlpha = st.a;
            ctx.fillStyle = st.color;
            ctx.fillRect(px, py, st.r, st.r);
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    // 4. Parallax Blender background planet (iconic DarkOrbit 2D vista!)
    const planetImg = this._get2DSprite(m.planet || 'planet_earth');
    if (planetImg) {
      const plX = w * 0.5 + (WORLD.WIDTH * 0.54 - this.cam2d.x) * 0.18;
      const plY = h * 0.5 + (WORLD.HEIGHT * 0.44 - this.cam2d.y) * 0.18;
      const plSize = Math.min(440, Math.max(270, Math.min(w, h) * 0.48));
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.drawImage(planetImg, plX - plSize / 2, plY - plSize / 2, plSize, plSize);
      ctx.restore();
    }

    const drawSprite = (key, x, y, drawSize, angle = 0, tintColor = null) => {
      const img = this._get2DSprite(key, tintColor);
      if (!img) return false;
      ctx.save();
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle);
      ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
      return true;
    };

    ctx.save();
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.cam2d.x, -this.cam2d.y);

    // 5. Sector Map Borders & Red Radiation Zone Warning Perimeter (matches actual sector bounds!)
    const mw = m.width || WORLD.WIDTH;
    const mh = m.height || WORLD.HEIGHT;
    const radPad = 85;
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.38)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(radPad, radPad, mw - radPad * 2, mh - radPad * 2);
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, mw, mh);

    // Subtle red radiation danger wash along outer margin
    ctx.fillStyle = 'rgba(220, 38, 38, 0.08)';
    ctx.fillRect(0, 0, mw, radPad);
    ctx.fillRect(0, mh - radPad, mw, radPad);
    ctx.fillRect(0, radPad, radPad, mh - radPad * 2);
    ctx.fillRect(mw - radPad, radPad, radPad, mh - radPad * 2);

    // Jackpot Arena Shrinking Radiation Storm Ring
    if (state.event?.type === 'jackpot' && state.event.zoneCenter && state.event.zoneRadius) {
      const zc = state.event.zoneCenter;
      const zr = state.event.zoneRadius;
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 5;
      ctx.setLineDash([22, 12]);
      ctx.beginPath();
      ctx.arc(zc.x, zc.y, zr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.28)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(zc.x, zc.y, zr + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Station, Portals, Black Hole, CBS, Spaceball, Vortices, 5-3 Palladium Fog
    if (m.palladiumField) {
      const pfTop = Math.round(mh * 0.62);
      const pfH = mh - pfTop - 85;
      const pf = ctx.createLinearGradient(0, pfTop, 0, mh - 85);
      pf.addColorStop(0, 'rgba(168, 85, 247, 0.02)');
      pf.addColorStop(0.5, 'rgba(168, 85, 247, 0.14)');
      pf.addColorStop(1, 'rgba(192, 132, 252, 0.22)');
      ctx.fillStyle = pf;
      ctx.fillRect(100, pfTop, mw - 200, pfH);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.32)';
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 1.8;
      ctx.strokeRect(100, pfTop, mw - 200, pfH);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232, 121, 249, 0.65)';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💎 PALLADIUM FOG FIELD · COLLECT 15 FOR +1 GALAXY GATE ENERGY', mw / 2, pfTop + 26);
    }

    if (m.station) {
      if (m.hasSafeZone) {
        // Lower Home Station Peace Zone aura
        const stGrad = ctx.createRadialGradient(m.station.x, m.station.y, 18, m.station.x, m.station.y, 140);
        stGrad.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        stGrad.addColorStop(0.7, 'rgba(251, 191, 36, 0.08)');
        stGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = stGrad;
        ctx.beginPath();
        ctx.arc(m.station.x, m.station.y, 140, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(74, 222, 128, 0.32)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(m.station.x, m.station.y, 130, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (!drawSprite('station', m.station.x, m.station.y, 126, timeNow * 0.12)) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(m.station.x, m.station.y, 48, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = m.hasSafeZone ? '#fde68a' : '#fda4af';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const stLabel = m.hasSafeZone
        ? '⛨ HOME STATION · SAFE ZONE'
        : m.palladiumExchange
          ? '💎 PIRATE HAVEN · PALLADIUM EXCHANGE (NO SAFE ZONE)'
          : '⚔️ UPPER OUTPOST · NO SAFE ZONE (PVP)';
      ctx.fillText(stLabel, m.station.x, m.station.y - 68);
    }

    for (const pt of m.portals) {
      if (m.hasSafeZone && m.faction && m.faction === state.faction) {
        ctx.strokeStyle = 'rgba(56,189,248,0.28)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 190, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Glowing vortex backdrop + rotating Blender jumpgate sprite
      const pg = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 46);
      pg.addColorStop(0, 'rgba(168, 85, 247, 0.42)');
      pg.addColorStop(0.55, 'rgba(56, 189, 248, 0.24)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 46, 0, Math.PI * 2);
      ctx.fill();

      if (!drawSprite('portal', pt.x, pt.y, 82, timeNow * 0.55)) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 32, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Animated counter-spinning inner energy arcs
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 24, -timeNow * 1.6, -timeNow * 1.6 + Math.PI * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 24, -timeNow * 1.6 + Math.PI, -timeNow * 1.6 + Math.PI * 1.65);
      ctx.stroke();

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⬡ ${pt.label}`, pt.x, pt.y - 46);
    }

    if (m.blackHole) {
      const bh = m.blackHole;
      const bg = ctx.createRadialGradient(bh.x, bh.y, bh.horizon * 0.6, bh.x, bh.y, bh.horizon * 2.4);
      bg.addColorStop(0, 'rgba(255, 123, 41, 0.65)');
      bg.addColorStop(0.45, 'rgba(124, 58, 237, 0.35)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.horizon * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(bh.x, bh.y);
      ctx.rotate(timeNow * 1.1);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, bh.horizon * 1.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-timeNow * 2.4);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, bh.horizon * 1.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.fillStyle = '#020206';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.horizon, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (state.cbs?.built && state.mapId === '4-4') {
      const cbsCol = FACTIONS[state.cbs.faction]?.color || '#38bdf8';
      if (!drawSprite('cbs_station', state.cbs.x, state.cbs.y, 92, timeNow * 0.2, cbsCol)) {
        ctx.strokeStyle = cbsCol;
        ctx.lineWidth = 3;
        ctx.strokeRect(state.cbs.x - 24, state.cbs.y - 24, 48, 48);
      }
      ctx.strokeStyle = cbsCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.cbs.x, state.cbs.y, 52, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.spaceball) {
      if (!drawSprite('spaceball', state.spaceball.x, state.spaceball.y, 64, timeNow * 0.8)) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(state.spaceball.x, state.spaceball.y, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (m.vortices) {
      for (const v of m.vortices) {
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(timeNow * (v.pull > 0 ? 1.4 : -1.4));
        ctx.strokeStyle = v.pull > 0 ? 'rgba(56,189,248,0.55)' : 'rgba(192,132,252,0.55)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      if (!drawSprite('dreadnought_titan', dn.x, dn.y, 380, -Math.PI / 2)) {
        ctx.save();
        ctx.translate(dn.x, dn.y);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = dn.shieldsDown ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -170); ctx.lineTo(155, -80); ctx.lineTo(190, 90);
        ctx.lineTo(110, 155); ctx.lineTo(-110, 155); ctx.lineTo(-190, 90); ctx.lineTo(-155, -80);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (!dn.shieldsDown) {
        const sg = ctx.createRadialGradient(dn.x, dn.y, 160, dn.x, dn.y, 224);
        sg.addColorStop(0, 'rgba(56,189,248,0.03)');
        sg.addColorStop(0.88, 'rgba(56,189,248,0.18)');
        sg.addColorStop(1, 'rgba(56,189,248,0.55)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(dn.x, dn.y, 220, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(125,211,252,0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(dn.x, dn.y, 220, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const nd of dn.nodes) {
        if (!nd.alive) continue;
        if (!drawSprite('dreadnought_node', nd.x, nd.y, 48, timeNow * 1.1)) {
          ctx.fillStyle = '#0ea5e9';
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 7. 2D Sector Control Beacons
    for (const bc of state.beacons || []) {
      const col = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#94a3b8';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.28;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bc.x, bc.y, 220, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (!drawSprite('beacon', bc.x, bc.y, 58, timeNow * 0.45, bc.owner ? col : null)) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(bc.x, bc.y - 18); ctx.lineTo(bc.x + 14, bc.y);
        ctx.lineTo(bc.x, bc.y + 18); ctx.lineTo(bc.x - 14, bc.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🚩 ${bc.owner ? bc.owner.toUpperCase() : 'NEUTRAL'} ${Math.round(bc.progress)}%`, bc.x, bc.y - 32);
    }

    // 8. 2D Articulated Space Leviathan (Blender head & segment sprites)
    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      for (let i = lv.segments.length - 1; i >= 0; i--) {
        const sg = lv.segments[i];
        if (!sg.alive) continue;
        const sz = Math.max(40, 62 - i * 3.8);
        if (!drawSprite('leviathan_segment', sg.x, sg.y, sz, sg.angle)) {
          ctx.fillStyle = '#312e81';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sg.x, sg.y, sz * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      if (!drawSprite('leviathan_head', lv.x, lv.y, 82, lv.angle)) {
        ctx.save();
        ctx.translate(lv.x, lv.y);
        ctx.rotate(lv.angle);
        ctx.fillStyle = '#4c1d95';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(36, 0); ctx.lineTo(-16, -26); ctx.lineTo(-28, 0); ctx.lineTo(-16, 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. 2D Glowing Thruster Trails + Low-HP Hull Smoke/Sparks
    this._updateTrailsAndSparks(state, dt, true);
    for (const [, pts] of this.trails.entries()) {
      if (pts.length < 2) continue;
      const last = pts[pts.length - 1];
      ctx.strokeStyle = last.color;
      ctx.lineWidth = last.boost ? 3.8 : 2.2;
      ctx.globalAlpha = last.boost ? 0.65 : 0.36;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 10. Bonus Boxes, Cargo Boxes, Palladium Crystals (5-3), Mines, Repair Pod, Tractor Beams
    for (const b of state.boxes) {
      if (b.kind === 'palladium') {
        const pulse = 0.8 + Math.sin(timeNow * 6 + b.x * 0.04) * 0.2;
        ctx.fillStyle = 'rgba(192,132,252,0.34)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 12 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e879f9';
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 7);
        ctx.lineTo(b.x + 6, b.y);
        ctx.lineTo(b.x, b.y + 7);
        ctx.lineTo(b.x - 6, b.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        continue;
      }
      const isBooty = b.kind === 'pirateBootyBox';
      const isCargo = b.kind === 'cargoBox';
      const pulse = 0.78 + Math.sin(timeNow * 5 + b.x * 0.05) * 0.22;
      const haloCol = isBooty ? 'rgba(250,204,21,0.34)' : isCargo ? 'rgba(251,146,60,0.30)' : 'rgba(56,189,248,0.34)';
      ctx.fillStyle = haloCol;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 13 * pulse, 0, Math.PI * 2);
      ctx.fill();

      const key = isCargo ? 'cargo_box' : 'bonus_box';
      const tintCol = isBooty ? '#facc15' : null;
      if (!drawSprite(key, b.x, b.y, 24, timeNow * 0.6, tintCol)) {
        ctx.fillStyle = isBooty ? '#facc15' : '#38bdf8';
        ctx.fillRect(b.x - 6, b.y - 6, 12, 12);
      }
    }

    for (const mn of state.mines || []) {
      const pulse = 0.7 + Math.sin(timeNow * 10 + mn.x) * 0.3;
      ctx.fillStyle = `rgba(239,68,68,${0.32 * pulse})`;
      ctx.beginPath();
      ctx.arc(mn.x, mn.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mn.x, mn.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (state.repairPod) {
      const rp = state.repairPod;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.09)';
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(74,222,128,0.55)';
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!drawSprite('repair_pod', rp.x, rp.y, 44, timeNow * 0.9)) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const tb of state.tractorBeams || []) {
      ctx.strokeStyle = 'rgba(34,211,238,0.78)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(tb.x0, tb.y0);
      ctx.lineTo(tb.x1, tb.y1);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Ship sprite renderer with skin tinting + dynamic engine afterburner flare + vector fallback
    const draw2DShip = (x, y, ang, radius, shipId, skin, trimColor, boosting) => {
      const drawSize = radius * 3.15;
      // Dynamic glowing afterburner flame behind engine nozzles
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      const flameLen = (boosting ? radius * 1.15 : radius * 0.55) * (0.9 + Math.sin(timeNow * 28 + x) * 0.14);
      const fg = ctx.createLinearGradient(-radius * 0.7, 0, -radius * 0.7 - flameLen, 0);
      fg.addColorStop(0, boosting ? 'rgba(253,224,71,0.92)' : 'rgba(56,189,248,0.82)');
      fg.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.62, -radius * 0.34);
      ctx.lineTo(-radius * 0.62 - flameLen, 0);
      ctx.lineTo(-radius * 0.62, radius * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const tintCol = skin?.primary || null;
      if (drawSprite(shipId, x, y, drawSize, ang, tintCol)) return;

      // Fallback vector ship while PNG sprite finishes decoding
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = skin?.primary || '#cbd5e1';
      ctx.strokeStyle = trimColor || '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(radius * 1.15, 0);
      ctx.lineTo(-radius * 0.4, -radius * 0.85);
      ctx.lineTo(-radius * 0.8, 0);
      ctx.lineTo(-radius * 0.4, radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // Classic DarkOrbit HP + Shield bars & Nameplate
    const drawBars = (u, label, color, yOff = 30) => {
      const bw = 48;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(u.x - bw / 2 - 1, u.y - yOff - 1, bw + 2, 8);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(u.x - bw / 2, u.y - yOff, bw * Math.max(0, u.hp / Math.max(1, u.maxHp)), 4);
      if (u.maxShield > 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(u.x - bw / 2, u.y - yOff + 4, bw * Math.max(0, u.shield / Math.max(1, u.maxShield)), 2.5);
      }
      ctx.fillStyle = u.id === state.targetId ? '#f43f5e' : color;
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, u.x, u.y - yOff - 5);
    };

    // 11. Aliens, Pirates & Bosses (Blender top-down sprites!)
    for (const a of state.aliens) {
      const spriteKey = a.model || a.typeId;
      const drawSize = Math.max(36, a.size * 2.15);
      const rot = SPINNING_ALIEN_MODELS.has(spriteKey) ? timeNow * (a.isBoss ? 0.55 : 0.9) + a.x * 0.01 : a.angle;
      if (!drawSprite(spriteKey, a.x, a.y, drawSize, rot)) {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.fillStyle = a.isBoss ? '#f43f5e' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(12, a.size * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawBars(a, a.name, a.isBoss ? '#facc15' : '#cbd5e1', Math.max(26, drawSize * 0.48 + 8));
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      drawBars({ x: dn.x, y: dn.y - 165, hp: dn.hp, maxHp: dn.maxHp, shield: 0, maxShield: 0, id: dn.id },
        dn.shieldsDown ? `🔥 ${dn.name}` : `🛡 ${dn.name}`, dn.shieldsDown ? '#facc15' : '#38bdf8', 32);
      for (const nd of dn.nodes) {
        if (nd.alive) drawBars(nd, `⚡ ${nd.name}`, '#38bdf8', 32);
      }
    }

    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      drawBars(lv, `🐉 ${lv.name}`, '#e879f9', 46);
      for (const sg of lv.segments) {
        if (sg.alive) drawBars(sg, sg.name, '#a855f7', 34);
      }
    }

    // 12. AI Pilots (Rivals & Allies with Blender ship sprites, drones, cloak & shield dome)
    for (const pl of state.pilots) {
      if (pl.cloakTimer > 0 && pl.faction !== state.faction) continue;
      const skin = SHIP_SKINS[pl.skinId] || SHIP_SKINS.default;
      const col = FACTIONS[pl.faction]?.color || '#fb923c';
      const trimCol = skin.accent || col;
      if (pl.cloakTimer > 0) ctx.globalAlpha = 0.36;
      draw2DShip(pl.x, pl.y, pl.angle, pl.isPro ? 17 : 15, pl.shipId || 'piranha', skin, trimCol, pl.cfg === 2 || pl.afterburnerTimer > 0);
      ctx.globalAlpha = 1;
      if (pl.isPro && pl.drones > 0) {
        const dCount = Math.min(4, pl.drones);
        for (let i = 0; i < dCount; i++) {
          const { dx, dy } = this._droneOffset(pl.formation || 'arrow', i, dCount, state.droneAngle, pl.angle);
          if (!drawSprite('drone_iris', pl.x + dx * 0.85, pl.y + dy * 0.85, 16, pl.angle, col)) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(pl.x + dx * 0.85, pl.y + dy * 0.85, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (pl.invulnTimer > 0) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (pl.aiState === 'repairing_at_base') {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, 24 + Math.sin(timeNow * 10) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const isGrp = Array.isArray(state.groupIds) && state.groupIds.includes(pl.id);
      const plLabel = pl.aiState === 'repairing_at_base'
        ? `🔧 ${pl.callsign}`
        : isGrp
          ? `👥 ${pl.callsign}`
          : pl.callsign;
      drawBars(pl, plLabel, pl.isAceBounty ? '#facc15' : (pl.faction === state.faction ? '#4ade80' : '#fb923c'), 34);
    }

    // 13. Player Ship (Blender sprite + skin tint + cloak alpha + drones + P.E.T. + nameplate)
    if (p.alive) {
      const skin = SHIP_SKINS[state.skinId] || SHIP_SKINS.default;
      const trimCol = skin.accent || FACTIONS[state.faction].color;
      if (p.cloakTimer > 0) ctx.globalAlpha = 0.36;
      draw2DShip(p.x, p.y, p.angle, 19, state.shipId, skin, trimCol, p.boosting || state.afterburnerTimer > 0);
      ctx.globalAlpha = 1;

      if (p.invulnTimer > 0) {
        const ig = ctx.createRadialGradient(p.x, p.y, 12, p.x, p.y, 34);
        ig.addColorStop(0, 'rgba(250, 204, 21, 0.06)');
        ig.addColorStop(0.8, 'rgba(250, 204, 21, 0.26)');
        ig.addColorStop(1, 'rgba(56, 189, 248, 0.5)');
        ctx.fillStyle = ig;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 33, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Visible Stationary Auto-Repair & Repair-Bot emerald welding aura + orbiting green sparks!
      if (p.autoRepairing || p.repairTimer > 0) {
        const rPulse = 27 + Math.sin(timeNow * 8) * 3;
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, rPulse, timeNow * 2.2, timeNow * 2.2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < 3; k++) {
          const sa = timeNow * 3.6 + (k / 3) * Math.PI * 2;
          ctx.fillStyle = '#86efac';
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(sa) * rPulse, p.y + Math.sin(sa) * rPulse, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (state.jumpTimer > 0) {
        const prog = 1 - Math.min(1, state.jumpTimer / 3.0);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 46 - prog * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(168,85,247,0.8)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 30 + Math.sin(timeNow * 14) * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      const dDesign = DRONE_DESIGNS[state.droneDesign] || DRONE_DESIGNS.none;
      for (let i = 0; i < state.drones; i++) {
        const { dx, dy } = this._droneOffset(state.droneFormation, i, state.drones, state.droneAngle, p.angle);
        if (!drawSprite('drone_iris', p.x + dx, p.y + dy, 20, p.angle, dDesign.color || null)) {
          ctx.fillStyle = dDesign.color || '#38bdf8';
          ctx.beginPath();
          ctx.arc(p.x + dx, p.y + dy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (state.pet?.owned && state.pet.respawnTimer <= 0) {
        if (!drawSprite('pet10', state.pet.x, state.pet.y, 26, state.pet.angle)) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(state.pet.x, state.pet.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Classic DarkOrbit mini HP + Shield bar above your ship + [FACTION] Callsign nameplate underneath
      const maxHp = state.playerMaxHpHint || Math.max(1, p.hp);
      const maxSh = state.playerMaxShieldHint || 0;
      const pbw = 50;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(p.x - pbw / 2 - 1, p.y - 36, pbw + 2, 8);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(p.x - pbw / 2, p.y - 35, pbw * Math.max(0, Math.min(1, p.hp / maxHp)), 4);
      if (maxSh > 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(p.x - pbw / 2, p.y - 31, pbw * Math.max(0, Math.min(1, p.shield / maxSh)), 2.5);
      }

      const pTag = `[${state.faction.toUpperCase()}] ${state.callsign}`;
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(pTag).width + 12;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      ctx.fillRect(p.x - tw / 2, p.y + 26, tw, 17);
      ctx.fillStyle = FACTIONS[state.faction]?.color || '#38bdf8';
      ctx.fillText(pTag, p.x, p.y + 38);
    }

    // 14. Classic DarkOrbit Rotating 4-Corner Bracket Target Lock Reticle + Range Ring
    const dn = state.dreadnought?.alive ? state.dreadnought : null;
    const lv = state.leviathan?.alive ? state.leviathan : null;
    const tgt = (dn && state.targetId === dn.id ? dn : null)
      || (dn ? dn.nodes.find((n) => n.alive && n.id === state.targetId) : null)
      || (lv && state.targetId === lv.id ? lv : null)
      || (lv ? lv.segments.find((sg) => sg.alive && sg.id === state.targetId) : null)
      || state.aliens.find((a) => a.id === state.targetId)
      || state.pilots.find((pl) => pl.id === state.targetId);
    if (tgt) {
      const rLock = Math.max(24, (tgt.size || 24) * 0.95);
      ctx.save();
      ctx.translate(tgt.x, tgt.y);
      ctx.rotate(timeNow * 1.45);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI / 2) + 0.18;
        const a1 = a0 + 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, rLock, a0, a1);
        ctx.stroke();
        // Outer lock tick
        const mid = (a0 + a1) * 0.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(mid) * (rLock - 4), Math.sin(mid) * (rLock - 4));
        ctx.lineTo(Math.cos(mid) * (rLock + 6), Math.sin(mid) * (rLock + 6));
        ctx.stroke();
      }
      ctx.restore();

      if (p.alive) {
        const effRange = (tgt.id === 'dread_core' || tgt.id?.startsWith('dread_node') || tgt.id === 'lev_head' || tgt.id?.startsWith('lev_seg'))
          ? (state.playerRangeHint || 330) + 130
          : (state.playerRangeHint || 330);
        const inRange = Math.hypot(tgt.x - p.x, tgt.y - p.y) <= effRange;
        ctx.strokeStyle = inRange ? 'rgba(74,222,128,0.28)' : 'rgba(245,158,11,0.28)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, effRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Active Auto-Orbit Kiting ring around locked target
        if (state.autoOrbit) {
          const isGiant = tgt.id === 'dread_core' || tgt.id?.startsWith('dread_node') || tgt.id === 'lev_head' || tgt.id?.startsWith('lev_seg');
          const idealR = Math.max(245, (state.playerRangeHint || 330) - 45 + (isGiant ? 115 : 0));
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(tgt.x, tgt.y, idealR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    if (state.waypoint) {
      const wpPulse = 9 + Math.sin(timeNow * 8) * 3;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(state.waypoint.x, state.waypoint.y, wpPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.waypoint.x - 5, state.waypoint.y);
      ctx.lineTo(state.waypoint.x + 5, state.waypoint.y);
      ctx.moveTo(state.waypoint.x, state.waypoint.y - 5);
      ctx.lineTo(state.waypoint.x, state.waypoint.y + 5);
      ctx.stroke();
    }

    // 15. Lasers (scaled width + bright inner core when upgraded)
    for (const l of state.lasers) {
      const scale = l.scale || 1.0;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = Math.max(2.0, 2.4 * scale);
      ctx.beginPath();
      ctx.moveTo(l.x0, l.y0);
      ctx.lineTo(l.x1, l.y1);
      ctx.stroke();
      if (scale >= 1.5) {
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = Math.max(1.0, scale * 0.65);
        ctx.beginPath();
        ctx.moveTo(l.x0, l.y0);
        ctx.lineTo(l.x1, l.y1);
        ctx.stroke();
      }
    }

    // 16. Rockets & Curved Hellstorm Salvo Trails
    for (const pr of state.projectiles) {
      if (pr.trail && pr.trail.length >= 2) {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pr.isHellstorm ? 2.6 : 1.8;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        for (let i = 0; i < pr.trail.length; i++) {
          if (i === 0) ctx.moveTo(pr.trail[i].x, pr.trail[i].y);
          else ctx.lineTo(pr.trail[i].x, pr.trail[i].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.isHellstorm ? 4.8 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 17. Classic DarkOrbit 2D Explosions, Shockwaves & Sparks/Smoke
    for (let i = this.fx2dExplosions.length - 1; i >= 0; i--) {
      const ex = this.fx2dExplosions[i];
      ex.life -= dt;
      if (ex.life <= 0) { this.fx2dExplosions.splice(i, 1); continue; }
      const t = 1 - ex.life / ex.maxLife;
      const rad = ex.r + (ex.maxR - ex.r) * Math.pow(t, 0.55);
      const eg = ctx.createRadialGradient(ex.x, ex.y, rad * 0.1, ex.x, ex.y, rad);
      eg.addColorStop(0, `rgba(255, 251, 235, ${(1 - t) * 0.95})`);
      eg.addColorStop(0.4, `rgba(251, 146, 60, ${(1 - t) * 0.78})`);
      eg.addColorStop(0.78, `rgba(239, 68, 68, ${(1 - t) * 0.42})`);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = this.fx2dRings.length - 1; i >= 0; i--) {
      const rg = this.fx2dRings[i];
      rg.life -= dt;
      if (rg.life <= 0) { this.fx2dRings.splice(i, 1); continue; }
      const t = 1 - rg.life / rg.maxLife;
      const rad = rg.r + (rg.maxR - rg.r) * t;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1.2, rg.width * (1 - t * 0.6));
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = this.fx2dParticles.length - 1; i >= 0; i--) {
      const pt = this.fx2dParticles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.fx2dParticles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 18. Classic Red Floating Damage Numbers (shrink & fade transparently while rising upward)
    ctx.textAlign = 'center';
    for (let i = this.dmgNums.length - 1; i >= 0; i--) {
      const d = this.dmgNums[i];
      d.life -= dt;
      const maxL = d.maxLife || 0.95;
      const prog = Math.min(1, Math.max(0, 1 - d.life / maxL));
      d.x += (d.vx || 0) * dt;
      d.y -= (44 + prog * 18) * dt;
      if (d.life <= 0) { this.dmgNums.splice(i, 1); continue; }
      const basePx = d.isCrit ? 22 : (d.isNumeric ? 17 : 13);
      const shrinkScale = 1.25 - 0.73 * prog;
      const fontPx = Math.max(8, Math.round(basePx * shrinkScale));
      const alpha = Math.pow(1 - prog, 1.35);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
      ctx.lineWidth = Math.max(1.8, fontPx * 0.16);
      ctx.strokeStyle = 'rgba(26, 3, 6, 0.92)';
      ctx.strokeText(d.txt, d.x, d.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.txt, d.x, d.y);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 19. Off-Screen Directional Edge Arrows (Target, Nearest Portal, Boss/Ace)
    this._drawOffscreenArrows(ctx, w, h, state, m, (wx, wy) => ({
      x: w / 2 + (wx - this.cam2d.x) * this.zoom,
      y: h / 2 + (wy - this.cam2d.y) * this.zoom,
      visible: true,
    }));

    // 20. Screen-Space 2D Shield Hit Flash & Low-HP / Radiation Warning Vignette
    if (this.shieldFlash > 0) {
      this.shieldFlash = Math.max(0, this.shieldFlash - dt);
      ctx.strokeStyle = `rgba(56, 189, 248, ${this.shieldFlash * 1.4})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (state.inRadiation || (state.player?.alive && state.player.hp < (state.playerMaxHpHint || 4000) * 0.28)) {
      const pulse = 0.22 + Math.sin(performance.now() * 0.008) * 0.14;
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 16;
      ctx.strokeRect(0, 0, w, h);
    }
  }

  _drawOffscreenArrows(ctx, w, h, state, m, worldToScreen) {
    const p = state.player;
    if (!p?.alive) return;
    const pad = 28;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const drawArrow = (wx, wy, color, label) => {
      const sc = worldToScreen(wx, wy);
      if (sc.visible && sc.x >= pad && sc.x <= w - pad && sc.y >= pad && sc.y <= h - pad) return;
      const ang = Math.atan2(wy - p.y, wx - p.x);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const rx = (w * 0.5) - pad;
      const ry = (h * 0.5) - pad;
      const tx = Math.abs(dx) > 0.001 ? rx / Math.abs(dx) : 99999;
      const ty = Math.abs(dy) > 0.001 ? ry / Math.abs(dy) : 99999;
      const tEdge = Math.min(tx, ty);
      const ex = cx + dx * tEdge;
      const ey = cy + dy * tEdge;

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (label) {
        ctx.save();
        ctx.font = '700 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.lineWidth = 2.4;
        const lx = Math.max(36, Math.min(w - 36, ex - dx * 20));
        const ly = Math.max(20, Math.min(h - 14, ey - dy * 18));
        ctx.strokeText(label, lx, ly);
        ctx.fillText(label, lx, ly);
        ctx.restore();
      }
    };

    // 1. Locked Target (Red)
    if (state.targetId) {
      const dn = state.dreadnought?.alive ? state.dreadnought : null;
      const lv = state.leviathan?.alive ? state.leviathan : null;
      const tgt = (dn && state.targetId === dn.id ? dn : null)
        || (dn ? dn.nodes.find((n) => n.alive && n.id === state.targetId) : null)
        || (lv && state.targetId === lv.id ? lv : null)
        || (lv ? lv.segments.find((sg) => sg.alive && sg.id === state.targetId) : null)
        || state.aliens.find((a) => a.id === state.targetId)
        || state.pilots.find((pl) => pl.id === state.targetId);
      if (tgt) {
        const d = Math.round(Math.hypot(tgt.x - p.x, tgt.y - p.y));
        drawArrow(tgt.x, tgt.y, '#f43f5e', `🎯 ${d}`);
      }
    }

    // 2. Nearest Portal (Cyan)
    if (m.portals?.length) {
      let bestPt = null;
      let bestD = Infinity;
      for (const pt of m.portals) {
        const d = Math.hypot(pt.x - p.x, pt.y - p.y);
        if (d < bestD) { bestD = d; bestPt = pt; }
      }
      if (bestPt) drawArrow(bestPt.x, bestPt.y, '#38bdf8', `⬡ ${bestPt.label}`);
    }

    // 3. Spaceball / Boss / Ace Bounty (Gold)
    const vip = state.spaceball
      || (state.dreadnought?.alive ? state.dreadnought : null)
      || (state.leviathan?.alive ? state.leviathan : null)
      || state.aliens.find((a) => a.isBoss)
      || state.pilots.find((pl) => pl.isAceBounty && pl.faction !== state.faction && pl.cloakTimer <= 0);
    if (vip && vip.id !== state.targetId) {
      drawArrow(vip.x, vip.y, '#facc15', state.spaceball ? '⚽' : '👑');
    }
  }

  _updateTrailsAndSparks(state, dt, spawn3DParticles) {
    this.trailAccum += dt;
    this.damageSparkAccum += dt;
    const shouldSample = this.trailAccum >= 0.04;
    if (shouldSample) this.trailAccum = 0;
    const shouldSpark = this.damageSparkAccum >= 0.14;
    if (shouldSpark) this.damageSparkAccum = 0;

    const aliveTrailIds = new Set();
    const recordTrail = (id, x, y, ang, color, boost, moving) => {
      aliveTrailIds.add(id);
      let pts = this.trails.get(id);
      if (!pts) { pts = []; this.trails.set(id, pts); }
      if (shouldSample && moving) {
        const tx = x - Math.cos(ang) * 18;
        const ty = y - Math.sin(ang) * 18;
        pts.push({ x: tx, y: ty, life: boost ? 0.55 : 0.35, color, boost });
        if (pts.length > 14) pts.shift();
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        pts[i].life -= dt;
        if (pts[i].life <= 0) pts.splice(i, 1);
      }
    };

    const p = state.player;
    if (p.alive) {
      const boosting = p.boosting || state.afterburnerTimer > 0;
      const moving = Math.hypot(p.vx || 0, p.vy || 0) > 12;
      const col = state.afterburnerTimer > 0 ? '#facc15' : boosting ? '#38bdf8' : (FACTIONS[state.faction]?.color || '#38bdf8');
      recordTrail('player', p.x, p.y, p.angle, col, boosting, moving);
      // Low-HP Hull smoke & sparks (< 30% HP)
      if (shouldSpark && spawn3DParticles && p.hp < (state.playerMaxHpHint || 4000) * 0.3) {
        this._spawnBurst(p.x, p.y, Math.random() < 0.5 ? 0xf97316 : 0x64748b, 2);
      }
    }

    for (const pl of state.pilots) {
      const col = FACTIONS[pl.faction]?.color || '#fb923c';
      recordTrail(pl.id, pl.x, pl.y, pl.angle, col, pl.cfg === 2, true);
      if (shouldSpark && spawn3DParticles && pl.hp < pl.maxHp * 0.3) {
        this._spawnBurst(pl.x, pl.y, Math.random() < 0.5 ? 0xf97316 : 0x64748b, 2);
      }
    }

    for (const id of [...this.trails.keys()]) {
      if (!aliveTrailIds.has(id)) this.trails.delete(id);
    }
  }

  getTurntableCanvas() {
    if (this.turntable) return this.turntable.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = 340;
    canvas.height = 175;
    canvas.className = 'turntable-canvas';
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(340, 175, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.3));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 10, 7);
    scene.add(keyLight);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.45);
    rim.position.set(-7, 5, -6);
    scene.add(rim);
    const goldRim = new THREE.DirectionalLight(0xfacc15, 0.8);
    goldRim.position.set(4, 3, -6);
    scene.add(goldRim);

    let bayMixer = null;
    const bayTpl = this.templates.get('hangar_bay');
    if (bayTpl) {
      const bay = cloneSkinned(bayTpl.scene);
      bay.scale.setScalar(1.05);
      bay.position.y = -0.15;
      scene.add(bay);
      if (bayTpl.animations?.length) {
        bayMixer = new THREE.AnimationMixer(bay);
        for (const clip of bayTpl.animations) bayMixer.clipAction(clip).play();
      }
    } else {
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 1.9, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = -0.55;
      scene.add(pad);
    }

    const camera = new THREE.PerspectiveCamera(36, 340 / 175, 0.1, 60);
    camera.position.set(0, 2.9, 5.4);
    camera.lookAt(0, -0.1, 0);

    const pivot = new THREE.Group();
    scene.add(pivot);

    this.turntable = { canvas, renderer, scene, camera, pivot, bayMixer, lastTime: 0, key: '' };
    return canvas;
  }

  renderTurntable(state, timeNow) {
    if (!this.turntable || !state || !this.turntable.canvas.isConnected) return;
    const tt = this.turntable;
    const dt = tt.lastTime ? Math.min(0.05, Math.max(0, timeNow - tt.lastTime)) : 0.016;
    tt.lastTime = timeNow;
    if (tt.bayMixer) tt.bayMixer.update(dt);
    const key = `${state.shipId}|${state.skinId}|${state.drones}|${state.droneDesign}`;
    if (tt.key !== key) {
      tt.key = key;
      while (tt.pivot.children.length) tt.pivot.remove(tt.pivot.children[0]);
      const skin = SHIP_SKINS[state.skinId] || SHIP_SKINS.default;
      const tpl = this.templates.get(state.shipId);
      if (tpl) {
        const ship = cloneSkinned(tpl.scene);
        ship.scale.setScalar(1.35);
        this._applyTint(ship, skin.primary, skin.accent);
        tt.pivot.add(ship);
      }
      const dTpl = this.templates.get('drone_iris');
      const dDesign = DRONE_DESIGNS[state.droneDesign] || DRONE_DESIGNS.none;
      if (dTpl && state.drones > 0) {
        for (let i = 0; i < state.drones; i++) {
          const ang = (i / state.drones) * Math.PI * 2;
          const dr = cloneSkinned(dTpl.scene);
          dr.scale.setScalar(0.85);
          this._applyTint(dr, dDesign.color, dDesign.color);
          dr.position.set(Math.cos(ang) * 2.05, 0.15, Math.sin(ang) * 2.05);
          tt.pivot.add(dr);
        }
      }
    }
    tt.pivot.rotation.y = timeNow * 0.75;
    tt.renderer.render(tt.scene, tt.camera);
  }
}
