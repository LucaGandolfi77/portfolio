import * as THREE from "three";
import type { Chapter, CharacterId, Hotspot } from "../data/types";
import { createCharacter, type CharacterRig } from "./characters";
import { clearRay, type Solid } from "./collision";
import { FAR_HOUSES, LANTERN_ROWS, LAYOUT, PAGODA } from "./layout";
import { LanternGlow, LanternRiver, LanternStrings } from "./lanterns";
import { SUN, lampsOf, sunOf } from "./lightscene";
import { LightDresser, lightOf } from "./light";
import { buildPlacement, createColliderOverlay } from "./setpieces";
import { Stage, type Body, type Walker } from "./stage";
import { applyEnvironment, disposeEnvironment } from "./environment";
import { CinematicPost } from "./post";
import {
  collectHardwareInfo,
  maxPixelRatio,
  resolveProfile,
  type QualityProfile
} from "./quality";
import {
  BirdFlock,
  Fireflies,
  KoiPond,
  Maglev,
  Puddles,
  Rain,
  Sampan,
  createBridge,
  createDistantLights,
  createEmbankment,
  createGrassTufts,
  createHouse,
  createLilyPads,
  createSkyDome,
  createSkyline,
  createStonePath,
  createWater,
  createLotus,
  createPagoda,
  createReflectiveWater,
  type WaterLike,
  createLightPool,
  createUmbrella
} from "./props";

