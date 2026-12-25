import { describe, expect, it } from 'vitest';
import { nextAspect } from '../src/data/aspects';
import {
  RESIST_MULT,
  SIGIL_BREAK_MULT,
  WEAK_MULT,
  aubeGain,
  computeDamage,
  heroDamage,
  heroMaxHp,
  specialCooldown,
  upgradeDamageMult,
} from '../src/game/combat';

describe('combattimento — luci, sigilli e potenziamenti', () => {
  it('applica il moltiplicatore di debolezza e resistenza senza sigillo', () => {
    const weak = computeDamage(20, 'flamme', 'flamme', false);
    expect(weak.weak).toBe(true);
    expect(weak.amount).toBe(Math.round(20 * WEAK_MULT));
    const neutral = computeDamage(20, 'flamme', 'verite', false);
    expect(neutral.weak).toBe(false);
    expect(neutral.amount).toBe(20);
  });

  it('rompe il sigillo solo con la luce giusta, altrimenti resiste', () => {
    const wrong = computeDamage(20, 'verite', 'flamme', true);
    expect(wrong.brokeSigil).toBe(false);
    expect(wrong.resisted).toBe(true);
    expect(wrong.amount).toBe(Math.max(1, Math.round(20 * RESIST_MULT)));
    const right = computeDamage(20, 'verite', 'verite', true);
    expect(right.brokeSigil).toBe(true);
    expect(right.weak).toBe(true);
    expect(right.amount).toBe(Math.round(20 * SIGIL_BREAK_MULT));
  });

  it('scala i potenziamenti di forza, vita, Aube e preghiera', () => {
    expect(upgradeDamageMult(0)).toBe(1);
    expect(upgradeDamageMult(2)).toBeCloseTo(1.3);
    expect(heroDamage(20, 2)).toBe(26);
    expect(heroMaxHp(100, 3)).toBe(175);
    expect(aubeGain(10, 2)).toBe(13);
    expect(specialCooldown(8, 0)).toBe(8);
    expect(specialCooldown(8, 1)).toBeLessThan(8);
    expect(specialCooldown(8, 3)).toBeGreaterThanOrEqual(1.2);
  });

  it('cicla le tre luci in ordine circolare', () => {
    expect(nextAspect('flamme')).toBe('verite');
    expect(nextAspect('verite')).toBe('misericorde');
    expect(nextAspect('misericorde')).toBe('flamme');
    expect(nextAspect('flamme', -1)).toBe('misericorde');
  });
});
