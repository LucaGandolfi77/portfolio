/* Crochet Studio 3D — Three.js scenes for the 3D learn stage and rhythm practice table */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { STITCHES, allStepNodes, getStitch, hookPositions } from './stitches.js';
import { MAX_FABRIC, TARGET_PHASE, markerPosition } from './game.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const MODEL_URL = 'models/crochet.glb';

const COL_PERFECT = new THREE.Color('#ff6b8a');
const COL_GOOD = new THREE.Color('#5fd6b5');
const COL_MINT = new THREE.Color('#8fd6bb');
const COL_GOLD = new THREE.Color('#ffd166');

let bufferPromise = null;

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (err) {
    return false;
  }
}

async function loadCrochetGLTF(url = MODEL_URL) {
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

function makeShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(60,36,28,0.55)');
  g.addColorStop(0.5, 'rgba(60,36,28,0.25)');
  g.addColorStop(1, 'rgba(60,36,28,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

class CraftBase {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.nodes = new Map();
    this.loaded = false;
    this.time = 0;
    this.baseYaw = 0;
    this.basePitch = 0;
    this.drag = null;
    this.resizeObserver = null;
    this.shadowTexture = null;
    this.boundResize = () => this.resize();
    this.boundPointerDown = (ev) => this.onPointerDown(ev);
    this.boundPointerMove = (ev) => this.onPointerMove(ev);
    this.boundPointerUp = (ev) => this.onPointerUp(ev);
    this.boundKeyDown = (ev) => this.onKeyDown(ev);
    this.boundWheel = (ev) => ev.preventDefault();
  }

  async initBase(fov = 34) {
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
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 40);

    this.scene.add(new THREE.HemisphereLight(0xfff6ee, 0x8c6b5c, 0.95));
    const key = new THREE.DirectionalLight(0xfff2e0, 1.9);
    key.position.set(2.4, 4.2, 3.4);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffc9d6, 0.85);
    fill.position.set(-2.8, 2.4, 1.8);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xbff0e2, 0.8);
    rim.position.set(0.6, 2.6, -2.6);
    this.scene.add(rim);

    this.shadowTexture = makeShadowTexture();
    if (this.shadowTexture) {
      const mat = new THREE.MeshBasicMaterial({ map: this.shadowTexture, transparent: true, opacity: 0.5, depthWrite: false });
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.4), mat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(0, 0.002, -0.1);
      this.scene.add(shadow);
      this.shadowMesh = shadow;
    }

    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    this.canvas.addEventListener('pointermove', this.boundPointerMove);
    this.canvas.addEventListener('pointerup', this.boundPointerUp);
    this.canvas.addEventListener('pointercancel', this.boundPointerUp);
    this.canvas.addEventListener('keydown', this.boundKeyDown);
    this.canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    window.addEventListener('resize', this.boundResize);
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    this.resize();
    return true;
  }

  async loadBase(url = MODEL_URL) {
    const gltf = await loadCrochetGLTF(url);
    this.root = gltf.scene;
    this.root.traverse((node) => {
      if (node.name) this.nodes.set(node.name, node);
      if (node.isMesh) node.frustumCulled = false;
    });
    this.scene.add(this.root);
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(200, Math.round(this.canvas.clientWidth || 420));
    const h = Math.max(220, Math.round(this.canvas.clientHeight || 420));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  updateCamera(target = new THREE.Vector3(0, 0.28, 0), radius = 4.0, baseElev = 0.3, minHalfWidth = 0) {
    if (!this.camera) return;
    const aspect = this.camera.aspect || 1;
    let fit = Math.max(1, 0.9 / Math.max(0.5, aspect));
    if (minHalfWidth > 0) {
      // Narrow portrait stages need extra distance to keep the whole lane in frame.
      const halfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov || 34) / 2);
      const required = minHalfWidth / (halfTan * Math.max(0.35, aspect));
      fit = Math.max(fit, required / radius);
    }
    const elev = clamp(baseElev + this.basePitch, 0.08, 1.1);
    const yaw = this.baseYaw + (!this.reducedMotion ? Math.sin(this.time * 0.32) * 0.12 : 0);
    const r = radius * fit;
    this.camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(elev) * r,
      target.y + Math.sin(elev) * r,
      target.z + Math.cos(yaw) * Math.cos(elev) * r
    );
    this.camera.lookAt(target);
  }

  onPointerDown(ev) {
    if (ev.button != null && ev.button !== 0) return;
    this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    try { this.canvas.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    this.canvas.classList.add('is-dragging');
    ev.preventDefault();
  }

  onPointerMove(ev) {
    if (!this.drag || ev.pointerId !== this.drag.id) return;
    const dx = ev.clientX - this.drag.x;
    const dy = ev.clientY - this.drag.y;
    this.drag.x = ev.clientX;
    this.drag.y = ev.clientY;
    this.baseYaw = clamp(this.baseYaw + dx * 0.006, -0.85, 0.85);
    this.basePitch = clamp(this.basePitch + dy * 0.004, -0.14, 0.45);
  }

  onPointerUp(ev) {
    if (!this.drag || (ev.pointerId != null && ev.pointerId !== this.drag.id)) return;
    this.drag = null;
    this.canvas.classList.remove('is-dragging');
  }

  onKeyDown(ev) {
    let handled = true;
    if (ev.key === 'ArrowLeft') this.baseYaw = clamp(this.baseYaw - 0.12, -0.85, 0.85);
    else if (ev.key === 'ArrowRight') this.baseYaw = clamp(this.baseYaw + 0.12, -0.85, 0.85);
    else if (ev.key === 'ArrowUp') this.basePitch = clamp(this.basePitch + 0.05, -0.14, 0.45);
    else if (ev.key === 'ArrowDown') this.basePitch = clamp(this.basePitch - 0.05, -0.14, 0.45);
    else if (ev.key === 'Home') this.resetView();
    else handled = false;
    if (handled) {
      // Keep camera keys from also triggering the app's step shortcuts.
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  resetView() {
    this.baseYaw = 0;
    this.basePitch = 0;
  }

  placeYarnBall(x, y, z, scale = 0.6) {
    const ball = this.nodes.get('YarnBall');
    if (ball) {
      ball.position.set(x, y, z);
      ball.scale.setScalar(scale);
    }
    for (let i = 0; i < 3; i += 1) {
      const wrap = this.nodes.get(`YarnBallWrap_${i}`);
      if (wrap) {
        wrap.position.set(x, y, z);
        wrap.scale.setScalar(scale);
      }
    }
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerup', this.boundPointerUp);
    this.canvas.removeEventListener('pointercancel', this.boundPointerUp);
    this.canvas.removeEventListener('keydown', this.boundKeyDown);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('resize', this.boundResize);
    if (this.resizeObserver) {
      try { this.resizeObserver.disconnect(); } catch (err) { /* ignore */ }
      this.resizeObserver = null;
    }
    if (this.root) {
      this.root.traverse((node) => {
        if (node.geometry) { try { node.geometry.dispose(); } catch (err) { /* ignore */ } }
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) { try { m.dispose(); } catch (err) { /* ignore */ } }
        }
      });
      this.scene.remove(this.root);
    }
    if (this.shadowMesh) {
      this.shadowMesh.geometry.dispose();
      this.shadowMesh.material.dispose();
      this.scene.remove(this.shadowMesh);
    }
    if (this.shadowTexture) { try { this.shadowTexture.dispose(); } catch (err) { /* ignore */ } }
    if (this.renderer) { try { this.renderer.dispose(); } catch (err) { /* ignore */ } }
    this.nodes.clear();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.loaded = false;
  }
}

