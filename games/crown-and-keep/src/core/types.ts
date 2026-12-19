export type Owner = 0 | 1;
export type Age = 1 | 2 | 3;
export type ResourceType = 'food' | 'wood' | 'gold' | 'stone';
export type ResourceNodeKind = 'tree_pine' | 'tree_oak' | 'berry' | 'gold' | 'stone';
export type UnitKind = 'villager' | 'militia' | 'spearman' | 'archer' | 'scout';
export type BuildingKind =
  | 'towncenter'
  | 'house'
  | 'barracks'
  | 'archery'
  | 'stable'
  | 'lumbercamp'
  | 'miningcamp'
  | 'farm';
export type TechId = 'loom' | 'wheelbarrow' | 'doublebit' | 'forging' | 'scalemail' | 'fletching';
export type Stance = 'aggressive' | 'defensive' | 'standground';
export type UnitPhase =
  | 'idle'
  | 'move'
  | 'attack'
  | 'gather'
  | 'return'
  | 'build'
  | 'garrisoned'
  | 'dead';
export type Team = 'player' | 'ai' | 'neutral';

export interface Vec2 {
  x: number;
  z: number;
}

export type Cost = Partial<Record<ResourceType, number>>;

export interface UnitDef {
  kind: UnitKind;
  name: string;
  role: string;
  hp: number;
  attack: number;
  armor: number;
  range: number;
  speed: number;
  los: number;
  radius: number;
  pop: number;
  cost: Cost;
  trainTime: number;
  projectile: boolean;
  bonuses: Partial<Record<UnitKind | 'building', number>>;
  ageUnlock: Age;
  description: string;
}

export interface BuildingDef {
  kind: BuildingKind;
  name: string;
  size: number;
  hp: number;
  armor: number;
  cost: Cost;
  buildTime: number;
  popProvided: number;
  ageUnlock: Age;
  blocksPath: boolean;
  dropoff: ResourceType[] | 'all' | null;
  description: string;
  trains: UnitKind[];
  researches: TechId[];
  canAdvanceAge: boolean;
}

export interface TechDef {
  id: TechId;
  name: string;
  description: string;
  cost: Cost;
  researchTime: number;
  age: Age;
  building: BuildingKind[];
}

export interface ResourceNode {
  id: number;
  kind: ResourceNodeKind;
  resource: ResourceType;
  x: number;
  z: number;
  amount: number;
  maxAmount: number;
  radius: number;
  tx: number;
  tz: number;
  variant: number;
  depleted: boolean;
  reservedBy: number;
}

export type UnitTask =
  | { type: 'move'; x: number; z: number; attackMove: boolean; flowKey: number; flowUntil: number }
  | { type: 'gather'; nodeId: number }
  | { type: 'build'; buildingId: number }
  | { type: 'attack'; targetType: 'unit'; targetId: number }
  | { type: 'attack'; targetType: 'building'; targetId: number }
  | { type: 'garrison'; buildingId: number }
  | { type: 'hold'; x: number; z: number };

export interface Unit {
  id: number;
  owner: Owner;
  kind: UnitKind;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  facing: number;
  hp: number;
  maxHp: number;
  radius: number;
  task: UnitTask | null;
  phase: UnitPhase;
  path: Vec2[];
  pathIndex: number;
  pathToken: number;
  pathPending: boolean;
  pathCooldown: number;
  stance: Stance;
  attackCooldown: number;
  gatherProgress: number;
  carrying: ResourceType | null;
  carryAmount: number;
  dropoffId: number;
  buildTargetId: number;
  autoTargetId: number;
  autoTargetType: 'unit' | 'building' | null;
  animClock: number;
  lastActionAt: number;
  lastDamageAt: number;
  deathTimer: number;
  garrisonedIn: number;
  homeX: number;
  homeZ: number;
  speedMul: number;
  gatherMul: number;
  retargetTimer: number;
  flowSampleTimer: number;
}

export interface QueueItem {
  unit: UnitKind;
  progress: number;
  time: number;
}

export interface ResearchState {
  id: TechId;
  progress: number;
  time: number;
}

export interface AgeResearch {
  targetAge: Age;
  progress: number;
  time: number;
}

export interface Building {
  id: number;
  owner: Owner;
  kind: BuildingKind;
  tx: number;
  tz: number;
  x: number;
  z: number;
  size: number;
  hp: number;
  maxHp: number;
  progress: number;
  complete: boolean;
  queue: QueueItem[];
  research: ResearchState | null;
  ageResearch: AgeResearch | null;
  rallyX: number;
  rallyZ: number;
  hasRally: boolean;
  attackCooldown: number;
  lastDamageAt: number;
  buildStartedAt: number;
  farmAmount: number;
  farmMax: number;
  destroyedAt: number;
  garrison: number[];
}

