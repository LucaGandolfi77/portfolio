import * as THREE from 'three';

export type Team = 'blue' | 'red';

export type AircraftId =
  | 'f22_raptor'
  | 'eurofighter'
  | 'mig21_fishbed'
  | 'sr71_blackbird'
  | 'spitfire_mk9'
  | 'p51_mustang'
  | 'mq9_reaper'
  | 'x47b_ucav'
  | 'apache_heli'
  | 'zeppelin_dirigible'
  | 'space_shuttle'
  | 'f35b_lightning'
  | 'f14_tomcat'
  | 'a10_thunderbolt'
  | 'b2_spirit'
  | 'v22_osprey'
  | 'bf109_gustav'
  | 'su57_felon'
  | 'f117_nighthawk'
  | 'mq25_stingray'
  | 'f4_phantom'
  | 'f15e_strike_eagle'
  | 'mi24_hind'
  | 'm346_master'
  | 'mb339_frecce'
  | 'aw129_mangusta'
  | 'aw101_merlin'
  | 'helios_vx9'
  | 'nyx_sr7'
  | 'atlas_hk4'
  | 'orion_c7'
  | 'valkyrie_mk2'
  | 'nova_r1'
  | 'tempest_h2'
  | 'kraken_ds9';

export type AircraftEra = 'modern' | 'vintage' | 'drone' | 'special';
export type PropulsionType = 'jet' | 'prop' | 'pusher_drone' | 'heli' | 'airship' | 'rocket';

export type MapId =
  | 'italy'
  | 'europe'
  | 'africa'
  | 'world'
  | 'japan_pacific'
  | 'arctic_fjords'
  | 'canyon'
  | 'mars'
  | 'moon'
  | 'asteroid_belt';

export type GameModeId = 'tdm' | 'air_superiority' | 'survival' | 'ace_duel' | 'solo_run' | 'arcade';
export type EraFilter = 'mixed' | 'modern' | 'vintage' | 'drone' | 'special';
export type WeatherId = 'clear' | 'sunset' | 'storm' | 'sandstorm' | 'snow' | 'fog';
export type MapSizeId = 'standard' | 'large' | 'huge' | 'colossal' | 'insane';
export type LoadoutId = 'balanced' | 'interceptor' | 'strike' | 'gunner';

export interface CampaignProgress {
  completed: string[];
  bestScores: Record<string, number>;
}

export interface DailyProgress {
  lastPlayed: string | null;
  bestScore: number;
  bestDate: string | null;
  streak: number;
}

export type AIDifficulty = 'rookie' | 'regular' | 'veteran' | 'ace';
export type AIArchetype = 'aggressor' | 'sniper' | 'evasive' | 'flanker' | 'swarm';

export interface AircraftSpec {
  id: AircraftId;
  name: string;
  shortName: string;
  era: AircraftEra;
  year: string;
  role: string;
  propulsion: PropulsionType;
  modelUrl: string;
  baseHp: number;
  minSpeed: number;
  cruiseSpeed: number;
  cornerSpeedMin: number;
  cornerSpeedMax: number;
  maxAfterburnerSpeed: number;
  agility: number;
  maxMissiles: number;
  maxFlares: number;
  cannonDamage: number;
  cannonFireInterval: number;
  cannonCoolRate: number;
  missileLockTime: number;
  missileMaxRange: number;
  stealthLockResistance: number;
  hitboxRadius: number;
  accentHex: number;
}

export interface RivalSlotConfig {
  id: string;
  callsign: string;
  team: Team;
  aircraftId: AircraftId;
  difficulty: AIDifficulty;
  archetype: AIArchetype;
  isBoss?: boolean;
}

export interface FlightInput {
  pitch: number;
  roll: number;
  yaw: number;
  afterburner: boolean;
  airbrake: boolean;
  fireCannon: boolean;
  fireMissile: boolean;
  deployFlare: boolean;
  targetTrackCam: boolean;
}

export interface UpgradeLevels {
  armor: number;
  engine: number;
  cannon: number;
  seeker: number;
}

export interface PlayerSaveData {
  credits: number;
  xp: number;
  matchesPlayed: number;
  totalKills: number;
  totalWins: number;
  bestSurvivalWave: number;
  bestArcadeScore: number;
  bestSoloTimes: Partial<Record<MapId, number>>;
  autoLevel: boolean;
  invertPitch: boolean;
  muted: boolean;
  dayNightCycle: boolean;
  selectedAircraft: AircraftId;
  selectedLoadout: LoadoutId;
  selectedMap: MapId;
  selectedMapSize: MapSizeId;
  selectedMode: GameModeId;
  selectedWeather: WeatherId;
  squadSize: 4 | 6 | 8;
  eraFilter: EraFilter;
  upgrades: UpgradeLevels;
  landings: number;
  campaign: CampaignProgress;
  daily: DailyProgress;
}

export interface PilotScoreEntry {
  id: string;
  callsign: string;
  team: Team;
  isPlayer: boolean;
  aircraftName: string;
  difficulty: AIDifficulty | 'player';
  archetype: AIArchetype | 'pilot';
  kills: number;
  assists: number;
  deaths: number;
  damage: number;
}

export interface AircraftRig {
  root: THREE.Group;
  propulsion: PropulsionType;
  fuselage: THREE.Object3D | null;
  canopy: THREE.Object3D | null;
  aileronL: THREE.Object3D | null;
  aileronR: THREE.Object3D | null;
  elevatorL: THREE.Object3D | null;
  elevatorR: THREE.Object3D | null;
  rudderMain: THREE.Object3D | null;
  rudderL: THREE.Object3D | null;
  rudderR: THREE.Object3D | null;
  propeller: THREE.Object3D | null;
  propellerR: THREE.Object3D | null;
  mainRotor: THREE.Object3D | null;
  tailRotor: THREE.Object3D | null;
  exhaust01: THREE.Object3D;
  wingtipL: THREE.Object3D;
  wingtipR: THREE.Object3D;
  cannonMuzzle: THREE.Object3D;
  hardpoints: THREE.Object3D[];
  afterburnerOuter: THREE.Mesh;
  afterburnerInner: THREE.Mesh;
  hardpointMissiles: THREE.Mesh[];
}

export interface SphereCollider {
  center: THREE.Vector3;
  radius: number;
}

export interface RepairRingState {
  id: number;
  position: THREE.Vector3;
  radius: number;
  cooldown: number;
  maxCooldown: number;
  active: boolean;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  cooldownArc: THREE.Mesh;
}

export interface CaptureZoneState {
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  control: number;
  owner: Team | 'neutral';
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  pillarMesh: THREE.Mesh;
}

export interface SoloRingState {
  index: number;
  label: string;
  position: THREE.Vector3;
  radius: number;
  passed: boolean;
  group: THREE.Group;
  torusMesh: THREE.Mesh;
  innerMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
}

export interface MapLandmarkInfo {
  id: string;
  name: string;
  x: number;
  z: number;
  modelUrl: string;
  scale: number;
  yaw?: number;
  yOffset?: number;
}
