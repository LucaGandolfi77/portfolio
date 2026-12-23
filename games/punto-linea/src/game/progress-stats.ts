import { DIGITS, LETTERS, PROSIGN_KEYS, PUNCTUATION } from "../data/morse";
import { DICTATION_TAPES, POLAROIDS } from "../data/extras";
import type { MasteryMap, PracticeState, SaveData, Settings } from "../data/types";
import { dayKey, masteryOf } from "./review";

/** Adds listening/practice milliseconds to the local daily activity log. */
export function logActivity(save: SaveData, ms: number, day: string = dayKey()): void {
  if (!Number.isFinite(ms) || ms <= 0) return;
  save.progress.activity[day] = Math.min(86_400_000, (save.progress.activity[day] ?? 0) + Math.round(ms));
}

export function dayMs(save: SaveData, day: string = dayKey()): number {
  return save.progress.activity[day] ?? 0;
}

export function dayMinutes(save: SaveData, day: string = dayKey()): number {
  return Math.floor(dayMs(save, day) / 60_000);
}

function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}

/** Consecutive active days, counting today or (if today is still empty) yesterday. */
export function streakDays(activity: Record<string, number>, today: string = dayKey()): number {
  let cursor = today;
  if (!(activity[today] > 0)) cursor = shiftDay(today, -1);
  let streak = 0;
  for (let i = 0; i < 366; i += 1) {
    if ((activity[cursor] ?? 0) > 0) {
      streak += 1;
      cursor = shiftDay(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export interface HeatCell {
  date: string;
  ms: number;
  minutes: number;
  /** 0 none, 1 light, 2 medium, 3 strong */
  level: 0 | 1 | 2 | 3;
  isToday: boolean;
}

export function heatmapDays(activity: Record<string, number>, days = 28, today: string = dayKey()): HeatCell[] {
  const cells: HeatCell[] = [];
  const count = Math.max(1, Math.round(days));
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = shiftDay(today, -i);
    const ms = activity[date] ?? 0;
    const level: HeatCell["level"] = ms <= 0 ? 0 : ms < 120_000 ? 1 : ms < 300_000 ? 2 : 3;
    cells.push({ date, ms, minutes: Math.floor(ms / 60_000), level, isToday: date === today });
  }
  return cells;
}

export interface GroupMastery {
  id: "letters" | "digits" | "punctuation" | "prosigns";
  total: number;
  sum: number;
  percent: number;
}

export function groupMastery(mastery: MasteryMap): GroupMastery[] {
  const groups: Array<{ id: GroupMastery["id"]; symbols: string[] }> = [
    { id: "letters", symbols: LETTERS },
    { id: "digits", symbols: DIGITS },
    { id: "punctuation", symbols: PUNCTUATION },
    { id: "prosigns", symbols: PROSIGN_KEYS }
  ];
  return groups.map((g) => {
    const sum = g.symbols.reduce((acc, sym) => acc + masteryOf(mastery, sym).level, 0);
    return { id: g.id, total: g.symbols.length, sum, percent: Math.round((sum / (g.symbols.length * 5)) * 100) };
  });
}

/** Weakest seen symbols first: lower mastery, lower accuracy, older practice. */
export function weakestSymbols(mastery: MasteryMap, limit = 8): string[] {
  return Object.entries(mastery)
    .filter(([, e]) => e.attempts > 0)
    .sort(([sa, a], [sb, b]) => {
      const accA = a.attempts ? a.correct / a.attempts : 0;
      const accB = b.attempts ? b.correct / b.attempts : 0;
      return a.level - b.level || accA - accB || a.lastSeen - b.lastSeen || sa.localeCompare(sb);
    })
    .slice(0, Math.max(0, limit))
    .map(([sym]) => sym);
}

export interface WpmSuggestion {
  wpm: number;
  reason: "up" | "down" | "keep";
}

/** Gentle WPM suggestion based on accuracy and how many symbols are solid. */
export function suggestedWpm(save: SaveData, settings: Pick<Settings, "wpm">): WpmSuggestion {
  const current = Math.max(5, Math.min(12, settings.wpm));
  const { correct, mistakes } = save.progress.stats;
  const total = correct + mistakes;
  const accuracy = total > 0 ? correct / total : 1;
  const solid = Object.values(save.mastery).filter((e) => e.level >= 4).length;
  if (total >= 12 && accuracy >= 0.88 && solid >= 6 && current < 12) {
    return { wpm: Math.min(12, current + 0.5), reason: "up" };
  }
  if (total >= 10 && accuracy < 0.62 && current > 5) {
    return { wpm: Math.max(5, current - 0.5), reason: "down" };
  }
  return { wpm: current, reason: "keep" };
}

export function unlockedTapes(save: SaveData): string[] {
  return DICTATION_TAPES.filter((t) => save.progress.completedLessons.includes(t.unlockLesson)).map((t) => t.id);
}

export function dictationCompletions(practice: PracticeState): number {
  return practice.history.filter((r) => r.mode === "dictation").length;
}

export interface GoalProgress {
  id: "daily" | "dictation" | "polaroids";
  done: boolean;
  value: number;
  target: number;
}

export function softGoals(save: SaveData, practice: PracticeState, today: string = dayKey()): GoalProgress[] {
  const minutes = dayMs(save, today) / 60_000;
  const dictations = dictationCompletions(practice);
  return [
    { id: "daily", done: minutes >= 5, value: Math.min(5, Math.floor(minutes)), target: 5 },
    { id: "dictation", done: dictations >= 3, value: Math.min(3, dictations), target: 3 },
    { id: "polaroids", done: save.progress.polaroids.length >= POLAROIDS.length, value: Math.min(POLAROIDS.length, save.progress.polaroids.length), target: POLAROIDS.length }
  ];
}
