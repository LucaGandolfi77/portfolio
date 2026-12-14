import type { DialogueAction, NpcId, QuestId } from '../data/types';
import { acceptBell, acceptQuest, returnLetters, returnFlowers, type GameState } from '../core/GameState';
import { errands } from '../data/quests';

export function indicator(state: GameState, npc: NpcId) {
  const phase = state.quests[errands[npc]];
  if (phase === 'objective') return 'ready';
  if (phase === 'available') return 'quest';
  return 'none';
}

export function applyDialogue(state: GameState, action: DialogueAction) {
  if (action === 'close') return null;
  if (action === 'complete-flowers' || action === 'complete-letters') {
    const flowers = action === 'complete-flowers';
    if (!(flowers ? returnFlowers(state) : returnLetters(state))) return null;
    return { accepted: false, id: flowers ? 'flowers' : 'letters' } as const;
  }
  const id = action.slice('accept-'.length) as QuestId;
  if (!(id === 'bell' ? acceptBell(state) : acceptQuest(state, id))) return null;
  state.life.tracked = id;
  if (id === 'bread') state.life.breadAt = state.elapsed;
  return { accepted: true, id };
}
