import * as THREE from "three";
import type { FocusTarget } from "../data/types";
import { cloneKit, preloadKit } from "./kit";

export type WorldMood = "clear" | "soft" | "storm" | "blizzard" | "dawn";

interface MoodConfig {
  bg: number;
  exposure: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  moonColor: number;
  moonIntensity: number;
  lampIntensity: number;
  stoveIntensity: number;
  windowIntensity: number;
  snowCount: number;
  snowSpeed: number;
  snowDrift: number;
  storm: boolean;
  backdrop: string;
}

const MOODS: Record<WorldMood, MoodConfig> = {
  clear: { bg: 0x152238, exposure: 1.08, hemiSky: 0x8fa8d6, hemiGround: 0x2b211b, hemiIntensity: 0.62, moonColor: 0xa9c2ee, moonIntensity: 1.35, lampIntensity: 13, stoveIntensity: 5, windowIntensity: 2.2, snowCount: 55, snowSpeed: 0.22, snowDrift: 0.05, storm: false, backdrop: "backdrop-notte1.webp" },
  soft: { bg: 0x24364a, exposure: 1.05, hemiSky: 0x9fb6d8, hemiGround: 0x2e241f, hemiIntensity: 0.68, moonColor: 0xb5c8eb, moonIntensity: 1.15, lampIntensity: 13.5, stoveIntensity: 5.4, windowIntensity: 2.5, snowCount: 100, snowSpeed: 0.3, snowDrift: 0.08, storm: false, backdrop: "backdrop-notte2.webp" },
  storm: { bg: 0x0c1626, exposure: 1.0, hemiSky: 0x7288b0, hemiGround: 0x201a1a, hemiIntensity: 0.46, moonColor: 0x7c95c4, moonIntensity: 0.8, lampIntensity: 12.5, stoveIntensity: 5.2, windowIntensity: 3.0, snowCount: 200, snowSpeed: 0.65, snowDrift: 0.45, storm: true, backdrop: "backdrop-notte3.webp" },
  blizzard: { bg: 0x0a1018, exposure: 0.98, hemiSky: 0x6b82aa, hemiGround: 0x1c1817, hemiIntensity: 0.4, moonColor: 0x8fa7d2, moonIntensity: 0.65, lampIntensity: 11, stoveIntensity: 5.6, windowIntensity: 3.2, snowCount: 280, snowSpeed: 0.9, snowDrift: 0.8, storm: true, backdrop: "backdrop-notte4.webp" },
  dawn: { bg: 0x657793, exposure: 1.06, hemiSky: 0xffe0c4, hemiGround: 0x584a43, hemiIntensity: 0.92, moonColor: 0xffd0a0, moonIntensity: 1.25, lampIntensity: 6, stoveIntensity: 3.2, windowIntensity: 2.6, snowCount: 18, snowSpeed: 0.12, snowDrift: 0.02, storm: false, backdrop: "backdrop-notte5.webp" }
};

const FOCUS: Record<FocusTarget, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [0.5, 2.35, 8.7], target: [0.0, 1.3, -0.55] },
  radio: { pos: [0.95, 1.8, 2.35], target: [0.95, 1.42, -1.5] },
  key: { pos: [1.86, 1.62, 0.25], target: [1.88, 1.12, -1.22] },
  window: { pos: [-0.02, 1.95, 0.18], target: [-1.42, 1.87, -2.32] },
  stove: { pos: [2.05, 1.92, 3.05], target: [2.4, 0.98, 0.45] },
  cat: { pos: [-1.5, 1.12, -0.02], target: [-2.5, 0.58, -1.05] },
  viola: { pos: [-0.75, 1.62, 3.85], target: [-1.72, 1.02, 0.78] }
};

const DYNAMIC_POS: Record<string, [number, number, number]> = {
  "telegraph-key": [1.88, 1.13, -1.2],
  "lamp-bulb": [1.98, 1.6, -1.54],
  "valve-glow-1": [0.5, 1.94, -1.68],
  "valve-glow-2": [0.78, 1.94, -1.68],
  "valve-glow-3": [1.06, 1.94, -1.68],
  steam: [2.24, 1.72, 0.44],
  "stove-glow": [2.42, 0.68, 0.9],
  briciola: [-2.48, 0.73, -1.05],
  viola: [-1.72, 0, 0.78]
};

interface Refs {
  key: THREE.Object3D | null;
  lamp: THREE.Object3D | null;
  valves: THREE.Object3D[];
  steam: THREE.Object3D | null;
  stoveGlow: THREE.Object3D | null;
  cat: THREE.Object3D | null;
  viola: THREE.Object3D | null;
  lampMat: THREE.MeshStandardMaterial | null;
  valveMats: THREE.MeshStandardMaterial[];
  fireMat: THREE.MeshStandardMaterial | null;
}

