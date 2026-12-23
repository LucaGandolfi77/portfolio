import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { QualityProfile, QualitySetting, QualityTier } from '../core/quality';
import { qualityFromQuery, resolveQuality } from '../core/quality';
import { clamp, damp, makeRng } from '../core/rng';
import { GlobeAudio } from '../core/audio';
import { createEnvironment, createMaterials, type Materials } from './materials';
import { createShowpiece, createStudio, type Studio } from './world';
import { buildVillage, type Village } from './village';
import { LightningSystem } from './lightning';
import { SnowSystem } from './snow';
import { PostFX } from './postfx';
import { GRADE_IDS, GRADE_PRESETS, type GradePresetId } from './colorGrade';
import { GLOBE_CENTER } from './constants';

export interface SferaState {
  qualitySetting: QualitySetting;
  quality: QualityTier;
  grade: GradePresetId;
  bloom: boolean;
  dof: boolean;
  autoRotate: boolean;
  audio: boolean;
  shakeCount: number;
  strikes: number;
  frames: number;
  particles: number;
  lastPhoto: string | null;
  drawCalls: number;
  triangles: number;
}

interface Prefs {
  quality: QualitySetting;
  grade: GradePresetId;
  bloom: boolean;
  dof: boolean;
  autoRotate: boolean;
  audio: boolean;
}

const PREFS_KEY = 'sfera-di-neve.v1.prefs';
const FOCUS_POINT = new THREE.Vector3(0, 2.0, 0);
const VIEW = {
  landscape: { radius: 8.75, fov: 34, targetY: 1.48 },
  portrait: { radius: 11.0, fov: 38, targetY: 1.62 },
};

function loadPrefs(): Prefs {
  const defaults: Prefs = {
    quality: 'auto',
    grade: 'naturale',
    bloom: true,
    dof: true,
    autoRotate: true,
    audio: false,
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Partial<Prefs>;
    const quality: QualitySetting =
      p.quality === 'high' || p.quality === 'med' || p.quality === 'low' || p.quality === 'auto'
        ? p.quality
        : 'auto';
    const grade: GradePresetId =
      p.grade && GRADE_IDS.includes(p.grade) ? p.grade : 'naturale';
    return {
      quality,
      grade,
      bloom: p.bloom !== false,
      dof: p.dof !== false,
      autoRotate: p.autoRotate !== false,
      audio: p.audio === true,
    };
  } catch {
    return defaults;
  }
}

function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // private mode / storage disabled
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Orchestrates the whole snow globe: WebGL renderer, PBR studio, procedural
 * village, glass, lightning, snow, post-processing, audio, interactions,
 * quality presets and photo capture.
 */
export class SferaExperience {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly materials: Materials;
  readonly studio: Studio;
  readonly showpiece: THREE.Group;
  readonly village: Village;
  readonly lightning: LightningSystem;
  readonly snow: SnowSystem;
  readonly postfx: PostFX;
  readonly audio = new GlobeAudio();

  readonly prefs: Prefs;
  profile: QualityProfile;
  private readonly signals: {
    memory?: number;
    cores?: number;
    touch: boolean;
    smallScreen: boolean;
    softwareRenderer: boolean;
    reducedMotion: boolean;
  };

  private raf = 0;
  private lastNow = 0;
  private disposed = false;
  private paused = false;
  private time = 0;
  private frames = 0;
  private shakeCount = 0;
  private lastPhoto: string | null = null;
  private shakeT = 999;
  private shakeEnergy = 0;
  private userInteracted = false;
  private cssWidth = 1;
  private cssHeight = 1;
  private drawCalls = 0;
  private triangles = 0;

  onChange?: (state: SferaState) => void;
  onStrike?: (manual: boolean) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.prefs = loadPrefs();
    const queryQuality = qualityFromQuery(window.location.search);
    if (queryQuality) this.prefs.quality = queryQuality;

    const reducedMotion = prefersReducedMotion();
    if (reducedMotion) this.prefs.autoRotate = false;

    // Renderer is created first so we can inspect the actual WebGL backend.
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.info.autoReset = false;

