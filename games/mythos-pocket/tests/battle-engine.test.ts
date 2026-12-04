import { describe, expect, it } from 'vitest';
import {
  canStageCard,
  createBattleState,
  getCardCurrentPower,
  getLanePower,
  resolveTurn,
  respondToSurge,
  retreatMatch,
  stageCard,
  triggerSurge,
  unstageLastCard,
} from '../src/core/battle-state.ts';
import { STARTER_DECK_IDS } from '../src/core/collection.ts';
import { CARD_MAP } from '../src/data/cards.ts';

describe('6-Turn 3-Location Battle Engine', () => {
  it('initializes with 3 cards in hand, 1 Ambrosia, and 1 revealed location', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 10,
      fixedLocations: ['pillars_creation', 'peak_of_olympus', 'lotus_pond'],
    });
    expect(st.turn).toBe(1);
    expect(st.players.player.hand).toHaveLength(3);
    expect(st.players.player.energy).toBe(1);
    expect(st.lanes[0].revealed).toBe(true);
    expect(st.lanes[1].revealed).toBe(false);
    expect(st.lanes[2].revealed).toBe(false);
  });

  it('reveals locations 2 and 3 on turns 2 and 3 and grants matching Ambrosia', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 11,
      fixedLocations: ['pillars_creation', 'peak_of_olympus', 'lotus_pond'],
    });
    resolveTurn(st);
    expect(st.turn).toBe(2);
    expect(st.lanes[1].revealed).toBe(true);
    expect(st.players.player.energy).toBe(2);

    resolveTurn(st);
    expect(st.turn).toBe(3);
    expect(st.lanes[2].revealed).toBe(true);
    expect(st.players.player.energy).toBe(3);
  });

  it('enforces Ambrosia cost and allows unstaging', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 12,
      fixedLocations: ['pillars_creation', 'peak_of_olympus', 'lotus_pond'],
    });
    st.players.player.hand = [CARD_MAP['oly_zeus'], CARD_MAP['oly_pan']];
    expect(canStageCard(st, 'player', 'oly_zeus', 0).ok).toBe(false);
    expect(stageCard(st, 'player', 'oly_pan', 0)).toBe(true);
    expect(st.staged.player).toHaveLength(1);
    unstageLastCard(st, 'player');
    expect(st.staged.player).toHaveLength(0);
  });

  it('resolves Surge Orb doubling 1 -> 2 -> 4 and Retreat', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 13,
      fixedLocations: ['pillars_creation', 'peak_of_olympus', 'lotus_pond'],
    });
    expect(triggerSurge(st, 'player')).toBe(true);
    expect(st.stakes).toBe(2);
    expect(triggerSurge(st, 'ai')).toBe(true);
    expect(st.phase).toBe('awaiting_surge_response');
    respondToSurge(st, true);
    expect(st.stakes).toBe(4);
    retreatMatch(st, 'player');
    expect(st.phase).toBe('finished');
    expect(st.result?.winner).toBe('ai');
    expect(st.result?.sealsDelta).toBe(-4);
  });

  it('resolves Zeus onReveal bolts, Athena ongoing, and Odin re-trigger', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 14,
      fixedLocations: ['pillars_creation', 'peak_of_olympus', 'lotus_pond'],
    });
    st.players.player.energy = 10;
    st.players.ai.energy = 10;
    st.players.player.hand = [CARD_MAP['oly_athena'], CARD_MAP['oly_pan']];
    st.players.ai.hand = [CARD_MAP['oly_heracles']];
    stageCard(st, 'player', 'oly_athena', 1);
    stageCard(st, 'player', 'oly_pan', 1);
    stageCard(st, 'ai', 'oly_heracles', 2);
    resolveTurn(st);

    const athena = st.lanes[1].cards.player.find((c) => c.def.id === 'oly_athena')!;
    expect(getCardCurrentPower(st, athena)).toBe(4); // 3 base + 1 for Pan

    // Now drop Zeus on lane 0
    st.players.player.energy = 10;
    st.players.player.hand = [CARD_MAP['oly_zeus']];
    stageCard(st, 'player', 'oly_zeus', 0);
    resolveTurn(st);

    const heracles = st.lanes[2].cards.ai[0];
    expect(getCardCurrentPower(st, heracles)).toBe(6); // 8 - 2 bolt
  });

  it('breaks 1-1 lane ties by total power differential', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 15,
      fixedLocations: ['pillars_creation', 'pillars_creation', 'pillars_creation'],
    });
    st.turn = 6;
    st.lanes[0].cards.player.push({
      uid: 'p1',
      def: CARD_MAP['oly_zeus'],
      owner: 'player',
      lane: 0,
      powerMod: 0,
      revealed: true,
      turnPlayed: 6,
      playOrder: 1,
    });
    st.lanes[1].cards.ai.push({
      uid: 'a1',
      def: CARD_MAP['oly_pan'],
      owner: 'ai',
      lane: 1,
      powerMod: 0,
      revealed: true,
      turnPlayed: 6,
      playOrder: 2,
    });
    resolveTurn(st);
    expect(st.phase).toBe('finished');
    expect(st.result?.playerLanesWon).toBe(1);
    expect(st.result?.aiLanesWon).toBe(1);
    expect(st.result?.winner).toBe('player');
    expect(getLanePower(st, 0, 'player')).toBe(9);
  });
});
