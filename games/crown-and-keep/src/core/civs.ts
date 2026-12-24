/**
 * The peoples of the realm. Each one has a gift that changes how it is played, a weakness and a monument with a power of its own.
 * The Azure Crown has neither gifts nor weaknesses: the campaign and older saves are played with it.
 */
import type { ResourceType, UnitKind } from './types';

export const CIV_IDS = ['crown', 'elves', 'dwarves', 'orcs', 'fungi', 'salso', 'fidenza', 'cats', 'geese', 'nonne', 'anolini', 'bureau', 'rome', 'vikings', 'danse', 'automata', 'parma', 'umarells', 'snails', 'emus'] as const;
export type CivId = (typeof CIV_IDS)[number];
export type CivChoice = CivId | 'random';
/** `folk`: other species; `history`: out of a chronicle, or its margins; `local`: our own hills; `silly`: not to be taken seriously. */
export type CivGroup = 'folk' | 'history' | 'local' | 'silly';

export interface CivRules {
  /** Multipliers; 1 when absent. */
  soldierHp?: number;
  villagerHp?: number;
  attack?: number;
  villagerAttack?: number;
  /** Pace on foot; villagers feel half of it, or every trade would hang on it. */
  walk?: number;
  ride?: number;
  gather?: Partial<Record<ResourceType, number>>;
  soldierCost?: number;
  trainTime?: number;
  buildCost?: number;
  buildTime?: number;
  buildingHp?: number;
  techCost?: number;
  farm?: number;
  /** Added. */
  armor?: number;
  archerRange?: number;
  houseRoom?: number;

  /** Arrows of its archers never miss. */
  trueShot?: boolean;
  /** Extra strength of the badly wounded: 0.6 is +60% near death. */
  rage?: number;
  /** Share of the price that comes back when a soldier falls. */
  sprout?: number;
  /** Chance of getting up again, once, after a deadly blow. */
  spareLife?: number;
  /** Extra strength for every comrade within three tiles, up to six of them. */
  flock?: number;
  /** Hit points a second near one's own buildings, away from blows. */
  bath?: number;
  /** Gold a second for every finished house. */
  houseGold?: number;
  /** Gold a second from the hall. */
  hallGold?: number;
  /** Soldiers cost food in place of gold. */
  noGold?: boolean;
  /** Seconds during which whoever is struck walks and strikes slowly. */
  paperwork?: number;
  /** Share of every arrow stopped by the shields of soldiers on foot who have two comrades beside them. */
  testudo?: number;
  /** Share of the price of whoever they fell, or of the buildings they raze, carried home. */
  plunder?: number;
  /** Chance that a fallen enemy soldier gets up on their side. */
  recruit?: number;
  /** Faster work, building and training for every Age after the first: 0.1 is 10% each. */
  clockwork?: number;
  /** Extra strength, and share of the blows warded off, near one's own buildings. */
  homeland?: number;
  /** Faster building for every other villager looking on within four tiles, up to five. */
  onlookers?: number;
  /** Share of the blows stopped by soldiers who are down to less than half their strength. */
  shell?: number;
  /** Chance that a blow or an arrow misses its soldiers. */
  dodge?: number;
}

/** What the monument does once it stands. */
export interface MonumentPower {
  attack?: number;
  armor?: number;
  trainTime?: number;
  room?: number;
  spareLife?: number;
  /** Share of every blow that is warded off. */
  ward?: number;
  yields?: Partial<Record<ResourceType, number>>;
  /** Hit points a second, for everybody away from blows, or only within `reach` tiles. */
  heal?: number;
  /** Enemies within `reach` tiles walk at this share of their pace. */
  mire?: number;
  reach?: number;
  /** Multiplies everything that is gathered. */
  labour?: number;
  /** Multiplies the pace of soldiers. */
  pace?: number;
  recruit?: number;
  dodge?: number;
  homeland?: number;
  /** Every so many seconds all training leaps forward by five. */
  chime?: number;
  /** Multiplies the price of buildings. */
  buildCost?: number;
  /** Multiplies the pace of research. */
  study?: number;
}

