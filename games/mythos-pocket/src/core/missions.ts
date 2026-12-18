import { CARD_MAP, type CardDef } from '../data/cards.ts';
import { PANTHEONS, type PantheonId } from '../data/pantheons.ts';
import type { PlayerId } from './battle-types.ts';
import type { PlayerProfile } from './collection.ts';
import { createRng } from './rng.ts';

export type MissionKind = 'wins' | 'pact' | 'surge' | 'draft' | 'campaign';

export interface DailyMission {
  id: string;
  kind: MissionKind;
  pantheon?: PantheonId;
  target: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  rewardDust: number;
}

export interface DailyMissionState {
  date: string;
  missions: DailyMission[];
}

export interface MissionRewardSummary {
  completedIds: string[];
  dust: number;
}

export interface MissionMatchEvent {
  mode: 'quick' | 'campaign' | 'draft' | 'daily';
  winner: PlayerId | 'draw';
  deckIds: string[];
  surged: boolean;
}

type Locale = 'en' | 'it';

const PANTHEON_IDS: PantheonId[] = ['olympus', 'asgard', 'duat', 'jade'];
const SPECIAL_KINDS: MissionKind[] = ['surge', 'draft', 'campaign'];

/** Deterministic three-mission board for a calendar date (UTC key). */
export function dailyMissionsForDate(dateKey: string): DailyMission[] {
  const rng = createRng(`missions:${dateKey}`);
  const pantheon = PANTHEON_IDS[rng.int(0, PANTHEON_IDS.length - 1)];
  const special = SPECIAL_KINDS[rng.int(0, SPECIAL_KINDS.length - 1)];
  return [
    {
      id: 'wins',
      kind: 'wins',
      target: 2,
      progress: 0,
      completed: false,
      claimed: false,
      rewardDust: 60,
    },
    {
      id: `pact_${pantheon}`,
      kind: 'pact',
      pantheon,
      target: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardDust: 55,
    },
    {
      id: special,
      kind: special,
      target: 1,
      progress: 0,
      completed: false,
      claimed: false,
      rewardDust: 75,
    },
  ];
}

export function ensureDailyMissions(
  profile: PlayerProfile,
  dateKey: string
): DailyMissionState {
  if (
    profile.dailyMissions &&
    profile.dailyMissions.date === dateKey &&
    profile.dailyMissions.missions.length > 0
  ) {
    return profile.dailyMissions;
  }
  profile.dailyMissions = {
    date: dateKey,
    missions: dailyMissionsForDate(dateKey),
  };
  return profile.dailyMissions;
}

export function missionTitle(mission: DailyMission, lang: Locale): string {
  switch (mission.kind) {
    case 'wins':
      return lang === 'it' ? 'Trionfo Doppio' : 'Twofold Triumph';
    case 'pact': {
      const god = PANTHEONS[mission.pantheon ?? 'olympus'].name[lang];
      return lang === 'it' ? `Patto di ${god}` : `Pact of ${god}`;
    }
    case 'surge':
      return lang === 'it' ? 'Azzardo del Surge' : 'Surge Gambit';
    case 'draft':
      return lang === 'it' ? 'Draftista dell’Arena' : 'Arena Draftsman';
    case 'campaign':
      return lang === 'it' ? 'Viandante del Sentiero' : 'Road Walker';
  }
}

export function missionDescription(mission: DailyMission, lang: Locale): string {
  switch (mission.kind) {
    case 'wins':
      return lang === 'it'
        ? 'Vinci 2 duelli in qualsiasi arena.'
        : 'Win 2 duels in any arena.';
    case 'pact': {
      const god = PANTHEONS[mission.pantheon ?? 'olympus'].name[lang];
      return lang === 'it'
        ? `Vinci un duello con almeno 4 carte ${god} nel mazzo.`
        : `Win a duel with at least 4 ${god} cards in your deck.`;
    }
    case 'surge':
      return lang === 'it'
        ? 'Vinci un duello dopo aver girato almeno una volta il Globo Surge.'
        : 'Win a duel after turning the Surge Orb at least once.';
    case 'draft':
      return lang === 'it'
        ? 'Vinci un duello nella Draft Arena.'
        : 'Win a duel in Draft Arena.';
    case 'campaign':
      return lang === 'it'
        ? 'Vinci un duello sul Sentiero del Pantheon.'
        : 'Win a duel on the Pantheon Road.';
  }
}

function deckPantheonCount(deckIds: string[], pantheon: PantheonId | undefined): number {
  if (!pantheon) return 0;
  return deckIds.reduce((count, id) => {
    const def: CardDef | undefined = CARD_MAP[id];
    return count + (def?.pantheon === pantheon ? 1 : 0);
  }, 0);
}

function missionSatisfied(mission: DailyMission, event: MissionMatchEvent): boolean {
  switch (mission.kind) {
    case 'wins':
      return mission.progress >= mission.target;
    case 'pact':
      return deckPantheonCount(event.deckIds, mission.pantheon) >= 4;
    case 'surge':
      return event.surged;
    case 'draft':
      return event.mode === 'draft';
    case 'campaign':
      return event.mode === 'campaign';
  }
}

/**
 * Advances today's missions after a duel ends. Only a player win counts;
 * completed missions are claimed automatically and pay Stardust once.
 */
export function recordMissionResult(
  profile: PlayerProfile,
  event: MissionMatchEvent,
  dateKey: string
): MissionRewardSummary {
  const summary: MissionRewardSummary = { completedIds: [], dust: 0 };
  if (event.winner !== 'player') return summary;
  const state = ensureDailyMissions(profile, dateKey);

  for (const mission of state.missions) {
    if (mission.completed) continue;
    if (mission.kind === 'wins') {
      mission.progress = Math.min(mission.target, mission.progress + 1);
    } else if (missionSatisfied(mission, event)) {
      mission.progress = mission.target;
    }
    if (missionSatisfied(mission, event)) {
      mission.completed = true;
      mission.progress = mission.target;
      if (!mission.claimed) {
        mission.claimed = true;
        profile.stardust += mission.rewardDust;
        summary.completedIds.push(mission.id);
        summary.dust += mission.rewardDust;
      }
    }
  }
  return summary;
}
