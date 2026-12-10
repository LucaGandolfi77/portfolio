import type { Age, ArmorClass, BuildingKind, NodeKind, ResourceKind, Resources, UnitKind } from './types';

export const MAP_SIZE = 64;
export const FIXED_DT = 1 / 15;
export const MAX_UNITS = 220;
export const FOG_UPDATE_EVERY = 0.25;
export const GATHER_CARRY = 10;
export const TRAIN_QUEUE_MAX = 5;
export const POP_BASE = 5;

export const START_RESOURCES: Resources = { food: 260, wood: 260, gold: 120, stone: 120 };

export interface UnitDef {
  name: string;
  icon: string;
  hp: number;
  speed: number;
  dmg: number;
  range: number;
  cooldown: number;
  radius: number;
  pop: number;
  cost: Partial<Resources>;
  trainTime: number;
  armor: ArmorClass;
  ranged?: boolean;
  gather?: number;
  build?: number;
  age: Age;
  from: BuildingKind[];
  desc: string;
}

export const UNIT_DEFS: Record<UnitKind, UnitDef> = {
  villager: {
    name: 'Contadino', icon: '🧑‍🌾', hp: 40, speed: 2.4, dmg: 3, range: 0.9, cooldown: 1.5,
    radius: 0.26, pop: 1, cost: { food: 50 }, trainTime: 11, armor: 'villager',
    gather: 0.9, build: 9, age: 1, from: ['towncenter'],
    desc: 'Raccoglie, costruisce e ripara. Debole in battaglia.'
  },
  militia: {
    name: 'Miliziano', icon: '⚔️', hp: 70, speed: 2.5, dmg: 8, range: 1.0, cooldown: 1.05,
    radius: 0.3, pop: 1, cost: { food: 60, gold: 20 }, trainTime: 15, armor: 'infantry',
    age: 1, from: ['barracks'],
    desc: 'Fanteria bilanciata. Forte contro edifici e lance.'
  },
  spearman: {
    name: 'Lanciere', icon: '🔱', hp: 65, speed: 2.4, dmg: 7, range: 1.15, cooldown: 1.15,
    radius: 0.3, pop: 1, cost: { food: 35, wood: 25 }, trainTime: 13, armor: 'infantry',
    age: 2, from: ['barracks'],
    desc: 'Brutale contro la cavalleria.'
  },
  archer: {
    name: 'Arciere', icon: '🏹', hp: 45, speed: 2.3, dmg: 6, range: 6, cooldown: 1.5,
    radius: 0.28, pop: 1, cost: { wood: 25, gold: 45 }, trainTime: 16, armor: 'ranged', ranged: true,
    age: 2, from: ['archery'],
    desc: 'Tira frecce in arco. Forte contro la fanteria, fragile in mischia.'
  },
  scout: {
    name: 'Esploratore a cavallo', icon: '🐎', hp: 95, speed: 3.6, dmg: 9, range: 1.0, cooldown: 1.15,
    radius: 0.34, pop: 1, cost: { food: 80 }, trainTime: 17, armor: 'cavalry',
    age: 2, from: ['barracks'],
    desc: 'Cavalleria rapida. Forte contro arcieri e contadini.'
  }
};

export interface BuildingDef {
  name: string;
  icon: string;
  w: number;
  h: number;
  hp: number;
  cost: Partial<Resources>;
  buildTime: number;
  pop: number;
  age: Age;
  workers: number;
  drop?: ResourceKind[];
  trains?: UnitKind[];
  desc: string;
}

export const BUILDING_DEFS: Record<BuildingKind, BuildingDef> = {
  towncenter: {
    name: 'Centro del Villaggio', icon: '🏰', w: 4, h: 4, hp: 1400, cost: {}, buildTime: 0, pop: 10, age: 1, workers: 4,
    drop: ['food', 'wood', 'gold', 'stone'], trains: ['villager'],
    desc: 'Cuore della radura: allena contadini, ricerca le età. Spara se presidiato.'
  },
  house: {
    name: 'Casa', icon: '🏠', w: 2, h: 2, hp: 220, cost: { wood: 30 }, buildTime: 8, pop: 5, age: 1, workers: 2,
    desc: 'Aumenta il limite di popolazione di 5.'
  },
  barracks: {
    name: 'Caserma', icon: '🛡️', w: 3, h: 3, hp: 520, cost: { wood: 120 }, buildTime: 15, pop: 0, age: 1, workers: 3,
    trains: ['militia'],
    desc: 'Allena fanteria. Sblocca lancieri e cavalleria in Età Feudale.'
  },
  archery: {
    name: 'Campo di Tiro', icon: '🏹', w: 3, h: 3, hp: 420, cost: { wood: 100 }, buildTime: 15, pop: 0, age: 2, workers: 3,
    trains: ['archer'],
    desc: 'Allena arcieri. Richiede l\'Età Feudale.'
  },
  lumbercamp: {
    name: 'Campo di Legna', icon: '🪓', w: 2, h: 2, hp: 200, cost: { wood: 50 }, buildTime: 8, pop: 0, age: 1, workers: 2,
    drop: ['wood'],
    desc: 'Punto di raccolta per la legna.'
  },
  miningcamp: {
    name: 'Campo Minerario', icon: '⛏️', w: 2, h: 2, hp: 200, cost: { wood: 60 }, buildTime: 8, pop: 0, age: 1, workers: 2,
    drop: ['gold', 'stone'],
    desc: 'Punto di raccolta per oro e pietra.'
  },
  farm: {
    name: 'Fattoria', icon: '🌾', w: 2, h: 2, hp: 130, cost: { wood: 60 }, buildTime: 6, pop: 0, age: 1, workers: 2,
    drop: [],
    desc: 'Fonte di cibo rinnovabile: i contadini vi lavorano.'
  },
  wall: {
    name: 'Palizzata', icon: '🧱', w: 1, h: 1, hp: 160, cost: { wood: 8 }, buildTime: 3, pop: 0, age: 1, workers: 1,
    desc: 'Muro economico per rallentare gli assalti.'
  }
};

