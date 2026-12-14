import {
  bundled,
  targetId,
  nameOf,
  type Entity,
  type Objective,
  type Pack,
  type Point,
  type Quest
} from '../content/catalog';
import { DISCOVERIES, TRAIN_PLATFORM } from '../data/town';
import { pose } from '../entities/Actor';
import { calendar } from '../simulation/TimeSystem';
import { award, isStoryTrack } from './InventorySystem';
import type { GameState } from '../core/GameState';

const catalogs = new WeakMap<GameState, Pack>();
export function catalog(s: GameState) {
  return catalogs.get(s) ?? bundled;
}
export function bindCatalog(s: GameState, p: Pack) {
  catalogs.set(s, p);
}
export function pointOf(s: GameState, id: string) {
  const entity = catalog(s).entities.find((e) => e.id === id);
  if (entity) return pose(entity, s.elapsed);
  return DISCOVERIES.find((d) => d.id === id && !d.interior);
}
export function displayName(s: GameState, id: string) {
  const entity = catalog(s).entities.find((e) => e.id === id);
  return entity
    ? nameOf(entity, s.settings.lang)
    : (DISCOVERIES.find((d) => d.id === id)?.name[s.settings.lang] ??
        id[0].toUpperCase() + id.slice(1).replaceAll('-', ' '));
}
export function objectiveText(s: GameState, o: Objective) {
  const verbs =
    s.settings.lang === 'it'
      ? { find: 'Trova', talk: 'Parla con', photograph: 'Fotografa' }
      : { find: 'Find', talk: 'Talk to', photograph: 'Photograph' };
  return verbs[o.type] + ' ' + displayName(s, targetId(o));
}
export function currentObjective(s: GameState, q: Quest) {
  const a = s.life.adventure;
  return a.completed.includes(q.id) ? undefined : q.objectives[a.steps[q.id]];
}
export function trackedStory(s: GameState) {
  const track = s.life.tracked;
  if (!isStoryTrack(track)) return;
  const quest = catalog(s).quests.find((q) => q.id === track.slice(6));
  if (!quest) return;
  const objective = currentObjective(s, quest);
  return objective ? { quest, objective } : undefined;
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
export function canStart(s: GameState, q: Quest, p: Point) {
  const { location, time, weather } = q.start;
  const now = calendar(s.elapsed, s.life.offset, s.life.weather);
  if ((time && now.time !== time) || (weather && now.weather !== weather)) return false;
  const spot = pointOf(s, location);
  return (
    !!spot &&
    (distance(spot, p) <= ('radius' in spot ? spot.radius : 6) ||
      (location === 'stazione' && distance(p, TRAIN_PLATFORM) <= TRAIN_PLATFORM.radius))
  );
}

export type QuestNotice = { quest: Quest; phase: 'start' | 'step' | 'complete' };
export class QuestSystem {
  constructor(private notify: (event: QuestNotice) => void) {}
  visit(s: GameState, p: Point) {
    const l = s.life,
      a = l.adventure;
    if (isStoryTrack(l.tracked) && !trackedStory(s)) l.tracked = null;
    for (const q of catalog(s).quests) {
      // An edited quest can be shorter than the one in an old save.
      if (a.steps[q.id] >= q.objectives.length) delete a.steps[q.id];
      if (a.completed.includes(q.id) || a.steps[q.id] !== undefined || !canStart(s, q, p)) continue;
      a.steps[q.id] = 0;
      l.tracked ??= `story:${q.id}`;
      this.notify({ quest: q, phase: 'start' });
    }
    for (const e of catalog(s).entities) {
      if (e.kind === 'poi' && distance(p, e) < 4) award(a.visited, e.id);
    }
  }
  action(s: GameState, type: Objective['type'], id: string) {
    const a = s.life.adventure;
    if (type === 'find') award(a.items, id);
    for (const q of catalog(s).quests) {
      const o = currentObjective(s, q);
      if (!o || o.type !== type || targetId(o) !== id) continue;
      if (++a.steps[q.id] === q.objectives.length) {
        award(a.completed, q.id);
        delete a.steps[q.id];
        award(a.items, q.rewards.item);
        award(a.unlocked, q.rewards.unlock);
        if (s.life.tracked === 'story:' + q.id) s.life.tracked = null;
        this.notify({ quest: q, phase: 'complete' });
      } else this.notify({ quest: q, phase: 'step' });
    }
  }
  photograph(s: GameState, player: Point, inFrame: (target: Point) => boolean) {
    const targets = new Set<string>();
    for (const q of catalog(s).quests) {
      const o = currentObjective(s, q);
      if (o?.type === 'photograph') targets.add(o.target);
    }
    for (const id of targets) {
      const point = pointOf(s, id);
      if (point && distance(player, point) <= 45 && inFrame(point)) this.action(s, 'photograph', id);
    }
  }
}
export function activeEntity(s: GameState, e: Entity) {
  if (e.kind !== 'item') return true;
  const linked = catalog(s).quests.filter((q) =>
    q.objectives.some((o) => o.type === 'find' && o.item === e.id)
  );
  if (!linked.length) return !s.life.adventure.items.includes(e.id);
  return linked.some((q) => {
    const current = currentObjective(s, q);
    return current?.type === 'find' && current.item === e.id;
  });
}
export function nearestEntity(s: GameState, p: Point) {
  let nearest: Entity | undefined,
    radius = 2.7;
  for (const e of catalog(s).entities) {
    if (e.kind === 'prop' || !activeEntity(s, e)) continue;
    const d = distance(p, pose(e, s.elapsed));
    if (d < radius) {
      nearest = e;
      radius = d;
    }
  }
  return nearest;
}
