import { describe, expect, it } from 'vitest';
import { createInitialProfile } from '../src/core/collection.ts';
import {
  dailyMissionsForDate,
  ensureDailyMissions,
  missionDescription,
  missionTitle,
  recordMissionResult,
  type DailyMissionState,
} from '../src/core/missions.ts';
import { CARDS } from '../src/data/cards.ts';
import type { PantheonId } from '../src/data/pantheons.ts';

const PAN = ['olympus', 'asgard', 'duat', 'jade'] as const;

function deckForPantheon(pantheon: PantheonId): string[] {
  return CARDS.filter((c) => c.pantheon === pantheon)
    .slice(0, 12)
    .map((c) => c.id);
}

function deckWithoutPantheon(pantheon: PantheonId): string[] {
  const other = PAN.find((p) => p !== pantheon)!;
  return deckForPantheon(other);
}

function findDate(predicate: (state: DailyMissionState) => boolean): string {
  for (let i = 0; i < 180; i++) {
    const date = new Date(Date.UTC(2026, 0, 1 + i));
    const key = date.toISOString().slice(0, 10);
    const state: DailyMissionState = { date: key, missions: dailyMissionsForDate(key) };
    if (predicate(state)) return key;
  }
  throw new Error('No date matched mission predicate');
}

describe('Daily missions', () => {
  it('generates the same three localized missions for a date', () => {
    const a = dailyMissionsForDate('2026-12-18');
    const b = dailyMissionsForDate('2026-12-18');
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((m) => m.id)).size).toBe(3);
    expect(a.map((m) => m.kind)).toContain('wins');
    expect(a.map((m) => m.kind)).toContain('pact');
    expect(['surge', 'draft', 'campaign']).toContain(a[2].kind);
    for (const mission of a) {
      expect(missionTitle(mission, 'en')).toBeTruthy();
      expect(missionTitle(mission, 'it')).toBeTruthy();
      expect(missionDescription(mission, 'en')).toBeTruthy();
      expect(missionDescription(mission, 'it')).toBeTruthy();
      expect(missionDescription(mission, 'it')).not.toBe(missionDescription(mission, 'en'));
    }
  });

  it('seeds a persistent board per date and resets on a new day', () => {
    const profile = createInitialProfile(1000);
    const first = ensureDailyMissions(profile, '2026-12-18');
    expect(ensureDailyMissions(profile, '2026-12-18')).toBe(first);
    first.missions[0].progress = 1;
    ensureDailyMissions(profile, '2026-12-18');
    expect(profile.dailyMissions?.missions[0].progress).toBe(1);
    const next = ensureDailyMissions(profile, '2026-12-19');
    expect(next).not.toBe(first);
    expect(next.date).toBe('2026-12-19');
    expect(next.missions.every((m) => m.progress === 0 && !m.completed)).toBe(true);
  });

  it('counts wins, auto-claims rewards once, and ignores losses', () => {
    const date = findDate((s) => s.missions[2].kind !== 'surge');
    const profile = createInitialProfile(1000);
    const state = ensureDailyMissions(profile, date);
    const pact = state.missions.find((m) => m.kind === 'pact')!;
    const deck = deckWithoutPantheon(pact.pantheon!);
    const dustBefore = profile.stardust;

    const loss = recordMissionResult(
      profile,
      { mode: 'quick', winner: 'ai', deckIds: deck, surged: false },
      date
    );
    expect(loss).toEqual({ completedIds: [], dust: 0 });
    expect(profile.stardust).toBe(dustBefore);

    const first = recordMissionResult(
      profile,
      { mode: 'quick', winner: 'player', deckIds: deck, surged: false },
      date
    );
    expect(first.completedIds).toEqual([]);
    expect(state.missions.find((m) => m.kind === 'wins')!.progress).toBe(1);

    const second = recordMissionResult(
      profile,
      { mode: 'quick', winner: 'player', deckIds: deck, surged: false },
      date
    );
    expect(second.completedIds).toContain('wins');
    expect(second.dust).toBeGreaterThanOrEqual(60);
    const dustAfterTwo = profile.stardust;
    expect(dustAfterTwo).toBeGreaterThan(dustBefore);

    const third = recordMissionResult(
      profile,
      { mode: 'quick', winner: 'player', deckIds: deck, surged: false },
      date
    );
    expect(third.completedIds).toEqual([]);
    expect(third.dust).toBe(0);
    expect(profile.stardust).toBe(dustAfterTwo);
  });

  it('completes the pantheon pact only with 4+ cards of that pantheon', () => {
    const date = findDate((s) => s.missions[2].kind === 'draft');
    const pantheon = dailyMissionsForDate(date).find((m) => m.kind === 'pact')!.pantheon!;
    const mixed = [
      ...deckForPantheon(pantheon).slice(0, 3),
      ...deckForPantheon(PAN.find((p) => p !== pantheon)!).slice(0, 9),
    ];

    const wrongProfile = createInitialProfile(1000);
    const wrongState = ensureDailyMissions(wrongProfile, date);
    const pact = wrongState.missions.find((m) => m.kind === 'pact')!;
    const wrong = recordMissionResult(
      wrongProfile,
      { mode: 'quick', winner: 'player', deckIds: mixed, surged: false },
      date
    );
    expect(wrong.completedIds).not.toContain(pact.id);
    expect(pact.completed).toBe(false);

    const profile = createInitialProfile(1000);
    ensureDailyMissions(profile, date);
    const dustBefore = profile.stardust;
    const right = recordMissionResult(
      profile,
      { mode: 'quick', winner: 'player', deckIds: deckForPantheon(pantheon), surged: false },
      date
    );
    expect(right.completedIds).toEqual([pact.id]);
    expect(right.dust).toBe(55);
    expect(profile.stardust).toBe(dustBefore + 55);
    expect(profile.dailyMissions?.missions.find((m) => m.id === pact.id)?.claimed).toBe(true);
  });

  it('handles rotated Surge, Draft and Pantheon Road missions', () => {
    const surgeDate = findDate((s) => s.missions[2].kind === 'surge');
    const surgeProfile = createInitialProfile(1000);
    const surgeState = ensureDailyMissions(surgeProfile, surgeDate);
    recordMissionResult(
      surgeProfile,
      { mode: 'quick', winner: 'player', deckIds: deckWithoutPantheon(surgeState.missions[1].pantheon!), surged: false },
      surgeDate
    );
    expect(surgeState.missions[2].completed).toBe(false);
    recordMissionResult(
      surgeProfile,
      { mode: 'quick', winner: 'player', deckIds: deckWithoutPantheon(surgeState.missions[1].pantheon!), surged: true },
      surgeDate
    );
    expect(surgeState.missions[2].completed).toBe(true);
    expect(surgeState.missions[2].claimed).toBe(true);

    const draftDate = findDate((s) => s.missions[2].kind === 'draft');
    const draftProfile = createInitialProfile(1000);
    const draftState = ensureDailyMissions(draftProfile, draftDate);
    recordMissionResult(
      draftProfile,
      { mode: 'quick', winner: 'player', deckIds: deckWithoutPantheon(draftState.missions[1].pantheon!), surged: false },
      draftDate
    );
    expect(draftState.missions[2].completed).toBe(false);
    recordMissionResult(
      draftProfile,
      { mode: 'draft', winner: 'player', deckIds: deckWithoutPantheon(draftState.missions[1].pantheon!), surged: false },
      draftDate
    );
    expect(draftState.missions[2].completed).toBe(true);

    const campaignDate = findDate((s) => s.missions[2].kind === 'campaign');
    const campaignProfile = createInitialProfile(1000);
    const campaignState = ensureDailyMissions(campaignProfile, campaignDate);
    recordMissionResult(
      campaignProfile,
      { mode: 'quick', winner: 'player', deckIds: deckWithoutPantheon(campaignState.missions[1].pantheon!), surged: false },
      campaignDate
    );
    expect(campaignState.missions[2].completed).toBe(false);
    recordMissionResult(
      campaignProfile,
      { mode: 'campaign', winner: 'player', deckIds: deckWithoutPantheon(campaignState.missions[1].pantheon!), surged: false },
      campaignDate
    );
    expect(campaignState.missions[2].completed).toBe(true);
  });
});
