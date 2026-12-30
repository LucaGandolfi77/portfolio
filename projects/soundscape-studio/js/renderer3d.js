/* Soundscape Studio 3D — Three.js scene for the Blender-built ambient diorama */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { LAYERS } from './config.js';
import { clamp, synthEnergy } from './model.js';

const MODEL_URL = 'models/soundscape.glb';
const ZONE_BY_LAYER = Object.fromEntries(LAYERS.map((l) => [l.id, l.zone]));
const LAYER_BY_ZONE = Object.fromEntries(LAYERS.map((l) => [l.zone, l.id]));
const ZONE_ANCHORS = {
  rain: 'Rain_Cloud',
  forest: 'Forest_PineA_Leaves',
  ocean: 'Ocean_Tray',
  fire: 'Fire_FlameOuter',
  night: 'Night_Moon',
  stream: 'Stream_Water'
};

let bufferPromise = null;

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (err) {
    return false;
  }
}

async function loadGLTF(url = MODEL_URL) {
  const loader = new GLTFLoader();
  const absolute = new URL(url, document.baseURI).href;
  if (!bufferPromise) {
    bufferPromise = fetch(absolute).then((res) => {
      if (!res.ok) throw new Error(`model ${res.status}`);
      return res.arrayBuffer();
    }).catch((err) => {
      bufferPromise = null;
      throw err;
    });
  }
  const buffer = await bufferPromise;
  return new Promise((resolve, reject) => {
    loader.parse(buffer.slice(0), new URL('./', absolute).href, resolve, reject);
  });
}

