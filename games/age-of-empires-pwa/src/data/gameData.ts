import {
  AgeId,
  BuildingDefinition,
  BuildingType,
  ResourceBank,
  ResourceCost,
  TechDefinition,
  TechId,
  UnitDefinition,
  UnitType
} from '../types/rts';

export const MAP_SIZE = 64;
export const MAX_POP_CAP = 100;
export const SIM_TICK_HZ = 20;
export const SIM_DT = 1 / SIM_TICK_HZ;
export const VILLAGER_CARRY_CAPACITY = 10;

export const AGE_NAMES: Record<AgeId, string> = {
  1: 'Dark Age',
  2: 'Feudal Age',
  3: 'Castle Age'
};

export const TEAM_COLORS: Record<0 | 1, number> = {
  0: 0x2563eb, // Royal Blue (Player)
  1: 0xdc2626  // Crimson Red (AI)
};

export const INITIAL_RESOURCES: ResourceBank = {
  food: 220,
  wood: 200,
  gold: 100,
  stone: 100
};

export const UNIT_DEFS: Record<UnitType, UnitDefinition> = {
  villager: {
    type: 'villager',
    namesByAge: ['Villager', 'Villager', 'Villager'],
    minAge: 1,
    trainedAt: 'town_center',
    cost: { food: 50 },
    trainTime: 12,
    maxHp: 30,
    attack: 3,
    meleeArmor: 0,
    pierceArmor: 0,
    range: 0.9,
    attackCooldown: 1.8,
    moveSpeed: 2.35,
    lineOfSight: 6,
    radius: 0.34,
    popCost: 1,
    isRanged: false,
    accuracy: 1,
    bonusVs: {},
    icon: '🪓',
    description: 'Gathers resources, constructs & repairs buildings.'
  },
  militia: {
    type: 'militia',
    namesByAge: ['Militia', 'Man-at-Arms', 'Longswordsman'],
    minAge: 1,
    trainedAt: 'barracks',
    cost: { food: 60, gold: 20 },
    trainTime: 13,
    maxHp: 50,
    attack: 6,
    meleeArmor: 1,
    pierceArmor: 1,
    range: 0.95,
    attackCooldown: 1.5,
    moveSpeed: 2.5,
    lineOfSight: 6.5,
    radius: 0.36,
    popCost: 1,
    isRanged: false,
    accuracy: 1,
    bonusVs: { building: 3, spearman: 3 },
    icon: '⚔️',
    description: 'Balanced melee infantry. Strong vs Buildings & Spearmen.'
  },
  spearman: {
    type: 'spearman',
    namesByAge: ['Spearman', 'Spearman', 'Pikeman'],
    minAge: 2,
    trainedAt: 'barracks',
    cost: { food: 35, wood: 25 },
    trainTime: 11,
    maxHp: 52,
    attack: 5,
    meleeArmor: 0,
    pierceArmor: 0,
    range: 1.15,
    attackCooldown: 1.7,
    moveSpeed: 2.65,
    lineOfSight: 6.5,
    radius: 0.36,
    popCost: 1,
    isRanged: false,
    accuracy: 1,
    bonusVs: { scout: 14 },
    icon: '🔱',
    description: 'Anti-cavalry polearm infantry. Massive bonus vs Cavalry.'
  },
  archer: {
    type: 'archer',
    namesByAge: ['Archer', 'Archer', 'Crossbowman'],
    minAge: 2,
    trainedAt: 'archery_range',
    cost: { wood: 25, gold: 45 },
    trainTime: 14,
    maxHp: 36,
    attack: 5,
    meleeArmor: 0,
    pierceArmor: 0,
    range: 6.0,
    attackCooldown: 1.85,
    moveSpeed: 2.45,
    lineOfSight: 8.0,
    radius: 0.34,
    popCost: 1,
    isRanged: true,
    accuracy: 0.85,
    bonusVs: { militia: 3, spearman: 4 },
    icon: '🏹',
    description: 'Ranged bowman. Strong vs Infantry, vulnerable to Cavalry.'
  },
  scout: {
    type: 'scout',
    namesByAge: ['Scout Cavalry', 'Light Cavalry', 'Knight'],
    minAge: 1,
    trainedAt: 'barracks',
    cost: { food: 80, gold: 30 },
    trainTime: 16,
    maxHp: 75,
    attack: 8,
    meleeArmor: 1,
    pierceArmor: 2,
    range: 1.05,
    attackCooldown: 1.45,
    moveSpeed: 3.85,
    lineOfSight: 9.0,
    radius: 0.44,
    popCost: 1,
    isRanged: false,
    accuracy: 1,
    bonusVs: { archer: 6, villager: 5 },
    icon: '🐎',
    description: 'Fast mounted raider. Crushes Archers & Villagers; weak vs Spearmen.'
  }
};

