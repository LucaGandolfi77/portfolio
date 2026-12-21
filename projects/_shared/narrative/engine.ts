/**
 * Motore narrativo condiviso fra i giochi (Seta e Silicio, Aurora, Carta e Sale).
 *
 * Stato, fotogrammi, flag, dialoghi, scelte, riavvolgimenti, diario, finali e
 * hotspot sono gestiti qui una volta sola. Ogni gioco fornisce i propri dati
 * (`chapters`, `journal`) e due agganci piccoli: come una scelta finale si
 * traduce in `finalChoice` e quale finale mostrare per lo stato corrente.
 *
 * Tutto è puro e deterministico: nessuna dipendenza da Three.js, DOM o audio.
 */

export interface NarrativeText {
  it: string;
  en: string;
}

export interface NarrativeEffects {
  facts?: string[];
  flags?: string[];
  removeFlags?: string[];
}

export interface NarrativeRequirements {
  facts?: string[];
  flags?: string[];
  /** Numero massimo di giunte (riavvolgimenti) ammesso. */
  maxRewinds?: number;
  /** Numero minimo di giunte (riavvolgimenti) richiesto. */
  minRewinds?: number;
}

export interface NarrativeVariant {
  requires: NarrativeRequirements;
  text: NarrativeText;
}

export interface NarrativeSignal {
  expect: string;
  successEffects?: NarrativeEffects;
}

export interface NarrativeChoiceBase {
  id: string;
  text: NarrativeText;
  requires?: NarrativeRequirements;
  lockedHint?: NarrativeText;
  effects?: NarrativeEffects;
  next?: string;
  ending?: string;
}

export interface NarrativeNodeBase {
  id: string;
  speaker?: string;
  text: NarrativeText;
  effects?: NarrativeEffects;
  next?: string;
  choices?: NarrativeChoiceBase[];
  rewindHint?: NarrativeText;
  variants?: NarrativeVariant[];
  signal?: NarrativeSignal;
}

export interface NarrativeDialogueBase {
  id: string;
  chapter: string;
  title?: NarrativeText;
  start: string;
  nodes: NarrativeNodeBase[];
  onEnd?: NarrativeEffects;
  retryable?: boolean;
  scene?: string;
}

export interface NarrativeHotspotBase {
  id: string;
  chapter?: string;
  dialogueId?: string;
  kind?: string;
}

export interface NarrativeChapterBase {
  id: string;
  number: number;
  hotspots: NarrativeHotspotBase[];
  dialogues: NarrativeDialogueBase[];
}

export interface NarrativeJournalEntryBase {
  id: string;
  requires?: NarrativeRequirements;
}

export interface NarrativeEndingBase {
  id: string;
  epilogue: NarrativeText[];
  bonusEpilogue?: { requires: NarrativeRequirements; line?: NarrativeText; lines?: NarrativeText[] }[];
  peopleEpilogue?: { character: string; requires: NarrativeRequirements; text: NarrativeText }[];
}

export interface NarrativeDialogueRuntime {
  dialogueId: string;
  nodeId: string;
  baseFlags: string[];
  baseCompleted: string[];
  rewound: boolean;
}

export interface NarrativeState {
  version: 1;
  chapter: number;
  /** Fotogrammi: ciò che si è visto e ricorda. Restano attraverso il riavvolgimento. */
  facts: string[];
  /** Scelte e conseguenze. Si ripristinano al momento prima del dialogo. */
  flags: string[];
  completed: string[];
  /** Giunte: ogni riavvolgimento aggiunge un giunto. */
  rewinds: number;
  dialogue: NarrativeDialogueRuntime | null;
  lastDialogue: NarrativeDialogueRuntime | null;
  finalChoice: string | null;
}

export interface NarrativeChoiceView<TChoice> {
  choice: TChoice;
  locked: boolean;
}

export interface NarrativeSignalResult<TState> {
  state: TState;
  correct: boolean;
}

/* ------------------------------------------------------------ tipi derivati dal capitolo */

export type ChapterIdOf<TChapter> = TChapter extends { id: infer Id extends string } ? Id : string;
export type ChapterDialogue<TChapter> = TChapter extends { dialogues: (infer D)[] } ? D : never;
export type DialogueNode<D> = D extends { nodes: (infer N)[] } ? N : never;
export type NodeChoice<N> = N extends { choices?: (infer C)[] } ? C : never;
export type ChoiceEnding<C> = C extends { ending?: infer E } ? NonNullable<E> : never;
export type ChapterHotspot<TChapter> = TChapter extends { hotspots: (infer H)[] } ? H : never;
export type ChoiceEndingOf<TChapter> = ChoiceEnding<NodeChoice<DialogueNode<ChapterDialogue<TChapter>>>>;
export type SignalCodeOf<TChapter> = DialogueNode<ChapterDialogue<TChapter>> extends { signal?: infer S }
  ? S extends { expect: infer E }
    ? E
    : never
  : never;
