/* AlcoTracker — Three.js bar scene driven by the BAC estimate */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { BAC_ZERO, normalizeLimit } from './model.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const VISUAL_MAX_G = 1.0;

const COLOR_MINT = new THREE.Color('#5eead4');
const COLOR_AMBER = new THREE.Color('#ffb454');
const COLOR_CORAL = new THREE.Color('#ff6b6b');

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (err) {
    return false;
  }
}

function makeShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(0,0,0,0.62)');
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function toneFor(bac, limit) {
  const l = normalizeLimit(limit);
  if (bac <= BAC_ZERO) return { key: 'ok', color: COLOR_MINT.clone() };
  if (l <= 0) return { key: 'danger', color: COLOR_CORAL.clone() };
  if (bac > l) return { key: 'danger', color: COLOR_CORAL.clone() };
  const ratio = clamp(bac / l, 0, 1);
  let color;
  if (ratio < 0.65) color = COLOR_MINT.clone().lerp(COLOR_AMBER, ratio / 0.65);
  else color = COLOR_AMBER.clone().lerp(COLOR_CORAL, (ratio - 0.65) / 0.35);
  return { key: ratio > 0.85 ? 'warn' : 'ok', color };
}

export class AlcoholScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.quality = ['high', 'balanced', 'low'].includes(options.quality) ? options.quality : 'high';
    this.reducedMotion = Boolean(options.reducedMotion);
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.nodes = new Map();
    this.parts = {};
    this.loaded = false;
    this.active = true;
    this.raf = 0;
    this.lastTs = 0;
    this.time = 0;
    this.baseYaw = 0;
    this.basePitch = 0;
    this.fill = 0;
    this.targetFill = 0;
    this.limit = 0.5;
    this.stateKey = 'ok';
    this.bac = 0;
    this.currentColor = COLOR_MINT.clone();
    this.targetColor = COLOR_MINT.clone();
    this.liquidBaseY = 0.135;
    this.liquidHeight = 0.8;
    this.ringLimit = 0.5;
    this.ice = [];
    this.pointer = null;
    this.shadowTexture = null;
    this.resizeObserver = null;
    this.boundResize = () => this.resize();
    this.boundFrame = (ts) => this.frame(ts);
    this.boundVisibility = () => {
      if (document.hidden) this.stop();
      else if (this.active) this.start();
    };
    this.boundPointerDown = (ev) => this.onPointerDown(ev);
    this.boundPointerMove = (ev) => this.onPointerMove(ev);
    this.boundPointerUp = (ev) => this.onPointerUp(ev);
    this.boundKeyDown = (ev) => this.onKeyDown(ev);
    this.boundWheel = (ev) => ev.preventDefault();
  }

  async init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: this.quality !== 'low',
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
    this.renderer.toneMappingExposure = 0.98;
    this.applyPixelRatio();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(31, 1, 0.1, 30);

    this.scene.add(new THREE.HemisphereLight(0xfff2e2, 0x1a1018, 0.72));
    const key = new THREE.DirectionalLight(0xfff1dd, 1.9);
    key.position.set(2.2, 3.4, 3.2);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fe8ff, 1.0);
    rim.position.set(-2.4, 2.2, -1.6);
    this.scene.add(rim);
    this.warmLight = new THREE.PointLight(0xff9a5c, 6, 7, 2);
    this.warmLight.position.set(-1.4, 1.1, 1.6);
    this.scene.add(this.warmLight);
    this.coolLight = new THREE.PointLight(0x5eead4, 3.5, 6, 2);
    this.coolLight.position.set(1.5, 0.8, 1.3);
    this.scene.add(this.coolLight);

    this.shadowTexture = makeShadowTexture();
    if (this.shadowTexture) {
      const shadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
      });
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.9), shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(0.03, 0.002, -0.04);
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
    document.addEventListener('visibilitychange', this.boundVisibility);
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    this.resize();
    return true;
  }

  async load(url) {
    if (!this.renderer) return false;
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    this.root = gltf.scene;
    this.root.traverse((node) => {
      if (node.name) this.nodes.set(node.name, node);
      if (node.isMesh) {
        node.frustumCulled = false;
      }
    });
    this.prepareMaterials();
    this.scene.add(this.root);
    this.loaded = true;
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    if (this.active) this.start();
    return true;
  }

  prepareMaterials() {
    const node = (name) => this.nodes.get(name);
    const glassNode = node('Glass');
    const liquidNode = node('Liquid');
    const surfaceNode = node('LiquidSurface');
    const ringNode = node('LimitRing');
    const keyLedNode = node('KeyLED');

    if (glassNode && glassNode.isMesh) {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xd4e8ff,
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      glassNode.material = glassMat;
      glassNode.renderOrder = 5;
    }

    if (liquidNode && liquidNode.isMesh) {
      liquidNode.geometry.computeBoundingBox();
      const box = liquidNode.geometry.boundingBox;
      this.liquidBaseY = liquidNode.position.y + (box ? box.min.y : 0);
      this.liquidHeight = box ? Math.max(0.05, box.max.y - box.min.y) : 0.8;
      this.liquidMat = new THREE.MeshPhysicalMaterial({
        color: COLOR_AMBER.clone(),
        emissive: COLOR_AMBER.clone(),
        emissiveIntensity: 0.52,
        roughness: 0.16,
        metalness: 0,
        transparent: true,
        opacity: 0.86,
        clearcoat: 0.6,
        clearcoatRoughness: 0.14
      });
      liquidNode.material = this.liquidMat;
      liquidNode.renderOrder = 2;
    }

    if (surfaceNode && surfaceNode.isMesh) {
      this.surfaceMat = new THREE.MeshPhysicalMaterial({
        color: COLOR_AMBER.clone(),
        emissive: COLOR_AMBER.clone(),
        emissiveIntensity: 0.85,
        roughness: 0.12,
        transparent: true,
        opacity: 0.8,
        depthWrite: false
      });
      surfaceNode.material = this.surfaceMat;
      surfaceNode.renderOrder = 3;
      this.surfaceBase = surfaceNode.position.clone();
    }

    if (ringNode && ringNode.isMesh) {
      this.ringMat = new THREE.MeshStandardMaterial({
        color: COLOR_MINT.clone(),
        emissive: COLOR_MINT.clone(),
        emissiveIntensity: 1.9,
        roughness: 0.24,
        metalness: 0.25,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      ringNode.material = this.ringMat;
      ringNode.renderOrder = 4;
    }

    if (keyLedNode && keyLedNode.isMesh) {
      this.keyMat = new THREE.MeshStandardMaterial({
        color: COLOR_MINT.clone(),
        emissive: COLOR_MINT.clone(),
        emissiveIntensity: 2.4,
        roughness: 0.25,
        metalness: 0.1
      });
      keyLedNode.material = this.keyMat;
      keyLedNode.renderOrder = 4;
    }

    const bottle = node('Bottle');
    if (bottle && bottle.isMesh && bottle.material) {
      const mat = bottle.material.clone();
      mat.transparent = true;
      mat.opacity = 0.86;
      mat.depthWrite = false;
      mat.roughness = 0.08;
      mat.metalness = 0.05;
      bottle.material = mat;
      bottle.renderOrder = 0;
    }

    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      depthWrite: false
    });
    for (let i = 0; i < 3; i += 1) {
      const iceNode = node(`Ice_${i}`);
      if (iceNode && iceNode.isMesh) {
        iceNode.material = iceMat;
        iceNode.renderOrder = 3;
        this.ice.push({ node: iceNode, x: iceNode.position.x, z: iceNode.position.z, phase: i * 1.7 + 0.4 });
      }
    }
    if (liquidNode) this.parts.liquid = liquidNode;
    if (surfaceNode) this.parts.surface = surfaceNode;
    if (ringNode) this.parts.ring = ringNode;
    if (keyLedNode) this.parts.keyLed = keyLedNode;
    if (glassNode) this.parts.glass = glassNode;
  }

  applyPixelRatio() {
    if (!this.renderer) return;
    const cap = this.quality === 'high' ? 2 : this.quality === 'balanced' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  setQuality(quality) {
    if (!['high', 'balanced', 'low'].includes(quality)) return;
    this.quality = quality;
    this.applyPixelRatio();
    this.resize();
  }

  setReducedMotion(value) {
    this.reducedMotion = Boolean(value);
  }

  setActive(value) {
    this.active = Boolean(value);
    if (this.active && !document.hidden) this.start();
    else this.stop();
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(160, Math.round(this.canvas.clientWidth || 360));
    const h = Math.max(180, Math.round(this.canvas.clientHeight || 420));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.updateCamera();
    if (this.loaded) this.renderer.render(this.scene, this.camera);
  }

  updateCamera() {
    if (!this.camera) return;
    const aspect = this.camera.aspect || 1;
    const fit = Math.max(1, 0.92 / Math.max(0.45, aspect));
    const radius = 4.0 * fit;
    const elev = 0.25 + this.basePitch;
    const yaw = this.baseYaw + (!this.reducedMotion && !this.pointer ? Math.sin(this.time * 0.33) * 0.2 : 0);
    const target = new THREE.Vector3(0.02, 0.58, 0.02);
    this.camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(elev) * radius,
      target.y + Math.sin(elev) * radius,
      target.z + Math.cos(yaw) * Math.cos(elev) * radius
    );
    this.camera.lookAt(target);
  }

  update(view = {}) {
    const bac = Math.max(0, Number(view.bac) || 0);
    const limit = normalizeLimit(view.limit);
    this.bac = bac;
    this.limit = limit;
    const tone = toneFor(bac, limit);
    this.stateKey = view.state || tone.key;
    this.targetFill = bac <= 0.002 ? 0 : clamp(bac / VISUAL_MAX_G, 0.015, 1);
    const danger = tone.key === 'danger' || this.stateKey === 'danger';
    this.targetColor.copy(danger ? COLOR_CORAL : tone.color);
    this.ringLimit = limit <= 0 ? 0.03 : clamp(limit / VISUAL_MAX_G, 0.04, 1);
    if (this.reducedMotion) {
      this.fill = this.targetFill;
      this.currentColor.copy(this.targetColor);
    }
    this.applyVisuals();
    if (this.loaded && this.renderer && !this.raf) this.renderer.render(this.scene, this.camera);
  }

  applyVisuals() {
    const fill = this.fill;
    const color = this.currentColor;
    if (this.parts.liquid) {
      this.parts.liquid.visible = fill > 0.004;
      this.parts.liquid.scale.set(1, Math.max(0.001, fill), 1);
      this.parts.liquid.position.y = this.liquidBaseY;
      if (this.liquidMat) {
        this.liquidMat.color.copy(color);
        this.liquidMat.emissive.copy(color);
      }
    }
    if (this.parts.surface) {
      this.parts.surface.visible = fill > 0.004;
      this.parts.surface.position.set(
        this.surfaceBase ? this.surfaceBase.x : this.parts.surface.position.x,
        this.liquidBaseY + this.liquidHeight * fill + 0.002,
        this.surfaceBase ? this.surfaceBase.z : this.parts.surface.position.z
      );
      const scale = 0.77 + 0.22 * fill;
      this.parts.surface.scale.set(scale, 1, scale);
      if (this.surfaceMat) {
        this.surfaceMat.color.copy(color);
        this.surfaceMat.emissive.copy(color);
      }
    }
    if (this.parts.ring) {
      this.parts.ring.position.y = this.liquidBaseY + this.liquidHeight * this.ringLimit;
      const ringScale = 0.8 + 0.13 * clamp(this.ringLimit, 0, 1);
      this.parts.ring.scale.setScalar(ringScale);
      if (this.ringMat) {
        this.ringMat.color.copy(color);
        this.ringMat.emissive.copy(color);
      }
    }
    if (this.parts.keyLed && this.keyMat) {
      this.keyMat.color.copy(color);
      this.keyMat.emissive.copy(color);
    }
    if (this.warmLight) this.warmLight.color.copy(color);
    for (const ice of this.ice) {
      const visible = fill > 0.2;
      ice.node.visible = visible;
      if (visible) {
        const bob = this.reducedMotion ? 0 : Math.sin(this.time * 1.1 + ice.phase) * 0.018;
        ice.node.position.set(
          ice.x + (this.reducedMotion ? 0 : Math.sin(this.time * 0.4 + ice.phase) * 0.015),
          this.liquidBaseY + this.liquidHeight * fill * 0.9 + 0.02 + bob,
          ice.z
        );
        if (!this.reducedMotion) ice.node.rotation.z = Math.sin(this.time * 0.5 + ice.phase) * 0.25;
      }
    }
  }

  start() {
    if (this.raf || !this.renderer || !this.loaded) return;
    this.lastTs = 0;
    this.raf = requestAnimationFrame(this.boundFrame);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  frame(ts) {
    this.raf = 0;
    if (!this.active || document.hidden || !this.renderer) return;
    const dt = this.lastTs ? Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000)) : 0.016;
    this.lastTs = ts;
    this.time += dt;
    const ease = this.reducedMotion ? 1 : Math.min(1, dt * 5.5);
    this.fill += (this.targetFill - this.fill) * ease;
    if (Math.abs(this.targetFill - this.fill) < 0.0005) this.fill = this.targetFill;
    this.currentColor.lerp(this.targetColor, this.reducedMotion ? 1 : Math.min(1, dt * 6));
    if (this.parts.surface && !this.reducedMotion) this.parts.surface.rotation.y += dt * 0.45;
    if (this.parts.ring && !this.reducedMotion) this.parts.ring.rotation.y -= dt * 0.35;
    if (this.keyMat && !this.reducedMotion) {
      const base = this.stateKey === 'danger' ? 2.2 : 1.2;
      const pulse = this.stateKey === 'danger' ? Math.sin(this.time * 5) * 1.2 : Math.sin(this.time * 1.4) * 0.25;
      this.keyMat.emissiveIntensity = Math.max(0.4, base + 1.2 + pulse);
    }
    this.applyVisuals();
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.boundFrame);
  }

  resetView() {
    this.baseYaw = 0;
    this.basePitch = 0;
    this.updateCamera();
  }

  onPointerDown(ev) {
    if (ev.button != null && ev.button !== 0) return;
    this.pointer = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    try { this.canvas.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    this.canvas.classList.add('is-dragging');
    ev.preventDefault();
  }

  onPointerMove(ev) {
    if (!this.pointer || ev.pointerId !== this.pointer.id) return;
    const dx = ev.clientX - this.pointer.x;
    const dy = ev.clientY - this.pointer.y;
    this.pointer.x = ev.clientX;
    this.pointer.y = ev.clientY;
    this.baseYaw = clamp(this.baseYaw + dx * 0.006, -0.75, 0.75);
    this.basePitch = clamp(this.basePitch + dy * 0.0035, -0.12, 0.32);
    this.updateCamera();
  }

  onPointerUp(ev) {
    if (!this.pointer || (ev.pointerId != null && ev.pointerId !== this.pointer.id)) return;
    this.pointer = null;
    this.canvas.classList.remove('is-dragging');
  }

  onKeyDown(ev) {
    if (ev.key === 'ArrowLeft') { this.baseYaw = clamp(this.baseYaw - 0.12, -0.75, 0.75); ev.preventDefault(); }
    else if (ev.key === 'ArrowRight') { this.baseYaw = clamp(this.baseYaw + 0.12, -0.75, 0.75); ev.preventDefault(); }
    else if (ev.key === 'ArrowUp') { this.basePitch = clamp(this.basePitch + 0.05, -0.12, 0.32); ev.preventDefault(); }
    else if (ev.key === 'ArrowDown') { this.basePitch = clamp(this.basePitch - 0.05, -0.12, 0.32); ev.preventDefault(); }
    else if (ev.key === 'Home') { this.resetView(); ev.preventDefault(); }
    this.updateCamera();
  }

  debugInfo() {
    return {
      loaded: this.loaded,
      active: this.active,
      quality: this.quality,
      reducedMotion: this.reducedMotion,
      fill: this.fill,
      targetFill: this.targetFill,
      liquidScaleY: this.parts.liquid ? this.parts.liquid.scale.y : 0,
      liquidVisible: this.parts.liquid ? this.parts.liquid.visible : false,
      color: '#' + this.currentColor.getHexString(),
      limit: this.limit,
      ringY: this.parts.ring ? this.parts.ring.position.y : null,
      ringColor: this.ringMat ? '#' + this.ringMat.color.getHexString() : null,
      nodes: Array.from(this.nodes.keys()),
      triangles: this.renderer ? this.renderer.info.render.triangles : 0,
      calls: this.renderer ? this.renderer.info.render.calls : 0,
      yaw: this.baseYaw,
      pitch: this.basePitch
    };
  }

  dispose() {
    this.stop();
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerup', this.boundPointerUp);
    this.canvas.removeEventListener('pointercancel', this.boundPointerUp);
    this.canvas.removeEventListener('keydown', this.boundKeyDown);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('resize', this.boundResize);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    if (this.resizeObserver) {
      try { this.resizeObserver.disconnect(); } catch (err) { /* ignore */ }
      this.resizeObserver = null;
    }
    if (this.root) {
      this.root.traverse((node) => {
        if (node.geometry) { try { node.geometry.dispose(); } catch (err) { /* ignore */ } }
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const mat of mats) { try { mat.dispose(); } catch (err) { /* ignore */ } }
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
    if (this.renderer) {
      try { this.renderer.dispose(); } catch (err) { /* ignore */ }
    }
    this.nodes.clear();
    this.parts = {};
    this.ice = [];
    this.loaded = false;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
  }
}
