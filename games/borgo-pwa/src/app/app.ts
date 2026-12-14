import { choosePortrait } from '../ui/portrait';
import { applyPortrait } from '../rendering/Portrait';
import { readAppearance } from '../game/appearance';
import { atmosphere } from '../rendering/Atmosphere';
import { closedAt, grip, localTime, nightAt, previewMinutes, seasonalAction, stalls } from '../simulation/Seasons';
import { districtAt } from '../world/DistrictManager';
import { GameEngine } from '../core/GameEngine';
import { GameLoop } from '../core/GameLoop';
import { QualityManager } from '../rendering/QualityManager';
import { ContentLayer, inFrame } from '../rendering/ContentLayer';
import { catalog, currentObjective, nearestEntity, objectiveText } from '../gameplay/QuestSystem';
import { readAdventure } from '../gameplay/InventorySystem';
import { titleOf, nameOf } from '../content/catalog';
import { cloneState } from '../core/GameState';
import { pinPhoto } from '../data/photo';
import { homePanel } from '../ui/home';
import { balconyRail } from '../world/home';
import { parking } from '../game/home';
import { deliverMail, findMail } from '../game/mail';
import { createBorgoTools, downloadJson, readGhost, type SharedGhost } from '../ui/borgoTools';
import { hearTownRumour, updateMemories } from '../simulation/SocialSystem';
import { radioBulletin, townEvent } from '../game/townEvents';
import { piano } from '../ui/piano';
import { playCabinet } from '../ui/arcade';
import { cabinets } from '../gameplay/MinigameSystem';
import { advanceTicket, matchTicketMelody, ticketMotif, ticketNote } from '../game/ticket';
import { applyDialogue, indicator } from '../gameplay/DialogueSystem';
import { findInteraction, actionForTarget, promptFor, type Interaction } from '../game/interactions';
import { renderPreferences } from '../ui/preferences';
import { makeMemories } from '../world/memories';
import { makeTabby, streetLife } from '../rendering/EffectsManager';
import { challenge, challengeFor } from '../ui/challenges';
import { alignment, clues, confidences, friendship, weatherLabel } from '../game/stories';
import { calendar, modes, visit, type Life } from '../game/life';
import { festivalGoal, objectiveTarget } from '../game/objectives';
import * as THREE from 'three';
import { AudioEngine } from '../audio/audio';
import { conversationFor } from '../data/dialogue';
import { QUESTS } from '../data/quests';
import { formatClock, pick, rankName, t, type UiKey } from '../data/strings';
import {
  SPAWN,
  LETTERS,
  FLOWERS,
  DISCOVERIES,
  TILES,
  STIRONE_CENTER,
  TRAIN_PLATFORM,
  VEHICLES
} from '../data/town';
import { FESTIVAL_NPC_POSITIONS, FESTIVAL_POSTCARDS } from '../data/festival';
import type { DialogueAction, Language, NpcId } from '../data/types';
import {
  collectFlower,
  collectLetter,
  collectTile,
  completeDelivery,
  createInitialState,
  discover,
  hospitality,
  rankIndex,
  recordActivity,
  recordBestLap,
  recordTasting,
  ringBell,
  type GameState
} from '../core/GameState';
import { INTERIORS, type InteriorActivitySpec, type InteriorSpec } from '../data/interiors';
import {
  cancelRace,
  createRaceState,
  currentCheckpoint,
  formatLapTime,
  flightHeight,
  raceTotal,
  RACE_START,
  startRace,
  stepRace,
  type RaceState
} from '../game/race';
import { loadGame, saveGame } from '../core/SaveManager';
import {
  addPostcard,
  canStartProcession,
  collectBranch,
  festivalPathLength,
  festivalPathPoint,
  finishGarland,
  finishProcession,
  inviteMusician,
  lanternsDone,
  lightLantern,
  musiciansDone,
  startFestival,
  startProcession,
  welcomeGuest
} from '../game/festival';
import { FLIGHT, VEHICLE_CONFIG, stepVehicle, type TravelMode } from '../entities/Vehicle';
import { minutesUntilTrain, trainStatus, trainWindow, type TrainPhase, type TrainStatus } from '../simulation/TrafficSystem';
import { ThirdPersonCamera } from '../rendering/CameraController';
import { resolveCircle } from '../world/Navigation';
import { Input } from '../player/input';
import { Player } from '../player/player';
import { DialogueUI } from '../ui/dialogue';
import { Hud } from '../ui/hud';
import { JournalPanel } from '../ui/journal';
import type { FastTravelTarget } from '../ui/map';
import { MapPanel } from '../ui/mappanel';
import { TouchControls } from '../ui/touch';
import type { NpcActor } from '../world/npcs';
import { createFestival, type FestivalActor } from '../world/festival';
import { loadBlenderModels } from '../world/models';
import { createRaceVisual, type RaceVisual } from '../world/race';
import { createTrain, type TrainActor } from '../world/train';
import { VehicleFleet, type VehicleActor } from '../world/vehicles';
import { buildWorld, type World } from '../world/world';
import { createInteriors, type InteriorWorld } from '../world/InteriorManager';
import { FRANCIGENA_STAGES } from '../data/francigena';
import {
  PHOTO_SPOTS,
  clearPhotos,
  loadPhotos,
  photoFileName,
  savePhoto,
  type PhotoSpot
} from '../data/photo';
import { BELVEDERE_SPOTS, type BelvedereSpot } from '../data/belvedere';
import { createPostcard } from '../ui/postcard';

type Mode =
  | 'challenge'
  | 'title'
  | 'playing'
  | 'dialogue'
  | 'journal'
  | 'map'
  | 'paused'
  | 'settings'
  | 'confirm'
  | 'finale'
  | 'festivalEnd'
  | 'trainRide'
  | 'framing'
  | 'photo'
  | 'belvedere';

const ZERO_AXIS = { x: 0, z: 0 };
const FIRST_GESTURE_EVENTS = ['pointerdown', 'keydown'] as const;

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

export class BorgoApp {
  private state: GameState;
  private mode: Mode = 'title';

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world: World;
  private readonly tableau: ReturnType<typeof makeMemories>;
  private readonly climate:ReturnType<typeof atmosphere>;
  private readonly street: ReturnType<typeof streetLife>;
  private readonly interiors: InteriorWorld;
  private readonly player: Player;
  private readonly cameraRig: ThirdPersonCamera;
  private readonly input: Input;
  private readonly audio = new AudioEngine();
  private readonly hud: Hud;
  private readonly dialogue: DialogueUI;
  private readonly journal: JournalPanel;
  private readonly mapPanel: MapPanel;
  private readonly fleet: VehicleFleet;
  private readonly train: TrainActor;
  private readonly festival: FestivalActor;
  private readonly raceVisual: RaceVisual;
  private readonly touch: TouchControls;