export type SceneOf<TDialogue> = TDialogue extends { scene?: infer S } ? NonNullable<S> | "exterior" : "exterior";
export type PeopleEpilogueOf<TEnding> = TEnding extends { peopleEpilogue?: (infer P)[] } ? P : never;

type StoryDialogue<TChapter> = NarrativeDialogueBase & ChapterDialogue<TChapter>;
type StoryNode<TChapter> = NarrativeNodeBase & DialogueNode<ChapterDialogue<TChapter>>;
type StoryChoice<TChapter> = NarrativeChoiceBase & NodeChoice<StoryNode<TChapter>>;
type StoryHotspot<TChapter> = NarrativeHotspotBase & ChapterHotspot<TChapter>;

/* ------------------------------------------------------------ primitive pure */

export function requirementsMet(state: NarrativeState, requirements?: NarrativeRequirements): boolean {
  if (!requirements) return true;
  const facts = requirements.facts ?? [];
  const flags = requirements.flags ?? [];
  if (typeof requirements.maxRewinds === "number" && state.rewinds > requirements.maxRewinds) return false;
  if (typeof requirements.minRewinds === "number" && state.rewinds < requirements.minRewinds) return false;
  return facts.every((fact) => state.facts.includes(fact)) && flags.every((flag) => state.flags.includes(flag));
}

function applyEffects<TState extends NarrativeState>(state: TState, effects?: NarrativeEffects): TState {
  if (!effects) return state;
  const facts = new Set(state.facts);
  const flags = new Set(state.flags);
  for (const fact of effects.facts ?? []) facts.add(fact);
  for (const flag of effects.flags ?? []) flags.add(flag);
  for (const flag of effects.removeFlags ?? []) flags.delete(flag);
  return { ...state, facts: [...facts], flags: [...flags] };
}

function addCompleted<TState extends NarrativeState>(state: TState, id: string): TState {
  if (state.completed.includes(id)) return state;
  return { ...state, completed: [...state.completed, id] };
}

/** Risolve la variante di testo del nodo in base a fotogrammi, flag e giunte. */
export function resolveNarrativeNode<TNode extends NarrativeNodeBase, TState extends NarrativeState>(
  node: TNode,
  state: TState
): TNode {
  const variants = node.variants;
  if (!variants?.length) return node;
  const variant = variants.find((entry) => requirementsMet(state, entry.requires));
  return variant ? ({ ...node, text: variant.text } as TNode) : node;
}

/* ------------------------------------------------------------ configurazione */

export interface NarrativeEngineConfig<
  TState extends NarrativeState,
  TChapter extends NarrativeChapterBase,
  TJournal extends NarrativeJournalEntryBase,
  TEnding extends NarrativeEndingBase
> {
  chapters: readonly TChapter[];
  journal: readonly TJournal[];
  chapterById: (id: ChapterIdOf<TChapter>) => TChapter | undefined;
  chapterByNumber: (number: number) => TChapter | undefined;
  /** Come la scelta finale di un nodo diventa `finalChoice` nello stato. */
  mapChoiceEnding: (ending: ChoiceEndingOf<TChapter>) => NonNullable<TState["finalChoice"]>;
  /** Finale da mostrare per lo stato corrente (dipende da scelte e fotogrammi). */
  endingFor: (state: TState) => TEnding | null;
  startChapter?: number;
}

export interface NarrativeEngine<
  TState extends NarrativeState,
  TChapter extends NarrativeChapterBase,
  TJournal extends NarrativeJournalEntryBase,
  TEnding extends NarrativeEndingBase
