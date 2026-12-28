/* Audio Neural Analysis — Three.js liquid-glass neural core loaded from Blender GLB */

import * as THREE from '../../../games/_vendor/three.module.js';
import { GLTFLoader } from '../../../games/_vendor/three-addons/GLTFLoader.js';
import { GENRE_ORDER, GENRE_COLORS } from './config.js';

const MODEL_URL = new URL('../models/neural-core.glb', import.meta.url).href;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AudioNeuralScene3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ready = false;
    this.failed = false;
    this.failedReason = '';
    this.active = true;
    this.needsRender = true;
    this.lastTime = performance.now();
    this.clockTime = 0;
    this.slowFrames = 0;
    this.cameraDistance = 12;
    this.state = {
      energy: 0, bass: 0, running: false,
      features: new Float32Array(12),
      hidden: new Float32Array(16),
      outs: new Float32Array([0.25, 0.25, 0.25, 0.25]),
      winnerIndex: 0
    };
    try {
      this.prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      this.prefersReduced = false;
    }
    const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 8;
    this.maxPixelRatio = Math.min(window.devicePixelRatio || 1, cores <= 4 ? 1.5 : 2);
    this.pixelRatio = this.maxPixelRatio;

    this.materials = {};
    this.featureMats = [];
    this.neuronMats = [];
    this.genreNodes = {};
    this.genreMats = {};
    this.genreBase = {};
    this.rings = [];
    this.baseColor = new THREE.Color('#7c5cff');
    this.genreColors = GENRE_ORDER.map((g) => new THREE.Color(GENRE_COLORS[g]));

    this.animate = this.animate.bind(this);
    this.resize = this.resize.bind(this);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(canvas);
    window.addEventListener('resize', this.resize);

    this.boot();
    requestAnimationFrame(this.animate);
  }

  async boot() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.setClearColor(0x000000, 0);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
      this.camera.position.set(0, 0.55, 12);
      this.camera.lookAt(0, 0.05, 0);

      this.hemi = new THREE.HemisphereLight(0xbcd4ff, 0x1a1033, 1.35);
      this.scene.add(this.hemi);
      this.key = new THREE.DirectionalLight(0xfff1e6, 2.1);
      this.key.position.set(-4, 5, 6);
      this.scene.add(this.key);
      this.cyanLight = new THREE.PointLight(0x00d4ff, 26, 12, 2);
      this.cyanLight.position.set(-2.6, 1.2, 2.4);
      this.scene.add(this.cyanLight);
      this.violetLight = new THREE.PointLight(0xa855f7, 26, 12, 2);
      this.violetLight.position.set(2.7, 1.0, -1.8);
      this.scene.add(this.violetLight);
      this.warmLight = new THREE.PointLight(0xff8a5c, 16, 12, 2);
      this.warmLight.position.set(0.2, -2.0, 2.8);
      this.scene.add(this.warmLight);

      this.glowTexture = makeGlowTexture();
      this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0x7c5cff,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      this.glow.position.set(0, 0, 0);
      this.glow.scale.set(3.6, 3.6, 1);
      this.scene.add(this.glow);

      const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
      this.model = gltf.scene;
      this.scene.add(this.model);

      this.model.traverse((obj) => {
        if (!obj.isMesh) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.name) this.materials[m.name] = m;
          if (m.name === 'CoreGlass') {
            m.transparent = true;
            m.depthWrite = false;
            m.side = THREE.DoubleSide;
            m.opacity = 0.32;
            m.roughness = 0.08;
            m.metalness = 0.25;
          }
          if (m.name === 'Synapse') {
            m.transparent = true;
            m.depthWrite = false;
            m.opacity = 0.4;
          }
          if (m.name === 'Dust') {
            m.transparent = true;
            m.depthWrite = false;
            m.opacity = 0.78;
          }
          if (m.name === 'Feature' || m.name === 'Neuron') {
            const clone = m.clone();
            obj.material = clone;
            if (m.name === 'Feature') this.featureMats.push(clone);
            else this.neuronMats.push(clone);
          }
        }
      });

      this.nodes = {
        core: this.model.getObjectByName('Core'),
        coreInner: this.model.getObjectByName('Core_Inner'),
        coreSpark: this.model.getObjectByName('Core_Spark'),
        rings: this.model.getObjectByName('Rings'),
        ringA: this.model.getObjectByName('Ring_A'),
        ringB: this.model.getObjectByName('Ring_B'),
        ringC: this.model.getObjectByName('Ring_C'),
        particles: this.model.getObjectByName('Particles'),
        synapse: this.model.getObjectByName('Synapse_Web')
      };
      this.featureNodes = [];
      for (let i = 0; i < 12; i += 1) {
        const node = this.model.getObjectByName(`Feature_${String(i).padStart(2, '0')}`);
        if (node) this.featureNodes[i] = node;
      }
      this.neuronNodes = [];
      for (let i = 0; i < 16; i += 1) {
        const node = this.model.getObjectByName(`Neuron_${String(i).padStart(2, '0')}`);
        if (node) this.neuronNodes[i] = node;
      }
      const genreNames = { rock: 'Genre_Rock', classical: 'Genre_Classical', jazz: 'Genre_Jazz', electronic: 'Genre_Electronic' };
      const genreMats = { rock: 'GenreRock', classical: 'GenreClassical', jazz: 'GenreJazz', electronic: 'GenreElectronic' };
      GENRE_ORDER.forEach((genre, index) => {
        const node = this.model.getObjectByName(genreNames[genre]);
        this.genreNodes[genre] = node;
        if (node) this.genreBase[genre] = node.position.clone();
        this.genreMats[genre] = this.materials[genreMats[genre]] || null;
        this.genreColors[index] = new THREE.Color(GENRE_COLORS[genre]);
      });

      this.resize();
      this.applyReactive();
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
      this.ready = true;
      this.canvas.dispatchEvent(new CustomEvent('scene-ready'));
    } catch (error) {
      this.failed = true;
      this.failedReason = error && error.message ? error.message : String(error);
      this.canvas.dispatchEvent(new CustomEvent('scene-error'));
    }
  }

  resize() {
    if (!this.renderer || !this.camera || !this.canvas) return;
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const compact = window.innerWidth < 760 || aspect < 0.85;
    const fraction = compact ? 0.68 : 0.36;
    const vFov = this.camera.fov * Math.PI / 180;
    const hTan = Math.max(0.05, Math.tan(vFov / 2) * aspect);
    const dist = clamp(5.6 / (fraction * 2 * hTan), 8.5, 30);
    this.cameraDistance = dist;
    this.camera.position.set(0, compact ? 0.35 : 0.55, dist);
    this.camera.lookAt(0, 0.04, 0);
    this.needsRender = true;
    if (this.ready) this.renderer.render(this.scene, this.camera);
  }

  setActive(value) {
    this.active = Boolean(value);
    if (this.active) this.lastTime = performance.now();
  }

  update(data) {
    if (data) {
      if (data.features) this.state.features = data.features;
      if (data.hidden) this.state.hidden = data.hidden;
      if (data.outs) this.state.outs = data.outs;
      this.state.energy = data.energy || 0;
      this.state.bass = data.bass || 0;
      this.state.running = Boolean(data.running);
      this.state.winnerIndex = data.winnerIndex !== undefined ? data.winnerIndex : 0;
    }
    this.needsRender = true;
    if (!this.ready) return;
    this.applyReactive();
  }

  applyReactive() {
    if (!this.nodes) return;
    const { energy, bass, running, features, hidden, outs, winnerIndex } = this.state;
    const winner = clamp(winnerIndex | 0, 0, 3);
    const winnerColor = this.genreColors[winner];
    const pulse = 1 + bass * 0.16 + energy * 0.08;

    if (this.nodes.core) this.nodes.core.scale.setScalar(pulse);
    if (this.nodes.coreInner) {
      this.nodes.coreInner.scale.setScalar(1 + bass * 0.3 + energy * 0.1);
      const mat = this.nodes.coreInner.material;
      if (mat && mat.color) {
        mat.color.copy(this.baseColor).lerp(winnerColor, clamp(outs[winner] || 0, 0, 1) * 0.7);
        if (mat.emissive) mat.emissive.copy(mat.color);
        mat.emissiveIntensity = 1.2 + energy * 1.8;
      }
    }
    if (this.nodes.coreSpark) {
      this.nodes.coreSpark.rotation.y = this.clockTime * 0.9;
      this.nodes.coreSpark.rotation.x = this.clockTime * 0.45;
      this.nodes.coreSpark.scale.setScalar(1 + energy * 0.45);
    }
    if (this.nodes.ringA) this.nodes.ringA.scale.setScalar(1 + energy * 0.06);
    if (this.nodes.ringB) this.nodes.ringB.scale.setScalar(1 + bass * 0.05);
    if (this.nodes.ringC) this.nodes.ringC.scale.setScalar(1 + (running ? energy * 0.035 : 0));

    for (let i = 0; i < this.featureNodes.length; i += 1) {
      const node = this.featureNodes[i];
      if (!node) continue;
      const v = clamp(features[i] || 0, 0, 1);
      node.scale.setScalar(0.85 + v * 0.95);
      const mat = this.featureMats[i];
      if (mat) {
        mat.emissiveIntensity = 0.35 + v * 2.5;
        if (mat.color) mat.color.setRGB(0.6 + v * 0.4, 0.72 + v * 0.25, 1.0);
      }
    }

    for (let j = 0; j < this.neuronNodes.length; j += 1) {
      const node = this.neuronNodes[j];
      if (!node) continue;
      const v = clamp(Math.abs(hidden[j] || 0), 0, 1);
      node.scale.setScalar(0.82 + v * 1.05);
      const mat = this.neuronMats[j];
      if (mat) {
        mat.emissiveIntensity = 0.3 + v * 2.7;
        if (mat.color) mat.color.setRGB(0.55 + v * 0.4, 0.8 + v * 0.2, 1.0);
      }
    }

    GENRE_ORDER.forEach((genre, index) => {
      const node = this.genreNodes[genre];
      if (!node) return;
      const conf = clamp(outs[index] || 0, 0, 1);
      const isWinner = index === winner && conf > 0.35;
      const s = 0.88 + conf * 0.42 + (isWinner ? 0.08 * Math.sin(this.clockTime * 4) : 0);
      node.scale.setScalar(s);
      const mat = this.genreMats[genre];
      if (mat) {
        mat.emissiveIntensity = 0.45 + conf * 2.8;
        if (mat.color) mat.color.set(GENRE_COLORS[genre]);
        if (mat.emissive) mat.emissive.set(GENRE_COLORS[genre]);
      }
      node.rotation.y = this.clockTime * (isWinner ? 0.9 : 0.35) + index;
    });

    if (this.nodes.synapse) {
      const mat = this.nodes.synapse.material;
      if (mat) {
        mat.opacity = 0.24 + energy * 0.36 + (running ? 0.08 : 0);
        if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = 0.5 + energy * 1.3;
      }
    }
    if (this.glow) {
      this.glow.material.color.copy(winnerColor).lerp(new THREE.Color('#7c5cff'), 0.35);
      this.glow.material.opacity = 0.16 + energy * 0.34 + (running ? 0.06 : 0);
      const gs = 3.4 + energy * 1.6 + bass * 0.5;
      this.glow.scale.set(gs, gs, 1);
    }
  }

  animate(now) {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    const rawDelta = Math.max(0, (now - this.lastTime) / 1000);
    const delta = Math.min(0.05, rawDelta);
    this.lastTime = now;
    if (!this.ready || !this.active || document.hidden) return;

    if (this.prefersReduced) {
      if (!this.needsRender) return;
      this.needsRender = false;
      this.applyReactive();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (rawDelta > 0.05) this.slowFrames += 1;
    else if (this.slowFrames > 0) this.slowFrames -= 1;
    if (this.slowFrames > 26 && this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.slowFrames = 0;
      this.resize();
    }

    this.clockTime += delta;
    if (this.nodes) {
      if (this.nodes.rings) {
        this.nodes.rings.rotation.y = this.clockTime * 0.16;
        this.nodes.rings.rotation.z = Math.sin(this.clockTime * 0.25) * 0.14;
      }
      if (this.nodes.particles) {
        this.nodes.particles.rotation.y = -this.clockTime * 0.07;
        this.nodes.particles.rotation.x = Math.sin(this.clockTime * 0.18) * 0.12;
      }
      if (this.nodes.coreSpark) {
        this.nodes.coreSpark.rotation.y = this.clockTime * 0.9;
        this.nodes.coreSpark.rotation.x = this.clockTime * 0.45;
      }
      GENRE_ORDER.forEach((genre, index) => {
        const node = this.genreNodes[genre];
        const base = this.genreBase[genre];
        if (node && base) node.position.y = base.y + Math.sin(this.clockTime * 0.7 + index * 1.6) * 0.07;
      });
    }
    this.applyReactive();
    this.needsRender = false;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.observer.disconnect();
    window.removeEventListener('resize', this.resize);
    this.glowTexture?.dispose();
    this.glow?.material?.dispose();
    this.renderer?.dispose();
  }
}

export function createScene3D(canvas) {
  return new AudioNeuralScene3D(canvas);
}
