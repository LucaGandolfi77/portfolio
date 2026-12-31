/* Privacy Audit 3D — Three.js privacy observatory (Blender GLB) */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { TOKEN_CATEGORY } from './config.js';
import { clamp, scoreTone, tokenColor, tokenLevels, tokenTone } from './model.js';

const MODEL_URL = 'models/privacy.glb';
const CATEGORY_MATERIALS = {
  cookies: ['CookieMat'],
  storage: ['StorageMat'],
  database: ['DatabaseMat'],
  permissions: ['PermissionMat']
};
const TONE_COLORS = {
  good: '#34d399',
  warn: '#fbbf24',
  bad: '#fb7185'
};
const CATEGORY_KEYS = ['cookies', 'storage', 'database', 'permissions'];
const TOKEN_PRIMARY = {
  cookies: 'Token_Cookie_0',
  storage: 'Token_Storage_0',
  database: 'Token_Database_0',
  permissions: 'Token_KeyShaft'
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

export class AuditScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.onTokenClick = options.onTokenClick || (() => {});
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.nodes = new Map();
    this.materials = new Map();
    this.meshes = [];
    this.tokenGroups = {};
    this.tokenAnchors = {};
    this.tokenLevels = { cookies: 0, storage: 0, database: 0, permissions: 0 };
    this.score = 100;
    this.tone = 'good';
    this.scanPulse = 0;
    this.time = 0;
    this.loaded = false;
    this.yaw = 0;
    this.pitch = 0.72;
    this.zoom = 1;
    this.defaultYaw = 0;
    this.defaultPitch = 0.72;
    this.defaultZoom = 1;
    this.target = new THREE.Vector3(0, 0.48, 0);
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
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

    this.lights.hemi = new THREE.HemisphereLight(0xeaf6ff, 0x111a30, 1.05);
    this.scene.add(this.lights.hemi);
    this.lights.key = new THREE.DirectionalLight(0xf2f8ff, 2.0);
    this.lights.key.position.set(-3.0, 7.2, 4.8);
    this.scene.add(this.lights.key);
    this.lights.fill = new THREE.DirectionalLight(0x5bc8e8, 0.95);
    this.lights.fill.position.set(4.8, 4.0, 3.4);
    this.scene.add(this.lights.fill);
    this.lights.rim = new THREE.DirectionalLight(0xa98bff, 0.95);
    this.lights.rim.position.set(1.2, 3.6, -5.2);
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

    for (const [groupName, category] of Object.entries(TOKEN_CATEGORY)) {
      const group = this.nodes.get(groupName);
      if (!group) continue;
      group.updateMatrixWorld(true);
      const world = new THREE.Vector3();
      group.getWorldPosition(world);
      const radius = Math.hypot(world.x, world.z) || 2.0;
      const angle = Math.atan2(world.z, world.x);
      this.tokenGroups[category] = {
        group,
        radius,
        baseAngle: angle,
        baseY: world.y,
        phase: CATEGORY_KEYS.indexOf(category) * 1.3
      };
      this.tokenAnchors[category] = group;
    }

    this.anim = {
      gem: this.nodes.get('VaultGem') || null,
      halos: ['CoreHalo', 'CoreHalo_2'].map((n) => this.nodes.get(n)).filter(Boolean),
      rings: ['ScanRing_0', 'ScanRing_1', 'ScanRing_2'].map((n) => this.nodes.get(n)).filter(Boolean),
      dome: this.nodes.get('PrivacyDome') || null
    };
    this.baseRingRot = this.anim.rings.map((r) => r.rotation.clone());
    this.baseHaloRot = this.anim.halos.map((r) => r.rotation.clone());
    this.baseTransforms = new Map();
    for (const mesh of this.meshes) {
      // keep material restore information
      if (mesh.material && mesh.material.emissive) {
        mesh.material.userData = mesh.material.userData || {};
      }
    }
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
    this.lights.hemi.intensity = this.dark ? 0.95 : 1.08;
  }

  update(snapshot, score) {
    this.tokenLevels = tokenLevels(snapshot);
    this.score = Number.isFinite(Number(score)) ? clamp(Number(score), 0, 100) : 100;
    this.tone = scoreTone(this.score);
    if (this.loaded) this.applyState();
  }

  scan() {
    this.scanPulse = 1;
  }

  applyState() {
    for (const category of CATEGORY_KEYS) {
      const value = this.tokenLevels[category] || 0;
      const tone = tokenTone(value);
      const color = tokenColor(category, tone);
      const strength = tone === 'idle' ? 0.1 : tone === 'low' ? 0.85 : tone === 'medium' ? 1.5 : 2.3;
      for (const matName of CATEGORY_MATERIALS[category]) {
        const mat = this.materials.get(matName);
        if (!mat) continue;
        if (mat.color) mat.color.set(tone === 'idle' ? '#64748b' : color);
        if (mat.emissive) mat.emissive.set(tone === 'idle' ? '#334155' : color);
        if (mat.emissiveIntensity != null) mat.emissiveIntensity = strength;
      }
    }
    const gemMat = this.materials.get('GemMat');
    if (gemMat) {
      const gemColor = TONE_COLORS[this.tone];
      if (gemMat.color) gemMat.color.set(gemColor);
      if (gemMat.emissive) gemMat.emissive.set(gemColor);
    }
    const glow = this.materials.get('GlowCyanMat');
    if (glow) {
      const base = this.tone === 'bad' ? '#fb7185' : this.tone === 'warn' ? '#fbbf24' : '#22d3ee';
      if (glow.emissive) glow.emissive.set(base);
    }
    const dome = this.materials.get('DomeGlassMat');
    if (dome && dome.emissive) dome.emissive.set(TONE_COLORS[this.tone]);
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
    this.pitch = clamp(this.drag.pitch + dy * 0.0042, 0.28, 1.24);
  }

  hitToken(ev) {
    if (!this.loaded) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointer.set(x, y);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (!hits.length) return null;
    for (const hit of hits) {
      let node = hit.object;
      while (node) {
        if (node.name && TOKEN_CATEGORY[node.name]) return TOKEN_CATEGORY[node.name];
        node = node.parent;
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
        const category = this.hitToken(ev);
        if (category) this.onTokenClick(category);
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
    else if (ev.key === 'ArrowUp') this.pitch = clamp(this.pitch + 0.06, 0.28, 1.24);
    else if (ev.key === 'ArrowDown') this.pitch = clamp(this.pitch - 0.06, 0.28, 1.24);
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
    const needW = 3.5 / (halfTan * Math.max(0.4, aspect));
    const needH = 2.15 / halfTan;
    const baseDist = Math.max(8.3, needW, needH);
    const dist = baseDist * this.zoom;
    const sway = this.reducedMotion ? 0 : Math.sin(this.time * 0.24) * 0.04;
    const yaw = this.yaw + sway;
    const elev = clamp(this.pitch + (this.reducedMotion ? 0 : Math.sin(this.time * 0.18) * 0.01), 0.22, 1.36);
    const y = this.target.y + Math.sin(elev) * dist;
    const z = this.target.z + Math.cos(elev) * Math.cos(yaw) * dist;
    const x = this.target.x + Math.cos(elev) * Math.sin(yaw) * dist;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }

  render(dt = 0) {
    if (!this.renderer || !this.loaded) return;
    this.time += dt;
    const t = this.time;
    const reduced = this.reducedMotion;
    this.scanPulse = Math.max(0, this.scanPulse - dt * 1.25);
    const pulse = this.scanPulse;

    // orbit tokens
    for (const category of CATEGORY_KEYS) {
      const entry = this.tokenGroups[category];
      if (!entry) continue;
      const tone = tokenTone(this.tokenLevels[category] || 0);
      const ang = entry.baseAngle + (reduced ? 0 : t * 0.16 * (tone === 'idle' ? 0.4 : 1));
      entry.group.position.x = Math.cos(ang) * entry.radius;
      entry.group.position.z = Math.sin(ang) * entry.radius;
      entry.group.position.y = entry.baseY + (reduced ? 0 : Math.sin(t * 1.25 + entry.phase) * 0.07);
      entry.group.rotation.y = reduced ? 0 : t * 0.35 + entry.phase;
    }

    // vault gem pulse & colour
    const gemMat = this.materials.get('GemMat');
    if (gemMat && gemMat.emissiveIntensity != null) {
      const base = this.tone === 'good' ? 1.9 : this.tone === 'warn' ? 2.2 : 2.5;
      gemMat.emissiveIntensity = base + (reduced ? 0 : Math.sin(t * 2.3) * 0.35) + pulse * 2.6;
    }
    if (this.anim.gem) {
      const s = reduced ? 1 : 1 + Math.sin(t * 1.7) * 0.035 + pulse * 0.12;
      this.anim.gem.scale.setScalar(s);
      if (!reduced) this.anim.gem.rotation.y = t * 0.35;
    }
    // scan rings
    this.anim.rings.forEach((ring, i) => {
      const base = this.baseRingRot[i];
      if (reduced) {
        ring.rotation.copy(base);
        const s = 1 + pulse * 0.04;
        ring.scale.setScalar(s);
      } else {
        const speed = (0.22 + pulse * 1.8) * (i % 2 === 0 ? 1 : -1);
        ring.rotation.set(base.x + Math.sin(t * 0.35 + i) * 0.1, base.y + t * speed * 0.55, base.z + t * speed * 0.4);
        const s = 1 + Math.sin(t * 0.9 + i * 1.4) * 0.025 + pulse * 0.09;
        ring.scale.setScalar(s);
      }
    });
    this.anim.halos.forEach((halo, i) => {
      const base = this.baseHaloRot[i];
      if (reduced) halo.rotation.copy(base);
      else halo.rotation.set(base.x + Math.sin(t * 0.5 + i) * 0.2, base.y + t * (0.35 + pulse) * (i === 0 ? 1 : -1), base.z + Math.cos(t * 0.4 + i) * 0.15);
    });
    const domeMat = this.materials.get('DomeGlassMat');
    if (domeMat && domeMat.emissiveIntensity != null) {
      domeMat.emissiveIntensity = 0.16 + pulse * 0.65 + (reduced ? 0 : Math.sin(t * 1.1) * 0.05);
    }
    const ringMat = this.materials.get('ScanRingMat');
    if (ringMat && ringMat.emissiveIntensity != null) ringMat.emissiveIntensity = 1.5 + pulse * 2.6;

    this.scanShown = pulse;
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  }

  tokenScreenPoint(category) {
    if (!this.loaded) return null;
    const entry = this.tokenGroups[category];
    if (!entry) return null;
    this.root.updateMatrixWorld(true);
    const primary = TOKEN_PRIMARY[category] && this.nodes.get(TOKEN_PRIMARY[category]);
    const world = new THREE.Vector3();
    if (primary) primary.getWorldPosition(world);
    else entry.group.getWorldPosition(world);
    world.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + (world.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-world.y * 0.5 + 0.5) * rect.height
    };
  }

  debugInfo() {
    const info = this.renderer ? this.renderer.info.render : { triangles: 0, calls: 0 };
    const tones = {};
    for (const key of CATEGORY_KEYS) tones[key] = tokenTone(this.tokenLevels[key] || 0);
    return {
      kind: 'audit3d',
      loaded: this.loaded,
      nodes: this.nodes.size,
      tokens: { ...this.tokenLevels },
      tokenTones: tones,
      score: this.score,
      tone: this.tone,
      scanPulse: Math.round((this.scanShown || 0) * 1000) / 1000,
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
  }
}
