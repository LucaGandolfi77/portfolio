import { LightingPreset } from '../types';
import { DAILY_FINISH_DIST } from './terrain';

export type DailyThemeKey = 'daily.theme.noon' | 'daily.theme.sunset' | 'daily.theme.night';

export interface DailyConfig {
  /** Local calendar day in YYYY-MM-DD form. */
  dateKey: string;
  /** Deterministic layout seed fed to the terrain feature generator. */
  seed: number;
  /** Theme of the day: lighting preset locked for the Daily run. */
  lighting: LightingPreset;
  themeKey: DailyThemeKey;
  /** Daily course length in metres (always ends at the finish arch). */
  finishDist: number;
}

/** Lights rotate daily so every day looks different while staying deterministic. */
const DAILY_LIGHTING_ORDER: readonly LightingPreset[] = ['sunset', 'noon', 'night'];

/** Local calendar date key (not UTC) so "today" matches the player's day. */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function dateKeyToUtcMs(dateKey: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const ts = Date.UTC(y, mo - 1, d);
  const dt = new Date(ts);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return ts;
}

export function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && dateKeyToUtcMs(value) !== null;
}

/** Days since the Unix epoch for a valid YYYY-MM-DD key (0 for invalid input). */
export function dayIndexFor(dateKey: string): number {
  const ts = dateKeyToUtcMs(dateKey);
  return ts === null ? 0 : Math.floor(ts / 86_400_000);
}

/** True when nextKey is exactly the calendar day after prevKey. */
export function isPreviousDay(prevKey: string, nextKey: string): boolean {
  const a = dateKeyToUtcMs(prevKey);
  const b = dateKeyToUtcMs(nextKey);
  return a !== null && b !== null && b - a === 86_400_000;
}

/** FNV-1a hash of the date key → deterministic non-zero layout seed. */
export function dailySeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const seed = (h >>> 0) % 1_000_000;
  return seed === 0 ? 1 : seed;
}

/** Everything that defines the Daily Descent for a given calendar day. */
export function dailyConfig(dateKey: string = localDateKey()): DailyConfig {
  const day = dayIndexFor(dateKey);
  const idx = ((day % DAILY_LIGHTING_ORDER.length) + DAILY_LIGHTING_ORDER.length) % DAILY_LIGHTING_ORDER.length;
  const lighting = DAILY_LIGHTING_ORDER[idx]!;
  return {
    dateKey,
    seed: dailySeed(dateKey),
    lighting,
    themeKey: `daily.theme.${lighting}` as DailyThemeKey,
    finishDist: DAILY_FINISH_DIST
  };
}
