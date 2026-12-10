export type TeamId = 0 | 1; // 0 = Player (Blue), 1 = AI (Red)

export type AgeId = 1 | 2 | 3; // 1 = Dark Age, 2 = Feudal Age, 3 = Castle Age

export type ResourceType = 'food' | 'wood' | 'gold' | 'stone';

export type ResourceNodeKind = 'pine_tree' | 'oak_tree' | 'berry_bush' | 'gold_mine' | 'stone_quarry' | 'farm_plot';

export type UnitType = 'villager' | 'militia' | 'spearman' | 'archer' | 'scout';

export type UnitStance = 'aggressive' | 'defensive' | 'stand_ground';

export type UnitState =
  | 'idle'
  | 'moving'
  | 'attack_moving'
  | 'gathering'
  | 'returning'
  | 'building'
  | 'attacking'
  | 'garrisoned'
  | 'dead';

export type BuildingType =
  | 'town_center'
  | 'house'
  | 'barracks'
  | 'archery_range'
  | 'lumber_camp'
  | 'mining_camp'
  | 'farm';

export type TechId =
  | 'feudal_age'
  | 'castle_age'
  | 'loom'
  | 'double_bit_axe'
  | 'gold_mining'
  | 'forging'
  | 'fletching'
  | 'scale_mail';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type FogState = 0 | 1 | 2; // 0 = Unexplored, 1 = Shrouded, 2 = Visible

export interface ResourceCost {
  food?: number;
  wood?: number;
  gold?: number;
  stone?: number;
}

export interface ResourceBank {
  food: number;
  wood: number;
  gold: number;
  stone: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface UnitDefinition {
  type: UnitType;
  namesByAge: [string, string, string];
  minAge: AgeId;
  trainedAt: BuildingType;
  cost: ResourceCost;
  trainTime: number; // seconds
  maxHp: number;
  attack: number;
  meleeArmor: number;
  pierceArmor: number;
  range: number; // tiles (<= 1.1 is melee)
  attackCooldown: number; // seconds
  moveSpeed: number; // tiles per second
  lineOfSight: number; // tiles
  radius: number; // collision radius in tiles
  popCost: number;
  isRanged: boolean;
  accuracy: number; // 0..1
  bonusVs: Partial<Record<UnitType | 'building', number>>;
  icon: string;
  description: string;
}

export interface BuildingDefinition {
  type: BuildingType;
  name: string;
  minAge: AgeId;
  category: 'economy' | 'military';
  cost: ResourceCost;
  buildTime: number; // seconds for 1 villager
  maxHp: number;
  footprint: number; // NxN tiles
  lineOfSight: number;
  popProvided: number;
  dropOffFor: ResourceType[];
  garrisonCapacity: number;
  canAttack: boolean;
  attackDamage: number;
  attackRange: number;
  trains: UnitType[];
  researches: TechId[];
  icon: string;
  description: string;
}

export interface TechDefinition {
  id: TechId;
  name: string;
  minAge: AgeId;
  researchedAt: BuildingType;
  cost: ResourceCost;
  researchTime: number;
  requiredBuildings?: { count: number; minAge: AgeId };
  icon: string;
  description: string;
}

export interface ProductionItem {
  kind: 'unit' | 'tech';
  id: UnitType | TechId;
  remainingTime: number;
  totalTime: number;
}

export interface UnitEntity {
  id: number;
  team: TeamId;
  type: UnitType;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  facing: number;
  prevFacing: number;
  hp: number;
  maxHp: number;
  state: UnitState;
  stance: UnitStance;
  animTime: number;
  // Movement & Pathfinding
  path: Vec2[];
  pathIndex: number;
  pathPending: boolean;
  moveTarget: Vec2 | null;
  leashOrigin: Vec2 | null;
  stuckTimer: number;
  // Combat
  targetEntityId: number | null;
  targetIsBuilding: boolean;
  attackTimer: number;
  // Gathering & Building
  resourceNodeId: number | null;
  lastResourceType: ResourceType | null;
  carryType: ResourceType | null;
  carryAmount: number;
  gatherTimer: number;
  dropOffBuildingId: number | null;
  buildTargetId: number | null;
  garrisonBuildingId: number | null;
  // Visual flash
  hitFlash: number;
}

export interface BuildingEntity {
  id: number;
  team: TeamId;
  type: BuildingType;
  tileX: number;
  tileZ: number;
  x: number; // center world X
  z: number; // center world Z
  footprint: number;
  hp: number;
  maxHp: number;
  buildProgress: number; // 0..1
  complete: boolean;
  rallyPoint: Vec2;
  queue: ProductionItem[];
  garrisonedUnitIds: number[];
  attackTimer: number;
  hitFlash: number;
  destroyedTimer: number; // >0 while showing rubble
  lastSeenByPlayer: boolean;
  // For farm food reserve
  farmFoodRemaining: number;
}

export interface ResourceNode {
  id: number;
  kind: ResourceNodeKind;
  resourceType: ResourceType;
  tileX: number;
  tileZ: number;
  x: number;
  z: number;
  amount: number;
  maxAmount: number;
  scale: number;
  rotation: number;
  depleted: boolean;
}

export interface ProjectileEntity {
  id: number;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetId: number;
  targetIsBuilding: boolean;
  damage: number;
  progress: number; // 0..1
  duration: number;
  arcHeight: number;
  willHit: boolean;
  active: boolean;
}

export interface PlayerStats {
  resourcesGathered: ResourceBank;
  unitsTrained: number;
  unitsKilled: number;
  unitsLost: number;
  buildingsConstructed: number;
  buildingsDestroyed: number;
  feudalTime: number | null;
  castleTime: number | null;
}

export interface PlayerState {
  team: TeamId;
  age: AgeId;
  resources: ResourceBank;
  popCurrent: number;
  popCap: number;
  researchedTechs: TechId[];
  stats: PlayerStats;
}

export type SimEvent =
  | { type: 'sfx'; sound: SfxName; x?: number; z?: number; team?: TeamId }
  | { type: 'vfx_ring'; kind: 'move' | 'attack' | 'gather' | 'rally'; x: number; z: number }
  | { type: 'vfx_burst'; kind: 'hit' | 'wood' | 'gold' | 'stone' | 'blood' | 'build' | 'destroy'; x: number; z: number }
  | { type: 'floating_text'; text: string; color: string; x: number; z: number }
  | { type: 'attack_ping'; x: number; z: number; team: TeamId }
  | { type: 'age_up'; team: TeamId; age: AgeId }
  | { type: 'alert'; message: string; tone: 'info' | 'warn' | 'danger' | 'gold' }
  | { type: 'haptic'; pattern: 'light' | 'build' | 'alert' | 'fanfare' }
  | { type: 'match_end'; winner: TeamId; reason: string };

export type SfxName =
  | 'chop'
  | 'mine'
  | 'hammer'
  | 'bow'
  | 'sword'
  | 'age_up'
  | 'under_attack'
  | 'ack_villager'
  | 'ack_military'
  | 'ui_click'
  | 'build_complete'
  | 'error'
  | 'unit_death';

export interface MapData {
  width: number;
  height: number;
  heights: Float32Array;
  biomes: Uint8Array; // 0 grass, 1 meadow, 2 dirt/path, 3 rocky
  seed: number;
}

export interface SerializedGameState {
  version: number;
  savedAt: number;
  simTime: number;
  nextEntityId: number;
  mapSeed: number;
  players: [PlayerState, PlayerState];
  units: UnitEntity[];
  buildings: BuildingEntity[];
  resources: ResourceNode[];
  fogExplored: number[]; // compressed or raw Uint8Array values for player 0
}