/* ------------------------------------------------------------------ learn scene */

export class LearnScene extends CraftBase {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.kind = 'learn';
    this.stepNodes = [];
    this.stepNodeSet = new Set();
    this.activeNode = null;
    this.stitchId = 'knot';
    this.stepIndex = 0;
    this.progress = 0;
    this.hookRig = null;
    this.hasRendered = false;
  }

  async init() {
    if (!(await this.initBase(32))) return false;
    return true;
  }

  async load(url = MODEL_URL) {
    await this.loadBase(url);
    this.stepNodes = allStepNodes();
    this.stepNodeSet = new Set(this.stepNodes);
    for (const name of this.stepNodes) {
      const node = this.nodes.get(name);
      if (node) node.visible = false;
    }
    for (const name of ['TargetLoop', 'StitchTile']) {
      const node = this.nodes.get(name);
      if (node) node.visible = false;
    }
    this.hookRig = this.nodes.get('HookRig');
    if (this.hookRig) {
      this.hookRig.scale.setScalar(0.72);
      this.hookRig.visible = true;
    }
    this.placeYarnBall(-1.5, 0.34, -0.62, 0.52);
    this.loaded = true;
    this.showStep('knot', 0, 1);
    this.render(0);
    return true;
  }

  showStep(stitchId, stepIndex, progress = 1) {
    const stitch = getStitch(stitchId);
    const idx = clamp(Math.trunc(Number(stepIndex) || 0), 0, stitch.steps.length - 1);
    const step = stitch.steps[idx];
    this.stitchId = stitch.id;
    this.stepIndex = idx;
    this.progress = clamp(Number(progress) || 0, 0, 1);
    if (!this.loaded) return;
    if (this.activeNode && this.activeNode.name !== step.node) this.activeNode.visible = false;
    const node = this.nodes.get(step.node);
    if (node) {
      node.visible = true;
      node.position.set(0, 0.01 + 0.02 * this.progress, 0);
      const scale = 0.92 + 0.08 * this.progress;
      node.scale.setScalar(scale);
      node.rotation.y = (1 - this.progress) * 0.12;
      if (node.material && node.material.emissiveIntensity != null) {
        node.material.emissiveIntensity = 0.12 + this.progress * 0.18;
      }
      this.activeNode = node;
    }
    if (this.hookRig) {
      const pos = hookPositions(step, this.progress);
      this.hookRig.position.set(pos.x, pos.y, pos.z);
      this.hookRig.rotation.set(-0.16, pos.ry || -0.3, 0.08);
    }
  }

  render(dt = 0) {
    if (!this.renderer || !this.loaded) return;
    this.time += dt;
    this.updateCamera(new THREE.Vector3(0, 0.3, 0), 3.55, 0.32);
    this.renderer.render(this.scene, this.camera);
    this.hasRendered = true;
  }

  debugInfo() {
    return {
      kind: 'learn',
      loaded: this.loaded,
      activeStitch: this.stitchId,
      activeStep: this.stepIndex,
      activeNode: this.activeNode ? this.activeNode.name : null,
      visibleSteps: this.stepNodes.filter((name) => {
        const n = this.nodes.get(name);
        return Boolean(n && n.visible);
      }),
      nodes: Array.from(this.nodes.keys()),
      triangles: this.renderer ? this.renderer.info.render.triangles : 0,
      calls: this.renderer ? this.renderer.info.render.calls : 0,
      yaw: this.baseYaw,
      pitch: this.basePitch,
      reducedMotion: this.reducedMotion
    };
  }
}