export interface Projectile {
  id: number;
  owner: Owner;
  x: number;
  z: number;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  t: number;
  duration: number;
  damage: number;
  targetId: number;
  targetType: 'unit' | 'building';
  kind: 'arrow' | 'tcarrow';
  hit: boolean;
}

export interface Rubble {
  id: number;
  kind: BuildingKind;
  owner: Owner;
  x: number;
  z: number;
  size: number;
  until: number;
}

export interface PlayerEconomy {
  food: number;
  wood: number;
  gold: number;
  stone: number;
  age: Age;
  techs: Set<TechId>;
}

export interface PlayerStats {
  gathered: Record<ResourceType, number>;
  unitsTrained: number;
  unitsKilled: number;
  unitsLost: number;
  buildingsBuilt: number;
  buildingsLost: number;
  ageTimes: Partial<Record<Age, number>>;
  score: number;
}

export type FloatingKind = 'resource' | 'damage' | 'info';

export type GameEvent =
  | { type: 'sfx'; name: SfxName; x?: number; z?: number; volume?: number }
  | { type: 'fx'; fx: FxName; x: number; z: number; color?: string }
  | { type: 'popup'; text: string; x: number; z: number; kind: FloatingKind }
  | { type: 'alert'; text: string; tone: 'info' | 'warn' | 'good' }
  | { type: 'attackPing'; owner: Owner; x: number; z: number }
  | { type: 'underAttack'; owner: Owner; x: number; z: number }
  | { type: 'ageUp'; owner: Owner; age: Age }
  | { type: 'trained'; owner: Owner; kind: UnitKind }
  | { type: 'buildingPlaced'; owner: Owner; kind: BuildingKind }
  | { type: 'buildingComplete'; owner: Owner; kind: BuildingKind }
  | { type: 'gameOver'; winner: Owner; summary: MatchSummary }
  | { type: 'selectionChanged' }
  | { type: 'save'; ok: boolean };

export type SfxName =
  | 'chop'
  | 'mine'
  | 'hammer'
  | 'buildDone'
  | 'bow'
  | 'sword'
  | 'spear'
  | 'horn'
  | 'alert'
  | 'ack'
  | 'click'
  | 'ageUp'
  | 'victory'
  | 'defeat'
  | 'deposit'
  | 'placeError'
  | 'place';

export type FxName =
  | 'hit'
  | 'wood'
  | 'stone'
  | 'woosh'
  | 'death'
  | 'dust'
  | 'sparkle';

export interface MatchSummary {
  winner: Owner | null;
  duration: number;
  stats: [PlayerStats, PlayerStats];
  ages: [Age, Age];
  reason: 'conquest' | 'surrender' | 'objective' | 'timeout';
}

export interface FogSnapshot {
  state: Uint8Array;
  version: number;
}

export interface MapTile {
  blocked: boolean;
  height: number;
  terrain: number;
}

export interface SkirmishMap {
  seed: number;
  size: number;
  tiles: Uint8Array;
  heights: Float32Array;
  terrain: Uint8Array;
  nodes: ResourceNode[];
  playerStart: Vec2;
  aiStart: Vec2;
  playerTownCenter: { tx: number; tz: number };
  aiTownCenter: { tx: number; tz: number };
}

export const RESOURCE_ORDER: ResourceType[] = ['food', 'wood', 'gold', 'stone'];
export const UNIT_KINDS: UnitKind[] = ['villager', 'militia', 'spearman', 'archer', 'scout'];
export const AGES: Age[] = [1, 2, 3];
export const STANCES: Stance[] = ['aggressive', 'defensive', 'standground'];

export const AGE_NAMES: Record<Age, string> = {
  1: 'Hamlet Age',
  2: 'Banner Age',
  3: 'Keep Age',
};

export const RESOURCE_LABELS: Record<ResourceType, string> = {
  food: 'Food',
  wood: 'Wood',
  gold: 'Gold',
  stone: 'Stone',
};

export const OWNER_COLORS: Record<Owner, string> = {
  0: '#4f9cf5',
  1: '#e35d4f',
};

export const OWNER_COLORS_DARK: Record<Owner, string> = {
  0: '#173b70',
  1: '#61231f',
};

export function isOwner(value: number): value is Owner {
  return value === 0 || value === 1;
}

export function emptyStats(): PlayerStats {
  return {
    gathered: { food: 0, wood: 0, gold: 0, stone: 0 },
    unitsTrained: 0,
    unitsKilled: 0,
    unitsLost: 0,
    buildingsBuilt: 0,
    buildingsLost: 0,
    ageTimes: {},
    score: 0,
  };
}
