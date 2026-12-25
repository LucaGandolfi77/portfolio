import * as THREE from "three";
import type { Chapter, CharacterId, Hotspot } from "../data/types";
import { createCharacter, type CharacterRig } from "./characters";
import { applyEnvironment, disposeEnvironment } from "./environment";
import { CinematicPost } from "./post";
import {
  collectHardwareInfo,
  maxPixelRatio,
  resolveProfile,
  type QualityProfile
} from "./quality";
import {
  DustMotes,
  Rain,
  Smoke,
  createBench,
  createBicycle,
  createBoothWindow,
  createChurchTower,
  createCinemaFacade,
  createCrate,
  createDeskLamp,
  createDistantHouses,
  createFilmReel,
  createFountain,
  createMarqueeSign,
  createPiano,
  createPlaneTree,
  createPosterBoard,
  createProjector,
  createProjectionScreen,
  createProjectorBeam,
  createReelCabinet,
  createScreenFrame,
  createSeatRow,
  createStreetLamp,
  createTicketBooth,
  createWallClock
} from "./props";
import { kitProp } from "./kit";
import { createFilmGrainTexture, type FilmGrainTexture, type FilmMode } from "./filmTexture";
import { ClockTexture } from "./clockTexture";
import { DAWN_DURATION_SECONDS, reelMinutes } from "../data/timeline";

export interface WorldCallbacks {
  onNearby?: (hotspot: Hotspot | null) => void;
  onReady?: () => void;
  /** WebGL context perso (tipico su iOS sotto pressione di memoria). */
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

interface ObstacleCircle {
  kind: "circle";
  x: number;
  z: number;
  r: number;
}
interface ObstacleRect {
  kind: "rect";
  x: number;
  z: number;
  w: number;
  d: number;
}

type Obstacle = ObstacleCircle | ObstacleRect;

const PLAYER_SPEED = 3.8;
const CAMERA_DISTANCE = 7.0;
const CAMERA_HEIGHT = 4.1;
/* Alba del rullo finale: la luce fredda della sala lascia spazio al mattino. */
const DAWN_SKY = new THREE.Color(0x5c3d58);
const DAWN_FOG = new THREE.Color(0x4a2e3e);
const DAWN_HEMI = new THREE.Color(0xffd2a0);
const DAWN_AMBIENT = new THREE.Color(0xffc890);
const DAWN_KEY = new THREE.Color(0xffc98a);

function disposeGroup(group: THREE.Object3D): void {
  group.traverse((child) => {
    if (child instanceof THREE.Points) {
      child.geometry.dispose();
      const material = child.material as THREE.Material;
      material.dispose();
      return;
    }
    if (child instanceof THREE.Mesh) {
      // I clone del kit Blender condividono geometrie/materiali col template
      // GLB (vedi kit.ts): si dispone solo dei materiali ritinteggiati propri.
      if (child.userData.auroraKitShared) {
        const shared = child.material;
        const owned = (Array.isArray(shared) ? shared : [shared]).filter(
          (entry) => entry.userData.auroraKitOwned
        );
        owned.forEach((entry) => entry.dispose());
        return;
      }
      child.geometry.dispose();
      const material = child.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material.dispose();
    }
  });
  group.clear();
}

/** Crea e collega un materiale emissivo che pulsa (insegne, lampade, candele). */
function markGlow(group: THREE.Object3D): void {
  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (
        material instanceof THREE.MeshStandardMaterial &&
        material.emissiveIntensity >= 0.9 &&
        !material.userData.flicker
      ) {
        material.userData.flicker = true;
        material.userData.base = material.emissiveIntensity;
        material.userData.phase = Math.random() * Math.PI * 2;
      }
    }
  });
}

