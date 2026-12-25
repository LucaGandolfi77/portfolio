import { readCard, type CoffeeCard } from './dolceVita';
import { readBoardLife, type BoardLife } from './borgoApp';
import { readRail, type RailLife } from './station';
import { readStreets, type StreetsProgress } from './streetStories';
import {readYardVisits} from './courtyardInteractions';
import { readDonninoJourney, type DonninoJourney } from './donninoJourney';
import { readDonnino, type DonninoProgress } from './donnino';
import { readGarage, type GarageStyle } from '../data/transport';
import { readJobs, type JobsState } from '../jobs/state';
import { readEcology, type EcologyState } from '../ecology/catalog';
import { readTownLife, type TownLife } from '../simulation/Residents';
import { readCoinPusher, type PusherState } from '../gameplay/CoinPusher';
import { readAppearance, withOutfit, type Appearance } from './appearance';
import { readKeepsakes, type Keepsakes } from '../simulation/Seasons';
import { forecasts, type Weather } from '../simulation/WeatherSystem';
import { readAdventure, isStoryTrack, type Adventure, type StoryTrack } from '../gameplay/InventorySystem';
import { readHome, type Apartment } from './home';
import { isMailTrack, readMailbox, type Mailbox, type MailTrack } from './mail';
import { readMemories, type Memories } from './memories';
import { readTownMemory, type TownMemory } from './townMemory';
import { readEpoch, readEpochReturn, type Epoch, type EpochReturn } from './epochs';
import { historyNoteIds } from '../data/historicalEras';
import { cabinets, type CabinetId } from '../gameplay/MinigameSystem';
import { ticketGoal, ticketStages, type TicketStage } from './ticket';
import { QUEST_ORDER } from '../data/quests';
import { NPCS } from '../data/town';
import type { NpcId, QuestId, NpcSpec } from '../data/types';
import type { TravelMode } from '../entities/Vehicle';

export const tasks = ['lanterns', 'musicians', 'garland', 'guest'] as const;
export const modes = ['walk', 'bike', 'car', 'fly'] as const;
export const sounds = ['bell', 'rail', 'water', 'cafe', 'bike', 'steps', 'music'] as const;
export const memories = ['duomo', 'teatro', 'garibaldi'] as const;
export const qualities = ['eco', 'normal', 'high'] as const;
export type Sample = [number, number, number, number];
export type Melody = [key: number, milliseconds: number][];
export interface Life {
  yardVisits:Record<string,number>;
  garage: Record<string, GarageStyle>;
  weather?: Weather;
  keepsakes: Keepsakes;
  adventure: Adventure;
  social: Memories;
  townMemory: TownMemory;
  epoch: Epoch;
  epochReturn: EpochReturn | null;
  historyRead: string[];
  donnino: DonninoProgress;
  donninoJourney: DonninoJourney;
  donninoMiracle: boolean;
  residents: TownLife;
  home: Apartment;
  appearance: Appearance;
  mailbox: Mailbox;
  melody: Melody;
  task: (typeof tasks)[number] | null;
  tracked: StoryTrack | MailTrack | QuestId | 'ticket' | 'encore' | 'festival' | 'fairground' | 'job' | null;
  free: boolean;
  blueRug: boolean;
  firstPerson: boolean;
  cockpit: boolean;
  /** «Storie di strada» driving missions completed. */
  streets: StreetsProgress;
  rail: RailLife;
  /** Dolce Vita coffee loyalty card. */
  card: CoffeeCard;
  /** «Borgo» app: posts made and weekly photo challenges won. */
  board: BoardLife;
  metCat: boolean;
  ticket: TicketStage;
  arcadeBest: Partial<Record<CabinetId, number>>;
  jobs: JobsState;
  ecology: EcologyState;
  fairPusher: PusherState;
  fairCandy: number;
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
  const home = readHome(d.home);
  const appearance = readAppearance(d.appearance);
  const migrated = d.appearance?.topColor === undefined && home.outfit !== 'linen'
    ? withOutfit({ appearance, outfit: home.outfit }, home.outfit).appearance : appearance;
  const life: Life = {
    yardVisits:readYardVisits(d.yardVisits),
    garage: readGarage(d.garage),
    weather: forecasts.find(w=>w===d.weather),
    keepsakes: readKeepsakes(d.keepsakes),
    adventure: readAdventure(d.adventure),
    social: readMemories(d.social),
    townMemory: readTownMemory(d.townMemory),
    epoch: readEpoch(d.epoch),
    epochReturn: readEpochReturn(d.epochReturn),
    donnino: readDonnino(d.donnino),
    donninoJourney: readDonninoJourney(d.donninoJourney),
    donninoMiracle: d.donninoMiracle === true && readDonninoJourney(d.donninoJourney).stage === 5,
    historyRead: historyNoteIds.filter(id=>Array.isArray(d.historyRead) && d.historyRead.includes(id)),
    residents: readTownLife(d.residents),
    home,
    appearance: migrated,
    mailbox: {},
    task: tasks.find(x => x === d.task) ?? null,
    tracked: isStoryTrack(d.tracked) || isMailTrack(d.tracked) || d.tracked === 'ticket' || d.tracked === 'encore' || d.tracked === 'festival' || d.tracked === 'fairground' || d.tracked === 'job' || QUEST_ORDER.includes(d.tracked!) ? d.tracked! : null,
    free: d.free !== false,
    blueRug: d.blueRug === true,
    melody: [],
    firstPerson: d.firstPerson === true,
    cockpit: d.cockpit === true,
    streets: readStreets(d.streets),
    rail: readRail(d.rail),
    card: readCard(d.card),
    board: readBoardLife(d.board),
    metCat: d.metCat === true,
    ticket: ticketStages.find(stage => stage === d.ticket) ?? 'hidden',
    arcadeBest: {},
    jobs: readJobs(d.jobs),
    ecology: readEcology(d.ecology),
    fairPusher: readCoinPusher(d.fairPusher),
    fairCandy: valid(d.fairCandy,9999) ? Math.floor(d.fairCandy) : 0,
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
  if(life.tracked==='job' && !life.jobs.selected)life.tracked=null;
  if ((life.tracked === 'ticket' || life.tracked === 'encore') && !ticketGoal(life)) life.tracked = null;
  readMailbox(life, d.mailbox);
  return life;
}

export { calendar } from '../simulation/TimeSystem';
export function visit(l: Life, id: NpcId, day: number) {
  if (l.lastVisit[id] === day) return false;
  l.lastVisit[id] = day;
  l.visits[id] = Math.min(5, (l.visits[id] ?? 0) + 1);
  return true;
}
// Use tested pedestrian positions for all seven routines, never a building centroid.
const stops: Record<NpcId, number[]> = {
    ada: [0, 0, 1, 5],
    elio: [1, 6, 0, 1],
    marta: [2, 2, 5, 0],
    nino: [3, 3, 3, 3],
    beppe: [4, 1, 6, 4],
    lidia: [5, 5, 2, 2],
    sara: [6, 4, 4, 6]
};
export function schedule(npc: NpcSpec, hour: number) {
  const slot = hour < 7 ? 3 : hour < 12 ? 1 : hour < 16 ? 2 : hour < 20 ? 0 : 3;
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
