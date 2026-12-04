import { AI_PERSONAS, type AiPersonaId } from '../data/campaign.ts';
import type { CardDef } from '../data/cards.ts';
import {
  canStageCard,
  clearStaged,
  computeBoardScores,
  getLanePower,
  retreatMatch,
  stageCard,
  triggerSurge,
  type BattleState,
} from './battle-state.ts';

function scorePlayCandidate(
  state: BattleState,
  card: CardDef,
  laneIndex: number,
  depth: 1 | 2 | 3
): number {
  const lane = state.lanes[laneIndex];
  const aiPow = getLanePower(state, laneIndex, 'ai');
  const plPow = getLanePower(state, laneIndex, 'player');
  let score = card.power;

  if (depth >= 2) {
    // Prefer contesting close lanes or winning empty/tied lanes
    const diff = aiPow - plPow;
    if (diff <= 0 && diff + card.power > 0) score += 4;
    else if (diff > 6) score -= 2; // Don't overcommit

    // Location synergy heuristics
    if (lane.revealed) {
      if (lane.effectiveLocationId === 'peak_of_olympus' && card.cost >= 5) score += 3;
      if (lane.effectiveLocationId === 'lotus_pond' && card.cost === 1) score += 3;
      if (lane.effectiveLocationId === 'peach_orchard' && !lane.firstPlayedThisTurn.ai) score += 2;
      if (lane.effectiveLocationId === 'well_of_mimir' && card.trigger === 'onReveal') score += 2.5;
      if (lane.effectiveLocationId === 'scales_of_maat') score -= 1.5;
      if (lane.effectiveLocationId === 'river_styx' && lane.cards.ai.length === 0) score += 1;
      if (lane.effectiveLocationId === 'river_styx' && lane.cards.ai.length > 0) score -= 1;
    }
  }

  if (depth === 3) {
    if (card.abilityId === 'hermes_move_right' && laneIndex < 2) score += 1.5;
    if (card.abilityId === 'wukong_hair_clones') score += 4;
    if (card.abilityId === 'zeus_bolt_other_lanes') score += 3;
    if (card.abilityId === 'ra_solar_barque' && laneIndex === 1) score += 4;
    if (card.abilityId === 'baldur_radiance_lanes' && laneIndex === 1) score += 2;
    if (card.abilityId === 'athena_plus1_per_ally') score += lane.cards.ai.length;
    if (card.abilityId === 'bastet_alone_plus2' && lane.cards.ai.length === 0) score += 2;
  }

  // Slight noise for acolyte
  if (depth === 1) {
    score += state.rng.next() * 2;
  }
  return score;
}

export function planAiTurn(state: BattleState, personaId: AiPersonaId = 'strategos'): void {
  if (state.phase !== 'planning') return;
  const persona = AI_PERSONAS[personaId];
  clearStaged(state, 'ai');

  const ps = state.players.ai;
  let remainingEnergy = ps.energy;

  // Sort hand descending by cost/power ratio for greedy + lookahead
  const handPool = [...ps.hand].sort((a, b) => b.cost - a.cost || b.power - a.power);

  // Try up to 4 plays per turn
  for (let step = 0; step < 4; step++) {
    let bestCard: CardDef | null = null;
    let bestLane = -1;
    let bestScore = -999;

    for (const card of handPool) {
      if (card.cost > remainingEnergy) continue;
      if (state.staged.ai.some((s) => s.cardId === card.id)) continue;

      for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
        if (!canStageCard(state, 'ai', card.id, laneIdx).ok) continue;
        const s = scorePlayCandidate(state, card, laneIdx, persona.lookaheadDepth);
        if (s > bestScore) {
          bestScore = s;
          bestCard = card;
          bestLane = laneIdx;
        }
      }
    }

    if (!bestCard || bestLane === -1) break;
    if (stageCard(state, 'ai', bestCard.id, bestLane)) {
      remainingEnergy -= bestCard.cost;
    } else {
      break;
    }
  }

  // Evaluate Surge or Retreat on Turns 4-6
  const scores = computeBoardScores(state);
  if (state.turn === 6 && scores.aiLanesWon === 0 && scores.playerLanesWon >= 2 && state.stakes >= 2) {
    // Smart Oracle retreats when hopelessly behind on Turn 6 high stakes
    if (persona.lookaheadDepth >= 2 && scores.aiTotalPower + 6 < scores.playerTotalPower) {
      retreatMatch(state, 'ai');
      return;
    }
  }

  if (
    state.turn >= 4 &&
    !ps.hasSurged &&
    state.stakes < 8 &&
    scores.aiLanesWon >= 2 &&
    state.rng.next() < persona.surgeAggression * 0.45
  ) {
    triggerSurge(state, 'ai');
  }
}
