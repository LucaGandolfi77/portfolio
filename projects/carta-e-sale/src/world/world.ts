import * as THREE from "three";
import type { Chapter, CharacterId, Hotspot, SignalCode, StoryScene } from "../data/types";
import type { GameStage } from "../game/stage";
import { createCharacter, type CharacterRig } from "./characters";
import { createLampRoom, type LampRoom } from "./lampRoom";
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
  Ferry,
  GullFlock,
  Puddles,
  Rain,
  SeaLanterns,
  createBench,
  createBuoys,
  createClothesline,
  createCrates,
  createDistantLights,
  createDriftwood,
  createFortune,
  createGozzo,
  createGulls,
  createJarShelf,
  createKeeperHouse,
  createLampPost,
  createLantern,
  createLensWorkshop,
  createLighthouse,
  createNetRack,
  createPier,
  createReflectiveWater,
  createRocks,
  createSaltPan,
  createSeaGrass,
  createShop,
  createSignpost,
  createSkyDome,
  createTidePools,
  createWater,
  type WaterLike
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
      if (child.userData.cartaKitShared) {
        const shared = child.material;
        const owned = (Array.isArray(shared) ? shared : [shared]).filter(
          (entry) => entry.userData.cartaKitOwned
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
  private water: WaterLike | null = null;
  private rain: Rain | null = null;
  private seaLanterns: SeaLanterns | null = null;
  private ferry: Ferry | null = null;
  private gullsFlock: GullFlock | null = null;
  private puddles: Puddles | null = null;
  private gozzo: THREE.Group | null = null;
  private lighthouseBeam: THREE.Group | null = null;
  private beamBaseOpacity = 0;
  private beamMaterials: THREE.MeshBasicMaterial[] = [];
  private lampRoom: LampRoom | null = null;
  private stageScene: StoryScene = "exterior";
  private interiorFocus: CharacterId | null = null;
  private signalLight: THREE.PointLight | null = null;
  private flashTimeline: Array<{ start: number; end: number; strength: number }> = [];
  private flashClock = 0;
  private flashStrength = 0;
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
      document.documentElement.dataset.cartaQuality = this.profile.tier;
      document.documentElement.dataset.cartaPerf = "full";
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
    this.player = createCharacter("vittoria");
    this.player.setPosition(0, 1);
    this.scene.add(this.player.group);
    this.scene.add(this.worldGroup, this.lightGroup, this.markerGroup);
    // Lampo della lingua dei lampi (fuori dalla sala della luce): il faro
    // risponde con un impulso caldo dal lanternino.
    this.signalLight = new THREE.PointLight(0xffd27a, 0, 26, 1.5);
    this.signalLight.position.set(0, 10.5, -5.2);
    this.scene.add(this.signalLight);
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
      document.documentElement.dataset.cartaResolution = ratio.toFixed(2);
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
    if (typeof document !== "undefined") document.documentElement.dataset.cartaPerf = "scaled";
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

    this.water?.dispose();
    this.rain?.dispose();
    this.water = null;
    this.rain = null;
    this.seaLanterns = null;
    this.ferry = null;
    this.gullsFlock = null;
    this.puddles = null;
    this.gozzo = null;
    this.lighthouseBeam = null;
    this.beamMaterials = [];
    this.beamBaseOpacity = 0;
    if (this.lampRoom) {
      disposeGroup(this.lampRoom.group);
      this.scene.remove(this.lampRoom.group);
      this.lampRoom = null;
    }
    this.stageScene = "exterior";
    this.interiorFocus = null;
    this.flashTimeline = [];
    this.flashClock = 0;
    this.flashStrength = 0;
    if (this.signalLight) {
      this.signalLight.intensity = 0;
      this.signalLight.visible = true;
    }
    if (typeof document !== "undefined") document.documentElement.dataset.cartaScene = "exterior";
    this.glowMaterials = [];
    this.obstacles = [];

    this.scene.background = new THREE.Color(chapter.palette.sky);
    this.scene.fog = new THREE.Fog(chapter.palette.fog, 22, 78);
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

  /** Sala della luce (c3_lanterna, c5_finale) o ritorno all'isola. */
  setScene(scene: StoryScene): void {
    const next: StoryScene = scene === "lampRoom" && this.lampRoom ? "lampRoom" : "exterior";
    if (next === this.stageScene) return;
    this.stageScene = next;
    if (typeof document !== "undefined") document.documentElement.dataset.cartaScene = next;
    if (next === "lampRoom" && this.lampRoom) {
      this.worldGroup.visible = false;
      this.player.group.visible = false;
      this.markerGroup.visible = false;
      this.lampRoom.group.visible = true;
      this.clearInput();
      this.nearby = null;
      this.callbacks.onNearby?.(null);
      this.interiorFocus = null;
      this.cameraPosition.set(0, 1.9, 3.0);
      this.cameraLook.set(0, 1.36, -0.25);
    } else {
      this.worldGroup.visible = true;
      this.player.group.visible = true;
      this.markerGroup.visible = this.inputEnabled && !this.cameraFocus;
      if (this.lampRoom) this.lampRoom.group.visible = false;
      this.interiorFocus = null;
    }
    if (this.signalLight) this.signalLight.visible = next === "exterior";
    this.updateCamera(0.2, true);
  }

  /** Lingua dei lampi: 1 lampo lungo (one), 2 o 3 lampi brevi. */
  playFlashSignal(code: SignalCode, correct = true): void {
    const count = code === "one" ? 1 : code === "two" ? 2 : 3;
    const long = code === "one";
    const pulse = long ? 0.95 : 0.3;
    const gap = 0.24;
    const start = this.flashClock + 0.08;
    const timeline: Array<{ start: number; end: number; strength: number }> = [];
    for (let index = 0; index < count; index += 1) {
      const begin = start + index * (pulse + gap);
      timeline.push({ start: begin, end: begin + pulse, strength: correct ? 1 : 0.45 });
    }
    this.flashTimeline = timeline;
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
    const w = 12.2 * scale;
    const d = 10.8 * scale;
    const r = 4.2 * scale;
    const s = new THREE.Shape();
    s.moveTo(-w + r, -d);
    s.lineTo(w - r, -d);
    s.quadraticCurveTo(w, -d, w, -d + r);
    s.lineTo(w, d - r);
    s.quadraticCurveTo(w, d, w - r, d);
    s.lineTo(-w + r, d);
    s.quadraticCurveTo(-w, d, -w, d - r);
    s.lineTo(-w, -d + r);
    s.quadraticCurveTo(-w, -d, -w + r, -d);
    return s;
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
    // Isola di Sale: lastricato in pietra (texture generate in Blender, tinte
    // dal capitolo) su piattaforma estrusa con bordo di sabbia.
    const wet = chapter.weather === "rain";
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: chapter.palette.ground,
      roughness: wet ? 0.4 : chapter.weather === "night" ? 0.66 : 0.93,
      metalness: 0.0
    });
    groundMaterial.envMapIntensity = wet ? 1.25 : 0.55;
    this.groundMaterial = groundMaterial;
    this.groundTint = chapter.palette.ground;
    this.ensureGroundMaps();
    this.applyGroundMapsNow();

    // spiaggia e scogliera (geometrie piane/estrusa senza bevel: niente
    // triangoli mancanti sul cappello dell'isola)
    const sand = new THREE.Mesh(
      this.shapeGeometry(1.06),
      new THREE.MeshStandardMaterial({ color: 0xd9c7a4, roughness: 0.96 })
    );
    sand.position.y = -0.035;
    sand.receiveShadow = true;
    this.worldGroup.add(sand);

    const cliffGeo = this.islandCliffGeometry(1.025, 0.95);
    cliffGeo.computeBoundingBox();
    const cliff = new THREE.Mesh(
      cliffGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c5b52, roughness: 0.95 })
    );
    cliff.position.y = -0.06 - (cliffGeo.boundingBox?.max.y ?? 0);
    cliff.receiveShadow = true;
    this.worldGroup.add(cliff);

    const island = new THREE.Mesh(this.shapeGeometry(1), groundMaterial);
    island.position.y = 0.02;
    island.receiveShadow = true;
    this.worldGroup.add(island);

    // Mare: riflessione planare reale su GPU desktop (profilo Alta),
    // normal map + ambiente su mobile/WebGL software.
    const reflective = this.profile.reflectiveWater
      ? createReflectiveWater(
          chapter.palette.water,
          chapter.palette.sun,
          this.scene.fog as THREE.Fog | null,
          70,
          96,
          -2
        )
      : null;
    this.water = reflective ?? createWater(chapter.palette.water, 70, 96, -2);
    this.worldGroup.add(this.water.mesh);

    // costa lontana all'orizzonte
    const coastMat = new THREE.MeshStandardMaterial({ color: chapter.palette.fog, roughness: 1 });
    for (const [x, z, w, h] of [
      [-34, -30, 26, 1.4],
      [-9, -36, 22, 1.9],
      [18, -33, 28, 1.4],
      [40, -28, 18, 1.0],
      [-52, -24, 16, 1.1]
    ] as const) {
      const coast = new THREE.Mesh(new THREE.BoxGeometry(w, h, 5), coastMat);
      coast.position.set(x, h / 2 - 0.12, z);
      this.worldGroup.add(coast);
    }
    this.worldGroup.add(createDistantLights());

    // architettura dell'isola
    const lighthouse = createLighthouse(chapter.palette.accent);
    lighthouse.position.set(0, 0.02, -5.2);
    this.worldGroup.add(lighthouse);

    // fascio rotante del faro (additivo, visibile soprattutto di notte e all'alba)
    const beamGroup = new THREE.Group();
    beamGroup.position.set(0, 10.55, -5.2);
    const beamOpacity =
      chapter.weather === "night" ? 0.3 : chapter.id === "bassaMarea" || chapter.id === "tavola" ? 0.13 : 0.045;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe2a8,
      transparent: true,
      opacity: beamOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false
    });
    for (const ry of [0, Math.PI]) {
      const coneGeo = new THREE.ConeGeometry(2.7, 26, 16, 1, true);
      coneGeo.translate(0, -13, 0);
      coneGeo.rotateZ(Math.PI / 2);
      const beam = new THREE.Mesh(coneGeo, beamMat);
      beam.rotation.y = ry;
      beam.renderOrder = 3;
      beamGroup.add(beam);
    }
    this.worldGroup.add(beamGroup);
    this.lighthouseBeam = beamGroup;
    this.beamBaseOpacity = beamOpacity;
    this.beamMaterials = [beamMat];

    const house = createKeeperHouse();
    house.position.set(-4.6, 0.02, -0.6);
    this.worldGroup.add(house);

    const workshop = createLensWorkshop();
    workshop.position.set(4.7, 0.02, -1.0);
    this.worldGroup.add(workshop);

    const shop = createShop(chapter.palette.accent);
    shop.position.set(-6.2, 0.02, 5.0);
    shop.rotation.y = -0.32;
    this.worldGroup.add(shop);

    const pier = createPier();
    pier.position.set(4.6, 0.02, 8.6);
    this.worldGroup.add(pier);

    const gozzo = createGozzo();
    gozzo.position.set(8.4, -0.3, 11.2);
    gozzo.rotation.y = 2.6;
    this.worldGroup.add(gozzo);
    this.gozzo = gozzo;

    const fortune = createFortune();
    fortune.position.set(7.9, 0.02, 4.4);
    fortune.rotation.y = -0.5;
    this.worldGroup.add(fortune);

    const saltPan = createSaltPan();
    saltPan.position.set(-7.2, 0.02, 8.0);
    saltPan.rotation.y = 0.2;
    this.worldGroup.add(saltPan);

    const bench = createBench();
    bench.position.set(6.9, 0.02, 1.3);
    bench.rotation.y = -0.4;
    this.worldGroup.add(bench);

    const netRack = createNetRack();
    netRack.position.set(-8.3, 0.02, 1.2);
    netRack.rotation.y = 0.35;
    this.worldGroup.add(netRack);

    const crates = createCrates();
    crates.position.set(7.5, 0.02, 7.5);
    crates.rotation.y = -0.3;
    this.worldGroup.add(crates);

    const jarShelf = createJarShelf();
    jarShelf.position.set(-2.8, 0.02, 1.5);
    jarShelf.rotation.y = 0.18;
    this.worldGroup.add(jarShelf);

    const signpost = createSignpost();
    signpost.position.set(1.9, 0.02, 6.4);
    signpost.rotation.y = 0.12;
    this.worldGroup.add(signpost);

    const tidePools = createTidePools();
    tidePools.position.set(-2.0, 0.02, 8.1);
    tidePools.rotation.y = 0.4;
    this.worldGroup.add(tidePools);

    const clothesline = createClothesline();
    clothesline.position.set(-8.4, 0.02, -1.0);
    clothesline.rotation.y = Math.PI / 2;
    this.worldGroup.add(clothesline);

    const buoys = createBuoys();
    buoys.position.set(6.9, 0.02, 8.6);
    buoys.rotation.y = 0.5;
    this.worldGroup.add(buoys);

    const driftwood = createDriftwood();
    driftwood.position.set(-8.6, 0.02, 7.2);
    driftwood.rotation.y = 0.8;
    this.worldGroup.add(driftwood);

    const driftwood2 = createDriftwood();
    driftwood2.position.set(8.9, 0.02, -0.4);
    driftwood2.rotation.y = 2.1;
    this.worldGroup.add(driftwood2);

    for (const [x, z, s, ry] of [
      [-10.3, -3.2, 0.8, 0.4],
      [-9.8, 4.2, 1.05, 1.3],
      [-9.0, 8.4, 0.9, 2.2],
      [-2.0, 10.1, 1.0, 0.9],
      [7.8, 9.6, 0.85, 1.7],
      [9.9, 6.4, 0.8, 0.2],
      [10.6, 1.2, 0.95, 2.6],
      [9.9, -3.8, 1.0, 1.1],
      [6.2, -8.0, 0.9, 0.6],
      [0.0, -9.8, 1.0, 1.9],
      [-6.2, -8.4, 0.85, 2.8],
      [-9.6, -6.8, 0.9, 0.9]
    ] as const) {
      const rocks = createRocks();
      rocks.position.set(x, 0.02, z);
      rocks.rotation.y = ry;
      rocks.scale.setScalar(s);
      this.worldGroup.add(rocks);
    }

    for (const [x, z, ry] of [
      [7.0, 8.3, 0.8],
      [-2.6, 9.0, 2.2],
      [-8.9, -3.9, -0.5],
      [9.7, 2.9, 1.4]
    ] as const) {
      const gulls = createGulls();
      gulls.position.set(x, 0.02, z);
      gulls.rotation.y = ry;
      this.worldGroup.add(gulls);
    }

    const seaGrass = createSeaGrass();
    this.worldGroup.add(seaGrass);

    // luci calde lungo il sentiero e i punti di scena
    for (const [x, z, ry] of [
      [-2.3, 4.9, 0.2],
      [2.4, 2.0, 2.9]
    ] as const) {
      const post = createLampPost(0xffd27a);
      post.position.set(x, 0.02, z);
      post.rotation.y = ry;
      this.worldGroup.add(post);
    }
    for (const [x, z] of [[-1.3, -0.3], [2.7, 6.3], [-4.1, 3.0]] as const) {
      const lantern = createLantern(0xffd27a);
      lantern.position.set(x, 0.02, z);
      lantern.scale.setScalar(0.82);
      this.worldGroup.add(lantern);
    }

    // Mondo vivo: gabbiani, ferro-barca all'orizzonte, pioggia/pozzanghere,
    // lanterne di carta sul mare nell'ultima notte.
    if (chapter.weather !== "rain" && chapter.weather !== "night") {
      this.gullsFlock = new GullFlock(5);
      this.worldGroup.add(this.gullsFlock.group);
    }
    this.ferry = new Ferry();
    this.worldGroup.add(this.ferry.group);
    if (chapter.weather === "rain") {
      this.puddles = new Puddles(Math.max(4, Math.round(10 * this.profile.particleScale)));
      this.worldGroup.add(this.puddles.group);
    }
    if (chapter.id === "ultimaGuardia") {
      this.seaLanterns = new SeaLanterns(
        Math.max(8, Math.round(18 * this.profile.particleScale))
      );
      this.worldGroup.add(this.seaLanterns.group);
    }

    // Dressing per capitolo: fiori di campo nelle giornate serene, lanterne
    // di carta lungo il sentiero nell'ultima notte.
    if (chapter.id === "bassaMarea" || chapter.id === "paese" || chapter.id === "tavola") {
      const petalColors = [0xe86a6a, 0xf2c15e, 0xf4f0e4, 0xd98a5a];
      const petalMats = petalColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x5f7f52, roughness: 0.9 });
      const spots: Array<[number, number]> = [
        [-1.7, 2.2], [3.5, 2.3], [-1.5, 4.3], [2.1, 6.6], [-3.8, 7.3], [5.6, 4.1], [-6.9, 2.2],
        [7.9, 1.8], [-0.9, 8.4], [2.7, 8.6], [-4.6, 2.9], [8.6, 6.7]
      ];
      spots.forEach(([x, z], idx) => {
        const patch = new THREE.Group();
        for (let k = 0; k < 5; k += 1) {
          const a = k * 1.3 + idx;
          const r = 0.16 + (k % 2) * 0.1;
          const px = Math.cos(a) * r;
          const pz = Math.sin(a) * r;
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.28, 4), stemMat);
          stem.position.set(px, 0.14, pz);
          patch.add(stem);
          const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 0), petalMats[(idx + k) % petalMats.length]);
          flower.position.set(px, 0.3, pz);
          patch.add(flower);
        }
        patch.position.set(x, 0.02, z);
        this.worldGroup.add(patch);
      });
    }
    if (chapter.id === "ultimaGuardia") {
      for (const [x, z] of [
        [-2.2, 1.2], [-2.2, 2.8], [-2.2, 4.4], [2.2, 4.0], [2.2, 5.6], [2.2, 7.2], [0.1, -0.4], [3.6, 6.6]
      ] as const) {
        const lantern = createLantern(0xffd27a);
        lantern.position.set(x, 0.02, z);
        lantern.scale.setScalar(0.62);
        this.worldGroup.add(lantern);
      }
    }

    this.obstacles = [
      { kind: "circle", x: 0, z: -5.2, r: 3.0 },
      { kind: "rect", x: -4.6, z: -0.6, w: 5.4, d: 4.4 },
      { kind: "rect", x: 4.7, z: -1.0, w: 3.9, d: 3.0 },
      { kind: "rect", x: -6.2, z: 5.0, w: 4.0, d: 3.4 },
      { kind: "rect", x: 7.9, z: 4.4, w: 4.4, d: 2.3 },
      { kind: "circle", x: 6.9, z: 1.3, r: 0.65 },
      { kind: "circle", x: 7.5, z: 7.5, r: 0.8 },
      { kind: "circle", x: -2.8, z: 1.5, r: 0.55 },
      { kind: "circle", x: 1.9, z: 6.4, r: 0.45 },
      { kind: "circle", x: 6.9, z: 8.6, r: 0.6 },
      { kind: "circle", x: -7.2, z: 8.0, r: 1.8 }
    ];

    // Materiali che brillano: flicker per-istanza di lanterne e finestre.
    this.glowMaterials = [];
    this.worldGroup.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (
          material instanceof THREE.MeshStandardMaterial &&
          material.emissiveIntensity >= 1 &&
          !material.userData.flicker
        ) {
          material.userData.flicker = true;
          material.userData.base = material.emissiveIntensity;
          material.userData.phase = Math.random() * Math.PI * 2;
          this.glowMaterials.push(material);
        }
      }
    });
  }

  private buildChapterProps(chapter: Chapter): void {
    if (chapter.weather === "rain") {
      this.rain = new Rain(
        Math.max(200, Math.round(1600 * this.profile.particleScale))
      );
      this.worldGroup.add(this.rain.points);
    }
    if (chapter.id === "temporale" || chapter.id === "ultimaGuardia") {
      this.lampRoom = createLampRoom(chapter);
      this.lampRoom.group.visible = false;
      this.scene.add(this.lampRoom.group);
    }
  }

  private buildActors(chapter: Chapter): void {
    chapter.actors.forEach((placement) => {
      if (placement.character === "vittoria" || placement.character === "narrator") return;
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
    this.markerGroup.visible = enabled && !this.cameraFocus && this.stageScene === "exterior";
    if (!enabled) {
      this.keys.clear();
      this.joystick.x = 0;
      this.joystick.z = 0;
    }
  }

  focusDialogue(character: CharacterId | null): void {
    if (this.stageScene === "lampRoom") {
      this.interiorFocus = character === "ada" || character === "vittoria" || character === "lia" ? character : null;
      return;
    }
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
    if (this.stageScene === "lampRoom") {
      this.interiorFocus = null;
      return;
    }
    this.cameraFocus = null;
    this.markerGroup.visible = this.inputEnabled && this.stageScene === "exterior";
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
    if (this.stageScene === "lampRoom") {
      const portrait = this.camera.aspect < 0.85;
      let px = 0;
      let py = 1.92;
      let pz = portrait ? 3.85 : 3.0;
      let lx = 0;
      let ly = 1.38;
      let lz = -0.25;
      if (this.interiorFocus === "ada") {
        px = -0.82;
        py = 1.7;
        pz = portrait ? 3.1 : 2.5;
        lx = -1.18;
        ly = 1.3;
        lz = 0.45;
      } else if (this.interiorFocus === "vittoria") {
        px = 0.82;
        py = 1.7;
        pz = portrait ? 3.1 : 2.5;
        lx = 1.18;
        ly = 1.3;
        lz = 0.45;
      } else if (this.interiorFocus === "lia") {
        px = -0.5;
        py = 1.72;
        pz = portrait ? 3.2 : 2.55;
        lx = -2.05;
        ly = 1.22;
        lz = -0.95;
      }
      const targetPos = new THREE.Vector3(px, py, pz);
      const targetLook = new THREE.Vector3(lx, ly, lz);
      const lerp = snap ? 1 : Math.min(1, dt * 3.2);
      this.cameraPosition.lerp(targetPos, lerp);
      this.cameraLook.lerp(targetLook, lerp);
      this.camera.position.copy(this.cameraPosition);
      this.camera.lookAt(this.cameraLook);
      const targetFov = portrait ? 78 : 46;
      if (this.camera.fov !== targetFov) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }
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

  private updateFlashSignal(): void {
    let flash = 0;
    for (const pulse of this.flashTimeline) {
      if (this.flashClock >= pulse.start && this.flashClock <= pulse.end) {
        const span = Math.max(0.001, pulse.end - pulse.start);
        const t = Math.min(1, Math.max(0, (this.flashClock - pulse.start) / span));
        flash = Math.max(flash, pulse.strength * Math.sin(Math.PI * t));
      }
    }
    this.flashStrength = flash;
    if (this.signalLight) {
      this.signalLight.intensity = this.stageScene === "exterior" ? flash * 160 : 0;
    }
    for (const material of this.beamMaterials) {
      material.opacity = this.beamBaseOpacity + flash * 0.55;
    }
    if (this.lampRoom) {
      this.lampRoom.lensCore.emissiveIntensity = 1.8 + flash * 6.5;
      this.lampRoom.lensLight.intensity = 26 + flash * 120;
    }
  }

  update(dt: number): void {
    if (this.disposed || !this.chapter || this.contextLost) return;
    this.adaptQuality(dt);
    this.time += dt;
    this.flashClock += dt;
    this.updateFlashSignal();
    this.water?.update(this.time);
    this.rain?.update(dt);
    this.seaLanterns?.update(this.time);
    this.ferry?.update(this.time);
    this.gullsFlock?.update(this.time);
    this.puddles?.update(this.time);
    if (this.lighthouseBeam) this.lighthouseBeam.rotation.y = this.time * 0.32;
    if (this.gozzo) {
      this.gozzo.position.y = -0.3 + Math.sin(this.time * 0.9) * 0.05;
      this.gozzo.rotation.z = Math.sin(this.time * 1.1 + 0.4) * 0.025;
      this.gozzo.rotation.x = Math.sin(this.time * 0.8) * 0.02;
    }
    for (const material of this.glowMaterials) {
      const { base, phase } = material.userData as { base: number; phase: number };
      material.emissiveIntensity =
        base * (0.86 + 0.1 * Math.sin(this.time * 3.1 + phase) + 0.04 * Math.sin(this.time * 11 + phase * 2));
    }
    if (this.stageScene === "lampRoom" && this.lampRoom) {
      this.moving = false;
      this.lampRoom.actors.forEach((rig) => rig.update(dt, false, this.time));
      this.lampRoom.lensGlass.emissiveIntensity = 0.16 + Math.sin(this.time * 2.2) * 0.02 + this.flashStrength * 0.65;
      this.updateCamera(dt);
      this.renderFrame();
      return;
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
    this.water?.dispose();
    this.rain?.dispose();
    disposeEnvironment(this.scene);
    this.post?.dispose();
    this.post = null;
    if (this.lampRoom) {
      disposeGroup(this.lampRoom.group);
      this.scene.remove(this.lampRoom.group);
      this.lampRoom = null;
    }
    if (this.signalLight) {
      this.scene.remove(this.signalLight);
      this.signalLight.dispose();
      this.signalLight = null;
    }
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
