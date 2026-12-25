import * as THREE from "three";
import type { Chapter, CharacterId, Hotspot, SignalCode, StoryScene } from "../data/types";
import type { GameStage } from "../game/stage";
import { createCharacter, type CharacterRig } from "./characters";
import { applyEnvironment, disposeEnvironment } from "./environment";
import { applyKitTextureTier } from "./kit";
import { CinematicPost } from "./post";
import {
  collectHardwareInfo,
  maxPixelRatio,
  resolveProfile,
  type QualityProfile
} from "./quality";
import {
  createBeeHotel,
  createBeehives,
  createBench,
  createBirdhouse,
  createCompost,
  createCrates,
  createDistantLights,
  createFence,
  createFerns,
  createFlowerBeds,
  createFunicularCar,
  createGardenArch,
  createGrassTufts,
  createGreenhouse,
  createIvyPatch,
  createLantern,
  createLanternPost,
  createNoticeboard,
  createPathStones,
  createPearTree,
  createRainBarrel,
  createRocks,
  createSeedBox,
  createSeedTable,
  createSignpost,
  createSkyDome,
  createStation,
  createStoneWall,
  createValleyFog,
  createWateringCan,
  createWheelbarrow
} from "./props";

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
const CAMERA_DISTANCE = 6.8;
const CAMERA_HEIGHT = 3.8;

