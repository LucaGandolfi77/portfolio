export type Lang = "it" | "en";

export interface Localized {
  it: string;
  en: string;
}

export type ChapterId = "ultimaEstate" | "vendemmiaApi" | "oraFredda" | "primaGelata" | "disgelo";
export type CharacterId = "nella" | "sami" | "rosa" | "mira" | "teo" | "narrator";
export type EndingId = "open" | "rest" | "sown";
/** Scena in cui si svolge un dialogo (l'isola/gli esterni; estensibile). */
export type StoryScene = "exterior" | "lampRoom";
/** Segnale opzionale (non usato nella storia del giardino, motore generico). */
export type SignalCode = "one" | "two" | "three";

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

export interface SignalChallenge {
  expect: SignalCode;
  hint: Localized;
  successEffects?: Effects;
}

export interface StoryNode {
  id: string;
  speaker: CharacterId;
  text: Localized;
  effects?: Effects;
  next?: string;
  choices?: StoryChoice[];
  rewindHint?: Localized;
  signal?: SignalChallenge;
}

export interface Dialogue {
  id: string;
  chapter: ChapterId;
  title: Localized;
  start: string;
  nodes: StoryNode[];
  onEnd?: Effects;
  retryable?: boolean;
  scene?: StoryScene;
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

export interface Chapter {
  id: ChapterId;
  number: number;
  title: Localized;
  subtitle: Localized;
  location: Localized;
  objective: Localized;
  palette: ChapterPalette;
  weather: "clear" | "rain" | "night";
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
  lines: Localized[];
}

export interface PeopleEpilogue {
  character: CharacterId;
  requires: Requirements;
  text: Localized;
}

export interface Ending {
  id: EndingId;
  title: Localized;
  kicker: Localized;
  body: Localized;
  epilogue: Localized[];
  bonusEpilogue?: BonusEpilogue[];
  peopleEpilogue?: PeopleEpilogue[];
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
  facts: string[];
  flags: string[];
  completed: string[];
  rewinds: number;
  dialogue: DialogueRuntime | null;
  lastDialogue: DialogueRuntime | null;
  finalChoice: EndingId | null;
}

export interface ChoiceView {
  choice: StoryChoice;
  locked: boolean;
}
