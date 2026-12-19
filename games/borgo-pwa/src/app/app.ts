import {nearestYard,recordYard,type YardTarget,yardLabel} from '../game/courtyardInteractions';
import {courtyards,yardPoint} from '../simulation/Courtyards';
import { groundAt } from '../audio/Footfalls';
import { journeyStops, advanceDonninoJourney } from '../game/donninoJourney';
import { choosePortrait, homePanel, interiorDirectory, piano, playCabinet, playCoinPusher, challenge, playJob, wildlifeDialog, playPhrase, recordSignal } from '../ui/lazyInteractions';
import { advanceDonnino, donninoChapters, donninoStops } from '../game/donnino';
import { troupeScooter } from '../campaign/TroupeTransport';
import { encounterAction, encounterOutcome } from '../campaign/encounterActions';
import type { EncounterId } from '../campaign/encounters';
import { EndingWorld, endingSites } from '../campaign/EndingWorld';
import { ChorusCompanion } from '../campaign/ChorusCompanion';
import { utilityVehicle } from '../world/StreetTraffic';
import { makeStreetRoute, sampleStreetRoute, type StreetRoute } from '../simulation/StreetMobility';
import { mobilityGraph, type Closure } from '../simulation/MobilityGraph';
import { CampaignCrowd } from '../campaign/CampaignCrowd';
import { addClamor, decayClamor, clamorLevel } from '../campaign/clamor';
import { CampaignWorld } from '../campaign/CampaignWorld';
import { CinematicDirector, type Shot } from '../campaign/CinematicDirector';
import { episodes, available, startEpisode, campaignPlace, nearPlace, melody, type StepKind } from '../campaign/campaign';
import { selectEncounter, finishEncounter } from '../campaign/encounterDirector';
import { encounters } from '../campaign/encounters';
import { campaignRequirements, completeCampaignAction, type CampaignContext } from '../campaign/requirements';
import { CinematicScore } from '../campaign/score';
import { campaignClips, campaignPhoto } from '../campaign/clips';
import { chorusGates, chorusStart, startChorus, tickChorus, interviewChorus } from '../campaign/storyState';
import { walkingPath } from '../campaign/walkingAudit';
import type { ProductionBenchmark } from '../campaign/benchmark';
import { recordCanvas, type RecordingFormat } from '../campaign/recording';
import { campaignDialogue } from '../campaign/dialogue';
import { campaignLine, translateCampaign } from '../campaign/localization';
import { weeklyBroadcast } from '../campaign/weekly';
import { programmes, news, campaignRadioLine, type Programme } from '../campaign/broadcast';
import { AnimatedPeople } from '../rendering/AnimatedPeople';
import { DistrictScenes } from '../world/DistrictScenes';
import { EpochWorld } from '../world/EpochWorld';
import { inHistoricCentre, isAlternateEpoch, epochNames, nearestGate, type Epoch } from '../game/epochs';
import { HistoricalWorld, HISTORY_ORIGIN, HISTORY_SPAWN } from '../world/HistoricalWorld';
import { prepareHistoricalAssets, activateHistoricalAssets, releaseHistoricalAssets } from '../world/HistoricalAssets';
import { historicalEras } from '../data/historicalEras';
import { chooseEpoch, playTimeWarp } from '../ui/timeWarp';
import { districtMix } from '../data/districtIdentities';
import { transportCatalog } from '../data/transport';
import { INTERIOR_BY_ID } from '../data/interiors';
import { jobShop } from '../jobs/state';
import { JobBoards } from '../world/JobBoards';
import { jobCatalog, type JobId } from '../jobs/catalog';
import { completeShift } from '../jobs/state';
import { FrogMascot } from '../world/FrogMascot';
import { WildlifeWorld } from '../ecology/WildlifeWorld';
import { fauna, observe, toggleAdoption, type SpeciesId } from '../ecology/catalog';
import { clearWildlifePhotos, saveWildlifePhoto } from '../ecology/photos';
import { greetResident, profiles } from '../simulation/Residents';
import { barStaff, barMenu, barGreeting, favoriteOrder, recordOrder, observePerson, drinks,
  breadAvailable, bakeryVisit, paperPrice, paperReserved, paperHeadline, buyPaper, childGreeting } from '../game/townMemory';