/* ------------------------------------------------------------------ practice scene */

const LANE_X1 = -1.45;
const LANE_X2 = 1.45;
const LANE_Z = 1.05;
const SWATCH_COLS = 14;
const SWATCH_ROWS = 10;
const SWATCH_MAX = Math.min(MAX_FABRIC, SWATCH_COLS * SWATCH_ROWS);
const SWATCH_X_SPACING = 0.275;
const SWATCH_Z_SPACING = 0.19;

export class PracticeScene extends CraftBase {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.kind = 'practice';
    this.hookRig = null;
    this.targetLoop = null;
    this.targetMat = null;
    this.instanced = null;
    this.swatchCount = -1;
    this.fabric = [];
    this.phase = 0;
    this.targetPhase = TARGET_PHASE;
    this.hitFlash = 0;
    this.combo = 0;
    this.status = 'idle';
    this.targetBaseScale = 1;
    this._matrix = new THREE.Matrix4();
    this._quat = new THREE.Quaternion();
    this._scaleVec = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._color = new THREE.Color();
  }

  async init() {
    if (!(await this.initBase(36))) return false;
    return true;
  }

  async load(url = MODEL_URL) {
    await this.loadBase(url);
    for (const name of allStepNodes()) {
      const node = this.nodes.get(name);
      if (node) node.visible = false;
    }
    this.hookRig = this.nodes.get('HookRig');
    if (this.hookRig) this.hookRig.scale.setScalar(0.68);
    this.targetLoop = this.nodes.get('TargetLoop');
    if (this.targetLoop) {
      this.targetMat = new THREE.MeshStandardMaterial({
        color: COL_GOLD.clone(),
        emissive: COL_GOLD.clone(),
        emissiveIntensity: 1.8,
        roughness: 0.28,
        metalness: 0.15
      });
      this.targetLoop.material = this.targetMat;
      this.targetLoop.position.set(LANE_X1 + (LANE_X2 - LANE_X1) * TARGET_PHASE, 0.14, LANE_Z);
      this.targetLoop.scale.setScalar(1.05);
    }
    this.placeYarnBall(-1.78, 0.42, -1.22, 0.62);

    const tileSrc = this.nodes.get('StitchTile');
    if (tileSrc && tileSrc.isMesh) {
      const tileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0 });
      this.instanced = new THREE.InstancedMesh(tileSrc.geometry, tileMat, SWATCH_MAX);
      this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.instanced.frustumCulled = false;
      this.instanced.count = 0;
      this.scene.add(this.instanced);
      tileSrc.visible = false;
    }
    this.loaded = true;
    this.update({ phase: 0, fabric: [], combo: 0, status: 'idle' });
    this.render(0);
    return true;
  }

  flash() {
    this.hitFlash = 1;
  }

  update(state) {
    if (!state) return;
    this.phase = markerPosition(state);
    this.targetPhase = TARGET_PHASE;
    this.combo = state.combo || 0;
    this.status = state.status || 'idle';
    const fabric = Array.isArray(state.fabric) ? state.fabric : [];
    if (this.loaded) {
      this.fabric = fabric;
      const hookX = LANE_X1 + (LANE_X2 - LANE_X1) * this.phase;
      if (this.hookRig) {
        this.hookRig.position.set(hookX, 0.56, LANE_Z);
        this.hookRig.rotation.set(-0.14, -0.32, 0.05);
      }
      if (this.targetLoop) {
        this.targetLoop.position.x = LANE_X1 + (LANE_X2 - LANE_X1) * this.targetPhase;
      }
      this.syncSwatch(fabric);
    }
  }

  syncSwatch(fabric) {
    if (!this.instanced) return;
    const count = Math.min(fabric.length, SWATCH_MAX);
    if (count === this.swatchCount && this.fabricSig === fabric.length + ':' + fabric.slice(-1).join('')) return;
    this.swatchCount = count;
    this.fabricSig = fabric.length + ':' + fabric.slice(-1).join('');
    this.instanced.count = count;
    const offset = Math.max(0, fabric.length - SWATCH_MAX);
    const startX = -((SWATCH_COLS - 1) * SWATCH_X_SPACING) / 2;
    const startZ = -1.35;
    for (let i = 0; i < count; i += 1) {
      const grade = fabric[offset + i];
      const col = i % SWATCH_COLS;
      const row = Math.floor(i / SWATCH_COLS);
      const x = startX + col * SWATCH_X_SPACING;
      const z = startZ + row * SWATCH_Z_SPACING;
      this._pos.set(x, 0.035, z);
      this._quat.identity();
      this._scaleVec.set(0.92, 0.92, 0.92);
      this._matrix.compose(this._pos, this._quat, this._scaleVec);
      this.instanced.setMatrixAt(i, this._matrix);
      this.instanced.setColorAt(i, grade === 'perfect' ? COL_PERFECT : COL_GOOD);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  render(dt = 0) {
    if (!this.renderer || !this.loaded) return;
    this.time += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 4.2);
    if (this.targetLoop) {
      const running = this.status === 'running';
      const breathe = running && !this.reducedMotion ? Math.sin(this.time * 5.2) * 0.05 : 0;
      const hitPop = this.hitFlash * 0.18;
      const comboBoost = Math.min(0.12, this.combo * 0.012);
      this.targetLoop.scale.setScalar(1.04 + breathe + hitPop + comboBoost);
      if (this.targetMat) {
        this.targetMat.emissiveIntensity = 1.5 + this.hitFlash * 3.4 + (running ? 0.5 : 0);
        this.targetMat.color.copy(COL_GOLD).lerp(COL_PERFECT, this.hitFlash * 0.7);
        this.targetMat.emissive.copy(COL_GOLD).lerp(COL_PERFECT, this.hitFlash * 0.7);
      }
    }
    if (this.hookRig && this.status === 'running' && !this.reducedMotion) {
      this.hookRig.position.y = 0.56 + Math.sin(this.time * 7) * 0.018;
    }
    if (this.instanced && this.instanced.count > 0 && this.hitFlash > 0.01) {
      const idx = this.instanced.count - 1;
      const col = idx % SWATCH_COLS;
      const row = Math.floor(idx / SWATCH_COLS);
      const startX = -((SWATCH_COLS - 1) * SWATCH_X_SPACING) / 2;
      const x = startX + col * SWATCH_X_SPACING;
      const z = -1.35 + row * SWATCH_Z_SPACING;
      const pop = 1 + this.hitFlash * 0.28;
      this._pos.set(x, 0.035 + this.hitFlash * 0.06, z);
      this._quat.identity();
      this._scaleVec.set(0.92 * pop, 0.92 * (1 + this.hitFlash * 0.2), 0.92 * pop);
      this._matrix.compose(this._pos, this._quat, this._scaleVec);
      this.instanced.setMatrixAt(idx, this._matrix);
      this.instanced.instanceMatrix.needsUpdate = true;
    }
    this.updateCamera(new THREE.Vector3(0.1, 0.18, 0.08), 4.25, 0.62, 2.42);
    this.renderer.render(this.scene, this.camera);
  }

  debugInfo() {
    return {
      kind: 'practice',
      loaded: this.loaded,
      phase: this.phase,
      targetPhase: this.targetPhase,
      hookX: this.hookRig ? this.hookRig.position.x : null,
      targetX: this.targetLoop ? this.targetLoop.position.x : null,
      swatchCount: this.instanced ? this.instanced.count : 0,
      fabricCount: this.fabric.length,
      flash: this.hitFlash,
      nodes: Array.from(this.nodes.keys()),
      triangles: this.renderer ? this.renderer.info.render.triangles : 0,
      calls: this.renderer ? this.renderer.info.render.calls : 0,
      yaw: this.baseYaw,
      pitch: this.basePitch,
      reducedMotion: this.reducedMotion
    };
  }
}

export function targetLoopPosition() {
  return LANE_X1 + (LANE_X2 - LANE_X1) * TARGET_PHASE;
}
