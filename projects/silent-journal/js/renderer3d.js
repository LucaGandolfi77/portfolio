/* Silent Journal 3D — Three.js encrypted journal vault (Blender GLB) */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { clamp, visibleCrystals } from './model.js';

const MODEL_URL = 'models/journal.glb';
const ENTRY_RX = 1.92;
const ENTRY_RZ = 1.32;
const TONE = {
  setup: { primary: '#b39afc', core: '#c4b5fd' },
  locked: { primary: '#fbbf24', core: '#fbbf24' },
  unlocked: { primary: '#5eead4', core: '#7df2da' }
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

export class JournalScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.onNodeClick = options.onNodeClick || (() => {});
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.nodes = new Map();
    this.materials = new Map();
    this.meshes = [];
    this.built = false;
    this.status = 'setup';
    this.unlocked = false;
    this.hasMeta = false;
    this.entryCount = 0;
    this.pulseValue = 0;
    this.time = 0;
    this.yaw = 0;
    this.pitch = 0.66;
    this.zoom = 1;
    this.defaultYaw = 0;
    this.defaultPitch = 0.66;
    this.defaultZoom = 1;
    this.target = new THREE.Vector3(0, 0.92, 0);
    this.drag = null;
    this.pointers = new Map();
    this.pinchDist = 0;
    this.downAt = 0;
    this.moved = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.resizeObserver = null;
    this.lights = {};
    this.anim = {};
    this.dark = false;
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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 90);

    this.lights.hemi = new THREE.HemisphereLight(0xf0e9ff, 0x120b22, 1.02);
    this.scene.add(this.lights.hemi);
    this.lights.key = new THREE.DirectionalLight(0xf6f0ff, 2.0);
    this.lights.key.position.set(-2.8, 7.4, 4.6);
    this.scene.add(this.lights.key);
    this.lights.fill = new THREE.DirectionalLight(0xb39afc, 1.05);
    this.lights.fill.position.set(4.8, 4.2, 3.2);
    this.scene.add(this.lights.fill);
    this.lights.rim = new THREE.DirectionalLight(0xf0abfc, 0.95);
    this.lights.rim.position.set(1.0, 3.8, -5.2);
    this.scene.add(this.lights.rim);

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
        }
      }
    });
    this.scene.add(this.root);
    this.root.updateMatrixWorld(true);

    const crystals = [];
    for (let i = 0; i < 6; i += 1) {
      const node = this.nodes.get(`EntryCrystal_${i}`);
      const halo = this.nodes.get(`EntryHalo_${i}`);
      if (!node) continue;
      const base = node.position.clone();
      const angle = Math.atan2(base.z / ENTRY_RZ, base.x / ENTRY_RX);
      crystals.push({
        node,
        halo,
        basePosition: base,
        baseScale: node.scale.clone(),
        haloScale: halo ? halo.scale.clone() : new THREE.Vector3(1, 1, 1),
        haloRotation: halo ? halo.rotation.clone() : new THREE.Euler(),
        rx: ENTRY_RX,
        rz: ENTRY_RZ,
        angle,
        phase: i * 1.1
      });
    }

    const vault = this.nodes.get('VaultRig');
    const shackle = this.nodes.get('Lock_Shackle');
    const quill = this.nodes.get('Quill');
    const ink = this.nodes.get('Ink');
    this.anim = {
      vault,
      vaultBaseY: vault ? vault.position.y : 0,
      vaultBaseRotY: vault ? vault.rotation.y : 0,
      shackle,
      shackleBase: shackle ? shackle.position.clone() : null,
      shackleRotBase: shackle ? shackle.rotation.clone() : null,
      core: this.nodes.get('Lock_Core') || null,
      coreBaseScale: this.nodes.get('Lock_Core') ? this.nodes.get('Lock_Core').scale.clone() : null,
      halos: ['CoreHalo_0', 'CoreHalo_1'].map((n) => this.nodes.get(n)).filter(Boolean),
      haloBaseRot: ['CoreHalo_0', 'CoreHalo_1'].map((n) => this.nodes.get(n)).filter(Boolean).map((n) => n.rotation.clone()),
      rings: ['LockRing_0', 'LockRing_1', 'LockRing_2'].map((n) => this.nodes.get(n)).filter(Boolean),
      ringBaseRot: ['LockRing_0', 'LockRing_1', 'LockRing_2'].map((n) => this.nodes.get(n)).filter(Boolean).map((n) => n.rotation.clone()),
      book: this.nodes.get('Book') || null,
      bookBaseRot: this.nodes.get('Book') ? this.nodes.get('Book').rotation.clone() : null,
      quill,
      quillBasePos: quill ? quill.position.clone() : null,
      quillBaseRot: quill ? quill.rotation.clone() : null,
      ink,
      inkBasePos: ink ? ink.position.clone() : null,
      crystals,
      sparks: Array.from({ length: 8 }, (_, i) => this.nodes.get(`Spark_${i}`)).filter(Boolean).map((node, i) => ({
        node, baseScale: node.scale.clone(), baseY: node.position.y, phase: i * 0.9
      }))
    };
    this.built = true;
    this.loaded = true;
    this.resize();
    this.applyState();
    this.render(0);
    return true;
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
    this.lights.key.intensity = this.dark ? 1.9 : 2.05;
    this.lights.hemi.intensity = this.dark ? 0.94 : 1.06;
  }

  update(model = {}) {
    if (model.status) this.status = model.status;
    this.unlocked = this.status === 'unlocked';
    this.hasMeta = this.status !== 'setup';
    if (model.entryCount != null) this.entryCount = Math.max(0, Number(model.entryCount) || 0);
    if (this.built) this.applyState();
  }

  pulse(strength = 1) {
    this.pulseValue = Math.max(this.pulseValue, clamp(Number(strength) || 1, 0, 1.5));
  }

  applyState() {
    const tone = TONE[this.status] || TONE.setup;
    const coreMat = this.materials.get('CoreMat');
    if (coreMat) {
      if (coreMat.color) coreMat.color.set(tone.core);
      if (coreMat.emissive) coreMat.emissive.set(tone.primary);
    }
    const keyhole = this.materials.get('KeyholeMat');
    if (keyhole) {
      if (keyhole.color) keyhole.color.set(tone.primary);
      if (keyhole.emissive) keyhole.emissive.set(tone.primary);
    }
    const glow = this.materials.get('GlowLavMat');
    if (glow && glow.emissive) glow.emissive.set(tone.primary);
    const pages = this.materials.get('BookPagesMat');
    if (pages) {
      if (pages.color) pages.color.set(this.unlocked ? '#f6efe2' : '#d9d1e6');
      if (pages.emissive) pages.emissive.set(this.unlocked ? '#fde8c8' : '#8b7fb8');
      if (pages.emissiveIntensity != null) pages.emissiveIntensity = this.unlocked ? 0.34 : 0.06;
    }
    const count = visibleCrystals(this.entryCount);
    for (let i = 0; i < (this.anim.crystals ? this.anim.crystals.length : 0); i += 1) {
      const item = this.anim.crystals[i];
      const visible = i < count;
      if (!visible) {
        item.node.scale.setScalar(0.0001);
        if (item.halo) item.halo.scale.setScalar(0.0001);
      } else {
        item.node.scale.copy(item.baseScale);
        if (item.halo) item.halo.scale.copy(item.haloScale);
      }
    }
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
    this.pitch = clamp(this.drag.pitch + dy * 0.0042, 0.24, 1.2);
  }

  hitAnchor(ev) {
    if (!this.built) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointer.set(x, y);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    const visibleCount = visibleCrystals(this.entryCount);
    for (const hit of hits) {
      let node = hit.object;
      let guard = 0;
      while (node && guard < 12) {
        const name = node.name || '';
        const crystal = /^EntryCrystal_(\d+)$/.exec(name);
        if (crystal) {
          const index = Number(crystal[1]);
          return index < visibleCount ? { kind: 'entry', index } : null;
        }
        if (/^EntryHalo_(\d+)$/.test(name)) {
          const index = Number(name.split('_')[1]);
          return index < visibleCount ? { kind: 'entry', index } : null;
        }
        if (/^(Lock|CoreHalo|VaultRig)/.test(name)) return { kind: 'vault', index: 0 };
        if (name === 'Book' || name.startsWith('Book_')) return { kind: 'book', index: 0 };
        if (name === 'Quill' || name.startsWith('Quill_') || name === 'Ink' || name.startsWith('Ink_')) return { kind: 'quill', index: 0 };
        node = node.parent;
        guard += 1;
      }
    }
    return null;
  }

  onPointerUp(ev) {
    this.pointers.delete(ev.pointerId);
    try { this.canvas.releasePointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    if (this.drag && ev.pointerId === this.drag.id) {
      const wasClick = this.moved < 6 && (performance.now() - this.downAt) < 600;
      this.drag = null;
      this.canvas.classList.remove('is-dragging');
      if (wasClick) {
        const anchor = this.hitAnchor(ev);
        if (anchor) this.onNodeClick(anchor.kind, anchor.index);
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
    else if (ev.key === 'ArrowUp') this.pitch = clamp(this.pitch + 0.06, 0.24, 1.2);
    else if (ev.key === 'ArrowDown') this.pitch = clamp(this.pitch - 0.06, 0.24, 1.2);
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
    const needW = 3.45 / (halfTan * Math.max(0.4, aspect));
    const needH = 2.4 / halfTan;
    const baseDist = Math.max(8.8, needW, needH);
    const dist = baseDist * this.zoom;
    const sway = this.reducedMotion ? 0 : Math.sin(this.time * 0.23) * 0.04;
    const yaw = this.yaw + sway;
    const elev = clamp(this.pitch + (this.reducedMotion ? 0 : Math.sin(this.time * 0.17) * 0.01), 0.2, 1.3);
    const y = this.target.y + Math.sin(elev) * dist;
    const z = this.target.z + Math.cos(elev) * Math.cos(yaw) * dist;
    const x = this.target.x + Math.cos(elev) * Math.sin(yaw) * dist;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }

  render(dt = 0) {
    if (!this.renderer || !this.built) return;
    this.time += dt;
    const t = this.time;
    const reduced = this.reducedMotion;
    this.pulseValue = Math.max(0, this.pulseValue - dt * 1.05);
    const pulse = this.pulseValue;
    const tone = TONE[this.status] || TONE.setup;
    const unlocked = this.unlocked;

    // Vault rig float, sway, core, halos and rings.
    const vault = this.anim.vault;
    if (vault) {
      vault.position.y = this.anim.vaultBaseY + (unlocked ? 0.16 : 0) + (reduced ? 0 : Math.sin(t * 1.2) * 0.05) + pulse * 0.08;
      vault.rotation.y = this.anim.vaultBaseRotY + (reduced ? 0 : Math.sin(t * 0.35) * 0.1);
    }
    const shackle = this.anim.shackle;
    if (shackle && this.anim.shackleBase) {
      shackle.position.y = this.anim.shackleBase.y + (unlocked ? 0.17 : 0) + pulse * 0.04;
      shackle.rotation.z = this.anim.shackleRotBase.z + (unlocked ? 0.16 : 0);
    }
    const core = this.anim.core;
    if (core) {
      const s = reduced ? 1 : 1 + Math.sin(t * 1.9) * 0.05 + pulse * 0.16;
      if (this.anim.coreBaseScale) core.scale.set(this.anim.coreBaseScale.x * s, this.anim.coreBaseScale.y * (reduced ? 1 : 1 + Math.sin(t * 2.2) * 0.06 + pulse * 0.2), this.anim.coreBaseScale.z * s);
      if (!reduced) core.rotation.y = t * 0.4;
      else core.rotation.y = 0;
    }
    const coreMat = this.materials.get('CoreMat');
    if (coreMat && coreMat.emissiveIntensity != null) {
      coreMat.emissiveIntensity = (unlocked ? 2.5 : 2.0) + (reduced ? 0 : Math.sin(t * 2.4) * 0.35) + pulse * 2.8;
    }
    const keyholeMat = this.materials.get('KeyholeMat');
    if (keyholeMat && keyholeMat.emissiveIntensity != null) {
      keyholeMat.emissiveIntensity = 1.5 + (reduced ? 0 : Math.sin(t * 1.6) * 0.2) + pulse * 2.2;
    }
    this.anim.halos.forEach((halo, i) => {
      const base = this.anim.haloBaseRot[i];
      if (reduced) halo.rotation.copy(base);
      else halo.rotation.set(base.x + Math.sin(t * 0.5 + i) * 0.2, base.y + t * (0.32 + pulse * 1.2) * (i === 0 ? 1 : -1), base.z + Math.cos(t * 0.4 + i) * 0.15);
    });
    this.anim.rings.forEach((ring, i) => {
      const base = this.anim.ringBaseRot[i];
      if (reduced) {
        ring.rotation.copy(base);
        ring.scale.setScalar(1 + pulse * 0.05);
      } else {
        const speed = (unlocked ? 0.4 : 0.2) + pulse * 1.5;
        const dir = i % 2 === 0 ? 1 : -1;
        ring.rotation.set(base.x + Math.sin(t * 0.32 + i) * 0.1, base.y + t * speed * 0.55 * dir, base.z + t * speed * 0.4 * dir);
        ring.scale.setScalar(1 + Math.sin(t * 0.85 + i * 1.3) * 0.03 + pulse * 0.09);
      }
    });

    // Entry crystals orbit the desk; visible count follows stored entries.
    const count = visibleCrystals(this.entryCount);
    const extra = Math.min(1.6, Math.max(0, this.entryCount - 6) * 0.3);
    const orbitSpeed = unlocked ? 0.13 : 0.04;
    if (this.anim.crystals) {
      this.anim.crystals.forEach((item, i) => {
        const visible = i < count;
        if (!visible) {
          item.node.scale.setScalar(0.0001);
          if (item.halo) item.halo.scale.setScalar(0.0001);
          return;
        }
        const angle = item.angle + (reduced ? 0 : t * orbitSpeed);
        const x = Math.cos(angle) * item.rx;
        const z = Math.sin(angle) * item.rz;
        const y = item.basePosition.y + (reduced ? 0 : Math.sin(t * 1.35 + item.phase) * 0.09) + (unlocked ? 0.04 : 0) + pulse * 0.12;
        item.node.position.set(x, y, z);
        if (item.halo) item.halo.position.set(x, y, z);
        const rise = 1 + (reduced ? 0 : Math.sin(t * 1.6 + i) * 0.035) + pulse * 0.16;
        item.node.scale.copy(item.baseScale).multiplyScalar(rise);
        item.node.rotation.y = reduced ? 0 : t * 0.55 * (i % 2 === 0 ? 1 : -1) + item.phase;
        if (item.halo) {
          item.halo.scale.copy(item.haloScale).multiplyScalar(rise);
          if (reduced) item.halo.rotation.copy(item.haloRotation);
          else item.halo.rotation.set(item.haloRotation.x + Math.sin(t * 0.5 + i) * 0.18, item.haloRotation.y + t * 0.5 * (i % 2 === 0 ? 1 : -1), item.haloRotation.z);
        }
      });
    }
    const crystalMat = this.materials.get('CrystalMat');
    if (crystalMat && crystalMat.emissiveIntensity != null) {
      crystalMat.emissiveIntensity = (unlocked ? 1.5 : 0.9) + extra + pulse * 2.2 + (reduced ? 0 : Math.sin(t * 2.1) * 0.15);
    }
    const crystalAltMat = this.materials.get('CrystalAltMat');
    if (crystalAltMat && crystalAltMat.emissiveIntensity != null) {
      crystalAltMat.emissiveIntensity = (unlocked ? 1.4 : 0.82) + extra + pulse * 2.1 + (reduced ? 0 : Math.sin(t * 2.1 + 1.2) * 0.15);
    }
    const haloMat = this.materials.get('CrystalHaloMat');
    if (haloMat && haloMat.emissiveIntensity != null) haloMat.emissiveIntensity = 1.3 + pulse * 2.0;

    // Book pages, ribbon, quill, ink bottle and sparks.
    const glowMat = this.materials.get('GlowLavMat');
    if (glowMat && glowMat.emissiveIntensity != null) {
      glowMat.emissiveIntensity = 1.8 + (unlocked ? 0.5 : 0) + pulse * 2.2;
    }
    const pagesMat = this.materials.get('BookPagesMat');
    if (pagesMat && pagesMat.emissiveIntensity != null) {
      pagesMat.emissiveIntensity = (unlocked ? 0.34 : 0.06) + pulse * 0.45 + (reduced ? 0 : Math.sin(t * 1.1) * 0.03);
    }
    const ribbonMat = this.materials.get('RibbonMat');
    if (ribbonMat && ribbonMat.emissiveIntensity != null) ribbonMat.emissiveIntensity = (unlocked ? 0.85 : 0.35) + pulse * 0.8;
    const inkMat = this.materials.get('InkLiquidMat');
    if (inkMat && inkMat.emissiveIntensity != null) inkMat.emissiveIntensity = 0.9 + (unlocked ? 0.4 : 0) + pulse * 1.5 + (reduced ? 0 : Math.sin(t * 1.8) * 0.12);
    const quill = this.anim.quill;
    if (quill && this.anim.quillBasePos) {
      quill.position.y = this.anim.quillBasePos.y + (reduced ? 0 : Math.sin(t * 1.15 + 0.6) * 0.07) + pulse * 0.06;
      if (!reduced) {
        quill.rotation.x = this.anim.quillBaseRot.x + Math.sin(t * 0.7) * 0.05;
        quill.rotation.z = this.anim.quillBaseRot.z + Math.sin(t * 0.55 + 1) * 0.07;
      }
    }
    const ink = this.anim.ink;
    if (ink && this.anim.inkBasePos) {
      ink.position.y = this.anim.inkBasePos.y + pulse * 0.04;
    }
    for (const spark of this.anim.sparks || []) {
      const s = reduced ? 1 : 0.72 + 0.28 * Math.sin(t * 2.1 + spark.phase) + pulse * 0.4;
      spark.node.scale.copy(spark.baseScale).multiplyScalar(Math.max(0.15, s));
      spark.node.position.y = spark.baseY + (reduced ? 0 : Math.sin(t * 0.8 + spark.phase) * 0.08);
    }
    const sparkMat = this.materials.get('SparkMat');
    if (sparkMat && sparkMat.emissiveIntensity != null) sparkMat.emissiveIntensity = 1.9 + pulse * 1.8;

    this.shownPulse = pulse;
    this.shownTone = tone.primary;
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  }

  anchorScreenPoint(kind = 'vault', index = 0) {
    if (!this.built) return null;
    this.root.updateMatrixWorld(true);
    let node = null;
    if (kind === 'entry') node = this.nodes.get(`EntryCrystal_${index}`);
    else if (kind === 'book') node = this.nodes.get('Book_PagesRight');
    else if (kind === 'quill') node = this.nodes.get('Quill_Feather');
    else node = this.nodes.get('Lock_Body');
    if (!node) return null;
    const world = new THREE.Vector3();
    node.getWorldPosition(world);
    world.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + (world.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-world.y * 0.5 + 0.5) * rect.height
    };
  }

  debugInfo() {
    const info = this.renderer ? this.renderer.info.render : { triangles: 0, calls: 0 };
    const count = visibleCrystals(this.entryCount);
    return {
      kind: 'journal3d',
      loaded: Boolean(this.built),
      nodes: this.nodes.size,
      status: this.status,
      unlocked: this.unlocked,
      entryCount: this.entryCount,
      crystalsVisible: count,
      pulse: Math.round((this.shownPulse || 0) * 1000) / 1000,
      yaw: this.yaw,
      pitch: this.pitch,
      zoom: this.zoom,
      triangles: info.triangles || 0,
      calls: info.calls || 0,
      reducedMotion: this.reducedMotion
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
    this.built = false;
    this.anim = {};
  }
}