import { TownMemoryProps } from '../world/TownMemoryProps';
import { townService, type ServiceChoice } from '../ui/townService';
import { credits } from '../simulation/EconomySystem';
import type { Localized } from '../data/types';
import { catalogById, type CatalogInteriorId } from '../data/interiorCatalog';
import { gesture, motionProp } from '../animation/PersonMotion';
import { applyPortrait } from '../rendering/Portrait';
import { readAppearance } from '../game/appearance';
import { atmosphere } from '../rendering/Atmosphere';
import { closedAt, grip, localTime, nightAt, previewMinutes, seasonalAction, stalls } from '../simulation/Seasons';
import { districtAt } from '../world/DistrictManager';
import { GameEngine } from '../core/GameEngine';
import { GameLoop } from '../core/GameLoop';
import { portraitZoom } from '../rendering/viewport';
import { QualityManager } from '../rendering/QualityManager';
import { ContentLayer, inFrame } from '../rendering/ContentLayer';
import { catalog, currentObjective, nearestEntity, objectiveText } from '../gameplay/QuestSystem';
import { readAdventure } from '../gameplay/InventorySystem';
import { titleOf, nameOf } from '../content/catalog';
import { cloneState } from '../core/GameState';
import { pinPhoto } from '../data/photo';
import { balconyRail } from '../world/home';
import { parking } from '../game/home';
import { deliverMail, findMail } from '../game/mail';
import { createBorgoTools, downloadJson, readGhost, type SharedGhost } from '../ui/borgoTools';
import { hearTownRumour, updateMemories } from '../simulation/SocialSystem';
import { radioBulletin, townEvent } from '../game/townEvents';
import { liveAnnualEvent } from '../simulation/AnnualCalendar';
import { AnnualEventWorld } from '../world/annualEvents';
import { Fairground } from '../world/fairground';
import { StreetTraffic } from '../world/StreetTraffic';
import { SkidMarks } from '../world/SkidMarks';
import { buildRailInfrastructure, type RailInfrastructure } from '../world/RailTrack';
import { MainlineTrains } from '../world/MainlineTrains';
import { BEYOND, CROSSINGS, mainlineStates, besideDoors, carPose, platformSpot, clock, closedCrossings, CONSISTS, destination, kindName, onLine, projectOnTrack, spotBeside, stopNear, trackPoint, trainLength, TRACKS, departures, boardDepartures, fogDelayNote, highspeedNear, underpassHeads, type ServiceState, type TrackId } from '../game/mainline';
import { StreetStoryDirector } from '../world/StreetStoryDirector';
import { busDepartures } from '../simulation/StreetMobility';
import { fairRideById, fairgroundOpen, fairRoadPose, type FairRideId } from '../data/fairground';
import { cabinets, type CabinetId } from '../gameplay/MinigameSystem';
import { advanceTicket, matchTicketMelody, ticketMotif, ticketNote } from '../game/ticket';
import { applyDialogue, indicator } from '../gameplay/DialogueSystem';
import { findInteraction, actionForTarget, promptFor, type Interaction } from '../game/interactions';
import { renderPreferences } from '../ui/preferences';
import { makeMemories } from '../world/memories';
import { makeTabby, streetLife } from '../rendering/EffectsManager';
import { challengeFor } from '../ui/challengeKeys';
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
import { pointAlongTrack, minutesUntilTrain, trainStatus, trainWindow, type TrainPhase, type TrainStatus } from '../simulation/TrafficSystem';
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
import { withKey } from '../ui/keyHints';
import { StationLife } from '../world/StationLife';
import { TICKET_MACHINE, announcement, buyTicket, inspect } from '../game/station';
import { cardNote, cheering, matchOn, regularsAt, stampCard } from '../game/dolceVita';
import { DolceVitaLife } from '../world/DolceVitaLife';
import { fromRoman, toRoman } from '../game/viaEmilia';
import { clearBoard, loadBoard, photoTags, postToBoard, recordPost } from '../game/borgoApp';
import { boardThumbnail, openBorgoApp } from '../ui/borgoApp';
import { SQUARE_BARS, squareBarDoor } from '../data/squareBars';
const BASSA_DAY = new THREE.Color(0xc8c6bc), BASSA_NIGHT = new THREE.Color(0x4a4d52);
import type { NpcActor } from '../world/npcs';
import { createFestival, type FestivalActor } from '../world/festival';
import { loadBlenderModels, type LoadedModels } from '../world/models';
import { isTouchDevice, initialRenderQuality } from '../rendering/RenderProfiles';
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
  | 'campaignRide'
  | 'cinematic'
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
  | 'railRide'
  | 'fairRide'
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
  private readonly townMemoryProps: TownMemoryProps;
  private readonly districtScenes: DistrictScenes;
  private readonly jobBoards: JobBoards;
  private readonly wildlife: WildlifeWorld;
  private readonly filippo: FrogMascot;
  private readonly tableau: ReturnType<typeof makeMemories>;
  private readonly climate:ReturnType<typeof atmosphere>;
  private readonly street: ReturnType<typeof streetLife>;
  private readonly traffic: StreetTraffic;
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
  private readonly annual: AnnualEventWorld;
  private readonly fairground: Fairground;
  private fairRide: {id:FairRideId; elapsed:number; fov:number; yaw:number; pitch:number} | null = null;
  private readonly raceVisual: RaceVisual;
  private readonly touch: TouchControls;

  private travel: TravelMode = 'walk';
  private radioEnabled = false;
  private boarding: {from: THREE.Vector3; to: THREE.Vector3; vehicle: VehicleActor; entering: boolean; elapsed: number} | null = null;
  private readonly epochWorld: EpochWorld;
  private historyWorld: HistoricalWorld | null = null;
  private sharedGhost: SharedGhost | null = null;
  private readonly engine = new GameEngine();
  private readonly loop = new GameLoop();
  private readonly quality = new QualityManager();
  private readonly animatedPeople=new AnimatedPeople();
  private readonly content = new ContentLayer();
  private readonly cinema = new CinematicDirector();
  private readonly campaignWorld = new CampaignWorld(this.scene);
  private readonly endingWorld = new EndingWorld(this.scene);
  private readonly campaignCrowd = new CampaignCrowd(this.scene);
  private clamorTimer = 0;
  private foEncounter: ReturnType<typeof selectEncounter> = null;
  private campaignPhotoPending = false;
  private encounterPhotoPending:{id:EncounterId;choice:string;index:number;seed:number;x:number;z:number}|null=null;
  private campaignDrive = 0;
  private foStopSeconds=0;
  private readonly campaignCompanion=new ChorusCompanion();
  private campaignPianoDistance=0;
  private campaignLastPosition: {x:number;z:number} | null = null;
  private foRadioTimer = 0;
  private foProgramme: Programme = 'borgo';
  private foBulletinIndex = 0;
  private foSpeech:SpeechSynthesisUtterance|null=null;
  private foRecording: ReturnType<typeof recordCanvas> = null;
  private foSceneEra=false;
  private foBenchmark:ProductionBenchmark|null=null;
  private roadClosures:Closure[]=[];
  private readonly foScore=new CinematicScore(n=>this.audio.scoreNote(n.midi,n.duration,n.level,n.delay,n.wave));
  private foGameplay: {capture:NonNullable<ReturnType<typeof recordCanvas>>;elapsed:number;banner:HTMLDivElement} | null=null;
  private foRide: {route:StreetRoute; approach:StreetRoute|null; approachAt:number; at:number; start:THREE.Vector3; facing:number;
    bus:THREE.Group; escort:THREE.Group|null; banner:HTMLDivElement} | null = null;
  private original: GameState | null = null;
  private priorLight: 'auto' | 'golden' | 'dusk' = 'auto';
  private readonly eventMarker = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.06, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffc857 })
  );
  private activeVehicle: VehicleActor | null = null;
  private currentInterior: InteriorSpec | null = null;
  private dolceVita: DolceVitaLife | null = null;
  private dolceCheer = false;
  private dolceSeen = '';
  private inCamp = false;
  private cryptReturnX = 4908.1;
  private interiorReturn: { x: number; z: number; rot: number; yaw: number; pitch: number } | null =
    null;
  private lastTrainPhase: TrainPhase | null = null;
  private rail!: RailInfrastructure;
  private mainline!: MainlineTrains;
  private stationLife!: StationLife;
  private stationVoiceAt = -1;
  private railRide: { id: string; track: TrackId; fov: number; view: 'out' | 'window'; yaw: number; pitch: number; departed: boolean; fade: number; away: number; inspected?: boolean } | null = null;
  private railAudio = { tick: 0, warned: -10, phases: new Map<string, string>() };
  private railFade!: HTMLDivElement;
  private railViewButton!: HTMLButtonElement;
  private trainRide: { fov: number; along: number; pitch: number; evening: boolean; departed: boolean; canExit: boolean } | null = null;
  private bumpCooldown = 0;
  /** Driving feel: body pitch and roll, the speed-widened field of view, tyre marks and squeal. */
  private drive = { lastSpeed: 0, pitch: 0, roll: 0, fovBoost: 0, skidStep: 0, screechCooldown: 0 };
  private skids!: SkidMarks;
  private streets!: StreetStoryDirector;
  /** A bump happened since the street story last looked. */
  private storyBump = false;
  private readonly headlamp = new THREE.SpotLight(0xffe6af, 0, 38, 0.47, 0.52, 1.45);

  private updateHeadlamp(): void {
    const vehicle = this.activeVehicle;
    this.headlamp.visible = vehicle?.kind === 'car' && this.dusk > 0.15;
    if (!vehicle || !this.headlamp.visible) return;
    const { x, z, heading } = vehicle.motion;
    const dx = Math.sin(heading), dz = Math.cos(heading);
    const front = vehicle.spec.model ? ({bus:3.6,garbage:2.8,van:2.2,tractor:1.45,motocarro:1.4,taxi:1.9}[vehicle.spec.model as 'bus'|'garbage'|'van'|'tractor'|'motocarro'|'taxi'] ?? .85) : 1.9;
    this.headlamp.position.set(x + dx * front, vehicle.spec.model === 'bus' ? 1 : .78, z + dz * front);
    this.headlamp.target.position.set(x + dx * (front+12), 0, z + dz * (front+12));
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

  private readonly isMobile = typeof window !== 'undefined' &&
    isTouchDevice(navigator,window.matchMedia('(pointer: coarse)').matches);
  private loadedModels:LoadedModels|null=null;

  private time = 0;
  private saveFailed = false;
  private readonly diagnostics = byId('life-debug');
  private dusk = 0;
  private currentZone = '';
  private saveAvailable = false;
  private settingsBack: 'pause' | 'title' = 'pause';
  private confirmBack: 'pause' | 'title' = 'title';
  private photoCompletionPending = false;
  private photoOriginalFov: number | null = null;
  private photoJob = false;
  private belvedereCamera: { yaw: number; pitch: number; distance: number; fov: number } | null = null;
  private readonly balcony = balconyRail();
  private belvedereYaw = 0;
  private belvederePitch = 0.02;

  constructor() {
    const loadedSave = loadGame();
    this.state = loadedSave ?? createInitialState();
    if(!loadedSave)this.state.life.quality=initialRenderQuality(navigator.userAgent);
    this.saveAvailable = loadedSave !== null;

    const canvas = byId<HTMLCanvasElement>('canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isMobile,
      powerPreference: 'high-performance'
    });
    this.quality.apply(this.renderer, this.state.life.quality, this.isMobile);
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
    this.applyQuality();
    this.epochWorld = new EpochWorld(this.scene, this.world.colliders);
    this.townMemoryProps = new TownMemoryProps(this.scene);
    this.districtScenes = new DistrictScenes(this.scene,this.world.colliders);
    this.jobBoards = new JobBoards(this.scene,this.world.colliders);
    this.wildlife = new WildlifeWorld(this.scene,this.world.colliders);
    this.filippo = new FrogMascot(this.scene,this.world.colliders);
    this.tableau = makeMemories(this.scene);
    this.street = streetLife(this.scene, this.world);
    this.traffic = new StreetTraffic(this.scene, this.world.colliders);
    this.skids = new SkidMarks(this.scene);
    this.streets = new StreetStoryDirector(this.scene, this.traffic.simulation.graph, {
      toast: text => this.hud.toast(text),
      sound: kind => { if (kind === 'fail') this.audio.bump(); else this.audio.checkpoint(); },
      save: () => this.persist(),
      cutscene: on => {
        this.input.setEnabled(!on);this.hud.setVisible(!on);
        if (on && this.activeVehicle) this.activeVehicle.motion.speed = 0;
        if (!on) {this.input.consumeLook();this.loop.reset();}
      },
      provideCar: (at, heading) => {
        const free=this.fleet.actors.filter(a=>a.kind==='car'&&!a.occupied&&!a.spec.model);
        if(free.some(a=>Math.hypot(a.motion.x-at.x,a.motion.z-at.z)<25))return;
        const p=this.player.position;
        const car=free.sort((a,b)=>Math.hypot(a.motion.x-p.x,a.motion.z-p.z)-Math.hypot(b.motion.x-p.x,b.motion.z-p.z))[0];
        if(car && this.world.colliders.isFree(at.x,at.z,1.2))car.setPose(at.x,at.z,heading);
      }
    });
    this.climate = atmosphere(this.scene,this.world,makeTabby());
    this.world.lighting.setupEnvironment(this.renderer);
    this.interiors = createInteriors(this.scene);
    this.scene.add(this.balcony);
    this.fleet = new VehicleFleet(this.scene, this.state.vehicles, VEHICLES);
    this.world.colliders.setDynamic(this.fleet.parkedObstacles());
    this.syncJobFinishes();
    this.train = createTrain(this.scene);
    this.rail = buildRailInfrastructure();
    this.scene.add(this.rail.group);
    this.mainline = new MainlineTrains();
    this.scene.add(this.mainline.group);
    this.stationLife = new StationLife(this.scene, this.world.colliders);
    this.festival = createFestival(this.scene, this.isMobile);
    this.annual = new AnnualEventWorld(this.scene, this.world.colliders, this.isMobile);
    this.fairground = new Fairground(this.scene, this.isMobile, this.world.colliders);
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
    byId('btn-past').onclick = () => void this.openTimeMirror();
    byId('pause-camera').onclick = () => {
      this.togglePerspective();
      this.resumeFromPause();
    };
    byId('pause-ghosts').onclick = () => this.openGhosts();
    byId('pause-editor').onclick = () => this.openRouteEditor();
    if(import.meta.env.DEV) {
      byId('pause-fo-editor').hidden=false;
      byId('pause-fo-editor').onclick=()=>{
        this.resumeFromPause();void this.openFuoriEditor();
      };
    }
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
      this.foBenchmark?.stop(false);
      if(this.foRide)this.endCampaignRide(false);
      if (this.mode !== 'title') this.persist();
      this.stopGameplayCapture();
    });
    window.addEventListener('keydown', e => {
      if (document.querySelector('.borgo-tools[open]')) return;
      if (e.code === 'KeyC' && !e.repeat) {
        if (this.mode === 'playing') this.openFraming();
        else if (this.mode === 'framing') this.closeFraming();
      }
      if (e.code === 'KeyB' && !e.repeat && this.mode === 'playing') this.togglePerspective();
      if (e.code === 'KeyV' && !e.repeat && this.mode === 'playing') void this.openTimeMirror();
      if (e.code === 'KeyV' && !e.repeat && this.mode === 'railRide') this.toggleRailView();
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
      this.renderer.render(this.historyWorld?.scene ?? this.scene, this.camera);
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
    this.renderScene();
    this.onResize();
    this.fadeLoading();
    void loadBlenderModels(this.scene, this.renderer.capabilities.getMaxAnisotropy(), models => {
      this.world.applyBlenderHeroProps(models.cloneHero);
      this.interiors.applyBlenderHeroProps(models.cloneHero);
      this.fleet.upgradeCarsWithBlender(models.cloneHero);
      this.renderer.shadowMap.needsUpdate = true;
    }, (file,loaded)=>{
      this.world.setLandmarkLoaded(file,loaded);
      this.renderer.shadowMap.needsUpdate=true;
    }).then(models => {
      this.loadedModels=models;
      this.world.shopLights.register(models.landmarksGroup);
      this.renderer.shadowMap.needsUpdate = true;
    });
    // Development probe for the performance walk in PERFORMANCE.md (not in the production build).
    if (import.meta.env.DEV) (window as unknown as { __borgo: unknown }).__borgo = {
      go: (x: number, z: number, facing = 0) => {
        const safe = resolveCircle({ x, z }, this.player.radius + 0.05, this.world.colliders);
        this.player.teleport(safe.x, safe.z, facing);
        this.cameraRig.snapTo(this.player.position);
        this.currentZone = '';
        this.updateZone(true);
      },
      render: () => ({ ...this.renderer.info.render, geometries: this.renderer.info.memory.geometries,
        dpr: this.renderer.getPixelRatio(), quality: this.state.life.quality }),
      state: () => this.state,
      enter: (id: string) => { const spec = INTERIORS.find(room => room.id === id); if (spec) this.enterInterior(spec); },
      leave: () => this.exitInterior(),
      history: () => this.historyWorld,
      warp: (epoch: Epoch) => this.warpToEpoch(epoch),
      scene: () => this.scene,
      camera: () => this.camera
    };
    requestAnimationFrame(this.frame);
  }

  private bindDom(): void {
    byId('touch-horn').onclick = () => this.handleHorn();
    byId('train-wait').onclick = () => this.waitForTrain();
    byId('train-ride-exit').onclick = () => this.mode === 'fairRide' ? this.leaveFairRide() : this.mode === 'railRide' ? this.leaveMainline() : this.leaveTrain();
    this.railViewButton = document.createElement('button');
    this.railViewButton.id = 'rail-view';
    this.railViewButton.className = 'btn';
    this.railViewButton.type = 'button';
    this.railViewButton.hidden = true;
    this.railViewButton.onclick = () => this.toggleRailView();
    byId('train-ride').querySelector('.train-ride-controls')?.append(this.railViewButton);
    this.railFade = document.createElement('div');
    this.railFade.className = 'rail-fade';
    this.railFade.hidden = true;
    byId('train-ride').append(this.railFade);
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

    byId('btn-fuori-onda').onclick = () => void this.openFuoriOnda();
    byId('pause-fuori-onda').onclick = () => {
      if(this.mode !== 'paused') return;
      this.resumeFromPause(); void this.openFuoriOnda();
    };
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
    if(this.mode!=='playing' && this.foSpeech)this.stopFuoriSpeech();
    if (!['title', 'playing', 'dialogue', 'belvedere', 'framing', 'trainRide', 'railRide', 'fairRide', 'cinematic', 'campaignRide'].includes(this.mode)) {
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
    if(this.mode === 'campaignRide') {
      this.tickCampaignRide(dt);return;
    }
    if(this.mode === 'cinematic') {
      this.cinema.tick(dt);
      const shot=this.cinema.currentShot;
      this.campaignWorld.setSceneRole(shot.cue ?? shot.title);
      this.campaignWorld.animateScene(now/1000,this.state.settings.reducedMotion);
      this.foScore.tick(dt,shot.era==='eighties' || shot.title.startsWith('C04') ? 'memory' :
        shot.title.startsWith('C08') ? 'finale' : 'warm');
      const era=shot.era==='eighties';
      if(era!==this.foSceneEra) {
        this.foSceneEra=era;
        this.epochWorld.update(era || this.state.life.epoch==='eighties',this.time,this.state.settings.reducedMotion,!this.currentInterior);
        this.world.sky.setPeriod(era || this.state.life.epoch==='eighties');
      }
      if(shot.view?.fair && !this.currentInterior) this.fairground.setActive(true,this.lang);
      this.cinema.render(this.camera,()=>{
        if(shot.view && !this.currentInterior && !this.historyWorld){
          this.world.stream.update(this.camera.position,this.quality.effectiveQuality(this.state.life.quality),this.isMobile,true,this.time);
          this.loadedModels?.updateLandmarks(this.camera.position,this.quality.effectiveQuality(this.state.life.quality),true,this.time);
          this.world.sky.mesh.position.copy(this.camera.position);
        }
        this.renderScene();this.foRecording?.frame();
      },this.currentInterior ? undefined : (x,z)=>this.world.colliders.isFree(x,z,.25),
        shot.view ? undefined : this.campaignWorld.sceneFocus(shot.frame,shot.cue ?? shot.title));
      return;
    }
    if(this.mode === 'playing' && this.streets.cinema.active) {
      this.streets.cinema.tick(dt);
      this.streets.cinema.render(this.camera,()=>this.renderScene());
      return;
    }
    if(this.mode === 'playing') {
      this.updateCampaignTravel(dt);
      const progress=this.state.campaign;
      if(progress.active==='04' && progress.step===1) {
        const tandem=this.travel==='bike' && this.activeVehicle?.spec.model==='tandem';
        const event=tickChorus(progress.chorusRun,dt,this.player.position,tandem);
        if(event) {
          this.persist();this.updateWaypoint();this.audio.checkpoint();
          this.hud.toast(event==='finish' ? (progress.chorusRun.result==='winner'?'Coro · Vittoria!':'Coro · Intervista al vincitore') : 'Coro · Tappa raggiunta');
        }
        this.campaignCompanion.update(tandem && progress.chorusRun.status==='running' ? this.activeVehicle!.group : null,this.time*8);
      } else this.campaignCompanion.update(null,0);
      if(progress.active==='01' && progress.step===1 && !progress.scarletDetour &&
        this.state.life.epoch==='present' && !this.currentInterior && !this.historyWorld) {
        const market=campaignPlace('garibaldi');
        const stopped=this.travel==='walk' || (!!this.activeVehicle && Math.abs(this.activeVehicle.motion.speed)<.5);
        this.foStopSeconds=stopped && Math.hypot(this.player.position.x-market.x,this.player.position.z-market.z)<12 ? this.foStopSeconds+dt : 0;
        if(this.foStopSeconds>=2) {
          progress.scarletDetour=true;this.persist();
          this.hud.toast(this.lang==='it'?'Sara · Il mercato ci ha salutati!':'Sara · The market waved to us!');
          this.audio.townMotif(melody);
        }
      } else this.foStopSeconds=0;
      if(this.foGameplay) {
        this.foGameplay.elapsed+=dt;
        const label=this.foGameplay.banner.querySelector('span')!;
        label.textContent='Ripresa gameplay · '+Math.ceil(Math.max(0,45-this.foGameplay.elapsed))+' s';
        if(this.foGameplay.elapsed>=45)this.stopGameplayCapture();
      }
      this.clamorTimer+=dt;
      if(this.clamorTimer>=10){this.clamorTimer=0;decayClamor(this.state.campaign.clamor);}
      const freeEncounter=!this.currentInterior && !this.historyWorld && !this.race.active && this.travel==='walk' &&
        this.state.festival.phase!=='procession' && this.state.life.epoch==='present';
      const clock=localTime(this.state);
      const fairAvailable=fairgroundOpen(clock.day,clock.hour) || ['10','11','12'].includes(this.state.campaign.active ?? '');
      if(!freeEncounter)this.foEncounter=null;
      else {
        const candidate=encounters.find(e=>e.id===this.foEncounter?.id);
        if(candidate && Math.hypot(campaignPlace(candidate.place).x-this.player.position.x,
          campaignPlace(candidate.place).z-this.player.position.z)>110) this.foEncounter=null;
        if(!this.foEncounter) {
          this.foEncounter=selectEncounter(this.state.campaign,this.player.position,this.state.elapsed,fairAvailable,clock);
          if(this.foEncounter)this.hud.toast('Passaparola · Un incontro ti aspetta. Apri il telefono per i dettagli.');
        }
      }
      const encounter=encounters.find(e=>e.id===this.foEncounter?.id);
      this.campaignWorld.showEncounter(encounter && freeEncounter && !this.foBenchmark?.setup.baseline ? campaignPlace(encounter.place) : null,
        this.time,this.state.settings.reducedMotion);
      this.campaignCrowd.update(dt,this.time,this.state.campaign.clamor.score,this.player.position,this.player.facing,
        !this.currentInterior && !this.historyWorld && this.travel==='walk' && !this.foBenchmark?.setup.baseline,this.state.life.quality==='eco',
        this.world.colliders,this.state.settings.reducedMotion);
      const ep=episodes.find(e=>e.id===this.state.campaign.active);
      const step=ep?.steps[this.state.campaign.step];
      this.endingWorld.update(this.state.campaign.ending,!this.currentInterior && !this.historyWorld && this.state.life.epoch==='present' && !this.foBenchmark?.setup.baseline,
        (x,z,r)=>this.world.colliders.isFree(x,z,r));
      this.campaignWorld.showHome(this.state.campaign,this.currentInterior?.id==='casa' && !this.foBenchmark?.setup.baseline);
      this.campaignWorld.update(this.state.campaign,this.time,this.player.position,this.player.facing,
        !this.currentInterior && !this.historyWorld && !this.foBenchmark?.setup.baseline,step?.kind==='drive' || (ep?.id==='01' && this.state.campaign.step===2),
        this.state.settings.reducedMotion,this.state.life.epoch==='present' ? (x,z,r)=>this.world.colliders.isFree(x,z,r) : undefined);
      if(this.radioEnabled) {
        this.foRadioTimer+=dt;
        if(this.foRadioTimer>45) {
          this.foRadioTimer=0;
          const line=campaignRadioLine(this.state.campaign,this.foProgramme,this.foBulletinIndex++);
          this.hud.toast('Radio Borgo · '+translateCampaign(line,this.lang));
          this.speakFuoriRadio(line);
        }
      }
    }
    const zone = this.mode === 'playing' ? (this.historyWorld ? 'epoch-'+this.state.life.epoch : this.currentZone || 'outskirts') : '';
    if (this.quality.sample(now, this.renderer, zone, eco, this.diagnostics, this.animatedPeople.stats)) this.applyQuality();
    this.time += dt;
    const renderQuality=this.quality.effectiveQuality(this.state.life.quality);
    const outdoors=!this.historyWorld && !this.currentInterior;
    const streamPosition=this.mode==='title'?this.camera.position:this.player.position;
    if(this.world.stream.update(streamPosition,renderQuality,this.isMobile,outdoors,this.time))
      this.renderer.shadowMap.needsUpdate=true;
    this.loadedModels?.updateLandmarks(streamPosition,renderQuality,outdoors,this.time);
    if (this.historyWorld && isAlternateEpoch(this.state.life.epoch)) {
      this.audio.acoustics?.update(this.player.position,this.camera.quaternion,null,TRAIN_PLATFORM,0,true,false);
      if (this.mode === 'playing') {
        const look=this.input.consumeLook();
        if(this.eyeLevel()) this.cameraRig.lookFromEyes(look.x,look.y);
        else this.cameraRig.look(look.x,look.y);
        this.player.motionContext='normal';
        if(this.travel==='fly') {
          this.player.updateFlight(dt,{x:this.input.moveX,z:this.input.moveZ},this.input.vertical,
            this.cameraRig.yaw,this.historyWorld.collision.bounds,this.historyWorld.canFlyAt);
          this.updateTravelHud();
        } else {
          this.player.update(dt,{x:this.input.moveX,z:this.input.moveZ},this.input.isRunning,
            this.cameraRig.yaw,this.historyWorld.collision);
        }
        if(this.eyeLevel()) this.cameraRig.eyeView(this.player.position);
        else this.cameraRig.update(dt,this.player.position);
        this.engine.advance(this.state,dt,'walk');
        this.updateDay();
        this.updatePlayerVisibility();
        this.updateInteraction();
        this.hud.updateCompass(this.cameraRig.heading,null);
        if(this.travel==='walk') this.updateFootsteps();
      } else this.input.consumeLook();
      this.historyWorld.update(this.time,this.camera,this.state.settings.reducedMotion);
      const camp=this.historyWorld.camp;
      const inCamp=!!camp && Math.abs(this.player.position.x-HISTORY_ORIGIN.x-camp.x)<camp.half && Math.abs(this.player.position.z-HISTORY_ORIGIN.z-camp.z)<camp.half;
      if(inCamp && !this.inCamp) this.hud.toast(this.lang==='it'
        ? 'Accampamento romano: vallo, palizzata e tende di cuoio in file ordinate. Ricostruzione evocativa.'
        : 'Roman camp: bank, palisade and leather tents in neat rows. An evocative reconstruction.');
      this.inCamp=inCamp;
      this.historyWorld.donninoJourney?.update(this.state.life.donninoJourney.stage,this.time,this.state.settings.reducedMotion,this.player.position);
      this.renderer.render(this.historyWorld.scene,this.camera);
      return;
    }
    const motionWeather = localTime(this.state);
    const districtVisible=['playing','dialogue','framing','belvedere'].includes(this.mode) && !this.currentInterior;
    this.districtScenes.update(this.player.position,motionWeather.hour,motionWeather.rain,motionWeather.season,
      this.time,dt,districtVisible,this.state.settings.reducedMotion);
    this.audio.setDistricts(districtVisible ? districtMix(this.player.position) : [],nightAt(motionWeather.hour),this.lang);
    const annualEvent = this.mode === 'title' ? null : liveAnnualEvent(motionWeather.day, motionWeather.hour);
    const storyFair = this.mode !== 'title' && ['10','11','12'].includes(this.state.campaign.active ?? '');
    const fairOpen = fairgroundOpen(motionWeather.day,motionWeather.hour) || storyFair;
    if (this.fairground.setActive(this.mode !== 'title' && fairOpen, this.lang)) this.renderer.shadowMap.needsUpdate = true;
    if (this.fairground.update(dt, this.time, motionWeather.dusk, this.state.settings.reducedMotion, this.player.position) &&
      (this.mode === 'playing' || this.mode === 'fairRide')) this.audio.townMotif([0,2,4,2,1,3]);
    if (this.annual.setEvent(annualEvent?.event ?? null, this.lang)) this.renderer.shadowMap.needsUpdate = true;
    this.annual.setHolidayTime(this.mode === 'title' ? -1 : motionWeather.day, motionWeather.hour);
    if (this.annual.updateFireworks(dt, motionWeather.hour, this.player.position)) this.audio.firework();
    const annualLocation = this.annual.location;
    const roadClosures = [
      ...(annualEvent?.event.pedestrian && annualLocation ? [{...annualLocation,radius:10}] : []),
      ...(fairOpen && this.mode !== 'title'
        ? [35,65,95,125,155,185,215,240].map(d=>({...fairRoadPose(d),radius:9})) : []),
      ...(motionWeather.season===3 ? stalls.map(s=>({...s,radius:4})) : []),
      ...(this.state.life.epoch==='present' ? closedCrossings(this.state.elapsed).map(c=>({...c.at,radius:c.radius,hold:true})) : [])
    ];
    this.roadClosures=roadClosures;
    this.traffic.setFog(motionWeather.mist>=1 && this.state.life.epoch==='present');
    this.traffic.update(this.mode==='playing' ? dt : 0,1020+this.state.elapsed+this.state.life.offset,
      this.player.position,!this.currentInterior && this.mode!=='title' && this.state.life.epoch!=='eighties',
      this.state.life.quality==='eco',roadClosures,this.trafficThreat());
    {
      const {horns,startles}=this.traffic.simulation.drainEvents();
      const here=this.player.position;
      for(const h of horns.slice(0,2))this.audio.eraSound('horn','car',Math.hypot(h.x-here.x,h.z-here.z));
      if(startles.length)this.audio.startle(Math.hypot(startles[0].x-here.x,startles[0].z-here.z));
    }
    this.skids.update(this.time);
    if (this.annual.update(dt, this.time, this.player.position, this.mode === 'playing' && !this.currentInterior,
      this.state.settings.reducedMotion) && annualEvent) this.audio.townMotif(annualEvent.event.notes);
    if (['playing', 'dialogue', 'framing', 'belvedere', 'trainRide', 'railRide'].includes(this.mode)) {
      this.world.updateResidents(this.state.life.residents, 1020 + this.state.elapsed + this.state.life.offset,
        motionWeather.rain, this.time, this.player.position, this.state.settings.reducedMotion,
        annualEvent && annualLocation ? { event: annualEvent.event, x: annualLocation.x, z: annualLocation.z + 6 } : null);
    }
    this.townMemoryProps.update(this.state.life.townMemory, !this.currentInterior && this.mode !== 'title');
    const motionContext = this.currentInterior ? 'normal' : motionWeather.rain ? 'rain'
      : motionWeather.snow || motionWeather.season === 3 ? 'cold' : 'normal';
    this.world.setMotionContext(motionContext, this.mode === 'dialogue');
    this.player.motionContext = motionContext;
    this.audio.update(dt);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (this.mode === 'trainRide' || this.mode === 'railRide' || this.mode === 'fairRide') this.engine.advance(this.state, dt, 'ride');
    const train = this.mode === 'title' ? trainStatus(this.time) : this.engine.train(this.state);
    this.train.update(dt, this.time, train, this.lang, this.mode === 'trainRide');
    this.updateMainline(dt);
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

      if (this.boarding) {
        this.updateBoarding(dt);
        this.cameraRig.update(dt, this.player.position);
      } else if (this.travel === 'fly') {
        this.player.updateFlight(
          dt,
          { x: this.input.moveX, z: this.input.moveZ },
          this.input.vertical,
          this.cameraRig.yaw,
          this.state.life.epoch==='eighties' ? {
            minX:-385,maxX:75,minZ:-110,maxZ:155
          } : this.world.colliders.bounds,
          this.state.life.epoch==='eighties' ? this.epochWorld.canFlyAt : undefined
        );
        this.cameraRig.update(dt, this.player.position);
      } else if (this.activeVehicle) {
        this.updateDriving(dt);
        this.activeVehicle.setRiderVisible(!this.state.life.cockpit);
        if (this.state.life.cockpit) {
          const eye = this.activeVehicle.spec.model ? transportCatalog[this.activeVehicle.spec.model].eye : [0,1.35,.35] as [number,number,number];
          this.cameraRig.cockpitView(this.player.position,this.activeVehicle.motion.heading,eye);
        } else this.cameraRig.update(dt, this.player.position);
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
      if (this.currentInterior) this.interiors.update(this.time, this.quality.effectiveQuality(this.state.life.quality), this.player.position);
      this.updateDolceVita();
      this.engine.advance(this.state, dt, 'walk');
      this.updateDay();
      this.updatePlayerVisibility();
      this.updateInteraction();
      this.checkDiscoveries();
      this.updateStreetStory(dt);
      if (!this.currentInterior) {
        this.updateZone();
        this.updateRace(dt);
      }
      this.updateDusk(dt);
      if (this.travel === 'walk') this.updateFootsteps();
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
      if (this.currentInterior) this.interiors.update(this.time, this.quality.effectiveQuality(this.state.life.quality), this.player.position);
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
    } else if (this.mode === 'railRide') {
      this.updateRailRide(dt);
    } else if (this.mode === 'fairRide') {
      this.updateFairRide(dt);
    } else if (this.mode === 'framing') {
      gesture(this.player.rig, 'photo', this.time, dt);
      motionProp(this.player.rig, 'photo');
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
      this.mode !== 'trainRide' && this.mode !== 'railRide' && !this.race.active);
    this.street.update(
      this.state,
      this.mode === 'trainRide' || this.mode === 'railRide' || this.balcony.visible ? this.camera.position : this.player.position,
      this.time,
      dt,
      (!this.currentInterior || this.balcony.visible) && this.mode !== 'title',
      this.engine.companion, moving, this.travel==='car'?this.activeVehicle?.motion.speed:0
    );
    this.syncJobFinishes();
    this.fleet.setGarage(this.state.life.garage);
    this.fleet.updateParked(this.mode === 'playing' ? dt : 0);
    const weather = localTime(this.state);
    this.jobBoards.update(!this.currentInterior && this.mode!=='title');
    this.filippo.update(this.time,this.player.position,!this.currentInterior && this.mode!=='title',this.state.settings.reducedMotion);
    this.wildlife.update(this.time,this.player.position,this.state.life.ecology,weather.hour,weather.season,weather.rain,
      this.currentInterior?.id??null,this.mode!=='title',this.state.settings.reducedMotion,this.lang);
    const exterior = (!this.currentInterior || this.balcony.visible) && this.mode !== 'title';
    const passenger = this.mode === 'trainRide' || this.mode === 'railRide';
    const eye = passenger || this.balcony.visible ? this.camera.position : this.player.position;
    this.climate(this.state,eye,this.player.facing,this.time,this.dusk,this.currentInterior,exterior,
      this.travel==='walk' && !passenger && !this.currentInterior,this.activeVehicle);
    const nearbyHome=this.world.homes.update(eye,weather,this.time,renderQuality!=='eco',this.state.settings.reducedMotion);
    this.audio.acoustics?.update(eye,this.camera.quaternion,exterior?null:this.currentInterior,
      pointAlongTrack(train.distance),weather.hour,renderQuality==='eco',
      ['playing','dialogue','framing','belvedere','trainRide','railRide'].includes(this.mode),
      this.mode==='playing' && outdoors && this.travel==='walk' ? nearbyHome : undefined);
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
    this.updateSpeedFov(dt);
    this.renderScene();
  };

  private renderScene() {
    this.animatedPeople.update(this.scene);
    this.renderer.render(this.scene,this.camera);
    if(this.mode==='playing')this.foBenchmark?.sample(performance.now(),this.renderer);
    if(this.mode==='playing')this.foGameplay?.capture.frame();
  }

  /** The player's car as seen by walkers: only motorised vehicles make people jump aside. */
  private trafficThreat() {
    const v=this.activeVehicle;
    if(!v || v.kind!=='car' || this.mode!=='playing')return null;
    const {x,z,heading,speed}=v.motion;
    return {x,z,vx:Math.sin(heading)*speed,vz:Math.cos(heading)*speed};
  }

  /** Nose dives under braking, squats under throttle and leans out of corners; tyres mark the road. */
  private driveFeel(dt: number, oldHeading: number): void {
    const vehicle=this.activeVehicle, d=this.drive;
    if(!vehicle || vehicle.kind!=='car' || dt<=0) return;
    const {speed,heading,x,z}=vehicle.motion;
    const accel=(speed-d.lastSpeed)/dt; d.lastSpeed=speed;
    const yawRate=Math.atan2(Math.sin(heading-oldHeading),Math.cos(heading-oldHeading))/dt;
    const calm=this.state.settings.reducedMotion;
    const pitch=calm?0:THREE.MathUtils.clamp(-accel*.006,-.045,.06);
    const roll=calm?0:THREE.MathUtils.clamp(speed*yawRate*.0065,-.065,.065);
    d.pitch=THREE.MathUtils.damp(d.pitch,pitch,6,dt);d.roll=THREE.MathUtils.damp(d.roll,roll,6,dt);
    vehicle.group.rotation.order='YXZ';
    vehicle.group.rotation.x=d.pitch;vehicle.group.rotation.z=d.roll;
    // Hard braking or a tight turn at speed leaves marks under the rear wheels.
    const hardBrake=this.input.isBraking && Math.abs(speed)>7;
    const slide=Math.abs(speed)>9 && Math.abs(vehicle.motion.steering??0)>.72;
    d.screechCooldown=Math.max(0,d.screechCooldown-dt);
    if(hardBrake||slide){
      d.skidStep+=Math.abs(speed)*dt;
      while(d.skidStep>.55){
        d.skidStep-=.55;
        const fx=Math.sin(heading),fz=Math.cos(heading);
        for(const side of [-.72,.72])this.skids.add(x-fx*1.15+fz*side,z-fz*1.15-fx*side,heading,this.time);
      }
      if(d.screechCooldown<=0){this.audio.screech(Math.min(1,Math.abs(speed)/15));d.screechCooldown=.38;}
    } else d.skidStep=0;
  }

  /** Field of view widens a little with speed while driving in third person. */
  private updateSpeedFov(dt: number): void {
    const v=this.activeVehicle;
    const max=v?(v.spec.model?transportCatalog[v.spec.model].speed:VEHICLE_CONFIG[v.kind].maxSpeed):1;
    const target=v && v.kind==='car' && !this.state.life.cockpit && this.mode==='playing' && !this.state.settings.reducedMotion
      ? Math.min(1,Math.abs(v.motion.speed)/max)*9 : 0;
    let next=THREE.MathUtils.damp(this.drive.fovBoost,target,3,dt);
    if(target===0&&Math.abs(next)<1e-3)next=0;
    if(next===this.drive.fovBoost)return;
    this.camera.fov+=next-this.drive.fovBoost;this.drive.fovBoost=next;
    this.camera.updateProjectionMatrix();
  }

  private updateDriving(dt: number): void {
    const vehicle = this.activeVehicle;
    if (!vehicle) return;
    const oldHeading = vehicle.motion.heading;
    const collided = stepVehicle(
      vehicle.motion,
      vehicle.kind,
      {
        throttle: this.input.moveZ,
        steer: this.input.moveX,
        brake: this.input.isBraking
      },
      dt,
      vehicle.kind === 'car' ? { move: (from, delta, radius) =>
        this.fairground.trafficMove(from, this.annual.trafficMove(from, delta, radius), radius) } : this.world.colliders,
      grip(localTime(this.state).snow),
      vehicle.spec.model
    );
    if(this.state.campaign.active==='02' && this.state.campaign.step===1) {
      this.campaignPianoDistance+=Math.abs(vehicle.motion.speed)*dt;
      if(this.campaignPianoDistance>24) {
        this.campaignPianoDistance=0;this.audio.townMotif([Math.floor(this.time)%5]);
      }
    }
    vehicle.syncVisual(dt);
    this.driveFeel(dt, oldHeading);
    if (vehicle.kind === 'bike') {
      const speed = Math.min(1, Math.abs(vehicle.motion.speed) / 7);
      const lean = this.state.settings.reducedMotion ? 0 : this.input.moveX * speed * 0.22;
      vehicle.group.rotation.z = THREE.MathUtils.damp(vehicle.group.rotation.z, lean, 8, dt);
    }
    this.player.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.facing = vehicle.motion.heading;
    this.player.group.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.group.rotation.y = vehicle.motion.heading;
    if (this.state.life.cockpit) {
      this.cameraRig.yaw += Math.atan2(Math.sin(vehicle.motion.heading-oldHeading), Math.cos(vehicle.motion.heading-oldHeading));
    } else if (Math.abs(this.input.moveX) > 0.08 && Math.abs(vehicle.motion.speed) > 0.5) {
      const targetYaw = vehicle.motion.heading + Math.PI;
      const delta = Math.atan2(
        Math.sin(targetYaw - this.cameraRig.yaw),
        Math.cos(targetYaw - this.cameraRig.yaw)
      );
      this.cameraRig.yaw += delta * Math.min(1, dt * 3.2);
    }
    if (collided && this.bumpCooldown <= 0 && Math.abs(vehicle.motion.speed) > 0.4) {
      this.storyBump = true;
      this.audio.bump();
      this.bumpCooldown = 0.85;
    }
  }

  private syncDynamicColliders(): void {
    this.world.colliders.setDynamic([
      ...this.engine.collisions(this.state),
      ...(localTime(this.state).season===3?stalls.map(({x,z})=>({kind:'box' as const,x,z,hw:1.42,hd:.73})):[]),
      ...(this.state.life.epoch === 'eighties' ? [] : this.fleet.parkedObstacles()),
      ...(this.state.life.epoch === 'eighties' ? this.epochWorld.obstacles : []),
      ...this.districtScenes.colliders(this.player.position),
      ...(this.state.life.epoch === 'eighties' ? [] : this.traffic.simulation.colliders(this.player.position)),
      ...this.festival.obstacles(this.state.festival),
      ...this.annual.obstacles,
      ...this.fairground.obstacles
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

  private async openTimeMirror() {
    if (this.mode !== 'playing' || this.currentInterior || (this.travel !== 'walk' && this.travel !== 'fly')) return;
    this.mode = 'challenge';
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    try {
      const choice = await chooseEpoch(this.lang, this.state.life.epoch, this.player.position);
      if (choice && choice !== this.state.life.epoch) {
        if(choice !== 'present') {
          this.hud.toast(this.lang === 'it' ? 'Preparazione dell’epoca…' : 'Preparing the period…');
          await prepareHistoricalAssets(choice);
        }
        await this.warpToEpoch(choice);
      }
    } finally {
      this.mode = 'playing';
      this.input.setEnabled(true);
      this.hud.setVisible(true);
      this.input.consumeLook();
      this.updateInteraction();
    }
  }

  private setHistoryControls(active:boolean) {
    for(const id of ['btn-map','btn-free-photo','btn-time']) byId(id).hidden=active;
  }

  private clearHistoryWorld() {
    if (!this.historyWorld) return;
    this.scene.add(this.player.group,this.player.shadow);
    this.historyWorld.dispose();
    this.historyWorld=null;
    this.setHistoryControls(false);
    this.cameraRig.setColliders(this.world.colliders);
    this.hud.setMinimapVisible(true);
  }

  private installHistoryWorld(epoch: Exclude<Epoch,'present'|'eighties'>) {
    this.audio.setDistricts([],false,this.lang);
    this.audio.setWeather(false);
    this.audio.setWater(0);
    this.audio.setEngine(false,0,'car');
    this.audio.setFlight(false,0);
    this.audio.update(.2);
    const next=new HistoricalWorld(epoch);
    this.clearHistoryWorld();
    this.historyWorld=next;
    this.setHistoryControls(true);
    let shelterToastAt=-99;
    if(next.raid) next.raid.onEvent=(kind,distance)=>{
      if(kind==='siren'){
        this.audio.airRaidSiren();
        this.hud.toast(next.shelter
          ? (this.lang==='it'?'Allarme aereo! Corri al rifugio: segui la luce blu.':'Air raid! Run to the shelter: follow the blue light.')
          : (this.lang==='it'?'Allarme aereo! I bombardieri sono sopra il borgo.':'Air raid! Bombers are over the borgo.'));
      } else if(kind==='fighter') this.audio.fighterPass(distance);
      else if(kind==='drop') this.audio.bombWhistle(distance);
      else {
        const sheltered=next.inShelter(this.player.group.position);
        this.audio.blast(sheltered?distance*3:distance);
        if(sheltered&&distance<90&&this.time-shelterToastAt>30){shelterToastAt=this.time;this.hud.toast(this.lang==='it'?'Il rifugio regge: sei al sicuro.':'The shelter holds: you are safe.');}
        if(!sheltered && !this.state.settings.reducedMotion && distance<90){
          const canvas=this.renderer.domElement;
          canvas.classList.remove('blast-shake');void canvas.offsetWidth;canvas.classList.add('blast-shake');
        }
      }
    };
    if(next.events){
      const title=next.events.plan.title;
      next.events.onEvent=(kind,variant,distance,announce)=>{
        this.audio.eraSound(kind,variant,distance);
        if(announce)this.hud.toast(title[this.lang]);
      };
    }
    next.scene.add(this.player.group,this.player.shadow);
    this.cameraRig.setColliders(next.collision);
    this.hud.setMinimapVisible(false);
    this.hud.setZone(epochNames[epoch][this.lang]);
  }

  private async warpToEpoch(epoch: Epoch) {
    await playTimeWarp(this.lang, epoch, this.state.settings.reducedMotion, () => {
      const wasHistorical=!!this.historyWorld;
      if(this.travel==='fly') {
        const collision=this.historyWorld?.collision ?? this.world.colliders;
        const pos=resolveCircle(this.player.position,this.player.radius,collision);
        const facing=this.player.facing;
        this.resetTravel();
        this.player.teleport(pos.x,pos.z,facing);
      }
      if(epoch !== 'eighties') this.epochWorld.uninstallBlenderProps();
      if(epoch !== 'present') {
        activateHistoricalAssets(epoch);
        if(epoch === 'eighties') this.epochWorld.installBlenderProps(this.world.colliders);
      }
      if(isAlternateEpoch(epoch)) {
        if(!wasHistorical) this.state.life.epochReturn={
          x:this.player.position.x,z:this.player.position.z,rot:this.player.facing,
          yaw:this.cameraRig.yaw,pitch:this.cameraRig.pitch
        };
        const emilia=epoch==='roman' && !wasHistorical ? toRoman(this.player.position,this.player.facing,this.cameraRig.yaw) : null;
        this.installHistoryWorld(epoch);
        if(emilia){
          const pos=resolveCircle({x:HISTORY_ORIGIN.x+emilia.x,z:HISTORY_ORIGIN.z+emilia.z},this.player.radius,this.historyWorld!.collision);
          this.player.teleport(pos.x,pos.z,emilia.facing);
          this.cameraRig.reset(emilia.yaw,this.cameraRig.pitch);
          window.setTimeout(()=>this.hud.toast(this.lang==='it'?'Stesso punto della Via Emilia, duemila anni fa.':'Same spot on the Via Emilia, two thousand years ago.'),900);
        } else {
          this.player.teleport(HISTORY_SPAWN.x,HISTORY_SPAWN.z,0);
          this.cameraRig.reset(0,.3);
        }
      } else if(wasHistorical) {
        const road=this.state.life.epoch==='roman' ? fromRoman({x:this.player.position.x-HISTORY_ORIGIN.x,z:this.player.position.z-HISTORY_ORIGIN.z},this.player.facing,this.cameraRig.yaw) : null;
        this.clearHistoryWorld();
        const r=road ? {x:road.x,z:road.z,rot:road.facing,yaw:road.yaw,pitch:this.cameraRig.pitch} : this.state.life.epochReturn ?? {x:-313,z:18,rot:0,yaw:0,pitch:.3};
        const pos=resolveCircle(r,this.player.radius,this.world.colliders);
        this.player.teleport(pos.x,pos.z,r.rot);
        this.cameraRig.reset(r.yaw,r.pitch);
        this.state.life.epochReturn=null;
      }
      releaseHistoricalAssets(epoch === 'present' ? undefined : epoch);
      this.cameraRig.snapTo(this.player.position);
      this.state.life.epoch = epoch;
      this.epochWorld.update(epoch === 'eighties', this.time, this.state.settings.reducedMotion, !this.currentInterior);
      this.world.sky.setPeriod(epoch === 'eighties');
      for (const actor of this.fleet.actors) actor.group.visible = epoch !== 'eighties' && !isAlternateEpoch(epoch);
      this.renderer.domElement.classList.toggle('epoch-eighties', epoch === 'eighties');
      byId('btn-past').setAttribute('aria-pressed', String(epoch !== 'present'));
      this.audio.townMotif(epoch === 'eighties' ? [0, 3, 5, 3] : [5, 3, 0]);
      this.renderer.shadowMap.needsUpdate = true;
      if(this.historyWorld) {
        this.historyWorld.update(this.time,this.camera,this.state.settings.reducedMotion);
        this.renderer.render(this.historyWorld.scene,this.camera);
      } else {
        this.syncDynamicColliders();
        this.updateZone(true);
        this.renderScene();
      }
      this.persist();
    });
  }

  private async returnToPresent() {
    if (this.mode !== 'playing' || this.state.life.epoch !== 'eighties') return;
    this.mode = 'challenge';
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    try { await this.warpToEpoch('present'); }
    finally {
      this.mode = 'playing';
      this.input.setEnabled(true);
      this.hud.setVisible(true);
      this.input.consumeLook();
      this.updateInteraction();
    }
  }

  private updatePast() {
    const active = this.state.life.epoch === 'eighties';
    const visible = !this.currentInterior && this.mode !== 'title';
    this.epochWorld.update(active, this.time, this.state.settings.reducedMotion, visible);
    this.world.sky.setPeriod(active && visible);
    for (const actor of this.fleet.actors) actor.group.visible = !active;
    this.renderer.domElement.classList.toggle('epoch-eighties', active && visible);
    byId('btn-past').setAttribute('aria-pressed', String(active));
    if (active && this.mode === 'playing' && (!inHistoricCentre(this.player.position) || (this.travel !== 'walk' && this.travel !== 'fly') || this.currentInterior)) {
      void this.returnToPresent();
    }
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
    return !this.historyWorld && !this.currentInterior && !this.race.active && this.travel === 'walk' &&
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
      this.world.colliders.setDynamic([...this.fleet.parkedObstacles(), ...this.festival.obstacles(this.state.festival),
        ...this.annual.obstacles, ...this.fairground.obstacles]);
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
    this.audio.setStation(this.activeVehicle ? this.state.life.garage[this.activeVehicle.spec.id]?.radio ?? 'borgo' : 'borgo');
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
    const station = this.activeVehicle ? this.state.life.garage[this.activeVehicle.spec.id]?.radio ?? 'borgo' : 'borgo';
    this.hud.toast(({borgo:'Radio Borgo FM',jazz:'Borgo Jazz',night:'Borgo Notte'}[station]) + ' · ' + message);
  }

  private updateEventMarker(): void {
    const { event, seen, phase } = townEvent(this.state);
    this.eventMarker.visible = this.mode === 'playing' && !this.currentInterior &&
      this.travel === 'walk' && !this.race.active && !seen && phase === 'live' &&
      this.state.festival.phase !== 'procession';
    if (this.eventMarker.visible) {
      const location = this.annual.location ?? event;
      this.eventMarker.position.set(location.x, 0.24, location.z);
    }
  }

  private attendTownEvent(): void {
    if (this.travel !== 'walk' || this.race.active || this.state.festival.phase === 'procession') return;
    const { event, seen, phase, day } = townEvent(this.state);
    if (seen || phase !== 'live') return;
    const { x, z } = this.player.position;
    const location = this.annual.location ?? event;
    if (Math.hypot(location.x - x, location.z - z) > 5) return;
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
      const maxSpeed = vehicle.spec.model ? transportCatalog[vehicle.spec.model].speed : VEHICLE_CONFIG[vehicle.kind].maxSpeed;
      const speed = Math.round(Math.abs(vehicle.motion.speed) * 3.6);
      this.hud.setTravel(`${speed} km/h`, pick(vehicle.spec.name, this.lang));
      this.audio.setEngine(true, Math.abs(vehicle.motion.speed) / maxSpeed, vehicle.kind);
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

  private boardFairRide(id: FairRideId) {
    if (!this.fairground.view(id,0,this.state.settings.reducedMotion)) return;
    this.fairRide={id,elapsed:0,fov:this.camera.fov,yaw:0,pitch:0};
    this.mode='fairRide';
    this.camera.fov=65;this.camera.updateProjectionMatrix();
    this.player.velocity.set(0,0,0);
    this.player.group.visible=false;this.player.shadow.visible=false;
    this.hud.setVisible(false);this.input.consumeLook();
    byId('train-ride').hidden=false;
    byId('train-ride-status').textContent=fairRideById(id).name[this.lang];
    byId('train-ride-hint').textContent=this.lang==='it'?'Trascina per guardarti intorno':'Drag to look around';
    byId<HTMLButtonElement>('train-ride-exit').disabled=false;
    this.audio.ui();
    this.updateFairRide(0);
  }

  private updateFairRide(dt:number) {
    const ride=this.fairRide;
    if (!ride) return;
    ride.elapsed+=dt;
    const view=this.fairground.view(ride.id,ride.elapsed,this.state.settings.reducedMotion);
    if (!view || (ride.id==='slide' && ride.elapsed>=6.5)) {this.leaveFairRide();return;}
    const look=this.input.consumeLook();
    ride.yaw=THREE.MathUtils.clamp(ride.yaw-look.x*.003,-1.2,1.2);
    ride.pitch=THREE.MathUtils.clamp(ride.pitch-look.y*.003,-.7,.7);
    this.camera.position.copy(view.position);
    this.camera.up.copy(view.up ?? new THREE.Vector3(0,1,0));
    this.camera.lookAt(view.look);
    this.camera.rotateY(ride.yaw);this.camera.rotateX(ride.pitch);
    this.world.update(dt,this.time,this.camera.position);
    this.updateDusk(dt);
  }

  private leaveFairRide() {
    if (this.mode!=='fairRide' || !this.fairRide) return;
    this.camera.fov=this.fairRide.fov;this.camera.up.set(0,1,0);this.camera.updateProjectionMatrix();
    this.fairRide=null;this.mode='playing';
    this.cameraRig.snapTo(this.player.position);this.input.consumeLook();
    byId('train-ride').hidden=true;
    byId('train-ride-hint').textContent=this.lang==='it'?'Trascina per guardare dal finestrino':'Drag to look out the window';
    this.hud.setVisible(true);this.updatePlayerVisibility();this.refreshUi();this.updateDay();this.updateInteraction();
    this.persist();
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

  private departureLine(d: ReturnType<typeof departures>[number]): string {
    const it = this.lang === 'it', svc = d.service;
    const name = `${kindName(svc.kind, this.lang)} ${it ? 'per' : 'to'} ${svc.to[this.lang]}`;
    const track = `${it ? 'Bin.' : 'Pl.'} ${TRACKS[svc.track].platform.number}`;
    const when = d.status === 'boarding' ? (it ? `parte tra ${clock(d.departsIn)}` : `leaves in ${clock(d.departsIn)}`)
      : (it ? `in arrivo tra ${clock(d.arrivesIn)}` : `arriving in ${clock(d.arrivesIn)}`);
    const fog = d.status !== 'boarding' && localTime(this.state).mist >= 1 ? ` · ${fogDelayNote(this.lang)}` : '';
    return `${track} · ${name} · ${when}${fog}`;
  }

  private updateMainline(dt: number): void {
    const t = this.mode === 'title' ? this.time : this.state.elapsed;
    const outdoors = !this.currentInterior || this.balcony.visible;
    const visible = outdoors && (this.mode === 'title' || this.state.life.epoch === 'present');
    this.rail.group.visible = outdoors;
    const hour = localTime(this.state).hour;
    const eco = this.state.life.quality === 'eco';
    this.rail.catenary.visible = !eco;
    const states = this.mainline.update(t, this.camera.position, nightAt(hour) ? 1 : 0, visible, eco);
    const station = Math.hypot(this.camera.position.x - TRACKS.A.platform.centre.x, this.camera.position.z - TRACKS.A.platform.centre.z) < 320;
    this.stationLife.update(dt, hour, states, eco, visible && this.mode !== 'title' && station, this.state.settings.reducedMotion);
    if (visible && station && this.mode !== 'title' && Math.floor(t / 3) !== this.stationVoiceAt) {
      // The announcements read the real board: next arrivals and departures, the Salsomaggiore railcar included.
      this.stationVoiceAt = Math.floor(t / 3);
      const fog = localTime(this.state).mist >= 1;
      this.audio.setStationLines(boardDepartures(t, 3).slice(0, 2).map(d => announcement(d, this.lang, fog)));
    }
    const down = visible ? closedCrossings(t) : [];
    CROSSINGS.forEach((c, i) => this.rail.crossings[i].update(down.includes(c), this.time));
    if (this.mode === 'title' || !visible) return;
    const ear = this.mode === 'railRide' || this.mode === 'trainRide' ? this.camera.position : this.player.position;
    for (const st of states) {
      if (this.railAudio.phases.get(st.service.id) === 'dwell' && st.phase === 'departing') {
        const p = trackPoint(TRACKS[st.service.track], st.s);
        this.audio.railHorn(st.service.kind === 'highspeed', Math.hypot(p.x - ear.x, p.z - ear.z));
      }
      this.railAudio.phases.set(st.service.id, st.phase);
    }
    this.railAudio.tick -= dt;
    if (this.railAudio.tick <= 0) {
      this.railAudio.tick = 0.5;
      const riding = this.railRide && states.find(s => s.service.id === this.railRide!.id);
      if (riding) {
        if (riding.speed > 1) this.audio.railRumble(0.4 * riding.speed / CONSISTS[riding.service.kind].cruise, riding.service.kind === 'highspeed');
      } else {
        const near = this.mainline.nearest(ear);
        if (near.state && near.state.speed > 1) {
          this.audio.railRumble(near.state.speed / CONSISTS[near.state.service.kind].cruise / (1 + near.distance / 25), near.state.service.kind === 'highspeed');
        }
      }
      for (const c of down) this.audio.crossingBell(Math.hypot(c.at.x - ear.x, c.at.z - ear.z));
    }
    if (this.mode === 'playing' && this.travel === 'walk' && !this.currentInterior) this.clearTrack(states);
  }

  /** Nobody stands in front of (or inside) a moving train: step the walker aside, sound the horn. */
  private clearTrack(states: ServiceState[]): void {
    const p = this.player.position;
    for (const st of states) {
      if (!onLine(st) || st.speed < 0.5) continue;
      const kind = st.service.kind, track = TRACKS[st.service.track];
      const at = projectOnTrack(track, p);
      const width = CONSISTS[kind].width / 2 + 0.35, half = trainLength(kind) / 2;
      const ahead = (at.s - st.s) * (st.dir || 1);
      if (at.distance >= width || ahead < -half || ahead > half + st.speed * 1.5 + 2) continue;
      const tp = trackPoint(track, at.s), side = at.side || 1;
      const nx = Math.cos(tp.heading) * side, nz = -Math.sin(tp.heading) * side;
      const push = width + 0.25 - at.distance;
      p.x += nx * push; p.z += nz * push;
      if (this.time - this.railAudio.warned > 3) {
        this.railAudio.warned = this.time;
        this.audio.railHorn(kind === 'highspeed', 10);
        this.hud.toast(this.lang === 'it' ? 'Attento al treno!' : 'Mind the train!');
      }
    }
  }

  /** Index of the underpass head the walker stands at (0: platform 2, 1: platform 3), or -1. */
  private nearTicketMachine(): boolean {
    if (this.mode !== 'playing' || this.currentInterior || this.historyWorld || this.travel !== 'walk' ||
      this.state.life.epoch !== 'present' || this.boarding) return false;
    const p = this.player.position;
    return Math.hypot(TICKET_MACHINE.x - p.x, TICKET_MACHINE.z - p.z) < 1.7;
  }

  private underpassHead(): number {
    if (this.mode !== 'playing' || this.currentInterior || this.historyWorld || this.travel !== 'walk' || this.race.active ||
      this.state.life.epoch !== 'present' || this.boarding) return -1;
    const p = this.player.position;
    return underpassHeads().findIndex(h => Math.hypot(h.x - p.x, h.z - p.z) < 2.4);
  }

  /** Down the stairs, under the tracks and up on the other platform. */
  private crossUnderpass(from: number): void {
    const heads = underpassHeads(), to = heads[1 - from], track = TRACKS[from === 0 ? 'B' : 'A'];
    // Come up beside the stairs, a few steps along the platform.
    const s = projectOnTrack(track, to).s + 3.5;
    const spot = spotBeside(track, s, 3.3);
    this.player.position.set(spot.x, 0, spot.z);
    this.player.group.position.copy(this.player.position);
    this.player.velocity.set(0, 0, 0);
    this.cameraRig.snapTo(this.player.position);
    this.audio.ui();
    this.hud.toast(this.lang === 'it' ? `Dal sottopassaggio risali al binario ${from === 0 ? 3 : 2}.` : `Through the underpass, up to platform ${from === 0 ? 3 : 2}.`);
    this.updateInteraction();
  }

  private mainlineDoor(): ServiceState | null {
    if (this.mode !== 'playing' || this.currentInterior || this.historyWorld || this.travel !== 'walk' || this.race.active ||
      this.state.life.epoch !== 'present' || this.boarding) return null;
    return this.mainline.states.find(st => besideDoors(st, this.player.position)) ?? null;
  }

  private boardMainline(st: ServiceState): void {
    const svc = st.service;
    // Both views look out on the side away from the platform the ride starts from.
    const away = -stopNear(TRACKS[svc.track], st.s).side;
    this.railRide = { id: svc.id, track: svc.track, fov: this.camera.fov, view: 'out', yaw: 0, pitch: 0, departed: false, fade: -1, away };
    this.mode = 'railRide';
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.player.velocity.set(0, 0, 0);
    this.player.group.visible = false;
    this.player.shadow.visible = false;
    this.hud.setVisible(false);
    this.hud.setPrompt(null);
    this.world.setWaypoint(0, 0, false);
    this.input.consumeLook();
    const overlay = byId('train-ride');
    overlay.hidden = false;
    overlay.classList.add('rail-outside');
    byId('train-ride-memory').hidden = true;
    byId('train-ride-hint').textContent = this.lang === 'it' ? 'Trascina per guardarti intorno' : 'Drag to look around';
    this.railViewButton.hidden = false;
    this.railViewButton.textContent = this.lang === 'it' ? 'Finestrino' : 'Window';
    this.railFade.hidden = true;
    this.updateRailRide(0);
    this.audio.ui();
  }

  private toggleRailView(): void {
    const ride = this.railRide;
    if (!ride) return;
    ride.view = ride.view === 'out' ? 'window' : 'out';
    ride.yaw = 0; ride.pitch = 0;
    byId('train-ride').classList.toggle('rail-outside', ride.view === 'out');
    this.railViewButton.textContent = ride.view === 'out' ? (this.lang === 'it' ? 'Finestrino' : 'Window') : (this.lang === 'it' ? 'Esterno' : 'Outside');
  }

  private updateRailRide(dt: number): void {
    const ride = this.railRide;
    if (!ride) return;
    const st = this.mainline.states.find(s => s.service.id === ride.id);
    if (!st) return;
    const svc = st.service, it = this.lang === 'it';
    const look = this.input.consumeLook();
    ride.yaw = ride.view === 'out' ? ride.yaw - look.x * 0.004 : THREE.MathUtils.clamp(ride.yaw - look.x * 0.004, -1.2, 1.2);
    ride.pitch = THREE.MathUtils.clamp(ride.pitch + look.y * 0.003, -0.35, 0.6);
    if (onLine(st)) {
      // Both views look out on the side away from the platform (and the station building).
      const away = ride.away;
      if (ride.view === 'out') {
        const lead = carPose(st, 0), second = carPose(st, 1), h = second.heading;
        const bx = -Math.sin(h), bz = -Math.cos(h), nx = Math.cos(h) * away, nz = -Math.sin(h) * away;
        const b = 0.42 + ride.yaw, dist = svc.kind === 'highspeed' ? 26 : 21;
        this.camera.position.set(second.x + (bx * Math.cos(b) + nx * Math.sin(b)) * dist, 8.6 + ride.pitch * 12,
          second.z + (bz * Math.cos(b) + nz * Math.sin(b)) * dist);
        this.camera.lookAt(lead.x + Math.sin(lead.heading) * 8, 2.2, lead.z + Math.cos(lead.heading) * 8);
      } else {
        const car = carPose(st, 1), h = car.heading;
        const nx = Math.cos(h) * away, nz = -Math.sin(h) * away, fx = Math.sin(h), fz = Math.cos(h);
        this.camera.position.set(car.x + nx * 1.62, 2.45, car.z + nz * 1.62);
        // Slightly towards the front, drag to look further ahead or back.
        const yaw = 0.35 - ride.yaw;
        this.camera.lookAt(this.camera.position.x + (nx * Math.cos(yaw) + fx * Math.sin(yaw)) * 10, 2.45 + ride.pitch * 6,
          this.camera.position.z + (nz * Math.cos(yaw) + fz * Math.sin(yaw)) * 10);
      }
    }
    this.updateDusk(dt);
    this.world.update(dt, this.time, this.camera.position);
    if (st.phase !== 'dwell') ride.departed = true;
    if (ride.departed && !ride.inspected && st.speed > 6) {
      ride.inspected = true;
      const check = inspect(this.state.life.rail, this.lang);
      byId('train-ride-hint').textContent = check.lines.join(' ');
      this.audio.ui();
      this.persist();
    }
    const name = `${kindName(svc.kind, this.lang)} ${svc.number} ${it ? 'per' : 'to'} ${destination(st)[this.lang]}`;
    const stopName = st.at && st.at !== TRACKS[ride.track].platform ? `${st.at.name[this.lang]} · ` : '';
    const message = st.phase === 'dwell'
      ? `${stopName}${name} · ${it ? 'parte tra' : 'leaves in'} ${clock(st.nextIn)}`
      : `${name} · ${Math.round(st.speed * 3.6)} km/h`;
    const label = byId('train-ride-status');
    if (label.textContent !== message) label.textContent = message;
    byId<HTMLButtonElement>('train-ride-exit').disabled = !(st.phase === 'dwell' && ride.fade < 0);
    // The line runs on BEYOND metres past the map: fade out where the mapped town ends.
    const nearEnd = st.toExit < BEYOND + 170 || st.phase === 'away';
    if (ride.departed && ride.fade < 0 && nearEnd) {
      ride.fade = 0;
      this.railFade.hidden = false;
      this.railFade.textContent = it ? `In viaggio verso ${svc.to.it}…` : `On the way to ${svc.to.en}…`;
    }
    if (ride.fade >= 0) {
      ride.fade += dt;
      this.railFade.style.opacity = String(Math.min(1, ride.fade / 0.8));
      if (ride.fade > 3.4) this.finishMainlineTrip();
    }
  }

  /** The trip goes off the map: come back to the same platform on a later train. */
  private finishMainlineTrip(): void {
    const ride = this.railRide;
    if (!ride) return;
    const svc = this.mainline.states.find(s => s.service.id === ride.id)!.service;
    const track = TRACKS[ride.track], spot = platformSpot(track, track.id === 'C' ? 0 : svc.westbound ? 6 : -6);
    this.player.position.set(spot.x, 0, spot.z);
    this.player.group.position.copy(this.player.position);
    this.state.life.offset += 50;
    this.closeRailRide();
    this.hud.toast(this.lang === 'it'
      ? `Una corsa fino a ${svc.to.it} e ritorno: sei di nuovo a Fidenza, binario ${track.platform.number}.`
      : `A trip to ${svc.to.en} and back: you are at Fidenza again, platform ${track.platform.number}.`);
    this.audio.ui();
  }

  private leaveMainline(): void {
    const ride = this.railRide;
    if (this.mode !== 'railRide' || !ride) return;
    const st = this.mainline.states.find(s => s.service.id === ride.id);
    if (st && st.phase !== 'dwell') return;
    if (st) {
      // Step out onto the platform beside the doors, wherever the train is standing.
      const spot = spotBeside(TRACKS[ride.track], st.s, 3.2);
      this.player.position.set(spot.x, 0, spot.z);
      this.player.group.position.copy(this.player.position);
      if (st.at && st.at !== TRACKS[ride.track].platform) {
        this.hud.toast(this.lang === 'it' ? `Scendi alla fermata ${st.at.name.it}.` : `You get off at ${st.at.name.en}.`);
      }
    }
    this.closeRailRide();
  }

  private closeRailRide(): void {
    const ride = this.railRide;
    if (!ride) return;
    this.railRide = null;
    this.mode = 'playing';
    this.camera.fov = ride.fov;
    this.camera.updateProjectionMatrix();
    this.cameraRig.snapTo(this.player.position);
    this.input.consumeLook();
    const overlay = byId('train-ride');
    overlay.hidden = true;
    overlay.classList.remove('rail-outside');
    this.railViewButton.hidden = true;
    this.railFade.hidden = true;
    this.railFade.style.opacity = '0';
    byId('train-ride-hint').textContent = this.lang === 'it' ? 'Trascina per guardare dal finestrino' : 'Drag to look out the window';
    this.hud.setVisible(true);
    this.updatePlayerVisibility();
    this.refreshUi();
    this.updateDay();
    this.updateInteraction();
    this.persist();
  }

  private updateStation(status: TrainStatus): void {
    byId('train-wait').hidden = !this.nearTrainDoor();
    const distance = Math.hypot(
      TRAIN_PLATFORM.x - this.player.position.x,
      TRAIN_PLATFORM.z - this.player.position.z
    );
    const nearMain = Math.hypot(TRACKS.A.platform.centre.x - this.player.position.x, TRACKS.A.platform.centre.z - this.player.position.z) < 110;
    const next = nearMain && this.state.life.epoch === 'present' ? departures(this.state.elapsed, 1)[0] : null;
    const mainLine = next ? this.departureLine(next) : null;
    this.hud.setTrain(
      [distance <= TRAIN_PLATFORM.radius ? this.train.statusLine(status, this.lang) : null, mainLine].filter(Boolean).join('  ·  ') || null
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
    if (this.state.life.epoch==='present' && !this.state.life.free && !this.state.life.memories.length) {
      this.hud.toast(
        this.lang === 'it'
          ? 'Per volare scatta una foto allineata al Duomo, al Teatro o in Piazza Garibaldi.'
          : 'To fly, align a shot at the cathedral, theatre or Garibaldi Square.'
      );
      return;
    }
    const flightCheck=this.historyWorld?.canFlyAt ??
      (this.state.life.epoch==='eighties' ? this.epochWorld.canFlyAt : undefined);
    const p=this.player.position;
    if(flightCheck && !flightCheck(p.x,1.35,p.z)){
      this.audio.deny();
      this.hud.toast(this.lang==='it' ? 'Allontanati dalla facciata per decollare.' : 'Move away from the façade to take off.');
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
    const landingWorld=this.historyWorld?.collision ?? this.world.colliders;
    if (
      !landingWorld.isFree(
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
    if(Math.abs(vehicle.motion.speed)>.5) {
      this.hud.toast(this.lang==='it'?'Frena prima di recuperare il mezzo.':'Brake before recovering the vehicle.');return;
    }
    const graph=mobilityGraph(), radius=vehicle.spec.model ? transportCatalog[vehicle.spec.model].radius : vehicle.kind==='car'?1.1:.5;
    const nearby=graph.project(vehicle.motion,vehicle.kind==='bike'?'bike':'car',18);
    const spawn={x:vehicle.spec.x,z:vehicle.spec.z};
    const safe=nearby && this.world.colliders.isFree(nearby.x,nearby.z,radius) ? nearby :
      this.world.colliders.isFree(spawn.x,spawn.z,radius) ? spawn : null;
    if(!safe){this.hud.toast(this.lang==='it'?'Nessun punto di recupero libero.':'No free recovery point.');return;}
    if (this.race.active) this.stopRace();
    vehicle.setPose(safe.x,safe.z,safe===spawn?vehicle.spec.heading:vehicle.motion.heading);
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
    if (this.mode !== 'playing' || this.travel !== 'walk' || this.boarding) return;
    const boardingFrom = this.player.position.clone();
    this.activeVehicle = vehicle;
    this.audio.setStation(this.state.life.garage[vehicle.spec.id]?.radio ?? 'borgo');
    this.fleet.setOccupied(vehicle.spec.id);
    this.travel = vehicle.kind;
    this.player.velocity.set(0, 0, 0);
    this.player.position.set(vehicle.motion.x, 0, vehicle.motion.z);
    this.player.facing = vehicle.motion.heading;
    this.player.group.visible = false;
    this.player.shadow.visible = false;
    if (!this.state.settings.reducedMotion) {
      this.boarding = {from:boardingFrom,to:this.player.position.clone(),vehicle,entering:true,elapsed:0};
      vehicle.setRiderVisible(false);
    }
    this.cameraRig.setFlight(false);
    this.cameraRig.reset(vehicle.motion.heading + Math.PI, .34);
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
    if (!vehicle || this.boarding) return;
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
    const boardingFrom = new THREE.Vector3(vehicle.motion.x,0,vehicle.motion.z);
    this.player.teleport(spot.x, spot.z, vehicle.motion.heading);
    if (!this.state.settings.reducedMotion)
      this.boarding = {from:boardingFrom,to:this.player.position.clone(),vehicle,entering:false,elapsed:0};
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
    const base = (vehicle.spec.model ? transportCatalog[vehicle.spec.model].radius : VEHICLE_CONFIG[vehicle.kind].radius) + 1.05;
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

  private updateBoarding(dt: number): void {
    const b = this.boarding;
    if (!b) return;
    b.elapsed += dt;
    const t = Math.min(1,b.elapsed / .72);
    const eased = t*t*(3-2*t);
    this.player.group.position.lerpVectors(b.from,b.to,eased);
    this.player.group.position.y += Math.sin(t*Math.PI)*.07;
    const dx = b.to.x-b.from.x, dz = b.to.z-b.from.z;
    if (Math.hypot(dx,dz) > .01) this.player.group.rotation.y = Math.atan2(dx,dz);
    this.player.shadow.position.set(this.player.group.position.x,.03,this.player.group.position.z);
    if (t >= 1) {
      this.boarding = null;
      this.player.group.position.copy(this.player.position);
      this.player.group.rotation.y = this.player.facing;
      if (b.entering && this.activeVehicle === b.vehicle) b.vehicle.setRiderVisible(true);
    }
  }

  private resetTravel(): void {
    this.boarding = null;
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
    if (this.historyWorld || this.mode !== 'playing' || this.currentInterior || this.race.active ||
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
      : '';
  }

  private applyPhotoFilter(): void {
    this.renderer.domElement.style.filter = this.photoFilter();
  }

  private closeFraming(): void {
    if (this.mode !== 'framing' || this.photoOriginalFov === null) return;
    this.photoJob=false;
    this.campaignPhotoPending=false;
    this.encounterPhotoPending=null;
    document.getElementById('job-photo-hint')?.remove();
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
      this.renderScene();
      if(this.campaignPhotoPending && !inFrame(this.camera,INTERIOR_BY_ID.get('teatro')!.exterior)) {
        const error=byId('framing-error');
        error.textContent='Inquadra l’ingresso del Teatro Magnani.';error.hidden=false;return;
      }
      if(this.encounterPhotoPending && !inFrame(this.camera,this.encounterPhotoPending)) {
        const error=byId('framing-error');
        error.textContent=this.lang==='it'?'Inquadra il punto dell’incontro.':'Frame the encounter location.';
        error.hidden=false;return;
      }
      if(this.photoJob){
        const target=INTERIOR_BY_ID.get('teatro')!.exterior;
        if(!inFrame(this.camera,target)){
          const error=byId('framing-error');
          error.textContent=this.lang==='it'?'Inquadra l’ingresso del Teatro Magnani.':'Frame the Teatro Magnani entrance.';
          error.hidden=false;return;
        }
      }
      const animal=this.wildlife.framed(this.camera);
      const photoTitle=this.photoJob?(this.lang==='it'?'Servizio · Teatro Magnani':'Assignment · Teatro Magnani'):animal?fauna[animal.id].name[this.lang]:title;
      let atlasNote='';
      if(animal && !this.original){
        const c=localTime(this.state),canvas=this.renderer.domElement,b=animal.box;
        const saved=saveWildlifePhoto(animal.id,canvas,{x:b.x*canvas.width,y:b.y*canvas.height,w:b.w*canvas.width,h:b.h*canvas.height});
        observe(this.state.life.ecology,animal.id,c.day*1440+c.minute,saved);
        this.persist();
        atlasNote=saved?(this.lang==='it'?' · Foto registrata nell’atlante':' · Photo added to atlas'):
          (this.lang==='it'?' · Spazio foto non disponibile':' · Photo storage unavailable');
      }
      const image = createPostcard(this.renderer.domElement, photoTitle, this.lang, Date.now(), false, this.photoFilter());
      if(!this.original) atlasNote+=this.postPhoto(photoTitle);
      if(this.photoJob){
        this.photoJob=false;document.getElementById('job-photo-hint')?.remove();
        const pay=completeShift(this.state.life.jobs,'fotografo',0);
        this.persist();this.refreshUi();
        atlasNote+=this.lang==='it'?' · Servizio pagato +'+pay+' gettoni':' · Assignment paid +'+pay+' tokens';
      }
      byId('framing').hidden = true;
      byId('framing-guide').hidden = true;
      this.renderer.domElement.style.removeProperty('filter');
      this.showPhotoPreview(photoTitle, image, 'borgo-cartolina.jpg',
        (this.lang === 'it' ? 'Scarica la cartolina o torna all’inquadratura.' : 'Download or return to framing.')+atlasNote);
      this.engine.quests.photograph(this.state, this.player.position, p => inFrame(this.camera, p));
      if(this.campaignPhotoPending) {
        this.campaignPhotoPending=false;
        this.state.campaign.theatrePhoto=campaignPhoto(this.renderer.domElement);
        completeCampaignAction(this.state.campaign,this.campaignContext(),'photo');this.persist();this.refreshUi();
        atlasNote+=' · Foto della campagna registrata';
      }
      if(this.encounterPhotoPending) {
        const pending=this.encounterPhotoPending;this.encounterPhotoPending=null;
        this.finishLiveEncounter(pending.id,pending.choice,pending.index,pending.seed);
      }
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

  /** Posts the shot on the «Borgo» board and checks the weekly challenge. Returns a note for the preview. */
  private postPhoto(title:string):string {
    const it=this.lang==='it';
    if(this.state.life.epoch!=='present') return '';
    const c=localTime(this.state), p=this.player.position;
    const train=mainlineStates(this.state.elapsed).some(st=>onLine(st) &&
      [0,2].some(i=>{const car=carPose(st,i);return Math.hypot(car.x-p.x,car.z-p.z)<140;}));
    const tags=photoTags({zone:this.currentZone,hour:c.hour,mist:c.mist,rain:c.rain,snow:c.snow,train});
    const image=boardThumbnail(this.renderer.domElement,this.photoFilter());
    if(!image) return '';
    const won=recordPost(this.state.life.board,c.day,tags);
    const posted=postToBoard({id:'p'+Date.now().toString(36),image,title,day:c.day,tags,challenge:won?.id ?? null});
    this.persist();
    if(!posted) return it?' · Bacheca Borgo piena':' · Borgo board full';
    if(won){this.audio.applause();return it?' · 🏆 Sfida della settimana vinta: '+won.title.it:' · 🏆 Weekly challenge won: '+won.title.en;}
    return it?' · Pubblicata sull’app Borgo':' · Posted on the Borgo app';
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
      this.renderScene();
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
      this.renderScene();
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
    if (this.mode === 'fairRide') {
      this.leaveFairRide();
      return;
    }
    if (this.mode === 'trainRide') {
      this.leaveTrain();
      return;
    }
    if (this.mode === 'railRide') {
      this.leaveMainline();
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
    const ending=!this.currentInterior && !this.historyWorld && this.travel==='walk' && this.endingWorld.near(this.player.position);
    if(ending) {
      const site=endingSites[ending];
      const id=await this.openTownService(site.title,[campaignLine(site.detail),...news(this.state.campaign).slice(-1).map(campaignLine)],
        [{id:'radio',label:'Ascolta Radio Borgo'}]);
      if(id==='radio')await this.openFuoriRadio();
      return;
    }
    const campaignEp=episodes.find(e=>e.id===this.state.campaign.active);
    const campaignStep=campaignEp?.steps[this.state.campaign.step];
    if(campaignStep && !this.currentInterior && !this.historyWorld && this.travel==='walk' &&
      campaignStep.kind!=='echo' && nearPlace(campaignStep.place,this.player.position) &&
      (this.state.life.epoch==='present' || (campaignEp?.id==='06' && this.state.life.epoch==='eighties'))) {
      await this.openCampaignStory();return;
    }
    if(this.historyWorld && isAlternateEpoch(this.state.life.epoch)) {
      if(this.travel==='fly') { this.tryLand(); return; }
      if(this.historyWorld.nearGate(this.player.position)) { await this.openTimeMirror(); return; }
      if(this.historyWorld.donninoJourney?.nearMiracle(this.player.position,this.state.life.donninoJourney.stage===5)){
        this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
        try {
          const {showDonninoMiracle}=await import('../ui/donninoMiracle');
          if(await showDonninoMiracle(this.lang,this.state.settings.reducedMotion)){
            this.state.life.donninoMiracle=true;this.persist();this.refreshUi();
          }
        } finally {
          this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);
          this.input.consumeLook();this.updateInteraction();
        }
        return;
      }
      const journeyIndex=this.historyWorld.donninoJourney?.nearest(this.player.position) ?? -1;
      if(journeyIndex>=0) {
        const stop=journeyStops[journeyIndex], progress=this.state.life.donninoJourney;
        const active=progress.stage===journeyIndex;
        const lines=active || journeyIndex<progress.stage ? [stop.text] : [
          journeyStops[Math.min(progress.stage,journeyStops.length-1)].hint
        ];
        const choices=!active ? [] : journeyIndex===journeyStops.length-1
          ? [{id:'arte',label:this.lang==='it'?'Conserva la memoria dell’arte':'Keep the memory of art'},
             {id:'cammino',label:this.lang==='it'?'Conserva la memoria del cammino':'Keep the memory of the journey'}]
          : [{id:'next',label:this.lang==='it'?'Annota e continua':'Record and continue'}];
        const choice=await this.openTownService(stop.title[this.lang],lines,choices);
        if(choice && advanceDonninoJourney(progress,stop.id,choice)){
          this.persist();this.refreshUi();this.audio.ui();
        }
        this.updateInteraction();return;
      }
      const index=this.historyWorld.nearestNote(this.player.position);
      if(index>=0) {
        const epoch=this.state.life.epoch, note=historicalEras[epoch].notes[index];
        const id=epoch+'-'+index;
        if(!this.state.life.historyRead.includes(id)) this.state.life.historyRead.push(id);
        await this.openTownService(note.title[this.lang],[note.text],[]);
        this.persist();this.refreshUi();this.updateInteraction();
      }
      return;
    }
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

    if (this.player.seated) {
      this.player.standUp();
      this.updateInteraction();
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
    const bench = this.freeRoamOnFoot() && !this.activeVehicle && this.world.nearbyBench(this.player.position);
    if (bench) {
      this.player.sitAt(bench);
      this.updateInteraction();
      return;
    }
    const seasonal = this.freeRoamOnFoot() && seasonalAction(this.state,this.player.position);
    if (seasonal) {
      this.hud.toast(seasonal.run());
      this.persist();
      this.updateInteraction();
      return;
    }
    if (this.nearTicketMachine()) {
      this.hud.toast(buyTicket(this.state.life.rail, this.lang));
      this.audio.ui();
      this.persist();
      this.updateInteraction();
      return;
    }
    if (this.nearTrainDoor() && this.stationStatus().phase === 'dwell') {
      this.boardTrain();
      return;
    }
    const underpass = this.underpassHead();
    if (underpass >= 0) {
      this.crossUnderpass(underpass);
      return;
    }
    const mainline = this.mainlineDoor();
    if (mainline) {
      this.boardMainline(mainline);
      return;
    }
    const target = this.findInteraction();
    if (!target) return;
    if(target.kind==='courtyard' && target.yard){
      await this.visitCourtyard(target.yard);return;
    }
    if(target.kind==='bus-stop' && target.busStop!==undefined) {
      const stop=this.traffic.simulation.busStops[target.busStop];
      const minute=1020+this.state.elapsed+this.state.life.offset;
      const times=busDepartures(stop.route,stop.at,minute,stop.period).map(n=>{
        const m=((Math.ceil(n)%1440)+1440)%1440;
        return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
      });
      this.mode='dialogue';this.hud.setPrompt(null);
      this.dialogue.open({speaker:(this.lang==='it'?'Linea ':'Line ')+stop.line,
        lines:[{it:'Prossime partenze previste · '+times.join(' · '),en:'Next scheduled departures · '+times.join(' · ')},
          {it:'Gli orari possono variare con il traffico. Servizio 06:00–23:00.',en:'Traffic may delay services. Hours 06:00–23:00.'}]},
        this.lang,{onChoice:()=>{},onClose:()=>{this.mode='playing';this.updateInteraction();}});
      this.audio.ui();return;
    }
    if(target.kind==='job-board' && target.job){await this.workShift(target.job);return;}
    if(target.kind==='filippo'){
      this.mode='dialogue';this.hud.setPrompt(null);
      this.dialogue.open(this.filippo.conversation(),this.lang,{
        onChoice:()=>{},onClose:()=>{this.mode='playing';this.updateInteraction();}
      });
      this.audio.ui();return;
    }
    if(target.kind==='wildlife' && target.wildlife){
      await this.meetWildlife(target.wildlife);return;
    }
    if (target.kind === 'time-portal') {
      void this.openTimeMirror(); return;
    }
    if (target.kind === 'newsstand') {
      await this.visitNewsstand([]);
      this.persist(); this.refreshUi(); this.updateInteraction(); return;
    }
    if (target.kind === 'lost-ball' && this.state.life.townMemory.ball === 'search') {
      this.state.life.townMemory.ball = 'carrying';
      this.audio.pickup();
      this.hud.toast(this.lang === 'it' ? 'Pallone raccolto · Riportalo a Luca in piazza.' : 'Ball collected · Return it to Luca in the square.');
      this.persist(); this.updateInteraction(); return;
    }
    if (target.kind === 'fair-candy') {
      this.state.life.fairCandy=Math.min(9999,this.state.life.fairCandy+1);
      this.hud.toast(this.lang==='it'?'Zucchero filato raccolto · '+this.state.life.fairCandy:'Cotton candy collected · '+this.state.life.fairCandy);
      this.persist();this.updateInteraction();return;
    }
    if (target.kind === 'fair-pusher' || (target.kind === 'fair-cabinet' && target.fairCabinet)) {
      void this.openFairGame(target.fairCabinet);return;
    }
    if (target.kind === 'fair-ride' && target.fairRide) {
      this.boardFairRide(target.fairRide);
      return;
    }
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
    if (target.kind === 'vehicle' && this.state.life.epoch === 'eighties') {
      this.hud.toast(this.lang === 'it' ? 'Torna al presente per usare i mezzi.' : 'Return to the present to use vehicles.');
      return;
    }
    if (target.kind === 'vehicle' && target.vehicle) {
      this.enterVehicle(target.vehicle);
      return;
    }
    if (target.kind === 'resident' && target.resident) {
      const resident = target.resident;
      const minute = Math.floor(1020 + this.state.elapsed + this.state.life.offset);
      const lines = greetResident(this.state.life.residents, resident.id, minute);
      const memory = this.state.life.townMemory;
      const profile = profiles.find(p => p.id === resident.id);
      const remark = observePerson(memory, 'resident:' + resident.id, Math.floor(minute / 1440),
        this.hairMemory(), (profile?.age ?? 0) >= 65);
      if (remark) lines.unshift(remark);
      if (resident.id === 'luca') lines.unshift(childGreeting(memory));
      if (!lines.length) return;
      this.mode = 'dialogue';
      this.hud.setPrompt(null);
      this.dialogue.open({ speaker: resident.name, lines }, this.lang, {
        onChoice: () => {},
        onClose: () => {
          this.mode = 'playing';
          this.persist();
          this.updateInteraction();
        }
      });
      this.audio.ui();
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
    if (this.historyWorld) return;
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
      case 'railRide':
        this.leaveMainline();
        break;
      case 'fairRide':
        this.leaveFairRide();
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
    return ((this.state.life.firstPerson && this.travel === 'walk') || (this.state.life.cockpit && !!this.activeVehicle)) &&
      this.state.festival.phase !== 'procession' && (this.mode === 'playing' || this.mode === 'framing');
  }

  private togglePerspective(): void {
    if (this.state.festival.phase === 'procession') return;
    if (this.activeVehicle) {
      this.state.life.cockpit = !this.state.life.cockpit;
      this.cameraRig.reset(this.activeVehicle.motion.heading + Math.PI,.34);
      this.persist();
      return;
    }
    if (this.travel !== 'walk') return;
    this.state.life.firstPerson = !this.state.life.firstPerson;
    if (!this.state.life.firstPerson) this.cameraRig.snapTo(this.player.position);
    this.persist();
  }

  private openPause(): void {
    byId('pause-editor').hidden = !this.freeRoamOnFoot();
    byId('pause-settings').hidden = !!this.original;
    byId('pause-new').hidden = !!this.original;
    const cameraButton = byId('pause-camera');
    cameraButton.hidden = this.travel === 'fly' || this.state.festival.phase === 'procession';
    cameraButton.textContent = (this.activeVehicle ? this.state.life.cockpit : this.state.life.firstPerson)
      ? withKey(this.lang === 'it' ? 'Terza persona' : 'Third person', 'B', this.input.isTouch)
      : withKey(this.lang === 'it' ? 'Prima persona' : 'First person', 'B', this.input.isTouch);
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
    clearWildlifePhotos();
    clearBoard();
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
    const historical=isAlternateEpoch(this.state.life.epoch);
    const restoredInterior = !historical && this.state.interior
      ? (INTERIORS.find(interior => interior.id === this.state.interior) ?? null)
      : null;
    this.interiors.hideAll();
    this.currentInterior = null;
    this.interiorReturn = null;
    this.clearHistoryWorld();
    this.epochWorld.uninstallBlenderProps();
    releaseHistoricalAssets();
    if(isAlternateEpoch(this.state.life.epoch)) this.installHistoryWorld(this.state.life.epoch);
    const restoredEpoch = this.state.life.epoch;
    if(restoredEpoch !== 'present') {
      void prepareHistoricalAssets(restoredEpoch).then(ready => {
        if(!ready || this.state.life.epoch !== restoredEpoch) return;
        activateHistoricalAssets(restoredEpoch);
        if(restoredEpoch === 'eighties') this.epochWorld.installBlenderProps(this.world.colliders);
        else if(this.historyWorld) this.installHistoryWorld(restoredEpoch);
        releaseHistoricalAssets(restoredEpoch);
        this.renderer.shadowMap.needsUpdate = true;
      });
    }
    else { this.cameraRig.setColliders(this.world.colliders); this.hud.setMinimapVisible(true); }
    this.resetTravel();
    this.fleet.apply(this.state.vehicles);
    this.wearOutfit();
    this.lastTrainPhase = null;
    this.applyFestivalState(true);
    const restoreCollision=this.historyWorld?.collision ?? this.world.colliders;
    const savedPosition=this.historyWorld && !restoreCollision.isFree(this.state.player.x,this.state.player.z,this.player.radius)
      ? HISTORY_SPAWN : this.state.player;
    const resolved = resolveCircle(savedPosition,this.player.radius,restoreCollision);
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
    byId('preview-badge').textContent = withKey(this.lang === 'it' ? 'Prova temporanea' : 'Preview', 'F4', this.input.isTouch);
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
    if(this.historyWorld && isAlternateEpoch(this.state.life.epoch)) this.hud.setZone(epochNames[this.state.life.epoch][this.lang]);
    else this.updateZone(true);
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
    this.clearHistoryWorld();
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
    if (!restoring && this.state.life.epoch === 'eighties') {
      this.hud.toast(this.lang === 'it' ? 'Torna al presente con lo Specchio temporale per entrare.' : 'Return to the present with the time mirror to enter.');
      return;
    }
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

  // Travel between the shopping centre directory and its themed rooms while
  // retaining the original outdoor return point for the whole visit.
  private moveCatalogInterior(id: InteriorSpec['id'], spawnOverride?: InteriorSpec['spawn']): void {
    const spec = INTERIORS.find(room => room.id === id);
    if (!spec || !this.currentInterior) return;
    this.withFade(false, () => {
      const room = this.interiors.rooms[id];
      this.currentInterior = spec;
      this.state.interior = id;
      this.interiors.show(id);
      const spawn = spawnOverride ?? spec.spawn;
      this.player.teleport(spawn.x, spawn.z, spawn.rot);
      this.cameraRig.setColliders(room.colliders, spec.room.h);
      this.cameraRig.distance = 2.8;
      this.cameraRig.reset(spawn.yaw, 0.28);
      this.cameraRig.snapTo(this.player.position);
      this.currentZone = id;
      this.hud.setZone(pick(spec.name, this.lang));
      this.input.consumeLook();
      this.updatePlayerVisibility();
      this.updateInteraction();
      this.persist();
    });
  }

  private exitInterior(): void {
    if (!this.currentInterior) return;
    if (this.currentInterior.id === 'cripta') {
      this.moveCatalogInterior('duomo', { x: this.cryptReturnX, z: -11.2, rot: 0, yaw: 0 });
      return;
    }
    if (catalogById.has(this.currentInterior.id as CatalogInteriorId)) {
      this.moveCatalogInterior('centro');
      return;
    }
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

  private syncJobFinishes(){
    const h=this.state.life.home,f=this.state.life.jobs.finish;
    this.fleet.setFinishes(h.car,h.bike,f.car?jobShop.paint[f.car].color:null,f.bike?jobShop.paint[f.bike].color:null);
  }

  private parkAtHome(id: string) {
    const actor = this.fleet.actors.find(v => v.spec.id === id);
    if (!actor || actor.occupied || !this.interiorReturn) return false;
    this.syncDynamicColliders();
    const spot = parking(this.world.colliders, actor.kind, this.interiorReturn, actor.spec.model ? transportCatalog[actor.spec.model].radius : undefined);
    if (!spot) return false;
    actor.setPose(spot.x, spot.z, Math.PI/2);
    this.syncDynamicColliders();
    return true;
  }

  private async visitHome(section: string) {
    this.mode = 'challenge';
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    const previous = JSON.stringify([this.state.life.home.outfit, this.state.life.appearance]);
    try {
      const result = await homePanel(this.state, section, id => this.parkAtHome(id), () => this.persist(), !!this.original);
      if(result==='fo-invite')queueMicrotask(()=>void this.openCampaignStory());
      if(result.startsWith('fo-ending:')) {
        const ending=result.slice('fo-ending:'.length);
        queueMicrotask(()=>void import('../campaign/scenes').then(m=>this.playFuoriScene(m.finaleCuts(ending))));
      }
      if (result === 'rest') {
        this.timeOverride = 'auto';
        this.updateDay();
        this.hud.toast(weatherLabel(this.state.life, this.state.elapsed, this.lang === 'it' ? 0 : 1,localTime(this.state).weather));
      }
      if (result === 'pet') {
        this.audio.townMotif([1,3,2]);
        this.interiors.petCat(this.time);
        this.hud.toast(this.lang === 'it' ? 'Rame fa le fusa nella cesta.' : 'Copper purrs in his basket.');
      }
      if (previous !== JSON.stringify([this.state.life.home.outfit, this.state.life.appearance])) this.wearOutfit();
      this.syncJobFinishes();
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
    if (act.kind === 'cathedral-link') {
      this.cryptReturnX = act.x < 4900 ? 4891.9 : 4908.1;
      this.moveCatalogInterior('cripta');
      return;
    }
    if (act.kind === 'donnino') {
      const progress = this.state.life.donnino;
      const stage = progress.stage;
      if (stage === 4 || donninoStops[stage] !== act.id) {
        const hint = stage === 4
          ? { it: 'Hai già completato il percorso. La memoria è nel diario.', en: 'You have completed the trail. Your memory is in the journal.' }
          : { it: 'Segui il percorso nell’ordine indicato nel diario.', en: 'Follow the trail in the order shown in your journal.' };
        await this.openTownService('San Donnino', [hint], []);
      } else {
        const choices = stage === 3
          ? [{ id: 'arte', label: this.lang === 'it' ? 'L’arte dei capitelli' : 'The art of the capitals' },
             { id: 'storia', label: this.lang === 'it' ? 'La memoria del pellegrinaggio' : 'The memory of pilgrimage' }]
          : [{ id: 'next', label: this.lang === 'it' ? 'Continua il percorso' : 'Continue the trail' }];
        const choice = await this.openTownService('San Donnino', [donninoChapters[stage]], choices);
        if (choice && advanceDonnino(progress, act.id, choice)) {
          recordActivity(this.state, act.id);
          this.persist();
          this.refreshUi();
          this.audio.ui();
        }
      }
      this.updateInteraction();
      return;
    }
    if (act.kind === 'salon-service' || act.kind === 'clothing-service') {
      this.mode = 'challenge';
      this.input.setEnabled(false);
      this.hud.setVisible(false);
      try {
        const { appearance, home } = this.state.life;
        const draft = await choosePortrait(this.lang, { appearance, outfit: home.outfit }, true,
          act.kind === 'salon-service' ? 'hair' : 'clothes');
        if (draft) {
          this.state.life.appearance = draft.appearance;
          home.outfit = draft.outfit;
          this.wearOutfit();
          recordActivity(this.state, act.id);
          this.persist();
          this.refreshUi();
          this.audio.ui();
        }
      } finally {
        this.mode = 'playing';
        this.input.setEnabled(true);
        this.hud.setVisible(true);
        this.input.consumeLook();
        this.updateInteraction();
      }
      return;
    }
    if (act.kind === 'directory') {
      this.mode = 'challenge';
      this.input.setEnabled(false);
      this.hud.setVisible(false);
      let destination: CatalogInteriorId | null = null;
      try { destination = await interiorDirectory(this.lang); }
      finally {
        this.mode = 'playing';
        this.input.setEnabled(true);
        this.hud.setVisible(true);
        this.input.consumeLook();
        this.updateInteraction();
      }
      if (destination) this.moveCatalogInterior(destination);
      return;
    }
    if (act.kind === 'catalog') {
      const room = catalogById.get(act.interiorId as CatalogInteriorId);
      if (!room) return;
      this.interiors.activateCatalog(room.id);
      if (room.id === 'catalog-edicola') {
        await this.visitNewsstand(room.story);
        recordActivity(this.state, act.id);
        this.persist(); this.refreshUi(); this.updateInteraction();
        return;
      }
      if (room.id === 'catalog-dischi' || room.id === 'catalog-ballo') this.audio.townMotif([0, 2, 4, 2]);
      else this.audio.ui();
      this.mode = 'dialogue';
      this.hud.setPrompt(null);
      this.dialogue.open({ speaker: pick(room.name, this.lang), lines: room.story }, this.lang, {
        onChoice: () => {},
        onClose: () => {
          recordActivity(this.state, act.id);
          this.mode = 'playing';
          this.persist();
          this.refreshUi();
          this.updateInteraction();
        }
      });
      return;
    }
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
      const counterMessage = await this.visitCounter(act.interiorId);
      this.audio.espresso();
      if (act.grantsBoost) {
        this.boostTimer = 60;
        this.hud.setBoost(this.boostTimer);
      }
      if (act.interiorId === 'dolcevita') {
        const stamp = stampCard(this.state.life.card, calendar(this.state.elapsed, this.state.life.offset).day);
        this.persist();
        if (stamp.story) {
          // The tenth stamp: Gioia sits down and tells it, in a dialog that stays until it is read.
          await this.openTownService(this.lang === 'it' ? 'Tessera completa · Gioia racconta' : 'Card complete · Gioia’s story', [stamp.story], []);
        } else {
          const note = cardNote(stamp, this.lang);
          if (note) window.setTimeout(() => { if (this.mode === 'playing') this.hud.toast(note); }, 2600);
        }
      }
      if (advanceTicket(this.state.life, 'taste')) {
        this.persist();
        this.hud.toast(ticketNote('photo', this.lang));
      }
      const firstTaste = recordTasting(this.state, act.id);
      this.hud.toast(counterMessage ?? pick(act.feedback, this.lang));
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

  private hairMemory() {
    const a = this.state.life.appearance;
    return a.cut + ':' + a.hair;
  }

  private async openFuoriEditor():Promise<void> {
    if(!import.meta.env.DEV || this.mode!=='playing')return;
    const {campaignEditor}=await import('../campaign/editor');
    this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
    let id:string|null=null;
    try{id=await campaignEditor();}
    finally{this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.input.consumeLook();}
    if(id==='benchmark') {
      const {pilotRoutes}=await import('../campaign/productionAudit');
      const {benchmarkSetup,ProductionBenchmark}=await import('../campaign/benchmark');
      const setup=await benchmarkSetup(this.quality.effectiveQuality(this.state.life.quality),pilotRoutes(mobilityGraph(),(x,z,r)=>this.world.colliders.isFree(x,z,r)));
      if(setup && !this.foBenchmark)this.foBenchmark=new ProductionBenchmark(setup,()=>{this.foBenchmark=null;});
      return;
    }
    const {sceneCuts}=await import('../campaign/scenes');
    if(id) await this.playFuoriScene(sceneCuts[id] ?? [{title:'Anteprima '+id,subtitle:'Scena di sviluppo',duration:5}]);
  }

  private updateCampaignTravel(_dt:number):void {
    const p=this.state.campaign, ep=episodes.find(e=>e.id===p.active);
    const driving=ep?.steps[p.step]?.kind==='drive' && (this.travel==='car' || this.travel==='bike');
    if(!driving){this.campaignLastPosition=null;return;}
    const pos=this.player.position;
    if(this.campaignLastPosition) {
      const d=Math.hypot(pos.x-this.campaignLastPosition.x,pos.z-this.campaignLastPosition.z);
      if(d<15) this.campaignDrive+=d;
    }
    this.campaignLastPosition={x:pos.x,z:pos.z};
  }

  private async playFuoriScene(shots:Shot[], record=false, format:RecordingFormat='landscape'):Promise<void> {
    if(this.mode!=='playing')return;
    if(shots.some(shot=>shot.era==='eighties') && this.state.life.epoch!=='eighties') {
      this.mode='challenge'; this.input.setEnabled(false); this.hud.setVisible(false);
      if(await prepareHistoricalAssets('eighties')) {
        activateHistoricalAssets('eighties');
        this.epochWorld.installBlenderProps(this.world.colliders);
        const epoch=this.state.life.epoch;
        if(epoch!=='present') activateHistoricalAssets(epoch);
      }
    }
    this.mode='cinematic';this.input.setEnabled(false);this.hud.setVisible(false);
    this.audio.setEngine(false,0,'car');this.audio.setFlight(false,0);this.audio.setWater(0);this.audio.setWeather(false);
    this.audio.startScore();this.foScore.reset();
    this.campaignWorld.showScene(this.player.position,this.player.facing,!this.currentInterior && !this.historyWorld);
    const recording=record ? recordCanvas(this.renderer.domElement,()=>this.cinema.currentShot,{
      audio:this.audio.recordingOutput(),format,filename:'borgo-fuori-onda-'+format,onError:m=>this.hud.toast(m)
    }) : null;
    this.foRecording=recording;
    if(record && !recording) this.hud.toast('Registrazione video non supportata su questo dispositivo.');
    try {
      await this.cinema.run(shots.map(s=>({...s,cue:s.title,title:translateCampaign(s.title,this.lang),
        subtitle:translateCampaign(s.subtitle,this.lang)})),this.player.position,this.state.settings.reducedMotion);
    } finally {
      recording?.stop();this.foRecording=null;this.audio.stopScore();
      if(this.state.life.epoch!=='eighties') {
        this.epochWorld.uninstallBlenderProps();
        releaseHistoricalAssets(this.state.life.epoch==='present' ? undefined : this.state.life.epoch);
      }
      if(this.foSceneEra) {
        this.foSceneEra=false;
        this.epochWorld.update(this.state.life.epoch==='eighties',this.time,this.state.settings.reducedMotion,!this.currentInterior);
        this.world.sky.setPeriod(this.state.life.epoch==='eighties');
      }
      this.campaignWorld.showScene(this.player.position,this.player.facing,false);
      const clock=localTime(this.state);
      this.fairground.setActive(fairgroundOpen(clock.day,clock.hour) || ['10','11','12'].includes(this.state.campaign.active ?? ''),this.lang);
      this.mode='playing';this.input.setEnabled(true);
      this.hud.setVisible(true);this.input.consumeLook();this.loop.reset();
    }
  }

  private campaignContext():CampaignContext {
    return {position:this.player.position,epoch:this.state.life.epoch,travel:this.travel,driven:this.campaignDrive};
  }

  private async finishCampaignStep(evidence:StepKind,choice?:string):Promise<void> {
    const p=this.state.campaign, ep=episodes.find(e=>e.id===p.active);
    const result=completeCampaignAction(p,this.campaignContext(),evidence,choice);
    if(!result || !ep)return;
    this.campaignDrive=0;this.campaignLastPosition=null;
    this.persist();this.refreshUi();
    if(result==='complete') {
      addClamor(p.clamor,20);this.persist();
      this.hud.toast(clamorLevel(p.clamor.score));
      const endings:Record<string,string>={
        'Piazza aperta':'Il microfono passa ai quartieri. Ogni settimana una nuova richiesta arriva in piazza.',
        'Il contratto':'Viola paga le spese della radio e lascia alla troupe uno spazio nella nuova programmazione.',
        'Lato B':'La troupe pubblica le voci su un nuovo nastro indipendente. La radio conserva il suo archivio.'
      };
      const last=ep.id==='12' && choice ? endings[choice] : 'Ricordo ottenuto · '+ep.reward;
      const {finaleCuts,branchCuts,sceneCuts}=await import('../campaign/scenes');
      await this.playFuoriScene(ep.id==='12' && choice ? finaleCuts(choice) :
        branchCuts(ep.id,p.choices,p.scarletDetour,p.chorusRun.result) ?? sceneCuts[ep.id] ?? [
        {title:ep.id+' · '+ep.title,subtitle:ep.scene,duration:5,frame:'side'},
        {title:'Fuori Onda',subtitle:last,duration:4,frame:'wide'}
      ]);
    } else this.hud.toast('Fuori Onda · Obiettivo aggiornato');
  }

  private async openFuoriOnda():Promise<void> {
    if(this.mode!=='playing' || this.currentInterior || this.historyWorld || this.race.active || this.travel==='fly') {
      if(this.mode==='playing')this.hud.toast('Apri il telefono all’aperto, fuori dalle gare.');
      return;
    }
    const L=(text:string):Localized=>campaignLine(text);
    const p=this.state.campaign;
    const active=episodes.find(e=>e.id===p.active);
    const options:ServiceChoice[]=[
      {id:'borgo',label:this.lang==='it'?'App Borgo · bacheca e sfida della settimana':'Borgo app · board and weekly challenge'},
      {id:'story',label:active ? 'Missione · '+active.title : 'Campagna · scegli episodio'},
      {id:'radio',label:'Radio e trascrizioni'},
      {id:'news',label:'Notizie e messaggi'},
      {id:'encounter',label:'Incontri del quartiere'},
      ...(p.clamor.score>=80 && !p.clamor.reported ? [{id:'reporter',label:'Intervista in diretta'}] : []),
      ...(p.ending==='Piazza aperta' ? [{id:'weekly',label:'Richiesta settimanale'}] : []),
      {id:'memories',label:'Ricordi della campagna'},
      {id:'trailer',label:'Anteprima trailer'}
    ];
    const selected=await this.openTownService('Fuori Onda · telefono',[
      L(active ? active.id+' · '+active.steps[p.step].text : 'Radio Borgo ha ricevuto una cassetta del 1986. Il primo invito parte dallo Scarlet.'),
      L('Episodi completati · '+p.done.length+' / '+episodes.length+' · '+clamorLevel(p.clamor.score))
    ],options);
    if(selected==='borgo') await openBorgoApp(this.lang,loadBoard(),this.state.life.board,localTime(this.state).day);
    else if(selected==='story') await this.openCampaignStory();
    else if(selected==='radio') await this.openFuoriRadio();
    else if(selected==='news') {
      await this.openTownService('Notizie · Radio Borgo',news(p).map(L),[]);
    } else if(selected==='encounter') await this.openCampaignEncounter();
    else if(selected==='reporter') {
      const id=await this.openTownService('Radio Borgo · Inviato',[L('La voce si è sparsa. Vuoi lasciare un saluto in diretta?')],
        [{id:'yes',label:'Accetta l’intervista'},{id:'no',label:'Saluta e continua'}]);
      if(id!==null){p.clamor.reported=true;if(id==='yes')addClamor(p.clamor,10);this.persist();}
    }
    else if(selected==='weekly') {
      const request=weeklyBroadcast(p,this.state.elapsed,this.state.life.offset);
      if(!request)return;
      const place=campaignPlace(request.place);
      const near=nearPlace(request.place,this.player.position);
      const id=await this.openTownService('Radio Borgo · Richiesta dei quartieri',[
        L(request.text),L(place.name),L(request.done?'Dedica già trasmessa questa settimana.':'Raggiungi il luogo per trasmettere la dedica.')
      ],!request.done && near && this.state.life.epoch==='present' ? [{id:'send',label:'Trasmetti la dedica'}] : []);
      if(id==='send' && !p.weekly.includes(request.week)) {
        p.weekly.push(request.week);this.audio.townMotif(melody);this.persist();this.hud.toast('Dedica in onda · +2 gettoni');
      }
    }
    else if(selected==='memories') {
      const lines=p.rewards.length ? p.rewards.map(r=>L('Ricordo · '+r)) : [L('I ricordi degli episodi completati saranno conservati qui.')];
      if(p.ending)lines.push(L('Epilogo · '+p.ending));
      for(const e of encounters) if(p.encounterChoices[e.id]) lines.push(L(e.title+' · '+p.encounterChoices[e.id]));
      const {finaleCuts}=await import('../campaign/scenes');
      const clips=campaignClips(p);
      const replay=await this.openTownService('Archivio Fuori Onda',lines,[
        ...clips.map(c=>({id:'clip-'+c.id,label:c.title[this.lang]})),
        ...(p.ending?[{id:'replay',label:'Rivedi l’epilogo'}]:[])]);
      if(replay==='replay' && p.ending) await this.playFuoriScene(finaleCuts(p.ending));
      else if(replay?.startsWith('clip-')) {
        const clip=clips.find(c=>'clip-'+c.id===replay);
        if(clip) {
          if(clip.notes.length)this.audio.townMotif(clip.notes);
          await this.openTownService(clip.title[this.lang],[clip.transcript],[],clip.photo?p.theatrePhoto ?? undefined:undefined);
        }
      }
    } else if(selected==='trailer') {
      const kind=await this.openTownService('Trailer · Fuori Onda',[L('Teaser di 15 secondi, montaggio narrativo di 75 secondi o ripresa libera di 45 secondi. I video esportano immagini, didascalie e il mix audio del gioco quando disponibile.')],
        [{id:'preview',label:'Riproduci teaser'},{id:'record',label:'Registra teaser'},
         {id:'narrative',label:'Anteprima trailer narrativo'},{id:'narrative-record',label:'Registra trailer narrativo'},
         {id:'gameplay',label:'Registra gameplay · 45 s'}]);
      const {narrativeTrailer,trailerShots}=await import('../campaign/trailer');
      if(kind==='record' || kind==='narrative-record' || kind==='gameplay') {
        const format=await this.openTownService('Formato video',[L('Scegli il formato del video. Il verticale ritaglia il centro dell’inquadratura.')],
          [{id:'landscape',label:'Orizzontale · 16:9'},{id:'portrait',label:'Verticale · 9:16'}]);
        if(format==='landscape' || format==='portrait') {
          if(kind==='gameplay')this.startGameplayCapture(format);
          else await this.playFuoriScene(kind==='narrative-record'?narrativeTrailer:trailerShots,true,format);
        }
      } else if(kind) await this.playFuoriScene(kind==='narrative'?narrativeTrailer:trailerShots);
    }
  }

  private async openCampaignStory():Promise<void> {
    const p=this.state.campaign, ep=episodes.find(e=>e.id===p.active);
    const L=(text:string):Localized=>campaignLine(text);
    if(!ep) {
      const ready=episodes.filter(e=>available(p,e));
      if(!ready.length) {
        await this.openTownService('Campagna completa',[L('Tutti gli episodi sono conclusi. Ritrovi le scelte nell’archivio.')],[]);return;
      }
      const id=await this.openTownService('Episodi · Fuori Onda',[L('Scegli un episodio disponibile. Le missioni restano sospendibili dal telefono.')],
        ready.map(e=>({id:e.id,label:e.id+' · '+e.title})));
      if(id && startEpisode(p,id)){
        this.persist();this.refreshUi();
        const {prologue}=await import('../campaign/scenes');
        await this.playFuoriScene(id==='01' ? prologue : [{title:id+' · '+episodes.find(e=>e.id===id)!.title,subtitle:episodes.find(e=>e.id===id)!.steps[0].text,duration:4}]);
      }
      return;
    }
    const req=campaignRequirements(p,this.campaignContext())!;
    const {step,place,near,epochOk}=req;
    const expectedEpoch=req.epoch;
    const lines=[L(step.text),L('Destinazione · '+place.name+' · '+Math.round(Math.hypot(place.x-this.player.position.x,place.z-this.player.position.z))+' m')];
    if(ep.id==='04' && p.step===1) {
      const run=p.chorusRun;
      const atStart=Math.hypot(this.player.position.x-chorusStart.x,this.player.position.z-chorusStart.z)<=chorusStart.radius;
      if(run.status==='idle' && atStart && this.activeVehicle?.spec.model==='tandem' && this.travel==='bike') {
        const id=await this.openTownService('Il giro più lento',[L('Beppe sale sul tandem. Segui le tappe fino alla stazione.')],
          [{id:'start',label:'Parti con il coro'}]);
        if(id==='start' && startChorus(run,this.player.position,true)) {
          this.persist();this.updateWaypoint();this.hud.toast('Coro · Teatro Magnani');
        }
        return;
      }
      if(near && epochOk && run.status!=='finished' && (this.travel==='walk' || this.campaignDrive>=8)) {
        const id=await this.openTownService('Il giro più lento',[L('Puoi raccogliere l’intervista al vincitore alla stazione.')],
          [{id:'interview',label:'Intervista al vincitore'}]);
        if(id==='interview'){interviewChorus(run);await this.finishCampaignStep('drive');}
        return;
      }
      if(run.status==='idle')lines.push(L('Per gareggiare, raggiungi Piazza Garibaldi sul tandem e apri il telefono.'));
      if(run.status==='running')lines.push(L('Tappa del coro · '+chorusGates[run.checkpoint].name));
      if(run.status==='finished')lines.push(L(run.result==='winner'?'Il coro festeggia la vittoria.':'Il vincitore ti aspetta per l’intervista.'));
    }
    if(near && epochOk) lines.push(...campaignDialogue(ep.id,p.step));
    if(!epochOk) lines.push(L('Usa uno specchio temporale per raggiungere '+(expectedEpoch==='eighties'?'gli anni Ottanta':'il presente')+'.'));
    if(!near || !epochOk) {
      const assist=step.kind==='drive' && epochOk && this.travel==='walk' && !this.currentInterior;
      const result=await this.openTownService(ep.id+' · '+ep.title,lines,
        assist?[{id:'ride',label:'Chiedi un passaggio alla troupe'}]:[]);
      if(result==='ride') this.startCampaignRide(step.place);
      return;
    }
    if(step.kind==='choice'){
      const id=await this.openTownService(ep.title,lines,(step.choices ?? []).map((label,i)=>({id:String(i),label})));
      if(id!==null) await this.finishCampaignStep('choice',step.choices?.[Number(id)]);
      return;
    }
    if(step.kind==='photo' && this.travel!=='walk') {
      await this.openTownService(ep.title,[...lines,L('Scendi dal veicolo per aprire la fotocamera.')],[]);return;
    }
    const canDrive=step.kind!=='drive' || this.travel==='walk' || this.campaignDrive>=8;
    if(!canDrive)lines.push(L('Percorri almeno 8 m con il veicolo oppure scendi e consegna a piedi.'));
    const label=step.kind==='photo'?'Apri fotocamera':step.kind==='rhythm'?'Suona la sigla':step.kind==='record'?'Registra la voce':
      step.kind==='drive' && this.travel==='walk'?'Consegna a piedi':step.kind==='echo'?'Conferma salto temporale':'Conferma obiettivo';
    const id=await this.openTownService(ep.id+' · '+ep.title,lines,[{id:'go',label,disabled:!canDrive}]);
    if(id!=='go')return;
    if(step.kind==='photo'){
      this.openFraming();
      if(this.mode==='framing')this.campaignPhotoPending=true;
    } else if(step.kind==='rhythm' || step.kind==='record'){
      this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
      let success=false;
      try {
        success=step.kind==='record' ? await recordSignal(()=>this.audio.townMotif(melody)) :
          await playPhrase(notes=>this.audio.townMotif(notes));
      }
      finally {this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.input.consumeLook();}
      if(success) await this.finishCampaignStep(step.kind);
    } else await this.finishCampaignStep(step.kind);
  }

  private startGameplayCapture(format:RecordingFormat='screen'):void {
    if(this.mode!=='playing' || this.foGameplay)return;
    const capture=recordCanvas(this.renderer.domElement,()=>{
      const ep=episodes.find(e=>e.id===this.state.campaign.active);
      return {title:'Borgo San Donnino · Gameplay',subtitle:ep ? ep.title+' · '+ep.steps[this.state.campaign.step].text : 'Esplorazione libera · '+this.currentZone};
    },{audio:this.audio.recordingOutput(),format,filename:'borgo-fuori-onda-gameplay-'+format,onError:m=>this.hud.toast(m)});
    if(!capture){this.hud.toast('Registrazione video non supportata su questo dispositivo.');return;}
    const banner=document.createElement('div');banner.className='fo-ride-banner';
    const label=document.createElement('span'),stop=document.createElement('button');
    label.textContent='Ripresa gameplay · 45 s';stop.textContent='Termina e scarica';
    stop.onclick=()=>this.stopGameplayCapture();banner.append(label,stop);document.body.append(banner);
    this.foGameplay={capture,elapsed:0,banner};
  }
  private stopGameplayCapture():void {
    if(!this.foGameplay)return;
    this.foGameplay.capture.stop();this.foGameplay.banner.remove();this.foGameplay=null;
  }

  private startCampaignRide(place:string):void {
    if(this.mode!=='playing' || this.travel!=='walk' || this.foRide)return;
    const target=campaignPlace(place);
    const route=makeStreetRoute(mobilityGraph(),[this.player.position,target],'car',this.roadClosures.filter(c=>!c.hold),65);
    if(!route || !nearPlace(place,route.points[route.points.length-1])) {
      this.hud.toast('Passaggio non disponibile su questo percorso. Puoi consegnare a piedi.');return;
    }
    const first=route.points[0];
    const path=walkingPath(this.player.position,first,(x,z,r)=>this.world.colliders.isFree(x,z,r));
    if(path.length<2){this.hud.toast('Accesso al mezzo non disponibile. Puoi consegnare a piedi.');return;}
    const lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z));
    const approach:StreetRoute={points:path.map(p=>({...p,width:1})),lengths,length:lengths.at(-1)!,stops:[]};
    const scooterRelay=this.state.campaign.active==='11' && this.state.campaign.choices['11-0']==='Staffetta di motorini';
    const bus=scooterRelay ? troupeScooter(true) : utilityVehicle(true).group;
    const escort=scooterRelay ? troupeScooter(false) : null;
    this.scene.add(bus);if(escort)this.scene.add(escort);
    const banner=document.createElement('div');banner.className='fo-ride-banner';
    const label=document.createElement('span');label.textContent='Passaggio della troupe · '+target.name;
    const cancel=document.createElement('button');cancel.textContent='Annulla passaggio';
    cancel.onclick=()=>this.endCampaignRide(false);
    banner.append(label,cancel);document.body.append(banner);
    this.foRide={route,approach,approachAt:0,at:0,start:this.player.position.clone(),facing:this.player.facing,bus,escort,banner};
    this.mode='campaignRide';this.input.setEnabled(false);this.hud.setVisible(false);
    bus.visible=false;if(escort)escort.visible=false;
    this.loop.reset();
  }

  private tickCampaignRide(dt:number):void {
    const ride=this.foRide;if(!ride)return;
    if(ride.approach) {
      ride.approachAt=Math.min(ride.approach.length,ride.approachAt+dt*2.6);
      const p=sampleStreetRoute(ride.approach,ride.approachAt);
      this.player.teleport(p.x,p.z,p.heading);
      this.cameraRig.update(dt,this.player.position);
      this.world.stream.update(this.player.position,this.quality.effectiveQuality(this.state.life.quality),this.isMobile,true,this.time);
      this.world.sky.mesh.position.copy(this.camera.position);this.time+=dt;this.renderScene();
      if(ride.approachAt>=ride.approach.length){ride.approach=null;ride.bus.visible=true;if(ride.escort)ride.escort.visible=true;this.player.group.visible=false;this.player.shadow.visible=false;}
      return;
    }
    ride.at=Math.min(ride.route.length,ride.at+dt*Math.max(12,ride.route.length/18));
    const p=sampleStreetRoute(ride.route,ride.at);
    ride.bus.position.set(p.x,0,p.z);ride.bus.rotation.y=p.heading;
    if(ride.escort) {
      const follow=sampleStreetRoute(ride.route,Math.max(0,ride.at-4.5));
      ride.escort.position.set(follow.x,0,follow.z);ride.escort.rotation.y=follow.heading;
      ride.escort.visible=ride.at>=4.5;
    }
    this.player.position.set(p.x,0,p.z);this.player.facing=p.heading;
    this.cameraRig.reset(p.heading+Math.PI*.78,.38);
    this.cameraRig.update(dt,this.player.position);
    this.world.stream.update(this.player.position,this.quality.effectiveQuality(this.state.life.quality),this.isMobile,true,this.time);
    this.world.sky.mesh.position.copy(this.camera.position);
    this.time+=dt;this.renderScene();
    if(ride.at>=ride.route.length)this.endCampaignRide(true);
  }

  private endCampaignRide(arrived:boolean):void {
    const ride=this.foRide;if(!ride)return;
    ride.bus.removeFromParent();ride.escort?.removeFromParent();ride.banner.remove();this.foRide=null;
    const p=arrived ? sampleStreetRoute(ride.route,ride.route.length) : {x:ride.start.x,z:ride.start.z,heading:ride.facing};
    const safe=resolveCircle(p,this.player.radius,this.world.colliders);
    this.player.teleport(safe.x,safe.z,p.heading);
    this.player.group.visible=true;this.player.shadow.visible=true;
    this.cameraRig.reset(p.heading+Math.PI,.3);this.cameraRig.snapTo(this.player.position);
    this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.loop.reset();
    if(arrived) {
      this.campaignDrive=8;
      this.hud.toast('Arrivo della troupe · Apri il telefono per consegnare.');
    }
    this.persist();this.updateInteraction();
  }

  private stopFuoriSpeech():void {
    if(this.foSpeech && 'speechSynthesis' in window)window.speechSynthesis.cancel();
    this.foSpeech=null;this.audio.setRadioSpeech(false);
  }
  private speakFuoriRadio(text:string):void {
    if(!this.state.campaign.radioVoice || !('speechSynthesis' in window) || this.state.settings.volume<=0)return;
    const speech=window.speechSynthesis;
    const lang=this.lang==='it'?'it':'en';
    const voice=speech.getVoices().find(v=>v.localService && v.lang.toLowerCase().startsWith(lang));
    if(!voice || speech.speaking || speech.pending)return;
    const line=new SpeechSynthesisUtterance(translateCampaign(text,this.lang));
    line.voice=voice;line.lang=voice.lang;line.volume=this.state.settings.volume*.7;line.rate=.95;
    line.onend=()=>{if(this.foSpeech===line){this.foSpeech=null;this.audio.setRadioSpeech(false);}};
    line.onerror=()=>{if(this.foSpeech===line){this.foSpeech=null;this.audio.setRadioSpeech(false);}};
    this.foSpeech=line;this.audio.setRadioSpeech(true);speech.speak(line);
  }

  private async openFuoriRadio():Promise<void> {
    const L=(text:string):Localized=>campaignLine(text);
    const station=programmes[this.foProgramme];
    const id=await this.openTownService('Radio Borgo · '+station.name,Array.from({length:16},(_,i)=>campaignRadioLine(this.state.campaign,this.foProgramme,i)).map(L),[
      ...Object.entries(programmes).map(([id,pr])=>({id,label:pr.name})),
      {id:'voice',label:this.state.campaign.radioVoice?'Voce radio · disattiva':'Voce radio · attiva'},
      {id:'off',label:'Silenzio'}
    ]);
    if(id==='voice'){
      this.state.campaign.radioVoice=!this.state.campaign.radioVoice;
      if(!this.state.campaign.radioVoice)this.stopFuoriSpeech();
      else this.speakFuoriRadio(station.lines[0]);
      this.persist();return;
    }
    if(id==='off'){this.radioEnabled=false;this.audio.setRadio(false);this.stopFuoriSpeech();return;}
    if(id && id in programmes){
      this.foProgramme=id as Programme;this.foRadioTimer=0;this.foBulletinIndex=0;
      this.radioEnabled=true;this.audio.setStation(this.foProgramme);this.audio.setRadio(true);
      this.hud.toast('Radio Borgo · '+programmes[this.foProgramme].lines[0]);
    }
  }

  private async openCampaignEncounter():Promise<void> {
    const L=(text:string):Localized=>campaignLine(text);
    const pending=this.foEncounter;
    const e=encounters.find(x=>x.id===pending?.id);
    if(!e || !pending) {
      await this.openTownService('Passaparola',[L('Esplora il borgo a piedi per scoprire incontri spontanei.')],[]);return;
    }
    const place=campaignPlace(e.place);
    if(!nearPlace(e.place,this.player.position)) {
      await this.openTownService(e.title,[L(e.text),L('Raggiungi '+place.name+' per partecipare.')],[]);return;
    }
    const id=await this.openTownService(e.title,[L(e.text)],e.choices.map((label,i)=>({id:String(i),label})));
    if(id===null)return;
    const index=Number(id), choice=e.choices[index];
    if(!choice)return;
    const action=encounterAction(e.id,index);
    if(action==='photo') {
      this.openFraming();
      if(this.mode==='framing')this.encounterPhotoPending={id:e.id,choice,index,seed:pending.seed,x:place.x,z:place.z};
      return;
    }
    if(action!=='talk') {
      this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
      let success=false;
      try {
        success=action==='rhythm' ? await playPhrase(notes=>this.audio.townMotif(notes)) :
          await recordSignal(()=>this.audio.townMotif(melody),action==='timing');
      } finally {
        this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.input.consumeLook();
      }
      if(!success)return;
    }
    this.finishLiveEncounter(e.id,choice,index,pending.seed);
  }

  private finishLiveEncounter(id:EncounterId,choice:string,index:number,seed:number) {
    if(!finishEncounter(this.state.campaign,id,choice,this.state.elapsed,seed))return;
    this.foEncounter=null;addClamor(this.state.campaign.clamor,10);
    this.persist();this.refreshUi();
    this.hud.toast(translateCampaign(encounterOutcome(id,index),this.lang));
  }

  private async openTownService(name: string, lines: Localized[], choices: ServiceChoice[], image?:string) {
    this.mode = 'challenge';
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    try { return await townService(this.lang, translateCampaign(name,this.lang), lines,
      choices.map(c=>({...c,label:translateCampaign(c.label,this.lang)})),image); }
    finally {
      this.mode = 'playing';
      this.input.setEnabled(true);
      this.hud.setVisible(true);
      this.input.consumeLook();
    }
  }

  /** Regulars at their hours, the Sunday match, and cheers heard from the car park. */
  private updateDolceVita(): void {
    const c = calendar(this.state.elapsed, this.state.life.offset);
    const cheer = cheering(c.day, c.minute);
    if (this.currentInterior?.id === 'dolcevita') {
      if (!this.dolceVita) {
        const spec = this.currentInterior;
        this.dolceVita = new DolceVitaLife(this.interiors.rooms.dolcevita.group, spec.room.x, spec.room.z);
      }
      this.dolceVita.sync(c.day, c.hour);
      this.dolceVita.update(this.time, cheer);
      const who = regularsAt(c.day, c.hour).map(r => r.id).join(',');
      if (who !== this.dolceSeen) {
        this.dolceSeen = who;
        const first = regularsAt(c.day, c.hour).at(-1);
        if (first) this.hud.toast(first.line[this.lang]);
      }
    } else this.dolceSeen = '';
    if (cheer && !this.dolceCheer && this.state.life.epoch === 'present') {
      const door = squareBarDoor(SQUARE_BARS.find(bar => bar.id === 'dolcevita')!);
      const inside = this.currentInterior?.id === 'dolcevita';
      const near = !this.currentInterior && Math.hypot(this.player.position.x - door.x, this.player.position.z - door.z) < 70;
      if (inside || near) {
        this.audio.applause();
        window.setTimeout(() => this.audio.applause(), 650);
        this.hud.toast(this.lang === 'it' ? (inside ? 'GOOOL! Il bar salta in piedi.' : 'Dal Dolce Vita: «GOOOL!»') : (inside ? 'GOAL! The whole bar jumps up.' : 'From the Dolce Vita: “GOAL!”'));
      }
    }
    this.dolceCheer = cheer;
  }

  private async visitCounter(id: string) {
    const memory = this.state.life.townMemory;
    const now = calendar(this.state.elapsed, this.state.life.offset);
    if (id === 'giacomazzi') {
      const offer = breadAvailable(memory, now.day, now.hour);
      const remark = observePerson(memory, 'staff:giacomazzi', now.day, this.hairMemory());
      const choice = offer || remark ? await this.openTownService('Forno Giacomazzi', [
        ...(remark ? [remark] : []),
        ...(offer ? [{ it: 'È quasi sera. Ti regalo volentieri un pane rimasto, ormai sei di casa!', en: 'It’s nearly evening. Take a loaf on the house, you’re one of our regulars!' }] : [])
      ], offer ? [{ id: 'bread', label: this.lang === 'it' ? 'Accetta il pane' : 'Accept the loaf' }] : []) : null;
      if (bakeryVisit(memory, now.day, now.hour, choice === 'bread')) {
        return this.lang === 'it' ? 'Pane del forno aggiunto ai ricordi.' : 'A loaf from the bakery added to your memories.';
      }
      return null;
    }
    const staff = barStaff[id];
    if (!staff) return null;
    const remark = observePerson(memory, 'staff:' + id, now.day, this.hairMemory());
    const favorite = favoriteOrder(memory, id);
    const menu = barMenu(id);
    if (favorite && !menu.includes(favorite)) menu.unshift(favorite);
    const choices:ServiceChoice[] = menu.map(drink => ({
      id: drink, label: (drink === favorite ? (this.lang === 'it' ? 'Il solito · ' : 'The usual · ') : '') + drinks[drink][this.lang]
    }));
    if(id==='scarlet' && !this.state.campaign.active && !this.state.campaign.done.includes('01'))
      choices.push({id:'fuori-invite',label:this.lang==='it'?'Ascolta l’invito della radio':'Hear the radio invitation'});
    const greeting:Localized[]=[];
    if(id==='scarlet' && this.state.campaign.done.includes('01')) {
      const salute=this.state.campaign.choices['01-2']==='Un saluto alla piazza';
      greeting.push(salute ? {it:'Sara: «Il tuo saluto l’hanno sentito anche in piazza!»',en:'Sara: “They heard your greeting all the way to the square!”'} :
        {it:'Sara: «Quella sigla ormai la canticchiano tutti.»',en:'Sara: “Everyone hums that theme now.”'});
    }
    if (id === 'dolcevita') {
      const card = this.state.life.card;
      greeting.push(matchOn(now.day, now.hour)
        ? {it:'Gioia: «Shh, c’è la partita! Caffè al volo?»',en:'Gioia: “Shh, the match is on! Quick coffee?”'}
        : {it:`Gioia: «La tessera? Sei a ${card.stamps} timbri su 10.»`,en:`Gioia: “Your card? You’re on ${card.stamps} stamps out of 10.”`});
    }
    const selected = await this.openTownService(staff.name, [barGreeting(memory, id), ...greeting, ...(remark ? [remark] : [])], choices);
    if(selected==='fuori-invite'){await this.openCampaignStory();return null;}
    if (selected) recordOrder(memory, id, selected, now.day);
    return null;
  }

  private async visitNewsstand(story: Localized[]) {
    const memory = this.state.life.townMemory;
    const day = calendar(this.state.elapsed, this.state.life.offset).day;
    const remark = observePerson(memory, 'staff:edicola', day, this.hairMemory());
    const owned = memory.paperDays.includes(day), price = paperPrice(memory);
    const lines: Localized[] = [
      ...(remark ? [remark] : []),
      owned ? { it: 'Hai già il giornale di oggi.', en: 'You already have today’s paper.' }
        : paperReserved(memory)
        ? { it: 'Ti ho messo da parte il giornale di oggi!', en: 'I’ve set aside today’s paper for you!' }
        : { it: 'Buongiorno! Vuoi il giornale di oggi?', en: 'Hello! Would you like today’s paper?' },
      ...(owned ? [paperHeadline(day)] : []),
      ...story
    ];
    const choices = owned ? [] : [{
      id: 'buy', label: (this.lang === 'it' ? 'Compra il giornale · ' : 'Buy the paper · ') + price + ' ◉',
      disabled: credits(this.state) < price
    }];
    const selected = await this.openTownService(this.lang === 'it' ? 'Nina · Edicola' : 'Nina · Newsstand', lines, choices);
    if (selected === 'buy') {
      const paid = buyPaper(memory, day, credits(this.state));
      if (paid !== null) {
        this.state.life.jobs.spent += paid;
        this.hud.toast(this.lang === 'it' ? 'Giornale conservato nel diario.' : 'Newspaper saved in your journal.');
      }
    }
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
    if (this.historyWorld || this.mode !== 'playing') return;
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
    const remark = observePerson(l.townMemory, 'npc:' + npc.id, calendar(this.state.elapsed, l.offset).day, this.hairMemory());
    if (remark) conversation.lines.unshift(remark);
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

  private storyFrame() {
    const v=this.activeVehicle, p=this.player.position;
    return {
      progress:this.state.life.streets, lang:this.lang, pos:{x:p.x,z:p.z},
      inCar:v?.kind==='car', speed:v?Math.abs(v.motion.speed):this.player.speed, bumped:this.storyBump,
      reduced:this.state.settings.reducedMotion,
      hour:localTime(this.state).hour,
      subject:this.storySubject(),
      available:this.mode==='playing' && !this.currentInterior && !this.historyWorld && this.state.life.epoch==='present' &&
        !this.race.active && !this.state.campaign.active && this.travel!=='fly' && !this.boarding,
      nearestCar:()=>{
        let best:{x:number;z:number}|null=null,d=Infinity;
        for(const a of this.fleet.actors){
          if(a.kind!=='car'||a.occupied)continue;
          const g=Math.hypot(a.motion.x-p.x,a.motion.z-p.z);
          if(g<d){d=g;best={x:a.motion.x,z:a.motion.z};}
        }
        return best;
      }
    };
  }

  /** For a photo step: the high-speed train passing close to the spot. */
  private storySubject(): boolean {
    const run=this.streets?.run, step=run ? run.mission.steps[run.step] : null;
    return step?.kind==='photo' ? highspeedNear(this.state.elapsed, step.at, 75) : false;
  }

  private updateStreetStory(dt: number): void {
    const before=this.streets.run?.step ?? -1, active=!!this.streets.run;
    this.streets.update(dt,this.storyFrame());
    this.storyBump=false;
    if((this.streets.run?.step ?? -1)!==before || !!this.streets.run!==active || this.streets.run)this.updateWaypoint();
  }

  private currentWaypoint(): { x: number; z: number } | null {
    const story=this.streets?.waypoint(this.storyFrame());
    if(story)return story;
    if(this.state.campaign.active==='04' && this.state.campaign.step===1 && this.state.campaign.chorusRun.status==='running')
      return chorusGates[this.state.campaign.chorusRun.checkpoint] ?? null;
    const ep=episodes.find(e=>e.id===this.state.campaign.active);
    const step=ep?.steps[this.state.campaign.step];
    if(step && !this.race.active) {
      if(step.kind==='echo') {
        const gate=nearestGate(this.player.position);return {x:gate.x,z:gate.z};
      }
      return campaignPlace(step.place);
    }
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
    const target = findInteraction(
      this.player.position,
      this.state,
      this.currentInterior,
      this.race.active,
      this.fleet.actors,
      this.world,
      this.street.tabby.visible ? this.engine.companion.position : null
    );
    const yard=!this.currentInterior && !this.race.active && !this.historyWorld
      ? nearestYard(this.player.position,localTime(this.state)) : null;
    if(yard && (!target || yard.distance<target.distance))return {kind:'courtyard',yard,distance:yard.distance};
    const stop=!this.currentInterior && !this.race.active ? this.traffic.nearestStop(this.player.position) : null;
    if(stop && (!target || stop.distance<target.distance))return {kind:'bus-stop',busStop:stop.index,distance:stop.distance};
    const board=!this.currentInterior && !this.race.active ? this.jobBoards.nearest(this.player.position) : null;
    if(board && (!target || board.distance<target.distance))return {kind:'job-board',job:board.id,distance:board.distance};
    if(!this.currentInterior && !this.race.active && this.filippo.near(this.player.position)){
      const distance=Math.hypot(this.player.position.x-this.filippo.position.x,this.player.position.z-this.filippo.position.z);
      if(!target||distance<target.distance)return {kind:'filippo',distance};
    }
    const animal=!this.currentInterior && !this.race.active ? this.wildlife.nearest(this.player.position) : null;
    if(animal && (!target || animal.distance<target.distance))return {kind:'wildlife',wildlife:animal.id,distance:animal.distance};
    const activity=!this.currentInterior && !this.race.active ? this.fairground.nearestActivity(this.player.position) : null;
    if(activity && (!target || activity.distance<target.distance)) {
      return {kind:activity.kind==='candy'?'fair-candy':activity.kind==='pusher'?'fair-pusher':'fair-cabinet',
        fairCabinet:activity.cabinet,distance:activity.distance};
    }
    const ride = !this.currentInterior && !this.race.active ? this.fairground.nearest(this.player.position) : null;
    if (ride && (!target || ride.distance < target.distance)) return {kind:'fair-ride', fairRide:ride.id, distance:ride.distance};
    return target;
  }

  private async visitCourtyard(target:YardTarget) {
    const site=courtyards.find(s=>s.id===target.id);
    if(!site)return;
    const it=this.lang==='it';
    const stories={
      ball:{it:'«Grazie! Il prossimo passaggio è per te.»',en:'“Thanks! The next pass is yours.”'},
      cat:{it:'Il gatto socchiude gli occhi e fa le fusa.',en:'The cat narrows its eyes and purrs.'},
      neighbors:{it:'«Qui una volta ci si ritrovava dopo il mercato. Vuoi sentire una storia?»',en:'“We used to meet here after the market. Want to hear a story?”'},
      plants:{it:'«Piano con l’acqua, i gerani preferiscono un piccolo sorso.»',en:'“Easy with the water, the geraniums like a little sip.”'}
    };
    if(target.action==='neighbors'){
      const choice=await this.openTownService(it?'I vicini del cortile':'Courtyard neighbors',[stories.neighbors],[
        {id:'sit',label:yardLabel('neighbors',this.lang)},
        {id:'story',label:it?'Ascolta la storia':'Hear the story'}
      ]);
      if(choice==='sit'){
        const p=yardPoint(site,-2.57,1.55);
        this.player.sitAt({...p,facing:site.angle});
      }else if(choice==='story'){
        await this.openTownService(it?'Il cortile del mercato':'The market courtyard',[
          {it:'«Il fornaio lasciava qui le ceste vuote. Noi bambini le usavamo come porte.»',en:'“The baker left empty baskets here. We children used them as goalposts.”'},
          {it:'«Ogni famiglia aveva un geranio. Quando fiorivano tutti, sapevamo che era arrivata l’estate.»',en:'“Every family had a geranium. When they all bloomed, we knew summer had arrived.”'}
        ],[]);
      }else return;
    }else{
      const answer=await this.openTownService(yardLabel(target.action,this.lang),[stories[target.action]],[
        {id:'do',label:yardLabel(target.action,this.lang)}
      ]);
      if(answer!=='do')return;
    }
    const progress=recordYard(this.state.life.yardVisits,target,localTime(this.state).day);
    this.world.homes.yards.react(target.id,target.action,this.time,this.player.position);
    this.audio.ui();
    if(progress.all && progress.first)
      this.hud.toast(it?'Cortile esplorato · Tutte e quattro le attività':'Courtyard explored · All four activities');
    this.persist();this.refreshUi();this.updateInteraction();
  }

  private async workShift(id:JobId){
    if(id==='fotografo'){
      this.openFraming();
      if(this.mode==='framing'){
        this.photoJob=true;
        const hint=document.createElement('p');hint.id='job-photo-hint';
        hint.textContent=this.lang==='it'?'Servizio fotografico · Inquadra l’ingresso del Teatro Magnani.':
          'Photo assignment · Frame the Teatro Magnani entrance.';
        byId('framing').prepend(hint);
      }
      return;
    }
    this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
    try{
      const result=await playJob(id,this.lang,this.state.settings.volume);
      if(result){
        const pay=completeShift(this.state.life.jobs,id,result.errors);
        this.persist();this.refreshUi();
        this.hud.toast(jobCatalog[id].name[this.lang]+' · +'+pay+(this.lang==='it'?' gettoni':' tokens'));
      }
    }finally{
      this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.updateInteraction();
    }
  }

  private async meetWildlife(id:SpeciesId) {
    const clock=localTime(this.state),ecology=this.state.life.ecology;
    observe(ecology,id,clock.day*1440+clock.minute);
    this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
    try {
      const change=await wildlifeDialog(id,ecology.adopted.includes(id),ecology.adopted.length>=2,this.lang);
      if(change)toggleAdoption(ecology,id);
      this.persist();this.refreshUi();
    } finally {
      this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.updateInteraction();
    }
  }

  private async openFairGame(cabinet?:CabinetId) {
    this.mode='challenge';this.input.setEnabled(false);this.hud.setVisible(false);
    try {
      if(cabinet)await playCabinet(cabinet,this.lang,this.state.life.arcadeBest[cabinet]??0,score=>{
        this.state.life.arcadeBest[cabinet]=score;this.persist();
      });
      else await playCoinPusher(this.state.life.fairPusher,this.lang,()=>this.persist());
    } finally {
      this.mode='playing';this.input.setEnabled(true);this.hud.setVisible(true);this.updateInteraction();
    }
  }

  private updateInteraction(): void {
    if (this.mode !== 'playing') {
      this.hud.setPrompt(null);
      return;
    }
    if(this.historyWorld && isAlternateEpoch(this.state.life.epoch)) {
      if(this.travel==='fly') {
        this.touch.setActionLabel(t('actionLand',this.lang));
        this.hud.setPrompt(this.input.isTouch ? null : t('promptLand',this.lang),'F');
        return;
      }
      const index=this.historyWorld.nearestNote(this.player.position);
      const gate=this.historyWorld.nearGate(this.player.position);
      const journeyIndex=this.historyWorld.donninoJourney?.nearest(this.player.position) ?? -1;
      const miracle=this.historyWorld.donninoJourney?.nearMiracle(this.player.position,this.state.life.donninoJourney.stage===5);
      const label=gate ? (this.lang==='it'?'Specchio temporale':'Time mirror')
        : miracle ? (this.lang==='it'?'Il miracolo dello Stirone':'The miracle of the Stirone')
        : journeyIndex>=0 ? journeyStops[journeyIndex].title[this.lang]
        : index>=0 ? historicalEras[this.state.life.epoch].notes[index].title[this.lang] : null;
      this.touch.setActionLabel(label ?? (this.lang==='it'?'Interagisci':'Interact'));
      this.hud.setPrompt(label, 'E');
      return;
    }
    if (this.state.festival.phase === 'procession') {
      this.touch.setActionLabel('OK');
      this.hud.setPrompt(null);
      return;
    }
    const ending=!this.currentInterior && !this.historyWorld && this.travel==='walk' && this.endingWorld.near(this.player.position);
    if(ending) {
      const label=translateCampaign(endingSites[ending].title,this.lang);
      this.touch.setActionLabel(label);this.hud.setPrompt(label,'E');return;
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
    if (this.player.seated || (this.freeRoamOnFoot() && this.world.nearbyBench(this.player.position))) {
      const label = this.player.seated
        ? (this.lang === 'it' ? 'Alzati' : 'Stand up')
        : (this.lang === 'it' ? 'Siediti sulla panchina' : 'Sit on the bench');
      this.touch.setActionLabel(label);
      this.hud.setPrompt(label, this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    const seasonal = this.freeRoamOnFoot() && seasonalAction(this.state,this.player.position);
    if (seasonal) {
      this.touch.setActionLabel(seasonal.label);
      this.hud.setPrompt(seasonal.label, this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    if (this.nearTicketMachine()) {
      const label = this.state.life.rail.ticket ? (this.lang === 'it' ? 'Biglietto già convalidato' : 'Ticket already stamped')
        : (this.lang === 'it' ? 'Compra il biglietto' : 'Buy a ticket');
      this.touch.setActionLabel(this.lang === 'it' ? 'Biglietto' : 'Ticket');
      this.hud.setPrompt(label, this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    if (this.nearTrainDoor() && this.stationStatus().phase === 'dwell') {
      this.touch.setActionLabel(this.lang === 'it' ? 'Sali' : 'Board');
      this.hud.setPrompt(this.lang === 'it' ? 'Sali sul treno' : 'Board the train', this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    const underpass = this.underpassHead();
    if (underpass >= 0) {
      this.touch.setActionLabel(this.lang === 'it' ? 'Scendi' : 'Go down');
      const to = underpass === 0 ? 3 : 2;
      this.hud.setPrompt(this.lang === 'it' ? `Sottopassaggio · binario ${to}` : `Underpass · platform ${to}`, this.input.isTouch ? t('tapHint', this.lang) : 'E');
      return;
    }
    const mainline = this.mainlineDoor();
    if (mainline) {
      const svc = mainline.service;
      this.touch.setActionLabel(this.lang === 'it' ? 'Sali' : 'Board');
      const verb = this.lang === 'it' ? (svc.kind === 'highspeed' ? "Sali sull'" : 'Sali sul') : 'Board the';
      this.hud.setPrompt(`${verb}${verb.endsWith("'") ? '' : ' '}${kindName(svc.kind, this.lang)} ${this.lang === 'it' ? 'per' : 'to'} ${destination(mainline)[this.lang]}`,
        this.input.isTouch ? t('tapHint', this.lang) : 'E');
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
    if (this.boarding) {
      this.player.group.visible = true;
      this.player.shadow.visible = true;
      return;
    }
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

  private updateFootsteps(): void {
    if (!this.player.footContact) return;
    this.player.footContact = false;
    const weather=localTime(this.state);
    const surface=groundAt(this.player.position,this.currentInterior?.id,this.state.life.epoch,weather.rain,weather.snow);
    this.collectSound('steps');
    this.audio.footstep(this.input.isRunning,surface);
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
    if (this.state.life.tracked === 'fairground') {
      const clock=localTime(this.state);
      if (!fairgroundOpen(clock.day,clock.hour)) this.state.life.tracked=null;
    }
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
    const automatic = outside && this.timeOverride === 'auto' &&
      !['ready','active','procession'].includes(this.state.festival.phase) && this.mode !== 'finale';
    const clock = automatic ? hour : (outside && target === 1 ? 19.65 : null);
    if (this.world.lighting.setClock(clock, sky.season) && this.renderer.shadowMap.enabled)
      this.renderer.shadowMap.needsUpdate = true;
    this.world.sky.setDirection(this.world.lighting.direction);
    this.world.sky.setNight(night,!this.state.settings.reducedMotion && this.state.life.quality!=='eco' && !cloud,cloud);
    if (Math.abs(target - this.dusk) >= 0.002) {
      const rate = this.timeOverride === 'auto' ? 0.11 : 0.48;
      this.dusk += THREE.MathUtils.clamp(target - this.dusk, -dt * rate, dt * rate);
      this.applyDusk(this.dusk);
    }
    this.world.lighting.setDusk(this.dusk,outside?night:0,cloud);
    // The Bassa fog: a pale wall at 60–80 m instead of the sky, lamps lit, sounds muffled.
    const thick = outside && sky.mist >= 1 && this.state.life.epoch === 'present';
    this.world.setFogLamps(thick);
    this.world.sky.mesh.visible = !thick;
    if (thick && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerp(night > .5 ? BASSA_NIGHT : BASSA_DAY, .8);
      if (this.scene.background instanceof THREE.Color) this.scene.background.copy(this.scene.fog.color);
    }
    this.audio.setFog(thick);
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
    byId('pause-editor').textContent = withKey(this.lang === 'it' ? 'Officina del borgo' : 'Borgo workshop', 'F4', this.input.isTouch);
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
        this.quality.resetScale();
        this.applyQuality();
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
    const effective=this.quality.effectiveQuality(this.state.life.quality);
    this.world.setRenderQuality(effective);
    this.world.lighting.setQuality(effective,this.isMobile);
  }

  private onResize = (): void => {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.zoom = portraitZoom(width / height);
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
    if (document.hidden) {
      this.foBenchmark?.stop(false);
      this.audio.setWeather(false);this.audio.stopScore();
      if(this.foRide)this.endCampaignRide(false);
      if(this.foGameplay)this.stopGameplayCapture();
      this.foRecording?.stop();
    } else if(this.mode==='cinematic') {
      this.audio.startScore();this.foScore.reset();
    }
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
