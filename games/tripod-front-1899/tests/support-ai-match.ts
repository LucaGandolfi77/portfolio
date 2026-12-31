import type { AiDifficulty } from '../src/data/campaign-1899.ts';
import type { FactionId } from '../src/data/factions.ts';
import { getDefaultDeck } from '../src/data/units.ts';
import { SimWorld } from '../src/sim/sim-world.ts';
import type { SimConfig } from '../src/sim/types.ts';

export function aiWorld(
  seed: number,
  player: [FactionId, AiDifficulty],
  enemy: [FactionId, AiDifficulty],
  overrides: Partial<SimConfig> = {},
): SimWorld {
  return new SimWorld({
    seed,
    mode: 'skirmish',
    playerFaction: player[0],
    enemyFaction: enemy[0],
    playerDeck: getDefaultDeck(player[0]),
    enemyDeck: getDefaultDeck(enemy[0]),
    playerAiDifficulty: player[1],
    aiDifficulty: enemy[1],
    weather: 'noon',
    ...overrides,
  });
}

/** Share of matches won by the player side; a draw counts as half. Fixed seeds keep it repeatable. */
export function playerWinRate(matches: number, player: [FactionId, AiDifficulty], enemy: [FactionId, AiDifficulty]): number {
  let points = 0;
  for (let i = 0; i < matches; i++) {
    const world = aiWorld(7000 + i * 41, player, enemy);
    while (!world.finished) world.step({ runEnemyAi: true, runPlayerAi: true });
    points += world.result!.winner === 'player' ? 1 : world.result!.winner === 'draw' ? 0.5 : 0;
  }
  return points / matches;
}
