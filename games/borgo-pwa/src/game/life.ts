import { cabinets, type CabinetId } from './arcade';
import { ticketStages, type TicketStage } from './ticket';
import { QUEST_ORDER } from '../data/quests';
import { NPCS } from '../data/town';
import type { NpcId, QuestId, NpcSpec } from '../data/types';
import type { TravelMode } from './travel';

export const tasks = ['lanterns', 'musicians', 'garland', 'guest'] as const;
export const modes = ['walk', 'bike', 'car', 'fly'] as const;
export const sounds = ['bell', 'rail', 'water', 'cafe', 'bike', 'steps', 'music'] as const;
export const memories = ['duomo', 'teatro', 'garibaldi'] as const;
export const qualities = ['eco', 'normal', 'high'] as const;
export type Sample = [number, number, number, number];
export type Melody = [key: number, milliseconds: number][];
export interface Life {
  melody: Melody;
  task: (typeof tasks)[number] | null;
  tracked: QuestId | 'festival' | null;
  free: boolean;
  blueRug: boolean;
  firstPerson: boolean;
  metCat: boolean;
  ticket: TicketStage;
  arcadeBest: Partial<Record<CabinetId, number>>;
  eventDay: number | null;
  quality: (typeof qualities)[number];
  offset: number;
  breadAt: number | null;
  warm: boolean;
  visits: Record<string, number>;
  lastVisit: Record<string, number>;
  sounds: (typeof sounds)[number][];
  memories: (typeof memories)[number][];
  mystery: number;
  visitor: number;
  helped: number;
  bicycle: number;
  races: Partial<Record<TravelMode, { time: number; path: Sample[] }>>;
}
function valid(value: unknown, max = 1e9): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
}
export function readLife(raw: unknown = {}): Life {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<Life>;
  const life: Life = {
    task: tasks.find(x => x === d.task) ?? null,
    tracked: d.tracked === 'festival' || QUEST_ORDER.includes(d.tracked!) ? d.tracked! : null,
    free: d.free !== false,
    blueRug: d.blueRug === true,
    melody: [],
    firstPerson: d.firstPerson === true,
    metCat: d.metCat === true,
    ticket: ticketStages.find(stage => stage === d.ticket) ?? 'hidden',
    arcadeBest: {},
    eventDay: valid(d.eventDay) ? Math.floor(d.eventDay) : null,
    quality: qualities.find(x => x === d.quality) ?? 'normal',
    offset: valid(d.offset) ? d.offset : 0,
    breadAt: valid(d.breadAt) ? d.breadAt : null,
    warm: d.warm === true,
    visits: {},
    lastVisit: {},
    sounds: sounds.filter(x => Array.isArray(d.sounds) && d.sounds.includes(x)),
    memories: memories.filter(x => Array.isArray(d.memories) && d.memories.includes(x)),
    mystery: valid(d.mystery, 5) ? Math.floor(d.mystery) : 0,
    visitor: valid(d.visitor, 5) ? Math.floor(d.visitor) : 0,
    helped: valid(d.helped, 5) ? Math.floor(d.helped) : 0,
    bicycle: valid(d.bicycle, 4) ? Math.floor(d.bicycle) : 0,
    races: {}
  };
  if (Array.isArray(d.melody)) {
    for (const note of d.melody.slice(0, 64)) {
      if (!Array.isArray(note) || note.length !== 2) continue;
      const [key, time] = note;
      if (valid(key, 12) && Number.isInteger(key) && valid(time, 30000) &&
          time >= (life.melody.at(-1)?.[1] ?? 0)) life.melody.push([key, time]);
    }
  }
  for (const { id } of cabinets) {
    const record = d.arcadeBest?.[id];
    if (valid(record, 100000)) life.arcadeBest[id] = Math.floor(record);
  }
  for (const { id } of NPCS) {
    const n = d.visits?.[id],
      day = d.lastVisit?.[id];
    if (valid(n, 5)) life.visits[id] = Math.floor(n);
    if (valid(day)) life.lastVisit[id] = day;
  }
  for (const key of modes) {
    const r = d.races?.[key];
    if (r && valid(r.time, 86400) && r.time > 0 && Array.isArray(r.path)) {
      const path = r.path
        .slice(0, 2400)
        .filter(
          p =>
            Array.isArray(p) &&
            p.length === 4 &&
            p.every(x => Number.isFinite(x) && Math.abs(x) < 100000)
        );
      life.races[key] = { time: r.time, path: path.map(p => [...p]) };
    }
  }
  return life;
}

// One game minute per second of active play. Begin in golden light.
export function calendar(elapsed: number, offset = 0) {
  const total = Math.floor(17 * 60 + elapsed + offset);
  const day = Math.floor(total / 1440),
    minute = total % 1440,
    hour = minute / 60;
  const season = Math.floor(day / 3) % 4;
  const weather = (day + Math.floor(minute / 180) + 3) % 8;
  const dusk = Math.min(1, Math.max(0, (hour - 18) / 2, (7 - hour) / 2));
  return {
    day,
    minute,
    hour,
    season,
    dusk,
    rain: weather === 2 || weather === 6,
    fog: weather === 4 || (hour < 8 && hour > 5),
    time: String(Math.floor(hour)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  };
}
export function visit(l: Life, id: NpcId, day: number) {
  if (l.lastVisit[id] === day) return false;
  l.lastVisit[id] = day;
  l.visits[id] = Math.min(5, (l.visits[id] ?? 0) + 1);
  return true;
}
// Use tested pedestrian positions for all seven routines, never a building centroid.
export function schedule(npc: NpcSpec, hour: number) {
  const slot = hour < 7 ? 3 : hour < 12 ? 1 : hour < 16 ? 2 : hour < 20 ? 0 : 3;
  const stops: Record<NpcId, number[]> = {
    ada: [0, 0, 1, 5],
    elio: [1, 6, 0, 1],
    marta: [2, 2, 5, 0],
    nino: [3, 3, 3, 3],
    beppe: [4, 1, 6, 4],
    lidia: [5, 5, 2, 2],
    sara: [6, 4, 4, 6]
  };
  return NPCS[stops[npc.id][slot]];
}
export function ghostAt(path: Sample[], seconds: number) {
  if (!path.length || seconds > path[path.length - 1][0]) return null;
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid][0] < seconds) lo = mid;
    else hi = mid;
  }
  const a = path[lo],
    b = path[hi],
    t = Math.max(0, Math.min(1, (seconds - a[0]) / (b[0] - a[0] || 1)));
  return { x: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, z: a[3] + (b[3] - a[3]) * t };
}