export const BUILDING_DEFS: Record<BuildingType, BuildingDefinition> = {
  town_center: {
    type: 'town_center',
    name: 'Town Center',
    minAge: 1,
    category: 'economy',
    cost: { wood: 275, stone: 100 },
    buildTime: 45,
    maxHp: 1400,
    footprint: 4,
    lineOfSight: 10,
    popProvided: 5,
    dropOffFor: ['food', 'wood', 'gold', 'stone'],
    garrisonCapacity: 10,
    canAttack: true,
    attackDamage: 7,
    attackRange: 7.5,
    trains: ['villager'],
    researches: ['loom', 'feudal_age', 'castle_age'],
    icon: '🏰',
    description: 'Heart of your empire. Trains Villagers, advances Ages, and fires arrows when garrisoned.'
  },
  house: {
    type: 'house',
    name: 'House',
    minAge: 1,
    category: 'economy',
    cost: { wood: 25 },
    buildTime: 10,
    maxHp: 350,
    footprint: 2,
    lineOfSight: 4.5,
    popProvided: 5,
    dropOffFor: [],
    garrisonCapacity: 0,
    canAttack: false,
    attackDamage: 0,
    attackRange: 0,
    trains: [],
    researches: [],
    icon: '🏠',
    description: 'Provides +5 Population Cap.'
  },
  lumber_camp: {
    type: 'lumber_camp',
    name: 'Lumber Camp',
    minAge: 1,
    category: 'economy',
    cost: { wood: 100 },
    buildTime: 15,
    maxHp: 450,
    footprint: 2,
    lineOfSight: 5,
    popProvided: 0,
    dropOffFor: ['wood'],
    garrisonCapacity: 0,
    canAttack: false,
    attackDamage: 0,
    attackRange: 0,
    trains: [],
    researches: ['double_bit_axe'],
    icon: '🪵',
    description: 'Wood drop-off point. Researches wood-chopping upgrades.'
  },
  mining_camp: {
    type: 'mining_camp',
    name: 'Mining Camp',
    minAge: 1,
    category: 'economy',
    cost: { wood: 100 },
    buildTime: 15,
    maxHp: 450,
    footprint: 2,
    lineOfSight: 5,
    popProvided: 0,
    dropOffFor: ['gold', 'stone'],
    garrisonCapacity: 0,
    canAttack: false,
    attackDamage: 0,
    attackRange: 0,
    trains: [],
    researches: ['gold_mining'],
    icon: '⛏️',
    description: 'Gold & Stone drop-off point. Researches mining upgrades.'
  },
  farm: {
    type: 'farm',
    name: 'Farm',
    minAge: 1,
    category: 'economy',
    cost: { wood: 60 },
    buildTime: 10,
    maxHp: 220,
    footprint: 2,
    lineOfSight: 3,
    popProvided: 0,
    dropOffFor: [],
    garrisonCapacity: 0,
    canAttack: false,
    attackDamage: 0,
    attackRange: 0,
    trains: [],
    researches: [],
    icon: '🌾',
    description: 'Provides 250 Food harvested safely near your Town Center.'
  },
  barracks: {
    type: 'barracks',
    name: 'Barracks',
    minAge: 1,
    category: 'military',
    cost: { wood: 175 },
    buildTime: 22,
    maxHp: 800,
    footprint: 3,
    lineOfSight: 6,
    popProvided: 0,
    dropOffFor: [],
    garrisonCapacity: 0,
    canAttack: false,
    attackDamage: 0,
    attackRange: 0,
    trains: ['militia', 'spearman', 'scout'],
    researches: ['forging', 'scale_mail'],
    icon: '🛡️',
    description: 'Trains Infantry & Cavalry. Researches melee weapon & armor upgrades.'
  },
  archery_range: {
    type: 'archery_range',
    name: 'Archery Range',
    minAge: 2,
    category: 'military',
    cost: { wood: 175 },
    buildTime: 22,
    maxHp: 750,
    footprint: 3,
    lineOfSight: 6.5,
    popProvided: 0,
    dropOffFor: [],
    garrisonCapacity: 0,
    canAttack: false,
    attackDamage: 0,
    attackRange: 0,
    trains: ['archer'],
    researches: ['fletching'],
    icon: '🎯',
    description: 'Trains Archers & Crossbowmen. Researches Fletching.'
  }
};

