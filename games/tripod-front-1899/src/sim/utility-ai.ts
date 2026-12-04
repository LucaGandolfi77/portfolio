import type { AiDifficulty } from '../data/campaign-1899.ts';
import { CARD_BY_ID } from '../data/units.ts';
import { ARENA_WIDTH, BRIDGE_LEFT_X, BRIDGE_RIGHT_X, RIVER_Y_CENTER } from './arena-map.ts';
import type { SeededRng } from './rng.ts';
import type { SimCommand, SimEntity, TeamId } from './types.ts';

export interface AiBrainState {
  decisionTimer: number;
}

/**
 * Reactive Utility AI:
 * - Scores threat on left vs. right lane
 * - Selects counter-cards when player pushes with Air or Swarms or Heavy armor
 * - Deploys Commander ultimate when a high-value cluster appears
 */
export function evaluateUtilityAi(
  team: TeamId,
  difficulty: AiDifficulty,
  resource: number,
  deck: readonly string[],
  commanderCd: number,
  entities: readonly SimEntity[],
  rng: SeededRng,
  brain: AiBrainState,
  dt: number,
): SimCommand | null {
  brain.decisionTimer -= dt;
  if (brain.decisionTimer > 0) return null;

  const interval = difficulty === 'warmaster' ? 1.15 : difficulty === 'colonel' ? 1.75 : 2.5;
  brain.decisionTimer = interval;

  const isEnemy = team === 'enemy';
  const foes = entities.filter((e) => e.team !== team && !e.isTower && e.hp > 0);
  const affordable = deck.map((id) => CARD_BY_ID[id]).filter((c) => c && c.cost <= resource);

  // Trigger Commander ability if off cooldown and >= 2 foes are clustered
  if (commanderCd <= 0 && foes.length >= 2) {
    const focus = foes[0];
    return {
      type: 'commander_ability',
      team,
      x: focus.x,
      y: focus.y,
    };
  }

  if (affordable.length === 0) return null;

  // Score left vs right lane threats
  let leftThreat = 0;
  let rightThreat = 0;
  let airThreat = 0;
  let swarmThreat = 0;

  for (const f of foes) {
    const inOurHalf = isEnemy ? f.y > RIVER_Y_CENTER - 2 : f.y < RIVER_Y_CENTER + 2;
    const weight = inOurHalf ? 2.5 : 1.0;
    if (f.x < ARENA_WIDTH * 0.5) leftThreat += weight;
    else rightThreat += weight;
    if (f.movement === 'air') airThreat += 1;
    if (f.hp < 180) swarmThreat += 1;
  }

  // Score each affordable card
  let bestCard = affordable[0];
  let bestScore = -1;

  for (const card of affordable) {
    let score = card.cost * 0.6 + rng.range(0, 1.5);
    if (airThreat > 0 && (card.targets === 'all' || card.targets === 'air')) {
      score += 2.2;
    }
    if (swarmThreat >= 3 && (card.splashRadius > 0 || card.special === 'black_smoke')) {
      score += 2.4;
    }
    if (leftThreat + rightThreat === 0 && card.category === 'unit') {
      score += 1.4; // initiate push
    }
    if (difficulty === 'cadet') {
      score += rng.range(0, 3.0);
    }
    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  // Require minimum reserve on harder difficulties unless reacting to threat
  if (difficulty !== 'cadet' && leftThreat + rightThreat === 0 && resource < Math.max(4, bestCard.cost)) {
    return null;
  }

  const laneX =
    leftThreat > rightThreat
      ? BRIDGE_LEFT_X + rng.range(-1.2, 1.2)
      : rightThreat > leftThreat
        ? BRIDGE_RIGHT_X + rng.range(-1.2, 1.2)
        : rng.next() < 0.5
          ? BRIDGE_LEFT_X
          : BRIDGE_RIGHT_X;

  let deployY = isEnemy ? rng.range(20.5, 25.0) : rng.range(7.0, 11.5);
  if (bestCard.globalDeploy && foes.length > 0) {
    const target = foes[0];
    return {
      type: 'deploy_card',
      team,
      cardId: bestCard.id,
      x: target.x,
      y: target.y,
    };
  }

  return {
    type: 'deploy_card',
    team,
    cardId: bestCard.id,
    x: Math.max(1.5, Math.min(ARENA_WIDTH - 1.5, laneX)),
    y: deployY,
  };
}
