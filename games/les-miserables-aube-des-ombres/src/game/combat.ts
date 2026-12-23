import type { AspectId } from '../data/types';

/** Moltiplicatori delle tre luci contro i demoni della Misère. */
export const WEAK_MULT = 1.75;
export const RESIST_MULT = 0.35;
export const SIGIL_BREAK_MULT = 1.6;

export interface DamageResult {
  amount: number;
  weak: boolean;
  brokeSigil: boolean;
  resisted: boolean;
}

export function computeDamage(
  base: number,
  weakness: AspectId,
  aspect: AspectId,
  sigilActive: boolean,
  globalMult = 1,
): DamageResult {
  const safeBase = Math.max(1, base) * Math.max(0.1, globalMult);
  if (sigilActive) {
    if (aspect === weakness) {
      return {
        amount: Math.max(1, Math.round(safeBase * SIGIL_BREAK_MULT)),
        weak: true,
        brokeSigil: true,
        resisted: false,
      };
    }
    return {
      amount: Math.max(1, Math.round(safeBase * RESIST_MULT)),
      weak: false,
      brokeSigil: false,
      resisted: true,
    };
  }
  const weak = aspect === weakness;
  return {
    amount: Math.max(1, Math.round(safeBase * (weak ? WEAK_MULT : 1))),
    weak,
    brokeSigil: false,
    resisted: false,
  };
}

export function heroMaxHp(baseHp: number, vitalityLevel: number): number {
  return baseHp + 25 * Math.max(0, vitalityLevel);
}

export function heroDamage(baseDamage: number, forceLevel: number): number {
  return Math.round(baseDamage * (1 + 0.15 * Math.max(0, forceLevel)));
}

export function aubeGain(base: number, aubeLevel: number): number {
  return Math.round(base * (1 + 0.15 * Math.max(0, aubeLevel)));
}

export function specialCooldown(base: number, priereLevel: number): number {
  return Math.max(1.2, base * (1 - 0.15 * Math.min(3, Math.max(0, priereLevel))));
}

/** Moltiplicatore di danno scelto dal livello dell'Atelier. */
export function upgradeDamageMult(level: number): number {
  return 1 + 0.15 * Math.max(0, level);
}