> {
  initialState(): TState;
  resetState(): TState;
  currentChapter(state: TState): TChapter;
  findDialogue(id: string): StoryDialogue<TChapter> | undefined;
  requireDialogue(id: string): StoryDialogue<TChapter>;
  findNode(dialogue: StoryDialogue<TChapter>, nodeId: string): StoryNode<TChapter> | undefined;
  resolveNode(node: StoryNode<TChapter>, state: TState): StoryNode<TChapter>;
  requirementsMet(state: TState, requirements?: NarrativeRequirements): boolean;
  startDialogue(state: TState, dialogueId: string): TState;
  activeDialogue(state: TState): StoryDialogue<TChapter> | null;
  activeNode(state: TState): StoryNode<TChapter> | null;
  activeScene(state: TState): SceneOf<ChapterDialogue<TChapter>>;
  choicesView(state: TState): NarrativeChoiceView<StoryChoice<TChapter>>[];
  visibleChoices(state: TState): NarrativeChoiceView<StoryChoice<TChapter>>[];
  canAdvance(state: TState): boolean;
  canRewind(state: TState): boolean;
  advanceDialogue(state: TState): TState;
  resolveSignal(state: TState, code: SignalCodeOf<TChapter>): NarrativeSignalResult<TState>;
  chooseOption(state: TState, choiceId: string): TState;
  endDialogue(state: TState, dialogue: StoryDialogue<TChapter>): TState;
  rewindDialogue(state: TState): TState;
  isChapterComplete(state: TState, chapter: TChapter): boolean;
  advanceChapter(state: TState): TState;
  activeJournal(state: TState): TJournal[];
  missingJournal(state: TState): TJournal[];
  endingFor(state: TState): TEnding | null;
  endingBonusLines(state: TState, ending: TEnding): NarrativeText[];
  endingEpilogue(state: TState, ending: TEnding): NarrativeText[];
  endingPeople(state: TState, ending: TEnding): PeopleEpilogueOf<TEnding>[];
  availableHotspots(state: TState, chapter: TChapter): StoryHotspot<TChapter>[];
  factsCount(state: TState): number;
}

export function createNarrativeEngine<
  TState extends NarrativeState,
  TChapter extends NarrativeChapterBase,
  TJournal extends NarrativeJournalEntryBase,
  TEnding extends NarrativeEndingBase
