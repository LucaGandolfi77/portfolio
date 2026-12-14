import type { GameState } from '../core/GameState';
import { QUEST_ORDER } from '../data/quests';
export function hospitality(state: GameState): number {
  const errands = QUEST_ORDER.filter((id) => state.quests[id] === 'done').length * 2;
  const festival = state.festival.phase === 'done' ? 4 : 0;
  const tastings = state.tastings.length;
  return errands + state.tiles.length + festival + tastings;
}

export function rankIndex(state: GameState): number {
  const points = hospitality(state);
  if (points >= 18) return 3;
  if (points >= 12) return 2;
  if (points >= 6) return 1;
  return 0;
}
