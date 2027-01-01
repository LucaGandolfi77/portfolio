/** 0 is the player, the others are rivals. */
export type Owner = 0 | 1 | 2 | 3;
/** One entry for each possible side; those beyond the sides in play stay idle. */
export type PerSide<T> = [T, T, T, T];
export const OWNERS: readonly Owner[] = [0, 1, 2, 3];
export const perSide = <T>(make: (owner: Owner) => T): PerSide<T> => [make(0), make(1), make(2), make(3)];
export type Age = 1 | 2 | 3;
export type ResourceType = 'food' | 'wood' | 'gold' | 'stone';
export type ResourceNodeKind = 'tree_pine' | 'tree_oak' | 'tree_birch' | 'berry' | 'gold' | 'stone';
export type UnitKind = 'villager' | 'militia' | 'spearman' | 'archer' | 'scout' | 'ram';
export type BuildingKind =
  | 'towncenter'
  | 'house'
  | 'barracks'
  | 'archery'
  | 'stable'
  | 'lumbercamp'
  | 'miningcamp'
  | 'farm'
  | 'mill'
  | 'workshop'
  | 'market'
  | 'tower'
  | 'wall'
  | 'gate'
  | 'monument';
export type TechId =
  | 'loom'
  | 'wheelbarrow'
  | 'doublebit'
  | 'forging'
  | 'scalemail'
  | 'fletching'
  | 'heavyplow'
  | 'goldpan'
  | 'crane'
  | 'masonry'
  | 'bracing'
  | 'plate'
  | 'bodkin'
  | 'husbandry';
export type MapType = 'classic' | 'meadow' | 'river' | 'highland' | 'lakes' | 'forest';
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
  /** Last blow it took and where it came from: the picture shakes, and a tree falls away from the axe. */
  hitAt: number;
  hitFrom: number;
  depletedAt: number;
}

export type UnitTask =
  | { type: 'move'; x: number; z: number; attackMove: boolean; pace?: number; face?: number }
  | { type: 'gather'; nodeId: number }
  | { type: 'build'; buildingId: number }
  | { type: 'attack'; targetType: 'unit'; targetId: number }
  | { type: 'attack'; targetType: 'building'; targetId: number }
  | { type: 'garrison'; buildingId: number };

export type ActionKind = 'gather' | 'drop' | 'build' | 'attack';

export interface Unit {
  id: number;
  owner: Owner;
  kind: UnitKind;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  /** Heading in radians: forward is (sin, cos). */
  facing: number;
  prevFacing: number;
  /** Ground speed of this tick (tiles/s) and total distance walked: they drive the walking clips. */
  speed: number;
  travel: number;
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
  pathGoalX: number;
  pathGoalZ: number;
  /** Seconds without getting closer to where it is going. */
  stuck: number;
  stance: Stance;
  attackCooldown: number;
  /** Animated action in progress: the effect happens at `actHitAt`, not when it starts. */
  act: string;
  actKind: ActionKind | null;
  actAt: number;
  actHitAt: number;
  actEnd: number;
  actDone: boolean;
  actTarget: number;
  actCount: number;
  /** Place where it stands to work on `spotFor`. */
  spotX: number;
  spotZ: number;
  spotFor: number;
  carrying: ResourceType | null;
  carryAmount: number;
  buildTargetId: number;
  autoTargetId: number;
  autoTargetType: 'unit' | 'building' | null;
  lastDamageAt: number;
  hurtFrom: number;
  diedAt: number;
  deathTimer: number;
  garrisonedIn: number;
  homeX: number;
  homeZ: number;
  retargetTimer: number;
  /** Until when it is held up by paperwork, and whether it has already used its spare life. */
  slowUntil: number;
  spared: boolean;
  /** Powers: until when it is favoured by its own side's, stands still, runs away (and from where), or when it goes home. 0: not at all. */
  boonUntil: number;
  holdUntil: number;
  /** Held by sleep: a blow ends it. */
  dozes: boolean;
  fleeUntil: number;
  fleeX: number;
  fleeZ: number;
  leavesAt: number;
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
  /** Workers have started: from now on it blocks the way. */
  solid: boolean;
  doorAt: number;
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
  /** Height it leaves from, in metres. */
  height: number;
}

