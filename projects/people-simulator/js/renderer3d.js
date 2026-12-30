/* People Simulator 3D — Three.js scene for the Blender-built USA map */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { STATES, ACTIVITIES, EVENTS } from './config.js';
import { stateProfile } from './model.js';
import { mixColor } from './geo.js';

const MODEL_URL = 'models/people.glb';
const ABBR_BY_NAME = Object.fromEntries(STATES.map((s) => [s[0], s[1]]));
const NAME_BY_ABBR = Object.fromEntries(STATES.map((s) => [s[1], s[0]]));
const COLORS = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a.color]));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const BASE_FALLBACK = '#25355b';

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

function dominantEntry(mix) {
  let best = 'home';
  let value = -1;
  Object.entries(mix || {}).forEach(([k, v]) => { if (v > value) { value = v; best = k; } });
  return { id: best, value: Math.max(0, value), color: COLORS[best] || '#22d3ee' };
}

function eventTint(eventId) {
  switch (eventId) {
    case 'snow': return { color: 0x9ad8ff, light: 0.92, particles: '#e0f2fe', mode: 'down' };
    case 'heat': return { color: 0xffb45e, light: 1.12, particles: '#ffd166', mode: 'up' };
    case 'holiday': return { color: 0xff7ab8, light: 1.03, particles: '#ff9bd2', mode: 'down' };
    case 'gameday': return { color: 0x84ff9e, light: 1.06, particles: '#bef264', mode: 'down' };
    case 'blackout': return { color: 0x5b6bff, light: 0.55, particles: '#94a3b8', mode: 'still' };
    default: return { color: 0x7dd3fc, light: 1.0, particles: '#67e8f9', mode: 'float' };
  }
}