export class DioramaScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.onZoneClick = options.onZoneClick || (() => {});
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.nodes = new Map();
    this.materials = new Map();
    this.zoneGroups = {};
    this.meshes = [];
    this.layerTargets = Object.fromEntries(LAYERS.map((l) => [l.id, 0]));
    this.playing = false;
    this.pan = 0;
    this.energy = 0;
    this.time = 0;
    this.loaded = false;
    this.yaw = 0;
    this.pitch = 0.66;
    this.zoom = 1;
    this.defaultYaw = 0;
    this.defaultPitch = 0.66;
    this.defaultZoom = 1;
    this.target = new THREE.Vector3(0, 0.86, 0.12);
    this.drag = null;
    this.pointers = new Map();
    this.pinchDist = 0;
    this.downAt = 0;
    this.moved = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.resizeObserver = null;
    this.anim = {};
    this.lights = {};
    this.bound = {
      down: (ev) => this.onPointerDown(ev),
      move: (ev) => this.onPointerMove(ev),
      up: (ev) => this.onPointerUp(ev),
      wheel: (ev) => this.onWheel(ev),
      key: (ev) => this.onKeyDown(ev),
      resize: () => this.resize()
    };
  }

  async init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      this.renderer = null;
      return false;
    }
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 90);

    this.lights.hemi = new THREE.HemisphereLight(0xe8fff7, 0x14251f, 1.05);
    this.scene.add(this.lights.hemi);
    this.lights.key = new THREE.DirectionalLight(0xfff7e8, 2.0);
    this.lights.key.position.set(-3.2, 7.4, 4.8);
    this.scene.add(this.lights.key);
    this.lights.fill = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    this.lights.fill.position.set(4.8, 3.8, 3.4);
    this.scene.add(this.lights.fill);
    this.lights.rim = new THREE.DirectionalLight(0xa78bfa, 0.9);
    this.lights.rim.position.set(1.2, 3.6, -5.2);
    this.scene.add(this.lights.rim);
    this.lights.fire = new THREE.PointLight(0xff9a3c, 1.2, 5.5, 2);
    this.lights.fire.position.set(-1.6, 1.2, 1.1);
    this.scene.add(this.lights.fire);

    this.canvas.addEventListener('pointerdown', this.bound.down);
    this.canvas.addEventListener('pointermove', this.bound.move);
    this.canvas.addEventListener('pointerup', this.bound.up);
    this.canvas.addEventListener('pointercancel', this.bound.up);
    this.canvas.addEventListener('wheel', this.bound.wheel, { passive: false });
    this.canvas.addEventListener('keydown', this.bound.key);
    window.addEventListener('resize', this.bound.resize);
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    this.resize();
    return true;
  }

  async load(url = MODEL_URL) {
    const gltf = await loadGLTF(url);
    this.root = gltf.scene;
    this.root.updateMatrixWorld(true);
    this.root.traverse((node) => {
      if (node.name) this.nodes.set(node.name, node);
      if (node.isMesh) {
        node.frustumCulled = false;
        this.meshes.push(node);
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const mat of mats) {
          if (mat && mat.name && !this.materials.has(mat.name)) this.materials.set(mat.name, mat);
          if (mat) {
            mat.userData.baseEmissive = mat.emissiveIntensity != null ? mat.emissiveIntensity : 0;
            if (mat.emissive && !mat.userData.baseEmissiveColor) {
              mat.userData.baseEmissiveColor = mat.emissive.clone();
            }
          }
        }
      }
      if (node.name && node.name.startsWith('Zone')) {
        const layerId = LAYER_BY_ZONE[node.name];
        if (layerId) this.zoneGroups[layerId] = node;
      }
    });
    this.scene.add(this.root);
    this.root.updateMatrixWorld(true);
    this.indexAnimations();
    this.loaded = true;
    this.resize();
    this.applyVisibility();
    this.render(0);
    return true;
  }

  indexAnimations() {
    const n = (name) => this.nodes.get(name) || null;
    const list = (prefix, max = 40) => {
      const out = [];
      for (let i = 0; i < max; i += 1) {
        const node = n(`${prefix}${i}`);
        if (node) out.push({ node, base: node.position.clone(), baseScale: node.scale.clone(), phase: i * 1.37 });
      }
      return out;
    };
    const named = (name) => {
      const node = n(name);
      return node ? { node, base: node.position.clone(), baseScale: node.scale.clone(), baseRot: node.rotation.clone() } : null;
    };
    this.anim = {
      cloud: named('Rain_Cloud'),
      drops: list('Rain_Drop_'),
      ripples: [named('Rain_Ripple_0'), named('Rain_Ripple_1')].filter(Boolean),
      pines: [named('Forest_PineA_Leaves'), named('Forest_PineB_Leaves'), named('Forest_TreeRound_Leaves')].filter(Boolean),
      waves: [named('Ocean_Wave_A'), named('Ocean_Wave_B'), named('Ocean_Wave_C')].filter(Boolean),
      boat: named('Ocean_Boat'),
      outer: named('Fire_FlameOuter'),
      inner: named('Fire_FlameInner'),
      glow: named('Fire_Glow'),
      smokes: [named('Fire_Smoke_0'), named('Fire_Smoke_1'), named('Fire_Smoke_2')].filter(Boolean),
      moon: named('Night_Moon'),
      halo: named('Night_Halo'),
      stars: list('Night_Star_'),
      fireflies: list('Night_Firefly_'),
      foam: named('Stream_Foam'),
      stream: named('Stream_Water'),
      orb: named('OrbRig'),
      orbGlass: named('Orb_Glass'),
      orbCore: named('Orb_Core'),
      orbRings: [named('Orb_Ring_0'), named('Orb_Ring_1'), named('Orb_Ring_2')].filter(Boolean)
    };
    this.zoneAnchors = {};
    for (const [layerId, nodeName] of Object.entries(ZONE_ANCHORS)) {
      const node = n(nodeName);
      if (node) this.zoneAnchors[layerId] = node;
    }
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(220, Math.round(this.canvas.clientWidth || 520));
    const h = Math.max(220, Math.round(this.canvas.clientHeight || 420));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setReducedMotion(value) {
    this.reducedMotion = Boolean(value);
  }

  setTheme(dark) {
    this.dark = Boolean(dark);
    if (!this.lights.key) return;
    this.lights.key.intensity = this.dark ? 1.9 : 2.1;
    this.lights.hemi.intensity = this.dark ? 0.95 : 1.1;
  }

  update(payload = {}) {
    if (payload.layers) {
      for (const layer of LAYERS) {
        const entry = payload.layers[layer.id];
        this.layerTargets[layer.id] = entry && entry.on ? clamp(Number(entry.volume) || 0, 0, 1) : 0;
      }
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'playing')) this.playing = Boolean(payload.playing);
    if (Object.prototype.hasOwnProperty.call(payload, 'pan')) this.pan = clamp(Number(payload.pan) || 0, -1, 1);
    if (this.loaded) this.applyVisibility();
  }

  setLevel(level) {
    this.energy = clamp(Number(level) || 0, 0, 1);
  }

  applyVisibility() {
    for (const layer of LAYERS) {
      const group = this.zoneGroups[layer.id];
      if (group) group.visible = this.layerTargets[layer.id] > 0.001;
    }
  }

  layerVolume(id) {
    return this.layerTargets[id] || 0;
  }

  hitZone(ev) {
    if (!this.loaded) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointer.set(x, y);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (!hits.length) return null;
    let node = hits[0].object;
    while (node) {
      if (node.name && LAYER_BY_ZONE[node.name]) return LAYER_BY_ZONE[node.name];
      node = node.parent;
    }
    return null;
  }

  onPointerDown(ev) {
    if (ev.button != null && ev.button !== 0 && ev.pointerType === 'mouse') return;
    this.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    try { this.canvas.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    if (this.pointers.size === 1) {
      this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, yaw: this.yaw, pitch: this.pitch };
      this.downAt = performance.now();
      this.moved = 0;
      this.canvas.classList.add('is-dragging');
    } else if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.drag = null;
    }
  }

  onPointerMove(ev) {
    if (this.pointers.has(ev.pointerId)) this.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.pinchDist > 0 && dist > 0) {
        this.zoom = clamp(this.zoom * (this.pinchDist / dist), 0.6, 1.55);
        this.pinchDist = dist;
      }
      return;
    }
    if (!this.drag || ev.pointerId !== this.drag.id) return;
    const dx = ev.clientX - this.drag.x;
    const dy = ev.clientY - this.drag.y;
    this.moved = Math.max(this.moved, Math.hypot(dx, dy));
    this.yaw = clamp(this.drag.yaw + dx * 0.0058, -0.9, 0.9);
    this.pitch = clamp(this.drag.pitch + dy * 0.0042, 0.26, 1.24);
  }

  onPointerUp(ev) {
    this.pointers.delete(ev.pointerId);
    try { this.canvas.releasePointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    if (this.drag && ev.pointerId === this.drag.id) {
      const wasClick = this.moved < 6 && (performance.now() - this.downAt) < 600;
      this.drag = null;
      this.canvas.classList.remove('is-dragging');
      if (wasClick) {
        const layerId = this.hitZone(ev);
        if (layerId) this.onZoneClick(layerId);
      }
    }
    if (this.pointers.size < 2) this.pinchDist = 0;
  }

  onWheel(ev) {
    ev.preventDefault();
    const delta = Math.sign(ev.deltaY);
    this.zoom = clamp(this.zoom * (delta > 0 ? 1.08 : 0.925), 0.6, 1.55);
  }

  onKeyDown(ev) {
    let handled = true;
    if (ev.key === 'ArrowLeft') this.yaw = clamp(this.yaw - 0.12, -0.9, 0.9);
    else if (ev.key === 'ArrowRight') this.yaw = clamp(this.yaw + 0.12, -0.9, 0.9);
    else if (ev.key === 'ArrowUp') this.pitch = clamp(this.pitch + 0.06, 0.26, 1.24);
    else if (ev.key === 'ArrowDown') this.pitch = clamp(this.pitch - 0.06, 0.26, 1.24);
    else if (ev.key === 'Home') this.resetView();
    else if (ev.key === '+' || ev.key === '=') this.zoom = clamp(this.zoom * 0.92, 0.6, 1.55);
    else if (ev.key === '-' || ev.key === '_') this.zoom = clamp(this.zoom * 1.08, 0.6, 1.55);
    else handled = false;
    if (handled) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  zoomBy(factor) {
    this.zoom = clamp(this.zoom * factor, 0.6, 1.55);
  }

  resetView() {
    this.yaw = this.defaultYaw;
    this.pitch = this.defaultPitch;
    this.zoom = this.defaultZoom;
  }

  updateCamera() {
    if (!this.camera) return;
    const aspect = this.camera.aspect || 1;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov || 34);
    const halfTan = Math.tan(vFov / 2);
    const needW = 4.25 / (halfTan * Math.max(0.4, aspect));
    const needH = 2.5 / halfTan;
    const baseDist = Math.max(8.8, needW, needH);
    const dist = baseDist * this.zoom;
    const sway = this.reducedMotion ? 0 : Math.sin(this.time * 0.22) * 0.035;
    const yaw = this.yaw + sway;
    const elev = clamp(this.pitch + (this.reducedMotion ? 0 : Math.sin(this.time * 0.17) * 0.008), 0.2, 1.38);
    const y = this.target.y + Math.sin(elev) * dist;
    const z = this.target.z + Math.cos(elev) * Math.cos(yaw) * dist;
    const x = this.target.x + Math.cos(elev) * Math.sin(yaw) * dist;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }

  setMaterialEmissive(name, value) {
    const mat = this.materials.get(name);
    if (mat && mat.emissiveIntensity != null) mat.emissiveIntensity = value;
  }

  render(dt = 0) {
    if (!this.renderer || !this.loaded) return;
    this.time += dt;
    const t = this.time;
    const reduced = this.reducedMotion;
    const playing = this.playing;
    const synthetic = synthEnergy(playing, Object.fromEntries(LAYERS.map((l) => [l.id, { on: this.layerTargets[l.id] > 0, volume: this.layerTargets[l.id] }])), t);
    const energy = playing ? Math.max(this.energy, synthetic * 0.55) : 0.07;
    const A = this.anim;

    // iframe light follow
    this.lights.fill.intensity = 0.85 + energy * 0.35;
    this.lights.rim.intensity = 0.75 + energy * 0.45;
    this.lights.fire.intensity = this.layerTargets.fire > 0 ? 0.8 + this.layerTargets.fire * 0.8 + (reduced ? 0 : Math.sin(t * 7.5) * 0.16) : 0;

    // sound orb + rings
    if (A.orb) {
      A.orb.node.position.x = A.orb.base.x + this.pan * 0.36;
      A.orb.node.position.y = A.orb.base.y + (reduced ? 0 : Math.sin(t * 1.45) * 0.045);
      const pulse = reduced ? 1 : 1 + Math.sin(t * 2.7) * 0.04 + energy * 0.2;
      if (A.orbCore) A.orbCore.node.scale.setScalar(pulse);
      if (A.orbGlass) A.orbGlass.node.scale.setScalar(1 + (pulse - 1) * 0.35);
      A.orbRings.forEach((item, idx) => {
        if (reduced) {
          item.node.rotation.copy(item.baseRot);
        } else {
          const speed = (0.35 + energy * 1.7) * (idx % 2 === 0 ? 1 : -1);
          item.node.rotation.set(
            item.baseRot.x + Math.sin(t * 0.45 + idx) * 0.16,
            item.baseRot.y + t * speed * (0.6 + idx * 0.18),
            item.baseRot.z + Math.cos(t * 0.36 + idx) * 0.12
          );
        }
      });
      this.setMaterialEmissive('OrbCoreMat', 1.6 + energy * 3.2);
      this.setMaterialEmissive('OrbGlassMat', 0.1 + energy * 0.45);
      this.setMaterialEmissive('OrbRingMat', 1.4 + energy * 2.2);
      this.setMaterialEmissive('OrbRingAltMat', 1.3 + energy * 2.0);
    }

    // rain
    const rainVol = this.layerTargets.rain;
    if (rainVol > 0) {
      if (A.cloud) {
        A.cloud.node.position.y = A.cloud.base.y + (reduced ? 0 : Math.sin(t * 0.55) * 0.045);
        A.cloud.node.position.x = A.cloud.base.x + (reduced ? 0 : Math.sin(t * 0.32 + 0.7) * 0.035);
      }
      A.drops.forEach((d, i) => {
        if (reduced) {
          d.node.position.copy(d.base);
          d.node.visible = true;
          return;
        }
        const speed = 0.9 + rainVol * 1.25 + (i % 4) * 0.06;
        const cycle = ((t * speed + d.phase * 0.31) % 1 + 1) % 1;
        const top = d.base.y + 0.14;
        const span = Math.max(0.22, top - 0.68);
        d.node.position.set(d.base.x, top - cycle * span, d.base.z);
        d.node.visible = true;
      });
    }
    // forest sway
    const forestVol = this.layerTargets.forest;
    if (forestVol > 0) {
      A.pines.forEach((p, i) => {
        if (reduced) p.node.rotation.copy(p.baseRot);
        else p.node.rotation.z = Math.sin(t * 0.95 + i * 1.7) * 0.022 * (0.45 + forestVol);
      });
    }
    // ocean
    const oceanVol = this.layerTargets.ocean;
    if (oceanVol > 0) {
      A.waves.forEach((w, i) => {
        if (reduced) {
          w.node.position.copy(w.base);
          w.node.rotation.copy(w.baseRot);
        } else {
          w.node.position.y = w.base.y + Math.sin(t * 1.5 + i * 1.9) * 0.03 * (0.5 + oceanVol);
          w.node.rotation.z = w.baseRot.z + Math.sin(t * 1.1 + i * 1.3) * 0.035;
        }
      });
      if (A.boat) {
        A.boat.node.position.y = A.boat.base.y + (reduced ? 0 : Math.sin(t * 1.25) * 0.032 * (0.5 + oceanVol));
        A.boat.node.rotation.z = reduced ? 0 : Math.sin(t * 0.95) * 0.06;
        A.boat.node.rotation.x = reduced ? 0 : Math.sin(t * 1.28) * 0.045;
      }
    }
    // fire
    const fireVol = this.layerTargets.fire;
    if (fireVol > 0) {
      const sc = 0.6 + fireVol * 0.55;
      if (A.outer) {
        const s = reduced ? sc : sc * (1 + Math.sin(t * 9.2) * 0.06);
        A.outer.node.scale.set(s, reduced ? sc : sc * (1 + Math.sin(t * 11.4) * 0.1), s);
        A.outer.node.rotation.y = reduced ? 0 : Math.sin(t * 1.7) * 0.22;
      }
      if (A.inner) {
        const s = reduced ? sc : sc * (1 + Math.sin(t * 12.3 + 1.1) * 0.09);
        A.inner.node.scale.set(s, reduced ? sc : sc * (1 + Math.sin(t * 14.1 + 0.4) * 0.12), s);
      }
      if (A.glow) A.glow.node.scale.setScalar(reduced ? 1 : 1 + Math.sin(t * 8.4) * 0.08);
      A.smokes.forEach((s, i) => {
        if (reduced) {
          s.node.position.copy(s.base);
        } else {
          const cycle = ((t * (0.12 + fireVol * 0.08) + i * 0.33) % 1 + 1) % 1;
          s.node.position.set(s.base.x + Math.sin(t * 0.7 + i) * 0.07, s.base.y + cycle * 0.55, s.base.z);
        }
      });
      this.setMaterialEmissive('FireOuterMat', 1.7 + fireVol * 1.6 + (reduced ? 0 : Math.sin(t * 9) * 0.25));
      this.setMaterialEmissive('FireInnerMat', 2.2 + fireVol * 2.0 + (reduced ? 0 : Math.sin(t * 12) * 0.3));
      this.setMaterialEmissive('FireGlowMat', 0.7 + fireVol * 0.9);
    }
    // night
    const nightVol = this.layerTargets.night;
    if (nightVol > 0) {
      A.fireflies.forEach((f, i) => {
        if (reduced) {
          f.node.position.copy(f.base);
        } else {
          f.node.position.set(
            f.base.x + Math.sin(t * 0.72 + f.phase) * 0.22,
            f.base.y + Math.sin(t * 0.9 + f.phase * 1.3) * 0.16,
            f.base.z + Math.cos(t * 0.61 + f.phase) * 0.18
          );
        }
        const pulse = reduced ? 1 : 0.75 + 0.35 * Math.sin(t * 2.4 + f.phase * 2.1);
        f.node.scale.setScalar(pulse);
      });
      A.stars.forEach((s, i) => {
        const tw = reduced ? 1 : 0.82 + 0.28 * Math.sin(t * 1.4 + s.phase * 1.9);
        s.node.scale.copy(s.baseScale).multiplyScalar(tw);
      });
      if (A.halo && !reduced) A.halo.node.rotation.z = t * 0.08;
      if (A.moon) {
        const tmp = reduced ? 1 : 1 + Math.sin(t * 0.8) * 0.025;
        A.moon.node.scale.copy(A.moon.baseScale).multiplyScalar(tmp);
      }
      this.setMaterialEmissive('MoonMat', 1.4 + nightVol * 1.1);
      this.setMaterialEmissive('StarMat', 0.9 + nightVol * 0.9);
      this.setMaterialEmissive('FireflyMat', 1.7 + nightVol * 2.0 + (reduced ? 0 : Math.sin(t * 2.4) * 0.3));
    }
    // stream
    const streamVol = this.layerTargets.stream;
    if (streamVol > 0) {
      if (A.foam) {
        A.foam.node.position.y = A.foam.base.y + (reduced ? 0 : Math.sin(t * 2.2) * 0.02);
        A.foam.node.position.x = A.foam.base.x + (reduced ? 0 : Math.sin(t * 1.3) * 0.025);
      }
      if (A.stream) {
        A.stream.node.position.x = A.stream.base.x + (reduced ? 0 : Math.sin(t * 1.8) * 0.01);
      }
      this.setMaterialEmissive('StreamMat', 0.2 + streamVol * 0.35 + (reduced ? 0 : Math.sin(t * 3.2) * 0.06));
    }

    this.energyShown = energy;
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  }

  zoneScreenPoint(layerId) {
    if (!this.loaded) return null;
    const node = this.zoneAnchors[layerId];
    if (!node) return null;
    this.root.updateMatrixWorld(true);
    const world = new THREE.Vector3();
    node.getWorldPosition(world);
    world.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (world.x * 0.5 + 0.5) * rect.width,
      y: (-world.y * 0.5 + 0.5) * rect.height
    };
  }

  debugInfo() {
    const info = this.renderer ? this.renderer.info.render : { triangles: 0, calls: 0 };
    const visibleZones = LAYERS.filter((l) => this.zoneGroups[l.id] && this.zoneGroups[l.id].visible).map((l) => l.id);
    return {
      kind: 'diorama3d',
      loaded: this.loaded,
      nodes: this.nodes.size,
      zones: visibleZones,
      layerTargets: { ...this.layerTargets },
      playing: this.playing,
      energy: Math.round((this.energyShown || 0) * 1000) / 1000,
      pan: this.pan,
      yaw: this.yaw,
      pitch: this.pitch,
      zoom: this.zoom,
      triangles: info.triangles || 0,
      calls: info.calls || 0,
      reducedMotion: this.reducedMotion,
      orbScale: this.anim.orbCore ? this.anim.orbCore.node.scale.x : 1
    };
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.bound.down);
    this.canvas.removeEventListener('pointermove', this.bound.move);
    this.canvas.removeEventListener('pointerup', this.bound.up);
    this.canvas.removeEventListener('pointercancel', this.bound.up);
    this.canvas.removeEventListener('wheel', this.bound.wheel);
    this.canvas.removeEventListener('keydown', this.bound.key);
    window.removeEventListener('resize', this.bound.resize);
    if (this.resizeObserver) {
      try { this.resizeObserver.disconnect(); } catch (err) { /* ignore */ }
      this.resizeObserver = null;
    }
    if (this.root) {
      this.root.traverse((node) => {
        if (node.geometry) { try { node.geometry.dispose(); } catch (err) { /* ignore */ } }
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => { try { m.dispose(); } catch (err) { /* ignore */ } });
        }
      });
    }
    if (this.renderer) { try { this.renderer.dispose(); } catch (err) { /* ignore */ } }
    this.nodes.clear();
    this.materials.clear();
    this.meshes = [];
    this.root = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.loaded = false;
  }
}
