import * as THREE from 'three';

export interface SceneSubscriber {
  update(dt: number, elapsed: number): void;
  resize?(width: number, height: number): void;
}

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

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090b16');

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
    this.camera.position.set(0, 0, 5.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    this.setupLighting();

    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.start();
    });

    this.start();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#dbeafe', '#1e1b4b', 1.1);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff7ed', 1.8);
    key.position.set(2.5, 4.0, 4.5);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight('#60a5fa', 0.9);
    rim.position.set(-3.0, -1.5, -2.5);
    this.scene.add(rim);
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
    for (const sub of this.subscribers) {
      sub.resize?.(w, h);
    }
  };

  private tick = (now: number): void => {
    if (this.disposed) return;
    const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 0.016;
    this.lastTime = now;
    this.elapsed += dt;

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
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
