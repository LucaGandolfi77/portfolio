export const forecasts = ['clear', 'rain', 'fog', 'snow'] as const;
export type Weather = (typeof forecasts)[number];

/**
 * «La nebbia della Bassa»: on two autumn and winter mornings out of three the Po plain fills
 * with fog from 5:00 to 10:30. It comes before the winter snow, which keeps the afternoons.
 */
export const BASSA_MORNING = [300, 630] as const;
const bassaMorning = (day: number, minute: number, season: number) =>
  season >= 2 && minute >= BASSA_MORNING[0] && minute < BASSA_MORNING[1] && day % 3 !== 1;

/** A story can bring the fog for the length of a mission (the player's own setting is kept). */
let storyWeather: Weather | null = null;
export function setStoryWeather(weather: Weather | null): void {
  storyWeather = weather;
}
export const storyWeatherNow = (): Weather | null => storyWeather;

export function weatherAt(day: number, minute: number, season: number, override?: Weather): Weather {
  if (storyWeather) return storyWeather;
  if (override) return override;
  if (bassaMorning(day, minute, season)) return 'fog';
  const phase = (day + Math.floor(minute / 180) + 3) % 8;
  if (season === 3) return 'snow';
  if (phase === 2 || phase === 6) return 'rain';
  return phase === 4 || (minute > 300 && minute < 480) ? 'fog' : 'clear';
}

/**
 * How thick the fog is: 1 for the Bassa mornings of autumn and winter (and a story's fog), when
 * you see 60–70 metres; 0.45 for the light fog of other days; 0 without fog.
 */
export function fogDensity(weather: Weather, day: number, minute: number, season: number): number {
  if (weather !== 'fog') return 0;
  if (storyWeather === 'fog' || bassaMorning(day, minute, season)) return 1;
  return season >= 2 && minute >= BASSA_MORNING[0] && minute < BASSA_MORNING[1] ? 1 : 0.45;
}
/** Visibility in metres for a fog density: about 75 m in the thick Bassa fog. */
export const fogReach = (density: number): number => (density >= 1 ? 70 : density > 0 ? 215 : Infinity);