>(
  config: NarrativeEngineConfig<TState, TChapter, TJournal, TEnding>
): NarrativeEngine<TState, TChapter, TJournal, TEnding> {
  type Dialogue = StoryDialogue<TChapter>;
  type Node = StoryNode<TChapter>;
  type Choice = StoryChoice<TChapter>;
  type Hotspot = StoryHotspot<TChapter>;
  const startChapter = config.startChapter ?? 1;

  function initialState(): TState {
    return {
      version: 1,
      chapter: startChapter,
      facts: [],
      flags: [],
      completed: [],
      rewinds: 0,
      dialogue: null,
      lastDialogue: null,
      finalChoice: null
    } as unknown as TState;
  }

  function currentChapter(state: TState): TChapter {
    const chapter = config.chapterByNumber(state.chapter);
    if (!chapter) throw new Error(`Unknown chapter ${state.chapter}`);
    return chapter;
  }

  function findDialogue(id: string): Dialogue | undefined {
    for (const chapter of config.chapters) {
      const dialogue = (chapter.dialogues as unknown as readonly Dialogue[]).find((entry) => entry.id === id);
      if (dialogue) return dialogue;
    }
    return undefined;
  }

  function requireDialogue(id: string): Dialogue {
    const dialogue = findDialogue(id);
    if (!dialogue) throw new Error(`Unknown dialogue ${id}`);
    return dialogue;
  }

  function findNode(dialogue: Dialogue, nodeId: string): Node | undefined {
    return (dialogue.nodes as unknown as readonly Node[]).find((node) => node.id === nodeId);
  }

  function resolveNode(node: Node, state: TState): Node {
    return resolveNarrativeNode(node, state);
  }

  function enterNode(state: TState, dialogue: Dialogue, nodeId: string): TState {
    const node = findNode(dialogue, nodeId);
    if (!node) throw new Error(`Unknown node ${nodeId} in ${dialogue.id}`);
    const withEffects = applyEffects(state, node.effects);
    return {
      ...withEffects,
      dialogue: {
        dialogueId: dialogue.id,
        nodeId,
        baseFlags: state.dialogue?.baseFlags ?? [...state.flags],
        baseCompleted: state.dialogue?.baseCompleted ?? [...state.completed],
        rewound: state.dialogue?.rewound ?? false
      }
    };
  }

  function startDialogue(state: TState, dialogueId: string): TState {
    if (state.dialogue) throw new Error("A dialogue is already open");
    const dialogue = requireDialogue(dialogueId);
    const chapter = config.chapterById(dialogue.chapter as ChapterIdOf<TChapter>);
    if (!chapter || chapter.number !== state.chapter) throw new Error("Dialogue belongs to another chapter");
    if (state.completed.includes(dialogue.id) && !dialogue.retryable) throw new Error("Dialogue already completed");

    const runtimeState: TState = {
      ...state,
      dialogue: {
        dialogueId,
        nodeId: dialogue.start,
        baseFlags: [...state.flags],
        baseCompleted: [...state.completed],
        rewound: false
      },
      lastDialogue: null
    };
    const node = findNode(dialogue, dialogue.start);
    if (!node) throw new Error(`Unknown start node ${dialogue.start}`);
    return enterNode(runtimeState, dialogue, dialogue.start);
  }

  function activeDialogue(state: TState): Dialogue | null {
    if (!state.dialogue) return null;
    return findDialogue(state.dialogue.dialogueId) ?? null;
  }

  function activeNode(state: TState): Node | null {
    const dialogue = activeDialogue(state);
    if (!dialogue || !state.dialogue) return null;
    const node = findNode(dialogue, state.dialogue.nodeId);
    return node ? resolveNode(node, state) : null;
  }

  function choicesView(state: TState): NarrativeChoiceView<Choice>[] {
    const node = activeNode(state);
    if (!node?.choices) return [];
    return (node.choices as Choice[]).map((choice) => ({
      choice,
      locked: !requirementsMet(state, choice.requires)
    }));
  }

  function visibleChoices(state: TState): NarrativeChoiceView<Choice>[] {
    return choicesView(state).filter((view) => !view.locked || Boolean(view.choice.lockedHint));
  }

  function canAdvance(state: TState): boolean {
    const node = activeNode(state);
    if (!node) return false;
    return !node.choices?.length && !node.signal;
  }

  function canRewind(state: TState): boolean {
    return Boolean(state.dialogue || state.lastDialogue);
  }

  function advanceDialogue(state: TState): TState {
    const dialogue = activeDialogue(state);
    const node = activeNode(state);
    if (!dialogue || !node || !state.dialogue) throw new Error("No active dialogue");
    if (node.choices?.length) throw new Error("This node requires a choice");
    if (node.signal) throw new Error("This node requires a signal answer");
    if (!node.next) return endDialogue(state, dialogue);
    return enterNode(state, dialogue, node.next);
  }

  /**
   * Lingua dei lampi: solo la sequenza giusta prosegue; quella sbagliata
   * lascia il nodo aperto così il giocatore può riprovare.
   */
  function resolveSignal(state: TState, code: SignalCodeOf<TChapter>): NarrativeSignalResult<TState> {
    const dialogue = activeDialogue(state);
    const node = activeNode(state);
    if (!dialogue || !node || !state.dialogue) throw new Error("No active dialogue");
    const signal = node.signal;
    if (!signal) throw new Error("This node has no signal");
    if (code !== signal.expect) return { state, correct: false };
    const withEffects = applyEffects(state, signal.successEffects);
    if (!node.next) return { state: endDialogue(withEffects, dialogue), correct: true };
    return { state: enterNode(withEffects, dialogue, node.next), correct: true };
  }

  function activeScene(state: TState): SceneOf<ChapterDialogue<TChapter>> {
    const dialogue = activeDialogue(state);
    return ((dialogue as { scene?: SceneOf<ChapterDialogue<TChapter>> } | null)?.scene ?? "exterior") as SceneOf<
      ChapterDialogue<TChapter>
    >;
  }

  function chooseOption(state: TState, choiceId: string): TState {
    const dialogue = activeDialogue(state);
    const node = activeNode(state);
    if (!dialogue || !node || !state.dialogue) throw new Error("No active dialogue");
    const choice = (node.choices as Choice[] | undefined)?.find((entry) => entry.id === choiceId);
    if (!choice) throw new Error("Choice not found on this node");
    if (!requirementsMet(state, choice.requires)) throw new Error("Choice is locked");

    let nextState = applyEffects(state, choice.effects);
    if (choice.ending) {
      const mapped = config.mapChoiceEnding(choice.ending as ChoiceEndingOf<TChapter>);
      nextState = { ...nextState, finalChoice: mapped };
    }
    if (choice.next) {
      nextState = enterNode(nextState, dialogue, choice.next);
      return nextState;
    }
    return endDialogue(nextState, dialogue);
  }

  function endDialogue(state: TState, dialogue: Dialogue): TState {
    const runtime = state.dialogue;
    if (!runtime) throw new Error("No active dialogue");
    const withEnd = applyEffects(state, dialogue.onEnd);
    const completed = addCompleted(withEnd, dialogue.id);
    return {
      ...completed,
      dialogue: null,
      lastDialogue: runtime
    };
  }

  function rewindDialogue(state: TState): TState {
    const runtime = state.dialogue ?? state.lastDialogue;
    if (!runtime) throw new Error("Nothing to rewind");
    const dialogue = requireDialogue(runtime.dialogueId);
    const restored: TState = {
      ...state,
      flags: [...runtime.baseFlags],
      completed: [...runtime.baseCompleted],
      finalChoice: null,
      dialogue: {
        dialogueId: runtime.dialogueId,
        nodeId: dialogue.start,
        baseFlags: [...runtime.baseFlags],
        baseCompleted: [...runtime.baseCompleted],
        rewound: true
      },
      lastDialogue: null,
      rewinds: state.rewinds + 1
    };
    const node = findNode(dialogue, dialogue.start);
    if (!node) throw new Error(`Unknown start node ${dialogue.start}`);
    const entered = enterNode(restored, dialogue, dialogue.start);
    return {
      ...entered,
      dialogue: entered.dialogue ? { ...entered.dialogue, rewound: true } : null
    };
  }

  function isChapterComplete(state: TState, chapter: TChapter): boolean {
    return state.flags.includes(`chapterComplete:${chapter.id}`);
  }

  function advanceChapter(state: TState): TState {
    const chapter = currentChapter(state);
    if (!isChapterComplete(state, chapter)) return state;
    if (chapter.number >= config.chapters.length) return state;
    return {
      ...state,
      chapter: chapter.number + 1,
      dialogue: null,
      lastDialogue: null
    };
  }

  function activeJournal(state: TState): TJournal[] {
    return config.journal.filter((entry) => {
      if (entry.id === "j-final" && !state.finalChoice) return false;
      return requirementsMet(state, entry.requires);
    });
  }

  function missingJournal(state: TState): TJournal[] {
    const seen = new Set(activeJournal(state).map((entry) => entry.id));
    return config.journal.filter((entry) => entry.id !== "j-final" && !seen.has(entry.id));
  }

  function endingFor(state: TState): TEnding | null {
    return config.endingFor(state);
  }

  /** Righe bonus sbloccate (fotogrammi, alleanze, barattoli…) per il finale. */
  function endingBonusLines(state: TState, ending: TEnding): NarrativeText[] {
    const bonus = (ending as NarrativeEndingBase).bonusEpilogue ?? [];
    return bonus
      .filter((entry) => requirementsMet(state, entry.requires))
      .flatMap((entry) => (entry.lines ? entry.lines : entry.line ? [entry.line] : []));
  }

  function endingEpilogue(state: TState, ending: TEnding): NarrativeText[] {
    return [...ending.epilogue, ...endingBonusLines(state, ending)];
  }

  /** Che fine hanno fatto le persone, in base a chi si è ascoltato. */
  function endingPeople(state: TState, ending: TEnding): PeopleEpilogueOf<TEnding>[] {
    const people = ((ending as NarrativeEndingBase).peopleEpilogue ?? []).filter((entry) =>
      requirementsMet(state, entry.requires)
    );
    return people as PeopleEpilogueOf<TEnding>[];
  }

  function availableHotspots(state: TState, chapter: TChapter): Hotspot[] {
    return (chapter.hotspots as Hotspot[]).filter((hotspot) => {
      if (!hotspot.dialogueId) return true;
      if (hotspot.kind === "sit") return true;
      if (!state.completed.includes(hotspot.dialogueId)) return true;
      return Boolean(findDialogue(hotspot.dialogueId)?.retryable);
    });
  }

  function factsCount(state: TState): number {
    return state.facts.length;
  }

  return {
    initialState,
    resetState: initialState,
    currentChapter,
    findDialogue,
    requireDialogue,
    findNode,
    resolveNode,
    requirementsMet,
    startDialogue,
    activeDialogue,
    activeNode,
    activeScene,
    choicesView,
    visibleChoices,
    canAdvance,
    canRewind,
    advanceDialogue,
    resolveSignal,
    chooseOption,
    endDialogue,
    rewindDialogue,
    isChapterComplete,
    advanceChapter,
    activeJournal,
    missingJournal,
    endingFor,
    endingBonusLines,
    endingEpilogue,
    endingPeople,
    availableHotspots,
    factsCount
  };
}