function collectGlow(root: THREE.Object3D, out: THREE.MeshStandardMaterial[]): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (material instanceof THREE.MeshStandardMaterial && material.userData.flicker && !out.includes(material)) {
        out.push(material);
      }
    }
  });
}

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: WorldCallbacks;
  private worldGroup = new THREE.Group();
  private lightGroup = new THREE.Group();
  private markerGroup = new THREE.Group();
  private readonly player: CharacterRig;
  private actors = new Map<CharacterId, CharacterRig>();
  private markers = new Map<string, THREE.Group>();
  private hotspots: Hotspot[] = [];
  private nearby: Hotspot | null = null;
  private chapter: Chapter | null = null;
  private rain: Rain | null = null;
  private rainOutside: Rain | null = null;
  private dust: DustMotes | null = null;
  private smoke: Smoke[] = [];
  private screenMaterial: THREE.MeshStandardMaterial | null = null;
  private screenBase = 0.4;
  private glowMaterials: THREE.MeshStandardMaterial[] = [];
  private extraLights: THREE.Light[] = [];
  private audience: Array<{ head: THREE.Object3D; phase: number }> = [];
  private obstacles: Obstacle[] = [];
  private keys = new Set<string>();
  private joystick = { x: 0, z: 0 };
  private yaw = 0;
  private cameraFocus: { position: THREE.Vector3; look: THREE.Vector3 } | null = null;
  private cameraPosition = new THREE.Vector3(0, CAMERA_HEIGHT, CAMERA_DISTANCE);
  private cameraLook = new THREE.Vector3(0, 1.2, 0);
  private inputEnabled = true;
  private dragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private touchPoints = new Map<number, { x: number; y: number }>();
  private primaryTouch: number | null = null;
  private pinchDistance: number | null = null;
  private calmLights = false;
  private time = 0;
  private disposed = false;
  private moving = false;
  private readonly profile: QualityProfile;
  private readonly reducedMotion: boolean;
  private post: CinematicPost | null = null;
  /* Qualità adattiva: pixel ratio ridotto a gradini se gli FPS calano. */
  private basePixelRatio = 1;
  private pixelRatioScale = 1;
  private perfTime = 0;
  private perfFrames = 0;
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;
  private groundMaterial: THREE.MeshStandardMaterial | null = null;
  private groundTint = 0x6b6d72;
  private groundKind: "wood" | "carpet" | "cobble" = "cobble";
  private groundDetail: THREE.Texture | null = null;
  private groundNormal: THREE.Texture | null = null;
  private groundRough: THREE.Texture | null = null;
  private groundRequestedKind: string | null = null;
  private floorTextures = new Map<string, THREE.Texture>();
  private stageMaterial: THREE.MeshStandardMaterial | null = null;
  private stageTextureMap: THREE.Texture | null = null;
  private stageTextureNormal: THREE.Texture | null = null;
  private stageRequested = false;
  private decalTextures = new Map<string, THREE.Texture>();
  private filmTexture: FilmGrainTexture | null = null;
  private filmMode: FilmMode = "warm";
  /* Tempo della notte: orologio animato e alba del rullo finale. */
  private clockTexture: ClockTexture | null = null;
  private chapterTime = 0;
  private hemiLight: THREE.HemisphereLight | null = null;
  private ambientLight: THREE.AmbientLight | null = null;
  private baseHemiIntensity = 0.72;
  private baseAmbientIntensity = 0.34;
  private dawnKey: THREE.DirectionalLight | null = null;
  private baseSky = new THREE.Color();
  private baseFog = new THREE.Color();
  private baseHemi = new THREE.Color();
  private baseAmbient = new THREE.Color();
  private lastDawn = -1;
  /* Photo mode: camera libera, nessun movimento del personaggio. */
  private photoMode = false;
  private cameraDistance = CAMERA_DISTANCE;
  private cameraHeight = CAMERA_HEIGHT;
  private cameraPitch = 0;
  /* Regia: push-in d'apertura, micro-handheld, colpo di FOV sul riavvolgimento. */
  private introZoom = 0;
  private fovPunch = 0;
  /* Temporale del rullo IV. */
  private lightningTimer = 2.5;
  private lightningPower = 0;
  private lightningLight: THREE.PointLight | null = null;
  private stormy = false;

  constructor(canvas: HTMLCanvasElement, callbacks: WorldCallbacks = {}, profile?: QualityProfile) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    // Profilo qualità: automatico dall'hardware (iPhone/iPad/Android → media,
    // desktop → alta, WebGL software → bassa) oppure scelto dal menu.
    const hardware = collectHardwareInfo();
    this.profile = profile ?? resolveProfile("auto", hardware);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.auroraQuality = this.profile.tier;
      document.documentElement.dataset.auroraPerf = "full";
    }
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.profile.antialias,
      powerPreference: this.profile.tier === "high" ? "high-performance" : "default"
    });
    this.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    this.renderer.shadowMap.enabled = this.profile.shadows !== "none";
    this.renderer.shadowMap.type =
      this.profile.shadows === "soft" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 140);
    // Bloom/GTAO solo dove il profilo lo prevede (desktop con GPU reale:
    // mobile, low-power e WebGL software restano sul render diretto).
    if (this.profile.post) {
      try {
        this.post = new CinematicPost(this.renderer, this.scene, this.camera);
      } catch {
        this.post = null;
      }
    }
    this.player = createCharacter("ada");
    this.player.setPosition(0, 4.5);
    this.scene.add(this.player.group);
    this.scene.add(this.worldGroup, this.lightGroup, this.markerGroup);
    this.bindInput();
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("orientationchange", this.resize);
    window.visualViewport?.addEventListener("resize", this.resize);
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
    }
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored);
  }

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.contextLost) return;
    this.contextLost = true;
    this.dragging = false;
    this.keys.clear();
    this.callbacks.onContextLost?.();
  };

  private onContextRestored = (): void => {
    if (!this.contextLost) return;
    this.contextLost = false;
    // Le risorse GL sono andate perse: si ricostruisce il rullo corrente
    // (geometrie, materiali, environment map) mantenendo posizione e stato.
    disposeEnvironment(this.scene);
    this.renderer.shadowMap.needsUpdate = true;
    if (this.chapter) this.loadChapter(this.chapter, this.hotspots);
    this.callbacks.onContextRestored?.();
  };

  private updatePixelRatio(): void {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.basePixelRatio = maxPixelRatio(this.profile, window.devicePixelRatio || 1, width, height);
    const ratio = Math.max(1, this.basePixelRatio * this.pixelRatioScale);
    this.renderer.setPixelRatio(ratio);
    this.post?.setPixelRatio(ratio);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.auroraResolution = ratio.toFixed(2);
    }
  }

  /** Degrado adattivo: se la media frame resta sotto ~30 fps si riduce il
   *  pixel ratio a gradini fino a 1.0 (una sola direzione, niente oscillazioni). */
  private adaptQuality(dt: number): void {
    if (dt <= 0) return;
    this.perfTime += dt;
    this.perfFrames += 1;
    if (this.perfFrames < 60 && this.perfTime < 2.5) return;
    const average = this.perfTime / this.perfFrames;
    this.perfTime = 0;
    this.perfFrames = 0;
    if (average < 1 / 30) return;
    const current = Math.max(1, this.basePixelRatio * this.pixelRatioScale);
    if (current <= 1.03) return;
    this.pixelRatioScale = Math.max(1 / Math.max(1, this.basePixelRatio), this.pixelRatioScale * 0.85);
    if (typeof document !== "undefined") document.documentElement.dataset.auroraPerf = "scaled";
    this.resize();
  }

  private bindInput(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.inputEnabled) return;
    this.keys.add(event.key.toLowerCase());
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(event.key.toLowerCase())) {
      event.preventDefault();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private touchSpread(): number {
    const points = [...this.touchPoints.values()];
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (!this.inputEnabled) return;
    if (event.pointerType === "touch") {
      // Trascinamento touch sulla scena: un dito orbita la camera, due dita
      // fanno pinch-zoom in photo mode. Il joystick è un elemento DOM sopra
      // il canvas e non fa arrivare qui i suoi eventi.
      this.touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.primaryTouch === null) {
        this.primaryTouch = event.pointerId;
        this.dragging = true;
        this.lastDragX = event.clientX;
        this.lastDragY = event.clientY;
      } else if (this.photoMode && this.touchPoints.size >= 2) {
        this.pinchDistance = this.touchSpread();
      }
      return;
    }
    this.dragging = true;
    this.lastDragX = event.clientX;
    this.lastDragY = event.clientY;
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === "touch") {
      const point = this.touchPoints.get(event.pointerId);
      if (!point) return;
      point.x = event.clientX;
      point.y = event.clientY;
      if (this.photoMode && this.touchPoints.size >= 2) {
        const spread = this.touchSpread();
        if (this.pinchDistance && spread > 0) {
          this.cameraDistance = Math.max(2, Math.min(18, this.cameraDistance * (this.pinchDistance / spread)));
        }
        this.pinchDistance = spread;
        return;
      }
      if (event.pointerId !== this.primaryTouch || !this.dragging) return;
      const dx = event.clientX - this.lastDragX;
      const dy = event.clientY - this.lastDragY;
      this.lastDragX = event.clientX;
      this.lastDragY = event.clientY;
      this.yaw -= dx * 0.007;
      if (this.photoMode) {
        this.cameraPitch = Math.max(-0.5, Math.min(0.6, this.cameraPitch + dy * 0.004));
      }
      return;
    }
    if (!this.dragging) return;
    const dx = event.clientX - this.lastDragX;
    this.lastDragX = event.clientX;
    this.yaw -= dx * 0.006;
    if (this.photoMode) {
      this.cameraPitch = Math.max(-0.5, Math.min(0.6, this.cameraPitch + event.movementY * 0.004));
    }
  };

  private onPointerUp = (event?: PointerEvent): void => {
    if (event?.pointerType === "touch") {
      this.touchPoints.delete(event.pointerId);
      if (this.primaryTouch === event.pointerId) {
        this.primaryTouch = null;
        this.dragging = false;
      }
      if (this.touchPoints.size < 2) this.pinchDistance = null;
      return;
    }
    this.dragging = false;
  };

  private onWheel = (event: WheelEvent): void => {
    if (!this.photoMode) return;
    event.preventDefault();
    this.cameraDistance = Math.max(2, Math.min(18, this.cameraDistance + event.deltaY * 0.01));
  };

  private resize = (): void => {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.updatePixelRatio();
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.post?.setSize(width, height);
  };

  /** Azzera input in sospeso (blur finestra, cambio app su iOS, contesto perso). */
  clearInput(): void {
    this.keys.clear();
    this.dragging = false;
    this.touchPoints.clear();
    this.primaryTouch = null;
    this.pinchDistance = null;
    this.joystick.x = 0;
    this.joystick.z = 0;
  }

  /** Attenua flicker di neon, lampade, schermo e lampi (opzione accessibilità). */
  setCalmLights(enabled: boolean): void {
    this.calmLights = enabled;
    this.stormy = !this.reducedMotion && !enabled && this.chapter?.id === "brucia";
    if (enabled && this.lightningLight) {
      this.lightningPower = 0;
      this.lightningLight.intensity = 0;
    }
  }

  loadChapter(chapter: Chapter, hotspots: Hotspot[]): void {
    this.chapter = chapter;
    this.hotspots = hotspots;
    this.nearby = null;
    this.cameraFocus = null;
    this.inputEnabled = true;
    this.cameraPosition.set(0, CAMERA_HEIGHT, CAMERA_DISTANCE);
    this.cameraLook.set(0, 1.2, 0);
    this.yaw = 0;
    if (this.pixelRatioScale !== 1 || this.perfFrames > 0) {
      this.pixelRatioScale = 1;
      this.perfTime = 0;
      this.perfFrames = 0;
      this.resize();
    }

    disposeGroup(this.worldGroup);
    disposeGroup(this.lightGroup);
    disposeGroup(this.markerGroup);
    this.actors.forEach((rig) => rig.dispose());
    this.actors.clear();
    this.markers.clear();
    this.scene.remove(this.worldGroup, this.lightGroup, this.markerGroup);
    this.worldGroup = new THREE.Group();
    this.lightGroup = new THREE.Group();
    this.markerGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.lightGroup, this.markerGroup);

    this.rain?.dispose();
    this.rainOutside?.dispose();
    this.rain = null;
    this.rainOutside = null;
    this.dust?.dispose();
    this.dust = null;
    this.smoke.forEach((entry) => entry.dispose());
    this.smoke = [];
    this.screenMaterial = null;
    this.filmTexture?.dispose();
    this.filmTexture = createFilmGrainTexture();
    this.filmMode = chapter.id === "brucia" ? "flicker" : chapter.id === "luce" ? "final" : "warm";
    this.glowMaterials = [];
    this.extraLights = [];
    this.audience = [];
    this.lightningLight = null;
    this.stormy = false;
    this.lightningPower = 0;
    this.obstacles = [];
    this.chapterTime = 0;
    this.lastDawn = -1;
    this.hemiLight = null;
    this.ambientLight = null;
    this.dawnKey = null;
    if (!this.clockTexture) this.clockTexture = new ClockTexture();
    this.clockTexture.setMinutes(reelMinutes(chapter.id, 0));

    this.scene.background = new THREE.Color(chapter.palette.sky);
    const interior = chapter.scene.kind !== "piazza";
    this.scene.fog = new THREE.Fog(chapter.palette.fog, interior ? 32 : 24, interior ? 96 : 78);
    this.renderer.toneMappingExposure = chapter.id === "luce" ? 1.1 : chapter.id === "brucia" ? 1.02 : 1.02;
    if (!interior) {
      this.worldGroup.add(createSkyDomeScene(chapter.palette.sky, chapter.palette.fog));
    }
    this.buildLighting(chapter);
    this.baseSky.setHex(chapter.palette.sky);
    this.baseFog.setHex(chapter.palette.fog);
    this.baseHemi.setHex(chapter.palette.sky);
    this.baseAmbient.setHex(chapter.palette.ambient);
    // Environment map secondo il profilo (assente nel livello Bassa).
    if (this.profile.environment) {
      applyEnvironment(this.renderer, this.scene, chapter.id, this.profile.envResolution);
    }
    this.buildBase(chapter);
    this.buildChapterScene(chapter);
    markGlow(this.worldGroup);
    collectGlow(this.worldGroup, this.glowMaterials);
    this.buildAtmosphere(chapter);
    this.buildActors(chapter);
    this.setHotspots(hotspots);

    const spawn = chapter.spawn;
    this.player.setPosition(spawn[0], spawn[1]);
    this.player.setRotation(Math.PI);
    this.introZoom = this.reducedMotion ? 0 : 1;
    this.updateCamera(0.2, true);
    this.callbacks.onReady?.();
  }

  setHotspots(hotspots: Hotspot[]): void {
    this.hotspots = hotspots;
    disposeGroup(this.markerGroup);
    this.markers.clear();
    hotspots.forEach((hotspot) => this.markers.set(hotspot.id, this.createMarker(hotspot)));
  }

  private buildLighting(chapter: Chapter): void {
    const scene = chapter.scene;
    const interior = scene.kind !== "piazza";
    const hemi = new THREE.HemisphereLight(
      chapter.palette.sky,
      chapter.palette.ground,
      interior ? 0.72 : 0.92
    );
    this.hemiLight = hemi;
    this.baseHemiIntensity = interior ? 0.72 : 0.92;
    this.lightGroup.add(hemi);
    const ambient = new THREE.AmbientLight(chapter.palette.ambient, interior ? 0.34 : 0.3);
    this.ambientLight = ambient;
    this.baseAmbientIntensity = interior ? 0.34 : 0.3;
    this.lightGroup.add(ambient);

    if (chapter.id === "cabina") {
      const key = new THREE.DirectionalLight(0xffc27a, 1.15);
      key.position.set(5, 9, 8);
      key.castShadow = this.profile.shadows !== "none";
      key.shadow.mapSize.setScalar(this.profile.shadowMapSize);
      key.shadow.camera.left = -12;
      key.shadow.camera.right = 12;
      key.shadow.camera.top = 12;
      key.shadow.camera.bottom = -12;
      key.shadow.camera.far = 40;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      this.lightGroup.add(key);
      const fill = new THREE.DirectionalLight(0x5e7fb0, 0.42);
      fill.position.set(-8, 6, 7);
      this.lightGroup.add(fill);
    } else if (chapter.id === "paese") {
      const sun = new THREE.DirectionalLight(0xffb27a, 1.35);
      sun.position.set(-9, 7, 8);
      sun.castShadow = this.profile.shadows !== "none";
      sun.shadow.mapSize.setScalar(this.profile.shadowMapSize);
      sun.shadow.camera.left = -18;
      sun.shadow.camera.right = 18;
      sun.shadow.camera.top = 18;
      sun.shadow.camera.bottom = -18;
      sun.shadow.camera.far = 60;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.02;
      this.lightGroup.add(sun);
      const fill = new THREE.DirectionalLight(0x7fa6e0, 0.55);
      fill.position.set(8, 9, -6);
      this.lightGroup.add(fill);
    } else if (chapter.id === "biglietto") {
      const key = new THREE.DirectionalLight(0xffc98a, 1.18);
      key.position.set(2, 10, 7);
      key.castShadow = this.profile.shadows !== "none";
      key.shadow.mapSize.setScalar(this.profile.shadowMapSize);
      key.shadow.camera.left = -14;
      key.shadow.camera.right = 14;
      key.shadow.camera.top = 14;
      key.shadow.camera.bottom = -14;
      key.shadow.camera.far = 46;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      this.lightGroup.add(key);
      const fill = new THREE.DirectionalLight(0x6a78b0, 0.36);
      fill.position.set(-8, 7, 6);
      this.lightGroup.add(fill);
    } else if (chapter.id === "brucia") {
      const key = new THREE.DirectionalLight(0x9fb4dc, 1.05);
      key.position.set(4, 10, 8);
      key.castShadow = this.profile.shadows !== "none";
      key.shadow.mapSize.setScalar(this.profile.shadowMapSize);
      key.shadow.camera.left = -14;
      key.shadow.camera.right = 14;
      key.shadow.camera.top = 14;
      key.shadow.camera.bottom = -14;
      key.shadow.camera.far = 46;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      this.lightGroup.add(key);
      const fill = new THREE.DirectionalLight(0x5a6a94, 0.5);
      fill.position.set(-9, 6, 5);
      this.lightGroup.add(fill);
      const lampLight = new THREE.PointLight(0xff5a3c, 26, 15, 2);
      lampLight.position.set(2.4, 2.0, -4.2);
      this.lightGroup.add(lampLight);
      this.extraLights.push(lampLight);
      const lightning = new THREE.PointLight(0xbcd4ff, 0, 40, 2);
      lightning.position.set(15, 8, 5);
      this.lightGroup.add(lightning);
      this.lightningLight = lightning;
      this.stormy = !this.reducedMotion && !this.calmLights;
    } else {
      // luce: sala al buio, fascio del proiettore e lampada calda in fondo.
      const cool = new THREE.DirectionalLight(0x8fa8e0, 0.42);
      this.dawnKey = cool;
      cool.position.set(-6, 10, 6);
      cool.castShadow = this.profile.shadows !== "none";
      cool.shadow.mapSize.setScalar(this.profile.shadowMapSize);
      cool.shadow.camera.left = -14;
      cool.shadow.camera.right = 14;
      cool.shadow.camera.top = 14;
      cool.shadow.camera.bottom = -14;
      cool.shadow.camera.far = 46;
      cool.shadow.bias = -0.0005;
      cool.shadow.normalBias = 0.02;
      this.lightGroup.add(cool);
      const projectorLight = new THREE.PointLight(0xffcf86, 55, 30, 2);
      projectorLight.position.set(0, 5.6, 8.2);
      this.lightGroup.add(projectorLight);
      this.extraLights.push(projectorLight);
      const screenWash = new THREE.PointLight(0xffdc9a, 30, 18, 2);
      screenWash.position.set(0, 3.4, -5.4);
      this.lightGroup.add(screenWash);
      this.extraLights.push(screenWash);
    }
  }

  private floorTint(chapter: Chapter): number {
    switch (chapter.id) {
      case "cabina":
        return 0xc79a70;
      case "paese":
        return 0x8f98ac;
      case "biglietto":
        return 0xa44340;
      case "brucia":
        return 0x843632;
      default:
        return 0x9c423e;
    }
  }

  private applyGroundMapsNow(): void {
    const material = this.groundMaterial;
    if (!material) return;
    material.color.setHex(this.groundTint);
    material.map = this.groundDetail;
    material.normalMap = this.groundNormal;
    material.roughnessMap = this.groundRough;
    material.roughness = this.groundRough ? 1 : 0.9;
    if (this.groundNormal) material.normalScale.set(0.85, 0.85);
    material.needsUpdate = true;
  }

  /** Pavimenti dedicati: assi di legno (cabina), moquette (sala), ciottoli (piazza). */
  private ensureFloorTextures(kind: "wood" | "carpet" | "cobble"): void {
    if (this.groundRequestedKind === kind) return;
    this.groundRequestedKind = kind;
    this.groundKind = kind;
    this.groundDetail = null;
    this.groundNormal = null;
    this.groundRough = null;
    const repeat: [number, number] = kind === "wood" ? [12, 10] : kind === "carpet" ? [18, 13.5] : [36, 27];
    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL;
    const load = (suffix: "detail" | "normal" | "rough", srgb: boolean, apply: (texture: THREE.Texture) => void): void => {
      const key = `${kind}-${suffix}`;
      const cached = this.floorTextures.get(key);
      const finish = (texture: THREE.Texture): void => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat[0], repeat[1]);
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.profile.groundAnisotropy;
        this.floorTextures.set(key, texture);
        if (this.groundKind === kind) {
          apply(texture);
          this.applyGroundMapsNow();
        }
      };
      if (cached) {
        if (this.groundKind === kind) {
          apply(cached);
          this.applyGroundMapsNow();
        }
        return;
      }
      loader.load(`${base}art/floor-${kind}-${suffix}.webp`, finish, undefined, () => {});
    };
    load("detail", true, (texture) => {
      this.groundDetail = texture;
    });
    load("normal", false, (texture) => {
      this.groundNormal = texture;
    });
    load("rough", false, (texture) => {
      this.groundRough = texture;
    });
  }

  private ensureStageTextures(): void {
    if (this.stageRequested) return;
    this.stageRequested = true;
    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL;
    loader.load(
      `${base}art/floor-wood-detail.webp`,
      (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(4, 1.2);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.profile.groundAnisotropy;
        this.stageTextureMap = texture;
        if (this.stageMaterial) {
          this.stageMaterial.map = texture;
          this.stageMaterial.needsUpdate = true;
        }
      },
      undefined,
      () => {}
    );
    loader.load(
      `${base}art/floor-wood-normal.webp`,
      (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(4, 1.2);
        texture.anisotropy = this.profile.groundAnisotropy;
        this.stageTextureNormal = texture;
        if (this.stageMaterial) {
          this.stageMaterial.normalMap = texture;
          this.stageMaterial.normalScale.set(0.7, 0.7);
          this.stageMaterial.needsUpdate = true;
        }
      },
      undefined,
      () => {}
    );
  }

  private decalTexture(name: string): THREE.Texture {
    let texture = this.decalTextures.get(name);
    if (!texture) {
      texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}art/${name}.webp`);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = this.profile.groundAnisotropy;
      this.decalTextures.set(name, texture);
    }
    return texture;
  }

  /** Decal piano: poster, etichette, carte. `cutout` ritaglia l'alpha, `soft` è trasparente morbido. */
  private decalPlane(
    name: string,
    width: number,
    height: number,
    options: { cutout?: boolean; soft?: boolean; opacity?: number; emissive?: number; roughness?: number } = {}
  ): THREE.Mesh {
    const material = new THREE.MeshStandardMaterial({
      map: this.decalTexture(name),
      roughness: options.roughness ?? 0.84,
      metalness: 0,
      transparent: Boolean(options.soft),
      opacity: options.opacity ?? 1,
      alphaTest: options.cutout ? 0.35 : 0,
      depthWrite: !options.soft,
      emissive: options.emissive ? 0xffe2b0 : 0x000000,
      emissiveMap: options.emissive ? this.decalTexture(name) : null,
      emissiveIntensity: options.emissive ?? 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  /** Quadrante dell'orologio con lancette animate (condivide la ClockTexture). */
  private clockFacePlane(emissiveIntensity: number): THREE.Mesh {
    const texture = this.clockTexture?.texture ?? null;
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.84,
      metalness: 0,
      alphaTest: 0.35,
      emissive: 0xffe2b0,
      emissiveMap: texture,
      emissiveIntensity,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  private buildBase(chapter: Chapter): void {
    const kind: "wood" | "carpet" | "cobble" =
      chapter.scene.kind === "booth" ? "wood" : chapter.scene.kind === "piazza" ? "cobble" : "carpet";
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      metalness: 0.0
    });
    groundMaterial.envMapIntensity = chapter.weather === "rain" ? 1.2 : 0.55;
    this.groundMaterial = groundMaterial;
    this.groundTint = this.floorTint(chapter);
    this.ensureFloorTextures(kind);
    this.applyGroundMapsNow();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60, 1, 1), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);
  }

  private buildChapterScene(chapter: Chapter): void {
    switch (chapter.id) {
      case "cabina":
        this.addBooth(chapter);
        break;
      case "paese":
        this.addPiazza(chapter);
        break;
      case "biglietto":
        this.addHall(chapter);
        break;
      case "brucia":
        this.addHall(chapter);
        break;
      case "luce":
        this.addHall(chapter);
        break;
    }
  }

  /* ----------------------------------------------------------- cabina */

  private addBooth(chapter: Chapter): void {
    const accent = chapter.palette.accent;
    const wall = new THREE.MeshStandardMaterial({ color: 0x6a4632, roughness: 0.95, flatShading: true });
    const wainscot = new THREE.MeshStandardMaterial({ color: 0x3c261b, roughness: 0.88, flatShading: true });
    const trim = new THREE.MeshStandardMaterial({ color: 0x2a1a13, roughness: 0.8, flatShading: true });
    const ceiling = new THREE.MeshStandardMaterial({ color: 0x2c1c15, roughness: 0.95, flatShading: true });
    const g = this.worldGroup;

    // Pavimento in legno e tappeto consumato.
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.03, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x6e2622, roughness: 0.96, flatShading: true })
    );
    rug.position.set(-1.2, 0.015, 1.4);
    rug.receiveShadow = true;
    g.add(rug);
    const rugTrim = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.032, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x8f5a34, roughness: 0.95, flatShading: true })
    );
    rugTrim.position.set(-1.2, 0.018, 1.4);
    g.add(rugTrim);
    const rugInner = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.036, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x5e2020, roughness: 0.96, flatShading: true })
    );
    rugInner.position.set(-1.2, 0.02, 1.4);
    g.add(rugInner);

    // Pareti: fondo, laterali (il lato verso la camera resta aperto, diorama).
    const back = new THREE.Mesh(new THREE.BoxGeometry(17.2, 4.9, 0.44), wall);
    back.position.set(0, 2.45, -5.85);
    back.receiveShadow = true;
    g.add(back);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.44, 4.9, 12.4), wall);
      side.position.set(sx * 8.45, 2.45, 0.1);
      side.receiveShadow = true;
      g.add(side);
      const dado = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.25, 12.2), wainscot);
      dado.position.set(sx * 8.42, 0.63, 0.1);
      g.add(dado);
    }
    const backDado = new THREE.Mesh(new THREE.BoxGeometry(17.0, 1.25, 0.5), wainscot);
    backDado.position.set(0, 0.63, -5.82);
    g.add(backDado);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.12, 0.56), trim);
    rail.position.set(0, 1.3, -5.8);
    g.add(rail);
    // Travi del soffitto e lampada appesa.
    for (const z of [-4.2, -1.4, 1.4, 4.2]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(16.9, 0.28, 0.32), ceiling);
      beam.position.set(0, 4.82, z);
      g.add(beam);
    }
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 5), trim);
    cord.position.set(0, 4.2, 1.2);
    g.add(cord);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe2ae, emissive: 0xffc070, emissiveIntensity: 2.2, roughness: 0.3 })
    );
    bulb.position.set(0, 3.6, 1.2);
    g.add(bulb);
    const bulbShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.3, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide, flatShading: true })
    );
    bulbShade.position.set(0, 3.76, 1.2);
    g.add(bulbShade);
    const ceilingLight = new THREE.PointLight(0xffc27a, 26, 15, 2);
    ceilingLight.position.set(0, 3.45, 1.2);
    this.lightGroup.add(ceilingLight);
    this.extraLights.push(ceilingLight);

    // Spioncino luminoso sulla parete di fondo e proiettore.
    const porthole = createBoothWindow(accent);
    porthole.position.set(0.2, 2.35, -5.57);
    g.add(porthole);
    if (this.filmTexture) {
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(1.34, 1.14),
        new THREE.MeshBasicMaterial({ map: this.filmTexture.texture, toneMapped: false })
      );
      glass.position.set(0.2, 2.35, -5.5);
      g.add(glass);
    }
    const boothGrime = this.decalPlane("decal-grime", 4.2, 3.0, { soft: true, opacity: 0.48 });
    boothGrime.position.set(-3.6, 3.35, -5.61);
    g.add(boothGrime);
    const projector = createProjector(accent);
    projector.position.set(-0.6, 0, -2.5);
    projector.rotation.y = Math.PI;
    const projectorPlate = this.decalPlane("decal-projector-plate", 0.46, 0.15, { cutout: true, emissive: 0.12 });
    projectorPlate.position.set(0, 0.36, 0.495);
    projector.add(projectorPlate);
    g.add(projector);
    this.obstacles.push({ kind: "rect", x: -0.6, z: -2.5, w: 2.0, d: 1.7 });
    const projectorLight = new THREE.PointLight(0xffb45e, 22, 11, 2);
    projectorLight.position.set(-0.6, 1.6, -2.0);
    this.lightGroup.add(projectorLight);
    this.extraLights.push(projectorLight);
    // Fasci di luce che escono dallo spioncino verso la sala (dall'altra parte del muro).
    const beamOut = createProjectorBeam(0xffd08a, 7.5, 3.2, 0.12);
    beamOut.position.set(0.2, 2.35, -5.95);
    g.add(beamOut);
    // Un fascio corto tra obiettivo e spioncino, dentro la cabina.
    const beamIn = createProjectorBeam(0xffd08a, 2.9, 0.55, 0.08);
    beamIn.position.set(-0.6, 1.32, -3.42);
    g.add(beamIn);

    // Scrivania con lampada e fotografia a sinistra.
    const desk = createDeskLamp(accent);
    desk.position.set(-5.0, 0, -2.7);
    desk.rotation.y = 0.42;
    g.add(desk);
    this.obstacles.push({ kind: "rect", x: -5.0, z: -2.7, w: 2.3, d: 1.3 });
    const deskLight = new THREE.PointLight(0xffcf86, 14, 8, 2);
    deskLight.position.set(-4.4, 1.5, -2.3);
    this.lightGroup.add(deskLight);
    this.extraLights.push(deskLight);
    const stool = createStool(0x4a2e22);
    stool.position.set(-3.4, 0, -1.2);
    g.add(stool);
    this.obstacles.push({ kind: "circle", x: -3.4, z: -1.2, r: 0.42 });

    // Armadio delle bobine a destra.
    const cabinet = createReelCabinet(accent);
    cabinet.position.set(6.7, 0, -1.4);
    cabinet.rotation.y = -Math.PI / 2;
    const cabinetLabel = this.decalPlane("decal-label-aurora", 0.62, 0.31, { cutout: true });
    cabinetLabel.position.set(0, 2.38, 0.478);
    cabinet.add(cabinetLabel);
    g.add(cabinet);
    this.obstacles.push({ kind: "rect", x: 6.62, z: -1.4, w: 1.2, d: 3.3 });

    // Valigia di Ada vicino all'ingresso.
    const suitcase = createSuitcase();
    suitcase.position.set(-4.6, 0, 3.8);
    suitcase.rotation.y = 0.3;
    g.add(suitcase);
    this.obstacles.push({ kind: "circle", x: -4.6, z: 3.8, r: 0.6 });

    // Cassette e bobine sparse, sgabello sotto lo spioncino.
    const crate1 = createCrate();
    crate1.position.set(6.8, 0, 3.4);
    crate1.rotation.y = -0.2;
    g.add(crate1);
    this.obstacles.push({ kind: "rect", x: 6.8, z: 3.4, w: 1.0, d: 0.8 });
    const crate2 = createCrate();
    crate2.position.set(6.4, 0.62, 3.5);
    crate2.rotation.y = 0.35;
    g.add(crate2);
    const looseReel = createFilmReel(accent, 0x8a5a3a);
    looseReel.position.set(5.7, 0, 4.1);
    g.add(looseReel);
    const stool2 = createStool(0x4a2e22);
    stool2.position.set(0.4, 0, -4.3);
    g.add(stool2);
    this.obstacles.push({ kind: "circle", x: 0.4, z: -4.3, r: 0.42 });

    // Scaffale basso sulla parete di fondo a sinistra con scatole di latta.
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x3a241a, roughness: 0.9, flatShading: true });
    for (const y of [1.9, 2.7]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.42), shelfMat);
      shelf.position.set(-5.2, y, -5.5);
      g.add(shelf);
    }
    for (let i = 0; i < 5; i += 1) {
      const tin = createFilmReel(accent, i % 2 ? 0x7a4a30 : 0x5c4a3a);
      tin.scale.setScalar(0.62);
      tin.position.set(-6.2 + i * 0.52, 1.94 + (i % 2 ? 0 : 0.8), -5.45);
      g.add(tin);
    }
    // Poster di scena e orologio da parete.
    const posterMat = new THREE.MeshStandardMaterial({ color: 0xc9b48c, roughness: 0.9, flatShading: true });
    for (const [x, y, w, h, color] of [
      [3.6, 2.9, 1.1, 1.5, 0x7a2f36],
      [4.9, 3.0, 0.9, 1.3, 0xc9b48c],
      [2.5, 2.8, 0.8, 1.1, 0x2f4660]
    ] as const) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.06), trim);
      frame.position.set(x, y, -5.6);
      g.add(frame);
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 0.04),
        new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })
      );
      poster.position.set(x, y, -5.56);
      g.add(poster);
    }
    void posterMat;
    const clock = createWallClock();
    clock.position.set(3.9, 3.85, -5.58);
    clock.scale.setScalar(0.72);
    const clockFace = this.clockFacePlane(0.1);
    clockFace.position.set(0, 0, 0.082);
    clock.add(clockFace);
    g.add(clock);
    // Lampadina fioca d'atmosfera.
    const ambientWarm = new THREE.PointLight(0xff9c5a, 10, 14, 2);
    ambientWarm.position.set(4.5, 2.4, 3.5);
    this.lightGroup.add(ambientWarm);
    this.extraLights.push(ambientWarm);
  }

  /* ----------------------------------------------------------- paese */

  private addPiazza(chapter: Chapter): void {
    const accent = chapter.palette.accent;
    const g = this.worldGroup;

    // Facciata del Cinema Aurora e insegna.
    const facade = createCinemaFacade(accent);
    facade.position.set(0, 0, -8.0);
    const posterLeft = this.decalPlane("decal-poster-ultimo", 1.2, 1.72);
    posterLeft.position.set(4.6, 2.4, 1.368);
    facade.add(posterLeft);
    const posterRight = this.decalPlane("decal-poster-pellicola", 1.2, 1.72);
    posterRight.position.set(-4.6, 2.4, 1.368);
    facade.add(posterRight);
    const facadeGrime = this.decalPlane("decal-grime", 5.2, 2.6, { soft: true, opacity: 0.42 });
    facadeGrime.position.set(-2.4, 5.6, 1.215);
    facade.add(facadeGrime);
    g.add(facade);
    this.obstacles.push({ kind: "rect", x: 0, z: -8.0, w: 30, d: 3.8 });
    const marquee = createMarqueeSign(accent);
    marquee.position.set(0, 5.95, -6.32);
    g.add(marquee);
    breakNeonLetters(marquee);
    const marqueeLight = new THREE.PointLight(accent, 26, 16, 2);
    marqueeLight.position.set(0, 4.6, -5.4);
    this.lightGroup.add(marqueeLight);
    this.extraLights.push(marqueeLight);
    const booth = createTicketBooth(accent);
    booth.position.set(-4.6, 0, -5.0);
    booth.rotation.y = 0.08;
    const boothSign = this.decalPlane("decal-sign-biglietti", 1.46, 0.4, { emissive: 0.35 });
    boothSign.position.set(0, 2.86, 1.048);
    booth.add(boothSign);
    g.add(booth);
    this.obstacles.push({ kind: "rect", x: -4.6, z: -5.0, w: 2.5, d: 2.2 });
    const boothLight = new THREE.PointLight(0xffc878, 8, 7, 2);
    boothLight.position.set(-4.6, 2.2, -4.0);
    this.lightGroup.add(boothLight);
    this.extraLights.push(boothLight);

    // Bacheca dei poster.
    const board = createPosterBoard(accent);
    board.position.set(5.2, 0, -5.3);
    board.rotation.y = -0.12;
    const boardSheet = this.decalPlane("decal-board-bacheca", 2.44, 1.84);
    boardSheet.position.set(0, 1.72, 0.228);
    board.add(boardSheet);
    g.add(board);
    this.obstacles.push({ kind: "rect", x: 5.2, z: -5.3, w: 2.8, d: 0.7 });

    // Fontana, bicicletta di Nino, panchine, alberi, lampioni.
    const fountain = createFountain(accent);
    fountain.position.set(4.8, 0, 0.8);
    g.add(fountain);
    this.obstacles.push({ kind: "circle", x: 4.8, z: 0.8, r: 2.3 });
    const fountainLight = new THREE.PointLight(0x9fc0e8, 8, 9, 2);
    fountainLight.position.set(4.8, 2.6, 0.8);
    this.lightGroup.add(fountainLight);
    this.extraLights.push(fountainLight);

    const bicycle = createBicycle(0x7fb8d9);
    bicycle.position.set(-6.2, 0, 1.6);
    bicycle.rotation.y = 0.5;
    g.add(bicycle);
    this.obstacles.push({ kind: "circle", x: -6.2, z: 1.6, r: 0.85 });

    const bench1 = createBench();
    bench1.position.set(7.4, 0, 2.4);
    bench1.rotation.y = -2.2;
    g.add(bench1);
    this.obstacles.push({ kind: "rect", x: 7.4, z: 2.4, w: 1.2, d: 2.4 });
    const bench2 = createBench();
    bench2.position.set(-8.6, 0, -3.4);
    bench2.rotation.y = 1.1;
    g.add(bench2);
    this.obstacles.push({ kind: "rect", x: -8.6, z: -3.4, w: 2.4, d: 1.2 });

    for (const [x, z, s, r] of [
      [-10.2, -1.4, 0.95, 0.2],
      [10.3, 0.2, 0.88, -0.4],
      [8.8, 6.6, 0.8, 0.1]
    ] as const) {
      const tree = createPlaneTree();
      tree.position.set(x, 0, z);
      tree.rotation.y = r;
      tree.scale.setScalar(s);
      g.add(tree);
      this.obstacles.push({ kind: "circle", x, z, r: 0.62 });
    }

    const lamps: Array<[number, number]> = [
      [-8.8, 3.4],
      [8.9, -2.8],
      [-2.2, 7.0],
      [6.6, 7.2]
    ];
    for (const [x, z] of lamps) {
      const lamp = createStreetLamp(accent);
      lamp.position.set(x, 0, z);
      lamp.rotation.y = x < 0 ? 0.5 : -0.5;
      g.add(lamp);
      this.obstacles.push({ kind: "circle", x, z, r: 0.34 });
      const light = new THREE.PointLight(accent, 18, 12, 2);
      light.position.set(x + (x < 0 ? 0.3 : -0.3), 4.1, z);
      this.lightGroup.add(light);
      this.extraLights.push(light);
    }

    // Pozzanghere che riflettono il cielo blu della sera.
    const puddleMat = new THREE.MeshStandardMaterial({ color: 0x33496b, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.55 });
    puddleMat.envMapIntensity = 1.5;
    for (const [px, pz, rx, rz, rot] of [
      [-2.6, 3.6, 1.0, 0.55, 0.4],
      [6.9, 3.2, 0.8, 0.45, -0.3],
      [-6.1, -1.3, 0.9, 0.5, 0.9],
      [2.2, 5.7, 0.7, 0.4, 0.1]
    ] as const) {
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 18), puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.rotation.z = rot;
      puddle.scale.set(rx, rz, 1);
      puddle.position.set(px, 0.012, pz);
      g.add(puddle);
    }

    // Sfondo: case del paese e campanile.
    const houses = createDistantHouses();
    houses.position.set(0, 0, -14.6);
    houses.scale.setScalar(1.08);
    g.add(houses);
    const tower = createChurchTower();
    tower.position.set(11.4, 0, -13.8);
    tower.scale.setScalar(0.82);
    g.add(tower);
    // Cordone di case laterali per chiudere la piazza.
    for (const [x, z, ry] of [[-13.4, 0.8, Math.PI / 2], [13.6, 3.2, -Math.PI / 2]] as const) {
      const row = createDistantHouses();
      row.position.set(x, 0, z);
      row.rotation.y = ry;
      row.scale.setScalar(0.94);
      g.add(row);
    }
    // Lampade a festa tra i lampioni (catenaria di luci calde).
    for (let i = 0; i < 14; i += 1) {
      const t = i / 13;
      const x = -8.8 + t * 17.5;
      const z = 3.4 + Math.sin(t * Math.PI) * 1.3 - t * 6.0;
      const y = 4.15 - Math.sin(t * Math.PI) * 0.45;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 7, 5),
        new THREE.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffc070, emissiveIntensity: 1.9, roughness: 0.3 })
      );
      bulb.position.set(x, y, z);
      g.add(bulb);
    }
  }

  /* ------------------------------------------------------------ sala */

  private addHall(chapter: Chapter): void {
    const g = this.worldGroup;
    const rainy = chapter.id === "brucia";
    const finale = chapter.id === "luce";

    // Pavimento, passatoia e palco.
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.024, 10.6),
      new THREE.MeshStandardMaterial({ color: 0x6e2026, roughness: 0.96, flatShading: true })
    );
    runner.position.set(0, 0.012, 2.2);
    runner.receiveShadow = true;
    g.add(runner);
    for (const sx of [-1, 1]) {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.026, 10.6),
        new THREE.MeshStandardMaterial({ color: 0xc9964a, roughness: 0.5, metalness: 0.4, flatShading: true })
      );
      edge.position.set(sx * 1.38, 0.013, 2.2);
      g.add(edge);
    }
    const stageMaterial = new THREE.MeshStandardMaterial({ color: 0xa87650, roughness: 0.72, metalness: 0 });
    this.stageMaterial = stageMaterial;
    this.ensureStageTextures();
    const stage = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.16, 3.0), stageMaterial);
    stage.position.set(0, 0.08, -6.2);
    stage.receiveShadow = true;
    g.add(stage);
    const stageEdge = new THREE.Mesh(
      new THREE.BoxGeometry(16.5, 0.12, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xc9964a, roughness: 0.5, metalness: 0.35, flatShading: true })
    );
    stageEdge.position.set(0, 0.16, -4.72);
    g.add(stageEdge);

    // Pareti: fondo (schermo), laterali con uscita laterale a destra.
    const wall = new THREE.MeshStandardMaterial({ color: 0x4a2a34, roughness: 0.95, flatShading: true });
    const wallDark = new THREE.MeshStandardMaterial({ color: 0x2c1a22, roughness: 0.95, flatShading: true });
    const trim = new THREE.MeshStandardMaterial({ color: 0x26151a, roughness: 0.85, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9964a, roughness: 0.45, metalness: 0.45, flatShading: true });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(20.8, 8.6, 0.5), wallDark);
    backWall.position.set(0, 4.3, -8.35);
    backWall.receiveShadow = true;
    g.add(backWall);
    // Pannelli e lesene sulla parete di fondo.
    for (const x of [-8.6, -4.4, 4.4, 8.6]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.36, 8.3, 0.18), trim);
      pilaster.position.set(x, 4.15, -8.06);
      g.add(pilaster);
    }
    // Parete sinistra continua.
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 8.6, 16.6), wall);
    leftWall.position.set(-10.2, 4.3, -0.2);
    leftWall.receiveShadow = true;
    g.add(leftWall);
    // Parete destra con apertura (uscita laterale) tra z 3.5 e 6.5.
    const rightBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 8.6, 11.8), wall);
    rightBack.position.set(10.2, 4.3, -2.3);
    rightBack.receiveShadow = true;
    g.add(rightBack);
    const rightFront = new THREE.Mesh(new THREE.BoxGeometry(0.46, 8.6, 1.4), wall);
    rightFront.position.set(10.2, 4.3, 7.2);
    g.add(rightFront);
    const rightLintel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 5.2, 3.2), wall);
    rightLintel.position.set(10.2, 6.0, 5.0);
    g.add(rightLintel);
    // Cornice e fregio dorato.
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.22, 0.24), gold);
    cornice.position.set(0, 7.4, -8.02);
    g.add(cornice);
    const leftCornice = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 16.4), gold);
    leftCornice.position.set(-9.94, 7.4, -0.2);
    g.add(leftCornice);

    // Travi e lampade appese.
    for (const z of [-5.4, -1.6, 2.2, 6.0]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.26, 0.3), trim);
      beam.position.set(0, 8.35, z);
      g.add(beam);
    }
    for (const [x, z, intensity] of [
      [0, -1.2, chapter.id === "biglietto" ? 26 : 8],
      [0, 4.2, chapter.id === "biglietto" ? 18 : 6],
      [-6.2, -0.4, 6],
      [6.2, 2.2, 6]
    ] as const) {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 10, 1, true), gold);
      shade.position.set(x, 7.15, z);
      g.add(shade);
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xffe0aa,
        emissive: 0xffc57a,
        emissiveIntensity: chapter.id === "biglietto" ? 2.0 : 0.85,
        roughness: 0.3
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lampMat);
      globe.position.set(x, 6.92, z);
      g.add(globe);
      if (intensity > 8) {
        const lamp = new THREE.PointLight(0xffc57a, intensity, 16, 2);
        lamp.position.set(x, 6.6, z);
        this.lightGroup.add(lamp);
        this.extraLights.push(lamp);
      }
    }

    // Schermo e sipario.
    const stageFrame = createScreenFrame(0xb83a34, 0xf4ead2);
    stageFrame.position.set(0, 0, -7.42);
    g.add(stageFrame);
    const screen = createProjectionScreen();
    screen.position.set(0, 4.12, -7.18);
    g.add(screen);
    this.screenMaterial = screen.material as THREE.MeshStandardMaterial;
    if (chapter.id === "biglietto") {
      this.screenBase = 0.26;
    } else if (chapter.id === "brucia") {
      this.screenBase = 0.62;
    } else {
      this.screenBase = 0.95;
    }
    this.screenMaterial.emissiveIntensity = this.screenBase;
    this.screenMaterial.emissive.setHex(finale ? 0xffe2a8 : chapter.id === "brucia" ? 0xff9a6a : 0xffe4b6);
    if (this.filmTexture) {
      this.screenMaterial.map = this.filmTexture.texture;
      this.screenMaterial.emissiveMap = this.filmTexture.texture;
      this.screenMaterial.color.setHex(0xffffff);
      this.screenMaterial.needsUpdate = true;
    }

    // File di poltrone: due blocchi da 2 file di 3 posti per lato.
    const seatRowsZ = [-2.3, -1.0, 0.3, 1.6, 2.9];
    for (const z of seatRowsZ) {
      for (const x of [-5.5, -3.1, 3.1, 5.5]) {
        const row = createSeatRow(chapter.id === "brucia" ? 0xa8322e : 0xb83a34);
        row.position.set(x, 0, z);
        g.add(row);
      }
    }
    this.obstacles.push({ kind: "rect", x: -4.3, z: 0.3, w: 5.3, d: 6.9 });
    this.obstacles.push({ kind: "rect", x: 4.3, z: 0.3, w: 5.3, d: 6.9 });

    // Pianoforte e Mimo.
    const piano = createPiano();
    piano.position.set(-5.0, 0, -5.9);
    const sheet = this.decalPlane("decal-sheet-music", 0.6, 0.28, { roughness: 0.9 });
    sheet.position.set(0, 1.345, 0.066);
    sheet.rotation.x = -0.22;
    piano.add(sheet);
    g.add(piano);
    this.obstacles.push({ kind: "rect", x: -5.0, z: -5.7, w: 2.1, d: 1.7 });
    const candle = new THREE.PointLight(0xffcf86, 12, 9, 2);
    candle.position.set(-5.0, 1.95, -5.3);
    this.lightGroup.add(candle);
    this.extraLights.push(candle);

    // Locandine sulla parete sinistra (hotspot locandine).
    const posterColors = [0x7a2f36, 0xd8c7a3, 0x2f4660, 0xa85a34];
    posterColors.forEach((color, index) => {
      const z = 0.0 + index * 0.8;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.68), trim);
      frame.position.set(-9.92, 2.8, z);
      g.add(frame);
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 1.34, 0.52),
        new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })
      );
      poster.position.set(-9.87, 2.8, z);
      g.add(poster);
      const posterDecal = this.decalPlane(
        ["decal-poster-ultimo", "decal-poster-pellicola", "decal-poster-aurora", "decal-poster-pellicola"][index] ?? "decal-poster-ultimo",
        0.54,
        1.36
      );
      posterDecal.position.set(-9.845, 2.8, z);
      posterDecal.rotation.y = Math.PI / 2;
      g.add(posterDecal);
    });
    const posterGlow = new THREE.PointLight(0xffc98a, 7, 8, 2);
    posterGlow.position.set(-8.8, 3.6, 1.2);
    this.lightGroup.add(posterGlow);
    this.extraLights.push(posterGlow);

    // Orologio sopra l'uscita laterale.
    const clock = createWallClock();
    clock.position.set(9.93, 5.0, 6.1);
    clock.rotation.y = -Math.PI / 2;
    clock.scale.setScalar(1.05);
    const clockFace = this.clockFacePlane(0.18);
    clockFace.position.set(0, 0, 0.082);
    clock.add(clockFace);
    g.add(clock);
    // Macchia di umidità sul fondo della sala e grande orologio.
    const hallGrime = this.decalPlane("decal-grime", 4.6, 3.2, { soft: true, opacity: 0.4 });
    hallGrime.position.set(-8.2, 5.2, -8.07);
    g.add(hallGrime);
    if (chapter.id === "biglietto") {
      // Il secondo biglietto di Signora Pia, sul velluto del posto accanto.
      const ticket = this.decalPlane("decal-ticket", 0.34, 0.16, { cutout: true, roughness: 0.8 });
      ticket.position.set(2.28, 0.667, 0.34);
      ticket.rotation.x = -Math.PI / 2;
      ticket.rotation.z = 0.32;
      g.add(ticket);
    }

    // Presa annerita con fumo (rullo IV) e segretissima bobina appoggiata in corridoio.
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x18141a, roughness: 0.9, flatShading: true });
    const socket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.3), socketMat);
    socket.position.set(9.9, 2.5, -2.8);
    g.add(socket);
    const spark = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xff7a3a, emissive: 0xff5a2a, emissiveIntensity: rainy ? 2.4 : 0.3, roughness: 0.4 })
    );
    spark.position.set(9.8, 2.45, -2.8);
    g.add(spark);
    if (rainy) {
      markGlow(spark);
    }
    const hiddenReel = createFilmReel(0xb83a34, 0x7a3a2a);
    hiddenReel.scale.setScalar(0.9);
    hiddenReel.position.set(-1.95, 0.68, 0.3);
    hiddenReel.rotation.y = 0.4;
    const reelLabel = this.decalPlane("decal-label-aurora", 0.4, 0.2, { cutout: true });
    reelLabel.position.set(0, 0.176, 0);
    reelLabel.rotation.x = -Math.PI / 2;
    hiddenReel.add(reelLabel);
    g.add(hiddenReel);

    // Lampada del proiettore su un carrello (rullo IV) vicino a Nino.
    if (rainy) {
      const lampGroup = new THREE.Group();
      const cartMat = new THREE.MeshStandardMaterial({ color: 0x2a2428, roughness: 0.7, metalness: 0.3, flatShading: true });
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.7), cartMat);
      housing.position.set(2.6, 0.95, -4.3);
      lampGroup.add(housing);
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xffd9a0,
        emissive: 0xff6a3a,
        emissiveIntensity: 2.2,
        roughness: 0.35
      });
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.06), glowMat);
      core.position.set(2.6, 0.95, -3.93);
      lampGroup.add(core);
      const cartTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.9), cartMat);
      cartTop.position.set(2.6, 0.45, -4.3);
      lampGroup.add(cartTop);
      for (const [dx, dz] of [[-0.5, -0.35], [0.5, -0.35], [-0.5, 0.35], [0.5, 0.35]] as const) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), cartMat);
        leg.position.set(2.6 + dx, 0.24, -4.3 + dz);
        lampGroup.add(leg);
      }
      g.add(lampGroup);
      markGlow(lampGroup);
      const crackle = new THREE.PointLight(0xff7a4a, 18, 10, 2);
      crackle.position.set(2.6, 1.3, -4.0);
      this.lightGroup.add(crackle);
      this.extraLights.push(crackle);
    }

    // Apertura laterale: notte blu (o temporale) oltre il vano.
    const outside = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.2),
      new THREE.MeshBasicMaterial({ color: rainy ? 0x1a2a44 : 0x0e1a34 })
    );
    outside.position.set(11.4, 2.6, 5.0);
    outside.rotation.y = -Math.PI / 2;
    g.add(outside);
    // Cornice del vano.
    for (const z of [3.42, 6.58]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.6, 0.2), trim);
      jamb.position.set(10.2, 2.3, z);
      g.add(jamb);
    }
    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.26, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xdff4e6, emissive: 0x7fd6a0, emissiveIntensity: 1.5, roughness: 0.4 })
    );
    exitSign.position.set(9.9, 4.2, 5.0);
    g.add(exitSign);

    // Sagome del pubblico per la sala piena del rullo V.
    if (finale) this.addAudience();

    // Fasci di luce e polvere per il finale.
    if (finale) {
      const beam = createProjectorBeam(0xffd08a, 16.6, 4.9, 0.17);
      const origin = new THREE.Vector3(0, 6.0, 8.7);
      const target = new THREE.Vector3(0, 3.7, -7.0);
      beam.position.copy(origin);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), target.clone().sub(origin).normalize());
      g.add(beam);
      // Pulviscolo luminoso nel fascio.
      const dust = new DustMotes(
        Math.max(40, Math.round(160 * this.profile.particleScale)),
        7.5,
        4.6,
        14.5
      );
      dust.points.position.set(0, 1.5, 1.0);
      g.add(dust.points);
      this.dust = dust;
    } else if (chapter.id === "biglietto") {
      const dust = new DustMotes(
        Math.max(24, Math.round(70 * this.profile.particleScale)),
        7,
        3.6,
        6
      );
      dust.points.position.set(-1.5, 1.2, -1.5);
      g.add(dust.points);
      this.dust = dust;
    }
  }

  /** Pubblico in sala per il rullo finale: sagome low-poly sedute sulle poltrone. */
  private addAudience(): void {
    const g = this.worldGroup;
    const headGeo = new THREE.SphereGeometry(0.14, 8, 6);
    const bodyGeo = new THREE.BoxGeometry(0.44, 0.64, 0.28);
    const hatGeo = new THREE.CylinderGeometry(0.15, 0.17, 0.12, 8);
    const brimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 10);
    const fabrics = [0x2a2238, 0x3a2c2a, 0x243044, 0x4a2c36, 0x2e3038].map(
      (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.96, flatShading: true })
    );
    const skin = new THREE.MeshStandardMaterial({ color: 0x7a5a48, roughness: 0.9, flatShading: true });
    let seed = 43;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const seatsX = [-6.3, -5.5, -4.7, -3.9, -3.1, -2.3, 2.3, 3.1, 3.9, 4.7, 5.5, 6.3];
    const rowsZ = [-2.3, -1.0, 0.3, 1.6, 2.9];
    const empty = new Set(["2.3:0.3", "5.5:-2.3"]); // il posto accanto a Pia resta vuoto
    for (const z of rowsZ) {
      for (const x of seatsX) {
        const key = `${x}:${z}`;
        if (empty.has(key)) continue;
        // Più gente nelle file centrali e in fondo, qualche posto vuoto ai lati.
        const keep = Math.abs(x) < 5 || rand() > 0.45;
        if (!keep) continue;
        const fabric = fabrics[Math.floor(rand() * fabrics.length)];
        const person = new THREE.Group();
        const baseScale = 0.9 + rand() * 0.14;
        person.position.set(x + (rand() - 0.5) * 0.06, 0, z + 0.06 + rand() * 0.05);
        person.rotation.y = (rand() - 0.5) * 0.25;
        person.scale.setScalar(baseScale);
        const torso = new THREE.Mesh(bodyGeo, fabric);
        torso.position.y = 0.96;
        torso.castShadow = true;
        torso.receiveShadow = true;
        person.add(torso);
        const head = new THREE.Group();
        head.position.y = 1.46;
        const skull = new THREE.Mesh(headGeo, skin);
        skull.castShadow = true;
        head.add(skull);
        const hairMat = fabrics[Math.floor(rand() * fabrics.length)];
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 8, 6), hairMat);
        hair.position.set(0, 0.05, -0.03);
        hair.scale.set(1, 0.82, 1);
        head.add(hair);
        if (rand() > 0.62) {
          const hat = new THREE.Mesh(hatGeo, fabric);
          hat.position.y = 0.16;
          head.add(hat);
          const brim = new THREE.Mesh(brimGeo, fabric);
          brim.position.y = 0.1;
          head.add(brim);
        }
        person.add(head);
        g.add(person);
        this.audience.push({ head, phase: rand() * Math.PI * 2 });
      }
    }
  }

  private buildAtmosphere(chapter: Chapter): void {
    const scene = chapter.scene;
    const scale = this.profile.particleScale;
    if (scene.kind === "piazza" && scene.dust > 0) {
      const dust = new DustMotes(Math.max(30, Math.round(90 * scale)), 16, 4.5, 10);
      dust.points.position.set(0, 0.8, -2.2);
      const dustMaterial = dust.points.material as THREE.PointsMaterial;
      dustMaterial.color.setHex(0xffd9a0);
      dustMaterial.opacity = 0.5;
      this.worldGroup.add(dust.points);
      this.dust = dust;
    }
    if (scene.kind === "booth") {
      const dust = new DustMotes(Math.max(24, Math.round(80 * scale)), 6, 3.2, 5);
      dust.points.position.set(-0.4, 1.4, -2.2);
      (dust.points.material as THREE.PointsMaterial).opacity = 0.7;
      this.worldGroup.add(dust.points);
      this.dust = dust;
    }
    if (scene.rain > 0) {
      // Nel rullo IV la pioggia cade fuori dal vano laterale della sala.
      if (scene.kind === "hall") {
        const rain = new Rain(Math.max(180, Math.round(900 * scale)));
        rain.points.position.set(16.5, 0, 5.0);
        this.worldGroup.add(rain.points);
        this.rainOutside = rain;
      } else {
        const rain = new Rain(Math.max(220, Math.round(1300 * scale)));
        rain.points.position.set(0, 0, -2);
        this.worldGroup.add(rain.points);
        this.rain = rain;
      }
    }
    if (scene.smoke > 0 && scene.kind === "hall") {
      const count = Math.max(22, Math.round(70 * scale));
      if (chapter.id === "brucia") {
        const s1 = new Smoke(count, 1.4, 2.6, -4.2);
        this.worldGroup.add(s1.points);
        this.smoke.push(s1);
        const s2 = new Smoke(Math.max(14, Math.round(40 * scale)), 0.7, 9.4, -2.8);
        s2.points.position.y = 2.4;
        this.worldGroup.add(s2.points);
        this.smoke.push(s2);
      } else {
        const s1 = new Smoke(Math.max(12, Math.round(30 * scale)), 1.2, 2.6, -4.2);
        this.worldGroup.add(s1.points);
        this.smoke.push(s1);
      }
    }
  }

  private buildActors(chapter: Chapter): void {
    chapter.actors.forEach((placement) => {
      if (placement.character === "ada" || placement.character === "narrator") return;
      const rig = createCharacter(placement.character);
      rig.setPosition(placement.position[0], placement.position[1]);
      rig.setRotation(placement.rotation ?? 0);
      this.worldGroup.add(rig.group);
      this.actors.set(placement.character, rig);
    });
  }

  private createMarker(hotspot: Hotspot): THREE.Group {
    const group = new THREE.Group();
    const y = hotspot.position[1] > 0 ? hotspot.position[1] : 1.55;
    group.position.set(hotspot.position[0], y, hotspot.position[2]);
    const cool = hotspot.kind === "sit" || hotspot.kind === "look";
    const tint = cool ? 0x9fc6e8 : 0xf2b45e;
    const material = new THREE.MeshStandardMaterial({
      color: tint,
      emissive: tint,
      emissiveIntensity: 2.2,
      roughness: 0.3,
      metalness: 0.1
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(hotspot.kind === "sit" ? 0.16 : 0.2, 0), material);
    group.add(diamond);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.018, 6, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf2b45e,
        emissive: 0xf2b45e,
        emissiveIntensity: 1.4,
        transparent: true,
        opacity: 0.7
      })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    group.userData.baseY = y;
    group.userData.phase = Math.random() * 6.28;
    group.userData.hotspotId = hotspot.id;
    this.markerGroup.add(group);
    return group;
  }

  private blocked(x: number, z: number): boolean {
    if (!this.chapter) return true;
    const { minX, maxX, minZ, maxZ } = this.chapter.bounds;
    if (x < minX || x > maxX || z < minZ || z > maxZ) return true;
    for (const obstacle of this.obstacles) {
      if (obstacle.kind === "circle") {
        const dx = x - obstacle.x;
        const dz = z - obstacle.z;
        if (dx * dx + dz * dz < obstacle.r * obstacle.r) return true;
      } else {
        if (Math.abs(x - obstacle.x) < obstacle.w / 2 && Math.abs(z - obstacle.z) < obstacle.d / 2) return true;
      }
    }
    return false;
  }

  setJoystick(x: number, z: number): void {
    this.joystick.x = x;
    this.joystick.z = z;
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    this.markerGroup.visible = enabled && !this.cameraFocus;
    if (!enabled) {
      this.keys.clear();
      this.joystick.x = 0;
      this.joystick.z = 0;
    }
  }

  focusDialogue(character: CharacterId | null): void {
    const actor = character ? this.actors.get(character) : null;
    const player = this.player.group.position;
    const target = actor ? actor.group.position : player;
    let toPlayerX = player.x - target.x;
    let toPlayerZ = player.z - target.z;
    if (Math.hypot(toPlayerX, toPlayerZ) < 0.1) {
      toPlayerX = 0;
      toPlayerZ = 1;
    }
    const length = Math.hypot(toPlayerX, toPlayerZ);
    toPlayerX /= length;
    toPlayerZ /= length;
    if (actor) {
      this.player.lookAt(target.x, target.z);
      actor.group.rotation.y = Math.atan2(toPlayerX, toPlayerZ);
    }
    const sideX = -toPlayerZ;
    const sideZ = toPlayerX;
    if (actor && this.camera.aspect < 1.15) {
      this.cameraFocus = {
        position: new THREE.Vector3(target.x + toPlayerX * 2.1 + sideX * 1.3, 2.1, target.z + toPlayerZ * 2.1 + sideZ * 1.3),
        look: new THREE.Vector3(target.x, 1.32, target.z)
      };
    } else {
      const midX = (target.x + player.x) / 2;
      const midZ = (target.z + player.z) / 2;
      this.cameraFocus = {
        position: new THREE.Vector3(midX + sideX * 5.4, 3.25, midZ + sideZ * 5.4),
        look: new THREE.Vector3(midX, 1.28, midZ)
      };
    }
    this.markerGroup.visible = false;
  }

  clearDialogueFocus(): void {
    this.cameraFocus = null;
    this.markerGroup.visible = this.inputEnabled;
  }

  getNearby(): Hotspot | null {
    return this.nearby;
  }

  isMoving(): boolean {
    return this.moving;
  }

  getPlayerPosition(): THREE.Vector3 {
    return this.player.group.position.clone();
  }

  /** Attiva/disattiva la photo mode: camera libera (drag+rotella), niente UI hotspot. */
  setPhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    this.markerGroup.visible = !enabled && this.inputEnabled;
    this.nearby = null;
    this.callbacks.onNearby?.(null);
    if (!enabled) {
      this.cameraDistance = CAMERA_DISTANCE;
      this.cameraHeight = CAMERA_HEIGHT;
      this.cameraPitch = 0;
      this.pinchDistance = null;
    }
  }

  isPhotoMode(): boolean {
    return this.photoMode;
  }

  /** Fotogramma corrente come PNG data URL (render forzato prima della lettura). */
  captureFrame(): string | null {
    if (!this.chapter || this.contextLost) return null;
    this.renderFrame();
    return this.canvas.toDataURL("image/png");
  }

  private renderFrame(): void {
    if (this.post) this.post.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /** Colpo di FOV sul riavvolgimento del dialogo (spento con reduced motion). */
  punchRewind(): void {
    if (this.reducedMotion) return;
    this.fovPunch = 1;
  }

  private updateCamera(dt: number, snap = false): void {
    const focus = this.cameraFocus;
    if (focus) {
      const lerp = snap ? 1 : Math.min(1, dt * 3.4);
      this.cameraPosition.lerp(focus.position, lerp);
      this.cameraLook.lerp(focus.look, lerp);
    } else {
      // Push-in d'apertura del rullo: parte più larga e si avvicina.
      if (!snap && !this.reducedMotion && this.introZoom > 0) {
        this.introZoom = Math.max(0, this.introZoom - dt * 0.42);
      }
      const distance = this.photoMode
        ? this.cameraDistance
        : CAMERA_DISTANCE * (1 + this.introZoom * 0.24);
      const height = this.photoMode
        ? this.cameraHeight + Math.sin(this.cameraPitch) * this.cameraDistance
        : CAMERA_HEIGHT;
      const planar = Math.cos(this.cameraPitch) * distance;
      const targetX = this.player.group.position.x + Math.sin(this.yaw) * planar;
      const targetZ = this.player.group.position.z + Math.cos(this.yaw) * planar;
      // Micro-handheld: impercettibile deriva da camera a mano.
      const sway = this.reducedMotion || this.photoMode ? 0 : 1;
      const target = new THREE.Vector3(
        targetX + Math.sin(this.time * 0.9) * 0.02 * sway,
        this.player.group.position.y + height + Math.sin(this.time * 1.3) * 0.015 * sway,
        targetZ
      );
      const look = new THREE.Vector3(this.player.group.position.x, this.player.group.position.y + 1.2, this.player.group.position.z);
      const lerp = snap ? 1 : Math.min(1, dt * 5);
      this.cameraPosition.lerp(target, lerp);
      this.cameraLook.lerp(look, lerp);
    }
    this.camera.position.copy(this.cameraPosition);
    this.camera.lookAt(this.cameraLook);
    // FOV: 48 base, +10 durante il punch, che rientra in ~0.6 s.
    if (this.fovPunch > 0 || this.camera.fov !== 48) {
      this.fovPunch = Math.max(0, this.fovPunch - dt * 1.6);
      this.camera.fov = 48 + this.fovPunch * 10;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Alba lenta nel rullo finale: la sala si scalda mentre l'orologio avanza. */
  private updateDawn(): void {
    if (!this.chapter || this.chapter.id !== "luce") return;
    const blend = Math.min(1, Math.max(0, this.chapterTime / DAWN_DURATION_SECONDS));
    if (Math.abs(blend - this.lastDawn) < 0.002 && blend !== 0 && blend !== 1) return;
    this.lastDawn = blend;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.baseSky).lerp(DAWN_SKY, blend);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.baseFog).lerp(DAWN_FOG, blend);
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(this.baseHemi).lerp(DAWN_HEMI, blend);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.18 * blend);
    }
    if (this.ambientLight) {
      this.ambientLight.color.copy(this.baseAmbient).lerp(DAWN_AMBIENT, blend);
      this.ambientLight.intensity = this.baseAmbientIntensity * (1 + 0.25 * blend);
    }
    if (this.dawnKey) {
      this.dawnKey.color.setHex(0x8fa8e0).lerp(DAWN_KEY, blend);
      this.dawnKey.intensity = 0.42 + 0.62 * blend;
    }
    this.renderer.toneMappingExposure = 1.1 + 0.08 * blend;
  }

  update(dt: number): void {
    if (this.disposed || !this.chapter || this.contextLost) return;
    this.adaptQuality(dt);
    this.time += dt;
    this.chapterTime += dt;
    if (this.clockTexture) {
      this.clockTexture.setMinutes(reelMinutes(this.chapter.id, this.chapterTime));
      this.clockTexture.update(dt);
    }
    this.updateDawn();
    this.rain?.update(dt);
    this.rainOutside?.update(dt);
    this.dust?.update(this.time);
    for (const smoke of this.smoke) smoke.update(dt, this.time);
    this.filmTexture?.update(this.time, this.filmMode, !(this.calmLights || this.reducedMotion));
    for (const material of this.glowMaterials) {
      const { base, phase } = material.userData as { base: number; phase: number };
      material.emissiveIntensity = this.calmLights
        ? base
        : base * (0.86 + 0.1 * Math.sin(this.time * 3.1 + phase) + 0.04 * Math.sin(this.time * 11 + phase * 2));
    }
    // Schermo: respiro caldo nel finale, sfarfallio nel temporale.
    if (this.screenMaterial) {
      const flick = this.calmLights
        ? this.chapter.id === "brucia"
          ? 0.72
          : 0.95
        : this.chapter.id === "brucia"
          ? 0.55 + 0.35 * Math.abs(Math.sin(this.time * 7.3))
          : 0.92 + 0.08 * Math.sin(this.time * 2.1);
      this.screenMaterial.emissiveIntensity = this.screenBase * flick;
    }
    // Temporale del rullo IV: lampi e vibrazione rossa della lampada.
    if (this.chapter.id === "brucia") {
      if (this.stormy) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 3.4 + Math.random() * 5.2;
          this.lightningPower = 1;
        }
        if (this.lightningPower > 0) {
          this.lightningPower = Math.max(0, this.lightningPower - dt * 3.2);
          if (this.lightningLight) this.lightningLight.intensity = this.lightningPower * 140;
        }
      }
      for (const light of this.extraLights) {
        if (light instanceof THREE.PointLight && light.color.getHex() === 0xff5a3c) {
          light.intensity = this.calmLights
            ? 24
            : 26 * (0.78 + 0.22 * Math.sin(this.time * 9.3) + 0.08 * Math.sin(this.time * 23));
        }
      }
    }
    // Lampada del proiettore e luce del finale: respiro lento.
    if (this.chapter.id === "luce") {
      for (const light of this.extraLights) {
        if (light instanceof THREE.PointLight) light.intensity *= 0.999;
      }
    }

    this.actors.forEach((rig) => rig.update(dt, false, this.time));
    for (const member of this.audience) {
      member.head.rotation.y = Math.sin(this.time * 0.55 + member.phase) * 0.16;
      member.head.rotation.x = Math.sin(this.time * 0.4 + member.phase * 1.7) * 0.04;
    }
    let moving = false;
    if (this.inputEnabled && !this.cameraFocus) {
      let inputX = this.joystick.x;
      let inputZ = this.joystick.z;
      if (this.keys.has("a") || this.keys.has("arrowleft")) inputX -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) inputX += 1;
      if (this.keys.has("w") || this.keys.has("arrowup")) inputZ += 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) inputZ -= 1;
      const length = Math.hypot(inputX, inputZ);
      if (length > 0.05) {
        inputX /= Math.max(1, length);
        inputZ /= Math.max(1, length);
        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const move = forward.multiplyScalar(inputZ).add(right.multiplyScalar(inputX));
        const speed = PLAYER_SPEED * dt;
        const nextX = this.player.group.position.x + move.x * speed;
        const nextZ = this.player.group.position.z + move.z * speed;
        if (!this.blocked(nextX, this.player.group.position.z)) this.player.group.position.x = nextX;
        if (!this.blocked(this.player.group.position.x, nextZ)) this.player.group.position.z = nextZ;
        this.player.lookAt(this.player.group.position.x + move.x, this.player.group.position.z + move.z);
        moving = true;
      }
    }
    this.moving = moving;
    this.player.update(dt, moving, this.time);

    this.markers.forEach((marker, id) => {
      const hotspot = this.hotspots.find((entry) => entry.id === id);
      if (!hotspot) return;
      const baseY = marker.userData.baseY as number;
      const phase = marker.userData.phase as number;
      marker.position.y = baseY + Math.sin(this.time * 2 + phase) * 0.09;
      marker.rotation.y += dt * 0.9;
      const pulse = 1 + Math.sin(this.time * 2.4 + phase) * 0.08;
      marker.scale.setScalar(pulse);
    });

    let nearest: Hotspot | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const hotspot of this.hotspots) {
      const dx = this.player.group.position.x - hotspot.position[0];
      const dz = this.player.group.position.z - hotspot.position[2];
      const distance = Math.hypot(dx, dz);
      if (distance <= hotspot.radius && distance < nearestDistance) {
        nearest = hotspot;
        nearestDistance = distance;
      }
    }
    if (nearest?.id !== this.nearby?.id) {
      this.nearby = nearest;
      this.callbacks.onNearby?.(nearest);
    }
    this.updateCamera(dt);
    this.renderFrame();
  }

  dispose(): void {
    this.disposed = true;
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("orientationchange", this.resize);
    window.visualViewport?.removeEventListener("resize", this.resize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.rain?.dispose();
    this.rainOutside?.dispose();
    this.dust?.dispose();
    this.smoke.forEach((entry) => entry.dispose());
    disposeEnvironment(this.scene);
    this.post?.dispose();
    this.post = null;
    disposeGroup(this.worldGroup);
    disposeGroup(this.lightGroup);
    disposeGroup(this.markerGroup);
    this.groundMaterial = null;
    this.floorTextures.forEach((texture) => texture.dispose());
    this.floorTextures.clear();
    this.stageTextureMap?.dispose();
    this.stageTextureNormal?.dispose();
    this.stageTextureMap = null;
    this.stageTextureNormal = null;
    this.stageMaterial = null;
    this.decalTextures.forEach((texture) => texture.dispose());
    this.decalTextures.clear();
    this.filmTexture?.dispose();
    this.filmTexture = null;
    this.clockTexture?.dispose();
    this.clockTexture = null;
    this.player.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore */
    }
    this.renderer.dispose();
  }
}

/* ------------------------------------------------------------ helpers */

function createSkyDomeScene(top: number, bottom: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(90, 18, 12);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(top) },
      bottom: { value: new THREE.Color(bottom) }
    },
    vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vPos; void main() { float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, smoothstep(0.42, 0.95, h)), 1.0); }`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Oscura le lettere U e R dell'insegna: il neon è rotto da mesi. */
function breakNeonLetters(sign: THREE.Object3D): void {
  const dead = new THREE.MeshStandardMaterial({ color: 0x3a3038, emissive: 0x2a2028, emissiveIntensity: 0.12, roughness: 0.6 });
  sign.traverse((child) => {
    if (child.name === "letter-1-U" || child.name === "letter-4-R") {
      child.traverse((inner) => {
        if (inner instanceof THREE.Mesh) {
          inner.material = dead;
        }
      });
    }
  });
}

function createStool(woodColor: number): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.88, flatShading: true });
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 8), wood);
  seat.position.y = 0.52;
  seat.castShadow = true;
  group.add(seat);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.52, 5), wood);
    leg.position.set(Math.cos(a) * 0.2, 0.26, Math.sin(a) * 0.2);
    leg.rotation.z = Math.cos(a) * 0.12;
    leg.rotation.x = -Math.sin(a) * 0.12;
    leg.castShadow = true;
    group.add(leg);
  }
  return group;
}