export const TECH_DEFS: Record<TechId, TechDefinition> = {
  loom: {
    id: 'loom',
    name: 'Loom',
    minAge: 1,
    researchedAt: 'town_center',
    cost: { gold: 50 },
    researchTime: 12,
    icon: '🧵',
    description: 'Villagers gain +15 HP and +1/+1 Armor.'
  },
  feudal_age: {
    id: 'feudal_age',
    name: 'Feudal Age',
    minAge: 1,
    researchedAt: 'town_center',
    cost: { food: 400 },
    researchTime: 28,
    requiredBuildings: { count: 2, minAge: 1 },
    icon: '🏛️',
    description: 'Advance to Feudal Age. Unlocks Archery Range, Spearmen, Man-at-Arms, and Feudal Techs.'
  },
  castle_age: {
    id: 'castle_age',
    name: 'Castle Age',
    minAge: 2,
    researchedAt: 'town_center',
    cost: { food: 650, gold: 200 },
    researchTime: 35,
    requiredBuildings: { count: 2, minAge: 1 },
    icon: '👑',
    description: 'Advance to Castle Age. Upgrades army to Longswordsmen, Pikemen, Crossbowmen & Knights.'
  },
  double_bit_axe: {
    id: 'double_bit_axe',
    name: 'Double-Bit Axe',
    minAge: 2,
    researchedAt: 'lumber_camp',
    cost: { food: 100, wood: 50 },
    researchTime: 16,
    icon: '🪓',
    description: 'Villagers chop Wood 25% faster.'
  },
  gold_mining: {
    id: 'gold_mining',
    name: 'Gold Mining',
    minAge: 2,
    researchedAt: 'mining_camp',
    cost: { food: 100, wood: 75 },
    researchTime: 16,
    icon: '🪙',
    description: 'Villagers mine Gold & Stone 25% faster.'
  },
  forging: {
    id: 'forging',
    name: 'Forging',
    minAge: 2,
    researchedAt: 'barracks',
    cost: { food: 150 },
    researchTime: 18,
    icon: '🔥',
    description: '+2 Attack for all Infantry & Cavalry.'
  },
  fletching: {
    id: 'fletching',
    name: 'Fletching',
    minAge: 2,
    researchedAt: 'archery_range',
    cost: { food: 100, gold: 50 },
    researchTime: 18,
    icon: '🏹',
    description: '+1 Attack and +1 Range for Archers & Town Center.'
  },
  scale_mail: {
    id: 'scale_mail',
    name: 'Scale Mail Armor',
    minAge: 3,
    researchedAt: 'barracks',
    cost: { food: 150, gold: 100 },
    researchTime: 22,
    icon: '🛡️',
    description: '+2 Melee & Pierce Armor for all Infantry & Cavalry.'
  }
};

export function canAfford(bank: ResourceBank, cost: ResourceCost): boolean {
  if (cost.food && bank.food < cost.food) return false;
  if (cost.wood && bank.wood < cost.wood) return false;
  if (cost.gold && bank.gold < cost.gold) return false;
  if (cost.stone && bank.stone < cost.stone) return false;
  return true;
}

export function deductCost(bank: ResourceBank, cost: ResourceCost): void {
  if (cost.food) bank.food -= cost.food;
  if (cost.wood) bank.wood -= cost.wood;
  if (cost.gold) bank.gold -= cost.gold;
  if (cost.stone) bank.stone -= cost.stone;
}

export function refundCost(bank: ResourceBank, cost: ResourceCost): void {
  if (cost.food) bank.food += cost.food;
  if (cost.wood) bank.wood += cost.wood;
  if (cost.gold) bank.gold += cost.gold;
  if (cost.stone) bank.stone += cost.stone;
}

export function formatCost(cost: ResourceCost): string {
  const parts: string[] = [];
  if (cost.food) parts.push(`${cost.food}F`);
  if (cost.wood) parts.push(`${cost.wood}W`);
  if (cost.gold) parts.push(`${cost.gold}G`);
  if (cost.stone) parts.push(`${cost.stone}S`);
  return parts.join(' ');
}

export function getEffectiveUnitStats(
  type: UnitType,
  age: AgeId,
  techs: TechId[]
): {
  name: string;
  maxHp: number;
  attack: number;
  meleeArmor: number;
  pierceArmor: number;
  range: number;
} {
  const def = UNIT_DEFS[type];
  let maxHp = def.maxHp;
  let attack = def.attack;
  let meleeArmor = def.meleeArmor;
  let pierceArmor = def.pierceArmor;
  let range = def.range;

  // Age upgrades (Feudal / Castle automatic unit tier bump for clear progression)
  if (type === 'militia') {
    if (age >= 2) {
      maxHp += 15;
      attack += 2;
    }
    if (age >= 3) {
      maxHp += 20;
      attack += 3;
      meleeArmor += 1;
    }
  } else if (type === 'spearman' && age >= 3) {
    maxHp += 18;
    attack += 2;
  } else if (type === 'archer' && age >= 3) {
    maxHp += 10;
    attack += 2;
    range += 0.6;
  } else if (type === 'scout') {
    if (age >= 2) {
      maxHp += 15;
      attack += 2;
    }
    if (age >= 3) {
      maxHp += 45; // Knight!
      attack += 4;
      meleeArmor += 2;
      pierceArmor += 1;
    }
  }

  // Tech bonuses
  if (type === 'villager' && techs.includes('loom')) {
    maxHp += 15;
    meleeArmor += 1;
    pierceArmor += 1;
  }
  if ((type === 'militia' || type === 'spearman' || type === 'scout') && techs.includes('forging')) {
    attack += 2;
  }
  if ((type === 'militia' || type === 'spearman' || type === 'scout') && techs.includes('scale_mail')) {
    meleeArmor += 2;
    pierceArmor += 2;
  }
  if (type === 'archer' && techs.includes('fletching')) {
    attack += 1;
    range += 1.0;
  }

  return {
    name: def.namesByAge[age - 1],
    maxHp,
    attack,
    meleeArmor,
    pierceArmor,
    range
  };
}
