import * as THREE from 'three';

export interface SceneSubscriber {
  update(dt: number, elapsed: number): void;
  resize?(width: number, height: number): void;
}

export type SceneMode = 'packs' | 'binder' | 'decks' | 'battle' | 'pantheon' | 'card';

const CAMERA_PRESETS: Record<SceneMode, { position: THREE.Vector3; target: THREE.Vector3 }> = {
  packs: {
    position: new THREE.Vector3(0, 0.1, 5.7),
    target: new THREE.Vector3(0, 0.0, 0),
  },
  binder: {
    position: new THREE.Vector3(0, 0.04, 5.5),
    target: new THREE.Vector3(0, 0.0, 0),
  },
  decks: {
    position: new THREE.Vector3(0, 0.02, 5.0),
    target: new THREE.Vector3(0, 0.0, 0),
  },
  battle: {
    position: new THREE.Vector3(0, 0.78, 6.4),
    target: new THREE.Vector3(0, -0.36, -1.05),
  },
  pantheon: {
    position: new THREE.Vector3(0, 0.22, 5.6),
    target: new THREE.Vector3(0, -0.05, -0.8),
  },
  card: {
    position: new THREE.Vector3(0, 0.16, 5.8),
    target: new THREE.Vector3(0, 0.16, 0.35),
  },
};

export class SceneManager {
  readonly container: HTMLElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private subscribers = new Set<SceneSubscriber>();
  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private mode: SceneMode = 'packs';
  private cameraGoal = CAMERA_PRESETS.packs.position.clone();
  private targetGoal = CAMERA_PRESETS.packs.target.clone();
  private lookTarget = CAMERA_PRESETS.packs.target.clone();
  private basePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  private pixelRatio = this.basePixelRatio;
  private slowFrames = 0;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#17100b');
    this.scene.fog = new THREE.FogExp2('#17100b', 0.026);

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);
    this.camera.position.copy(CAMERA_PRESETS.packs.position);
    this.camera.lookAt(CAMERA_PRESETS.packs.target);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: true,
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    this.setupLighting();

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.pixelRatio = this.basePixelRatio;
      this.renderer.setPixelRatio(this.pixelRatio);
      this.start();
    });

    this.start();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#f4dfb8', '#2a1810', 0.8);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffebc9', 1.55);
    key.position.set(2.6, 4.2, 4.0);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#9ac6b2', 0.4);
    fill.position.set(-3.4, 1.2, 2.0);
    this.scene.add(fill);

    const lamp = new THREE.PointLight('#ffb45a', 12, 8, 1.6);
    lamp.position.set(-1.1, 0.25, 0.4);
    this.scene.add(lamp);

    const fire = new THREE.PointLight('#ff8a4a', 14, 7, 1.8);
    fire.position.set(1.4, -0.45, -1.9);
    this.scene.add(fire);

    const hearth = new THREE.PointLight('#e0b35a', 5, 4, 2.0);
    hearth.position.set(0, 0.2, -2.2);
    this.scene.add(hearth);
  }

  setMode(mode: SceneMode): void {
    this.mode = mode;
    const preset = CAMERA_PRESETS[mode];
    this.cameraGoal.copy(preset.position);
    this.targetGoal.copy(preset.target);
  }

  getMode(): SceneMode {
    return this.mode;
  }

  subscribe(sub: SceneSubscriber): () => void {
    this.subscribers.add(sub);
    return () => this.subscribers.delete(sub);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(Math.min(this.basePixelRatio, this.pixelRatio));
    for (const sub of this.subscribers) {
      sub.resize?.(w, h);
    }
  };

  private onVisibility = (): void => {
    if (document.hidden) {
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    } else {
      this.start();
    }
  };

  private tick = (now: number): void => {
    if (this.disposed) return;
    const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 0.016;
    this.lastTime = now;
    this.elapsed += dt;

    // Soft, candle-like camera drift toward the active preset.
    if (this.reducedMotion) {
      this.camera.position.copy(this.cameraGoal);
      this.lookTarget.copy(this.targetGoal);
    } else {
      const lerp = 1 - Math.exp(-3.4 * dt);
      this.camera.position.lerp(this.cameraGoal, lerp);
      this.lookTarget.lerp(this.targetGoal, lerp);
    }
    this.camera.lookAt(this.lookTarget);

    // Gentle adaptive quality: if the device is clearly struggling, drop DPR.
    if (dt > 0.04) {
      this.slowFrames += 1;
      if (this.slowFrames > 90 && this.pixelRatio > 1.25) {
        this.pixelRatio = Math.max(1.25, this.pixelRatio - 0.25);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.slowFrames = 0;
      }
    } else {
      this.slowFrames = Math.max(0, this.slowFrames - 1);
    }

    for (const sub of this.subscribers) {
      sub.update(dt, this.elapsed);
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.tick);
  };

  start(): void {
    if (this.rafId !== null || this.disposed) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
