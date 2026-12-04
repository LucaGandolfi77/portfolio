import { describe, expect, it } from 'vitest';
import {
  canStageCard,
  createBattleState,
  getLanePower,
  resolveTurn,
  stageCard,
} from '../src/core/battle-state.ts';
import { STARTER_DECK_IDS } from '../src/core/collection.ts';
import { CARD_MAP } from '../src/data/cards.ts';
import { LOCATIONS } from '../src/data/locations.ts';

describe('18 Mythic Locations Deterministic Rules', () => {
  it('defines exactly 18 unique locations', () => {
    expect(LOCATIONS).toHaveLength(18);
    expect(new Set(LOCATIONS.map((l) => l.id)).size).toBe(18);
  });

  it('Peak of Olympus grants +3 Power to Cost 5-6 cards', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 1,
      fixedLocations: ['peak_of_olympus', 'pillars_creation', 'lotus_pond'],
    });
    st.players.player.energy = 6;
    st.players.player.hand = [CARD_MAP['oly_zeus']];
    stageCard(st, 'player', 'oly_zeus', 0);
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(12); // 9 + 3
  });

  it('Lotus Pond grants +3 Power to Cost-1 cards', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 2,
      fixedLocations: ['lotus_pond', 'pillars_creation', 'peak_of_olympus'],
    });
    st.players.player.hand = [CARD_MAP['oly_pan']];
    stageCard(st, 'player', 'oly_pan', 0);
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(6); // 3 + 3
  });

  it('Labyrinth of Crete limits plays to 1 per turn per player', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 3,
      fixedLocations: ['labyrinth_crete', 'pillars_creation', 'lotus_pond'],
    });
    st.players.player.energy = 5;
    st.players.player.hand = [CARD_MAP['oly_pan'], CARD_MAP['asg_ymir_spawn']];
    expect(stageCard(st, 'player', 'oly_pan', 0)).toBe(true);
    expect(canStageCard(st, 'player', 'asg_ymir_spawn', 0).ok).toBe(false);
  });

  it('Well of Mimir doubles On Reveal abilities', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 4,
      fixedLocations: ['well_of_mimir', 'pillars_creation', 'lotus_pond'],
    });
    st.players.player.energy = 5;
    st.players.player.hand = [CARD_MAP['oly_apollo']];
    stageCard(st, 'player', 'oly_apollo', 0);
    resolveTurn(st);
    // Turn 2 base energy = 2, plus Apollo triggered twice (+2) = 4
    expect(st.players.player.energy).toBe(4);
  });

  it('Scales of Maat gives +4 total power to side with fewer cards', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 5,
      fixedLocations: ['scales_of_maat', 'pillars_creation', 'lotus_pond'],
    });
    st.players.ai.hand = [CARD_MAP['oly_pan']];
    stageCard(st, 'ai', 'oly_pan', 0);
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(4); // 0 cards vs 1 card -> +4
  });

  it('Sunken Atlantis locks direct plays after Turn 4', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 6,
      fixedLocations: ['sunken_atlantis', 'pillars_creation', 'lotus_pond'],
    });
    st.turn = 5;
    st.players.player.energy = 5;
    st.players.player.hand = [CARD_MAP['oly_pan']];
    expect(canStageCard(st, 'player', 'oly_pan', 0).ok).toBe(false);
  });

  it('Jade Palace prevents power reduction and sacrifices', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 7,
      fixedLocations: ['jade_palace', 'pillars_creation', 'lotus_pond'],
    });
    st.players.player.energy = 6;
    st.players.ai.energy = 6;
    st.players.player.hand = [CARD_MAP['oly_pan']];
    st.players.ai.hand = [CARD_MAP['oly_medusa']];
    stageCard(st, 'player', 'oly_pan', 0);
    stageCard(st, 'ai', 'oly_medusa', 0);
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(3); // Medusa -1 blocked by Jade Palace
  });

  it('Bifrost Rainbow moves cards one lane right after Turn 4', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 8,
      fixedLocations: ['bifrost_rainbow', 'pillars_creation', 'lotus_pond'],
    });
    st.turn = 4;
    st.players.player.energy = 4;
    st.players.player.hand = [CARD_MAP['asg_skadi']];
    stageCard(st, 'player', 'asg_skadi', 0);
    resolveTurn(st);
    expect(st.lanes[0].cards.player).toHaveLength(0);
    expect(st.lanes[1].cards.player).toHaveLength(1);
    // Skadi moved -> +2 power (2 + 2 = 4)
    expect(getLanePower(st, 1, 'player')).toBe(4);
  });

  it('River Styx sacrifices weakest ally for +3 Power and triggers Scarab Swarm', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 9,
      fixedLocations: ['river_styx', 'pillars_creation', 'lotus_pond'],
    });
    st.players.player.energy = 6;
    st.players.player.hand = [CARD_MAP['dua_scarab'], CARD_MAP['oly_pan']];
    stageCard(st, 'player', 'dua_scarab', 0);
    resolveTurn(st);

    st.players.player.energy = 6;
    st.players.player.hand = [CARD_MAP['oly_pan']];
    stageCard(st, 'player', 'oly_pan', 0);
    resolveTurn(st);

    expect(st.players.player.sacrificedCount).toBe(1);
    expect(getLanePower(st, 0, 'player')).toBe(6); // Pan 3 + 3
    expect(st.lanes[1].cards.player.length + st.lanes[2].cards.player.length).toBeGreaterThanOrEqual(1);
  });

  it('Ragnarok Twilight doubles lane power on Turn 6 when stakes >= 4', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 10,
      fixedLocations: ['ragnarok_twilight', 'pillars_creation', 'lotus_pond'],
    });
    st.turn = 6;
    st.stakes = 4;
    st.lanes[0].cards.player.push({
      uid: 'p1',
      def: CARD_MAP['oly_pan'],
      owner: 'player',
      lane: 0,
      powerMod: 0,
      revealed: true,
      turnPlayed: 6,
      playOrder: 1,
    });
    expect(getLanePower(st, 0, 'player')).toBe(6);
  });

  it('Forge of Hephaestus grants +1 Ambrosia on Turn 3', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 11,
      fixedLocations: ['pillars_creation', 'pillars_creation', 'forge_hephaestus'],
    });
    resolveTurn(st); // -> turn 2
    resolveTurn(st); // -> turn 3, reveals forge
    expect(st.turn).toBe(3);
    expect(st.players.player.energy).toBe(4); // 3 + 1 Forge
  });

  it('Library of Alexandria draws 1 card for both players when revealed', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 12,
      fixedLocations: ['library_alexandria', 'pillars_creation', 'lotus_pond'],
    });
    expect(st.players.player.hand).toHaveLength(4); // 3 opening + 1 Library
    expect(st.players.ai.hand).toHaveLength(4);
  });

  it('Peach Orchard buffs first card played each turn by +2', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 13,
      fixedLocations: ['peach_orchard', 'pillars_creation', 'lotus_pond'],
    });
    st.players.player.hand = [CARD_MAP['oly_pan']];
    stageCard(st, 'player', 'oly_pan', 0);
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(5); // 3 + 2
  });

  it('Hall of Valhalla buffs strongest card by +4 at end of Turn 5', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 14,
      fixedLocations: ['hall_of_valhalla', 'pillars_creation', 'lotus_pond'],
    });
    st.turn = 5;
    st.lanes[0].cards.player.push({
      uid: 'p1',
      def: CARD_MAP['oly_pan'],
      owner: 'player',
      lane: 0,
      powerMod: 0,
      revealed: true,
      turnPlayed: 1,
      playOrder: 1,
    });
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(7); // 3 + 4
  });

  it('Sun Wukong summons 3-Power Hair-Clones in each other lane', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 15,
      fixedLocations: ['pillars_creation', 'pillars_creation', 'pillars_creation'],
    });
    st.lanes[1].revealed = true;
    st.players.player.energy = 4;
    st.players.player.hand = [CARD_MAP['jad_wukong']];
    stageCard(st, 'player', 'jad_wukong', 1);
    resolveTurn(st);
    expect(getLanePower(st, 0, 'player')).toBe(3);
    expect(getLanePower(st, 1, 'player')).toBe(5); // 4 + 1 Pillars
    expect(getLanePower(st, 2, 'player')).toBe(3);
  });

  it('Odin re-triggers friendly On Reveal abilities in same lane', () => {
    const st = createBattleState({
      playerDeckIds: STARTER_DECK_IDS,
      aiDeckIds: STARTER_DECK_IDS,
      seed: 16,
      fixedLocations: ['pillars_creation', 'pillars_creation', 'pillars_creation'],
    });
    st.players.player.energy = 10;
    st.players.player.hand = [CARD_MAP['oly_apollo'], CARD_MAP['asg_odin']];
    stageCard(st, 'player', 'oly_apollo', 1);
    stageCard(st, 'player', 'asg_odin', 1);
    resolveTurn(st);
    // Apollo triggers once on reveal (+1) and once via Odin (+1) -> Turn 2 energy = 2 + 2 = 4
    expect(st.players.player.energy).toBe(4);
  });
});