function createSuitcase(): THREE.Group {
  const group = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x7a4a2e, roughness: 0.8, flatShading: true });
  const leatherDark = new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.85, flatShading: true });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9964a, roughness: 0.4, metalness: 0.55, flatShading: true });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf1e4cc, roughness: 0.9, flatShading: true });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.5, 0.28), leather);
  body.position.y = 0.27;
  body.rotation.x = -0.12;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  for (const x of [-0.24, 0.24]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.3), leatherDark);
    strap.position.set(x, 0.27, 0);
    strap.rotation.x = -0.12;
    group.add(strap);
  }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 5, 10, Math.PI), brass);
  handle.position.set(0, 0.53, -0.05);
  handle.rotation.x = -0.12;
  group.add(handle);
  for (const x of [-0.37, 0.37]) {
    for (const z of [-0.1, 0.1]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.08), brass);
      corner.position.set(x, 0.08, z);
      group.add(corner);
    }
  }
  // La lettera di ammissione spunta dalla tasca.
  const letter = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.012), paper);
  letter.position.set(0.02, 0.44, 0.19);
  letter.rotation.x = -0.35;
  letter.rotation.z = 0.08;
  group.add(letter);
  return group;
}

// Evita warning di import inutilizzato quando il kit copre tutte le factory.
void kitProp;