function probeSoftwareRenderer(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = (probe.getContext("webgl2") || probe.getContext("webgl")) as WebGL2RenderingContext | WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

/**
 * Low-poly radio-station diorama. Uses the Blender kit when available and a
 * procedural fallback otherwise. Renders snow, steam, lamp signals, valve
 * glow, key lever and a slightly breathing cat with a soft cartoon finish.
 */
export class World {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private raf = 0;
  private started = false;
  private contextLost = false;
  private disposed = false;
  private fallbackGroup: THREE.Group | null = null;
  private refs: Refs = { key: null, lamp: null, valves: [], steam: null, stoveGlow: null, cat: null, viola: null, lampMat: null, valveMats: [], fireMat: null };
  private hemi: THREE.HemisphereLight;
  private moon: THREE.DirectionalLight;
  private lampLight: THREE.PointLight;
  private stoveLight: THREE.PointLight;
  private windowLight: THREE.PointLight;
  private windowPlane: THREE.Mesh;
  private windowMat: THREE.MeshBasicMaterial;
  private windowTex: THREE.Texture | null = null;
  private windowUrl = "";
  private windowToken = 0;
  private snow: THREE.Points;
  private snowPositions: Float32Array;
  private snowSeeds: Float32Array;
  private snowCount = 55;
  private snowSpeed = 0.22;
  private snowDrift = 0.05;
  private moodConfig: MoodConfig = MOODS.clear;
  private focus: FocusTarget = "overview";
  private attract = true;
  private reducedMotion = false;
  private camPos = new THREE.Vector3(...FOCUS.overview.pos);
  private camTarget = new THREE.Vector3(...FOCUS.overview.target);
  private pointer = new THREE.Vector2();
  private pointerDamp = new THREE.Vector2();
  private keyDown = false;
  private keySwing = -0.08;
  private signalActive = false;
  private signalElement: "." | "-" = ".";
  private signalBoost = 0;
  private flash = 0;
  private nextLightning = 4;
  private catPulse = 0;
  private steamPulse = 0;
  private radioPulse = 0;
  private windowPulse = 0;
  private elapsed = 0;
  private basePositions = new WeakMap<THREE.Object3D, THREE.Vector3>();
  private textureLoader = new THREE.TextureLoader();
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 60);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.scene.background = new THREE.Color(MOODS.clear.bg);
    this.hemi = new THREE.HemisphereLight(MOODS.clear.hemiSky, MOODS.clear.hemiGround, MOODS.clear.hemiIntensity);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(MOODS.clear.moonColor, MOODS.clear.moonIntensity);
    this.moon.position.set(-3.6, 4.6, 3.4);
    this.moon.target.position.set(0.2, 0.9, -1.2);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.camera.left = -5.5;
    this.moon.shadow.camera.right = 5.5;
    this.moon.shadow.camera.top = 5.5;
    this.moon.shadow.camera.bottom = -4;
    this.moon.shadow.camera.near = 0.5;
    this.moon.shadow.camera.far = 18;
    this.moon.shadow.bias = -0.0012;
    this.moon.shadow.normalBias = 0.03;
    this.scene.add(this.moon, this.moon.target);

    this.lampLight = new THREE.PointLight(0xffc47a, 13, 8, 1.8);
    this.lampLight.position.set(1.96, 1.62, -1.34);
    this.scene.add(this.lampLight);
    this.stoveLight = new THREE.PointLight(0xff8a45, 5, 6, 1.9);
    this.stoveLight.position.set(2.42, 0.82, 1.02);
    this.scene.add(this.stoveLight);
    this.windowLight = new THREE.PointLight(0x9fc4e8, 2.2, 6, 2);
    this.windowLight.position.set(-1.42, 1.92, -1.25);
    this.scene.add(this.windowLight);

    // Window vista (behind the opening in the back wall).
    this.windowMat = new THREE.MeshBasicMaterial({ color: 0x1f3554, toneMapped: false, fog: false });
    this.windowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.44), this.windowMat);
    this.windowPlane.position.set(-1.4, 1.85, -2.36);
    this.windowPlane.renderOrder = 1;
    this.scene.add(this.windowPlane);

    // Snow drifting inside the window opening.
    const maxFlakes = 300;
    this.snowPositions = new Float32Array(maxFlakes * 3);
    this.snowSeeds = new Float32Array(maxFlakes);
    for (let i = 0; i < maxFlakes; i += 1) {
      this.snowPositions[i * 3] = -2.24 + Math.random() * 1.66;
      this.snowPositions[i * 3 + 1] = 1.17 + Math.random() * 1.36;
      this.snowPositions[i * 3 + 2] = -2.32 + Math.random() * 0.3;
      this.snowSeeds[i] = Math.random();
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(this.snowPositions, 3));
    this.snow = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xf4f8ff, size: 0.032, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true })
    );
    this.snow.renderOrder = 2;
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);
  }

  /** Starts WebGL rendering with the procedural diorama, then swaps in the Blender kit. */
  async start(): Promise<boolean> {
    if (this.started) return Boolean(this.renderer);
    this.started = true;
    try {
      this.softwareRenderer = probeSoftwareRenderer();
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !this.softwareRenderer,
        alpha: false,
        powerPreference: "high-performance"
      });
    } catch (error) {
      console.warn("[punto-linea-world] WebGL non disponibile:", error);
      document.documentElement.dataset.puntoLineaWebgl = "unavailable";
      this.renderer = null;
      return false;
    }
    const r = this.renderer;
    // Software rasterisers (SwiftShader, llvmpipe, VMs) get a lighter profile so
    // the PWA stays responsive on machines without a real GPU.
    document.documentElement.dataset.puntoLineaRenderer = this.softwareRenderer ? "software" : "gpu";
    this.minFrameMs = this.softwareRenderer ? 420 : 28;
    r.setPixelRatio(this.softwareRenderer ? 0.45 : Math.min(window.devicePixelRatio || 1, 1.75));
    r.setClearColor(MOODS.clear.bg, 1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = MOODS.clear.exposure;
    r.shadowMap.enabled = !this.softwareRenderer;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    // The room is static: render the shadow map once per scene change, not every frame.
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    document.documentElement.dataset.puntoLineaWebgl = "ready";

    this.fallbackGroup = this.buildFallback();
    this.scene.add(this.fallbackGroup);
    this.acquireRefs(this.fallbackGroup);
    this.resize();
    this.bindEvents();
    this.applyMood();
    this.lastTime = performance.now();
    this.loop();

    void preloadKit().then((ok) => {
      if (this.disposed) return;
      if (!ok) return;
      const group = cloneKit();
      if (!group) return;
      this.scene.add(group);
      this.acquireRefs(group);
      if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
      if (this.fallbackGroup) {
        this.scene.remove(this.fallbackGroup);
        this.fallbackGroup = null;
      }
    });
    return true;
  }

  private lastTime = 0;
  private minFrameMs = 28;
  private softwareRenderer = false;

  private bindEvents(): void {
    if (typeof ResizeObserver !== "undefined" && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener("resize", this.onResize);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored);
  }

  private onResize = (): void => this.resize();

  private onPointerMove = (event: PointerEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointer.set((event.clientX / w) * 2 - 1, (event.clientY / h) * 2 - 1);
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.raf);
    document.documentElement.dataset.puntoLineaWebgl = "lost";
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.lastTime = performance.now();
    document.documentElement.dataset.puntoLineaWebgl = "restored";
    if (!this.raf) this.loop();
  };

  private resize(): void {
    if (!this.renderer) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent?.clientWidth ?? window.innerWidth);
    const h = Math.max(1, parent?.clientHeight ?? window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the diorama framed on portrait screens by widening the FOV a little.
    this.camera.fov = w / h < 0.85 ? 50 : w / h < 1.25 ? 43 : 36;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- refs

  private acquireRefs(root: THREE.Object3D): void {
    const find = (name: string): THREE.Object3D | null => {
      const obj = root.getObjectByName(name) ?? null;
      if (obj && !this.basePositions.has(obj)) this.basePositions.set(obj, obj.position.clone());
      return obj;
    };
    const refs: Refs = { key: null, lamp: null, valves: [], steam: null, stoveGlow: null, cat: null, viola: null, lampMat: null, valveMats: [], fireMat: null };
    refs.key = find("telegraph-key");
    refs.lamp = find("lamp-bulb");
    refs.steam = find("steam");
    refs.stoveGlow = find("stove-glow");
    refs.cat = find("briciola");
    refs.viola = find("viola");
    for (const n of ["valve-glow-1", "valve-glow-2", "valve-glow-3"]) {
      const obj = find(n);
      if (obj) refs.valves.push(obj);
    }
    // Find named emissive materials in this group.
    const seen = new Set<THREE.Material>();
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial) || seen.has(mat)) continue;
        seen.add(mat);
        if (mat.name === "lamp_glow" && !refs.lampMat) refs.lampMat = mat;
        if (mat.name === "valve_glow" && !refs.valveMats.includes(mat)) refs.valveMats.push(mat);
        if (mat.name === "fire_glow" && !refs.fireMat) refs.fireMat = mat;
      }
    });
    // Position dynamic nodes relative to the diorama.
    const place = (obj: THREE.Object3D | null, name: string): void => {
      if (!obj) return;
      const pos = DYNAMIC_POS[name];
      if (pos) {
        obj.position.set(...pos);
        this.basePositions.set(obj, obj.position.clone());
      }
    };
    place(refs.key, "telegraph-key");
    place(refs.lamp, "lamp-bulb");
    place(refs.steam, "steam");
    place(refs.stoveGlow, "stove-glow");
    place(refs.cat, "briciola");
    place(refs.viola, "viola");
    refs.valves.forEach((v, i) => place(v, `valve-glow-${i + 1}`));
    if (refs.key) {
      refs.key.rotation.x = -0.08;
      refs.key.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
    }
    this.refs = refs;
    // Emissive colours must survive glTF export even if the material had a dark base.
    if (refs.lampMat) {
      refs.lampMat.emissive.setHex(0xffd27a);
      refs.lampMat.emissiveIntensity = 2.4;
    }
    for (const mat of refs.valveMats) {
      mat.emissive.setHex(0xff9a4d);
      mat.emissiveIntensity = 1.8;
    }
    if (refs.fireMat) {
      refs.fireMat.emissive.setHex(0xff7a2e);
      refs.fireMat.emissiveIntensity = 2.2;
    }
  }

  // ---------------------------------------------------------------- fallback diorama

  private buildFallback(): THREE.Group {
    const g = new THREE.Group();
    g.name = "fallback-diorama";
    const mat = (color: number, rough = 0.85, emissive = 0x000000, ei = 0, name = ""): THREE.MeshStandardMaterial => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05, emissive, emissiveIntensity: ei });
      m.name = name;
      return m;
    };
    const wall = mat(0x3d5e73), wood = mat(0x7a5a3e), darkWood = mat(0x3a2b20), iron = mat(0x2a3036, 0.7), brass = mat(0xc9a24b, 0.32), cream = mat(0xeadfc8), red = mat(0xc8553d), blue = mat(0x16283b, 0.85);
    brass.metalness = 0.7;
    const add = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // floor / walls with a window opening
    add(new THREE.BoxGeometry(6.6, 0.12, 5), wood, 0, -0.06, 0.25);
    add(new THREE.BoxGeometry(1.05, 3.05, 0.16), wall, -2.775, 1.525, -2.25);
    add(new THREE.BoxGeometry(3.85, 3.05, 0.16), wall, 1.375, 1.525, -2.25);
    add(new THREE.BoxGeometry(1.7, 1.15, 0.16), wall, -1.4, 0.575, -2.25);
    add(new THREE.BoxGeometry(1.7, 0.5, 0.16), wall, -1.4, 2.8, -2.25);
    // window frame + sill
    add(new THREE.BoxGeometry(1.98, 0.12, 0.22), darkWood, -1.4, 2.61, -2.2);
    add(new THREE.BoxGeometry(1.98, 0.11, 0.4), darkWood, -1.4, 1.11, -2.1);
    add(new THREE.BoxGeometry(0.12, 1.5, 0.22), darkWood, -2.31, 1.85, -2.2);
    add(new THREE.BoxGeometry(0.12, 1.5, 0.22), darkWood, -0.49, 1.85, -2.2);
    add(new THREE.BoxGeometry(0.07, 1.4, 0.09), darkWood, -1.4, 1.85, -2.24);
    add(new THREE.BoxGeometry(1.7, 0.07, 0.09), darkWood, -1.4, 2.04, -2.24);
    // wainscot and side walls
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.16, 3.05, 3.05), wall, sx * 3.33, 1.525, -0.725);
      add(new THREE.BoxGeometry(0.24, 3.12, 0.24), darkWood, sx * 3.3, 1.55, 0.82);
    }
    add(new THREE.BoxGeometry(6.6, 1.0, 0.05), mat(0x9a7552), 0.6, 0.5, -2.15);
    for (const z of [-1.95, -0.85, 0.25, 1.35]) add(new THREE.BoxGeometry(6.76, 0.18, 0.2), darkWood, 0, 2.96, z);
    // rug
    add(new THREE.CylinderGeometry(1, 1, 0.022, 32), mat(0xb68a3c), 0.42, 0.01, 0.92).scale.set(1.32, 1, 0.82);
    // desk + radio
    add(new THREE.BoxGeometry(2.66, 0.085, 1.27), wood, 0.975, 0.985, -1.55);
    for (const x of [-0.24, 2.18]) for (const z of [-2.1, -0.99]) add(new THREE.BoxGeometry(0.12, 0.95, 0.12), darkWood, x, 0.48, z);
    add(new THREE.BoxGeometry(1.4, 0.74, 0.44), darkWood, 0.78, 1.4, -1.62);
    add(new THREE.BoxGeometry(1.28, 0.62, 0.045), mat(0xe1d3b5), 0.78, 1.4, -1.395);
    add(new THREE.CylinderGeometry(0.21, 0.21, 0.035, 24), cream, 0.42, 1.46, -1.36).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.215, 0.028, 8, 24), brass, 0.42, 1.46, -1.36);
    add(new THREE.CylinderGeometry(0.175, 0.175, 0.025, 24), cream, 0.42, 1.46, -1.36).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.175, 0.175, 0.025, 24), cream, 1.02, 1.5, -1.365).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.19, 0.03, 8, 24), brass, 1.02, 1.5, -1.36);
    add(new THREE.BoxGeometry(0.016, 0.145, 0.012), red, 0.982, 1.555, -1.338).rotation.z = 0.5;
    for (const x of [0.5, 0.78, 1.06]) {
      const glass = mat(0xcfe6ea, 0.1);
      glass.transparent = true;
      add(new THREE.CylinderGeometry(0.065, 0.06, 0.23, 14), glass, x, 1.94, -1.68);
      add(new THREE.CylinderGeometry(0.075, 0.085, 0.06, 14), iron, x, 1.805, -1.68);
    }
    // lamp
    add(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 16), brass, 2.02, 1.06, -1.82);
    add(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 8), brass, 2.0, 1.37, -1.67);
    add(new THREE.ConeGeometry(0.24, 0.2, 18, 1, true), mat(0x3f6b5a), 1.98, 1.68, -1.56).rotation.x = 0.35;
    // logbook + mug
    add(new THREE.BoxGeometry(0.56, 0.035, 0.32), cream, 0.95, 1.047, -1.13);
    add(new THREE.CylinderGeometry(0.085, 0.075, 0.18, 14), cream, -0.12, 1.12, -1.64);
    // stove + kettle
    add(new THREE.BoxGeometry(1, 1, 0.8), iron, 2.42, 0.65, 0.42);
    add(new THREE.BoxGeometry(1.14, 0.1, 0.94), iron, 2.42, 1.2, 0.42);
    add(new THREE.BoxGeometry(0.64, 0.58, 0.06), mat(0x3a3a3a), 2.42, 0.68, 0.83);
    add(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 12), iron, 2.68, 2.2, 0.22);
    add(new THREE.CylinderGeometry(0.21, 0.27, 0.4, 16), mat(0x9a6a45, 0.4), 2.24, 1.44, 0.44);
    add(new THREE.TorusGeometry(0.14, 0.03, 8, 16, Math.PI), iron, 2.24, 1.66, 0.44);
    // bed + blanket
    add(new THREE.BoxGeometry(1.18, 0.28, 2.02), wood, -2.66, 0.31, -1.12);
    add(new THREE.BoxGeometry(1.08, 0.19, 1.86), cream, -2.66, 0.53, -1.12);
    add(new THREE.BoxGeometry(1.12, 0.11, 1.34), red, -2.66, 0.665, -0.84);
    add(new THREE.BoxGeometry(1.24, 0.95, 0.1), wood, -2.66, 0.72, -2.12);
    add(new THREE.SphereGeometry(0.36, 16, 10), cream, -2.64, 0.68, -1.8).scale.set(1.15, 0.34, 0.72);
    // shelves
    for (const y of [2.2, 2.74]) add(new THREE.BoxGeometry(2.5, 0.065, 0.32), mat(0x8b6a48), 1.72, y, -2.05);
    for (let k = 0; k < 7; k += 1) add(new THREE.BoxGeometry(0.09, 0.28, 0.22), [red, blue, mat(0x4c6c4e), mat(0xb68a3c)][k % 4], 0.66 + k * 0.1, 2.37, -2.02);
    // valigia
    add(new THREE.BoxGeometry(0.82, 0.44, 0.3), mat(0x9a4b32), -2.78, 0.24, 0.42);
    // dynamic props in fallback
    const key = new THREE.Group();
    key.name = "telegraph-key";
    add(new THREE.BoxGeometry(0.09, 0.05, 0.42), brass, 0, 0.02, 0.1, key);
    add(new THREE.CylinderGeometry(0.065, 0.06, 0.055, 14), mat(0x2a3036, 0.4), 0, 0.075, 0.32, key);
    add(new THREE.BoxGeometry(0.48, 0.055, 0.36), darkWood, 1.88, 1.058, -1.2);
    g.add(key);

    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), mat(0xffd27a, 0.35, 0xffd27a, 2.4, "lamp_glow"));
    lampBulb.name = "lamp-bulb";
    g.add(lampBulb);

    for (let i = 0; i < 3; i += 1) {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.15, 10), mat(0xff9a4d, 0.35, 0xff9a4d, 2.0, "valve_glow"));
      v.name = `valve-glow-${i + 1}`;
      g.add(v);
    }
    const steam = new THREE.Group();
    steam.name = "steam";
    const steamMat = mat(0xf4f7f8, 0.9);
    steamMat.transparent = true;
    steamMat.opacity = 0.3;
    for (let i = 0; i < 3; i += 1) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.1 + i * 0.04, 10, 8), steamMat);
      s.position.set(i === 1 ? -0.06 : 0.05, i * 0.18, 0);
      steam.add(s);
    }
    g.add(steam);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.03), mat(0xff7a2e, 0.4, 0xff7a2e, 2.2, "fire_glow"));
    glow.name = "stove-glow";
    g.add(glow);
    for (let k = 0; k < 3; k += 1) add(new THREE.BoxGeometry(0.025, 0.28, 0.035), iron, 2.42 + (k - 1) * 0.09, 0.68, 0.9);

    // Briciola
    const cat = new THREE.Group();
    cat.name = "briciola";
    const fur = mat(0xd98a4a), catCream = mat(0xf4e5ca);
    add(new THREE.SphereGeometry(0.27, 16, 10), fur, 0, 0.23, -0.04, cat).scale.set(1.26, 0.82, 1.06);
    add(new THREE.SphereGeometry(0.2, 14, 10), fur, 0, 0.37, 0.25, cat);
    for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.08, 0.16, 8), fur, sx * 0.115, 0.54, 0.23, cat);
    add(new THREE.SphereGeometry(0.11, 12, 8), catCream, 0, 0.31, 0.36, cat).scale.set(1.15, 0.7, 0.7);
    add(new THREE.SphereGeometry(0.03, 8, 6), mat(0xe7a09a), 0, 0.35, 0.45, cat);
    g.add(cat);

    // Viola (chibi figure)
    const viola = new THREE.Group();
    viola.name = "viola";
    const skin = mat(0xe8c6a6), hair = mat(0x2a1b16), wool = mat(0xc8553d), pants = mat(0x263a52), mustard = mat(0xd9a441);
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.22, 0.12, 0.36), darkWood, sx * 0.14, 0.07, 0.045, viola);
      add(new THREE.CylinderGeometry(0.08, 0.09, 0.45, 10), pants, sx * 0.13, 0.36, 0, viola);
      add(new THREE.CylinderGeometry(0.095, 0.1, 0.5, 10), wool, sx * 0.36, 0.72, 0.08, viola).rotation.z = sx * -0.35;
      add(new THREE.SphereGeometry(0.08, 10, 8), skin, sx * 0.4, 0.49, 0.2, viola);
    }
    add(new THREE.CylinderGeometry(0.3, 0.35, 0.52, 14), wool, 0, 0.74, 0, viola);
    add(new THREE.TorusGeometry(0.19, 0.07, 8, 16), cream, 0, 1.02, 0.01, viola).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.275, 18, 14), skin, 0, 1.31, 0.02, viola).scale.z = 0.9;
    add(new THREE.SphereGeometry(0.288, 18, 12), hair, 0, 1.365, -0.035, viola).scale.set(1, 0.95, 0.94);
    for (const sx of [-1, 1]) {
      add(new THREE.SphereGeometry(0.06, 12, 9), cream, sx * 0.1, 1.33, 0.225, viola).scale.set(0.9, 1.05, 0.45);
      add(new THREE.SphereGeometry(0.04, 10, 8), mat(0x2e211b), sx * 0.1, 1.325, 0.255, viola).scale.z = 0.4;
      add(new THREE.SphereGeometry(0.05, 10, 8), mat(0xe7a09a), sx * 0.17, 1.25, 0.2, viola).scale.z = 0.28;
      add(new THREE.SphereGeometry(0.075, 10, 8), hair, sx * 0.27, 1.08, 0.0, viola).scale.set(0.8, 1.25, 0.85);
    }
    add(new THREE.SphereGeometry(0.09, 10, 8), skin, 0, 1.28, 0.27, viola);
    add(new THREE.SphereGeometry(0.29, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mustard, 0, 1.45, -0.03, viola);
    add(new THREE.TorusGeometry(0.28, 0.05, 8, 20), cream, 0, 1.46, -0.03, viola).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.09, 10, 8), cream, 0, 1.8, -0.03, viola);
    g.add(viola);
    return g;
  }

  // ---------------------------------------------------------------- public controls

  setAttract(attract: boolean): void {
    this.attract = attract;
    if (attract) this.focus = "overview";
  }

  setMood(mood: WorldMood): void {
    this.moodConfig = MOODS[mood];
    document.documentElement.dataset.puntoLineaMood = mood;
    this.applyMood();
  }

  private applyMood(): void {
    const m = this.moodConfig;
    this.scene.background = new THREE.Color(m.bg);
    this.hemi.color.setHex(m.hemiSky);
    this.hemi.groundColor.setHex(m.hemiGround);
    this.hemi.intensity = m.hemiIntensity;
    this.moon.color.setHex(m.moonColor);
    this.moon.intensity = m.moonIntensity;
    this.lampLight.intensity = m.lampIntensity;
    this.stoveLight.intensity = m.stoveIntensity;
    this.windowLight.intensity = m.windowIntensity;
    if (this.renderer) this.renderer.toneMappingExposure = m.exposure;
    this.snowCount = m.snowCount;
    this.snowSpeed = m.snowSpeed;
    this.snowDrift = m.snowDrift;
    (this.snow.geometry as THREE.BufferGeometry).setDrawRange(0, this.snowCount);
    this.loadWindow(m.backdrop);
  }

  private loadWindow(file: string): void {
    const small = typeof window !== "undefined" && (window.innerWidth <= 900 || (window.matchMedia?.("(pointer: coarse)").matches ?? false));
    const resolved = small ? file.replace(".webp", "-sm.webp") : file;
    const url = `${import.meta.env.BASE_URL}art/${resolved}`;
    if (url === this.windowUrl) return;
    this.windowUrl = url;
    const token = ++this.windowToken;
    this.textureLoader.load(
      url,
      (tex) => {
        if (token !== this.windowToken || this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        this.windowTex?.dispose();
        this.windowTex = tex;
        this.windowMat.map = tex;
        this.windowMat.color.setHex(0xffffff);
        this.windowMat.needsUpdate = true;
      },
      undefined,
      () => {
        if (token !== this.windowToken) return;
        if (small) {
          // Mobile variant missing: fall back to the full-size vista.
          this.windowUrl = "";
          this.windowUrl = `${import.meta.env.BASE_URL}art/${file}`;
          this.textureLoader.load(this.windowUrl, (tex) => {
            if (token !== this.windowToken || this.disposed) return;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            this.windowTex?.dispose();
            this.windowTex = tex;
            this.windowMat.map = tex;
            this.windowMat.color.setHex(0xffffff);
            this.windowMat.needsUpdate = true;
          });
          return;
        }
        this.windowMat.map = null;
        this.windowMat.color.setHex(0x1f3554);
        this.windowMat.needsUpdate = true;
      }
    );
  }

  setFocus(focus: FocusTarget): void {
    this.focus = focus;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  /** Lamp/valve response for Morse listening and transmission. */
  setSignal(active: boolean, element: "." | "-" = "."): void {
    this.signalActive = active;
    this.signalElement = element;
    if (active) this.signalBoost = element === "-" ? 1.1 : 0.85;
  }

  setKeyDown(down: boolean): void {
    this.keyDown = down;
    if (down) this.signalBoost = Math.max(this.signalBoost, 0.55);
  }

  triggerLightning(): void {
    this.flash = 1;
  }

  /** Called when the user taps the telegraph key outside audio events. */
  tapKeyFlash(): void {
    this.signalBoost = 0.7;
  }
  /**
   * Friendly diorama touches: pet Briciola, tune the radio, stoke the stove
   * or brush snow against the window. Each triggers a short visual pulse and
   * moves the camera to that corner of the room.
   */
  interact(target: "cat" | "radio" | "stove" | "window"): void {
    if (target === "cat") {
      this.catPulse = 1;
      this.setFocus("cat");
    } else if (target === "radio") {
      this.radioPulse = 1;
      this.setFocus("radio");
    } else if (target === "stove") {
      this.steamPulse = 1;
      this.setFocus("stove");
    } else {
      this.windowPulse = 1;
      this.setFocus("window");
    }
  }


  // ---------------------------------------------------------------- loop

  private loop = (): void => {
    if (this.disposed || this.contextLost || !this.renderer) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    if (now - this.lastTime < this.minFrameMs) return; // ~30 fps (or ~5 fps on software WebGL)
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number): void {
    const t = this.elapsed;
    const m = this.moodConfig;
    const motion = !this.reducedMotion;
    this.catPulse *= Math.exp(-dt * 2.6);
    this.steamPulse *= Math.exp(-dt * 1.6);
    this.radioPulse *= Math.exp(-dt * 2.2);
    this.windowPulse *= Math.exp(-dt * 1.8);

    // Camera follows focus preset + gentle pointer parallax / attract drift.
    const preset = FOCUS[this.focus];
    const damp = 1 - Math.exp(-dt * (this.attract ? 1.1 : 2.6));
    const targetX = this.pointer.x;
    const targetY = this.pointer.y;
    this.pointerDamp.x += (targetX - this.pointerDamp.x) * (1 - Math.exp(-dt * 3));
    this.pointerDamp.y += (targetY - this.pointerDamp.y) * (1 - Math.exp(-dt * 3));
    const px = motion ? -this.pointerDamp.x * 0.26 : 0;
    const py = motion ? this.pointerDamp.y * 0.14 : 0;
    const driftX = this.attract && motion ? Math.sin(t * 0.11) * 0.35 : 0;
    const driftY = this.attract && motion ? Math.sin(t * 0.17) * 0.1 : 0;
    this.camPos.lerp(new THREE.Vector3(preset.pos[0] + px + driftX, preset.pos[1] + py + driftY, preset.pos[2]), damp);
    this.camTarget.lerp(new THREE.Vector3(preset.target[0], preset.target[1], preset.target[2]), damp);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Snow inside the window opening.
    if (motion || this.snowCount < 60) {
      const pos = this.snowPositions;
      const speed = this.reducedMotion ? 0.06 : this.snowSpeed;
      for (let i = 0; i < this.snowCount; i += 1) {
        const seed = this.snowSeeds[i];
        pos[i * 3 + 1] -= dt * (0.12 + speed * (0.45 + seed * 0.8));
        pos[i * 3] += dt * (this.snowDrift * (0.5 + seed) + (motion ? Math.sin(t * 1.3 + seed * 20) * 0.02 : 0));
        pos[i * 3 + 2] += dt * this.snowDrift * 0.16 * (seed - 0.5);
        if (pos[i * 3 + 1] < 1.17) {
          pos[i * 3 + 1] = 2.53;
          pos[i * 3] = -2.24 + Math.random() * 1.66;
        }
        if (pos[i * 3] > -0.56) pos[i * 3] = -2.24;
        if (pos[i * 3 + 2] > -2.0) pos[i * 3 + 2] = -2.0;
      }
      (this.snow.geometry as THREE.BufferGeometry).attributes.position.needsUpdate = true;
    }

    // Signal lamp / valves.
    this.signalBoost *= Math.exp(-dt * (this.signalActive ? 0 : 14));
    const pulse = this.signalActive ? (this.signalElement === "-" ? 1.35 : 1.05) + Math.sin(t * 35) * 0.12 : 0;
    const lampLevel = (this.signalActive ? pulse : 0.72 + Math.sin(t * 1.7) * 0.07) + this.signalBoost * 0.7;
    if (this.refs.lampMat) this.refs.lampMat.emissiveIntensity = 1.6 + lampLevel * 1.5;
    this.lampLight.intensity = m.lampIntensity * (0.78 + lampLevel * 0.28);
    if (this.refs.lamp) {
      this.refs.lamp.scale.setScalar(1 + lampLevel * 0.07);
    }
    for (const mat of this.refs.valveMats) {
      mat.emissiveIntensity = 1.25 + (this.signalActive ? 1.7 + Math.sin(t * 30) * 0.25 : 0.55 + Math.sin(t * 2.1) * 0.22) + this.signalBoost + this.radioPulse * 1.8;
    }
    this.refs.valves.forEach((v, i) => {
      const base = this.basePositions.get(v);
      if (!base) return;
      const s = (1 + (this.signalActive ? 0.06 + Math.sin(t * 28 + i) * 0.03 : Math.sin(t * 1.9 + i * 1.7) * 0.02)) * (1 + this.radioPulse * 0.08);
      v.scale.setScalar(s);
    });

    // Telegraph key lever.
    const swingTarget = this.keyDown ? 0.2 : -0.08;
    this.keySwing += (swingTarget - this.keySwing) * (1 - Math.exp(-dt * 34));
    if (this.refs.key) this.refs.key.rotation.x = this.keySwing;

    // Stove fire.
    const chatter = Math.sin(t * 5.2) * 0.12 + Math.sin(t * 9.7) * 0.06;
    if (this.refs.fireMat) this.refs.fireMat.emissiveIntensity = 1.8 + chatter + (m.storm ? 0.25 : 0) + this.steamPulse * 1.2;
    this.stoveLight.intensity = m.stoveIntensity * (0.86 + chatter * 0.35 + this.steamPulse * 0.25);

    // Steam rises and curls lazily.
    if (this.refs.steam) {
      const base = this.basePositions.get(this.refs.steam)!;
      const rise = (this.reducedMotion ? 0 : Math.sin(t * 0.9) * 0.035) + this.steamPulse * 0.22;
      this.refs.steam.position.set(base.x + (this.reducedMotion ? 0 : Math.sin(t * 0.6) * 0.025), base.y + rise, base.z);
      this.refs.steam.rotation.y = t * 0.35;
      const s = (1 + Math.sin(t * 0.8) * 0.05) * (1 + this.steamPulse * 0.65);
      this.refs.steam.scale.set(s, (1 + Math.sin(t * 1.1) * 0.08) * (1 + this.steamPulse * 0.5), s);
    }

    // Briciola breathes and Viola sways slightly.
    if (this.refs.cat) {
      const base = this.basePositions.get(this.refs.cat)!;
      const breath = (this.reducedMotion ? 1 : 1 + Math.sin(t * 1.7) * 0.024) * (1 + this.catPulse * 0.16);
      this.refs.cat.scale.set(1 + this.catPulse * 0.08, breath, 1 + this.catPulse * 0.08);
      this.refs.cat.rotation.z = (this.reducedMotion ? 0 : Math.sin(t * 0.6) * 0.015) + this.catPulse * 0.08;
      this.refs.cat.position.y = base.y + this.catPulse * 0.05;
    }
    if (this.refs.viola) {
      const base = this.basePositions.get(this.refs.viola)!;
      this.refs.viola.position.y = base.y + (this.reducedMotion ? 0 : Math.sin(t * 1.4) * 0.012);
      this.refs.viola.rotation.y = this.reducedMotion ? 0 : Math.sin(t * 0.45) * 0.025;
    }

    // Friendly window touch: snow glints and a cold breath lights the pane.
    const snowMat = this.snow.material as THREE.PointsMaterial;
    snowMat.opacity = Math.min(1, 0.88 + this.windowPulse * 0.12);
    if (this.windowPulse > 0.01) {
      this.windowLight.intensity += this.windowPulse * 9;
      this.snow.rotation.z = Math.sin(t * 2) * this.windowPulse * 0.02;
    }

    // Storm lightning flashes.
    if (m.storm && motion) {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.flash = 1;
        this.nextLightning = 5 + Math.random() * 7;
      }
    }
    if (this.flash > 0.001) {
      this.flash *= Math.exp(-dt * 6.5);
      this.windowLight.intensity = m.windowIntensity + this.flash * 24;
      this.hemi.intensity = m.hemiIntensity + this.flash * 1.15;
      if (this.windowMat.map) this.windowMat.color.setRGB(1 + this.flash * 1.4, 1 + this.flash * 1.4, 1 + this.flash * 1.6);
    } else {
      this.windowLight.intensity = m.windowIntensity;
      this.windowMat.color.setHex(0xffffff);
    }
  }

  /** Minutes of listening time saved for the HUD timer (called by app). */
  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.windowTex?.dispose();
    this.windowMat.dispose();
    (this.snow.geometry as THREE.BufferGeometry).dispose();
    this.renderer?.dispose();
    this.renderer = null;
  }
}
