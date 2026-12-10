// Virtual currency and basic upgrades, kept in localStorage.
import { SHIP_CLASSES } from './data.ts';
import type { ShipClass, ShipClassId } from './data.ts';

export const SAVE_KEY = 'scia-di-fuoco:save:v1';
export const MAX_LEVEL = 5;
export const UPGRADES = ['hull', 'guns', 'engine', 'missiles', 'flares'] as const;
export type UpgradeId = (typeof UPGRADES)[number];

export interface Save {
  coins: number;
  upgrades: Record<UpgradeId, number>;
  matches: number;
  wins: number;
  ship: ShipClassId;
  sound: boolean;
  haptics: boolean;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function emptySave(): Save {
  return { coins: 0, upgrades: { hull: 0, guns: 0, engine: 0, missiles: 0, flares: 0 }, matches: 0, wins: 0, ship: 'destroyer', sound: true, haptics: true };
}

function whole(v: unknown, max = 1e9): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
}

export function loadSave(store: KeyValueStore | null): Save {
  const save = emptySave();
  try {
    const raw = JSON.parse(store?.getItem(SAVE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return save;
    save.coins = whole(raw.coins);
    save.matches = whole(raw.matches);
    save.wins = whole(raw.wins);
    for (const id of UPGRADES) save.upgrades[id] = whole(raw.upgrades?.[id], MAX_LEVEL);
    if (raw.ship === 'frigate' || raw.ship === 'destroyer') save.ship = raw.ship;
    save.sound = raw.sound !== false;
    save.haptics = raw.haptics !== false;
  } catch {
    // a broken save starts fresh
  }
  return save;
}

export function storeSave(store: KeyValueStore | null, save: Save): void {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // private mode or full storage: progress just is not kept
  }
}

export function upgradeCost(level: number): number {
  return 250 * (level + 1);
}

export function buyUpgrade(save: Save, id: UpgradeId): boolean {
  const level = save.upgrades[id];
  const cost = upgradeCost(level);
  if (level >= MAX_LEVEL || save.coins < cost) return false;
  save.coins -= cost;
  save.upgrades[id] = level + 1;
  return true;
}

export function upgradedClass(classId: ShipClassId, upgrades: Record<UpgradeId, number>): ShipClass {
  const base = SHIP_CLASSES[classId];
  return {
    ...base,
    hp: Math.round(base.hp * (1 + 0.08 * upgrades.hull)),
    gunDamage: Math.round(base.gunDamage * (1 + 0.07 * upgrades.guns)),
    maxSpeed: base.maxSpeed * (1 + 0.04 * upgrades.engine),
    accel: base.accel * (1 + 0.06 * upgrades.engine),
    missileReload: base.missileReload * (1 - 0.06 * upgrades.missiles),
    flareReload: base.flareReload * (1 - 0.07 * upgrades.flares),
  };
}

export interface MatchResult {
  won: boolean;
  draw: boolean;
  damage: number;
  sunk: number;       // enemy ships sunk by the player
}

export function rewardFor(r: MatchResult): number {
  return Math.round(50 + r.damage * 0.12 + r.sunk * 120 + (r.won ? 300 : r.draw ? 120 : 0));
}

export function applyResult(save: Save, r: MatchResult): number {
  const coins = rewardFor(r);
  save.coins += coins;
  save.matches++;
  if (r.won) save.wins++;
  return coins;
}
