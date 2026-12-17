import type { BroDef, BroId, BroState } from '../game/types';

/**
 * Nib & Tock — the Cogmice of the Clockwork Wards.
 * Nib is the round, springy forge-mouse; Tock is the lanky, precise storm-rat.
 */
export const BROS: BroDef[] = [
  {
    id: 'nib', name: 'NIB', role: 'The spring-heeled forge-mouse',
    colors: {
      fur: '#b66a3c', belly: '#f1d7b0', accent: '#f28a3a', cloth: '#6d3b24',
      metal: '#e8b455', eye: '#20161a'
    },
    element: 'fire'
  },
  {
    id: 'tock', name: 'TOCK', role: 'The cool-headed storm-rat',
    colors: {
      fur: '#4f9aa8', belly: '#e7f2e9', accent: '#8fe6ef', cloth: '#274a65',
      metal: '#c9a44c', eye: '#12222a'
    },
    element: 'thunder'
  }
];

export const BRO_BY_ID = Object.fromEntries(BROS.map((b) => [b.id, b])) as Record<string, BroDef>;

export function initialBro(id: BroId): BroState {
  const base = id === 'nib'
    ? { hp: 44, power: 10, defense: 6, speed: 7 }
    : { hp: 38, power: 8, defense: 5, speed: 10 };
  return { id, level: 1, xp: 0, hp: base.hp, maxHp: base.hp, power: base.power, defense: base.defense, speed: base.speed, fainted: false };
}

/** Migrates saves written before the Twinspark rebrand (pip/pop -> nib/tock). */
export function migrateBroId(raw: unknown): BroId | null {
  if (raw === 'nib' || raw === 'tock') return raw;
  if (raw === 'pip') return 'nib';
  if (raw === 'pop') return 'tock';
  return null;
}

/** Rebuilds a valid two-cogmouse party from arbitrary/legacy save data. */
export function normalizeBros(raw: unknown): BroState[] {
  const out: BroState[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const b = item as Partial<BroState>;
      const id = migrateBroId(b.id);
      if (!id) continue;
      const base = initialBro(id);
      const maxHp = Math.max(1, Math.round(Number.isFinite(b.maxHp) ? Number(b.maxHp) : base.maxHp));
      const hp = Math.max(0, Math.min(maxHp, Math.round(Number.isFinite(b.hp) ? Number(b.hp) : maxHp)));
      out.push({
        ...base,
        ...b,
        id,
        level: Math.max(1, Math.round(Number.isFinite(b.level) ? Number(b.level) : 1)),
        xp: Math.max(0, Math.round(Number.isFinite(b.xp) ? Number(b.xp) : 0)),
        maxHp,
        hp,
        fainted: Boolean(b.fainted) || hp <= 0,
        power: Math.max(1, Math.round(Number.isFinite(b.power) ? Number(b.power) : base.power)),
        defense: Math.max(1, Math.round(Number.isFinite(b.defense) ? Number(b.defense) : base.defense)),
        speed: Math.max(1, Math.round(Number.isFinite(b.speed) ? Number(b.speed) : base.speed))
      });
    }
  }
  for (const id of ['nib', 'tock'] as const) {
    if (!out.some((b) => b.id === id)) out.push(initialBro(id));
  }
  return [out.find((b) => b.id === 'nib')!, out.find((b) => b.id === 'tock')!];
}
