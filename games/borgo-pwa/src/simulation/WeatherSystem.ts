export const forecasts = ['clear', 'rain', 'fog', 'snow'] as const;
export type Weather = (typeof forecasts)[number];
export function weatherAt(day: number, minute: number, season: number, override?: Weather): Weather {
  if (override) return override;
  const phase = (day + Math.floor(minute / 180) + 3) % 8;
  if (season === 3) return 'snow';
  if (phase === 2 || phase === 6) return 'rain';
  return phase === 4 || (minute > 300 && minute < 480) ? 'fog' : 'clear';
}
