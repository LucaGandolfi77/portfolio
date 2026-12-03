export type FactionId =
  | 'covenant'
  | 'void_choir'
  | 'scrap_horde'
  | 'chronos'
  | 'seraphim'
  | 'corsairs';

export type ArmorClass =
  | 'InfantryLight'
  | 'InfantryHeavy'
  | 'Commander'
  | 'VehicleLight'
  | 'VehicleHeavyBuilding';

export type WeaponType =
  | 'Kinetic'
  | 'Plasma'
  | 'AntiArmor'
  | 'FlamerMorale'
  | 'Melee';

export type CoverType = 'none' | 'light' | 'heavy' | 'negative';

export type Stance = 'hold' | 'ranged' | 'assault';

export type UnitDomain = 'ground' | 'air';

export type ResourceType = 'requisition' | 'power' | 'soul' | 'faith';

export type VictoryCondition = 'annihilate' | 'take_hold' | 'assassinate';

export type MatchMode = 'skirmish' | 'last_stand' | 'stronghold';

export type AIDifficulty = 'scout' | 'veteran' | 'warlord' | 'aether_lord';

export type WeaponUpgradeId = 'none' | 'flamer' | 'plasma' | 'railgun';

export type WargearSlotId =
  | 'helm'
  | 'pauldrons'
  | 'banner'
  | 'relic_blade'
  | 'heavy_cannon'
  | 'jump_pack'
  | 'aegis_shield'
  | 'servo_skull';

export interface ArmyPaintScheme {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  trim: string;
  emissive: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  type: WeaponType;
  damage: number;
  moraleDamage: number;
  range: number;
  cooldown: number;
  splashRadius?: number;
  canTargetAir: boolean;
  canTargetGround: boolean;
  socketMesh?: string;
}

export interface UnitTemplate {
  id: string;
  faction: FactionId;
  name: string;
  role: string;
  domain: UnitDomain;
  armorClass: ArmorClass;
  maxHp: number;
  maxMorale: number;
  speed: number;
  squadSize: number;
  maxSquadSize: number;
  reqCost: number;
  pwrCost: number;
  soulCost?: number;
  reinforceReq: number;
  reinforceTime: number;
  buildTime: number;
  tierRequired: 1 | 2 | 3;
  relicRequired?: boolean;
  populationCap: number;
  isHero?: boolean;
  isVehicle?: boolean;
  isApex?: boolean;
  canCapture?: boolean;
  canSyncKill?: boolean;
  sightRange: number;
  weapon: WeaponDef;
  upgradeOptions?: WeaponUpgradeId[];
  modelPath: string;
}

export interface BuildingTemplate {
  id: string;
  faction: FactionId;
  name: string;
  role: 'hq' | 'barracks' | 'foundry' | 'generator' | 'turret' | 'relic_altar';
  maxHp: number;
  reqCost: number;
  pwrCost: number;
  buildTime: number;
  tierRequired: 1 | 2 | 3;
  radius: number;
  sightRange: number;
  powerIncome?: number;
  produces?: string[];
  weapon?: WeaponDef;
  modelPath: string;
}

export interface BiomeMapDef {
  id: string;
  name: string;
  subtitle: string;
  skyColor: string;
  fogColor: string;
  groundPrimary: string;
  groundSecondary: string;
  accentColor: string;
  width: number;
  height: number;
  strategicPoints: { x: number; z: number; isCritical?: boolean; isRelic?: boolean }[];
  coverZones: { x: number; z: number; radius: number; type: CoverType }[];
  elevationHills?: { x: number; z: number; radius: number; height: number }[];
  spawns: { x: number; z: number }[];
}