    const gl = this.renderer.getContext();
    let rendererName = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      rendererName = String(
        ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      );
    } catch {
      rendererName = '';
    }
    const nav = navigator as Navigator & { deviceMemory?: number };
    this.signals = {
      memory: nav.deviceMemory,
      cores: nav.hardwareConcurrency,
      touch: (navigator.maxTouchPoints ?? 0) > 0,
      smallScreen: Math.min(window.innerWidth, window.innerHeight) < 620,
      softwareRenderer: /swiftshader|llvmpipe|software/i.test(rendererName),
      reducedMotion,
    };
    this.profile = resolveQuality(this.prefs.quality, this.signals);

    this.scene.background = new THREE.Color(0x05080f);
    const env = createEnvironment(this.renderer);
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.38;

    this.camera = new THREE.PerspectiveCamera(VIEW.landscape.fov, 1, 0.1, 80);
    this.camera.position.set(2.9, 3.1, 7.8);

    this.materials = createMaterials();
    this.studio = createStudio(this.materials, this.profile);
    this.scene.add(this.studio.group);

    const showpiece = createShowpiece(this.materials);
    this.showpiece = showpiece.group;
    this.scene.add(this.showpiece);

    this.village = buildVillage(this.materials, { smokePuffs: this.profile.smokePuffs });
    this.showpiece.add(this.village.group);

    this.lightning = new LightningSystem(this.showpiece, {
      center: [GLOBE_CENTER.x, GLOBE_CENTER.y, GLOBE_CENTER.z],
      radius: 1.35,
      onStrike: (manual) => {
        this.audio.thunder(manual ? 1 : 0.78);
        this.onStrike?.(manual);
      },
    });
    this.lightning.attachCloud(this.village.cloudMaterial);

    this.snow = new SnowSystem(this.profile.snowCount);
    this.showpiece.add(this.snow.group);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 1.88, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.68;
    this.controls.zoomSpeed = 0.65;
    this.controls.minDistance = 4.8;
    this.controls.maxDistance = 13.6;
    this.controls.minPolarAngle = 0.62;
    this.controls.maxPolarAngle = 1.62;
    this.controls.minAzimuthAngle = -0.86;
    this.controls.maxAzimuthAngle = 0.86;
    this.controls.autoRotate = this.prefs.autoRotate;
    this.controls.autoRotateSpeed = 0.42;
    this.controls.addEventListener('start', () => {
      this.userInteracted = true;
    });

    this.postfx = new PostFX(
      this.renderer,
      this.scene,
      this.camera,
      this.profile,
      1,
      1,
    );
    this.postfx.setBloom(this.prefs.bloom);
    this.postfx.setDof(this.prefs.dof);
    this.postfx.setGrade(this.prefs.grade, true);

    this.applyQuality(false);
    this.resize();
    this.resetView(false);
    this.setupPointerShake();

    if (this.prefs.audio) void this.setAudio(true);

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /* ------------------------------------------------------------- settings */

  private get prefsForSave(): Prefs {
    return {
      quality: this.prefs.quality,
      grade: this.prefs.grade,
      bloom: this.prefs.bloom,
      dof: this.prefs.dof,
      autoRotate: this.prefs.autoRotate,
      audio: this.prefs.audio,
    };
  }

  private emit(): void {
    this.onChange?.(this.state);
  }

  get state(): SferaState {
    const s = this.postfx.state;
    return {
      qualitySetting: this.prefs.quality,
      quality: this.profile.tier,
      grade: this.prefs.grade,
      bloom: s.bloom,
      dof: s.dof,
      autoRotate: this.prefs.autoRotate,
      audio: this.prefs.audio,
      shakeCount: this.shakeCount,
      strikes: this.lightning.strikes,
      frames: this.frames,
      particles: this.snow.sim.count,
      lastPhoto: this.lastPhoto,
      drawCalls: this.drawCalls,
      triangles: this.triangles,
    };
  }

  setQuality(setting: QualitySetting): void {
    this.prefs.quality = setting;
    savePrefs(this.prefsForSave);
    this.applyQuality(true);
  }

  private applyQuality(emit: boolean): void {
    this.profile = resolveQuality(this.prefs.quality, this.signals);
    const p = this.profile;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, p.dpr));
    this.renderer.transmissionResolutionScale = p.transmissionScale;
    this.renderer.shadowMap.enabled = true;
    this.studio.applyProfile(p);
    this.postfx.applyProfile(p);
    this.postfx.setBloom(this.prefs.bloom);
    this.postfx.setDof(this.prefs.dof);
    this.snow.setCount(p.snowCount);
    this.resize();
    document.documentElement.dataset.quality = p.tier;
    if (emit) this.emit();
  }

  setBloom(on: boolean): void {
    this.prefs.bloom = on;
    this.postfx.setBloom(on);
    savePrefs(this.prefsForSave);
    this.emit();
  }

  setDof(on: boolean): void {
    this.prefs.dof = on;
    this.postfx.setDof(on);
    savePrefs(this.prefsForSave);
    this.emit();
  }

  setAutoRotate(on: boolean): void {
    this.prefs.autoRotate = on;
    this.controls.autoRotate = on;
    savePrefs(this.prefsForSave);
    this.emit();
  }

  setGrade(id: GradePresetId, instant = false): void {
    if (!GRADE_PRESETS[id]) return;
    this.prefs.grade = id;
    this.postfx.setGrade(id, instant);
    savePrefs(this.prefsForSave);
    document.documentElement.dataset.grade = id;
    this.emit();
  }

  async setAudio(on: boolean): Promise<boolean> {
    this.prefs.audio = on;
    const active = await this.audio.setEnabled(on);
    savePrefs(this.prefsForSave);
    this.emit();
    return active;
  }

  toggleAudio(): Promise<boolean> {
    return this.setAudio(!this.prefs.audio);
  }

  /* ------------------------------------------------------------- actions */

  /** Scuote la sfera: oscillazione elastica, tormenta di neve, chimes. */
  shake(strength = 1): void {
    this.shakeCount++;
    this.shakeT = 0;
    this.shakeEnergy = Math.min(1, strength);
    this.snow.impulse(strength);
    this.audio.shake();
    try {
      if (navigator.vibrate) navigator.vibrate([14, 26, 14]);
    } catch {
      // haptics not available
    }
    this.emit();
  }

  /** Fulmine manuale. */
  strike(): void {
    this.lightning.strike(true);
    this.emit();
  }

  resetView(animate = true): void {
    const aspect = this.cssWidth / Math.max(1, this.cssHeight);
    const portrait = aspect < 0.82;
    const view = portrait ? VIEW.portrait : VIEW.landscape;
    const radius = view.radius;
    const azimuth = 0.34;
    const polar = 1.28;
    const target = new THREE.Vector3(0, view.targetY, 0);
    const pos = new THREE.Vector3(
      target.x + radius * Math.sin(polar) * Math.sin(azimuth),
      target.y + radius * Math.cos(polar),
      target.z + radius * Math.sin(polar) * Math.cos(azimuth),
    );
    this.controls.target.copy(target);
    this.camera.position.copy(pos);
    if (!animate) {
      this.camera.lookAt(target);
      this.controls.update();
    }
    this.userInteracted = false;
  }

  private setupPointerShake(): void {
    let downX = 0;
    let downY = 0;
    let downT = 0;
    let downId = -1;
    this.canvas.addEventListener('pointerdown', (e) => {
      downId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      downT = performance.now();
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (e.pointerId !== downId) return;
      downId = -1;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist < 7 && performance.now() - downT < 320) {
        // A quick tap on the glass shakes the globe.
        this.shake(0.85);
      }
    });
    this.canvas.addEventListener('pointercancel', () => {
      downId = -1;
    });
  }

  /* --------------------------------------------------------------- layout */

  private onResize = (): void => {
    this.resize();
  };

  private onVisibility = (): void => {
    this.paused = document.visibilityState === 'hidden';
    if (this.paused) {
      this.lastNow = 0;
    }
  };

  resize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const prevAspect = this.cssWidth / Math.max(1, this.cssHeight);
    this.cssWidth = w;
    this.cssHeight = h;
    const aspect = w / h;
    const dpr = Math.min(window.devicePixelRatio || 1, this.profile.dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = aspect;
    const portrait = aspect < 0.82;
    this.camera.fov = portrait ? VIEW.portrait.fov : VIEW.landscape.fov;
    this.camera.updateProjectionMatrix();
    this.postfx.setSize(w, h, dpr);
    this.snow.setPixelRatio(Math.min(2, dpr * 1.1));
    // Adjust the orbit radius when the orientation changes, keeping direction.
    if (this.userInteracted && Math.abs(prevAspect - aspect) > 0.3) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      const dir = offset.normalize();
      const radius = (portrait ? VIEW.portrait.radius : VIEW.landscape.radius) * 1.02;
      this.camera.position.copy(this.controls.target).addScaledVector(dir, radius);
    }
  }

  /* --------------------------------------------------------------- render */

  start(): void {
    if (this.raf) return;
    this.lastNow = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = this.lastNow ? Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000)) : 1 / 60;
    this.lastNow = now;
    if (!this.paused) {
      this.advance(dt);
      this.renderFrame();
    }
  };

  /** Advances simulation and renders one frame (also used by tests). */
  step(seconds = 1 / 60, dt = 1 / 60): void {
    let remaining = Math.max(0, seconds);
    while (remaining > 1e-5) {
      const h = Math.min(dt, remaining);
      this.advance(h);
      remaining -= h;
    }
    this.renderFrame();
  }

  private advance(dt: number): void {
    this.time += dt;

    // Elastic wobble after a shake.
    this.shakeT += dt;
    const e = Math.exp(-this.shakeT * 3.1);
    this.shakeEnergy = damp(this.shakeEnergy, 0, 2.6, dt);
    const wobble = e * Math.min(1, this.shakeEnergy + 0.05);
    this.showpiece.rotation.z = Math.sin(this.shakeT * 36) * 0.03 * wobble + Math.sin(this.shakeT * 19) * 0.008 * wobble;
    this.showpiece.rotation.x = Math.cos(this.shakeT * 29) * 0.024 * wobble;
    this.showpiece.position.y = Math.abs(Math.sin(this.shakeT * 21)) * 0.028 * wobble;

    this.village.update(dt, this.time, this.shakeEnergy);
    this.snow.update(dt, this.time);
    this.lightning.update(dt);
    this.studio.update(dt, this.time);

    this.controls.autoRotate = this.prefs.autoRotate && !prefersReducedMotion();
    this.controls.update(dt);
    this.postfx.update(dt, this.time, this.camera.position.distanceTo(FOCUS_POINT));
  }

  private renderFrame(): void {
    this.renderer.info.reset();
    this.postfx.render();
    this.drawCalls = this.renderer.info.render.calls;
    this.triangles = this.renderer.info.render.triangles;
    this.frames++;
  }

  /** Forced high-resolution photo capture using the current frame composition. */
  async takePhoto(): Promise<string | null> {
    const w = this.cssWidth;
    const h = this.cssHeight;
    const previousDpr = Math.min(window.devicePixelRatio || 1, this.profile.dpr);
    const photoDpr = Math.min(2, Math.max(1.5, previousDpr));
    try {
      this.renderer.setPixelRatio(photoDpr);
      this.renderer.setSize(w, h, false);
      this.postfx.setSize(w, h, photoDpr);
      this.snow.setPixelRatio(photoDpr * 1.05);
      this.postfx.update(0.016, this.time, this.camera.position.distanceTo(FOCUS_POINT));
      this.renderFrame();
      const blob = await new Promise<Blob | null>((resolve) => {
        this.canvas.toBlob((b) => resolve(b), 'image/png');
      });
      if (!blob) return null;
      const stamp = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const name = `sfera-di-neve-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.lastPhoto = name;
      return name;
    } finally {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.dpr));
      this.renderer.setSize(w, h, false);
      this.postfx.setSize(w, h, Math.min(window.devicePixelRatio || 1, this.profile.dpr));
      const normalDpr = Math.min(window.devicePixelRatio || 1, this.profile.dpr);
      this.snow.setPixelRatio(Math.min(2, normalDpr * 1.1));
      this.renderFrame();
      this.emit();
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.controls.dispose();
    this.lightning.dispose();
    this.snow.dispose();
    this.postfx.dispose();
    this.materials.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry?.dispose();
    });
  }
}

export { clamp, makeRng };
