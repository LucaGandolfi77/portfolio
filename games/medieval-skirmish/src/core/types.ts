/** Shared, deliberately small data contracts for the decoupled RTS architecture. */
export type Team = 0 | 1 | 2;
export const PLAYER: Team = 0;
export const AI: Team = 1;
export const NEUTRAL: Team = 2;

export type Age = 0 | 1 | 2;
export type Resource = 'food' | 'wood' | 'gold' | 'stone';
export type UnitType = 'villager' | 'militia' | 'spearman' | 'archer' | 'scout';
export type BuildingType =
  | 'townCenter'
  | 'house'
  | 'barracks'
  | 'archeryRange'
  | 'lumberCamp'
  | 'miningCamp'
  | 'farm';
export type NodeType = 'tree' | 'berry' | 'gold' | 'stone';
export type Stance = 'aggressive' | 'defensive' | 'standGround';
export type AnimState = 'idle' | 'walk' | 'work' | 'attack' | 'death';
export type Quality = 'low' | 'medium' | 'high';
export type Sfx =
  | 'chop'
  | 'mine'
  | 'hammer'
  | 'bow'
  | 'sword'
  | 'horn'
  | 'ageUp'
  | 'select'
  | 'command'
  | 'alert'
  | 'death'
  | 'build'
  | 'deny'
  | 'train';

export interface Vec2 {
  x: number;
  z: number;
}

/** Tile grid shared by simulation, pathfinding and fog. */
export interface GridMap {
  size: number;
  /** 1 = permanent obstacle (tree, building, water, cliff). */
  blocked: Uint8Array;
  /** 0 grass, 1 dark grass, 2 dirt, 3 water. */
  terrain: Uint8Array;
  /** Smooth height in world units. */
  heights: Float32Array;
}

export interface Task {
  kind:
    | 'idle'
    | 'move'
    | 'gather'
    | 'build'
    | 'repair'
    | 'attack'
    | 'attackMove'
    | 'return'
    | 'garrison';
  targetId?: number;
  x?: number;
  z?: number;
}

export interface EntityBase {
  id: number;
  team: Team;
  kind: 'unit' | 'building' | 'resource' | 'projectile';
  type: string;
  x: number;
  z: number;
  /** Previous simulation position, used for render interpolation. */
  px: number;
  pz: number;
  facing: number;
  pfacing: number;
  hp: number;
  maxHp: number;
  radius: number;
  sight: number;
  alive: boolean;
  selected: boolean;
}

export interface UnitEntity extends EntityBase {
  kind: 'unit';
  type: UnitType;
  task: Task;
  /** Flat [x,z,x,z,...] waypoint list produced by the pathfinding worker. */
  path: number[];
  pathIndex: number;
  speed: number;
  attack: number;
  range: number;
  cooldown: number;
  cooldownLeft: number;
  carry: number;
  carryCap: number;
  carryType: Resource | null;
  homeId: number | null;
  gatherId: number | null;
  stance: Stance;
  anim: AnimState;
  animTime: number;
  buildPower: number;
  idleTime: number;
  /** Set for one tick when a task finishes, so Audio/HUD can react. */
  ack: boolean;
}

export interface TrainOrder {
  type: UnitType;
  progress: number;
  duration: number;
}

export interface BuildingEntity extends EntityBase {
  kind: 'building';
  type: BuildingType;
  footprint: number;
  /** 0..1 construction progress; 0 means foundation, 1 means complete. */
  progress: number;
  queue: TrainOrder[];
  rally: Vec2 | null;
  garrison: number[];
  cooldownLeft: number;
}

export interface ResourceEntity extends EntityBase {
  kind: 'resource';
  type: NodeType;
  amount: number;
  maxAmount: number;
  resource: Resource;
}

export interface ProjectileEntity extends EntityBase {
  kind: 'projectile';
  sourceId: number;
  targetId: number;
  targetX: number;
  targetZ: number;
  t: number;
  duration: number;
  damage: number;
  arc: number;
}

export type Entity = UnitEntity | BuildingEntity | ResourceEntity | ProjectileEntity;
export type Unit = UnitEntity;
export type Building = BuildingEntity;
export type ResourceNode = ResourceEntity;

export interface PlayerState {
  team: Team;
  resources: Record<Resource, number>;
  gathered: Record<Resource, number>;
  age: Age;
  pop: number;
  popCap: number;
  score: number;
  kills: number;
  losses: number;
  feudalAt: number | null;
  castleAt: number | null;
  /** Buildings whose research is currently in progress. */
  researching: string | null;
  researchProgress: number;
  defeated: boolean;
}

export type Command =
  | { type: 'move'; x: number; z: number }
  | { type: 'attackMove'; x: number; z: number }
  | { type: 'gather'; targetId: number }
  | { type: 'build'; targetId: number }
  | { type: 'repair'; targetId: number }
  | { type: 'attack'; targetId: number }
  | { type: 'stance'; stance: Stance }
  | { type: 'stop' }
  | { type: 'garrison'; buildingId: number }
  | { type: 'ungarrison'; buildingId: number }
  | { type: 'train'; buildingId: number; unit: UnitType }
  | { type: 'research'; tech: TechId }
  | { type: 'advanceAge' }
  | { type: 'place'; building: BuildingType; x: number; z: number }
  | { type: 'rally'; buildingId: number; x: number; z: number }
  | { type: 'surrender' };

export type TechId =
  | 'loom'
  | 'doubleBitAxe'
  | 'forging'
  | 'scaleMail'
  | 'wheelbarrow'
  | 'ballistics';

export interface GameEventMap {
  select: { ids: number[]; team: Team };
  command: { ids: number[]; command: Command };
  sfx: { sfx: Sfx; team?: Team };
  ping: { x: number; z: number; team: Team };
  ageUp: { team: Team; age: Age };
  buildComplete: { id: number; team: Team };
  destroyed: { id: number; team: Team };
  gather: { id: number; resource: Resource; amount: number };
  gameOver: { winner: Team };
  toast: { text: string };
}

export type GameEventName = keyof GameEventMap;

export interface SaveData {
  version: number;
  tick: number;
  time: number;
  seed: number;
  players: PlayerState[];
  entities: Entity[];
  nextId: number;
  visible: number[];
  explored: number[];
  /** Researched upgrades per team (Set is serialized as an array). */
  techs?: TechId[][];
  /** Garrisoned unit payloads keyed by the id stored in Building.garrison. */
  garrison?: Record<string, { type: UnitType; hp: number; maxHp: number }>;
}

export interface MatchSummary {
  winner: Team;
  duration: number;
  players: PlayerState[];
}
