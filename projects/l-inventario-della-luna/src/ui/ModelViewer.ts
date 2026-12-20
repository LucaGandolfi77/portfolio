import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Piccolo visualizzatore 3D per la sezione "Dietro le quinte": carica i GLB
 * (compressi meshopt) on demand, normalizza le dimensioni e permette di
 * ruotare/zoomed con mouse o dito. Il render loop gira solo quando visibile.
 */
export class ModelViewer {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.01, 200);
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, THREE.Group>();
  private readonly holder = new THREE.Group();
  private current: THREE.Group | null = null;
  private visible = false;
  private raf = 0;
  private yaw = 0.55;
  private pitch = 0.16;
  private distance = 2.75;
  private autoRotate = true;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private loadToken = 0;
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x000000, 0);

    const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x1b1b35, 1.4);
    const key = new THREE.DirectionalLight(0xffe8c4, 2.4);
    key.position.set(3.2, 4.5, 4.2);
    const rim = new THREE.DirectionalLight(0x7ea7ff, 1.2);
    rim.position.set(-4, -2, -3.5);
    this.scene.add(hemi, key, rim, this.holder);

    this.canvas.addEventListener('pointerdown', (event) => {
      this.dragging = true;
      this.autoRotate = false;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is best-effort.
      }
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      const dx = event.clientX - this.lastX;
      const dy = event.clientY - this.lastY;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.yaw -= dx * 0.008;
      this.pitch = Math.max(-1.05, Math.min(1.15, this.pitch + dy * 0.006));
    });
    const endDrag = (): void => {
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.distance = Math.max(1.35, Math.min(5.2, this.distance + event.deltaY * 0.0018));
      },
      { passive: false },
    );
    window.addEventListener('resize', () => {
      if (this.visible) this.resize(true);
    });
  }

  public show(): void {
    if (this.visible) return;
    this.visible = true;
    this.autoRotate = true;
    this.resize(true);
    this.raf = requestAnimationFrame(this.tick);
  }

  public hide(): void {
    this.visible = false;
    this.dragging = false;
    cancelAnimationFrame(this.raf);
  }

  public async load(
    name: string,
    statusEl: HTMLElement | null,
    loadingText: string,
    errorText: string,
  ): Promise<void> {
    this.show();
    const token = ++this.loadToken;
    if (statusEl) {
      statusEl.textContent = loadingText;
      statusEl.dataset.state = 'loading';
    }
    let source = this.cache.get(name);
    try {
      if (!source) {
        const gltf = await this.loader.loadAsync(`./assets/models/${name}.glb`);
        source = gltf.scene;
        this.cache.set(name, source);
      }
    } catch {
      if (token === this.loadToken && statusEl) {
        statusEl.textContent = errorText;
        statusEl.dataset.state = 'error';
      }
      return;
    }
    if (token !== this.loadToken) return;

    const clone = source.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 1.55 / maxDim;
    clone.scale.setScalar(scale);
    clone.position.copy(center).multiplyScalar(-scale);
    const wrapper = new THREE.Group();
    wrapper.add(clone);

    if (this.current) this.holder.remove(this.current);
    this.current = wrapper;
    this.holder.add(wrapper);
    if (statusEl) {
      statusEl.textContent = '';
      statusEl.dataset.state = 'ready';
    }
  }

  private resize(force = false): void {
    const w = Math.max(1, this.canvas.clientWidth || this.canvas.parentElement?.clientWidth || 640);
    const h = Math.max(1, this.canvas.clientHeight || Math.round(w * 0.62));
    if (!force && w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private tick = (): void => {
    if (!this.visible) return;
    this.raf = requestAnimationFrame(this.tick);
    this.resize();
    if (this.autoRotate && !this.dragging) this.yaw += 0.008;
    const cp = Math.cos(this.pitch);
    this.camera.position.set(
      Math.sin(this.yaw) * cp * this.distance,
      Math.sin(this.pitch) * this.distance + 0.12,
      Math.cos(this.yaw) * cp * this.distance,
    );
    this.camera.lookAt(0, 0.02, 0);
    this.renderer.render(this.scene, this.camera);
  };
}
