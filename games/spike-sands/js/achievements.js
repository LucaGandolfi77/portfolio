/* Trophies: counters kept across matches plus a list of the ones already earned. Pure: main.js saves `stats` and shows the toasts. */
import { stopsWon, cleared } from './tour.js';
export const emptyStats = () => ({ played: 0, won: 0, aces: 0, stuffs: 0, perfects: 0, beatLegend: false, shutout: false });
export const DEFS = [
  { id: 'firstWin', goal: 1, value: (c) => c.stats.won },
  { id: 'ace', goal: 1, value: (c) => c.stats.aces },
  { id: 'aces10', goal: 10, value: (c) => c.stats.aces },
  { id: 'wall', goal: 5, value: (c) => c.stats.stuffs },
  { id: 'perfect100', goal: 100, value: (c) => c.stats.perfects },
  { id: 'legend', goal: 1, value: (c) => (c.stats.beatLegend ? 1 : 0) },
  { id: 'shutout', goal: 1, value: (c) => (c.stats.shutout ? 1 : 0) },
  { id: 'graduate', goal: 1, value: (c) => (c.tutorialDone ? 1 : 0) },
  { id: 'tourHalf', goal: 3, value: (c) => stopsWon(c.tour) },
  { id: 'tourDone', goal: 1, value: (c) => (cleared(c.tour) ? 1 : 0) },
];
/** Adds a finished match to the counters. summary: {won, level, foeScore, aces, stuffs, perfects}. */
export function addMatch(stats, s) {
  stats.played++; if (s.won) { stats.won++; if (s.level === 'legend') stats.beatLegend = true; if (s.foeScore <= 3) stats.shutout = true; }
  stats.aces += s.aces || 0; stats.stuffs += s.stuffs || 0; stats.perfects += s.perfects || 0; return stats;
}
/** The trophies that are now earned but not yet in `owned`. ctx: {stats, tour, tutorialDone}. */
export const earned = (ctx, owned) => DEFS.filter((d) => !owned.includes(d.id) && d.value(ctx) >= d.goal).map((d) => d.id);
/** Every trophy with its progress 0..1 and whether it is owned (for the trophies screen). */
export const progress = (ctx, owned) => DEFS.map((d) => ({ id: d.id, goal: d.goal, value: Math.min(d.goal, d.value(ctx)), done: owned.includes(d.id), pct: Math.min(1, d.value(ctx) / d.goal) }));