function disposeGroup(group: THREE.Object3D): void {
  group.traverse((child) => {
    if (child instanceof THREE.Points) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      return;
    }
    if (child instanceof THREE.Mesh) {
      // I clone del kit Blender condividono geometrie/materiali col template
      // GLB (vedi kit.ts): si dispone solo dei materiali ritinteggiati propri.
      if (child.userData.giardinoKitShared) {
        const shared = child.material;
        const owned = (Array.isArray(shared) ? shared : [shared]).filter(
          (entry) => entry.userData.giardinoKitOwned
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

export class World implements GameStage {
  readonly kind = "3d" as const;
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
  private glowMaterials: THREE.MeshStandardMaterial[] = [];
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
  private groundTint = 0xc8b18a;
  private groundDetail: THREE.Texture | null = null;
  private groundNormal: THREE.Texture | null = null;
  private groundRequested = false;
  /* Photo mode: camera libera, nessun movimento del personaggio. */
  private photoMode = false;
  private cameraDistance = CAMERA_DISTANCE;
  private cameraHeight = CAMERA_HEIGHT;
  private cameraPitch = 0;
  /* Regia: push-in d'apertura, micro-handheld, colpo di FOV sul riavvolgimento. */
  private introZoom = 0;
  private fovPunch = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: WorldCallbacks = {}, profile?: QualityProfile) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    // Profilo qualità: automatico dall'hardware (iPhone/iPad/Android → media,
    // desktop → alta, WebGL software → bassa) oppure scelto dal menu.
    const hardware = collectHardwareInfo();
    this.profile = profile ?? resolveProfile("auto", hardware);
    applyKitTextureTier(this.profile.tier);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.giardinoQuality = this.profile.tier;
      document.documentElement.dataset.giardinoPerf = "full";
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
    this.renderer.toneMappingExposure = 0.95;
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
    // Bloom/GTAO solo dove il profilo lo prevede (desktop con GPU reale:
    // mobile, low-power e WebGL software restano sul render diretto).
    if (this.profile.post) {
      try {
        this.post = new CinematicPost(this.renderer, this.scene, this.camera);
      } catch {
        this.post = null;
      }
    }
    this.player = createCharacter("nella");
    this.player.setPosition(0, 1);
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
    // Le risorse GL sono andate perse: si ricostruisce il capitolo corrente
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
      document.documentElement.dataset.giardinoResolution = ratio.toFixed(2);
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
    if (typeof document !== "undefined") document.documentElement.dataset.giardinoPerf = "scaled";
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

  private onPointerDown = (event: PointerEvent): void => {
    if (!this.inputEnabled || event.pointerType === "touch") return;
    this.dragging = true;
    this.lastDragX = event.clientX;
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = event.clientX - this.lastDragX;
    this.lastDragX = event.clientX;
    this.yaw -= dx * 0.006;
    if (this.photoMode) {
      this.cameraPitch = Math.max(-0.5, Math.min(0.6, this.cameraPitch + event.movementY * 0.004));
    }
  };

  private onPointerUp = (): void => {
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
    this.joystick.x = 0;
    this.joystick.z = 0;
  }

  loadChapter(chapter: Chapter, hotspots: Hotspot[]): void {
    this.chapter = chapter;
    this.hotspots = hotspots;
    this.nearby = null;
    this.cameraFocus = null;
    this.inputEnabled = true;
    this.cameraPosition.set(0, CAMERA_HEIGHT, CAMERA_DISTANCE);
    this.cameraLook.set(0, 1.2, 0);
    if (this.pixelRatioScale !== 1 || this.perfFrames > 0) {
      this.pixelRatioScale = 1;
      this.perfTime = 0;
      this.perfFrames = 0;
      this.resize();
    }

    disposeGroup(this.worldGroup);
    disposeGroup(this.lightGroup);
    disposeGroup(this.markerGroup);
    this.actors.clear();
    this.markers.clear();
    this.scene.remove(this.worldGroup, this.lightGroup, this.markerGroup);
    this.worldGroup = new THREE.Group();
    this.lightGroup = new THREE.Group();
    this.markerGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.lightGroup, this.markerGroup);

    if (typeof document !== "undefined") document.documentElement.dataset.giardinoScene = "exterior";
    this.glowMaterials = [];
    this.obstacles = [];

    this.scene.background = new THREE.Color(chapter.palette.sky);
    this.scene.fog = new THREE.Fog(chapter.palette.fog, 20, 70);
    this.worldGroup.add(createSkyDome(chapter.palette.sky, chapter.palette.fog));
    this.buildLighting(chapter);
    // Environment map secondo il profilo (assente nel livello Bassa).
    if (this.profile.environment) {
      applyEnvironment(this.renderer, this.scene, chapter.id, this.profile.envResolution);
    }
    this.buildBase(chapter);
    this.buildChapterProps(chapter);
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

  /** Scena del giardino: sempre all'aperto (interfaccia condivisa col manga). */
  setScene(_scene: StoryScene): void {
    if (typeof document !== "undefined") document.documentElement.dataset.giardinoScene = "exterior";
  }

  /** Segnale opzionale (non usato dalla storia del giardino). */
  playFlashSignal(_code: SignalCode, _correct = true): void {
    /* nessun segnale nella storia: interfaccia condivisa col motore */
  }

  private buildLighting(chapter: Chapter): void {
    const hemi = new THREE.HemisphereLight(chapter.palette.sky, chapter.palette.ground, 0.88);
    this.lightGroup.add(hemi);
    const ambient = new THREE.AmbientLight(chapter.palette.ambient, 0.28);
    this.lightGroup.add(ambient);
    const sun = new THREE.DirectionalLight(chapter.palette.sun, chapter.weather === "rain" ? 0.9 : 1.65);
    sun.position.set(12, 18, 10);
    sun.castShadow = this.profile.shadows !== "none";
    sun.shadow.mapSize.setScalar(this.profile.shadowMapSize);
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.lightGroup.add(sun);
    const fill = new THREE.DirectionalLight(0x8fd9d2, 0.32);
    fill.position.set(-10, 8, -14);
    this.lightGroup.add(fill);
    if (chapter.weather === "night" || chapter.weather === "rain") {
      const warm = new THREE.PointLight(0xf2b45e, 18, 24, 2);
      warm.position.set(0, 3, -3);
      this.lightGroup.add(warm);
    }
  }

  private islandShape(scale = 1): THREE.Shape {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, 8.9 * scale, 7.8 * scale, 0, Math.PI * 2, false, 0);
    return shape;
  }

  private shapeGeometry(scale = 1): THREE.ShapeGeometry {
    const geo = new THREE.ShapeGeometry(this.islandShape(scale), 10);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  private islandCliffGeometry(scale = 1, thickness = 0.9): THREE.ExtrudeGeometry {
    const geo = new THREE.ExtrudeGeometry(this.islandShape(scale), {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 10
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  private applyGroundMapsNow(): void {
    const material = this.groundMaterial;
    if (!material) return;
    material.color.setHex(this.groundTint);
    material.map = this.groundDetail;
    material.normalMap = this.profile.tier === "low" ? null : this.groundNormal;
    if (material.normalMap) material.normalScale.set(0.6, 0.6);
    material.needsUpdate = true;
  }

  private ensureGroundMaps(): void {
    if (this.groundRequested) return;
    this.groundRequested = true;
    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL;
    loader.load(
      `${base}art/ground-detail.webp`,
      (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(0.38, 0.38);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.profile.groundAnisotropy;
        this.groundDetail = texture;
        this.applyGroundMapsNow();
      },
      undefined,
      () => {}
    );
    if (this.profile.tier === "low") return;
    loader.load(
      `${base}art/ground-normal.webp`,
      (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(0.38, 0.38);
        texture.anisotropy = this.profile.groundAnisotropy;
        this.groundNormal = texture;
        this.applyGroundMapsNow();
      },
      undefined,
      () => {}
    );
  }

  private buildBase(chapter: Chapter): void {
    // Colle delle Ore Fredde: prato in cima a un'altura, nebbia in valle,
    // paese lontano e sentiero lastricato.
    const wet = chapter.weather === "rain";
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: chapter.palette.ground,
      roughness: wet ? 0.45 : chapter.weather === "night" ? 0.7 : 0.93,
      metalness: 0.0
    });
    groundMaterial.envMapIntensity = wet ? 1.2 : 0.5;
    this.groundMaterial = groundMaterial;
    this.groundTint = chapter.palette.ground;
    this.ensureGroundMaps();
    this.applyGroundMapsNow();

    const cliffGeo = this.islandCliffGeometry(1.0, 3.4);
    cliffGeo.computeBoundingBox();
    const cliff = new THREE.Mesh(
      cliffGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c564a, roughness: 0.95 })
    );
    cliff.position.y = -0.06 - (cliffGeo.boundingBox?.max.y ?? 0);
    cliff.receiveShadow = true;
    this.worldGroup.add(cliff);

    const island = new THREE.Mesh(this.shapeGeometry(1.0), groundMaterial);
    island.position.y = 0.02;
    island.receiveShadow = true;
    this.worldGroup.add(island);

    // mare di nebbia in valle, colline lontane e luci del paese
    this.worldGroup.add(createValleyFog(chapter.palette.water, chapter.palette.fog));
    this.worldGroup.add(createDistantLights());
    this.worldGroup.add(createPathStones());
  }

  private addGardenProp(object: THREE.Object3D, x: number, z: number, ry = 0, scale = 1): THREE.Group {
    if (!(object instanceof THREE.Group)) {
      const holder = new THREE.Group();
      holder.add(object);
      object = holder;
    }
    (object as THREE.Group).position.set(x, 0.02, z);
    (object as THREE.Group).rotation.y = ry;
    (object as THREE.Group).scale.setScalar(scale);
    this.worldGroup.add(object as THREE.Group);
    return object as THREE.Group;
  }

  private collectGlow(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial && material.emissiveIntensity > 0.5) {
          if (material.userData.giardinoGlow) continue;
          material.userData.giardinoGlow = true;
          material.userData.base = material.emissiveIntensity;
          material.userData.phase = Math.random() * Math.PI * 2;
          this.glowMaterials.push(material);
        }
      }
    });
  }

  private buildChapterProps(chapter: Chapter): void {
    const accent = chapter.palette.accent;
    const night = chapter.weather === "night";
    const sweep = (object: THREE.Object3D, x: number, z: number, ry = 0, scale = 1, obstacle?: { r: number }) => {
      const group = this.addGardenProp(object, x, z, ry, scale);
      if (obstacle) this.obstacles.push({ kind: "circle", x, z, r: obstacle.r * scale });
      this.collectGlow(group);
      return group;
    };

    // architettura e arredo del giardino
    sweep(createGreenhouse(accent), -2.2, -2.5, 0.12, 1, { r: 2.1 });
    sweep(createPearTree(), 1.8, -2.7, 0.3, 1, { r: 0.7 });
    sweep(createSeedTable(accent), -0.2, -1.5, 0.12, 1, { r: 1.0 });
    sweep(createSeedBox(), -0.7, -1.05, 0.5, 1);
    sweep(createFlowerBeds(), 0.2, 0.9, -0.2, 1, { r: 1.9 });
    sweep(createBeehives(), 5.0, 1.3, -0.5, 1, { r: 1.5 });
    sweep(createBeeHotel(), -3.9, -0.5, 0.7, 1, { r: 0.5 });
    sweep(createCompost(), -4.3, 2.3, 0.4, 1, { r: 0.8 });
    sweep(createWheelbarrow(), 1.1, 2.0, 0.8, 1, { r: 0.8 });
    sweep(createBench(), -2.6, 1.9, 0.25, 1, { r: 1.15 });
    sweep(createWateringCan(), -1.3, -0.9, 0.6, 1);
    sweep(createRainBarrel(), -3.9, -1.9, 0.4, 1, { r: 0.6 });
    sweep(createCrates(), -3.4, -1.2, 0.3, 1, { r: 0.8 });
    sweep(createBirdhouse(), 2.7, -2.1, -0.3, 1, { r: 0.3 });
    sweep(createGardenArch(), 0.2, 5.6, 0, 1);
    sweep(createFunicularCar(accent), 5.9, 5.5, -0.95, 1, { r: 1.4 });
    sweep(createStation(), 4.9, 4.6, -0.78, 1, { r: 1.7 });
    sweep(createNoticeboard(), 0.9, 4.5, -0.3, 1, { r: 0.5 });
    sweep(createSignpost(), -1.0, 4.9, 0.25, 1, { r: 0.35 });
    sweep(createIvyPatch(), 0.6, 5.3, 0.1, 1);
    sweep(createIvyPatch(), -1.4, 5.5, 0, 1);

    for (const [x, z, ry, s] of [
      [-4.9, -3.0, 0.5, 1.15], [4.6, -2.6, 0.3, 1.1], [6.1, 2.7, 0.8, 1.0],
      [-6.0, 0.2, 0.2, 1.0], [-4.6, 4.2, 0.6, 0.9], [2.9, 4.9, 0.5, 0.95]
    ] as const) {
      sweep(createStoneWall(), x, z, ry, s, { r: 1.5 * s });
    }
    for (const [x, z, ry] of [
      [-3.5, 3.2, 0.35], [3.7, 2.5, 0.5], [-0.5, 5.9, 0.1], [3.6, -0.2, 0.8],
      [-5.2, 1.4, 0.6], [6.3, 3.6, 0.4], [-2.9, -3.4, 0.2]
    ] as const) {
      sweep(createFence(), x, z, ry, 0.95);
    }
    for (const [x, z] of [[-3.4, 3.6], [3.8, 2.9], [0.0, 4.4], [-0.4, -0.2]] as const) {
      const post = sweep(createLanternPost(0xffd27a), x, z, 0, 1, { r: 0.22 });
      if (night || chapter.id === "oraFredda") {
        const light = new THREE.PointLight(0xffd27a, chapter.id === "oraFredda" ? 16 : 22, 10, 1.8);
        light.position.set(0.6, 2.2, 0);
        post.add(light);
      }
    }
    for (const [x, z, s] of [[-1.7, -0.7, 0.85], [2.6, 3.4, 0.85], [5.5, 3.2, 0.8], [-4.8, 0.9, 0.8]] as const) {
      sweep(createLantern(0xffd27a), x, z, 0.2, s);
    }
    if (chapter.weather === "rain") {
      const puddleMat = new THREE.MeshStandardMaterial({ color: 0xaebfc8, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.8 });
      for (const [x, z, r] of [[0.2, 3.2, 0.8], [-1.1, 1.4, 0.6], [2.2, 1.6, 0.7]] as const) {
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(r, 14), puddleMat);
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.set(x, 0.06, z);
        this.worldGroup.add(puddle);
      }
    }
    const rockSpots: Array<[number, number, number, number]> = [
      [-7.4, -2.2, 0.95, 0.4], [7.2, -3.0, 0.9, 1.3], [-6.9, 4.9, 0.85, 2.2], [6.9, 5.9, 0.9, 0.9],
      [-3.2, -5.2, 1.0, 1.7], [3.9, -5.1, 0.95, 2.6], [0.0, -5.4, 0.9, 0.5], [-7.9, 1.8, 0.8, 1.0]
    ];
    for (const [x, z, s, ry] of rockSpots) sweep(createRocks(), x, z, ry, s, { r: 0.55 * s });
    for (const [x, z, ry, s] of [
      [-5.1, -1.8, 0.3, 1.1], [2.9, -1.3, 1.4, 1.0], [4.1, 3.2, 2.1, 1.1], [-1.9, 3.6, 0.8, 1.0],
      [-5.7, 3.8, 1.7, 1.0], [6.4, 0.4, 0.2, 1.0], [0.8, -3.4, 1.2, 0.9]
    ] as const) {
      sweep(createFerns(), x, z, ry, s);
    }
    for (const [x, z, ry, s] of [
      [-5.9, -1.2, 0.3, 1.2], [-2.7, -4.1, 1.0, 1.1], [3.2, -3.8, 2.0, 1.2], [6.4, 4.3, 0.8, 1.0],
      [-6.3, 2.8, 1.4, 1.1], [1.9, 5.2, 0.4, 1.0], [-0.8, 3.2, 2.3, 0.9], [4.7, -0.4, 1.6, 1.1]
    ] as const) {
      sweep(createGrassTufts(), x, z, ry, s);
    }

    // fiori di campo: gialli in estate, arancio in autunno, rosa al disgelo
    const petal =
      chapter.id === "disgelo"
        ? [0xf4c7cf, 0xf7efe2, 0xf2a8b8, 0xffffff]
        : chapter.id === "oraFredda" || chapter.id === "primaGelata"
          ? [0xcfd8e8, 0xe8edf4, 0xb9c7dc]
          : [0xf2c15e, 0xe86a6a, 0xf4f0e4, 0xd98a5a];
    const petalMats = petal.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5f7f52, roughness: 0.9 });
    const spots: Array<[number, number]> = [
      [-1.0, 3.2], [2.1, 3.1], [-2.2, 4.3], [3.6, 1.8], [-4.0, 1.0], [1.8, -1.0], [-5.0, 2.8],
      [5.4, 0.3], [-0.4, 4.8], [4.2, 4.0], [-2.4, -0.6], [6.2, 2.0], [0.4, 2.0], [-3.6, -2.4]
    ];
    spots.forEach(([x, z], idx) => {
      const patch = new THREE.Group();
      const count = chapter.id === "primaGelata" ? 2 : 5;
      for (let k = 0; k < count; k += 1) {
        const a = k * 1.3 + idx;
        const r = 0.15 + (k % 2) * 0.1;
        const px = Math.cos(a) * r;
        const pz = Math.sin(a) * r;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.26, 4), stemMat);
        stem.position.set(px, 0.13, pz);
        patch.add(stem);
        const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 0), petalMats[(idx + k) % petalMats.length]);
        flower.position.set(px, 0.28, pz);
        patch.add(flower);
      }
      patch.position.set(x, 0.02, z);
      this.worldGroup.add(patch);
    });

    // luci calde d'atmosfera accanto alla serra (sempre) e lanterne in più di sera
    const warm = new THREE.PointLight(0xffc98a, chapter.id === "oraFredda" || night ? 20 : 10, 12, 1.8);
    warm.position.set(-2.0, 2.2, -1.2);
    this.worldGroup.add(warm);
    if (night) {
      const stove = new THREE.PointLight(0xffb866, 26, 14, 1.8);
      stove.position.set(-2.2, 1.7, -2.5);
      this.worldGroup.add(stove);
    }
  }

  private buildActors(chapter: Chapter): void {
    chapter.actors.forEach((placement) => {
      if (placement.character === "nella" || placement.character === "narrator") return;
      const rig = createCharacter(placement.character);
      rig.setPosition(placement.position[0], placement.position[1]);
      rig.setRotation(placement.rotation ?? 0);
      this.worldGroup.add(rig.group);
      this.actors.set(placement.character, rig);
    });
  }

  private createMarker(hotspot: Hotspot): THREE.Group {
    const group = new THREE.Group();
    group.position.set(hotspot.position[0], 1.45, hotspot.position[2]);
    const material = new THREE.MeshStandardMaterial({
      color: hotspot.kind === "sit" ? 0x9fd7df : 0xf2c15e,
      emissive: hotspot.kind === "sit" ? 0x9fd7df : 0xf2c15e,
      emissiveIntensity: 2.2,
      roughness: 0.3,
      metalness: 0.1
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(hotspot.kind === "sit" ? 0.16 : 0.2, 0), material);
    group.add(diamond);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.018, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0xf2c15e, emissive: 0xf2c15e, emissiveIntensity: 1.4, transparent: true, opacity: 0.7 })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    group.userData.baseY = 1.45;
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
        position: new THREE.Vector3(midX + sideX * 5.2, 3.15, midZ + sideZ * 5.2),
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
      // Push-in d'apertura del capitolo: parte più larga e si avvicina.
      if (!snap && !this.reducedMotion && this.introZoom > 0) {
        this.introZoom = Math.max(0, this.introZoom - dt * 0.42);
      }
      const distance = this.photoMode
        ? this.cameraDistance
        : CAMERA_DISTANCE * (1 + this.introZoom * 0.3);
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

  update(dt: number): void {
    if (this.disposed || !this.chapter || this.contextLost) return;
    this.adaptQuality(dt);
    this.time += dt;
    for (const material of this.glowMaterials) {
      const { base, phase } = material.userData as { base: number; phase: number };
      material.emissiveIntensity =
        base * (0.86 + 0.1 * Math.sin(this.time * 3.1 + phase) + 0.04 * Math.sin(this.time * 11 + phase * 2));
    }
    this.actors.forEach((rig) => rig.update(dt, false, this.time));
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
    disposeEnvironment(this.scene);
    this.post?.dispose();
    this.post = null;
    disposeGroup(this.worldGroup);
    disposeGroup(this.lightGroup);
    disposeGroup(this.markerGroup);
    this.groundDetail?.dispose();
    this.groundNormal?.dispose();
    this.groundDetail = null;
    this.groundNormal = null;
    this.groundMaterial = null;
    this.player.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore */
    }
    this.renderer.dispose();
  }
}
