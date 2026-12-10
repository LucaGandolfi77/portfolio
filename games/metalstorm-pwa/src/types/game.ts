import * as THREE from 'three';

export type Team = 'blue' | 'red';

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
  armor: number;      // 1..5 -> increases max HP
  engine: number;     // 1..5 -> increases thrust & corner agility
  cannon: number;     // 1..5 -> increases cannon cooling & damage
  seeker: number;     // 1..5 -> increases missile lock speed & range
}

export interface PlayerSaveData {
  credits: number;
  xp: number;
  matchesPlayed: number;
  totalKills: number;
  totalWins: number;
  autoLevel: boolean;
  invertPitch: boolean;
  muted: boolean;
  upgrades: UpgradeLevels;
}

export interface PilotScoreEntry {
  id: string;
  callsign: string;
  team: Team;
  isPlayer: boolean;
  kills: number;
  assists: number;
  deaths: number;
  damage: number;
}

export interface AircraftRig {
  root: THREE.Group;
  fuselage: THREE.Object3D | null;
  canopy: THREE.Object3D | null;
  aileronL: THREE.Object3D | null;
  aileronR: THREE.Object3D | null;
  elevatorL: THREE.Object3D | null;
  elevatorR: THREE.Object3D | null;
  rudderMain: THREE.Object3D | null;
  rudderL: THREE.Object3D | null;
  rudderR: THREE.Object3D | null;
  exhaust01: THREE.Object3D;
  wingtipL: THREE.Object3D;
  wingtipR: THREE.Object3D;
  cannonMuzzle: THREE.Object3D;
  hardpoints: THREE.Object3D[];
  afterburnerOuter: THREE.Mesh;
  afterburnerInner: THREE.Mesh;
  hardpointMissiles: THREE.Mesh[];
}

export interface RockArchCollider {
  center: THREE.Vector3;
  yaw: number;
  spanHalfWidth: number;
  archHeight: number;
  pillarRadius: number;
  beamThickness: number;
  /** Precomputed solid spheres along the left/right pillars and top arch beam */
  spheres: Array<{ center: THREE.Vector3; radius: number }>;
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
