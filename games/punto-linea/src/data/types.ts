export interface Loc {
  it: string;
  en: string;
}

export interface MorseContext {
  /** Plain message received in the story, encoded with encodeMorse when shown. */
  message: string;
  choices: string[];
  answer: string;
  explain: Loc;
}

export interface Lesson {
  id: string;
  night: number;
  title: Loc;
  brief: Loc;
  /** Focus symbols: letters, digits, punctuation, prosigns or short words. */
  symbols: string[];
  /** Items played/heard in the lesson (defaults to symbols). */
  drills: string[];
  /** Candidate list for recognition drills (defaults to symbols). */
  vocabulary?: string[];
  /** Targets for the key phase (defaults to the first two symbols). */
  write?: string[];
  context: MorseContext;
}

export interface StoryLine {
  who: SpeakerId;
  text: Loc;
  /** Optional camera focus for the diorama. */
  focus?: FocusTarget;
}

export type FocusTarget = "overview" | "radio" | "key" | "window" | "stove" | "cat" | "viola";

export type StoryBlock =
  | { kind: "scene"; id: string; lines: StoryLine[] }
  | { kind: "lesson"; id: string }
  | { kind: "finale"; id: string };

export type SpeakerId = "narrator" | "viola" | "bianca" | "sandro" | "michele" | "briciola";

export interface Night {
  id: string;
  number: number;
  title: Loc;
  subtitle: Loc;
  epigraph: Loc;
  /** Localized date label. */
  date: Loc;
  mood: "clear" | "soft" | "storm" | "blizzard" | "dawn";
  blocks: StoryBlock[];
  outro: StoryLine[];
}

export interface StoryNote {
  id: string;
  title: Loc;
  text: Loc;
  /** Unlocks after completing this night (1-5). */
  night: number;
  /** Optional extra requirement: this lesson id must be completed. */
  lesson?: string;
}

export interface SaveProgress {
  version: number;
  startedAt: number;
  updatedAt: number;
  night: number;
  blockIndex: number;
  completedLessons: string[];
  lessonScores: Record<string, number>;
  solvedContexts: string[];
  notes: string[];
  /** Collected Ronciglio polaroids (one per finished night). */
  polaroids: string[];
  /** Listening/practice milliseconds per local YYYY-MM-DD day. */
  activity: Record<string, number>;
  flags: {
    introSeen: boolean;
    endingSeen: boolean;
    storyDone: boolean;
    lastCode?: string;
  };
  /** Stats for the ending variants and practice screen. */
  stats: {
    signalsHeard: number;
    signalsSent: number;
    correct: number;
    mistakes: number;
    keyPresses: number;
    listeningMs: number;
  };
}

export interface MasteryEntry {
  level: number; // 0..5
  attempts: number;
  correct: number;
  streak: number;
  lastSeen: number;
  /** Signal-clock value when this symbol is due for review. */
  due: number;
}

export type MasteryMap = Record<string, MasteryEntry>;

export interface SaveData {
  progress: SaveProgress;
  mastery: MasteryMap;
  reviewQueue: string[];
  bestSpeedWpm: number;
}

export interface Settings {
  lang: "it" | "en";
  volume: number;
  tone: number;
  wpm: number;
  farnsworth: number;
  lightsOnly: boolean;
  largeText: boolean;
  leftHanded: boolean;
  reducedMotion: boolean | "auto";
}

export interface PracticeResult {
  id: string;
  date: number;
  mode: "speed" | "free" | "qso" | "daily" | "review" | "dictation";
  score: number;
  total: number;
  wpm: number;
}

export interface PracticeState {
  dailySeed: string;
  dailyDone: string;
  history: PracticeResult[];
}