export interface Rubble {
  id: number;
  kind: BuildingKind;
  owner: Owner;
  x: number;
  z: number;
  size: number;
  at: number;
  until: number;
  progress: number;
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
  /** Enemy buildings brought down, by kind, and deals struck at the market. */
  razed: Partial<Record<BuildingKind, number>>;
  trades: number;
  /** Every ten seconds: soldiers, villagers, resources gathered so far. */
  history: Array<[number, number, number]>;
}

export type FloatingKind = 'resource' | 'damage' | 'info';

export type GameEvent =
  | { type: 'sfx'; name: SfxName; x?: number; z?: number; volume?: number }
  | { type: 'fx'; fx: FxName; x: number; z: number; h?: number; angle?: number }
  | { type: 'popup'; text: string; x: number; z: number; kind: FloatingKind; resource?: ResourceType }
  /** `text` is a key of the dictionary in core/i18n.ts. */
  | { type: 'alert'; text: string; tone: 'info' | 'warn' | 'good'; args?: Record<string, string | number>; x?: number; z?: number }
  /** A power has been used: `x`, `z` is where. */
  | { type: 'power'; owner: Owner; x: number; z: number }
  | { type: 'attackPing'; owner: Owner; x: number; z: number }
  | { type: 'underAttack'; owner: Owner; x: number; z: number }
  | { type: 'ageUp'; owner: Owner; age: Age }
  | { type: 'trained'; owner: Owner; kind: UnitKind }
  | { type: 'buildingPlaced'; owner: Owner; kind: BuildingKind }
  | { type: 'buildingComplete'; owner: Owner; kind: BuildingKind }
  | { type: 'gameOver'; winner: Owner; summary: MatchSummary };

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
  | 'place'
  | 'reap'
  | 'pick'
  | 'timber'
  | 'ram'
  | 'collapse'
  | 'arrowHit'
  | 'death'
  | 'horse'
  | 'coin'
  | 'bell'
  | 'power'
  | 'achievement';

export type FxName =
  | 'hit'
  | 'wood'
  | 'stone'
  | 'gold'
  | 'leaves'
  | 'wheat'
  | 'berry'
  | 'build'
  | 'smash'
  | 'timber'
  | 'collapse'
  | 'death'
  | 'dust'
  | 'sparkle'
  | 'heal'
  | 'spores';

export interface MatchSummary {
  winner: Owner | null;
  duration: number;
  /** Sides that took part. */
  sides: Owner[];
  stats: PerSide<PlayerStats>;
  ages: PerSide<Age>;
  reason: 'conquest' | 'surrender' | 'objective' | 'timeout' | 'villagers' | 'dominion' | 'cheat';
}

export interface SkirmishMap {
  type: MapType;
  seed: number;
  size: number;
  /** 0 free, 1 deposit, 2 impassable ground (water, cliff). */
  tiles: Uint8Array;
  heights: Float32Array;
  /** 0 grass, 1 lush grass, 2 dirt, 3 water, 4 ford, 5 cliff, 6 ramp. */
  terrain: Uint8Array;
  nodes: ResourceNode[];
  /** Where each side begins: the middle of its Great Hall, and its corner tile. */
  starts: Vec2[];
  halls: Array<{ tx: number; tz: number }>;
}

export const RESOURCE_ORDER: ResourceType[] = ['food', 'wood', 'gold', 'stone'];
export const UNIT_KINDS: UnitKind[] = ['villager', 'militia', 'spearman', 'archer', 'scout', 'ram'];
export const AGES: Age[] = [1, 2, 3];
export const STANCES: Stance[] = ['aggressive', 'defensive', 'standground'];

/** Blue, red, gold and violet, as on the banners. */
/** The same as 0 to 1, for rings on the ground. */
export const OWNER_LIGHT: PerSide<readonly [number, number, number]> = [[0.35, 0.65, 1], [1, 0.3, 0.2], [1, 0.72, 0.15], [0.72, 0.45, 1]];
export const OWNER_COLORS: PerSide<string> = ['#4f9cf5', '#e35d4f', '#f0b429', '#b07cf0'];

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
    razed: {},
    trades: 0,
    history: [],
  };
}
