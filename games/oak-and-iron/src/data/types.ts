export type Owner = 0 | 1;
export type ResourceKind = 'food' | 'wood' | 'gold' | 'stone';
export type UnitKind = 'villager' | 'militia' | 'archer' | 'spearman' | 'scout';
export type BuildingKind = 'towncenter' | 'house' | 'barracks' | 'archery' | 'lumbercamp' | 'miningcamp' | 'farm' | 'wall';
export type NodeKind = 'tree' | 'berry' | 'gold' | 'stone';
export type Age = 1 | 2 | 3;
export type Stance = 'aggressive' | 'defensive' | 'stand';
export type ArmorClass = 'villager' | 'infantry' | 'ranged' | 'cavalry' | 'building';

export interface Resources { food: number; wood: number; gold: number; stone: number; }

export interface MatchStats {
  gathered: Resources;
  unitsTrained: number;
  unitsLost: number;
  kills: number;
  buildingsBuilt: number;
  buildingsLost: number;
  ageTimes: Array<number | null>;
}

export interface PlayerState {
  owner: Owner;
  resources: Resources;
  age: Age;
  researching: { id: string; label: string; time: number; total: number } | null;
  techs: string[];
  stats: MatchStats;
}

export interface Unit {
  id: number;
  owner: Owner;
  kind: UnitKind;
  x: number; z: number;
  px: number; pz: number;
  angle: number;
  hp: number; maxHp: number;
  state: 'idle' | 'move' | 'gather' | 'return' | 'build' | 'attack' | 'dead';
  stateT: number;
  path: Array<{ x: number; z: number }>;
  pathIndex: number;
  pathPending: boolean;
  pathToken: number;
  targetId: number | null;
  targetKind: 'unit' | 'building' | 'node' | 'point' | null;
  goalX: number;
  goalZ: number;
  nodeId: number | null;
  buildId: number | null;
  carry: number;
  carryKind: ResourceKind | null;
  attackCd: number;
  stance: Stance;
  attackMove: boolean;
  garrisoned: boolean;
  homeBuilding: number | null;
  anim: number;
  deadT: number;
}

export interface Building {
  id: number;
  owner: Owner;
  kind: BuildingKind;
  tx: number; tz: number;
  x: number; z: number;
  w: number; h: number;
  hp: number; maxHp: number;
  progress: number;
  built: boolean;
  queue: Array<{ type: 'unit' | 'age' | 'tech'; id: string; time: number; total: number }>;
  rally: { x: number; z: number } | null;
  garrison: number;
  attackCd: number;
  anim: number;
  farmFood: number;
}

export interface ResourceNode {
  id: number;
  kind: NodeKind;
  tx: number; tz: number;
  x: number; z: number;
  amount: number;
  maxAmount: number;
  variant: number;
  rot: number;
  dead: boolean;
}

export interface Projectile {
  id: number;
  owner: Owner;
  sx: number; sz: number;
  tx: number; tz: number;
  x: number; z: number;
  t: number;
  speed: number;
  dmg: number;
  targetId: number | null;
}

export interface FogState {
  visible: Uint8Array;
  explored: Uint8Array;
  dirty: boolean;
}

export type SimEvent =
  | { type: 'hit'; x: number; z: number; owner: Owner; target: 'unit' | 'building' }
  | { type: 'ranged'; x: number; z: number; owner: Owner }
  | { type: 'death'; x: number; z: number; owner: Owner; kind: UnitKind | BuildingKind }
  | { type: 'build'; x: number; z: number; owner: Owner }
  | { type: 'deposit'; x: number; z: number; owner: Owner; resource: ResourceKind; amount: number }
  | { type: 'chop'; x: number; z: number; owner: Owner; node: NodeKind }
  | { type: 'age'; owner: Owner; age: Age }
  | { type: 'underAttack'; owner: Owner; x: number; z: number }
  | { type: 'train'; owner: Owner; unit: UnitKind }
  | { type: 'command'; owner: Owner; kind: string }
  | { type: 'victory'; owner: Owner };

export type Command =
  | { type: 'move'; unitIds: number[]; x: number; z: number; attackMove?: boolean }
  | { type: 'gather'; unitIds: number[]; nodeId: number }
  | { type: 'build'; unitIds: number[]; kind: BuildingKind; tx: number; tz: number }
  | { type: 'repair'; unitIds: number[]; buildingId: number }
  | { type: 'attack'; unitIds: number[]; targetId: number }
  | { type: 'train'; buildingId: number; item: 'unit' | 'age' | 'tech'; id: string }
  | { type: 'cancelTrain'; buildingId: number; index: number }
  | { type: 'rally'; buildingId: number; x: number; z: number }
  | { type: 'stance'; unitIds: number[]; stance: Stance }
  | { type: 'garrison'; unitIds: number[]; buildingId: number }
  | { type: 'ungarrison'; buildingId: number }
  | { type: 'stop'; unitIds: number[] };