export const AGE_DEFS: Array<{ age: Age; name: string; short: string; cost: Partial<Resources>; time: number; requires: string; hint: string }> = [
  { age: 1, name: 'Dark Age', short: 'DARK AGE', cost: {}, time: 0, requires: '', hint: '' },
  { age: 2, name: 'Feudal Age', short: 'FEUDAL AGE', cost: { food: 400 }, time: 22, requires: '2 edifici', hint: '2 edifici qualsiasi' },
  { age: 3, name: 'Castle Age', short: 'CASTLE AGE', cost: { food: 650, gold: 200 }, time: 30, requires: 'Caserma + Campo di Tiro', hint: 'Caserma + Campo di Tiro' }
];

export interface TechDef {
  id: string;
  name: string;
  icon: string;
  cost: Partial<Resources>;
  time: number;
  age: Age;
  desc: string;
}

export const TECH_DEFS: TechDef[] = [
  { id: 'loom', name: 'Telaio', icon: '🧵', cost: { gold: 50 }, time: 10, age: 1, desc: '+15 vita ai contadini' },
  { id: 'doubleaxe', name: 'Ascia Doppia', icon: '🪓', cost: { food: 50, wood: 50 }, time: 12, age: 2, desc: '+20% legna raccolta' },
  { id: 'forging', name: 'Forgiatura', icon: '🔥', cost: { food: 100 }, time: 12, age: 2, desc: '+1 danno in mischia' },
  { id: 'scalemails', name: 'Corazza a Scaglie', icon: '🥋', cost: { food: 100, gold: 50 }, time: 14, age: 2, desc: '+1 armatura a fanteria e cavalleria' },
  { id: 'fletching', name: 'Impennaggio', icon: '🪶', cost: { food: 60, gold: 40 }, time: 12, age: 3, desc: '+1 danno agli arcieri' },
  { id: 'husbandry', name: 'Allevamento', icon: '🐎', cost: { food: 80 }, time: 12, age: 3, desc: '+10% velocità alle unità' }
];

export const COUNTERS: Record<UnitKind, Partial<Record<ArmorClass, number>>> = {
  villager: { building: 0.5 },
  militia: { infantry: 1.3, ranged: 1.05, building: 2.0, villager: 1.2, cavalry: 0.9 },
  spearman: { cavalry: 3.0, infantry: 0.9, building: 1.2, ranged: 1.1 },
  archer: { infantry: 1.5, villager: 1.4, cavalry: 0.7, building: 0.6, ranged: 1.0 },
  scout: { ranged: 2.0, villager: 1.6, infantry: 0.8, building: 0.5, cavalry: 1.0 }
};

export const NODE_DEFS: Record<NodeKind, { amount: number; resource: ResourceKind; gather: number; label: string; icon: string }> = {
  tree: { amount: 100, resource: 'wood', gather: 1.0, label: 'Albero', icon: '🌲' },
  berry: { amount: 140, resource: 'food', gather: 0.9, label: 'Bacche', icon: '🫐' },
  gold: { amount: 170, resource: 'gold', gather: 0.75, label: 'Oro', icon: '🪙' },
  stone: { amount: 190, resource: 'stone', gather: 0.7, label: 'Pietra', icon: '🪨' }
};

export const RESOURCE_LABEL: Record<ResourceKind, string> = { food: 'Cibo', wood: 'Legna', gold: 'Oro', stone: 'Pietra' };
export const RESOURCE_ICON: Record<ResourceKind, string> = { food: '🍖', wood: '🪵', gold: '🪙', stone: '🪨' };

export function costText(cost: Partial<Resources>): string {
  return (Object.keys(cost) as ResourceKind[])
    .map((k) => `${RESOURCE_ICON[k]}${cost[k]}`)
    .join(' ');
}

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return (Object.keys(cost) as ResourceKind[]).every((k) => resources[k] >= (cost[k] ?? 0));
}

export function payCost(resources: Resources, cost: Partial<Resources>): void {
  for (const k of Object.keys(cost) as ResourceKind[]) resources[k] -= cost[k] ?? 0;
}
