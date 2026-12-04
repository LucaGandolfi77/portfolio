import { CARDS, type CardDef, type CardRarity } from '../data/cards.ts';
import type { PantheonId } from '../data/pantheons.ts';
import { createRng, type Rng } from './rng.ts';

export type PackEdition = PantheonId | 'all';

export interface PackPullCard {
  card: CardDef;
  isNew: boolean;
  dustGained: number;
  slotIndex: number;
}

export interface PackOpenResult {
  pulls: PackPullCard[];
  nextPityCounter: number;
  totalDustGained: number;
  guaranteedMythicTriggered: boolean;
}

export const DUPLICATE_DUST_VALUE: Record<CardRarity, number> = {
  bronze: 15,
  silver: 30,
  gold: 65,
  mythic: 150,
};

export const CRAFT_COST: Record<CardRarity, number> = {
  bronze: 40,
  silver: 90,
  gold: 200,
  mythic: 450,
};

export type CardFlair = 'standard' | 'prismatic' | 'solar' | 'void';

export const FLAIR_COST: Record<Exclude<CardFlair, 'standard'>, number> = {
  prismatic: 60,
  solar: 110,
  void: 160,
};

export const PITY_THRESHOLD = 5;

function rollRarity(slotIndex: number, rng: Rng, forceMythic: boolean): CardRarity {
  if (forceMythic) return 'mythic';
  const r = rng.next();
  if (slotIndex < 3) {
    // Slots 1-3: 75% bronze, 25% silver
    return r < 0.75 ? 'bronze' : 'silver';
  }
  if (slotIndex === 3) {
    // Slot 4: 55% silver, 38% gold, 7% mythic
    if (r < 0.55) return 'silver';
    if (r < 0.93) return 'gold';
    return 'mythic';
  }
  // Slot 5: 45% silver, 40% gold, 15% mythic
  if (r < 0.45) return 'silver';
  if (r < 0.85) return 'gold';
  return 'mythic';
}

export function openBoosterPack(params: {
  edition: PackEdition;
  ownedCounts: Record<string, number>;
  pityCounter: number;
  seed?: string | number;
}): PackOpenResult {
  const rng = createRng(params.seed ?? Date.now() + Math.random() * 1e6);
  const pool =
    params.edition === 'all'
      ? CARDS
      : CARDS.filter((c) => c.pantheon === params.edition);

  const runningCounts: Record<string, number> = { ...params.ownedCounts };
  const nextPityBefore = params.pityCounter + 1;
  const forceMythicOnSlot5 = nextPityBefore >= PITY_THRESHOLD;

  let hitMythic = false;
  let totalDustGained = 0;
  const pulls: PackPullCard[] = [];

  for (let slot = 0; slot < 5; slot++) {
    const forceMythic = slot === 4 && forceMythicOnSlot5 && !hitMythic;
    const rarity = rollRarity(slot, rng, forceMythic);
    if (rarity === 'mythic') hitMythic = true;

    let candidates = pool.filter((c) => c.rarity === rarity);
    if (candidates.length === 0) {
      candidates = CARDS.filter((c) => c.rarity === rarity);
    }
    if (candidates.length === 0) {
      candidates = pool;
    }

    const card = rng.pick(candidates);
    const prevCount = runningCounts[card.id] ?? 0;
    const isNew = prevCount === 0;
    let dustGained = 0;

    if (prevCount >= 2) {
      dustGained = DUPLICATE_DUST_VALUE[card.rarity];
      totalDustGained += dustGained;
    } else {
      runningCounts[card.id] = prevCount + 1;
    }

    pulls.push({
      card,
      isNew,
      dustGained,
      slotIndex: slot,
    });
  }

  return {
    pulls,
    nextPityCounter: hitMythic ? 0 : nextPityBefore,
    totalDustGained,
    guaranteedMythicTriggered: forceMythicOnSlot5,
  };
}
