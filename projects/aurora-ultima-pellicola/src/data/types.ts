export type Lang = "it" | "en";

export interface Localized {
  it: string;
  en: string;
}

export type ChapterId = "cabina" | "paese" | "biglietto" | "brucia" | "luce";
export type CharacterId = "ada" | "ettore" | "nino" | "pia" | "mimo" | "narrator";
export type EndingId = "ultimo" | "copia" | "bruciato" | "aurora";
export type FinalChoice = "ultimo" | "copia" | "proietta";

export interface Character {
  id: CharacterId;
  name: Localized;
  role: Localized;
  color: number;
  accent: number;
  bio: Localized;
}

export interface Effects {
  facts?: string[];
  flags?: string[];
  removeFlags?: string[];
}

export interface Requirements {
  facts?: string[];
  flags?: string[];
  /** Numero massimo di giunte (riavvolgimenti) ammesso. */
  maxRewinds?: number;
  /** Numero minimo di giunte (riavvolgimenti) richiesto. */
  minRewinds?: number;
}

export interface StoryChoice {
  id: string;
  text: Localized;
  requires?: Requirements;
  lockedHint?: Localized;
  effects?: Effects;
  next?: string;
  ending?: EndingId;
  tone?: "gentle" | "bold" | "memory" | "final";
}

/** Variante di battuta condizionata da fotogrammi, flag o giunte. */
export interface NodeVariant {
  requires: Requirements;
  text: Localized;
}

export interface StoryNode {
  id: string;
  speaker: CharacterId;
  text: Localized;
  effects?: Effects;
  next?: string;
  choices?: StoryChoice[];
  rewindHint?: Localized;
  /** La prima variante i cui requisiti sono soddisfatti sostituisce il testo. */
  variants?: NodeVariant[];
}

export interface Dialogue {
  id: string;
  chapter: ChapterId;
  title: Localized;
  start: string;
  nodes: StoryNode[];
  onEnd?: Effects;
  retryable?: boolean;
}

export interface Hotspot {
  id: string;
  chapter: ChapterId;
  label: Localized;
  hint: Localized;
  position: [number, number, number];
  radius: number;
  dialogueId?: string;
  kind?: "talk" | "look" | "sit" | "journal";
}

export interface ActorPlacement {
  character: CharacterId;
  position: [number, number];
  rotation?: number;
}

export interface ChapterPalette {
  sky: number;
  fog: number;
  ground: number;
  water: number;
  sun: number;
  ambient: number;
  accent: number;
}

export interface ChapterScene {
  kind: "booth" | "piazza" | "hall";
  /** 0 = nessuna pioggia, altrimenti intensità relativa. */
  rain: number;
  dust: number;
  beam: number;
  smoke: number;
}

export interface Chapter {
  id: ChapterId;
  number: number;
  title: Localized;
  subtitle: Localized;
  location: Localized;
  objective: Localized;
  palette: ChapterPalette;
  weather: "clear" | "rain" | "night";
  scene: ChapterScene;
  spawn: [number, number];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  actors: ActorPlacement[];
  hotspots: Hotspot[];
  dialogues: Dialogue[];
}

export interface JournalEntry {
  id: string;
  title: Localized;
  body: Localized;
  requires?: Requirements;
}

export interface BonusEpilogue {
  requires: Requirements;
  line: Localized;
}

export interface Ending {
  id: EndingId;
  title: Localized;
  kicker: Localized;
  body: Localized;
  epilogue: Localized[];
  /** Righe extra che compaiono se Ada ha visto certi fotogrammi o stretto alleanze. */
  bonusEpilogue?: BonusEpilogue[];
}

export interface DialogueRuntime {
  dialogueId: string;
  nodeId: string;
  baseFlags: string[];
  baseCompleted: string[];
  rewound: boolean;
}

export interface StoryState {
  version: 1;
  chapter: number;
  /** Fotogrammi: ciò che Ada ha visto e ricorda. Restano attraverso il riavvolgimento. */
  facts: string[];
  /** Scelte e conseguenze. Si ripristinano al momento precedente al dialogo. */
  flags: string[];
  completed: string[];
  /** Giunte: ogni riavvolgimento aggiunge una giunta visibile sulla pellicola. */
  rewinds: number;
  dialogue: DialogueRuntime | null;
  lastDialogue: DialogueRuntime | null;
  finalChoice: FinalChoice | null;
}

export interface ChoiceView {
  choice: StoryChoice;
  locked: boolean;
}
