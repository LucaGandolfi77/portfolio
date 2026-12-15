import { jobCatalog } from '../jobs/catalog';
import { trackedStory,pointOf } from '../gameplay/QuestSystem';
import { targetId } from '../content/catalog';
import { mailGoal } from './mail';
import { INTERIOR_BY_ID } from '../data/interiors';
import { ticketGoal } from './ticket';
import { BELL_SPOT, DELIVERIES, FLOWERS, LETTERS } from '../data/town';
import {
  FESTIVAL_BRANCHES,
  FESTIVAL_GUEST,
  FESTIVAL_LANTERNS,
  FESTIVAL_MUSICIANS,
  FESTIVAL_STAGE,
  FESTIVAL_STARTER
} from '../data/festival';
import { activeQuest, type GameState } from '../core/GameState';
import { canStartProcession, lanternsDone, musiciansDone, type FestivalState } from './festival';
import { calendar } from '../simulation/TimeSystem';
import { fairRoadPose, fairgroundOpen } from '../data/fairground';

function nearest<T extends { x: number; z: number }>(
  items: T[],
  position: { x: number; z: number }
): { x: number; z: number } | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const item of items) {
    const distance = Math.hypot(item.x - position.x, item.z - position.z);
    if (distance < bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best ? { x: best.x, z: best.z } : null;
}

export function festivalGoal(f: FestivalState, task: GameState['life']['task'] = null) {
  if (f.phase === 'ready') return 'ready';
  if (f.phase === 'procession') return 'procession';
  if (f.phase !== 'active' && f.phase !== 'done') return null;
  if (task === 'guest' && !f.guest) return 'guest';
  if (task === 'musicians' && !musiciansDone(f)) return 'musicians';
  if (task === 'lanterns' && !lanternsDone(f)) return 'lanterns';
  if (task === 'garland' && !f.garland) return 'garland';
  if (f.phase === 'done') return null;
  if (canStartProcession(f)) return 'stage';
  if (!lanternsDone(f)) return 'lanterns';
  if (!musiciansDone(f)) return 'musicians';
  return 'garland';
}

type Point = { x: number; z: number };
export function objectiveTarget(
  state: GameState,
  position: Point,
  npcs: (Point & { id: string })[]
): Point | null {
  if(state.life.tracked==='job' && state.life.jobs.selected){
    return INTERIOR_BY_ID.get(jobCatalog[state.life.jobs.selected].site)!.exterior;
  }
  if (state.life.tracked === 'fairground') {
    const clock=calendar(state.elapsed,state.life.offset);
    return fairgroundOpen(clock.day,clock.hour) ? fairRoadPose(15) : null;
  }
  const storyQuest=trackedStory(state);
  if(storyQuest){
    const id=targetId(storyQuest.objective);
    return npcs.find(n=>n.id===id)??pointOf(state,id)??null;
  }
  const letter = mailGoal(state.life);
  if (letter?.place) return INTERIOR_BY_ID.get(letter.place)!.exterior;
  if (letter?.person) return npcs.find(n => n.id === letter.person) ?? null;
  const story = ticketGoal(state.life);
  if (story) return story === 'platform' ? { x: 230, z: -150 } : INTERIOR_BY_ID.get(story)!.exterior;
  const quest = activeQuest(state);
  if (quest) {
    if (quest === 'bell') return BELL_SPOT;
    if (quest === 'letters' || quest === 'flowers') {
      if (state.quests[quest] === 'objective')
        return npcs.find(n => n.id === (quest === 'letters' ? 'elio' : 'marta')) ?? null;
      return nearest(
        (quest === 'letters' ? LETTERS : FLOWERS).filter(x => !state[quest].includes(x.id)),
        position
      );
    }
    return DELIVERIES.find(d => d.quest === quest) ?? null;
  }
  const f = state.festival;
  switch (festivalGoal(f, state.life.task)) {
    case 'guest':
      return FESTIVAL_GUEST;
    case 'ready':
      return FESTIVAL_STARTER;
    case 'stage':
      return { x: FESTIVAL_STAGE.x, z: FESTIVAL_STAGE.z - 2.8 };
    case 'lanterns':
      return nearest(
        FESTIVAL_LANTERNS.filter(x => !f.lanterns.includes(x.id)),
        position
      );
    case 'musicians':
      return nearest(
        FESTIVAL_MUSICIANS.filter(x => !f.musicians.includes(x.id)),
        position
      );
    case 'garland':
      return nearest(
        FESTIVAL_BRANCHES.filter(x => !f.branches.includes(x.id)),
        position
      );
    default:
      return state.quests.bell === 'available' ? (npcs.find(n => n.id === 'nino') ?? null) : null;
  }
}
