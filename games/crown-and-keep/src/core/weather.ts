/** What the sky is doing. Only for the eye and the ear: no rule changes with it. */
export const WEATHERS = ['clear', 'dusk', 'rain', 'mist', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];

/** Missions whose story says so, or that look better for it. The others are clear. */
const MISSION_WEATHER: Record<string, Weather> = {
  'border-watch': 'dusk',
  'quarry-road': 'snow',
  'reed-ford': 'mist',
  'ash-wood': 'mist',
  'iron-banner': 'snow',
  'r-pot': 'rain',
  'r-salt': 'mist',
  'r-siege': 'snow',
  'r-garden': 'dusk',
  'r-stamp': 'rain',
};

export function weatherOf(scenarioId: string | null | undefined, seed: number): Weather {
  if (scenarioId) return MISSION_WEATHER[scenarioId] ?? 'clear';
  // Half of the skirmishes are clear.
  return ([...WEATHERS, 'clear', 'clear', 'clear'] as const)[Math.floor(seed / 7) % 8]!;
}

export const parseWeather = (value: unknown): Weather | 'random' => (WEATHERS.includes(value as Weather) ? (value as Weather) : 'random');