export interface WorldCallbacks {
  onNearby?: (hotspot: Hotspot | null) => void;
  onReady?: () => void;
  /** WebGL context perso (tipico su iOS sotto pressione di memoria). */
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const CAMERA_DISTANCE = 6.8;
const CAMERA_HEIGHT = 3.8;
/** Aria attorno alla telecamera e distanza minima fra due che parlano. */
const CAMERA_R = 0.24;
const TALK_GAP = 1.15;
/** Mostra gli ingombri: `?colliders=1`. */
const SHOW_COLLIDERS = typeof location !== "undefined" && new URLSearchParams(location.search).has("colliders");

/** Pali e arbusti non spostano la telecamera: si vede oltre. */
const blocksView = (solid: Solid): boolean =>
  solid.y1 > 1.5 && (solid.r !== undefined ? solid.r > 0.9 : Math.max(solid.hw ?? 0, solid.hd ?? 0) > 0.6);

function disposeGroup(group: THREE.Object3D): void {
  group.traverse((child) => {
    // anche la mappa delle ombre è memoria della scheda grafica
    if (child instanceof THREE.DirectionalLight) child.dispose();
    if (child instanceof THREE.Points) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      return;
    }
    if (child instanceof THREE.Mesh) {
      // I clone del kit Blender condividono geometrie/materiali col template
      // GLB (vedi kit.ts): si dispone solo dei materiali ritinteggiati propri.
      if (child.userData.setaKitShared) {
        const shared = child.material;
        const owned = (Array.isArray(shared) ? shared : [shared]).filter(
          (entry) => entry.userData.setaKitOwned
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

/** Piano di 80×50 m con macchie larghe di umidità e di sole: nasconde la ripetizione delle lastre. */
function paintedGround(): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(80, 50, 80, 50);
  const at = geometry.getAttribute("position");
  const colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) {
    const x = at.getX(i);
    const y = at.getY(i);
    const wave =
      Math.sin(x * 0.31 + 1.7 * Math.sin(y * 0.23)) + Math.sin(y * 0.42 + 1.3 * Math.sin(x * 0.19 + 2)) + 0.6 * Math.sin(x * 0.83 + y * 0.71);
    const shade = 0.94 + wave * 0.032;
    // il muschio raffredda le zone in ombra
    colors[i * 3] = shade;
    colors[i * 3 + 1] = 0.955 + wave * 0.018;
    colors[i * 3 + 2] = 0.95 + wave * 0.012;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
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
  private player: CharacterRig;
  private stage: Stage | null = null;
  private viewSolids: Solid[] = [];
  /** Chi parla con Mei, e chi sta parlando ora. */
  private partner: CharacterRig | null = null;
  private speaker: CharacterRig | null = null;
  private speechLeft = 0;
  private boom = 1;
  private actors = new Map<CharacterId, CharacterRig>();
  private markers = new Map<string, THREE.Group>();
  private hotspots: Hotspot[] = [];
  private nearby: Hotspot | null = null;
  private chapter: Chapter | null = null;
  private water: WaterLike | null = null;
  private rain: Rain | null = null;
  private lanternRiver: LanternRiver | null = null;
  private lanternStrings: LanternStrings | null = null;
  private lanternGlow: LanternGlow | null = null;
  /** Il canale specchia davvero (profilo Alta). */
  private mirror = false;
  private koi: KoiPond | null = null;
  private maglev: Maglev | null = null;
  private sampan: Sampan | null = null;
  private birds: BirdFlock | null = null;
  private fireflies: Fireflies | null = null;
  private puddles: Puddles | null = null;
  private walkers: Array<{ rig: CharacterRig; body: Walker }> = [];
  /** Luce precalcolata del capitolo, se c'è. */
  private dresser: LightDresser | null = null;
  private glowMaterials: THREE.MeshStandardMaterial[] = [];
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
  private readonly eyes = new THREE.Vector3();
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
    if (typeof document !== "undefined") {
      document.documentElement.dataset.setaQuality = this.profile.tier;
      document.documentElement.dataset.setaPerf = "full";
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
    this.renderer.toneMappingExposure = 1.02;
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
    this.player = createCharacter("mei", this.reducedMotion);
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
    if (this.chapter) {
      const mei = this.stage?.player;
      this.loadChapter(this.chapter, this.hotspots);
      if (mei && this.stage) {
        Object.assign(this.stage.player, mei);
        this.player.setPosition(mei.x, mei.z);
        this.player.setRotation(mei.heading);
        this.updateCamera(0.2, true);
      }
    }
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
      document.documentElement.dataset.setaResolution = ratio.toFixed(2);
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
    if (typeof document !== "undefined") document.documentElement.dataset.setaPerf = "scaled";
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

    this.clearPeople();
    disposeGroup(this.worldGroup);
    disposeGroup(this.lightGroup);
    disposeGroup(this.markerGroup);
    this.markers.clear();
    this.scene.remove(this.worldGroup, this.lightGroup, this.markerGroup);
    this.worldGroup = new THREE.Group();
    this.lightGroup = new THREE.Group();
    this.markerGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.lightGroup, this.markerGroup);

    this.water?.dispose();
    this.rain?.dispose();
    this.water = null;
    this.dresser?.clear();
    const baked = lightOf(chapter.id);
    this.dresser = baked ? new LightDresser(baked) : null;
    if (typeof document !== "undefined") document.documentElement.dataset.setaLight = baked ? "baked" : "live";
    this.rain = null;
    this.lanternRiver = null;
    this.lanternStrings = null;
    this.lanternGlow = null;
    this.koi = null;
    this.maglev = null;
    this.sampan = null;
    this.birds = null;
    this.fireflies = null;
    this.puddles = null;
    this.glowMaterials = [];

    this.scene.background = new THREE.Color(chapter.palette.sky);
    this.scene.fog = new THREE.Fog(chapter.palette.fog, 22, 78);
    this.worldGroup.add(createSkyDome(chapter.palette.sky, chapter.palette.fog));
    this.buildLighting(chapter);
    // Environment map secondo il profilo (assente nel livello Bassa).
    if (this.profile.environment) {
      applyEnvironment(this.renderer, this.scene, chapter.id, this.profile.envResolution);
    }
    // Disposizione e ingombri dallo stesso elenco: ciò che si vede è ciò che ferma.
    const stage = new Stage(chapter);
    this.stage = stage;
    this.viewSolids = stage.solids.filter(blocksView);
    this.buildBase(chapter);
    this.buildChapterProps(chapter);
    this.dresser?.dress(this.worldGroup);
    this.collectGlow();
    this.buildPeople(chapter, stage);
    if (SHOW_COLLIDERS) this.worldGroup.add(createColliderOverlay(stage.solids, stage.hard));
    this.setHotspots(hotspots);
    this.boom = 1;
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
    // Tinte del capitolo stemperate: il sole colora, non tinge tutto dello stesso arancio.
    const soft = (hex: number, white: number, toward = 0xffffff): THREE.Color =>
      new THREE.Color(hex).lerp(new THREE.Color(toward), white);
    const { palette, weather } = chapter;
    const night = weather === "night";
    const rain = weather === "rain";
    this.lightGroup.add(
      new THREE.HemisphereLight(
        night ? 0x7d9cc4 : soft(palette.sky, 0.45, 0xdcebff),
        soft(palette.ground, 0.25),
        night ? 1.15 : rain ? 1.5 : 1.25
      )
    );
    this.lightGroup.add(new THREE.AmbientLight(soft(palette.ambient, 0.3), night ? 0.5 : 0.3));
    const { color, white, power } = sunOf(chapter);
    const sun = new THREE.DirectionalLight(soft(color, white), power);
    sun.position.set(...SUN.from);
    sun.target.position.set(...SUN.to);
    sun.castShadow = this.profile.shadows !== "none";
    sun.shadow.mapSize.setScalar(this.profile.shadowMapSize);
    sun.shadow.camera.left = -19;
    sun.shadow.camera.right = 19;
    sun.shadow.camera.top = 17;
    sun.shadow.camera.bottom = -17;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 50;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.07;
    this.lightGroup.add(sun, sun.target);
    // Il resto (lampade, cielo, rimbalzi) è già nella luce precalcolata. Sotto la
    // pioggia resta il controluce: è lui a far brillare le lastre bagnate.
    if (this.dresser && !rain) return;
    const fill = new THREE.DirectionalLight(soft(0x8fd9d2, 0.35), night ? 0.5 : 0.45);
    fill.position.set(-10, 8, -14);
    this.lightGroup.add(fill);
    if (!this.dresser && (night || rain)) {
      const warm = new THREE.PointLight(0xf2b45e, night ? 34 : 18, 26, 1.8);
      warm.position.set(0, 3.2, night ? 1 : -3);
      this.lightGroup.add(warm);
    }
  }

  private applyGroundMapsNow(): void {
    const material = this.groundMaterial;
    if (!material) return;
    material.color.setHex(this.groundTint);
    material.map = this.groundDetail;
    material.normalMap = this.groundNormal;
    if (this.groundNormal) material.normalScale.set(0.5, 0.5);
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
        texture.repeat.set(16, 10);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.profile.groundAnisotropy;
        this.groundDetail = texture;
        this.applyGroundMapsNow();
      },
      undefined,
      () => {}
    );
    loader.load(
      `${base}art/ground-normal.webp`,
      (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(16, 10);
        texture.anisotropy = this.profile.groundAnisotropy;
        this.groundNormal = texture;
        this.applyGroundMapsNow();
      },
      undefined,
      () => {}
    );
  }

  private buildBase(chapter: Chapter): void {
    // Terreno con lastre in pietra (texture generate in Blender, tinte dal
    // capitolo): parte dal colore piatto e aggiorna quando le mappe arrivano.
    const wet = chapter.weather === "rain";
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: chapter.palette.ground,
      roughness: wet ? 0.38 : chapter.weather === "night" ? 0.66 : 0.93,
      metalness: 0.0
    });
    groundMaterial.envMapIntensity = wet ? 1.25 : 0.55;
    this.groundMaterial = groundMaterial;
    this.groundTint = chapter.palette.ground;
    this.ensureGroundMaps();
    this.applyGroundMapsNow();
    groundMaterial.vertexColors = true;
    const ground = new THREE.Mesh(paintedGround(), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Acqua: riflessione planare reale solo nel profilo Alta, normal map +
    // ambiente su Media/Bassa (mobile/iPhone).
    const reflective = this.profile.reflectiveWater
      ? createReflectiveWater(
          chapter.palette.water,
          // di notte è la luna a toccare l'acqua: il giallo delle lampade la farebbe fangosa
          chapter.weather === "night" ? 0x2f4d66 : chapter.palette.sun,
          this.scene.fog as THREE.Fog | null,
          7.2,
          58,
          -9
        )
      : null;
    this.mirror = reflective !== null;
    this.water = reflective ?? createWater(chapter.palette.water, 7.2, 58, -9);
    this.water.mesh.userData.setaOwnLight = true;
    this.worldGroup.add(this.water.mesh);
    this.worldGroup.add(createEmbankment(0x8f8a7b));
    this.worldGroup.add(createBridge(0x8f8a7b, chapter.palette.accent));
    this.worldGroup.add(createStonePath());
    this.worldGroup.add(createGrassTufts());
    this.worldGroup.add(createLilyPads());

    const skyline = createSkyline();
    this.worldGroup.add(skyline);
    this.worldGroup.add(createDistantLights());
    this.maglev = new Maglev();
    this.worldGroup.add(this.maglev.group);

    // Mondo vivo: sampan sul canale, stormi di giorno, lucciole e pozzanghere
    // di notte/pioggia, passanti sul sentiero.
    this.sampan = new Sampan();
    this.worldGroup.add(this.sampan.group);
    if (chapter.weather !== "rain" && chapter.weather !== "night") {
      this.birds = new BirdFlock(5);
      this.worldGroup.add(this.birds.group);
    }
    if (chapter.weather === "night" || chapter.weather === "rain") {
      const baseFireflies = chapter.weather === "night" ? 48 : 20;
      this.fireflies = new Fireflies(
        Math.max(8, Math.round(baseFireflies * this.profile.particleScale))
      );
      this.worldGroup.add(this.fireflies.points);
    }
    if (chapter.weather === "rain") {
      this.puddles = new Puddles(Math.max(4, Math.round(10 * this.profile.particleScale)));
      this.worldGroup.add(this.puddles.group);
    }
    for (const { x, z, rot, width, depth, height } of FAR_HOUSES) {
      const house = createHouse(width, depth, height, 0xe8ddc8, 0x394240, chapter.palette.accent);
      house.position.set(x, 0, z);
      // Fronti (+z: porta, finestra, lanterna) verso la città e la camera.
      house.rotation.y = rot;
      this.worldGroup.add(house);
    }

    for (const x of [-6.5, 2.5, 11.5]) {
      const lotus = createLotus();
      lotus.position.set(x, 0, -6.3);
      this.worldGroup.add(lotus);
    }
    const pagoda = createPagoda();
    pagoda.position.set(PAGODA.x, 0, PAGODA.z);
    pagoda.scale.setScalar(PAGODA.scale);
    this.worldGroup.add(pagoda);

  }

  private buildChapterProps(chapter: Chapter): void {
    for (const place of LAYOUT[chapter.id]) {
      if (place.kind === "koiPond") {
        this.koi = new KoiPond();
        this.koi.group.position.set(place.x, 0, place.z);
        this.worldGroup.add(this.koi.group);
        continue;
      }
      const object = buildPlacement(place, chapter);
      if (object) this.worldGroup.add(object);
    }
    if (chapter.weather === "rain") {
      this.rain = new Rain(Math.max(200, Math.round(1600 * this.profile.particleScale)));
      this.worldGroup.add(this.rain.points);
    }
    if (chapter.id === "lanterne") {
      this.lanternRiver = new LanternRiver(Math.max(12, Math.round(32 * this.profile.particleScale)));
      this.worldGroup.add(this.lanternRiver.group);
      this.lanternStrings = new LanternStrings();
      // In Alta lo specchio e il bagliore del post ci sono già.
      this.lanternGlow = new LanternGlow(this.lanternRiver, lampsOf(chapter.id), !this.mirror, this.post ? 0.45 : 0.55);
      this.worldGroup.add(this.lanternStrings.group, this.lanternGlow.group);
    }
    if (!this.dresser) this.addLightPools(chapter);
  }

  /** Di notte e sotto la pioggia le lanterne scaldano il selciato attorno a sé. */
  private addLightPools(chapter: Chapter): void {
    if (chapter.weather !== "night" && chapter.weather !== "rain") return;
    const strength = chapter.weather === "night" ? 0.24 : 0.17;
    const add = (x: number, z: number, radius: number): void => {
      const pool = createLightPool(0xffb568, radius, strength);
      pool.position.x = x;
      pool.position.z = z;
      this.worldGroup.add(pool);
    };
    for (const place of LAYOUT[chapter.id]) {
      if (place.kind === "lanternPost") {
        const rot = place.rot ?? 0;
        add(place.x + Math.cos(rot) * 0.62, place.z - Math.sin(rot) * 0.62, 3.4);
      } else if (place.kind === "stoneLantern") add(place.x, place.z, 1.7);
    }
    if (chapter.id === "lanterne") {
      for (const [x, ...stops] of LANTERN_ROWS) {
        for (let z = stops[0] + 1.4; z < stops[stops.length - 1]; z += 2.7) add(x, z, 2.9);
      }
    }
  }

  /** Materiali che brillano: flicker per-istanza di lanterne e finestre. */
  private collectGlow(): void {
    const seen = new Set<THREE.Material>();
    this.worldGroup.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial) || seen.has(material)) continue;
        seen.add(material);
        const base = (material.userData.base as number | undefined) ?? material.emissiveIntensity;
        if (base < 1) continue;
        material.userData.base = base;
        material.userData.phase ??= Math.random() * Math.PI * 2;
        this.glowMaterials.push(material);
      }
    });
  }

  private clearPeople(): void {
    this.actors.forEach((rig) => rig.dispose());
    this.actors.clear();
    for (const walker of this.walkers) walker.rig.dispose();
    this.walkers = [];
    this.partner = null;
    this.speaker = null;
  }

  private buildPeople(chapter: Chapter, stage: Stage): void {
    // Mei rinasce a ogni capitolo: se il suo modello è arrivato dopo, lo prende qui.
    this.player.dispose();
    this.player = createCharacter("mei", this.reducedMotion);
    this.scene.add(this.player.group);
    const place = (rig: CharacterRig, body: Body): void => {
      rig.setPosition(body.x, body.z);
      rig.setRotation(body.heading);
    };
    place(this.player, stage.player);
    for (const body of stage.actors) {
      const rig = createCharacter(body.id, this.reducedMotion);
      place(rig, body);
      if (body.id === "chen" && chapter.id !== "giardino") rig.stance = "write";
      if (body.id === "nainai" && chapter.weather === "rain") {
        rig.stance = "hold";
        const closed = createUmbrella(chapter.palette.accent, false);
        closed.rotation.set(0, 0, 0.5);
        closed.userData.offset = new THREE.Vector3(0.1, -0.22, 0.16);
        rig.carry(closed, "chest");
      }
      this.scene.add(rig.group);
      this.actors.set(body.id as CharacterId, rig);
    }
    const papers = [0xc65d3b, 0x6d8f9c, 0xd8a24a];
    this.walkers = stage.walkers.map((body, index) => {
      const rig = createCharacter(body.id, this.reducedMotion);
      place(rig, body);
      if (chapter.weather === "rain") {
        rig.stance = "umbrella";
        const open = createUmbrella(papers[index % papers.length]);
        open.userData.offset = new THREE.Vector3(0, 0.02, 0);
        rig.carry(open);
      }
      this.scene.add(rig.group);
      return { rig, body };
    });
    for (const rig of [this.player, ...this.actors.values(), ...this.walkers.map((walker) => walker.rig)]) this.dresser?.dress(rig.group);
  }

  private createMarker(hotspot: Hotspot): THREE.Group {
    const group = new THREE.Group();
    // sopra la testa di chi parla, mai davanti al viso
    const baseY = hotspot.kind === "talk" ? 2.12 : 1.45;
    group.position.set(hotspot.position[0], baseY, hotspot.position[2]);
    const material = new THREE.MeshStandardMaterial({
      color: hotspot.kind === "sit" ? 0x9fd7df : 0xf2c15e,
      emissive: hotspot.kind === "sit" ? 0x9fd7df : 0xf2c15e,
      emissiveIntensity: 2.2,
      roughness: 0.3,
      metalness: 0.1
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(hotspot.kind === "sit" ? 0.12 : 0.14, 0), material);
    group.add(diamond);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.013, 8, 40),
      new THREE.MeshStandardMaterial({ color: 0xf2c15e, emissive: 0xf2c15e, emissiveIntensity: 1.4, transparent: true, opacity: 0.7 })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    group.userData.baseY = baseY;
    group.userData.phase = Math.random() * 6.28;
    group.userData.hotspotId = hotspot.id;
    this.markerGroup.add(group);
    return group;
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

  /**
   * Inquadra chi parla. `character` è il personaggio con cui si parla (null se
   * parla Mei o il narratore); `speech` dice chi muove la bocca e per quanto.
   */
  focusDialogue(character: CharacterId | null, speech?: { who: CharacterId; seconds: number }): void {
    const actor = character ? (this.actors.get(character) ?? null) : null;
    // Se comincia Mei o la voce narrante, l'interlocutore è chi le sta davanti.
    const company = actor ?? (this.partner ? null : this.companion());
    if (company && company !== this.partner) {
      this.partner = company;
      company.greet();
    }
    const partner = this.partner;
    const voice = speech?.who === "mei" ? this.player : speech ? (this.actors.get(speech.who) ?? null) : actor;
    this.speaker = voice;
    this.speechLeft = speech?.seconds ?? 2.4;
    this.faceEachOther();
    // Il lato resta lo stesso per tutta la conversazione: niente scavalcamenti.
    this.frameDialogue(partner && voice === this.player ? this.player : actor ?? partner, partner);
    this.markerGroup.visible = false;
  }

  /** La persona del punto d'interesse in cui si trova Mei, se c'è. */
  private companion(): CharacterRig | null {
    if (this.nearby?.kind !== "talk") return null;
    const player = this.player.group.position;
    let best: CharacterRig | null = null;
    let nearest = 3.4;
    this.actors.forEach((rig) => {
      const gap = rig.group.position.distanceTo(player);
      if (gap < nearest) {
        nearest = gap;
        best = rig;
      }
    });
    return best;
  }

  private faceEachOther(): void {
    if (!this.partner) return;
    const a = this.player.group.position;
    const b = this.partner.group.position;
    if (Math.hypot(a.x - b.x, a.z - b.z) < 0.05) return;
    this.player.turnTo(Math.atan2(b.x - a.x, b.z - a.z));
    this.partner.turnTo(Math.atan2(a.x - b.x, a.z - b.z));
  }

  private frameDialogue(subject: CharacterRig | null, partner: CharacterRig | null): void {
    const player = this.player.group.position;
    const target = subject?.group.position ?? player;
    const other = subject === this.player && partner ? partner.group.position : player;
    let ux = other.x - target.x;
    let uz = other.z - target.z;
    const length = Math.hypot(ux, uz);
    if (length < 0.1) {
      ux = Math.sin(this.player.group.rotation.y);
      uz = Math.cos(this.player.group.rotation.y);
    } else {
      ux /= length;
      uz /= length;
    }
    const flip = subject === this.player && partner ? -1 : 1;
    const close = this.camera.aspect < 1.15 && partner !== null;
    const midX = close ? target.x : (target.x + other.x) / 2;
    const midZ = close ? target.z : (target.z + other.z) / 2;
    const look = new THREE.Vector3(midX, close ? 1.3 : 1.2, midZ);
    let best: THREE.Vector3 | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;
    // si prova un lato, poi l'altro, poi angoli via via più larghi: vince la vista libera
    for (const [along, side] of close
      ? [[2.1, 1.3], [2.1, -1.3], [1.5, 1.9], [1.5, -1.9], [0.6, 2.4], [0.6, -2.4]]
      : [[0.9, 4.4], [0.9, -4.4], [-0.9, 4.4], [-0.9, -4.4], [3.2, 3.2], [3.2, -3.2]]) {
      const sx = -uz * side * flip;
      const sz = ux * side * flip;
      const at = new THREE.Vector3(midX + ux * along + sx, close ? 1.86 : 2.35, midZ + uz * along + sz);
      const free = clearRay(this.stage?.hard ?? [], look, at, CAMERA_R);
      // né davanti all'obiettivo né incollato alle spalle di chi è inquadrato
      const back = look.clone().addScaledVector(at.clone().sub(look), -0.7);
      const clear = this.sightClear(back, at, subject ?? this.player, partner);
      const score = free * 3 + (clear ? 1 : 0) + (side > 0 ? 0.2 : 0) - Math.abs(along - (close ? 2.1 : 0.9)) * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = at.lerpVectors(look, at, Math.max(0.35, free));
      }
    }
    if (best) this.cameraFocus = { position: best, look };
  }

  /** Nessun'altra persona fra la telecamera e chi parla. */
  private sightClear(from: THREE.Vector3, to: THREE.Vector3, ...except: Array<CharacterRig | null>): boolean {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length2 = dx * dx + dz * dz || 1;
    return [this.player, ...this.actors.values(), ...this.walkers.map((walker) => walker.rig)].every((rig) => {
      if (except.includes(rig)) return true;
      const p = rig.group.position;
      const t = Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.z - from.z) * dz) / length2));
      return Math.hypot(from.x + dx * t - p.x, from.z + dz * t - p.z) > 0.5;
    });
  }

  clearDialogueFocus(): void {
    this.cameraFocus = null;
    if (this.partner && this.stage) {
      const body = this.stage.actors.find((entry) => entry.id === this.partner?.id);
      if (body) this.partner.turnTo(body.heading);
    }
    this.partner = null;
    this.speaker = null;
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
    // Muri e tetti: la telecamera si accorcia subito e si riallunga piano.
    const free = clearRay(this.viewSolids, this.cameraLook, this.cameraPosition, CAMERA_R);
    this.boom = free < this.boom || snap ? free : Math.min(free, this.boom + dt * 0.9);
    this.camera.position.lerpVectors(this.cameraLook, this.cameraPosition, Math.max(0.035, this.boom));
    this.hideNearCamera();
    this.camera.lookAt(this.cameraLook);
    // FOV: 48 base, +10 durante il punch, che rientra in ~0.6 s.
    if (this.fovPunch > 0 || this.camera.fov !== 48) {
      this.fovPunch = Math.max(0, this.fovPunch - dt * 1.6);
      this.camera.fov = 48 + this.fovPunch * 10;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Chi finirebbe dentro l'obiettivo non si disegna. */
  private hideNearCamera(): void {
    const eye = this.camera.position;
    const check = (rig: CharacterRig): void => {
      const p = rig.group.position;
      rig.group.visible = eye.y > 2.3 || Math.hypot(eye.x - p.x, eye.z - p.z) > 0.72;
    };
    check(this.player);
    this.actors.forEach(check);
    for (const walker of this.walkers) check(walker.rig);
  }

  /** Direzione voluta dal giocatore, nel mondo. */
  private wantedMove(): { x: number; z: number } {
    let inputX = this.joystick.x;
    let inputZ = this.joystick.z;
    if (this.keys.has("a") || this.keys.has("arrowleft")) inputX -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) inputX += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) inputZ += 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) inputZ -= 1;
    const length = Math.hypot(inputX, inputZ);
    if (length <= 0.05) return { x: 0, z: 0 };
    inputX /= Math.max(1, length);
    inputZ /= Math.max(1, length);
    return {
      x: -Math.sin(this.yaw) * inputZ + Math.cos(this.yaw) * inputX,
      z: -Math.cos(this.yaw) * inputZ - Math.sin(this.yaw) * inputX
    };
  }

  private updatePeople(dt: number): void {
    const { stage, partner } = this;
    if (!stage) return;
    const talking = this.cameraFocus !== null;
    let move = { x: 0, z: 0 };
    if (talking && partner) {
      // Troppo vicini per parlarsi: Mei fa mezzo passo indietro.
      const dx = stage.player.x - partner.group.position.x;
      const dz = stage.player.z - partner.group.position.z;
      const gap = Math.hypot(dx, dz);
      if (gap < TALK_GAP && gap > 0.01) move = { x: (dx / gap) * 0.25, z: (dz / gap) * 0.25 };
    } else if (this.inputEnabled && !talking) move = this.wantedMove();
    stage.update(dt, move);
    const { player } = stage;
    this.moving = dt > 0 ? !talking && player.speed > 0.2 : this.moving;
    this.player.setPosition(player.x, player.z);
    if (talking) this.faceEachOther();
    else if (move.x || move.z) this.player.turnTo(player.heading);
    this.speechLeft = Math.max(0, this.speechLeft - dt);
    const speaks = (rig: CharacterRig): boolean => talking && this.speechLeft > 0 && this.speaker === rig;
    // Mei guarda chi le parla o chi ha vicino; gli altri guardano lei quando passa.
    let company: CharacterRig | null = partner;
    let nearest = 3.2;
    this.actors.forEach((rig) => {
      const gap = rig.group.position.distanceTo(this.player.group.position);
      if (!partner && gap < nearest) {
        nearest = gap;
        company = rig;
      }
      rig.update(dt, { speed: 0, talking: speaks(rig), look: gap < 4.5 ? this.player.eyes(this.eyes) : null });
    });
    this.player.update(dt, {
      speed: player.speed,
      talking: speaks(this.player),
      look: (company as CharacterRig | null)?.eyes(this.eyes) ?? null
    });
    for (const { rig, body } of this.walkers) {
      rig.setPosition(body.x, body.z);
      rig.setRotation(body.heading);
      const gap = Math.hypot(body.x - player.x, body.z - player.z);
      rig.update(dt, { speed: body.speed, look: gap < 2.4 ? this.player.eyes(this.eyes) : null });
    }
  }

  update(dt: number): void {
    if (this.disposed || !this.chapter || this.contextLost) return;
    this.adaptQuality(dt);
    this.time += dt;
    this.water?.update(this.time);
    this.rain?.update(dt);
    this.lanternRiver?.update(this.time);
    this.lanternStrings?.update(this.time);
    this.lanternGlow?.update(this.time);
    this.koi?.update(this.time);
    this.maglev?.update(this.time);
    this.sampan?.update(this.time);
    this.birds?.update(this.time);
    this.fireflies?.update(this.time);
    this.puddles?.update(this.time);
    for (const material of this.glowMaterials) {
      const { base, phase } = material.userData as { base: number; phase: number };
      material.emissiveIntensity =
        base * (0.86 + 0.1 * Math.sin(this.time * 3.1 + phase) + 0.04 * Math.sin(this.time * 11 + phase * 2));
    }
    this.updatePeople(dt);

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
    disposeGroup(this.worldGroup);
    disposeGroup(this.lightGroup);
    disposeGroup(this.markerGroup);
    this.groundDetail?.dispose();
    this.groundNormal?.dispose();
    this.groundDetail = null;
    this.groundNormal = null;
    this.groundMaterial = null;
    this.clearPeople();
    this.player.dispose();
    this.dresser?.clear();
    this.dresser = null;
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore */
    }
    this.renderer.dispose();
  }
}
