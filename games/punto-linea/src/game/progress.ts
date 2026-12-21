import {
  ENDING_CODES,
  ENDING_VARIANTS,
  LESSON_BY_ID,
  LESSONS,
  NIGHTS,
  NOTES
} from "../data/story";
import type { EndingVariant } from "../data/story";
import type { Night, SaveData, StoryBlock } from "../data/types";
import { POLAROIDS } from "../data/extras";
import { recordAttempt } from "./review";

export type AdvanceResult = "continue" | "night-end" | "story-end";

export function currentNight(save: SaveData): Night {
  return NIGHTS[Math.max(0, Math.min(NIGHTS.length - 1, save.progress.night - 1))];
}

export function currentBlock(save: SaveData): StoryBlock | null {
  const night = currentNight(save);
  return night.blocks[save.progress.blockIndex] ?? null;
}

export function signalClock(save: SaveData): number {
  return save.progress.stats.signalsHeard + save.progress.stats.signalsSent + save.progress.stats.correct + save.progress.stats.mistakes;
}

/** Advances to the next block; returns night-end when the outro should play. */
export function advanceBlock(save: SaveData): AdvanceResult {
  const night = currentNight(save);
  const next = save.progress.blockIndex + 1;
  if (next >= night.blocks.length) {
    save.progress.blockIndex = night.blocks.length;
    return save.progress.night >= NIGHTS.length ? "story-end" : "night-end";
  }
  save.progress.blockIndex = next;
  return "continue";
}

export function lessonNumber(id: string): number {
  return LESSONS.findIndex((l) => l.id === id) + 1;
}

export interface LessonCompletion {
  firstTime: boolean;
  newNotes: string[];
  nightEnded: boolean;
  storyEnded: boolean;
}

/** Marks a lesson completed and advances past its story block. */
export function completeLesson(save: SaveData, lessonId: string, score: number, now: number = Date.now()): LessonCompletion {
  const firstTime = !save.progress.completedLessons.includes(lessonId);
  if (firstTime) save.progress.completedLessons.push(lessonId);
  save.progress.lessonScores[lessonId] = Math.max(score, save.progress.lessonScores[lessonId] ?? 0);
  save.progress.updatedAt = now;
  let advanced: AdvanceResult = "continue";
  const block = currentBlock(save);
  if (block?.kind === "lesson" && block.id === lessonId) advanced = advanceBlock(save);
  const newNotes = unlockNotes(save);
  return {
    firstTime,
    newNotes,
    nightEnded: advanced === "night-end" || advanced === "story-end",
    storyEnded: advanced === "story-end"
  };
}

/** Unlocks diary notes earned from nights and lessons. Returns new note titles. */
export function unlockNotes(save: SaveData): string[] {
  const completedNight = save.progress.flags.storyDone ? NIGHTS.length : save.progress.night - 1;
  const fresh: string[] = [];
  for (const note of NOTES) {
    if (save.progress.notes.includes(note.id)) continue;
    const nightOk = save.progress.flags.storyDone || note.night <= completedNight;
    const lessonOk = note.lesson ? save.progress.completedLessons.includes(note.lesson) : false;
    // The first note unlocks as soon as night one starts being played.
    if (nightOk || lessonOk) {
      save.progress.notes.push(note.id);
      fresh.push(note.title.it);
    }
  }
  return fresh;
}

/** Advances after the night outro is dismissed. */
export function finishNight(save: SaveData, now: number = Date.now()): { finishedNight: number; storyDone: boolean; newNotes: string[]; polaroid: string | null } {
  const finishedNight = save.progress.night;
  const wasDone = save.progress.flags.storyDone;
  let polaroid: string | null = null;
  const pol = POLAROIDS.find((item) => item.night === finishedNight);
  if (pol && !save.progress.polaroids.includes(pol.id)) {
    save.progress.polaroids.push(pol.id);
    polaroid = pol.id;
  }
  if (save.progress.night < NIGHTS.length) {
    save.progress.night += 1;
    save.progress.blockIndex = 0;
  } else {
    save.progress.blockIndex = 0;
    if (!wasDone) {
      save.progress.flags.storyDone = true;
      save.progress.flags.endingSeen = true;
    }
  }
  save.progress.updatedAt = now;
  // Unlock the notes of the night just finished.
  const fresh: string[] = [];
  for (const note of NOTES) {
    if (save.progress.notes.includes(note.id)) continue;
    if (note.night <= finishedNight && !note.lesson) {
      save.progress.notes.push(note.id);
      fresh.push(note.title.it);
    }
  }
  return { finishedNight, storyDone: save.progress.flags.storyDone, newNotes: fresh, polaroid };
}

export interface EndingEvaluation {
  codes: string[];
  variants: EndingVariant[];
  masteredCount: number;
  contextsSolved: number;
  allSeeds: boolean;
}

export function countWords(save: SaveData, minLevel = 4): number {
  return Object.values(save.mastery).filter((entry) => entry.level >= minLevel).length;
}

/** Computes the variable parts of the ending "Aria Serena". */
export function evaluateEnding(save: SaveData): EndingEvaluation {
  const masteredCount = countWords(save, 4);
  const contextsSolved = save.progress.solvedContexts.length;
  const variants: EndingVariant[] = [];
  variants.push(ENDING_VARIANTS.find((v) => v.id === (masteredCount >= 18 ? "master" : "patient"))!);
  variants.push(ENDING_VARIANTS.find((v) => v.id === (contextsSolved >= 12 ? "plaque" : "lantern"))!);
  return {
    codes: ENDING_CODES,
    variants,
    masteredCount,
    contextsSolved,
    allSeeds: masteredCount >= 18 && contextsSolved >= 12
  };
}

export function recordSignal(
  save: SaveData,
  symbol: string,
  correct: boolean,
  now: number = Date.now()
): { delta: number; levelledUp: boolean; level: number } {
  const clock = signalClock(save);
  const outcome = recordAttempt(save.mastery, symbol, correct, clock, now);
  save.progress.updatedAt = now;
  if (correct) save.progress.stats.correct += 1;
  else save.progress.stats.mistakes += 1;
  return { delta: outcome.delta, levelledUp: outcome.levelledUp, level: outcome.entry.level };
}

export function markContextSolved(save: SaveData, lessonId: string): boolean {
  if (save.progress.solvedContexts.includes(lessonId)) return false;
  save.progress.solvedContexts.push(lessonId);
  return true;
}

export function lessonSymbolsPool(nightLimit = 5, completed?: Set<string>): string[] {
  const pool = new Set<string>();
  for (const lesson of LESSONS) {
    if (lesson.night > nightLimit) continue;
    if (completed && !completed.has(lesson.id)) continue;
    for (const sym of lesson.symbols) pool.add(sym);
  }
  return [...pool];
}

export function lessonsForNight(night: number): string[] {
  return NIGHTS[night - 1].blocks.filter((b) => b.kind === "lesson").map((b) => (b as { id: string }).id);
}

export function allLessonIds(): string[] {
  return LESSONS.map((l) => l.id);
}

export function getLesson(id: string) {
  return LESSON_BY_ID[id];
}
