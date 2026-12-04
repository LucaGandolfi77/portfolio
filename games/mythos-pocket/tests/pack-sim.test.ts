import { describe, expect, it } from 'vitest';
import {
  craftCard,
  createInitialProfile,
  HOURGLASS_INTERVAL_MS,
  syncHourglass,
  unlockOrEquipFlair,
} from '../src/core/collection.ts';
import {
  CRAFT_COST,
  DUPLICATE_DUST_VALUE,
  FLAIR_COST,
  openBoosterPack,
  PITY_THRESHOLD,
} from '../src/core/pack-sim.ts';
import { CARDS } from '../src/data/cards.ts';

describe('Booster Pack Simulation & Economy', () => {
  it('always yields exactly 5 cards per pack', () => {
    const res = openBoosterPack({
      edition: 'all',
      ownedCounts: {},
      pityCounter: 0,
      seed: 42,
    });
    expect(res.pulls).toHaveLength(5);
  });

  it('respects pantheon edition filter', () => {
    const res = openBoosterPack({
      edition: 'olympus',
      ownedCounts: {},
      pityCounter: 0,
      seed: 123,
    });
    expect(res.pulls.every((p) => p.card.pantheon === 'olympus')).toBe(true);
  });

  it('guarantees at least one Mythic card on the 5th pack (pityCounter = 4)', () => {
    const res = openBoosterPack({
      edition: 'all',
      ownedCounts: {},
      pityCounter: PITY_THRESHOLD - 1,
      seed: 999,
    });
    expect(res.guaranteedMythicTriggered).toBe(true);
    expect(res.pulls.some((p) => p.card.rarity === 'mythic')).toBe(true);
    expect(res.nextPityCounter).toBe(0);
  });

  it('converts 3rd+ duplicate copies into Stardust', () => {
    const fullOwned: Record<string, number> = {};
    for (const c of CARDS) {
      fullOwned[c.id] = 2;
    }
    const res = openBoosterPack({
      edition: 'all',
      ownedCounts: fullOwned,
      pityCounter: 0,
      seed: 77,
    });
    const expectedDust = res.pulls.reduce(
      (sum, p) => sum + DUPLICATE_DUST_VALUE[p.card.rarity],
      0
    );
    expect(res.totalDustGained).toBe(expectedDust);
    expect(res.pulls.every((p) => !p.isNew && p.dustGained > 0)).toBe(true);
  });

  it('is 100% deterministic for identical seeds', () => {
    const a = openBoosterPack({ edition: 'asgard', ownedCounts: {}, pityCounter: 1, seed: 'abc' });
    const b = openBoosterPack({ edition: 'asgard', ownedCounts: {}, pityCounter: 1, seed: 'abc' });
    expect(a.pulls.map((p) => p.card.id)).toEqual(b.pulls.map((p) => p.card.id));
  });

  it('allows crafting missing cards with Stardust', () => {
    const profile = createInitialProfile(1000);
    profile.stardust = 500;
    const ok = craftCard(profile, 'oly_zeus');
    expect(ok).toBe(true);
    expect(profile.ownedCounts['oly_zeus']).toBe(1);
    expect(profile.stardust).toBe(500 - CRAFT_COST.mythic);
  });

  it('unlocks and equips cosmetic Card Flair', () => {
    const profile = createInitialProfile(1000);
    profile.stardust = 200;
    const ok = unlockOrEquipFlair(profile, 'oly_hermes', 'prismatic');
    expect(ok).toBe(true);
    expect(profile.equippedFlair['oly_hermes']).toBe('prismatic');
    expect(profile.stardust).toBe(200 - FLAIR_COST.prismatic);
  });

  it('generates Hourglass packs up to max 2 stored', () => {
    const profile = createInitialProfile(0);
    profile.packsAvailable = 0;
    const added = syncHourglass(profile, HOURGLASS_INTERVAL_MS * 3);
    expect(added).toBe(2);
    expect(profile.packsAvailable).toBe(2);
  });
});
