import * as THREE from 'three';

export type Team = 'blue' | 'red';

export type AircraftId =
  | 'f22_raptor'
  | 'eurofighter'
  | 'mig21_fishbed'
  | 'spitfire_mk9'
  | 'p51_mustang'
  | 'mq9_reaper'
  | 'x47b_ucav';

export type AircraftEra = 'modern' | 'vintage' | 'drone';
export type PropulsionType = 'jet' | 'prop' | 'pusher_drone';

export type MapId = 'italy' | 'europe' | 'canyon';
export type GameModeId = 'tdm' | 'air_superiority' | 'survival' | 'ace_duel';
export type EraFilter = 'mixed' | 'modern' | 'vintage' | 'drone';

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
  /** Multiplier on how long enemies take to lock onto this aircraft (>1 = stealthier) */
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
  pitch: number;      // -1 (nose down) to +1 (nose up)
  roll: number;       // -1 (roll left) to +1 (roll right)
  yaw: number;        // -1 (yaw left) to +1 (yaw right)
  afterburner: boolean;
  airbrake: boolean;
  fireCannon: boolean;
  fireMissile: boolean;
  deployFlare: boolean;
  targetTrackCam: boolean;
}

export interface UpgradeLevels {
  armor: number;      // 1..5
  engine: number;     // 1..5
  cannon: number;     // 1..5
  seeker: number;     // 1..5
}

export interface PlayerSaveData {
  credits: number;
  xp: number;
  matchesPlayed: number;
  totalKills: number;
  totalWins: number;
  bestSurvivalWave: number;
  autoLevel: boolean;
  invertPitch: boolean;
  muted: boolean;
  selectedAircraft: AircraftId;
  selectedMap: MapId;
  selectedMode: GameModeId;
  squadSize: 4 | 6 | 8;
  eraFilter: EraFilter;
  upgrades: UpgradeLevels;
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
  /** -1 (full Red) to +1 (full Blue), 0 = neutral */
  control: number;
  owner: Team | 'neutral';
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  pillarMesh: THREE.Mesh;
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
