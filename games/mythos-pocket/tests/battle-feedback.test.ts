import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  captureBattleSnapshot,
  diffBattleFeedback,
  hasTurnFeedback,
} from '../src/core/battle-feedback.ts';
import {
  createBattleState,
  resolveTurn,
  stageCard,
} from '../src/core/battle-state.ts';
import { STARTER_DECK_IDS } from '../src/core/collection.ts';
import { CARD_MAP } from '../src/data/cards.ts';

function freshState() {
  return createBattleState({
    playerDeckIds: STARTER_DECK_IDS,
    aiDeckIds: STARTER_DECK_IDS,
    seed: 41,
    fixedLocations: ['pillars_creation', 'peak_of_olympus', 'lotus_pond'],
  });
}

describe('Battle feedback', () => {
  it('captures and diffs lane power, triggers and card power changes', () => {
    const st = freshState();
    st.players.player.energy = 10;
    st.players.ai.energy = 0;
    st.players.player.hand = [CARD_MAP['oly_orpheus']];
    // Seed an already-revealed ally in lane 0 so Orpheus buffs it on reveal.
    st.lanes[0].cards.player.push({
      uid: 'seed_pan',
      def: CARD_MAP['oly_pan'],
      owner: 'player',
      lane: 0,
      powerMod: 0,
      revealed: true,
      turnPlayed: 0,
      playOrder: 0,
    });
    expect(stageCard(st, 'player', 'oly_orpheus', 0)).toBe(true);
    const before = captureBattleSnapshot(st);
    expect(before.turn).toBe(1);
    expect(before.lanePower[0].player).toBe(3); // seeded Pan only (1/3 vanilla)

    resolveTurn(st);
    const feedback = diffBattleFeedback(before, st);
    expect(hasTurnFeedback(feedback)).toBe(true);
    expect(feedback.turn).toBe(1);
    const lane0 = feedback.lanes[0];
    expect(lane0.playerDelta).toBe(4); // Orpheus 2 + Pillars +1, plus Pan +1
    expect(lane0.reveals.map((r) => r.cardId)).toContain('oly_orpheus');
    expect(lane0.reveals[0].trigger).toBe('onReveal');
    expect(lane0.reveals[0].owner).toBe('player');
    const panDelta = feedback.cardDeltas.find((d) => d.uid === 'seed_pan');
    expect(panDelta?.delta).toBe(1);
    expect(panDelta?.current).toBe(4);
  });

  it('reports no feedback when nothing is staged and no power changes', () => {
    const st = freshState();
    st.players.ai.energy = 0;
    const before = captureBattleSnapshot(st);
    resolveTurn(st);
    const feedback = diffBattleFeedback(before, st);
    expect(hasTurnFeedback(feedback)).toBe(false);
    expect(feedback.lanes.every((lane) => lane.reveals.length === 0)).toBe(true);
  });

  it('wires HUD feedback, lane pulses and daily missions into the battle screen', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const hud = readFileSync(path.join(root, 'src/ui/battle-hud.ts'), 'utf8');
    expect(hud).toContain('captureBattleSnapshot');
    expect(hud).toContain('diffBattleFeedback');
    expect(hud).toContain('pulseLane');
    expect(hud).toContain('battleAnnouncer');
    expect(hud).toContain('dailyMissions');
    expect(hud).toContain('recordMissionResult');
    const board = readFileSync(path.join(root, 'src/render/board-3d.ts'), 'utf8');
    expect(board).toContain('pulseLane(');
    expect(board).toContain('lane.pulse');
  });

  it('ignores tokens as reveal chips and still reports AI triggers', () => {
    const st = freshState();
    st.players.player.energy = 10;
    st.players.ai.energy = 10;
    st.players.player.hand = [CARD_MAP['oly_pan']];
    st.players.ai.hand = [CARD_MAP['oly_athena']];
    stageCard(st, 'player', 'oly_pan', 0);
    stageCard(st, 'ai', 'oly_athena', 1);
    const before = captureBattleSnapshot(st);
    resolveTurn(st);
    const feedback = diffBattleFeedback(before, st);
    const aiReveals = feedback.lanes.flatMap((lane) => lane.reveals).filter((r) => r.owner === 'ai');
    expect(aiReveals.map((r) => r.cardId)).toContain('oly_athena');
    expect(aiReveals.every((r) => !r.cardId.startsWith('tok_'))).toBe(true);
    const playerReveals = feedback.lanes.flatMap((lane) => lane.reveals).filter((r) => r.owner === 'player');
    expect(playerReveals).toHaveLength(0); // Pan is vanilla
  });
});