export class MapScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.onSelect = options.onSelect || (() => {});
    this.onHover = options.onHover || (() => {});
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.root = null;
    this.nodes = new Map();
    this.stateMeshes = [];
    this.stateByAbbr = new Map();
    this.loaded = false;
    this.time = 0;
    this.data = { time: new Date(), event: 'none', selected: null, mixes: {} };
    this.selectedAbbr = null;
    this.hoveredAbbr = null;
    this.lifts = new Map();
    this.ring = null;
    this.ringMat = null;
    this.keyLight = null;
    this.fillLight = null;
    this.hemi = null;
    this.particles = null;
    this.particleMat = null;
    this.particleMode = 'float';
    this.particleBase = null;
    this.yaw = 0;
    this.pitch = 0.86;
    this.zoom = 1;
    this.defaultYaw = 0;
    this.defaultPitch = 0.86;
    this.defaultZoom = 1;
    this.target = new THREE.Vector3(0, 0.16, 0.06);
    this.drag = null;
    this.pointers = new Map();
    this.pinchDist = 0;
    this.pointerDownAt = 0;
    this.moved = 0;
    this.lastHoverTs = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.resizeObserver = null;
    this.bound = {
      down: (ev) => this.onPointerDown(ev),
      move: (ev) => this.onPointerMove(ev),
      up: (ev) => this.onPointerUp(ev),
      leave: () => this.onPointerLeave(),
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
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

    this.hemi = new THREE.HemisphereLight(0xf2f7ff, 0x1e293b, 1.05);
    this.scene.add(this.hemi);
    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    this.keyLight.position.set(-3.4, 7.2, 4.6);
    this.scene.add(this.keyLight);
    this.fillLight = new THREE.DirectionalLight(0x9fdcff, 0.95);
    this.fillLight.position.set(4.6, 4.2, 3.2);
    this.scene.add(this.fillLight);
    const rim = new THREE.DirectionalLight(0xc4b5fd, 0.85);
    rim.position.set(1.4, 3.6, -5.4);
    this.scene.add(rim);

    this.canvas.addEventListener('pointerdown', this.bound.down);
    this.canvas.addEventListener('pointermove', this.bound.move);
    this.canvas.addEventListener('pointerup', this.bound.up);
    this.canvas.addEventListener('pointercancel', this.bound.up);
    this.canvas.addEventListener('pointerleave', this.bound.leave);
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
      if (node.isMesh) node.frustumCulled = false;
    });
    // The ring lives at the GLB root; keep it out of the map hierarchy.
    const ring = this.nodes.get('SelectorRing');
    if (ring) {
      if (ring.parent) ring.parent.remove(ring);
      this.scene.add(ring);
      this.ring = ring;
      this.ringMat = ring.material;
      ring.visible = false;
      ring.renderOrder = 2;
    }
    this.scene.add(this.root);
    this.root.updateMatrixWorld(true);

    for (const [abbr, name] of Object.entries(NAME_BY_ABBR)) {
      const mesh = this.nodes.get(`State_${abbr}`);
      if (!mesh || !mesh.isMesh) continue;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (mat) {
        mat.roughness = 0.46;
        mat.metalness = 0.08;
        mat.emissive = mat.emissive || new THREE.Color(0x000000);
        mat.emissiveIntensity = 0.16;
      }
      mesh.userData.stateName = name;
      mesh.userData.abbr = abbr;
      const box = new THREE.Box3().setFromObject(mesh);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const entry = {
        abbr,
        name,
        mesh,
        mat,
        baseY: mesh.position.y,
        center,
        size,
        maxY: box.max.y,
        lift: 0
      };
      this.stateMeshes.push(mesh);
      this.stateByAbbr.set(abbr, entry);
    }

    const board = this.nodes.get('UsaBoard');
    const base = this.nodes.get('BoardBase');
    this.boardMats = [];
    for (const obj of [board, base]) {
      if (obj && obj.isMesh && obj.material) {
        obj.material.envMapIntensity = 0.8;
        obj.material.roughness = 0.32;
        this.boardMats.push({ mat: obj.material, name: obj.name });
      }
    }

    this.buildParticles();
    this.loaded = true;
    this.resize();
    this.applyData();
    this.render(0);
    return true;
  }

  buildParticles() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const base = [];
    for (let i = 0; i < count; i += 1) {
      const x = (Math.random() - 0.5) * 7.4;
      const y = 0.25 + Math.random() * 3.0;
      const z = (Math.random() - 0.5) * 4.8;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      base.push({ x, y, z, speed: 0.12 + Math.random() * 0.28, phase: Math.random() * Math.PI * 2 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particleMat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.055,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.particles = new THREE.Points(geo, this.particleMat);
    this.particles.frustumCulled = false;
    this.particles.renderOrder = 1;
    this.particleBase = base;
    this.scene.add(this.particles);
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
    if (!this.loaded) return;
    for (const item of this.boardMats || []) {
      if (item.name === 'UsaBoard') item.mat.color.set(this.dark ? '#101a33' : '#1c3159');
      else item.mat.color.set(this.dark ? '#26365c' : '#2e4d80');
    }
    this.applyData();
  }

  update(payload) {
    if (!payload) return;
    this.data = {
      time: payload.time instanceof Date ? payload.time : new Date(payload.time || Date.now()),
      event: payload.event || 'none',
      selected: payload.selected || null,
      status: payload.status || 'running',
      mixes: payload.mixes || null
    };
    this.selectedAbbr = this.data.selected ? ABBR_BY_NAME[this.data.selected] || null : null;
    if (this.loaded) this.applyData();
  }

  computeMixes() {
    const mixes = {};
    if (this.data.mixes) {
      for (const [abbr, mix] of Object.entries(this.data.mixes)) mixes[abbr] = mix;
      return mixes;
    }
    for (const state of STATES) {
      const p = stateProfile(state[0], this.data.time, this.data.event);
      mixes[state[1]] = p.mix;
    }
    return mixes;
  }

  applyData() {
    if (!this.loaded) return;
    const mixes = this.computeMixes();
    for (const entry of this.stateByAbbr.values()) {
      const mix = mixes[entry.abbr];
      const color = mix ? mixColor(mix, BASE_FALLBACK) : '#4b5f85';
      const selected = entry.abbr === this.selectedAbbr;
      const hovered = entry.abbr === this.hoveredAbbr;
      if (entry.mat) {
        entry.mat.color.set(color);
        if (entry.mat.emissive) {
          entry.mat.emissive.set(color);
          entry.mat.emissiveIntensity = selected ? 0.62 : hovered ? 0.36 : 0.13;
        }
      }
      entry.mix = mix || null;
      entry.dominant = mix ? dominantEntry(mix) : null;
    }
    const tint = eventTint(this.data.event);
    if (this.keyLight) {
      this.keyLight.intensity = 2.0 * tint.light;
      this.keyLight.color.setHex(tint.color).lerp(new THREE.Color(0xffffff), 0.66);
    }
    if (this.fillLight) this.fillLight.intensity = 0.95 * Math.min(1.2, tint.light + 0.05);
    if (this.hemi) this.hemi.intensity = 1.05 * (this.data.event === 'blackout' ? 0.62 : 1);
    this.applyRing();
  }

  applyRing() {
    if (!this.ring) return;
    if (!this.selectedAbbr) {
      this.ring.visible = false;
      return;
    }
    const entry = this.stateByAbbr.get(this.selectedAbbr);
    if (!entry) {
      this.ring.visible = false;
      return;
    }
    const sx = Math.min(1.75, Math.max(0.34, entry.size.x + 0.18));
    const sz = Math.min(1.75, Math.max(0.34, entry.size.z + 0.18));
    this.ring.visible = true;
    this.ring.position.set(entry.center.x, entry.maxY + 0.035 + entry.lift, entry.center.z);
    this.ring.scale.set(sx, 1, sz);
  }

  hitTest(ev) {
    if (!this.loaded) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointer.set(x, y);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.stateMeshes, false);
    if (!hits.length) return null;
    return hits[0].object.userData.abbr || null;
  }

  hoverInfo(abbr) {
    if (!abbr) return null;
    const entry = this.stateByAbbr.get(abbr);
    if (!entry) return null;
    return {
      abbr,
      name: entry.name,
      dominant: entry.dominant || null
    };
  }

  onPointerDown(ev) {
    if (ev.button != null && ev.button !== 0 && ev.pointerType === 'mouse') return;
    this.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    try { this.canvas.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    if (this.pointers.size === 1) {
      this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, yaw: this.yaw, pitch: this.pitch };
      this.pointerDownAt = performance.now();
      this.moved = 0;
      this.canvas.classList.add('is-dragging');
    } else if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.drag = null;
    }
  }

  onPointerMove(ev) {
    if (this.pointers.has(ev.pointerId)) {
      this.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    }
    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.pinchDist > 0 && dist > 0) {
        this.zoom = clamp(this.zoom * (this.pinchDist / dist), 0.6, 1.6);
        this.pinchDist = dist;
      }
      return;
    }
    if (this.drag && ev.pointerId === this.drag.id) {
      const dx = ev.clientX - this.drag.x;
      const dy = ev.clientY - this.drag.y;
      this.moved = Math.max(this.moved, Math.hypot(dx, dy));
      this.yaw = clamp(this.drag.yaw + dx * 0.0058, -0.95, 0.95);
      this.pitch = clamp(this.drag.pitch + dy * 0.0042, 0.36, 1.28);
      this.canvas.classList.add('is-dragging');
      return;
    }
    if (ev.pointerType === 'touch') return;
    const now = performance.now();
    if (now - this.lastHoverTs < 55) return;
    this.lastHoverTs = now;
    const abbr = this.hitTest(ev);
    if (abbr !== this.hoveredAbbr) {
      this.hoveredAbbr = abbr;
      this.canvas.classList.toggle('is-over-state', Boolean(abbr));
      this.applyData();
    }
    this.onHover(this.hoverInfo(abbr), ev);
  }

  onPointerUp(ev) {
    this.pointers.delete(ev.pointerId);
    try { this.canvas.releasePointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    if (this.drag && ev.pointerId === this.drag.id) {
      const wasClick = this.moved < 7 && (performance.now() - this.pointerDownAt) < 650;
      this.drag = null;
      this.canvas.classList.remove('is-dragging');
      if (wasClick) {
        const abbr = this.hitTest(ev);
        this.onSelect(abbr ? NAME_BY_ABBR[abbr] : null);
      }
    }
    if (this.pointers.size < 2) this.pinchDist = 0;
  }

  onPointerLeave() {
    if (this.hoveredAbbr) {
      this.hoveredAbbr = null;
      this.canvas.classList.remove('is-over-state');
      this.applyData();
    }
    this.onHover(null, null);
  }

  onWheel(ev) {
    ev.preventDefault();
    const delta = Math.sign(ev.deltaY);
    this.zoom = clamp(this.zoom * (delta > 0 ? 1.08 : 0.925), 0.6, 1.6);
    this.onHover(null, null);
  }

  onKeyDown(ev) {
    let handled = true;
    if (ev.key === 'ArrowLeft') this.yaw = clamp(this.yaw - 0.12, -0.95, 0.95);
    else if (ev.key === 'ArrowRight') this.yaw = clamp(this.yaw + 0.12, -0.95, 0.95);
    else if (ev.key === 'ArrowUp') this.pitch = clamp(this.pitch + 0.06, 0.36, 1.28);
    else if (ev.key === 'ArrowDown') this.pitch = clamp(this.pitch - 0.06, 0.36, 1.28);
    else if (ev.key === 'Home') this.resetView();
    else if (ev.key === '+' || ev.key === '=') this.zoom = clamp(this.zoom * 0.92, 0.6, 1.6);
    else if (ev.key === '-' || ev.key === '_') this.zoom = clamp(this.zoom * 1.08, 0.6, 1.6);
    else handled = false;
    if (handled) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  zoomBy(factor) {
    this.zoom = clamp(this.zoom * factor, 0.6, 1.6);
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
    const minHalfW = 4.05;
    const minHalfH = 2.25;
    const needW = minHalfW / (halfTan * Math.max(0.4, aspect));
    const needH = minHalfH / halfTan;
    const baseDist = Math.max(7.7, needW, needH);
    const dist = baseDist * this.zoom;
    const sway = this.reducedMotion ? 0 : Math.sin(this.time * 0.26) * 0.045;
    const yaw = this.yaw + sway;
    const elev = clamp(this.pitch + (this.reducedMotion ? 0 : Math.sin(this.time * 0.19) * 0.012), 0.28, 1.38);
    const y = this.target.y + Math.sin(elev) * dist;
    const z = this.target.z + Math.cos(elev) * Math.cos(yaw) * dist;
    const x = this.target.x + Math.cos(elev) * Math.sin(yaw) * dist;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }

  render(dt = 0) {
    if (!this.renderer || !this.loaded) return;
    this.time += dt;
    // selected-state lift + hover feedback
    for (const entry of this.stateByAbbr.values()) {
      const targetLift = entry.abbr === this.selectedAbbr ? 0.16 : 0;
      entry.lift += (targetLift - entry.lift) * Math.min(1, dt * 9);
      if (Math.abs(entry.lift - (entry.liftTarget || 0)) < 0.0005 && entry.lift === targetLift) {
        // settled
      }
      entry.liftTarget = targetLift;
      entry.mesh.position.y = entry.baseY + entry.lift;
    }
    if (this.ring) {
      if (this.selectedAbbr) {
        const entry = this.stateByAbbr.get(this.selectedAbbr);
        if (entry) {
          this.ring.position.y = entry.maxY + 0.06 + entry.lift;
          const pulse = this.reducedMotion ? 1 : 1 + Math.sin(this.time * 3.4) * 0.018;
          this.ring.scale.set(
            Math.min(1.75, Math.max(0.34, entry.size.x + 0.18)) * pulse,
            1,
            Math.min(1.75, Math.max(0.34, entry.size.z + 0.18)) * pulse
          );
          if (this.ringMat && this.ringMat.emissiveIntensity != null) {
            this.ringMat.emissiveIntensity = 2.1 + (this.reducedMotion ? 0 : Math.sin(this.time * 3.4) * 0.7);
          }
        }
      }
    }
    this.updateParticles(dt);
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    this.hasRendered = true;
  }

  updateParticles(dt) {
    if (!this.particles || !this.particleMat) return;
    const tint = eventTint(this.data.event);
    if (this.particleMode !== tint.mode) {
      this.particleMode = tint.mode;
      this.particleMat.color.set(tint.particles);
    }
    this.particleMat.opacity = this.data.event === 'blackout' ? 0.2 : this.data.event === 'none' ? 0.32 : 0.62;
    const attr = this.particles.geometry.getAttribute('position');
    const arr = attr.array;
    const base = this.particleBase;
    const moving = !this.reducedMotion && this.data.status !== 'paused';
    for (let i = 0; i < base.length; i += 1) {
      const b = base[i];
      let y = b.y;
      let x = b.x;
      if (moving) {
        if (tint.mode === 'down') {
          y = b.y - ((this.time * b.speed * 0.8) % 3.0);
          if (y < 0.2) y += 3.0;
        } else if (tint.mode === 'up') {
          y = b.y + ((this.time * b.speed * 0.9) % 2.6);
          if (y > 3.1) y -= 2.8;
        } else if (tint.mode === 'float') {
          y = b.y + Math.sin(this.time * 0.8 + b.phase) * 0.12;
          x = b.x + Math.sin(this.time * 0.5 + b.phase) * 0.08;
        }
      }
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = b.z;
    }
    attr.needsUpdate = true;
  }

  screenPoint(name) {
    if (!this.loaded) return null;
    const abbr = ABBR_BY_NAME[name];
    const entry = this.stateByAbbr.get(abbr);
    if (!entry) return null;
    const v = new THREE.Vector3(entry.center.x, entry.maxY, entry.center.z);
    v.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height
    };
  }

  debugInfo() {
    const info = this.renderer ? this.renderer.info.render : { triangles: 0, calls: 0 };
    return {
      kind: 'map3d',
      loaded: this.loaded,
      states: this.stateByAbbr.size,
      selected: this.selectedAbbr ? NAME_BY_ABBR[this.selectedAbbr] || this.selectedAbbr : null,
      hovered: this.hoveredAbbr ? NAME_BY_ABBR[this.hoveredAbbr] || this.hoveredAbbr : null,
      triangles: info.triangles || 0,
      calls: info.calls || 0,
      yaw: this.yaw,
      pitch: this.pitch,
      zoom: this.zoom,
      event: this.data.event,
      reducedMotion: this.reducedMotion,
      dataTime: this.data.time instanceof Date ? this.data.time.toISOString() : null,
      sample: {
        CA: this.stateByAbbr.get('CA')?.mat?.color?.getHexString(),
        NY: this.stateByAbbr.get('NY')?.mat?.color?.getHexString()
      },
      nodes: Array.from(this.nodes.keys()).length
    };
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.bound.down);
    this.canvas.removeEventListener('pointermove', this.bound.move);
    this.canvas.removeEventListener('pointerup', this.bound.up);
    this.canvas.removeEventListener('pointercancel', this.bound.up);
    this.canvas.removeEventListener('pointerleave', this.bound.leave);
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
    if (this.ring) {
      try { this.ring.geometry.dispose(); this.ring.material.dispose(); } catch (err) { /* ignore */ }
      this.scene.remove(this.ring);
    }
    if (this.particles) {
      try { this.particles.geometry.dispose(); this.particles.material.dispose(); } catch (err) { /* ignore */ }
      this.scene.remove(this.particles);
    }
    if (this.renderer) { try { this.renderer.dispose(); } catch (err) { /* ignore */ } }
    this.nodes.clear();
    this.stateByAbbr.clear();
    this.stateMeshes = [];
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.loaded = false;
  }
}
