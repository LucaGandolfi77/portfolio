import { describe, expect, it } from 'vitest';
import { planAiTurn } from '../src/core/ai.ts';
import { createBattleState, resolveTurn } from '../src/core/battle-state.ts';
import {
  autoBuildDeck,
  createInitialProfile,
  generateDraftOffers,
  STARTER_DECK_IDS,
  validateDeck,
} from '../src/core/collection.ts';
import { CAMPAIGN_STAGES } from '../src/data/campaign.ts';
import { CARDS } from '../src/data/cards.ts';

describe('Data Integrity, Deckbuilder & Full AI Match Simulation', () => {
  it('contains 60 cards (15 per pantheon) and 16 campaign stages', () => {
    expect(CARDS).toHaveLength(60);
    expect(CAMPAIGN_STAGES).toHaveLength(16);
    for (const p of ['olympus', 'asgard', 'duat', 'jade'] as const) {
      expect(CARDS.filter((c) => c.pantheon === p)).toHaveLength(15);
    }
  });

  it('validates starter deck as legal 12-card deck', () => {
    const profile = createInitialProfile(1000);
    expect(profile.packsAvailable).toBe(6);
    const check = validateDeck(STARTER_DECK_IDS, profile.ownedCounts);
    expect(check.valid).toBe(true);
  });

  it('autoBuildDeck creates a legal 12-card deck from owned cards', () => {
    const owned: Record<string, number> = {};
    for (const c of CARDS) owned[c.id] = 1;
    const built = autoBuildDeck(owned, 'duat');
    expect(built).toHaveLength(12);
    expect(validateDeck(built, owned).valid).toBe(true);
  });

  it('generates 12 triplets for Draft Arena', () => {
    const offers = generateDraftOffers('draft_seed');
    expect(offers).toHaveLength(12);
    expect(offers.every((t) => t.length === 3)).toBe(true);
  });

  it('completes a full 6-turn AI vs AI match cleanly with no errors', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: CAMPAIGN_STAGES[3].deckIds,
      seed: 'full_sim_test',
    });

    let guard = 0;
    while (st.phase !== 'finished' && guard < 10) {
      planAiTurn(st, 'oracle');
      resolveTurn(st);
      guard++;
    }

    expect(st.phase).toBe('finished');
    expect(st.result).not.toBeNull();
  });
});
