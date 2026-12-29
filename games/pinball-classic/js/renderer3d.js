/* Pinball Classic 3D — Three.js cabinet renderer for Blender GLB tables */

import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { TABLE_H } from './tables.js';

const SCALE = 0.02;
const BALL_Y = 0.064;

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (err) {
    return false;
  }
}

function toWorld(px, py, y = 0.1) {
  return new THREE.Vector3((px - 50) * SCALE, y, (py - TABLE_H / 2) * SCALE);
}

function disposeObject(object) {
  if (!object) return;
  object.traverse((node) => {
    if (node.geometry) {
      try { node.geometry.dispose(); } catch (err) { /* ignore */ }
    }
    if (node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        try { mat.dispose(); } catch (err) { /* ignore */ }
      }
    }
  });
}

export class PinballRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.mode = options.mode || 'game';
    this.quality = options.quality || 'high';
    this.reducedMotion = Boolean(options.reducedMotion);
    this.cameraMode = options.camera || 'classic';
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.table = null;
    this.nodes = new Map();
    this.bursts = [];
    this.ballMeshes = [];
    this.spinnerAngle = 0;
    this.previewTime = 0;
    this.flipperRest = { FlipperL: -0.5, FlipperR: -(Math.PI - 0.5) };
    this.resizeObserver = null;
    this.accentLight = null;
    this.accentLight2 = null;
    this.textures = [];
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
    this.renderer.toneMappingExposure = 1.15;
    this.applyPixelRatio();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 30);
    this.scene.add(new THREE.AmbientLight(0xb8c8ff, 1.05));
    const dir = new THREE.DirectionalLight(0xffffff, 2.1);
    dir.position.set(1.6, 3.6, 1.8);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight(0x88bbff, 1.1);
    rim.position.set(-1.8, 2.6, -1.6);
    this.scene.add(rim);
    this.accentLight = new THREE.PointLight(0x6ee7ff, 16, 8, 1.8);
    this.accentLight.position.set(-1.5, 1.4, -1.0);
    this.scene.add(this.accentLight);
    this.accentLight2 = new THREE.PointLight(0xff7d92, 14, 8, 1.8);
    this.accentLight2.position.set(1.5, 1.3, 1.1);
    this.scene.add(this.accentLight2);

    const ballGeo = new THREE.SphereGeometry(0.044, 24, 18);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2ff, metalness: 0.92, roughness: 0.14, emissive: 0x223355, emissiveIntensity: 0.25
    });
    for (let i = 0; i < 4; i += 1) {
      const mesh = new THREE.Mesh(ballGeo, ballMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.ballMeshes.push(mesh);
    }

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
    window.addEventListener('resize', this.boundResize = () => this.resize());
    this.resize();
    return true;
  }

  applyPixelRatio() {
    if (!this.renderer) return;
    const cap = this.quality === 'high' ? 2 : this.quality === 'balanced' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  setQuality(quality) {
    this.quality = quality;
    this.applyPixelRatio();
    this.resize();
  }

  setReducedMotion(value) {
    this.reducedMotion = Boolean(value);
  }

  setCameraMode(mode) {
    this.cameraMode = ['classic', 'cabinet', 'close'].includes(mode) ? mode : 'classic';
    this.resize();
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(120, this.canvas.clientWidth || 360);
    const h = Math.max(160, this.canvas.clientHeight || 480);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.updateCamera();
  }

  updateCamera() {
    if (!this.camera) return;
    const aspect = this.camera.aspect || 0.7;
    const fit = Math.max(1, 0.72 / aspect);
    if (this.mode === 'preview') {
      const angle = this.previewTime * 0.35;
      const radius = 4.0 * Math.max(1, 0.62 / aspect);
      this.camera.fov = 38;
      this.camera.position.set(Math.sin(angle) * radius * 0.45, 2.6 * Math.max(1, fit * 0.9), Math.cos(angle) * radius * 0.72 + 0.55);
      this.camera.lookAt(0, 0.02, 0.02);
    } else if (this.cameraMode === 'cabinet') {
      this.camera.fov = 43;
      this.camera.position.set(0, 3.0 * fit, 3.15 * fit);
      this.camera.lookAt(0, 0.0, 0.12);
    } else if (this.cameraMode === 'close') {
      this.camera.fov = 45;
      this.camera.position.set(0, 2.55 * fit, 1.6 * fit);
      this.camera.lookAt(0, 0.0, 0.22);
    } else {
      this.camera.fov = 41;
      this.camera.position.set(0, 4.05 * fit, 2.3 * fit);
      this.camera.lookAt(0, 0.0, 0.12);
    }
    this.camera.updateProjectionMatrix();
  }

  async load(table) {
    if (this.table && this.table.id === table.id && this.root) return true;
    if (!this.renderer) return false;
    this.clearTable();
    const loader = new GLTFLoader();
    const url = new URL(table.model, document.baseURI).href;
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    this.root = root;
    this.table = table;
    this.nodes.clear();
    root.traverse((node) => {
      if (node.name) this.nodes.set(node.name, node);
      if (node.isMesh) {
        node.castShadow = false;
        node.receiveShadow = false;
        if (node.material && node.material.emissiveIntensity != null) {
          // Blender exports emissive material strengths; keep them lively but controlled.
          node.material.emissiveIntensity = Math.min(node.material.emissiveIntensity, 1.8);
        }
      }
    });
    this.scene.add(root);
    this.spinnerAngle = 0;
    for (const name of ['FlipperL', 'FlipperR']) {
      const node = this.nodes.get(name);
      if (node) {
        node.userData.baseY = node.position.y;
        node.rotation.y = this.flipperRest[name];
      }
    }
    for (const [name, node] of this.nodes.entries()) {
      if (/^(Bumper_|Target_|Spinner|Saucer|Gate|Cannon|Centerpiece)/.test(name)) {
        node.userData.baseY = node.position.y;
      }
    }
    if (this.accentLight) this.accentLight.color.set(table.accent);
    if (this.accentLight2) this.accentLight2.color.set(table.accent2);
    this.previewTime = 0;
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    return true;
  }

  clearTable() {
    if (this.root) {
      this.scene.remove(this.root);
      disposeObject(this.root);
    }
    this.root = null;
    this.table = null;
    this.nodes.clear();
    for (const burst of this.bursts) {
      if (burst.mesh) {
        this.scene.remove(burst.mesh);
        burst.mesh.geometry.dispose();
        burst.mesh.material.dispose();
      }
    }
    this.bursts = [];
    for (const mesh of this.ballMeshes) mesh.visible = false;
  }

  burst(px, py, color, count = 8) {
    if (!this.renderer) return;
    const amount = Math.min(3, Math.max(1, Math.round(count / 4)));
    for (let i = 0; i < amount; i += 1) {
      const geo = new THREE.RingGeometry(0.035, 0.05, 22);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      const pos = toWorld(px, py, 0.11 + i * 0.01);
      mesh.position.copy(pos);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.setScalar(0.5);
      this.scene.add(mesh);
      this.bursts.push({ mesh, age: 0, life: 0.42 + i * 0.08, max: 2.4 });
    }
  }

  syncGame(session, dt = 1 / 60, fxList = []) {
    if (!this.renderer || !this.root) return;
    const physics = session.physics;
    const now = session.elapsed;
    for (const fx of fxList) {
      if (fx.type === 'burst') this.burst(fx.x, fx.y, fx.color || this.table.accent, fx.count || 6);
    }
    // Flippers
    const fl = this.nodes.get('FlipperL');
    const fr = this.nodes.get('FlipperR');
    if (fl) fl.rotation.y = -physics.flippers.left.angle;
    if (fr) fr.rotation.y = -physics.flippers.right.angle;

    // Bumpers
    for (const obj of physics.objects) {
      if (obj.kind === 'bumper') {
        const node = this.nodes.get(`Bumper_${obj.id.replace('b', '')}`);
        if (node) {
          const pulse = 1 + obj.flash * 0.16;
          node.scale.setScalar(pulse);
          node.position.y = (node.userData.baseY || 0) + obj.flash * 0.025;
        }
      }
      if (obj.kind === 'target' && obj.id) {
        const index = physics.objects.filter((o) => o.kind === 'target').findIndex((o) => o.id === obj.id);
        const node = this.nodes.get(`Target_${index}`);
        if (node) {
          const targetY = (node.userData.baseY || 0) - (obj.active ? 0 : 0.055);
          node.position.y += (targetY - node.position.y) * Math.min(1, dt * 12);
        }
      }
    }

    // Spin/flash from sensors
    let spinnerFlash = 0;
    for (const sensor of physics.sensors) {
      if (sensor.kind === 'spinner') spinnerFlash = Math.max(spinnerFlash, sensor.flash || 0);
    }
    const spinner = this.nodes.get('Spinner');
    if (spinner) {
      this.spinnerAngle += dt * (1.2 + spinnerFlash * 13 + (this.table.id === 'vinyl' ? session.elapsed * 0.7 : 0));
      spinner.rotation.y = this.spinnerAngle;
    }
    for (const sensor of physics.sensors) {
      if (sensor.kind === 'saucer' || sensor.kind === 'cannon') {
        const name = sensor.kind === 'saucer' ? 'Saucer' : 'Cannon';
        const node = this.nodes.get(name);
        if (node) node.scale.setScalar(1 + (sensor.flash || 0) * 0.08);
      }
    }
    const gate = this.nodes.get('Gate');
    if (gate) {
      const open = session.table.id === 'clockwork' && (session.elapsed < session.modes.transmuteUntil || session.gearIndex > 0);
      gate.rotation.y += ((open ? -0.7 : 0.25) - gate.rotation.y) * Math.min(1, dt * 6);
    }
    const cannon = this.nodes.get('Cannon');
    if (cannon) {
      const loaded = Boolean(session.captures && session.captures.cannon);
      cannon.rotation.x += ((loaded ? -0.18 : 0) - cannon.rotation.x) * Math.min(1, dt * 8);
    }
    const center = this.nodes.get('Centerpiece');
    if (center) {
      if (!this.reducedMotion) {
        const speed = this.table.id === 'clockwork' ? 0.25 : this.table.id === 'vinyl' ? 0.7 : 0.2;
        center.rotation.y += dt * speed;
        center.position.y = (center.userData.baseY || 0) + Math.sin(now * 1.9) * 0.018;
      }
      if (this.table.id === 'clockwork') {
        const gear = center.getObjectByName('Center_Gear');
        if (gear) gear.rotation.z += dt * 0.8;
        const pend = center.getObjectByName('Center_Pendulum');
        if (pend) pend.rotation.z = Math.sin(now * 2.2) * 0.35;
      }
      if (this.table.id === 'vinyl') {
        const rec = center.getObjectByName('Center_Record');
        if (rec) rec.rotation.y += dt * 1.4;
      }
    }

    // Balls
    const balls = physics.balls.filter((b) => b.active);
    for (let i = 0; i < this.ballMeshes.length; i += 1) {
      const mesh = this.ballMeshes[i];
      const ball = balls[i];
      if (!ball) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const target = toWorld(ball.x, ball.y, BALL_Y);
      mesh.position.lerp(target, Math.min(1, dt * 26));
      if (mesh.position.distanceToSquared(target) > 0.15) mesh.position.copy(target);
      mesh.rotation.x += (ball.vy || 0) * dt * 2.2;
      mesh.rotation.z -= (ball.vx || 0) * dt * 2.2;
    }

    // Bursts
    for (const burst of this.bursts) burst.age += dt;
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const b = this.bursts[i];
      if (b.age >= b.life) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const t = b.age / b.life;
      b.mesh.scale.setScalar(0.5 + t * b.max);
      b.mesh.material.opacity = Math.max(0, 0.9 * (1 - t));
    }

    // Camera micro sway tied to multiball / active modes.
    if (!this.reducedMotion && this.cameraMode === 'classic') {
      const sway = Math.sin(now * 0.6) * 0.015;
      this.camera.position.x = sway;
    }
  }

  renderPreview(dt = 1 / 60) {
    if (!this.renderer || !this.root) return;
    this.previewTime += dt;
    if (!this.reducedMotion) {
      const center = this.nodes.get('Centerpiece');
      if (center) center.rotation.y += dt * 0.35;
      const spinner = this.nodes.get('Spinner');
      if (spinner) spinner.rotation.y += dt * 0.9;
      if (this.table && this.table.id === 'vinyl') {
        const rec = this.nodes.get('Center_Record');
        if (rec) rec.rotation.y += dt * 1.2;
      }
    }
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  }

  render() {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  makeSnapshot() {
    if (!this.renderer) return null;
    try { return this.canvas.toDataURL('image/png'); } catch (err) { return null; }
  }

  dispose() {
    if (this.resizeObserver) {
      try { this.resizeObserver.disconnect(); } catch (err) { /* ignore */ }
      this.resizeObserver = null;
    }
    if (this.boundResize) window.removeEventListener('resize', this.boundResize);
    this.clearTable();
    if (this.renderer) {
      try { this.renderer.dispose(); } catch (err) { /* ignore */ }
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
  }
}