  private travel: TravelMode = 'walk';
  private radioEnabled = false;
  private pastEnabled = false;
  private sharedGhost: SharedGhost | null = null;
  private readonly engine = new GameEngine();
  private readonly loop = new GameLoop();
  private readonly quality = new QualityManager();
  private readonly content = new ContentLayer();
  private original: GameState | null = null;
  private priorLight: 'auto' | 'golden' | 'dusk' = 'auto';
  private readonly eventMarker = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.06, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffc857 })
  );
  private activeVehicle: VehicleActor | null = null;
  private currentInterior: InteriorSpec | null = null;
  private interiorReturn: { x: number; z: number; rot: number; yaw: number; pitch: number } | null =
    null;
  private lastTrainPhase: TrainPhase | null = null;
  private trainRide: { fov: number; along: number; pitch: number; evening: boolean; departed: boolean; canExit: boolean } | null = null;
  private bumpCooldown = 0;
  private readonly headlamp = new THREE.SpotLight(0xffe6af, 0, 38, 0.47, 0.52, 1.45);

  private updateHeadlamp(): void {
    const vehicle = this.activeVehicle;
    this.headlamp.visible = vehicle?.kind === 'car' && this.dusk > 0.15;
    if (!vehicle || !this.headlamp.visible) return;
    const { x, z, heading } = vehicle.motion;
    const dx = Math.sin(heading), dz = Math.cos(heading);
    this.headlamp.position.set(x + dx * 1.9, 0.78, z + dz * 1.9);
    this.headlamp.target.position.set(x + dx * 14, 0, z + dz * 14);
    this.headlamp.intensity = this.dusk * 110;
  }
  private shadowX = Number.NaN;
  private shadowZ = Number.NaN;
  private processionTime = 0;
  private readonly race: RaceState = createRaceState();
  private boostTimer = 0;
  private timeOverride: 'auto' | 'golden' | 'dusk' = 'auto';
  private fading = false;

  private readonly interiorFadeEl = byId<HTMLDivElement>('interior-fade');
  private readonly titleEl = byId<HTMLDivElement>('title');
  private readonly loadingEl = byId<HTMLDivElement>('loading');
  private readonly pauseEl = byId<HTMLDivElement>('pause');
  private readonly settingsEl = byId<HTMLDivElement>('settings');
  private readonly confirmEl = byId<HTMLDivElement>('confirm');
  private readonly finaleEl = byId<HTMLDivElement>('finale');
  private readonly finaleBody = byId<HTMLParagraphElement>('finale-text');
  private readonly finaleStats = byId<HTMLDivElement>('finale-stats');
  private readonly festivalEndEl = byId<HTMLDivElement>('festival-end');
  private readonly festivalEndBody = byId<HTMLParagraphElement>('festival-end-text');
  private readonly festivalEndCards = byId<HTMLDivElement>('festival-end-cards');
  private readonly photoPreview = byId<HTMLDivElement>('photo-preview');
  private readonly photoPreviewTitle = byId<HTMLHeadingElement>('photo-preview-title');
  private readonly photoPreviewImage = byId<HTMLImageElement>('photo-preview-image');
  private readonly photoPreviewNote = byId<HTMLParagraphElement>('photo-preview-note');
  private readonly photoDownload = byId<HTMLAnchorElement>('photo-download');
  private readonly belvedereEl = byId<HTMLDivElement>('belvedere');
  private readonly belvedereTitle = byId<HTMLHeadingElement>('belvedere-title');
  private readonly belvedereText = byId<HTMLParagraphElement>('belvedere-text');
  private readonly titleContinue = byId<HTMLButtonElement>('title-continue');
  private readonly titleSaveNote = byId<HTMLParagraphElement>('title-save-note');
  private readonly titleLang = byId<HTMLButtonElement>('title-lang');
  private readonly volumeInput = byId<HTMLInputElement>('volume');
  private readonly volumeValue = byId<HTMLOutputElement>('volume-value');
  private readonly reducedInput = byId<HTMLInputElement>('reduced');

  private readonly isMobile =
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  private time = 0;
  private saveFailed = false;
  private readonly diagnostics = byId('life-debug');
  private dusk = 0;
  private currentZone = '';
  private stepAccumulator = 0;
  private saveAvailable = false;
  private settingsBack: 'pause' | 'title' = 'pause';
  private confirmBack: 'pause' | 'title' = 'title';
  private photoCompletionPending = false;
  private photoOriginalFov: number | null = null;
  private belvedereCamera: { yaw: number; pitch: number; distance: number; fov: number } | null = null;
  private readonly balcony = balconyRail();
  private belvedereYaw = 0;
  private belvederePitch = 0.02;

  constructor() {
    const loadedSave = loadGame();
    this.state = loadedSave ?? createInitialState();
    this.saveAvailable = loadedSave !== null;

    const canvas = byId<HTMLCanvasElement>('canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isMobile,
      powerPreference: 'high-performance'
    });
    this.applyQuality();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = this.state.life.quality !== 'eco';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      2400
    );

    this.scene.background = new THREE.Color(0x1d1a15);

    this.world = buildWorld(this.scene, this.isMobile);
    this.tableau = makeMemories(this.scene);
    this.street = streetLife(this.scene, this.world);
    this.climate = atmosphere(this.scene,this.world,makeTabby());
    this.world.lighting.setupEnvironment(this.renderer);
    this.interiors = createInteriors(this.scene);
    this.scene.add(this.balcony);
    this.fleet = new VehicleFleet(this.scene, this.state.vehicles, VEHICLES);
    this.world.colliders.setDynamic(this.fleet.parkedObstacles());
    this.train = createTrain(this.scene);
    this.festival = createFestival(this.scene, this.isMobile);
    this.festival.setState(this.state.festival);
    this.raceVisual = createRaceVisual(this.scene, this.camera);
    this.player = new Player(
      this.scene,
      this.state.player.x,
      this.state.player.z,
      this.state.player.rot
    );
    this.cameraRig = new ThirdPersonCamera(this.camera, this.world.colliders);
    this.cameraRig.reset(this.state.player.yaw, this.state.player.pitch);
    this.cameraRig.instant = this.state.settings.reducedMotion;

    this.hud = new Hud(
      this.state.settings.lang,
      () => this.handleJournal(),
      () => this.handleMap(),
      () => this.handlePause(),
      () => this.handleToggleTime()
    );
    this.dialogue = new DialogueUI();
    this.journal = new JournalPanel(
      () => {
        if (this.mode === 'journal') {
          this.mode = 'playing';
          this.hud.setVisible(true);
        }
      },
      () => {
        this.refreshUi();
        this.persist();
      }
    );
    this.mapPanel = new MapPanel(
      () => {
        if (this.mode === 'map') {
          this.mode = 'playing';
          this.hud.setVisible(true);
        }
      },
      target => this.handleFastTravel(target)
    );

    this.input = new Input(canvas, {
      interact: () => this.handleInteract(),
      jump: () => this.handleJump(),
      map: () => this.handleMap(),
      journal: () => this.handleJournal(),
      pause: () => this.handlePause(),
      zoom: delta => this.cameraRig.zoom(delta),
      fly: () => this.handleFly(),
      horn: () => this.handleHorn(),
      reset: () => this.handleReset(),
      toggleTime: () => this.handleToggleTime()
    });
    this.touch = new TouchControls(this.input, {
      interact: () => this.handleInteract(),
      fly: () => this.handleFly(),
      reset: () => this.handleReset()
    });
    this.touch.setLanguage(this.lang);

    this.audio.setVolume(this.state.settings.volume);
    this.bindDom();
    byId('btn-free-photo').onclick = () => this.openFraming();
    byId('framing-close').onclick = () => this.closeFraming();
    byId('framing-shoot').onclick = () => this.captureFreePhoto();
    byId<HTMLInputElement>('framing-zoom').oninput = event => {
      this.camera.fov = Number((event.currentTarget as HTMLInputElement).value);
      this.camera.updateProjectionMatrix();
    };
    byId('framing-filter').onchange = () => this.applyPhotoFilter();
    this.eventMarker.visible = false;
    this.eventMarker.rotation.x = -Math.PI / 2;
    this.headlamp.visible = false;
    this.engine.events.on('save', () => this.persist());
    this.engine.events.on('minute', line => { byId('life-clock').textContent = line; });
    this.engine.events.on('chat', lines => lines.forEach(line => this.hud.toast(line)));
    this.engine.events.on('item', name => this.hud.toast('+ ' + name));
    this.engine.events.on('quest', ({quest}) => {
      const current = currentObjective(this.state, quest);
      const note = titleOf(quest, this.lang) + ' · ' + (current
        ? objectiveText(this.state, current)
        : this.lang === 'it' ? 'Completata' : 'Complete');
      this.hud.toast(note);
      if (this.mode === 'photo') this.photoPreviewNote.textContent += ' · ' + note;
      this.refreshUi();
      this.persist();
    });
    this.content.load(catalog(this.state));
    this.scene.add(this.content.root, this.eventMarker, this.headlamp, this.headlamp.target);
    byId('btn-past').onclick = () => this.togglePast();
    byId('pause-camera').onclick = () => {
      this.togglePerspective();
      this.resumeFromPause();
    };
    byId('pause-ghosts').onclick = () => this.openGhosts();
    byId('pause-editor').onclick = () => this.openRouteEditor();
    this.applyWorldState();
    this.applyFestivalState();
    this.syncSettings();
    this.applyReducedMotion();
    this.applyLanguage();
    this.updateTitleNote();
    this.applyDusk(this.state.flags.dusk || this.state.quests.bell === 'done' ? 1 : 0, true);
    this.cameraRig.titleView(0);
    this.hud.setVisible(false);
    this.titleEl.hidden = false;

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', () => {
      if (this.mode !== 'title') this.persist();
    });
    window.addEventListener('keydown', e => {
      if (document.querySelector('.borgo-tools[open]')) return;
      if (e.code === 'KeyC' && !e.repeat) {
        if (this.mode === 'playing') this.openFraming();
        else if (this.mode === 'framing') this.closeFraming();
      }
      if (e.code === 'KeyB' && !e.repeat && this.mode === 'playing') this.togglePerspective();
      if (e.code === 'KeyV' && !e.repeat && this.mode === 'playing') this.togglePast();
      if (e.code === 'F4' && !e.repeat && !e.altKey && !e.metaKey && this.freeRoamOnFoot()) {
        e.preventDefault();
        if (this.mode === 'playing') this.openPause();
        this.openRouteEditor();
      }
      if (e.code === 'F3') {
        e.preventDefault();
        this.diagnostics.hidden = !this.diagnostics.hidden;
      }
      if (e.code === 'KeyP' && !e.repeat && this.mode === 'playing' && this.activeVehicle) {
        e.preventDefault();
        this.toggleRadio();
      }
    });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      if (this.mode === 'playing') this.openPause();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.renderer.shadowMap.needsUpdate = true;
      this.onResize();
      this.renderer.render(this.scene, this.camera);
    });
    for (const event of FIRST_GESTURE_EVENTS) {
      window.addEventListener(
        event,
        () => {
          this.audio.start();
          this.audio.setVolume(this.state.settings.volume);
        },
        { once: true }
      );
    }

    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.onResize();
    this.fadeLoading();
    void loadBlenderModels(this.scene, this.renderer.capabilities.getMaxAnisotropy(), models => {
      this.world.applyBlenderHeroProps(models.cloneHero);
      this.interiors.applyBlenderHeroProps(models.cloneHero);
      this.fleet.upgradeCarsWithBlender(models.cloneHero);
      this.renderer.shadowMap.needsUpdate = true;
    }).then(models => {
      this.world.shopLights.register(models.landmarksGroup);
      this.renderer.shadowMap.needsUpdate = true;
    });
    requestAnimationFrame(this.frame);
  }

  private bindDom(): void {
    byId('touch-horn').onclick = () => this.handleHorn();
    byId('train-wait').onclick = () => this.waitForTrain();
    byId('train-ride-exit').onclick = () => this.leaveTrain();
    byId('life-wait').onclick = () => {
      if (this.race.active) {
        this.stopRace();
      } else {
        const l = this.state.life,
          c = calendar(this.state.elapsed, l.offset);
        const next = [7, 12, 17, 20, 24 + 7].find(h => h > c.hour)!;
        l.offset += next * 60 - c.minute;
        this.timeOverride = 'auto';
        this.updateDay();
        this.persist();
      }
      this.resumeFromPause();
    };
    this.titleContinue.addEventListener('click', () => {
      if (!this.saveAvailable) {
        this.audio.deny();
        return;
      }
      this.audio.ui();
      this.startFromState();
    });

    byId<HTMLButtonElement>('title-new').addEventListener('click', () => {
      this.audio.ui();
      if (this.saveAvailable) this.openConfirm('title');
      else void this.startNewGame();
    });

    byId('title-portrait').addEventListener('click', () => void this.editPortrait());

    this.titleLang.addEventListener('click', () => {
      this.audio.ui();
      this.setLanguage(this.lang === 'it' ? 'en' : 'it');
    });

    byId<HTMLButtonElement>('pause-resume').addEventListener('click', () => this.resumeFromPause());
    byId<HTMLButtonElement>('pause-settings').addEventListener('click', () => this.openSettings());
    byId<HTMLButtonElement>('pause-new').addEventListener('click', () => this.openConfirm('pause'));
    byId<HTMLButtonElement>('pause-title').addEventListener('click', () => this.returnToTitle());
    byId<HTMLButtonElement>('settings-close').addEventListener('click', () => this.closeSettings());
    byId<HTMLButtonElement>('confirm-yes').addEventListener('click', () => {
      void this.startNewGame();
    });
    byId<HTMLButtonElement>('confirm-no').addEventListener('click', () => this.cancelConfirm());
    byId<HTMLButtonElement>('finale-continue').addEventListener('click', () => this.leaveFinale());
    byId<HTMLButtonElement>('festival-end-close').addEventListener('click', () =>
      this.closeFestivalEnd()
    );
    byId<HTMLButtonElement>('photo-preview-close').addEventListener('click', () =>
      this.closePhotoPreview()
    );
    byId<HTMLButtonElement>('photo-done').addEventListener('click', () => this.closePhotoPreview());
    byId<HTMLButtonElement>('belvedere-close').addEventListener('click', () => this.closeBelvedere());
    byId<HTMLButtonElement>('finale-new').addEventListener('click', () => {
      void this.startNewGame();
    });

    for (const [id, lang] of [
      ['lang-it', 'it'],
      ['lang-en', 'en']
    ] as const) {
      byId<HTMLButtonElement>(id).addEventListener('click', () => {
        this.audio.ui();
        this.setLanguage(lang);
      });
    }

    this.volumeInput.addEventListener('input', () => {
      const value = Number(this.volumeInput.value) / 100;
      this.state.settings.volume = value;
      this.volumeValue.textContent = String(Math.round(value * 100));
      this.audio.setVolume(value);
    });
    this.volumeInput.addEventListener('change', () => this.persist());

    this.reducedInput.addEventListener('change', () => {
      this.state.settings.reducedMotion = this.reducedInput.checked;
      this.applyReducedMotion();
      this.persist();
    });
  }

  private get lang(): Language {
    return this.state.settings.lang;
  }

  private get collisionWorld() {
    if (!this.currentInterior) return this.world.colliders;
    return this.interiors.rooms[this.currentInterior.id].colliders;
  }

  private frame = (): void => {
    requestAnimationFrame(this.frame);
    const now = performance.now();
    const eco = this.state.life.quality === 'eco';
    if (document.hidden || this.renderer.getContext().isContextLost()) return;
    if (!['title', 'playing', 'dialogue', 'belvedere', 'framing', 'trainRide'].includes(this.mode)) {
      this.loop.reset();
      this.audio.setEngine(false, 0, 'car');
      this.audio.setFlight(false, 0);
      this.audio.setWater(0);
      this.audio.setWeather(false);
      this.quality.reset();
      return;
    }
    const dt = this.loop.sample(now, eco);
    if (dt === null) return;
    const zone = this.mode === 'playing' ? this.currentZone || 'outskirts' : '';
    if (this.quality.sample(now, this.renderer, zone, eco, this.diagnostics)) this.applyQuality();
    this.time += dt;
    this.audio.update(dt);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (this.mode === 'trainRide') this.engine.advance(this.state, dt, 'ride');
    const train = this.mode === 'title' ? trainStatus(this.time) : this.engine.train(this.state);
    this.train.update(dt, this.time, train, this.lang, this.mode === 'trainRide');
    this.festival.update(dt, this.time);

    if (this.mode === 'title') {
      this.input.consumeLook();
      this.cameraRig.titleView(this.time);
      this.player.update(dt, ZERO_AXIS, false, 0, this.world.colliders);
      this.world.update(dt, this.time, this.player.position);
      this.updatePlayerVisibility();
      this.updateDusk(dt);
    } else if (this.mode === 'playing') {
      const look = this.input.consumeLook();
      if (this.eyeLevel()) this.cameraRig.lookFromEyes(look.x, look.y);
      else this.cameraRig.look(look.x, look.y);
      if (!this.currentInterior) this.syncDynamicColliders();

      if (this.boostTimer > 0) {
        this.boostTimer = Math.max(0, this.boostTimer - dt);
      }
      this.hud.setBoost(this.boostTimer);

      if (this.travel === 'fly') {
        this.player.updateFlight(
          dt,
          { x: this.input.moveX, z: this.input.moveZ },
          this.input.vertical,
          this.cameraRig.yaw,
          this.world.colliders.bounds
        );
        this.cameraRig.update(dt, this.player.position);
      } else if (this.activeVehicle) {
        this.updateDriving(dt);
        this.cameraRig.update(dt, this.player.position);
      } else {
        this.player.update(
          dt,
          { x: this.input.moveX, z: this.input.moveZ },
          this.input.isRunning,
          this.cameraRig.yaw,
          this.collisionWorld,
          this.boostTimer > 0 ? 1.28 : 1
        );
        if (this.eyeLevel()) this.cameraRig.eyeView(this.player.position);
        else this.cameraRig.update(dt, this.player.position);
      }

      if (this.state.festival.phase === 'procession') this.updateProcession(dt);
      this.world.update(dt, this.time, this.player.position);
      if (this.currentInterior) this.interiors.update(this.time);
      this.engine.advance(this.state, dt, 'walk');
      this.updateDay();
      this.updatePlayerVisibility();
      this.updateInteraction();
      this.checkDiscoveries();
      if (!this.currentInterior) {
        this.updateZone();
        this.updateRace(dt);
      }
      this.updateDusk(dt);
      if (this.travel === 'walk') this.updateFootsteps(dt);
      else this.stepAccumulator = 0;
      if (!this.currentInterior) {
        this.updateTravelHud();
        this.updateStation(train);
        this.attendTownEvent();
      }
      const waypoint = this.currentWaypoint();
      const waypointBearing =
        waypoint && !this.currentInterior
          ? Math.atan2(waypoint.x - this.player.position.x, -(waypoint.z - this.player.position.z))
          : null;
      const waypointDist =
        waypoint && !this.currentInterior
          ? Math.hypot(waypoint.x - this.player.position.x, waypoint.z - this.player.position.z)
          : null;
      this.hud.setObjectiveDistance(waypointDist);
      if (!this.currentInterior && waypoint) this.world.setWaypoint(waypoint.x, waypoint.z, true);
      this.hud.updateCompass(this.cameraRig.heading, waypointBearing);
      if (!this.currentInterior) {
        this.hud.drawMinimap(this.state, this.player.position, this.cameraRig.heading, waypoint);
      }
    } else if (this.mode === 'dialogue') {
      this.input.consumeLook();
      this.syncDynamicColliders();
      this.player.update(dt, ZERO_AXIS, false, this.cameraRig.yaw, this.collisionWorld);
      this.cameraRig.update(dt, this.player.position);
      this.dialogue.update(dt);
      this.world.update(dt, this.time, this.player.position);
      this.updatePlayerVisibility();
      this.updateDusk(dt);
      this.hud.updateCompass(this.cameraRig.heading);
      this.hud.drawMinimap(
        this.state,
        this.player.position,
        this.cameraRig.heading,
        this.currentWaypoint()
      );
    } else if (this.mode === 'trainRide') {
      this.updateTrainRide(train, dt);
    } else if (this.mode === 'framing') {
      const look = this.input.consumeLook();
      if (this.eyeLevel()) {
        this.cameraRig.lookFromEyes(look.x, look.y);
        this.cameraRig.eyeView(this.player.position);
      } else {
        this.cameraRig.look(look.x, look.y);
        this.cameraRig.update(dt, this.player.position);
      }
    } else if (this.mode === 'belvedere') {
      const look = this.input.consumeLook();
      this.belvedereYaw -= look.x * 0.0042;
      this.belvederePitch = THREE.MathUtils.clamp(this.belvederePitch + look.y * 0.0028, -0.2, 1.1);
      this.applyBelvedereCamera();
      this.world.update(dt, this.time, this.camera.position);
      this.updateDusk(dt);
    } else {
      this.input.consumeLook();
      this.world.update(dt, this.time, this.player.position);
      this.updateDusk(dt);
      this.hud.updateCompass(this.cameraRig.heading);
      this.hud.drawMinimap(
        this.state,
        this.player.position,
        this.cameraRig.heading,
        this.currentWaypoint()
      );
    }

    if (this.mode === 'playing') {
      const distance = Math.hypot(
        this.player.position.x - STIRONE_CENTER.x,
        this.player.position.z - STIRONE_CENTER.z
      );
      if (distance < 60 && this.travel === 'walk') this.collectSound('water');
      this.audio.setWater(Math.max(0, 1 - distance / 150));
    } else {
      this.audio.setWater(0);
    }

    if (this.mode !== 'playing') {
      this.audio.setEngine(false, 0, 'car');
      this.audio.setFlight(false, 0);
      this.hud.setTravel(null);
      this.hud.setTrain(null);
    }

    const ghostPath = this.sharedGhost?.mode === this.race.category
      ? this.sharedGhost.path
      : this.state.life.races[this.race.category]?.path;
    this.raceVisual.update(this.time, this.race, ghostPath);
    this.updatePast();
    this.updateEventMarker();
    this.updateHeadlamp();
    const moving = this.engine.stepCompanion(this.player.position,
      this.mode === 'playing' ? dt : 0, this.world.colliders,
      !this.currentInterior && this.mode !== 'title' && this.travel === 'walk' &&
      this.mode !== 'trainRide' && !this.race.active);
    this.street.update(
      this.state,
      this.mode === 'trainRide' || this.balcony.visible ? this.camera.position : this.player.position,
      this.time,
      dt,
      (!this.currentInterior || this.balcony.visible) && this.mode !== 'title',
      this.engine.companion, moving, this.travel==='car'?this.activeVehicle?.motion.speed:0
    );
    const weather = localTime(this.state);
    const exterior = (!this.currentInterior || this.balcony.visible) && this.mode !== 'title';
    const passenger = this.mode === 'trainRide';
    const eye = passenger || this.balcony.visible ? this.camera.position : this.player.position;
    this.climate(this.state,eye,this.player.facing,this.time,this.dusk,this.currentInterior,exterior,
      this.travel==='walk' && !passenger && !this.currentInterior,this.activeVehicle);
    const audible=this.mode!=='title';
    this.audio.setWeather(audible&&weather.rain,!exterior||passenger,audible&&nightAt(weather.hour),
      this.mode==='playing'?weather.day*1440+weather.minute:-1);
    if (this.mode !== 'title') this.refreshShadow();
    const far = this.scene.fog instanceof THREE.Fog ? this.scene.fog.far + 100 : 1000;
    if (this.camera.far !== far) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
      this.world.sky.mesh.scale.setScalar((far - 10) / 900);
    }
    this.world.sky.mesh.position.copy(this.camera.position);
    this.content.render(this.state, this.camera.position);
    this.renderer.render(this.scene, this.camera);
  };

  private updateDriving(dt: number): void {
    const vehicle = this.activeVehicle;
    if (!vehicle) return;
    const collided = stepVehicle(
      vehicle.motion,
      vehicle.kind,
      {
        throttle: this.input.moveZ,
        steer: this.input.moveX,
        brake: this.input.isBraking
      },
      dt,
      this.world.colliders,
      grip(localTime(this.state).snow)
    );
    vehicle.syncVisual(dt);
    if (vehicle.kind === 'bike') {
      const speed = Math.min(1, Math.abs(vehicle.motion.speed) / 7);
      const lean = this.state.settings.reducedMotion ? 0 : this.input.moveX * speed * 0.22;
      vehicle.group.rotation.z = THREE.MathUtils.damp(vehicle.group.rotation.z, lean, 8, dt);
    }
    this.player.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.facing = vehicle.motion.heading;
    this.player.group.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.group.rotation.y = vehicle.motion.heading;
    if (Math.abs(this.input.moveX) > 0.08 && Math.abs(vehicle.motion.speed) > 0.5) {
      const targetYaw = vehicle.motion.heading + Math.PI;
      const delta = Math.atan2(
        Math.sin(targetYaw - this.cameraRig.yaw),
        Math.cos(targetYaw - this.cameraRig.yaw)
      );
      this.cameraRig.yaw += delta * Math.min(1, dt * 3.2);
    }
    if (collided && this.bumpCooldown <= 0 && Math.abs(vehicle.motion.speed) > 0.4) {
      this.audio.bump();
      this.bumpCooldown = 0.85;
    }
  }

  private syncDynamicColliders(): void {
    this.world.colliders.setDynamic([
      ...this.engine.collisions(this.state),
      ...(localTime(this.state).season===3?stalls.map(({x,z})=>({kind:'box' as const,x,z,hw:1.42,hd:.73})):[]),
      ...this.fleet.parkedObstacles(),
      ...this.festival.obstacles(this.state.festival)
    ]);
  }

  private refreshShadow(force = false): void {
    const {x,z} = this.balcony.visible ? this.camera.position : this.player.position;
    if (!force && Math.hypot(x - this.shadowX, z - this.shadowZ) < 55) return;
    this.shadowX = x;
    this.shadowZ = z;
    this.world.lighting.setShadowCenter(x, z);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private applyFestivalState(resetNpcs = false): void {
    this.festival.setState(this.state.festival);
    const open =
      this.state.festival.phase === 'active' ||
      this.state.festival.phase === 'procession' ||
      this.state.festival.phase === 'done';
    for (const npc of this.world.npcs) {
      if (open) {
        const spot = FESTIVAL_NPC_POSITIONS[npc.id];
        npc.setHome(spot.x, spot.z, spot.facing);
        npc.setWalking(false);
      } else if (resetNpcs) {
        npc.resetHome();
      }
    }
    this.audio.setFestival(open);
    this.syncDynamicColliders();
  }

  private beginFestivalEvent(): void {
    if (!startFestival(this.state.festival)) return;
    this.state.life.tracked = 'festival';
    addPostcard(this.state.postcards, 'postcard-piazza');
    this.applyFestivalState();
    this.renderer.shadowMap.needsUpdate = true;
    this.audio.festivalStart();
    this.hud.toast(t('festivalStarted', this.lang));
    const card = FESTIVAL_POSTCARDS.find(item => item.id === 'postcard-piazza');
    if (card) {
      window.setTimeout(() => {
        if (this.mode === 'playing') {
          this.hud.toast(`${t('postcardsTitle', this.lang)} · ${pick(card.title, this.lang)}`);
        }
      }, 700);
    }
    this.persist();
    this.refreshUi();
    this.updateInteraction();
  }

  private updateProcession(dt: number): void {
    if (this.state.festival.phase !== 'procession') return;
    this.processionTime += dt;
    const speed = 3.2;
    const length = festivalPathLength();
    for (const [index, npc] of this.world.npcs.entries()) {
      const point = festivalPathPoint(this.processionTime * speed + index * 2.6);
      npc.moveTo(point.x, point.z);
      npc.face(point.heading);
      npc.setWalking(true);
    }
    if (this.processionTime >= length / speed + 3) this.finishFestivalEvent();
  }

  private startProcessionEvent(): void {
    if (!startProcession(this.state.festival)) return;
    this.processionTime = 0;
    this.festival.setState(this.state.festival);
    for (const npc of this.world.npcs) npc.setWalking(true);
    this.hud.toast(t('festivalProcessionStart', this.lang));
    this.audio.questComplete();
    this.persist();
    this.refreshUi();
    this.updateInteraction();
  }

  private finishFestivalEvent(): void {
    if (!finishProcession(this.state.festival)) return;
    addPostcard(this.state.postcards, 'postcard-procession');
    addPostcard(this.state.postcards, 'postcard-group');
    this.applyFestivalState();
    this.renderer.shadowMap.needsUpdate = true;
    this.festival.startFinale();
    this.audio.applause();
    this.audio.firework();
    this.hud.toast(t('festivalDone', this.lang));
    this.persist();
    this.refreshUi();
    this.showFestivalEnd();
  }

  private showFestivalEnd(): void {
    this.mode = 'festivalEnd';
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.festivalEndBody.textContent = t('festivalEndBody', this.lang);
    this.festivalEndCards.textContent = '';
    for (const card of FESTIVAL_POSTCARDS) {
      if (!this.state.postcards.includes(card.id)) continue;
      const item = document.createElement('div');
      item.className = 'festival-card';
      item.style.setProperty('--festival-card', card.color);
      const title = document.createElement('strong');
      title.textContent = pick(card.title, this.lang);
      const body = document.createElement('span');
      body.textContent = pick(card.description, this.lang);
      item.append(title, body);
      this.festivalEndCards.appendChild(item);
    }
    this.festivalEndEl.hidden = false;
  }

  private closeFestivalEnd(): void {
    this.festivalEndEl.hidden = true;
    this.hud.setVisible(true);
    this.mode = 'playing';
    this.input.consumeLook();
    this.refreshUi();
    this.updateInteraction();
    this.audio.ui();
  }

  private togglePast(): void {
    if (this.mode !== 'playing' || this.currentInterior || this.travel !== 'walk') return;
    this.pastEnabled = !this.pastEnabled;
    byId('btn-past').setAttribute('aria-pressed', String(this.pastEnabled));
    if (this.pastEnabled) this.hud.toast(this.lang === 'it'
      ? 'Specchio attivo presso Duomo, Teatro e Piazza Garibaldi.'
      : 'Mirror active near the cathedral, theatre and Garibaldi Square.');
  }

  private updatePast(): void {
    const { x, z } = this.player.position;
    const spot = this.pastEnabled && (this.mode === 'playing' || this.mode === 'framing') && !this.currentInterior &&
      this.travel === 'walk'
      ? PHOTO_SPOTS.find(p => Math.hypot(p.x - x, p.z - z) < 32)
      : undefined;
    const memory = spot ? alignment(spot, 0)?.key : undefined;
    this.tableau(memory);
    this.renderer.domElement.classList.toggle('borgo-past', !!memory);
    if (this.mode === 'framing') this.applyPhotoFilter();
  }

  private openGhosts(): void {
    if (this.mode !== 'paused' || document.querySelector('.borgo-tools[open]')) return;
    const it = this.lang === 'it';
    const panel = createBorgoTools(this.lang, it ? 'Fantasmi delle gare' : 'Race ghosts');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const refresh = () => {
      status.textContent = this.sharedGhost
        ? (it ? 'Fantasma ospite attivo' : 'Guest ghost active') + ' · ' + this.sharedGhost.mode
        : (it ? 'Importa un fantasma o esporta un record.' : 'Import a ghost or export a best lap.');
    };
    refresh();
    panel.modal.append(status);
    for (const mode of modes) {
      const record = this.state.life.races[mode];
      if (!record || record.path.length < 2) continue;
      panel.button((it ? 'Esporta ' : 'Export ') + mode, () =>
        downloadJson({ version: 1, mode, path: record.path }, 'borgo-ghost-' + mode + '.json'));
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.setAttribute('aria-label', it ? 'Importa fantasma da file' : 'Import ghost from file');
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const selection = file;
      try {
        if (file.size > 200_000) throw Error('size');
        const ghost = readGhost(await file.text());
        if (!panel.modal.open || input.files?.[0] !== selection) return;
        this.sharedGhost = ghost;
        refresh();
      } catch {
        status.textContent = it ? 'Percorso non valido.' : 'Invalid route.';
      }
      if (input.files?.[0] === selection) input.value = '';
    };
    panel.modal.append(input);
    panel.button(it ? 'Usa il mio fantasma' : 'Use my own ghost', () => {
      input.value = '';
      this.sharedGhost = null;
      refresh();
    });
    panel.show();
  }

  private closedSign(spec: InteriorSpec) {
    const hours = closedAt(spec,localTime(this.state).hour);
    return hours && (this.lang==='it'?'Chiuso · ':'Closed · ')+hours;
  }

  private nearContent() {
    if (this.freeRoamOnFoot()) return nearestEntity(this.state, this.player.position);
  }

  private freeRoamOnFoot() {
    return !this.currentInterior && !this.race.active && this.travel === 'walk' &&
      this.state.festival.phase !== 'procession';
  }

  private async openRouteEditor() {
    if (this.mode !== 'paused' || !this.freeRoamOnFoot() || document.querySelector('.borgo-tools[open]')) return;
    this.input.setEnabled(false);
    try {
      const { openEditor } = await import('../tools/SceneEditor');
      if (this.mode !== 'paused') return;
      const life = this.state.life;
      const now = calendar(this.state.elapsed, life.offset);
      const { x, z } = this.player.position;
      // A replacement draft must not be blocked by colliders from the previous draft.
      this.world.colliders.setDynamic([...this.fleet.parkedObstacles(), ...this.festival.obstacles(this.state.festival)]);
      const result = await openEditor({
        preview: !!this.original, lang: this.lang, pack: catalog(this.state),
        player: {x,z}, time: now.time, weather: life.weather, zones: this.quality.zones,
        free: p => this.world.colliders.isFree(p.x, p.z, this.player.radius)
      });
      if (!result) return;
      if (result === 'stop') {
        this.restoreOriginal();
        this.startFromState();
        return;
      } else {
        if (!this.original) this.priorLight = this.timeOverride;
        this.timeOverride = 'auto';
        this.original ??= this.state;
        this.state = cloneState(this.state);
        this.engine.preview(this.state, result.pack);
        if (result.restart) {
          this.state.life.adventure = readAdventure();
          this.state.life.tracked = null;
        }
        const [h,m] = result.time.split(':').map(Number);
        this.state.life.offset += previewMinutes(now.day,now.minute,h*60+m,result.season);
        this.state.life.weather = result.weather;
        Object.assign(this.state.player, result.player);
      }
      this.content.load(catalog(this.state));
      this.startFromState();
    } finally {
      this.syncDynamicColliders();
      this.input.setEnabled(true);
    }
  }

  private restoreOriginal() {
    if (!this.original) return;
    this.timeOverride = this.priorLight;
    this.state = this.original;
    this.original = null;
    this.content.load(catalog(this.state));
  }

  private toggleRadio(): void {
    this.radioEnabled = !this.radioEnabled;
    this.audio.setRadio(this.radioEnabled);
    if (this.radioEnabled && this.state.life.ticket === 'broadcast') {
      this.audio.townMotif([...ticketMotif, 4]);
      this.hud.toast(this.lang === 'it'
        ? 'Dedica delle 18:42 · A chi è rimasto dietro l’obiettivo.'
        : 'The 18:42 dedication · For the one behind the lens.');
    }
    const message = this.radioEnabled
      ? radioBulletin(this.state)
      : this.lang === 'it' ? 'Spenta' : 'Off';
    this.hud.toast('Radio Borgo FM · ' + message);
  }

  private updateEventMarker(): void {
    const { event, seen, phase } = townEvent(this.state);
    this.eventMarker.visible = this.mode === 'playing' && !this.currentInterior &&
      this.travel === 'walk' && !this.race.active && !seen && phase === 'live' &&
      this.state.festival.phase !== 'procession';
    if (this.eventMarker.visible) this.eventMarker.position.set(event.x, 0.24, event.z);
  }

  private attendTownEvent(): void {
    if (this.travel !== 'walk' || this.race.active || this.state.festival.phase === 'procession') return;
    const { event, seen, phase, day } = townEvent(this.state);
    if (seen || phase !== 'live') return;
    const { x, z } = this.player.position;
    if (Math.hypot(event.x - x, event.z - z) > 5) return;
    this.state.life.eventDay = day;
    this.audio.townMotif(event.notes);
    this.hud.toast(event.name[this.lang] + ' · ' + event.scene[this.lang]);
    this.persist();
  }

  private updateTravelHud(): void {
    if (this.travel === 'fly') {
      const altitude = Math.round(this.player.position.y);
      const speed = Math.round(this.player.speed * 3.6);
      this.hud.setTravel(`${altitude} m`, `${speed} km/h`);
      this.audio.setEngine(false, 0, 'car');
      this.audio.setFlight(true, this.player.speed / FLIGHT.speed);
      return;
    }
    if (this.activeVehicle) {
      const vehicle = this.activeVehicle;
      const config = VEHICLE_CONFIG[vehicle.kind];
      const speed = Math.round(Math.abs(vehicle.motion.speed) * 3.6);
      this.hud.setTravel(`${speed} km/h`, pick(vehicle.spec.name, this.lang));
      this.audio.setEngine(true, Math.abs(vehicle.motion.speed) / config.maxSpeed, vehicle.kind);
      this.audio.setFlight(false, 0);
      return;
    }
    this.hud.setTravel(null);
    this.radioEnabled = false;
    this.audio.setRadio(false);
    this.audio.setEngine(false, 0, 'car');
    this.audio.setFlight(false, 0);
  }

  private nearTrainDoor(): boolean {
    const { x, z } = this.player.position;
    return !this.currentInterior && this.travel === 'walk' && !this.race.active &&
      this.state.festival.phase !== 'procession' &&
      Math.hypot(x - TRAIN_PLATFORM.x, z - TRAIN_PLATFORM.z) <= 16;
  }

  private stationStatus(): TrainStatus {
    return this.engine.train(this.state);
  }

  private waitForTrain(): void {
    if (this.mode !== 'playing' || !this.nearTrainDoor()) return;
    const life = this.state.life;
    const clock = calendar(this.state.elapsed, life.offset);
    life.offset += minutesUntilTrain(clock.minute);
    this.timeOverride = 'auto';
    this.lastTrainPhase = null;
    this.updateDay();
    this.updateStation(this.stationStatus());
    this.updateInteraction();
    this.persist();
  }

  private boardTrain(): void {
    if (!this.nearTrainDoor() || this.stationStatus().phase !== 'dwell') return;
    const clock = calendar(this.state.elapsed, this.state.life.offset);
    const evening = clock.minute >= 1122 && clock.minute < 1144;
    this.trainRide = { fov: this.camera.fov, along: 3.3, pitch: -0.5, evening, departed: false, canExit: true };
    this.mode = 'trainRide';
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    this.player.velocity.set(0, 0, 0);
    this.player.group.visible = false;
    this.player.shadow.visible = false;
    this.hud.setVisible(false);
    this.world.setWaypoint(0, 0, false);
    this.input.consumeLook();
    byId('train-ride').hidden = false;
    this.updateTrainRide(this.stationStatus(), 0);
    this.persist();
    this.audio.ui();
  }

  private updateTrainRide(status: TrainStatus, dt: number): void {
    const ride = this.trainRide;
    if (!ride) return;
    const look = this.input.consumeLook();
    ride.along = THREE.MathUtils.clamp(ride.along + look.x * 0.035, -7, 7);
    ride.pitch = THREE.MathUtils.clamp(ride.pitch + look.y * 0.025, -3, 3);
    const view = trainWindow(status.distance, ride.along);
    this.camera.position.set(view.x, 1.96, view.z);
    this.camera.lookAt(view.x + view.lookX, 1.96 + ride.pitch, view.z + view.lookZ);
    this.updateDusk(dt);
    this.world.update(dt, this.time, this.camera.position);
    if (!ride.departed && status.phase !== 'dwell') {
      ride.departed = true;
      this.audio.trainWhistle();
    }
    if (ride.evening && status.phase === 'away' && advanceTicket(this.state.life, 'eveningRide')) {
      this.audio.townMotif(ticketMotif);
      this.persist();
    }
    byId('train-ride-memory').hidden = !(ride.evening && status.phase === 'away' && this.state.life.ticket === 'ticket');
    ride.canExit = status.phase === 'dwell';
    byId<HTMLButtonElement>('train-ride-exit').disabled = !ride.canExit;
    const message = ride.canExit
      ? ride.departed
        ? this.lang === 'it' ? 'Rientro a Fidenza' : 'Back at Fidenza'
        : this.train.statusLine(status, this.lang)
      : status.phase === 'arriving'
        ? this.lang === 'it' ? 'In arrivo a Fidenza' : 'Approaching Fidenza'
        : this.lang === 'it' ? 'Viaggio panoramico' : 'Panoramic ride';
    const label = byId('train-ride-status');
    if (label.textContent !== message) label.textContent = message;
    if (ride.departed && ride.canExit && status.progress >= 0.32) this.leaveTrain();
  }

  private leaveTrain(): void {
    const ride = this.trainRide;
    if (this.mode !== 'trainRide' || !ride?.canExit) return;
    this.trainRide = null;
    this.mode = 'playing';
    this.camera.fov = ride.fov;
    this.camera.updateProjectionMatrix();
    this.cameraRig.snapTo(this.player.position);
    this.input.consumeLook();
    byId('train-ride').hidden = true;
    byId('train-ride-memory').hidden = true;
    this.hud.setVisible(true);
    this.updatePlayerVisibility();
    this.refreshUi();
    this.updateDay();
    this.updateStation(this.stationStatus());
    this.updateInteraction();
    this.persist();
  }

  private updateStation(status: TrainStatus): void {
    byId('train-wait').hidden = !this.nearTrainDoor();
    const distance = Math.hypot(
      TRAIN_PLATFORM.x - this.player.position.x,
      TRAIN_PLATFORM.z - this.player.position.z
    );
    this.hud.setTrain(
      distance <= TRAIN_PLATFORM.radius ? this.train.statusLine(status, this.lang) : null
    );

    const arriving = this.lastTrainPhase !== status.phase && status.phase === 'dwell';
    if (this.travel === 'walk' && !this.race.active && this.state.festival.phase !== 'procession') {
      const message = this.engine.station(this.state, this.player.position, arriving);
      if (message) {
        this.hud.toast(message);
        this.audio.pickup();
        this.persist();
      }
    }
    if (this.lastTrainPhase !== status.phase) {
      const previous = this.lastTrainPhase;
      this.lastTrainPhase = status.phase;
      if (
        previous !== null &&
        distance < 130 &&
        (status.phase === 'arriving' || status.phase === 'departing')
      ) {
        this.collectSound('rail');
        this.audio.trainWhistle();
      }
    }
  }

  private handleFly(): void {
    if (this.mode !== 'playing') return;
    if (this.currentInterior) {
      this.audio.deny();
      return;
    }
    if (this.travel === 'fly') {
      this.tryLand();
      return;
    }
    if (this.activeVehicle) {
      this.audio.deny();
      this.hud.toast(t('promptFlyBlocked', this.lang));
      return;
    }
    if (this.travel !== 'walk') return;
    if (!this.state.life.free && !this.state.life.memories.length) {
      this.hud.toast(
        this.lang === 'it'
          ? 'Per volare scatta una foto allineata al Duomo, al Teatro o in Piazza Garibaldi.'
          : 'To fly, align a shot at the cathedral, theatre or Garibaldi Square.'
      );
      return;
    }
    this.startFlight();
  }

  private startFlight(): void {
    this.travel = 'fly';
    this.player.setFlying(true);
    this.cameraRig.setFlight(true);
    this.cameraRig.pitch = Math.max(0.26, this.cameraRig.pitch);
    this.cameraRig.snapTo(this.player.position);
    this.input.setRun(false);
    this.touch.setTravel('fly');
    this.touch.setActionLabel(t('actionLand', this.lang));
    this.hud.setPrompt(null);
    this.hud.toast(t('toastFlight', this.lang));
    this.audio.ui();
  }

  private tryLand(): void {
    if (this.travel !== 'fly') return;
    if (
      !this.world.colliders.isFree(
        this.player.position.x,
        this.player.position.z,
        this.player.radius + 0.06
      )
    ) {
      this.audio.deny();
      this.hud.toast(t('toastLandBlocked', this.lang));
      return;
    }
    this.player.setFlying(false);
    this.player.teleport(this.player.position.x, this.player.position.z, this.player.facing);
    this.travel = 'walk';
    this.cameraRig.setFlight(false);
    this.onResize();
    this.cameraRig.snapTo(this.player.position);
    this.touch.setTravel('walk');
    byId('touch-horn').hidden = true;
    this.touch.setActionLabel('OK');
    this.hud.toast(t('toastLand', this.lang));
    this.audio.setFlight(false, 0);
    this.audio.ui();
    this.updateInteraction();
  }

  private handleHorn(): void {
    if (this.mode !== 'playing' || !this.activeVehicle) return;
    this.street.alertPedestrians(this.time, this.player.position);
    if (this.activeVehicle.kind === 'car') this.audio.horn();
    else {
      this.audio.bikeBell();
      this.collectSound('bike');
    }
  }

  private handleReset(): void {
    if (this.mode !== 'playing' || !this.activeVehicle) return;
    const vehicle = this.activeVehicle;
    if (this.race.active) this.stopRace();
    vehicle.setPose(vehicle.spec.x, vehicle.spec.z, vehicle.spec.heading);
    vehicle.syncVisual(0);
    this.player.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.facing = vehicle.motion.heading;
    this.cameraRig.yaw = vehicle.motion.heading + Math.PI;
    this.cameraRig.pitch = 0.34;
    this.cameraRig.snapTo(this.player.position);
    this.audio.ui();
    this.hud.toast(t('toastVehicleReset', this.lang));
  }

  private enterVehicle(vehicle: VehicleActor): void {
    if (this.mode !== 'playing' || this.travel !== 'walk') return;
    this.activeVehicle = vehicle;
    this.fleet.setOccupied(vehicle.spec.id);
    this.travel = vehicle.kind;
    this.player.velocity.set(0, 0, 0);
    this.player.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.facing = vehicle.motion.heading;
    this.player.group.visible = false;
    this.player.shadow.visible = false;
    this.cameraRig.setFlight(false);
    this.cameraRig.yaw = vehicle.motion.heading + Math.PI;
    this.cameraRig.pitch = 0.34;
    this.cameraRig.distance = 8.8;
    this.cameraRig.snapTo(this.player.position);
    this.input.setRun(false);
    this.touch.setTravel(vehicle.kind);
    byId('touch-horn').hidden = !this.input.isTouch;
    this.touch.setActionLabel(t('actionExit', this.lang));
    this.hud.setPrompt(null);
    this.audio.ui();
    this.updateInteraction();
  }

  private exitVehicle(): void {
    const vehicle = this.activeVehicle;
    if (!vehicle) return;
    const spot = this.findExitSpot(vehicle);
    if (!spot) {
      this.audio.deny();
      this.hud.toast(t('toastExitBlocked', this.lang));
      return;
    }
    vehicle.motion.speed = 0;
    vehicle.setRiderVisible(false);
    this.fleet.setOccupied(null);
    this.activeVehicle = null;
    this.travel = 'walk';
    this.player.teleport(spot.x, spot.z, vehicle.motion.heading);
    this.player.group.visible = true;
    this.player.shadow.visible = true;
    this.cameraRig.setFlight(false);
    this.onResize();
    this.cameraRig.snapTo(this.player.position);
    this.touch.setTravel('walk');
    byId('touch-horn').hidden = true;
    this.touch.setActionLabel('OK');
    this.audio.ui();
    this.persist();
    this.updateInteraction();
  }

  private findExitSpot(vehicle: VehicleActor): { x: number; z: number } | null {
    const base = VEHICLE_CONFIG[vehicle.kind].radius + 1.05;
    const angles = [
      vehicle.motion.heading + Math.PI / 2,
      vehicle.motion.heading - Math.PI / 2,
      vehicle.motion.heading + Math.PI,
      vehicle.motion.heading,
      vehicle.motion.heading + Math.PI * 0.75,
      vehicle.motion.heading - Math.PI * 0.75
    ];
    for (const extra of [0, 0.8, 1.6]) {
      for (const angle of angles) {
        const x = vehicle.motion.x + Math.sin(angle) * (base + extra);
        const z = vehicle.motion.z + Math.cos(angle) * (base + extra);
        if (this.world.colliders.isFree(x, z, this.player.radius + 0.04)) return { x, z };
      }
    }
    return null;
  }

  private resetTravel(): void {
    this.engine.companion.reset();
    this.radioEnabled = false;
    this.audio.setRadio(false);
    if (this.activeVehicle) {
      this.activeVehicle.motion.speed = 0;
      this.activeVehicle.setRiderVisible(false);
      this.fleet.setOccupied(null);
      this.activeVehicle = null;
    }
    this.travel = 'walk';
    this.player.setFlying(false);
    this.cameraRig.setFlight(false);
    this.touch.setTravel('walk');
    byId('touch-horn').hidden = true;
    this.touch.setActionLabel('OK');
    this.hud.setTravel(null);
    this.hud.setTrain(null);
    this.audio.setEngine(false, 0, 'car');
    this.audio.setFlight(false, 0);
  }

  private handleFestivalInteraction(target: Interaction): void {
    const id = target.festivalId ?? '';
    switch (target.kind) {
      case 'festival-starter':
        this.beginFestivalEvent();
        return;
      case 'festival-lantern': {
        if (!lightLantern(this.state.festival, id)) {
          this.audio.deny();
          return;
        }
        this.festival.setState(this.state.festival);
        this.audio.pickup();
        this.hud.toast(
          `${t('festivalLanternToast', this.lang)} · ${this.state.festival.lanterns.length}/5`
        );
        if (lanternsDone(this.state.festival)) {
          const card = FESTIVAL_POSTCARDS.find(item => item.id === 'postcard-lanterns');
          addPostcard(this.state.postcards, 'postcard-lanterns');
          this.audio.questComplete();
          this.hud.toast(t('festivalLanternsDone', this.lang));
          if (card) {
            window.setTimeout(() => {
              if (this.mode === 'playing') {
                this.hud.toast(`${t('postcardsTitle', this.lang)} · ${pick(card.title, this.lang)}`);
              }
            }, 500);
          }
        }
        this.persist();
        this.refreshUi();
        this.updateInteraction();
        return;
      }
      case 'festival-branch': {
        if (!collectBranch(this.state.festival, id)) {
          this.audio.deny();
          return;
        }
        this.audio.pickup();
        this.hud.toast(
          `${t('festivalBranchToast', this.lang)} · ${this.state.festival.branches.length}/3`
        );
        if (this.state.festival.branches.length >= 3 && finishGarland(this.state.festival)) {
          this.audio.questComplete();
          this.hud.toast(t('festivalGarlandDone', this.lang));
        }
        this.festival.setState(this.state.festival);
        this.persist();
        this.refreshUi();
        this.updateInteraction();
        return;
      }
      case 'festival-musician': {
        if (!inviteMusician(this.state.festival, id)) {
          this.audio.deny();
          return;
        }
        this.festival.setState(this.state.festival);
        this.audio.ui();
        this.hud.toast(
          `${t('festivalMusicianToast', this.lang)} · ${this.state.festival.musicians.length}/3`
        );
        if (musiciansDone(this.state.festival)) {
          this.audio.questComplete();
          this.hud.toast(t('festivalMusiciansDone', this.lang));
        }
        this.persist();
        this.refreshUi();
        this.updateInteraction();
        return;
      }
      case 'festival-guest': {
        if (!welcomeGuest(this.state.festival)) {
          this.audio.deny();
          return;
        }
        this.festival.setState(this.state.festival);
        this.collectSound('rail');
        this.audio.trainWhistle();
        this.hud.toast(t('festivalGuestToast', this.lang));
        this.persist();
        this.refreshUi();
        this.updateInteraction();
        return;
      }
      case 'festival-procession':
        this.startProcessionEvent();
        return;
      default:
        return;
    }
  }

  private openBelvedere(spot: Pick<BelvedereSpot, 'name' | 'description' | 'view'>): void {
    if (this.mode !== 'playing' || (this.currentInterior && this.currentInterior.id !== 'casa')) return;
    this.balcony.visible = this.currentInterior?.id === 'casa';
    this.belvedereEl.classList.toggle('home-view', this.balcony.visible);
    this.belvedereCamera = {
      yaw: this.cameraRig.yaw,
      pitch: this.cameraRig.pitch,
      distance: this.cameraRig.distance,
      fov: this.camera.fov
    };
    this.mode = 'belvedere';
    this.belvedereTitle.textContent = pick(spot.name, this.lang);
    this.belvedereText.textContent = pick(spot.description, this.lang);
    this.belvedereEl.hidden = false;
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.input.consumeLook();
    this.player.group.visible = false;
    this.player.shadow.visible = false;
    this.belvedereYaw = spot.view.yaw;
    this.belvederePitch = spot.view.pitch;
    this.camera.fov = this.balcony.visible ? 70 : 32;
    this.camera.updateProjectionMatrix();
    this.applyBelvedereCamera();
    this.audio.ui();
  }

  private applyBelvedereCamera(): void {
    const eye = this.balcony.visible ? this.balcony.position : this.player.position;
    const eyeY = eye.y + (this.balcony.visible ? 0 : 9);
    if (this.balcony.visible) {
      this.belvedereYaw = THREE.MathUtils.clamp(this.belvedereYaw, -2.85, -0.28);
      this.belvederePitch = THREE.MathUtils.clamp(this.belvederePitch, -0.2, 0.65);
    }
    const cos = Math.cos(this.belvederePitch);
    const dx = -Math.sin(this.belvedereYaw) * cos;
    const dz = -Math.cos(this.belvedereYaw) * cos;
    const dy = -Math.sin(this.belvederePitch);
    this.camera.position.set(eye.x, eyeY, eye.z);
    this.camera.lookAt(
      eye.x + dx * 100,
      eyeY + dy * 100,
      eye.z + dz * 100
    );
  }

  private closeBelvedere(): void {
    if (this.mode !== 'belvedere') return;
    const saved = this.belvedereCamera;
    this.balcony.visible = false;
    this.belvedereEl.classList.remove('home-view');
    this.belvedereEl.hidden = true;
    this.mode = 'playing';
    this.camera.fov = saved?.fov ?? 55;
    this.camera.updateProjectionMatrix();
    this.cameraRig.distance = saved?.distance ?? 7.2;
    this.cameraRig.reset(saved?.yaw ?? 0, saved?.pitch ?? 0.3);
    this.cameraRig.snapTo(this.player.position);
    this.belvedereCamera = null;
    this.hud.setVisible(true);
    this.input.consumeLook();
    this.updatePlayerVisibility();
    this.updateInteraction();
    this.audio.ui();
  }

  private openFraming(): void {
    if (this.mode !== 'playing' || this.currentInterior || this.race.active ||
        this.state.festival.phase === 'procession' || this.travel !== 'walk') return;
    this.mode = 'framing';
    this.photoOriginalFov = this.camera.fov;
    const zoom = byId<HTMLInputElement>('framing-zoom');
    zoom.value = String(this.camera.fov);
    this.hud.setVisible(false);
    this.input.consumeLook();
    byId('framing').hidden = false;
    byId('framing-error').hidden = true;
    byId('framing-guide').hidden = false;
    this.applyPhotoFilter();
  }

  private photoFilter(): string {
    return byId<HTMLSelectElement>('framing-filter').value === 'mono' ? 'grayscale(1)'
      : this.renderer.domElement.classList.contains('borgo-past') ? 'sepia(0.64) saturate(0.78)' : '';
  }

  private applyPhotoFilter(): void {
    this.renderer.domElement.style.filter = this.photoFilter();
  }

  private closeFraming(): void {
    if (this.mode !== 'framing' || this.photoOriginalFov === null) return;
    this.camera.fov = this.photoOriginalFov;
    this.camera.updateProjectionMatrix();
    this.photoOriginalFov = null;
    this.renderer.domElement.style.removeProperty('filter');
    byId('framing').hidden = true;
    byId('framing-guide').hidden = true;
    this.mode = 'playing';
    this.hud.setVisible(true);
    this.input.consumeLook();
    this.updateInteraction();
    byId('btn-free-photo').focus();
  }

  private captureFreePhoto(): void {
    if (this.mode !== 'framing') return;
    const title = this.lang === 'it' ? 'Cartolina da Fidenza' : 'Postcard from Fidenza';
    const playerVisible = this.player.group.visible;
    const shadowVisible = this.player.shadow.visible;
    try {
      this.player.group.visible = false;
      this.player.shadow.visible = false;
      byId('framing-error').hidden = true;
      this.updatePast();
      this.renderer.render(this.scene, this.camera);
      const image = createPostcard(this.renderer.domElement, title, this.lang, Date.now(), false, this.photoFilter());
      byId('framing').hidden = true;
      byId('framing-guide').hidden = true;
      this.renderer.domElement.style.removeProperty('filter');
      this.showPhotoPreview(title, image, 'borgo-cartolina.jpg',
        this.lang === 'it' ? 'Scarica la cartolina o torna all’inquadratura.' : 'Download or return to framing.');
      this.engine.quests.photograph(this.state, this.player.position, p => inFrame(this.camera, p));
      this.audio.shutter();
    } catch {
      const error = byId('framing-error');
      error.textContent = t('photoSaveFailed', this.lang);
      error.hidden = false;
    } finally {
      this.player.group.visible = playerVisible;
      this.player.shadow.visible = shadowVisible;
    }
  }

  private capturePhoto(spot: PhotoSpot): void {
    if (this.mode !== 'playing' || this.currentInterior) return;
    const playerVisible = this.player.group.visible;
    const shadowVisible = this.player.shadow.visible;
    const frame = alignment(spot, this.cameraRig.heading);
    let image: string;
    try {
      this.tableau(frame?.aligned ? frame.key : undefined);
      this.player.group.visible = false;
      this.player.shadow.visible = false;
      this.renderer.render(this.scene, this.camera);
      image = createPostcard(
        this.renderer.domElement,
        pick(spot.name, this.lang),
        this.lang,
        Date.now(),
        frame?.aligned
      );
    } catch {
      this.hud.toast(t('photoSaveFailed', this.lang));
      return;
    } finally {
      this.tableau();
      this.player.group.visible = playerVisible;
      this.player.shadow.visible = shadowVisible;
      this.renderer.render(this.scene, this.camera);
    }
    const alreadyComplete = loadPhotos().length === PHOTO_SPOTS.length;
    const saved = !this.original && savePhoto({ spotId: spot.id, image, takenAt: Date.now() });
    this.photoCompletionPending =
      saved && !alreadyComplete && loadPhotos().length === PHOTO_SPOTS.length;
    this.showPhotoPreview(pick(spot.name, this.lang), image, photoFileName(spot),
      this.original ? (this.lang === 'it' ? 'Foto di prova' : 'Test shot') : saved ? t('photoPreviewNote', this.lang) : t('photoSaveFailed', this.lang));
    this.photoPreviewImage.classList.toggle('memory-print', !!frame?.aligned);
    if (frame?.aligned) {
      if (!this.state.life.memories.includes(frame.key)) {
        this.state.life.memories.push(frame.key);
        this.persist();
      }
      this.photoPreviewNote.textContent +=
        ' · ' + (this.lang === 'it' ? 'Memoria ritrovata nel diario' : 'Memory unlocked in the journal');
    }
    this.engine.quests.photograph(this.state, this.player.position, p => inFrame(this.camera, p));
    this.audio.shutter();
    this.refreshUi();
  }

  private showPhotoPreview(title: string, image: string, filename: string, note: string): void {
    this.mode = 'photo';
    this.photoPreviewTitle.textContent = title;
    this.photoPreviewImage.classList.remove('memory-print');
    this.photoPreviewImage.src = image;
    this.photoPreviewImage.alt = title;
    this.photoPreviewNote.textContent = note;
    const pin = byId<HTMLButtonElement>('home-pin');
    pin.hidden = !!this.original || this.photoOriginalFov === null;
    pin.textContent = this.lang === 'it' ? 'Appendi a casa' : 'Pin at home';
    pin.onclick = () => {
      const ok = pinPhoto(image);
      this.photoPreviewNote.textContent = ok
        ? this.lang === 'it' ? 'In prima cornice a casa.' : 'In your first frame at home.'
        : t('photoSaveFailed', this.lang);
    };
    this.photoDownload.href = image;
    this.photoDownload.download = filename;
    this.photoPreview.hidden = false;
    byId('photo-preview-close').focus();
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.input.consumeLook();
    this.touch.setActionLabel('OK');
    this.audio.ui();
  }

  private closePhotoPreview(): void {
    if (this.mode !== 'photo') return;
    this.photoPreview.hidden = true;
    if (this.photoOriginalFov !== null) {
      this.mode = 'framing';
      byId('framing').hidden = false;
      byId('framing-guide').hidden = false;
      this.applyPhotoFilter();
      byId('framing-shoot').focus();
      return;
    }
    this.mode = 'playing';
    this.hud.setVisible(true);
    this.input.consumeLook();
    this.updateInteraction();
    this.audio.ui();
    if (this.photoCompletionPending) {
      this.photoCompletionPending = false;
      window.setTimeout(() => this.hud.toast(t('photoCompleteToast', this.lang)), 350);
    }
  }

  private async handleInteract() {
    if (this.mode === 'trainRide') {
      this.leaveTrain();
      return;
    }
    if (this.mode === 'dialogue') {
      this.dialogue.advance();
      return;
    }
    if (this.mode === 'framing') {
      this.captureFreePhoto();
      return;
    }
    if (this.mode === 'photo') {
      this.closePhotoPreview();
      return;
    }
    if (this.mode === 'belvedere') {
      this.closeBelvedere();
      return;
    }
    if (this.mode !== 'playing') return;
    if (this.canStartMounted()) {
      this.beginRace();
      return;
    }
    if (this.travel === 'fly') {
      this.tryLand();
      return;
    }
    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }

    const entity = this.nearContent();
    if (entity) {
      this.engine.interact(this.state, entity);
      this.refreshUi();
      if (entity.dialogue) {
        this.mode = 'dialogue';
        this.hud.setPrompt(null);
        this.dialogue.open({
          speaker: nameOf(entity, this.lang),
          lines: [{ it: entity.dialogue, en: entity.dialogueEn || entity.dialogue }]
        }, this.lang, {
          onClose: () => { this.mode = 'playing'; this.updateInteraction(); },
          onChoice: () => {}
        });
      }
      return;
    }
    const seasonal = this.freeRoamOnFoot() && seasonalAction(this.state,this.player.position);
    if (seasonal) {
      this.hud.toast(seasonal.run());
      this.persist();
      this.updateInteraction();
      return;
    }
    if (this.nearTrainDoor() && this.stationStatus().phase === 'dwell') {
      this.boardTrain();
      return;
    }
    const target = this.findInteraction();
    if (!target) return;
    if (target.kind === 'cat') {
      this.engine.companion.pet(this.player.position);
      this.state.life.metCat = true;
      this.audio.townMotif([1, 3, 2]);
      this.hud.toast(this.lang === 'it' ? 'Rame fa le fusa e ti segue per un po’.' : 'Copper purrs and follows you for a while.');
      this.persist();
      return;
    }
    if (target.kind === 'enter-interior' && target.interior) {
      const closed = this.closedSign(target.interior);
      if (closed) this.hud.toast(closed);
      else this.enterInterior(target.interior);
      return;
    }
    if (target.kind === 'exit-interior') {
      this.exitInterior();
      return;
    }
    if (target.kind === 'interior-activity' && target.activity) {
      this.performInteriorActivity(target.activity);
      return;
    }
    if (target.kind === 'race-start') {
      this.beginRace();
      return;
    }
    if (target.kind === 'photo-spot' && target.photoSpot) {
      this.capturePhoto(target.photoSpot);
      return;
    }
    if (target.kind === 'belvedere' && target.belvedere) {
      this.openBelvedere(target.belvedere);
      return;
    }
    if (target.kind === 'vehicle' && target.vehicle) {
      this.enterVehicle(target.vehicle);
      return;
    }
    if (target.kind === 'npc' && target.npc) {
      this.startConversation(target.npc);
      return;
    }
    if (target.kind.startsWith('festival-')) {
      this.handleFestivalInteraction(target);
      return;
    }

    const item = target.item;
    if (!item) return;

    const puzzle =
      target.kind === 'bell'
        ? 'bell'
        : target.kind === 'letter'
          ? item.id
          : target.kind === 'flower' && this.state.flowers.length === 4
            ? 'flowers'
            : target.kind === 'delivery' && item.quest !== 'bread'
              ? item.quest
              : null;
    if (puzzle && !(await this.playChallenge(puzzle))) return;
    switch (target.kind) {
      case 'tile': {
        if (!collectTile(this.state, item.id)) {
          this.audio.deny();
          return;
        }
        item.group!.visible = false;
        this.audio.pickup();
        this.hud.toast(`${t('toastTile', this.lang)} · ${this.state.tiles.length}/${TILES.length}`);
        if (this.state.tiles.length === TILES.length) {
          window.setTimeout(() => this.hud.toast(t('toastAllTiles', this.lang)), 400);
        }
        this.afterCollect();
        return;
      }
      case 'letter': {
        if (!collectLetter(this.state, item.id)) {
          this.audio.deny();
          return;
        }
        item.group!.visible = false;
        this.audio.pickup();
        this.hud.toast(
          `${t('toastLetter', this.lang)} · ${this.state.letters.length}/${LETTERS.length}`
        );
        if (this.state.quests.letters === 'objective') {
          window.setTimeout(() => this.hud.toast(t('toastObjective', this.lang)), 420);
        }
        this.afterCollect();
        return;
      }
      case 'flower': {
        if (!collectFlower(this.state, item.id)) {
          this.audio.deny();
          return;
        }
        item.group!.visible = false;
        this.audio.pickup();
        this.hud.toast(
          `${t('toastFlower', this.lang)} · ${this.state.flowers.length}/${FLOWERS.length}`
        );
        if (this.state.quests.flowers === 'objective') {
          window.setTimeout(() => this.hud.toast(t('toastObjective', this.lang)), 420);
        }
        this.afterCollect();
        return;
      }
      case 'delivery': {
        const quest = item.quest;
        if (!quest || !completeDelivery(this.state, quest)) {
          this.audio.deny();
          return;
        }
        item.group!.visible = false;
        this.audio.questComplete();
        const toast =
          quest === 'bread'
            ? 'toastBread'
            : quest === 'newspaper'
              ? 'toastNewspaper'
              : quest === 'book'
                ? 'toastBook'
                : 'toastCoffee';
        if (quest === 'bread') {
          const l = this.state.life;
          l.warm = l.breadAt !== null && this.state.elapsed - l.breadAt <= 150;
          this.hud.toast(
            l.warm
              ? this.lang === 'it'
                ? 'Ancora caldo! Ada · +1 ★'
                : 'Still warm! Ada · +1 ★'
              : this.lang === 'it'
                ? 'Lidia ne fa bruschette per la compagnia.'
                : 'Lidia makes bruschetta for the cast.'
          );
        } else this.hud.toast(t(toast, this.lang));
        const ready = this.state.flags.dusk;
        this.afterCollect();
        if (ready) {
          window.setTimeout(() => this.hud.toast(t('bellReady', this.lang)), 900);
        }
        return;
      }
      case 'bell': {
        if (!ringBell(this.state)) {
          this.audio.deny();
          return;
        }
        this.collectSound('bell');
        this.audio.bell();
        this.world.ringBell();
        this.applyDusk(1, true);
        this.applyFestivalState();
        this.refreshUi();
        this.persist();
        this.showFinale();
        return;
      }
      default:
        return;
    }
  }

  private afterCollect(): void {
    this.refreshUi();
    this.persist();
    this.updateInteraction();
  }

  private handleJump(): void {
    if (this.mode === 'playing' && this.travel === 'walk') this.player.jump();
  }

  private handleMap(): void {
    if (this.currentInterior) {
      this.audio.deny();
      this.hud.toast(t('mapInside', this.lang));
      return;
    }
    if (this.mode === 'map') {
      this.mapPanel.close();
      return;
    }
    if (this.mode !== 'playing') return;
    this.mode = 'map';
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.input.consumeLook();
    this.mapPanel.show(
      this.state,
      this.player.position,
      this.cameraRig.heading,
      this.lang,
      this.currentWaypoint()
    );
    this.audio.ui();
  }

  private handleJournal(): void {
    if (this.mode === 'journal') {
      this.journal.close();
      return;
    }
    if (this.mode !== 'playing') return;
    this.mode = 'journal';
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.input.consumeLook();
    this.journal.show(this.state, this.lang);
    this.audio.ui();
  }

  private handlePause(): void {
    switch (this.mode) {
      case 'playing':
        this.openPause();
        break;
      case 'paused':
        this.resumeFromPause();
        break;
      case 'trainRide':
        this.leaveTrain();
        break;
      case 'framing':
        this.closeFraming();
        break;
      case 'photo':
        this.closePhotoPreview();
        break;
      case 'belvedere':
        this.closeBelvedere();
        break;
      case 'dialogue':
        this.dialogue.close();
        break;
      case 'journal':
        this.journal.close();
        break;
      case 'map':
        this.mapPanel.close();
        break;
      case 'settings':
        this.closeSettings();
        break;
      case 'confirm':
        this.cancelConfirm();
        break;
      case 'festivalEnd':
        this.closeFestivalEnd();
        break;
      default:
        break;
    }
  }

  private eyeLevel(): boolean {
    return this.state.life.firstPerson && this.travel === 'walk' &&
      this.state.festival.phase !== 'procession' && (this.mode === 'playing' || this.mode === 'framing');
  }

  private togglePerspective(): void {
    if (this.travel !== 'walk' || this.state.festival.phase === 'procession') return;
    this.state.life.firstPerson = !this.state.life.firstPerson;
    if (!this.state.life.firstPerson) this.cameraRig.snapTo(this.player.position);
    this.persist();
  }

  private openPause(): void {
    byId('pause-editor').hidden = !this.freeRoamOnFoot();
    byId('pause-settings').hidden = !!this.original;
    byId('pause-new').hidden = !!this.original;
    const cameraButton = byId('pause-camera');
    cameraButton.hidden = this.travel !== 'walk' || this.state.festival.phase === 'procession';
    cameraButton.textContent = this.state.life.firstPerson
      ? this.lang === 'it' ? 'Terza persona · B' : 'Third person · B'
      : this.lang === 'it' ? 'Prima persona · B' : 'First person · B';
    this.mode = 'paused';
    byId('save-warning').textContent =
      this.lang === 'it'
        ? 'Partita non salvata. Esporta una copia dalle impostazioni.'
        : 'Save failed. Export a copy in Settings.';
    byId('life-wait').textContent = this.race.active
      ? this.lang === 'it'
        ? 'Annulla giro'
        : 'Cancel lap'
      : this.lang === 'it'
        ? 'Aspetta la prossima fascia oraria'
        : 'Wait until next time of day';
    this.pauseEl.hidden = false;
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.input.consumeLook();
    this.persist();
    this.audio.ui();
  }

  private resumeFromPause(): void {
    if (this.mode !== 'paused') return;
    this.pauseEl.hidden = true;
    this.hud.setVisible(true);
    this.mode = 'playing';
    this.input.consumeLook();
    this.audio.ui();
  }

  private openSettings(): void {
    if (this.mode !== 'paused') return;
    this.settingsBack = 'pause';
    this.pauseEl.hidden = true;
    this.settingsEl.hidden = false;
    this.mode = 'settings';
    this.syncSettings();
    this.audio.ui();
  }

  private closeSettings(): void {
    this.settingsEl.hidden = true;
    if (this.settingsBack === 'pause') {
      this.pauseEl.hidden = false;
      this.mode = 'paused';
    } else {
      this.mode = 'title';
      this.titleEl.hidden = false;
    }
    this.persist();
    this.audio.ui();
  }

  private openConfirm(back: 'pause' | 'title'): void {
    this.confirmBack = back;
    this.confirmEl.hidden = false;
    this.mode = 'confirm';
    this.audio.ui();
  }

  private cancelConfirm(): void {
    this.confirmEl.hidden = true;
    if (this.confirmBack === 'pause') {
      this.mode = 'paused';
      this.pauseEl.hidden = false;
    } else {
      this.mode = 'title';
      this.titleEl.hidden = false;
    }
    this.audio.ui();
  }

  private async editPortrait() {
    const { appearance, home } = this.state.life;
    const draft = await choosePortrait(this.lang, { appearance, outfit: home.outfit }, true);
    if (!draft) return;
    this.state.life.appearance = draft.appearance;
    home.outfit = draft.outfit;
    this.wearOutfit();
    // Saving a title-screen edit must not snapshot the menu camera or change the current room.
    byId('save-warning').hidden = saveGame(this.state);
  }

  private async startNewGame() {
    const draft = await choosePortrait(this.lang, { appearance: readAppearance(), outfit: 'linen' }, false);
    if (!draft) {
      if (this.mode === 'confirm') this.cancelConfirm();
      return;
    }
    clearPhotos();
    this.photoPreview.hidden = true;
    this.photoCompletionPending = false;
    const settings = { ...this.state.settings };
    this.resetTravel();
    this.stopRace();
    this.boostTimer = 0;
    this.hud.setBoost(0);
    this.hud.setRace(null);
    this.interiors.hideAll();
    this.currentInterior = null;
    this.interiorReturn = null;
    this.cameraRig.setColliders(this.world.colliders);
    this.hud.setMinimapVisible(true);
    const { free, quality } = this.state.life;
    this.state = createInitialState();
    Object.assign(this.state.life, { free, quality, appearance: draft.appearance });
    this.state.life.home.outfit = draft.outfit;
    this.timeOverride = 'auto';
    this.state.settings = settings;
    this.state.started = true;
    this.fleet.apply(this.state.vehicles);
    this.lastTrainPhase = null;
    this.applyFestivalState(true);
    this.player.teleport(SPAWN.x, SPAWN.z, SPAWN.rot);
    this.state.player.x = SPAWN.x;
    this.state.player.z = SPAWN.z;
    this.state.player.rot = SPAWN.rot;
    this.state.player.yaw = SPAWN.yaw;
    this.state.player.pitch = 0.3;
    this.cameraRig.reset(SPAWN.yaw, 0.3);
    this.cameraRig.snapTo(this.player.position);
    this.currentZone = '';
    this.stepAccumulator = 0;
    this.dusk = 0;
    this.applyDusk(0, true);
    this.pauseEl.hidden = true;
    this.settingsEl.hidden = true;
    this.confirmEl.hidden = true;
    this.finaleEl.hidden = true;
    this.festivalEndEl.hidden = true;
    this.journal.hide();
    this.mapPanel.hide();
    this.applyWorldState();
    this.updateIndicators();
    this.hud.refresh(this.state);
    this.startFromState(true);
  }

  private startFromState(fromNewGame = false): void {
    const restoredInterior = this.state.interior
      ? (INTERIORS.find(interior => interior.id === this.state.interior) ?? null)
      : null;
    this.interiors.hideAll();
    this.currentInterior = null;
    this.interiorReturn = null;
    this.cameraRig.setColliders(this.world.colliders);
    this.hud.setMinimapVisible(true);
    this.resetTravel();
    this.fleet.apply(this.state.vehicles);
    this.wearOutfit();
    this.lastTrainPhase = null;
    this.applyFestivalState(true);
    const resolved = resolveCircle(
      { x: this.state.player.x, z: this.state.player.z },
      this.player.radius,
      this.world.colliders
    );
    this.state.player.x = resolved.x;
    this.state.player.z = resolved.z;
    this.state.started = true;
    this.player.teleport(resolved.x, resolved.z, this.state.player.rot);
    this.player.group.visible = true;
    this.player.shadow.visible = true;
    this.cameraRig.reset(this.state.player.yaw, this.state.player.pitch);
    this.cameraRig.instant = this.state.settings.reducedMotion;
    this.cameraRig.snapTo(this.player.position);
    this.input.consumeLook();
    this.input.setEnabled(true);

    this.mode = 'playing';
    byId('preview-badge').hidden = !this.original;
    byId('preview-badge').textContent = this.lang === 'it' ? 'Prova temporanea · F4' : 'Preview · F4';
    this.engine.reset();
    this.engine.companion.reset();
    this.audio.setSounds(this.state.life.sounds);
    this.updateDay();
    this.titleEl.hidden = true;
    this.pauseEl.hidden = true;
    this.settingsEl.hidden = true;
    this.confirmEl.hidden = true;
    this.finaleEl.hidden = true;
    this.festivalEndEl.hidden = true;
    this.journal.hide();
    this.mapPanel.hide();
    this.hud.setVisible(true);
    this.applyWorldState();
    this.updateIndicators();
    this.refreshUi();
    this.applyDusk(localTime(this.state).dusk, true);
    this.audio.start();
    this.audio.setVolume(this.state.settings.volume);
    if (!restoredInterior) this.persist();
    this.updateZone(true);
    this.updateInteraction();
    this.refreshShadow(true);
    this.onResize();

    if (restoredInterior) this.enterInterior(restoredInterior, true);
    else this.state.interior = null;

    if (fromNewGame) {
      window.setTimeout(() => {
        if (this.mode === 'playing') this.hud.toast(t('introHint', this.lang));
      }, 700);
    }
  }

  private returnToTitle(): void {
    this.persist();
    this.restoreOriginal();
    byId('preview-badge').hidden = true;
    this.resetTravel();
    this.stopRace();
    this.boostTimer = 0;
    this.hud.setBoost(0);
    this.hud.setRace(null);
    this.interiors.hideAll();
    this.currentInterior = null;
    this.interiorReturn = null;
    this.cameraRig.setColliders(this.world.colliders);
    this.hud.setMinimapVisible(true);
    this.audio.setFestival(false);
    this.pauseEl.hidden = true;
    this.settingsEl.hidden = true;
    this.confirmEl.hidden = true;
    this.finaleEl.hidden = true;
    this.festivalEndEl.hidden = true;
    this.journal.hide();
    this.mapPanel.hide();
    this.hud.setVisible(false);
    this.hud.setPrompt(null);
    this.player.velocity.set(0, 0, 0);
    this.mode = 'title';
    this.titleEl.hidden = false;
    this.updateTitleNote();
    this.input.consumeLook();
    this.audio.ui();
  }

  private withFade(immediate: boolean, work: () => void): void {
    if (immediate || this.state.settings.reducedMotion) {
      work();
      return;
    }
    if (this.fading) return;
    this.fading = true;
    this.interiorFadeEl.classList.add('is-active');
    window.setTimeout(() => {
      work();
      window.setTimeout(() => {
        this.interiorFadeEl.classList.remove('is-active');
        this.fading = false;
      }, 45);
    }, 170);
  }

  private enterInterior(spec: InteriorSpec, restoring = false): void {
    if (this.currentInterior) return;
    const room = this.interiors.rooms[spec.id];
    if (!room) return;
    if (this.race.active) {
      this.stopRace();
      this.hud.setRace(null);
      this.hud.toast(t('raceCancelled', this.lang));
    }
    this.withFade(restoring, () => {
      const returnPoint = restoring
        ? { ...this.state.player }
        : {
            x: this.player.position.x,
            z: this.player.position.z,
            rot: this.player.facing,
            yaw: this.cameraRig.yaw,
            pitch: this.cameraRig.pitch
          };
      this.interiorReturn = returnPoint;
      this.state.player = { ...returnPoint };
      this.state.interior = spec.id;
      this.resetTravel();
      this.currentInterior = spec;
      byId('train-wait').hidden = true;
      if (spec.id === 'casa') this.interiors.syncHome(this.state, this.fleet.actors);
      this.interiors.show(spec.id);
      this.player.teleport(spec.spawn.x, spec.spawn.z, spec.spawn.rot);
      this.cameraRig.setColliders(room.colliders, spec.room.h);
      this.cameraRig.distance = 2.8;
      this.cameraRig.reset(spec.spawn.yaw, 0.28);
      this.cameraRig.snapTo(this.player.position);
      this.input.consumeLook();
      this.currentZone = spec.id;
      this.hud.setZone(pick(spec.name, this.lang));
      this.hud.setMinimapVisible(false);
      this.hud.setPrompt(null);
      this.updatePlayerVisibility();
      this.audio.ui();
      this.persist();
      this.updateInteraction();
    });
  }

  private exitInterior(): void {
    if (!this.currentInterior) return;
    this.withFade(false, () => {
      const returnPoint = this.interiorReturn ?? this.state.player;
      this.interiors.hideAll();
      this.radioEnabled = false;
      this.audio.setRadio(false);
      this.currentInterior = null;
      this.state.interior = null;
      this.cameraRig.setColliders(this.world.colliders);
      this.cameraRig.distance = 7.2;
      this.cameraRig.reset(returnPoint.yaw, returnPoint.pitch);
      this.player.teleport(returnPoint.x, returnPoint.z, returnPoint.rot);
      this.state.player = { ...returnPoint };
      this.cameraRig.snapTo(this.player.position);
      this.input.consumeLook();
      this.hud.setMinimapVisible(true);
      this.hud.setPrompt(null);
      this.currentZone = '';
      this.updateZone(true);
      this.updateInteraction();
      this.audio.ui();
      this.persist();
    });
  }

  private async playChallenge(key: string) {
    this.mode = 'challenge';
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    try {
      return await challenge(key, this.lang, this.state.settings.reducedMotion, n =>
        this.audio.playNote(n)
      );
    } finally {
      this.mode = 'playing';
      this.input.setEnabled(true);
      this.hud.setVisible(true);
    }
  }

  private wearOutfit() {
    const portrait = { appearance: this.state.life.appearance, outfit: this.state.life.home.outfit };
    applyPortrait(this.player.group, portrait);
    for (const actor of this.fleet.actors) {
      const rider = actor.group.getObjectByName('bike-rider');
      if (rider) applyPortrait(rider, portrait);
    }
  }

  private parkAtHome(id: string) {
    const actor = this.fleet.actors.find(v => v.spec.id === id);
    if (!actor || actor.occupied || !this.interiorReturn) return false;
    this.syncDynamicColliders();
    const spot = parking(this.world.colliders, actor.kind, this.interiorReturn);
    if (!spot) return false;
    actor.setPose(spot.x, spot.z, Math.PI/2);
    this.syncDynamicColliders();
    return true;
  }

  private async visitHome(section: string) {
    this.mode = 'challenge';
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    const previous = this.state.life.home.outfit;
    try {
      const result = await homePanel(this.state, section, id => this.parkAtHome(id), () => this.persist(), !!this.original);
      if (result === 'rest') {
        this.timeOverride = 'auto';
        this.updateDay();
        this.hud.toast(weatherLabel(this.state.life, this.state.elapsed, this.lang === 'it' ? 0 : 1));
      }
      if (result === 'pet') {
        this.audio.townMotif([1,3,2]);
        this.interiors.petCat(this.time);
        this.hud.toast(this.lang === 'it' ? 'Rame fa le fusa nella cesta.' : 'Copper purrs in his basket.');
      }
      if (previous !== this.state.life.home.outfit) this.wearOutfit();
      this.interiors.syncHome(this.state, this.fleet.actors);
      const pos = resolveCircle(this.player.position, this.player.radius, this.collisionWorld);
      if (pos.collided) this.player.teleport(pos.x, pos.z, this.player.facing);
      this.persist();
    } finally {
      this.mode = 'playing';
      this.input.setEnabled(true);
      this.hud.setVisible(true);
      this.input.consumeLook();
      this.updateInteraction();
    }
  }

  private async performInteriorActivity(act: InteriorActivitySpec) {
    if (act.kind === 'piano') {
      this.mode = 'challenge';
      this.input.setEnabled(false);
      this.hud.setVisible(false);
      let played = false;
      try {
        await piano(this.lang, this.state.life.melody, key => {
          played = true;
          this.audio.pianoKey(key);
        }, notes => {
          this.state.life.melody = notes;
          this.persist();
        }, this.state.life.ticket === 'ticket' ? matchTicketMelody(this.lang, () => {
          if (!advanceTicket(this.state.life, 'piano')) return;
          this.audio.pianoKey(9);
          this.persist();
        }) : undefined);
      } finally {
        this.mode = 'playing';
        this.input.setEnabled(true);
        this.hud.setVisible(true);
        if (played) {
          this.collectSound('music');
          recordActivity(this.state, act.id);
          this.persist();
          this.refreshUi();
        }
        this.updateInteraction();
      }
      return;
    }
    if (act.kind === 'arcade') {
      const cabinet = cabinets.find(entry => entry.id === act.id);
      if (!cabinet) return;
      this.mode = 'challenge';
      this.input.setEnabled(false);
      this.hud.setVisible(false);
      try {
        await playCabinet(cabinet.id, this.lang, this.state.life.arcadeBest[cabinet.id] ?? 0, score => {
          this.state.life.arcadeBest[cabinet.id] = score;
          this.persist();
        });
      } finally {
        this.mode = 'playing';
        this.input.setEnabled(true);
        this.hud.setVisible(true);
        this.updateInteraction();
      }
      return;
    }
    if (act.kind === 'home') {
      if (act.id === 'home-album') {
        this.handleJournal();
      } else if (act.id === 'home-radio') {
        this.toggleRadio();
        if (this.radioEnabled && this.checkMail(act.id)) {
          this.refreshUi();
          this.persist();
        }
      } else if (act.id === 'home-balcony') {
        this.openBelvedere({
          name: {it:'Il tuo balcone',en:'Your balcony'},
          description: {it:'Piazza Duomo · Trascina per guardarti intorno.',en:'Cathedral Square · Drag to look around.'},
          view: {yaw:-.98, pitch:0.23}
        });
      } else {
        await this.visitHome(act.id.slice(5));
      }
      return;
    }
    if (!(await this.playChallenge(challengeFor(act.id, act.kind)))) return;
    if (act.kind === 'tasting') this.collectSound('cafe');
    if (act.kind === 'overture' || act.kind === 'organ') this.collectSound('music');
    if (act.kind === 'overture' && this.state.life.mystery === 3) {
      this.state.life.mystery = 4;
      this.hud.toast(clues[4][this.lang === 'it' ? 0 : 1]);
    }
    if (act.kind === 'tasting') {
      this.audio.espresso();
      if (act.grantsBoost) {
        this.boostTimer = 60;
        this.hud.setBoost(this.boostTimer);
      }
      if (advanceTicket(this.state.life, 'taste')) {
        this.persist();
        this.hud.toast(ticketNote('photo', this.lang));
      }
      const firstTaste = recordTasting(this.state, act.id);
      this.hud.toast(pick(act.feedback, this.lang));
      if (firstTaste && act.tip) {
        const tipText = pick(act.tip, this.lang);
        window.setTimeout(() => {
          if (this.mode === 'playing') this.hud.toast(tipText);
        }, 1600);
      }
    } else {
      if (act.kind === 'organ') this.audio.organChord();
      else if (act.kind === 'overture') this.audio.overture();
      else if (act.kind === 'hoop') this.audio.swish();
      else this.audio.pickup();
      recordActivity(this.state, act.id);
      this.hud.toast(pick(act.feedback, this.lang));
    }
    this.checkMail(act.id);
    this.refreshUi();
    this.persist();
  }

  private checkMail(activity: string) {
    const letter = findMail(this.state.life, activity);
    if (!letter) return false;
    this.hud.toast('✉ ' + letter.found[this.lang]);
    return true;
  }

  private canStartMounted() {
    return (
      !this.race.active &&
      !this.currentInterior &&
      this.travel !== 'walk' &&
      this.state.festival.phase !== 'procession' &&
      Math.hypot(this.player.position.x - RACE_START.x, this.player.position.z - RACE_START.z) <= 5
    );
  }

  private stopRace() {
    cancelRace(this.race);
    this.hud.setRacing(false);
    this.hud.setRace(null);
    this.updateWaypoint();
  }

  private beginRace(): void {
    if (this.currentInterior || this.race.active) return;
    startRace(this.race, this.travel);
    this.hud.setRacing(true);
    this.audio.checkpoint();
    this.hud.toast(t('raceStarted', this.lang));
    this.updateWaypoint();
    this.updateInteraction();
  }

  private updateRace(dt: number): void {
    if (!this.race.active) {
      this.hud.setRace(null);
      return;
    }
    if (this.travel !== this.race.category) {
      this.stopRace();
      this.hud.toast(t('raceCancelled', this.lang));
      return;
    }
    const result = stepRace(
      this.race,
      dt,
      this.player.position.x,
      this.player.position.z,
      this.player.position.y
    );
    if (result.event === 'checkpoint') {
      this.audio.checkpoint();
      this.hud.toast(
        `${t('raceCheckpoint', this.lang)} ${result.index}/${result.total} · ${pick(result.checkpoint.name, this.lang)}`
      );
      this.updateWaypoint();
    } else if (result.event === 'finish') {
      this.audio.questComplete();
      this.hud.setRace(null);
      this.hud.setRacing(false);
      const best = this.state.life.races[this.race.category];
      const isBest = !best || result.elapsed < best.time;
      if (isBest)
        this.state.life.races[this.race.category] = { time: result.elapsed, path: this.race.path };
      recordBestLap(this.state, result.elapsed);
      const summary = `${t('raceFinish', this.lang)} ${formatLapTime(result.elapsed)}`;
      this.hud.toast(isBest ? `${summary} · ${t('raceNewRecord', this.lang)}` : summary);
      this.refreshUi();
      this.persist();
      return;
    }
    const cp = currentCheckpoint(this.race);
    if (cp) {
      this.hud.setRace(
        `⏱ ${formatLapTime(this.race.elapsed)} · ${this.race.index + 1}/${raceTotal(this.race)} ${pick(cp.name, this.lang)}${this.travel === 'fly' ? ' · ↕ ' + flightHeight(this.race.index) + ' m' : ''}`
      );
    }
  }

  private handleToggleTime(): void {
    if (this.mode !== 'playing') return;
    this.timeOverride =
      this.timeOverride === 'auto' ? 'golden' : this.timeOverride === 'golden' ? 'dusk' : 'auto';
    const key: UiKey =
      this.timeOverride === 'golden'
        ? 'timeGolden'
        : this.timeOverride === 'dusk'
          ? 'timeDusk'
          : 'timeAuto';
    this.hud.toast(t(key, this.lang));
    this.audio.ui();
  }

  private handleFastTravel(target: FastTravelTarget): void {
    if (!this.state.life.free) {
      this.hud.toast(
        this.lang === 'it'
          ? 'Viaggio rapido disponibile in modalità Libera.'
          : 'Fast travel is available in Free mode.'
      );
      return;
    }
    if (this.currentInterior) return;
    if (this.race.active) {
      this.stopRace();
      this.hud.setRace(null);
      this.hud.toast(t('raceCancelled', this.lang));
    }
    this.withFade(false, () => {
      this.resetTravel();
      const safe = resolveCircle(
        { x: target.x, z: target.z },
        this.player.radius + 0.05,
        this.world.colliders
      );
      this.player.teleport(safe.x, safe.z, this.player.facing);
      this.player.group.visible = true;
      this.player.shadow.visible = true;
      this.cameraRig.snapTo(this.player.position);
      this.refreshShadow(true);
      this.currentZone = '';
      this.updateZone(true);
      this.updateInteraction();
      this.audio.ui();
      this.hud.toast(`${t('fastTravelToast', this.lang)} · ${target.name}`);
      this.persist();
    });
  }

  private startConversation(npc: NpcActor): void {
    this.engine.quests.action(this.state, 'talk', npc.id);
    const conversation = conversationFor(npc.id as NpcId, {
      quests: { ...this.state.quests },
      letters: this.state.letters.length,
      flowers: this.state.flowers.length,
      tiles: this.state.tiles.length,
      rank: rankIndex(this.state),
      finaleSeen: this.state.flags.finaleSeen,
      festival: {
        phase: this.state.festival.phase,
        lanterns: this.state.festival.lanterns.length,
        musicians: this.state.festival.musicians.length,
        branches: this.state.festival.branches.length,
        garland: this.state.festival.garland,
        guest: this.state.festival.guest,
        canStartProcession: canStartProcession(this.state.festival)
      }
    });

    const l = this.state.life;
    if (visit(l, npc.id, calendar(this.state.elapsed, l.offset).day)) {
      this.hud.toast(npc.name + ' · ' + friendship(this.state, npc.id) + ' / 5 ★');
      if (friendship(this.state, npc.id) >= 3) {
        const [it, en] = confidences[npc.id];
        conversation.lines = [{ it, en }, ...conversation.lines];
      }
    }
    const letter = deliverMail(l, npc.id);
    if (letter) {
      const note = {
        it: 'Una cartolina per te · ' + letter.title.it,
        en: 'A postcard for you · ' + letter.title.en
      };
      conversation.lines = [note, letter.message, ...conversation.lines];
      this.audio.townMotif([0, 1, 3]);
      this.refreshUi();
    } else {
      const rumour = hearTownRumour(this.state, npc.id);
      if (rumour) conversation.lines = [rumour, ...conversation.lines];
    }
    this.persist();
    const angle = Math.atan2(npc.x - this.player.position.x, npc.z - this.player.position.z);
    this.player.facing = angle;
    this.player.group.rotation.y = angle;

    this.mode = 'dialogue';
    this.hud.setPrompt(null);
    this.dialogue.open(conversation, this.lang, {
      onClose: () => {
        if (this.mode === 'dialogue') this.mode = 'playing';
        this.updateInteraction();
      },
      onChoice: action => this.handleDialogueChoice(action)
    });
    this.audio.ui();
  }

  private handleDialogueChoice(action: DialogueAction): void {
    if (action === 'close') return;

    const wasDusk = this.state.flags.dusk;
    const result = applyDialogue(this.state, action);
    if (!result) return;
    if (result.accepted) this.toastAccepted(result.id);
    else {
      this.hud.toast(t(result.id === 'letters' ? 'toastLetters' : 'toastFlowers', this.lang));
      this.audio.questComplete();
    }
    this.refreshUi();
    this.persist();
    if (!wasDusk && this.state.flags.dusk) {
      window.setTimeout(() => this.hud.toast(t('bellReady', this.lang)), 900);
    }
  }

  private toastAccepted(id: keyof typeof QUESTS): void {
    this.hud.toast(
      `${t('toastAccepted', this.lang)} · ${pick(QUESTS[id].name, this.lang)}` +
        (id === 'bread' ? ' · 150 s' : '')
    );
    this.audio.ui();
  }

  private refreshUi(): void {
    const l = this.state.life;
    if (l.task && festivalGoal(this.state.festival, l.task) !== l.task) l.task = null;
    this.hud.refresh(this.state);
    this.updateIndicators();
    this.updateWaypoint();
    if (this.journal.isOpen) this.journal.refresh(this.state, this.lang);
    if (this.mapPanel.isOpen) this.mapPanel.refresh(this.lang, this.currentWaypoint());
    this.updateTitleNote();
  }

  private applyWorldState(): void {
    for (const item of this.world.items) {
      if (!item.group) continue;
      let collected = false;
      if (item.kind === 'tile') collected = this.state.tiles.includes(item.id);
      if (item.kind === 'letter') collected = this.state.letters.includes(item.id);
      if (item.kind === 'flower') collected = this.state.flowers.includes(item.id);
      if (item.kind === 'delivery' && item.quest) {
        collected = this.state.quests[item.quest] === 'done';
      }
      item.group.visible = !collected;
    }
  }

  private updateIndicators(): void {
    for (const npc of this.world.npcs) {
      npc.setIndicator(indicator(this.state, npc.id));
    }
  }

  private updateWaypoint(): void {
    const point = this.currentWaypoint();
    if (point) this.world.setWaypoint(point.x, point.z, true);
    else this.world.setWaypoint(0, 0, false);
  }

  private currentWaypoint(): { x: number; z: number } | null {
    const raceCp = currentCheckpoint(this.race);
    if (raceCp) return { x: raceCp.x, z: raceCp.z };
    return objectiveTarget(this.state, this.player.position, this.world.npcs);
  }

  private checkDiscoveries(): void {
    if (this.travel === 'fly' && !this.state.life.free) return;
    for (const place of DISCOVERIES) {
      if (place.interior) {
        if (!this.currentInterior || place.interior !== this.currentInterior.id) continue;
      } else if (this.currentInterior) continue;
      if (this.state.discovered.includes(place.id)) continue;
      if (
        Math.hypot(place.x - this.player.position.x, place.z - this.player.position.z) > place.radius
      ) {
        continue;
      }
      const credentialBefore = FRANCIGENA_STAGES.every(stage =>
        this.state.discovered.includes(stage.placeId)
      );
      const belvedereBefore = BELVEDERE_SPOTS.every(spot => this.state.discovered.includes(spot.id));
      if (discover(this.state, place.id)) {
        this.audio.pickup();
        this.hud.toast(`${t('placeDiscovered', this.lang)} · ${pick(place.name, this.lang)}`);
        this.refreshUi();
        this.persist();
        if (
          !credentialBefore &&
          FRANCIGENA_STAGES.every(stage => this.state.discovered.includes(stage.placeId))
        ) {
          window.setTimeout(() => this.hud.toast(t('credentialCompleteToast', this.lang)), 850);
        }
        if (!belvedereBefore && BELVEDERE_SPOTS.every(spot => this.state.discovered.includes(spot.id))) {
          window.setTimeout(() => this.hud.toast(t('belvedereCompleteToast', this.lang)), 850);
        }
      }
    }
  }

  private findInteraction(): Interaction | null {
    if (this.mode !== 'playing' || this.travel !== 'walk') return null;
    return findInteraction(
      this.player.position,
      this.state,
      this.currentInterior,
      this.race.active,
      this.fleet.actors,
      this.world,
      this.street.tabby.visible ? this.engine.companion.position : null
    );
  }

  private updateInteraction(): void {
    if (this.mode !== 'playing') {
      this.hud.setPrompt(null);
      return;
    }
    if (this.state.festival.phase === 'procession') {
      this.touch.setActionLabel('OK');
      this.hud.setPrompt(null);
      return;
    }
    if (this.canStartMounted()) {
      this.touch.setActionLabel(t('raceAction', this.lang));
      this.hud.setPrompt(t('raceStartPrompt', this.lang), 'E');
      return;
    }
    if (this.travel === 'fly') {
      this.touch.setActionLabel(t('actionLand', this.lang));
      if (this.input.isTouch) this.hud.setPrompt(null);
      else
        this.hud.setPrompt(
          `${t('promptLand', this.lang)} · ${Math.round(this.player.position.y)} m`,
          'F'
        );
      return;
    }
    if (this.activeVehicle) {
      this.touch.setActionLabel(t('actionExit', this.lang));
      if (this.input.isTouch) this.hud.setPrompt(null);
      else {
        this.hud.setPrompt(
          `${t('promptExit', this.lang)} ${pick(this.activeVehicle.spec.name, this.lang)}`,
          'E'
        );
      }
      return;
    }
    const entity = this.nearContent();
    if (entity) {
      const name = nameOf(entity, this.lang);
      this.touch.setActionLabel(name);
      this.hud.setPrompt(name, this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    const seasonal = this.freeRoamOnFoot() && seasonalAction(this.state,this.player.position);
    if (seasonal) {
      this.touch.setActionLabel(seasonal.label);
      this.hud.setPrompt(seasonal.label, this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    if (this.nearTrainDoor() && this.stationStatus().phase === 'dwell') {
      this.touch.setActionLabel(this.lang === 'it' ? 'Sali' : 'Board');
      this.hud.setPrompt(this.lang === 'it' ? 'Sali sul treno' : 'Board the train', this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    const target = this.findInteraction();
    if (!target) {
      this.touch.setActionLabel('OK');
      this.hud.setPrompt(null);
      return;
    }
    const closed = target.kind === 'enter-interior' && target.interior && this.closedSign(target.interior);
    if (closed) {
      this.touch.setActionLabel(this.lang==='it'?'Orari':'Hours');
      this.hud.setPrompt(closed, 'E');
      return;
    }
    this.touch.setActionLabel(actionForTarget(target, this.lang));
    if (this.input.isTouch && target.kind.startsWith('festival-')) {
      this.hud.setPrompt(null);
    } else {
      this.hud.setPrompt(
        promptFor(target, this.lang, this.cameraRig.heading),
        this.input.isTouch ? t('tapHint', this.lang) : 'E'
      );
    }
  }

  private updateZone(force = false): void {
    const best = districtAt(this.player.position);
    if (!best) this.currentZone = '';
    if (best && (force || best.id !== this.currentZone)) {
      this.currentZone = best.id;
      this.hud.setZone(pick(best.name, this.lang));
    }
  }

  private updatePlayerVisibility(): void {
    if (this.eyeLevel() || this.travel === 'car' || this.travel === 'bike') {
      this.player.group.visible = false;
      this.player.shadow.visible = false;
      return;
    }
    if (this.travel === 'fly') {
      this.player.group.visible = true;
      this.player.shadow.visible = true;
      return;
    }
    const horizontal = Math.hypot(
      this.camera.position.x - this.player.position.x,
      this.camera.position.z - this.player.position.z
    );
    const visible = horizontal > 1.35;
    this.player.group.visible = visible;
    this.player.shadow.visible = visible;
  }

  private updateFootsteps(dt: number): void {
    if (!this.player.grounded || this.player.speed < 0.5) {
      this.stepAccumulator = 0;
      return;
    }
    this.stepAccumulator += this.player.speed * dt;
    const threshold = this.input.isRunning ? 2.3 : 1.7;
    if (this.stepAccumulator >= threshold) {
      this.stepAccumulator = 0;
      this.collectSound('steps');
      this.audio.footstep(this.input.isRunning);
    }
  }

  private collectSound(id: Life['sounds'][number]) {
    const sounds = this.state.life.sounds;
    if (sounds.includes(id)) return;
    sounds.push(id);
    this.hud.toast(
      '♪ ' + (this.lang === 'it' ? 'La città sonora' : 'Sound walk') + ' · ' + sounds.length + '/7'
    );
    this.audio.setSounds(sounds);
  }

  private updateDay() {
    const { changed, residents } = this.engine.day(this.state, this.player.position,
      !this.currentInterior && !this.race.active && this.travel === 'walk');
    for (const [index, spot] of residents.entries()) {
      const npc = this.world.npcs[index];
      if (spot.walking) {
        npc.moveTo(spot.x, spot.z);
        npc.face(spot.facing);
        npc.setWalking(true);
      } else if (changed || npc.x !== spot.x || npc.z !== spot.z) {
        npc.setWalking(false);
        npc.setHome(spot.x, spot.z, spot.facing);
      }
    }
    if (changed) this.updateWaypoint();
  }

  private updateDusk(dt: number): void {
    const target =
      this.timeOverride === 'golden'
        ? 0
        : this.timeOverride === 'dusk'
          ? 1
          : ['ready', 'active', 'procession'].includes(this.state.festival.phase) ||
              this.mode === 'finale'
            ? 1
            : calendar(this.state.elapsed, this.state.life.offset).dusk;
    const { hour } = calendar(this.state.elapsed, this.state.life.offset);
    const night =
      this.timeOverride === 'auto' && this.mode !== 'title'
        ? THREE.MathUtils.clamp(Math.max(hour - 20, 6 - hour), 0, 1)
        : 0;
    const outside = (!this.currentInterior || this.balcony.visible) && this.mode !== 'title';
    const sky = localTime(this.state);
    const cloud = !outside || sky.weather==='clear' ? 0 : sky.snow ? .66 : 1;
    this.world.sky.setNight(night,!this.state.settings.reducedMotion && this.state.life.quality!=='eco' && !cloud,cloud);
    if (Math.abs(target - this.dusk) >= 0.002) {
      const rate = this.timeOverride === 'auto' ? 0.11 : 0.48;
      this.dusk += THREE.MathUtils.clamp(target - this.dusk, -dt * rate, dt * rate);
      this.applyDusk(this.dusk);
    }
    this.world.lighting.setDusk(this.dusk,outside?night:0,cloud);
  }

  private applyDusk(value: number, immediate = false): void {
    this.dusk = immediate ? value : THREE.MathUtils.clamp(value, 0, 1);
    this.world.setDusk(this.dusk);
    this.audio.setDusk(this.dusk);
    this.renderer.toneMappingExposure = 1.06 - this.dusk * 0.2;
  }

  private showFinale(): void {
    this.mode = 'finale';
    this.hud.setPrompt(null);
    this.hud.setVisible(false);
    this.renderFinale();
    this.finaleEl.hidden = false;
  }

  private leaveFinale(): void {
    this.finaleEl.hidden = true;
    this.hud.setVisible(true);
    this.mode = 'playing';
    this.input.consumeLook();
    this.refreshUi();
    this.updateInteraction();
    this.audio.ui();
    if (this.state.festival.phase === 'ready') {
      window.setTimeout(() => {
        if (this.mode === 'playing') this.hud.toast(t('festivalReadyHint', this.lang));
      }, 900);
    }
  }

  private renderFinale(): void {
    this.finaleBody.textContent =
      t('finaleBody', this.lang) +
      (this.state.tiles.length === TILES.length ? ` ${t('finaleBodyAll', this.lang)}` : '');
    this.finaleStats.textContent = '';
    const stats: Array<[string, string]> = [
      [t('finaleTiles', this.lang), `${this.state.tiles.length}/${TILES.length}`],
      [t('finalePlaces', this.lang), `${this.state.discovered.length}/${DISCOVERIES.length}`],
      [t('finaleTime', this.lang), formatClock(this.state.elapsed, this.lang)],
      [t('finaleRank', this.lang), rankName(rankIndex(this.state), this.lang)]
    ];
    for (const [label, value] of stats) {
      const item = document.createElement('div');
      item.className = 'finale-stat';
      const labelEl = document.createElement('span');
      labelEl.textContent = label;
      const valueEl = document.createElement('strong');
      valueEl.textContent = value;
      item.append(labelEl, valueEl);
      this.finaleStats.appendChild(item);
    }
  }

  private persist(): boolean {
    if (!this.state.started && !this.saveAvailable) return false;
    if (this.currentInterior && this.interiorReturn) {
      this.state.interior = this.currentInterior.id;
      this.state.player = { ...this.interiorReturn };
    } else {
      this.state.interior = null;
      this.state.player.x = this.player.position.x;
      this.state.player.z = this.player.position.z;
      this.state.player.rot = this.player.facing;
      this.state.player.yaw = this.cameraRig.yaw;
      this.state.player.pitch = this.cameraRig.pitch;
    }
    this.state.vehicles = this.fleet.actors.map(vehicle => ({
      id: vehicle.spec.id,
      x: vehicle.motion.x,
      z: vehicle.motion.z,
      heading: vehicle.motion.heading
    }));
    updateMemories(this.state);
    if (this.original) return true;
    const saved = saveGame(this.state);
    if (saved) this.saveAvailable = true;
    byId('save-warning').hidden = saved;
    if (!saved && !this.saveFailed)
      this.hud.toast(
        this.lang === 'it'
          ? 'Salvataggio fallito. Esporta la partita dalle impostazioni.'
          : 'Save failed. Export your game in Settings.'
      );
    this.saveFailed = !saved;
    return saved;
  }

  private updateTitleNote(): void {
    const suffix =
      this.saveAvailable && this.state.started
        ? ` · ${rankName(rankIndex(this.state), this.lang)} · ${hospitality(this.state)}`
        : '';
    this.titleSaveNote.hidden = false;
    this.titleSaveNote.textContent =
      (this.saveAvailable ? t('saveFound', this.lang) : t('saveEmpty', this.lang)) + suffix;
    this.titleContinue.disabled = !this.saveAvailable;
    this.titleContinue.hidden = !this.saveAvailable;
    byId('title-portrait').hidden = !this.saveAvailable;
    const newGame = byId<HTMLButtonElement>('title-new');
    newGame.classList.toggle('btn-primary', !this.saveAvailable);
    newGame.classList.toggle('btn-ghost', this.saveAvailable);
  }

  private setLanguage(lang: Language): void {
    if (this.state.settings.lang === lang) return;
    this.state.settings.lang = lang;
    this.applyLanguage();
    this.persist();
  }

  private applyLanguage(): void {
    document.documentElement.lang = this.lang;
    byId('title-portrait').textContent = this.lang === 'it' ? 'Personalizza personaggio' : 'Customize character';
    if (this.mode === 'settings') this.syncSettings();
    for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
      const key = element.dataset.i18n;
      if (!key) continue;
      element.textContent = t(key as UiKey, this.lang);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-i18n-aria]')) {
      const key = element.dataset.i18nAria;
      if (!key) continue;
      element.setAttribute('aria-label', t(key as UiKey, this.lang));
    }

    const current = this.titleLang.querySelector<HTMLElement>('.lang-current');
    const other = this.titleLang.querySelector<HTMLElement>('.lang-alt');
    if (current) current.textContent = this.lang.toUpperCase();
    if (other) other.textContent = this.lang === 'it' ? 'EN' : 'IT';

    byId<HTMLButtonElement>('lang-it').classList.toggle('is-active', this.lang === 'it');
    byId<HTMLButtonElement>('lang-en').classList.toggle('is-active', this.lang === 'en');

    this.dialogue.setKeyLabel(this.input?.isTouch ? t('tapHint', this.lang) : 'E');
    this.hud.setLanguage(this.lang);
    this.touch.setLanguage(this.lang);
    this.train.setLanguage(this.lang);
    byId('train-ride-memory').textContent = ticketNote('ticket', this.lang);
    byId('train-wait').textContent = this.lang === 'it' ? 'Aspetta le 18:42' : 'Wait until 18:42';
    byId('train-ride-exit').textContent = this.lang === 'it' ? 'Scendi' : 'Get off';
    byId('train-ride-hint').textContent = this.lang === 'it' ? 'Trascina per guardare dal finestrino' : 'Drag to look out the window';
    const italianPhoto = this.lang === 'it';
    byId('btn-free-photo').setAttribute('aria-label', italianPhoto ? 'Modalità Cartolina' : 'Postcard mode');
    byId('framing-shoot').textContent = italianPhoto ? 'Scatta' : 'Take photo';
    byId('framing-close').textContent = italianPhoto ? 'Esci' : 'Exit';
    byId('framing-opt-colour').textContent = italianPhoto ? 'Colore' : 'Colour';
    byId('framing-opt-mono').textContent = italianPhoto ? 'Bianco e nero' : 'Black and white';
    byId('framing-filter').setAttribute('aria-label', italianPhoto ? 'Filtro' : 'Filter');
    byId('pause-ghosts').textContent = this.lang === 'it' ? 'Fantasmi delle gare' : 'Race ghosts';
    byId('pause-editor').textContent = this.lang === 'it' ? 'Officina del borgo · F4' : 'Borgo workshop · F4';
    byId('btn-past').setAttribute('aria-label', this.lang === 'it' ? 'Specchio temporale' : 'Time mirror');
    this.updateTitleNote();
    if (this.journal.isOpen) this.journal.refresh(this.state, this.lang);
    if (this.mapPanel.isOpen) this.mapPanel.refresh(this.lang, this.currentWaypoint());
    if (!this.finaleEl.hidden) this.renderFinale();
    if (!this.festivalEndEl.hidden) this.showFestivalEnd();
    if (this.mode === 'playing') this.updateInteraction();
  }

  private syncSettings(): void {
    renderPreferences(
      this.state,
      () => {
        this.quality.resetScale();
        this.applyQuality();
        this.persist();
      },
      next => {
        if (!saveGame(next)) return false;
        this.stopRace();
        this.boostTimer = 0;
        this.timeOverride = 'auto';
        this.state = next;
        this.applyLanguage();
        this.applyReducedMotion();
        this.syncSettings();
        this.startFromState();
        return true;
      }
    );
    this.volumeInput.value = String(Math.round(this.state.settings.volume * 100));
    this.volumeValue.textContent = this.volumeInput.value;
    this.reducedInput.checked = this.state.settings.reducedMotion;
    byId<HTMLButtonElement>('lang-it').classList.toggle('is-active', this.lang === 'it');
    byId<HTMLButtonElement>('lang-en').classList.toggle('is-active', this.lang === 'en');
  }

  private applyReducedMotion(): void {
    this.cameraRig.instant = this.state.settings.reducedMotion;
    document.body.classList.toggle('reduced-motion', this.state.settings.reducedMotion);
  }

  private applyQuality() {
    this.quality.apply(this.renderer, this.state.life.quality, this.isMobile);
  }

  private onResize = (): void => {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applyQuality();
    this.renderer.setSize(width, height, false);
    if (this.currentInterior) this.cameraRig.distance = 2.8;
    else if (this.travel === 'fly') this.cameraRig.distance = 9.5;
    else if (this.activeVehicle) this.cameraRig.distance = width / height < 0.82 ? 9.5 : 8.8;
    else this.cameraRig.distance = width / height < 0.82 ? 8.5 : 7.2;
  };

  private onVisibility = (): void => {
    this.loop.reset();
    if (document.hidden) this.audio.setWeather(false);
    if (document.hidden && this.mode !== 'title') this.persist();
  };

  private fadeLoading(): void {
    window.setTimeout(() => {
      this.loadingEl.classList.add('is-out');
      window.setTimeout(() => {
        this.loadingEl.hidden = true;
      }, 650);
    }, 280);
  }
}
