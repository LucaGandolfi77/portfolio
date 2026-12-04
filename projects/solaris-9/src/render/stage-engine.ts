import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface StageModule {
  mount(scene: THREE.Scene, camera: THREE.PerspectiveCamera, controls: OrbitControls): void;
  unmount(scene: THREE.Scene): void;
  update(dt: number, elapsed: number): void;
  onPointerTap?(raycaster: THREE.Raycaster, camera: THREE.PerspectiveCamera): void;
}

export class StageEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private gltfCache: THREE.Group | null = null;
  private gltfAttempted = false;
  private activeModule: StageModule | null = null;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050811');

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 140);
    this.camera.position.set(0, 1.8, 4.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxDistance = 18;
    this.controls.minDistance = 1.4;
    this.controls.target.set(0, 0.9, 0);

    this.addStarfield();
    this.bindEvents(container);
    this.startLoop();
  }

  private addStarfield(): void {
    const count = 480;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 32 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xa5d8ff, size: 0.14, transparent: true, opacity: 0.65 });
    const stars = new THREE.Points(geo, mat);
    stars.name = '__GlobalStarfield';
    this.scene.add(stars);
  }

  async loadCastGltf(): Promise<THREE.Group | null> {
    if (this.gltfAttempted) return this.gltfCache;
    this.gltfAttempted = true;
    const loader = new GLTFLoader();
    try {
      const gltf = await loader.loadAsync('./models/solaris_cast.glb');
      this.gltfCache = gltf.scene;
      return this.gltfCache;
    } catch {
      return null;
    }
  }

  setModule(mod: StageModule): void {
    if (this.activeModule) {
      this.activeModule.unmount(this.scene);
    }
    this.activeModule = mod;
    this.activeModule.mount(this.scene, this.camera, this.controls);
  }

  private bindEvents(container: HTMLElement): void {
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 8 || !this.activeModule?.onPointerTap) return;
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      this.activeModule.onPointerTap(this.raycaster, this.camera);
    });
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      if (this.activeModule) {
        this.activeModule.update(dt, this.elapsed);
      }
      if (this.controls.enabled) {
        this.controls.update();
      }
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
