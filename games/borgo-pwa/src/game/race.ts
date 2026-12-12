import type { Localized } from '../data/types';

export interface RaceCheckpoint {
  id: string;
  name: Localized;
  x: number;
  z: number;
  radius: number;
}

export const RACE_START = {
  x: -13.4,
  z: 18.0,
  radius: 3.0
} as const;

/**
 * "Giro del Centro" — a scenic 6-checkpoint timed circuit through historic
 * Fidenza, playable on foot, by bicycle or by car.
 */
export const RACE_CHECKPOINTS: RaceCheckpoint[] = [
  {
    id: 'cp-cavour',
    name: { it: 'Via Cavour', en: 'Via Cavour' },
    x: -125,
    z: -34,
    radius: 7.5
  },
  {
    id: 'cp-porta',
    name: { it: 'Porta di San Donnino', en: 'Porta di San Donnino' },
    x: -304,
    z: -36,
    radius: 7.5
  },
  {
    id: 'cp-duomo',
    name: { it: 'Piazza Duomo', en: 'Piazza Duomo' },
    x: -298,
    z: 6,
    radius: 8.5
  },
  {
    id: 'cp-teatro',
    name: { it: 'Piazza Verdi · Teatro Magnani', en: 'Piazza Verdi · Teatro Magnani' },
    x: -58,
    z: 92,
    radius: 8.5
  },
  {
    id: 'cp-stazione',
    name: { it: 'Piazza della Repubblica · Stazione', en: 'Piazza della Repubblica · Station' },
    x: 162,
    z: -98,
    radius: 9.0
  },
  {
    id: 'cp-finish',
    name: { it: 'Traguardo · Piazza Garibaldi', en: 'Finish · Piazza Garibaldi' },
    x: RACE_START.x,
    z: RACE_START.z,
    radius: 8.0
  }
];

export interface RaceState {
  active: boolean;
  index: number;
  elapsed: number;
}

export type RaceStepResult =
  | { event: 'none' }
  | { event: 'checkpoint'; checkpoint: RaceCheckpoint; index: number; total: number }
  | { event: 'finish'; elapsed: number };

export function createRaceState(): RaceState {
  return { active: false, index: 0, elapsed: 0 };
}

export function startRace(race: RaceState): void {
  race.active = true;
  race.index = 0;
  race.elapsed = 0;
}

export function cancelRace(race: RaceState): void {
  race.active = false;
  race.index = 0;
  race.elapsed = 0;
}

export function currentCheckpoint(race: RaceState): RaceCheckpoint | null {
  if (!race.active) return null;
  return RACE_CHECKPOINTS[race.index] ?? null;
}

export function stepRace(
  race: RaceState,
  dt: number,
  x: number,
  z: number
): RaceStepResult {
  if (!race.active) return { event: 'none' };
  race.elapsed += dt;
  const target = RACE_CHECKPOINTS[race.index];
  if (!target) {
    race.active = false;
    return { event: 'none' };
  }
  if (Math.hypot(target.x - x, target.z - z) > target.radius) {
    return { event: 'none' };
  }
  const reachedIndex = race.index;
  race.index += 1;
  if (race.index >= RACE_CHECKPOINTS.length) {
    const finalTime = race.elapsed;
    race.active = false;
    return { event: 'finish', elapsed: finalTime };
  }
  return {
    event: 'checkpoint',
    checkpoint: target,
    index: reachedIndex + 1,
    total: RACE_CHECKPOINTS.length
  };
}

export function formatLapTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const secStr = secs.toFixed(1).padStart(4, '0');
  return mins > 0 ? `${mins}:${secStr}` : `${secStr}s`;
}