export interface CivDef {
  id: CivId;
  group: CivGroup;
  /** Skin and hair of its people; absent: the usual human range. */
  skin?: number;
  hair?: number;
  /** Size of the characters: across and in height. */
  build: readonly [wide: number, tall: number];
  /** What its own head and hats replace on the common bodies: nothing, the hats, also hair and beard, the whole head. */
  strip: 0 | 1 | 2 | 3;
  /** Fur comes in several colours. */
  coats?: boolean;
  /** Multiplies the colour of walls, timber and thatch. */
  tone: readonly [r: number, g: number, b: number];
  /** Difficulty of play, 1 to 3. */
  craft: 1 | 2 | 3;
  rules: CivRules;
  monument: MonumentPower;
  /** Soldiers the computer trains more often. */
  favours: Partial<Record<UnitKind, number>>;
}

const civ = (id: CivId, group: CivGroup, craft: 1 | 2 | 3, look: Pick<CivDef, 'build' | 'strip' | 'tone'> & Partial<Pick<CivDef, 'skin' | 'hair' | 'coats'>>, rules: CivRules, monument: MonumentPower, favours: CivDef['favours'] = {}): CivDef => ({ id, group, craft, ...look, rules, monument, favours });

export const CIVS: Record<CivId, CivDef> = {
  crown: civ('crown', 'folk', 1, { build: [1, 1], tone: [1, 1, 1], strip: 0 }, {}, { attack: 1 }),
  elves: civ('elves', 'folk', 2, { build: [0.92, 1.06], tone: [0.86, 1.08, 0.92], strip: 2, hair: 0xe3c878 }, { trueShot: true, archerRange: 1, walk: 1.08, gather: { wood: 1.15 }, soldierHp: 0.86, buildingHp: 0.85 }, { yields: { wood: 1 } }, { archer: 2.2 }),
  dwarves: civ('dwarves', 'folk', 1, { build: [1.16, 0.84], tone: [0.78, 0.8, 0.86], strip: 0, hair: 0xb5562a }, { armor: 1, soldierHp: 1.1, gather: { gold: 1.3, stone: 1.3 }, buildingHp: 1.2, walk: 0.92, ride: 0.95 }, { armor: 1 }, { militia: 1.6 }),
  orcs: civ('orcs', 'folk', 2, { build: [1.14, 1.05], tone: [0.86, 0.62, 0.5], strip: 3, skin: 0x7f9a4a }, { rage: 0.6, soldierHp: 1.06, gather: { food: 0.92 }, buildingHp: 0.85, techCost: 1.25 }, { trainTime: 0.65 }, { militia: 1.7 }),
  fungi: civ('fungi', 'folk', 2, { build: [1.06, 0.95], tone: [1.02, 0.86, 1.08], strip: 3, skin: 0xeadfc6 }, { sprout: 0.4, houseRoom: 3, farm: 1.2, walk: 0.93, ride: 0.95 }, { room: 15 }, { spearman: 1.4 }),
  salso: civ('salso', 'local', 1, { build: [1, 1], tone: [1.14, 1.08, 0.92], strip: 1 }, { bath: 3, hallGold: 0.5, soldierHp: 1.1, walk: 0.95, attack: 0.97 }, { heal: 1 }),
  fidenza: civ('fidenza', 'local', 1, { build: [1, 1], tone: [1.12, 0.9, 0.74], strip: 1 }, { walk: 1.06, houseGold: 0.03, trainTime: 1.12 }, { ward: 0.08 }, { spearman: 1.3 }),
  cats: civ('cats', 'silly', 2, { build: [0.98, 0.97], tone: [1.16, 0.94, 0.76], strip: 3, coats: true }, { spareLife: 0.33, walk: 1.05, gather: { food: 0.92, wood: 0.92, gold: 0.92, stone: 0.92 } }, { spareLife: 0.55 }, { scout: 1.5 }),
  geese: civ('geese', 'silly', 3, { build: [1, 0.96], tone: [1.12, 1.12, 1.06], strip: 3, skin: 0xf6f3ea }, { flock: 0.05, soldierCost: 0.9, trainTime: 0.86, soldierHp: 0.8 }, { yields: { gold: 0.9 } }, { militia: 1.4 }),
  nonne: civ('nonne', 'silly', 2, { build: [1.1, 0.9], tone: [1.14, 0.92, 0.98], strip: 2, hair: 0xd9d9dc }, { villagerAttack: 2.6, villagerHp: 1.7, soldierHp: 1.05, farm: 1.4, gather: { food: 1.12 }, walk: 0.95, ride: 0.95 }, { yields: { food: 1.6 } }),
  anolini: civ('anolini', 'silly', 1, { build: [1.1, 0.9], tone: [1.2, 1.08, 0.72], strip: 3, skin: 0xf0cf83 }, { noGold: true, soldierCost: 0.92, soldierHp: 1.13, attack: 0.97, farm: 1.2, gather: { gold: 0.85 } }, { heal: 2.5, reach: 14 }, { archer: 1.3 }),
  bureau: civ('bureau', 'silly', 3, { build: [1.02, 1], tone: [0.92, 0.95, 1.02], strip: 2 }, { paperwork: 3, techCost: 0.7, trainTime: 1.1, buildTime: 1.15 }, { mire: 0.6, reach: 13 }),
  rome: civ('rome', 'history', 1, { build: [1.02, 0.99], tone: [1.14, 0.98, 0.86], strip: 1 }, { testudo: 0.5, armor: 1, buildTime: 0.9, soldierCost: 1.1 }, { labour: 1.1 }, { militia: 1.5, spearman: 1.3 }),
  vikings: civ('vikings', 'history', 2, { build: [1.07, 1.04], tone: [0.9, 0.84, 0.78], strip: 1, hair: 0xc48a4a }, { plunder: 0.35, attack: 1.05, farm: 0.85, buildingHp: 0.9 }, { pace: 1.12 }, { militia: 1.7 }),
  danse: civ('danse', 'history', 3, { build: [0.92, 1.02], tone: [0.8, 0.8, 0.88], strip: 3, skin: 0xe9e2cc }, { recruit: 0.22, soldierHp: 0.92 }, { recruit: 0.4 }, { spearman: 1.5 }),
  automata: civ('automata', 'history', 2, { build: [1.04, 0.98], tone: [1.1, 0.98, 0.8], strip: 3, skin: 0xc48f45 }, { clockwork: 0.12, gather: { food: 0.94, wood: 0.94 }, walk: 0.96 }, { chime: 30 }, { archer: 1.3 }),
  parma: civ('parma', 'local', 1, { build: [1, 1], tone: [1.2, 0.96, 0.9], strip: 1 }, { homeland: 0.18, farm: 1.2, attack: 0.96 }, { homeland: 0.3 }, { scout: 1.3 }),
  umarells: civ('umarells', 'local', 2, { build: [1.06, 0.94], tone: [1.06, 1, 0.84], strip: 2, hair: 0xe4e2dc }, { onlookers: 0.12, buildCost: 0.92, houseRoom: 1, walk: 0.95, attack: 0.97 }, { buildCost: 0.75 }, {}),
  snails: civ('snails', 'history', 2, { build: [1.06, 0.96], tone: [1.12, 1.04, 0.84], strip: 3, skin: 0xd2b588 }, { shell: 0.45, buildingHp: 1.1, walk: 0.88, ride: 0.94 }, { study: 1.6 }, { spearman: 1.4 }),
  emus: civ('emus', 'history', 2, { build: [0.98, 1.05], tone: [1.12, 0.86, 0.66], strip: 3, skin: 0x7a6552 }, { dodge: 0.2, walk: 1.08, buildingHp: 0.85, soldierHp: 0.94 }, { dodge: 0.3 }, { militia: 1.3, scout: 1.3 }),
};

export const CIV_GROUPS: readonly CivGroup[] = ['folk', 'history', 'local', 'silly'];

export function parseCiv(value: unknown): CivId {
  return CIV_IDS.includes(value as CivId) ? (value as CivId) : 'crown';
}

export function parseCivChoice(value: unknown, usual: CivChoice): CivChoice {
  return value === 'random' || CIV_IDS.includes(value as CivId) ? (value as CivChoice) : usual;
}
