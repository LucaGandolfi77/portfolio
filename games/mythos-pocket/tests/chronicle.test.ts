import { describe, expect, it } from 'vitest';
import {
  createBattleState,
  resolveTurn,
  stageCard,
} from '../src/core/battle-state.ts';
import { STARTER_DECK_IDS } from '../src/core/collection.ts';
import { setLocale } from '../src/i18n/index.ts';
import { formatChronicleEntry } from '../src/ui/chronicle.ts';

describe('battle chronicle', () => {
  it('records cards as they are revealed and localises the story', () => {
    setLocale('en');
    const state = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 7,
    });
    state.players.player.energy = 6;
    const affordable = state.players.player.hand.find((card) => card.cost <= state.players.player.energy);
    expect(affordable).toBeTruthy();
    expect(stageCard(state, 'player', affordable!.id, 0)).toBe(true);
    resolveTurn(state);

    const cardLog = state.log.find((entry) => entry.key === 'cardReveal');
    expect(cardLog).toBeTruthy();
    const rendered = formatChronicleEntry(
      cardLog!,
      state.lanes.map((lane) => lane.effectiveLocationId)
    );
    expect(rendered).toContain(affordable!.name.en);
    expect(rendered).toMatch(/You|Rival/);
  });

  it('localises the chronicle in Italian', () => {
    setLocale('it');
    const state = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 11,
    });
    const line = formatChronicleEntry(
      state.log[0],
      state.lanes.map((lane) => lane.effectiveLocationId)
    );
    expect(line).toMatch(/Turno 1/);
    setLocale('en');
  });
});
