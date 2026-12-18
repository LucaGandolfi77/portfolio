import { CARDS, CARD_MAP, type CardDef } from '../data/cards.ts';
import type { PantheonId } from '../data/pantheons.ts';
import {
  CRAFT_COST,
  FLAIR_COST,
  type CardFlair,
} from './pack-sim.ts';
import type { DailyMissionState } from './missions.ts';
import { createRng } from './rng.ts';

export const STARTER_DECK_IDS: string[] = [
  'oly_hermes',
  'oly_pan',
  'oly_medusa',
  'oly_achilles',
  'oly_athena',
  'oly_poseidon',
  'asg_huginn',
  'asg_valkyrie',
  'asg_fenrir',
  'asg_thor',
  'dua_bastet',
  'jad_wukong',
];

export const HOURGLASS_INTERVAL_MS = 12 * 60 * 60 * 1000;
export const MAX_STORED_HOURGLASS_PACKS = 2;

export interface PlayerProfile {
  ownedCounts: Record<string, number>;
  unlockedFlairs: Record<string, CardFlair[]>;
  equippedFlair: Record<string, CardFlair>;
  stardust: number;
  seals: number;
  packsAvailable: number;
  pityCounter: number;
  lastHourglassTick: number;
  decks: [string[], string[], string[]];
  activeDeckIndex: number;
  clearedStages: string[];
  dailyCompletedDates: string[];
  tutorialSeen?: boolean;
  packsOpened?: number;
  dailyMissions?: DailyMissionState;
}

export function createInitialProfile(now = Date.now()): PlayerProfile {
  const ownedCounts: Record<string, number> = {};
  for (const id of STARTER_DECK_IDS) {
    ownedCounts[id] = 1;
  }

  return {
    ownedCounts,
    unlockedFlairs: {},
    equippedFlair: {},
    stardust: 120,
    seals: 0,
    packsAvailable: 6, // 6 Free Starter Packs ready to rip immediately
    pityCounter: 0,
    lastHourglassTick: now,
    decks: [[...STARTER_DECK_IDS], [], []],
    activeDeckIndex: 0,
    clearedStages: [],
    dailyCompletedDates: [],
    tutorialSeen: false,
    packsOpened: 0,
  };
}

export function syncHourglass(profile: PlayerProfile, now = Date.now()): number {
  const elapsed = Math.max(0, now - profile.lastHourglassTick);
  const generated = Math.floor(elapsed / HOURGLASS_INTERVAL_MS);
  if (generated > 0) {
    const room = Math.max(0, MAX_STORED_HOURGLASS_PACKS - profile.packsAvailable);
    const added = Math.min(room, generated);
    profile.packsAvailable += added;
    profile.lastHourglassTick += generated * HOURGLASS_INTERVAL_MS;
    return added;
  }
  return 0;
}

export function msUntilNextHourglassPack(profile: PlayerProfile, now = Date.now()): number {
  if (profile.packsAvailable >= MAX_STORED_HOURGLASS_PACKS) return 0;
  const elapsed = Math.max(0, now - profile.lastHourglassTick);
  return Math.max(0, HOURGLASS_INTERVAL_MS - (elapsed % HOURGLASS_INTERVAL_MS));
}

export interface DeckValidationResult {
  valid: boolean;
  missingCount: number;
  errors: string[];
}

export function validateDeck(
  deckIds: string[],
  ownedCounts?: Record<string, number>
): DeckValidationResult {
  const errors: string[] = [];
  const unique = new Set(deckIds);
  if (unique.size !== deckIds.length) {
    errors.push('Deck cannot contain duplicate cards');
  }
  for (const id of deckIds) {
    if (!CARD_MAP[id]) {
      errors.push(`Unknown card: ${id}`);
    } else if (ownedCounts && (ownedCounts[id] ?? 0) < 1) {
      errors.push(`Card not owned: ${id}`);
    }
  }
  if (deckIds.length !== 12) {
    errors.push(`Deck must contain exactly 12 unique cards (currently ${deckIds.length})`);
  }

  return {
    valid: errors.length === 0 && deckIds.length === 12,
    missingCount: Math.max(0, 12 - deckIds.length),
    errors,
  };
}

export function autoBuildDeck(
  ownedCounts: Record<string, number>,
  preferredPantheon?: PantheonId,
  existingIds: string[] = []
): string[] {
  const ownedCards = CARDS.filter((c) => (ownedCounts[c.id] ?? 0) >= 1);
  const result = existingIds.filter((id) => (ownedCounts[id] ?? 0) >= 1 && CARD_MAP[id]);
  const used = new Set(result);

  // Target balanced cost curve: ~2x1, 2x2, 3x3, 3x4, 1x5, 1x6
  const candidates = [...ownedCards]
    .filter((c) => !used.has(c.id))
    .sort((a, b) => {
      const aPref = preferredPantheon && a.pantheon === preferredPantheon ? 1 : 0;
      const bPref = preferredPantheon && b.pantheon === preferredPantheon ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      const aVal = a.power / Math.max(1, a.cost);
      const bVal = b.power / Math.max(1, b.cost);
      return bVal - aVal || a.cost - b.cost;
    });

  for (const c of candidates) {
    if (result.length >= 12) break;
    result.push(c.id);
    used.add(c.id);
  }

  return result.slice(0, 12);
}

export function craftCard(profile: PlayerProfile, cardId: string): boolean {
  const card = CARD_MAP[cardId];
  if (!card) return false;
  const cost = CRAFT_COST[card.rarity];
  if (profile.stardust < cost) return false;
  if ((profile.ownedCounts[cardId] ?? 0) >= 2) return false;

  profile.stardust -= cost;
  profile.ownedCounts[cardId] = (profile.ownedCounts[cardId] ?? 0) + 1;
  return true;
}

export function unlockOrEquipFlair(
  profile: PlayerProfile,
  cardId: string,
  flair: CardFlair
): boolean {
  if ((profile.ownedCounts[cardId] ?? 0) < 1) return false;
  if (flair === 'standard') {
    profile.equippedFlair[cardId] = 'standard';
    return true;
  }
  const unlocked = profile.unlockedFlairs[cardId] ?? [];
  if (unlocked.includes(flair)) {
    profile.equippedFlair[cardId] = flair;
    return true;
  }
  const cost = FLAIR_COST[flair];
  if (profile.stardust < cost) return false;
  profile.stardust -= cost;
  profile.unlockedFlairs[cardId] = [...unlocked, flair];
  profile.equippedFlair[cardId] = flair;
  return true;
}

export function generateDraftOffers(seed: string | number): CardDef[][] {
  const rng = createRng(seed);
  const offers: CardDef[][] = [];
  const pickedPool = rng.shuffle(CARDS);

  for (let round = 0; round < 12; round++) {
    const start = (round * 3) % (CARDS.length - 3);
    const triplet = pickedPool.slice(start, start + 3);
    if (triplet.length < 3) {
      offers.push(rng.shuffle(CARDS).slice(0, 3));
    } else {
      offers.push(triplet);
    }
  }
  return offers;
}
