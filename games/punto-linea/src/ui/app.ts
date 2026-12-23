import { stationAudio, type PlayHandle } from "../audio/audio";
import { classifyPress, decodeMorse, encodeMorse, matchesSymbol, morseEvents, prettyMorse, symbolCode, timingFor, totalDuration } from "../data/morse";
import { DIGITS, LETTERS } from "../data/morse";
import { ENDING_PARAGRAPHS, INTRO, NIGHTS, NOTES, LESSON_BY_ID } from "../data/story";
import { DICTATION_TAPES, FINALE_MESSAGE, POLAROIDS, POLAROID_BY_ID, TAPE_BY_ID } from "../data/extras";
import { localize, translate, type StringKey } from "../data/strings";
import type { Lesson, PracticeState, SaveData, Settings, StoryLine } from "../data/types";
import {
  advanceBlock,
  completeLesson,
  currentBlock,
  currentNight,
  evaluateEnding,
  finishNight,
  markContextSolved,
  recordSignal,
  signalClock,
  lessonNumber
} from "../game/progress";
import {
  logActivity,
  streakDays,
  dayMs,
  heatmapDays,
  groupMastery,
  weakestSymbols,
  suggestedWpm,
  unlockedTapes,
  softGoals
} from "../game/progress-stats";
import {
  ALL_SYMBOLS,
  dailyChallenge,
  dayKey,
  masteryOf,
  optionsFor,
  pickReviewTargets,
  shuffle
} from "../game/review";
import {
  clearSave,
  defaultPractice,
  loadPractice,
  loadSave,
  loadSettings,
  newSave,
  writePractice,
  writeSave,
  writeSettings
} from "../game/save";
import { World, type WorldMood } from "../world/world";

type Screen = "title" | "intro" | "game" | "ending" | "practice" | "progress";
type ModalKind = "notebook" | "settings" | "menu" | "confirm-new" | "confirm-reset" | null;
type HoldKind = "write" | "free" | "qso" | "finale";

interface LessonSession {
  id: string;
  phase: 0 | 1 | 2 | 3;
  listenIndex: number;
  listenPlaying: boolean;
  listenPlayed: boolean[];
  recQueue: string[];
  recIndex: number;
  recOptions: string[];
  recAnswered: boolean;
  recCorrect: boolean;
  recWrong: string[];
  recTried: boolean;
  writeQueue: string[];
  writeIndex: number;
  writeInput: string;
  writeSolved: boolean;
  writeTried: boolean;
  writeMistakes: number;
  contextWrong: string[];
  contextDone: boolean;
  contextTried: boolean;
  firstTry: number;
  answered: number;
  mistakes: number;
  playingRec: boolean;
}

interface LessonSummary {
  lesson: Lesson;
  newNotes: string[];
  score: number;
  nightEnded: boolean;
}

interface QuizMode {
  kind: "quiz";
  mode: "speed" | "daily" | "review";
  titleKey: StringKey;
  queue: string[];
  optionSets: string[][];
  index: number;
  score: number;
  answered: boolean;
  correct: boolean;
  wrong: string[];
  tried: boolean;
  playing: boolean;
  finished: boolean;
  dailyDay?: string;
}

interface FreeMode {
  kind: "free";
  input: string;
  text: string;
  rawWords: string[];
  finished: boolean;
}

interface QsoMode {
  kind: "qso";
  turn: number;
  input: string;
  solved: boolean;
  tried: boolean;
  wrong: string[];
  done: boolean;
  playing: boolean;
  showHint: boolean;
}

interface DictationMenuMode {
  kind: "dictation-menu";
}

interface DictationMode {
  kind: "dictation";
  adaptive: boolean;
  tapeId?: string;
  groups: string[];
  index: number;
  input: string;
  phase: "listen" | "checked";
  playing: boolean;
  score: number;
  checked?: { correct: boolean; chars: Array<{ ch: string; ok: boolean }>; target: string };
  wpm: number;
  revealed: boolean;
  finished: boolean;
  note?: "up" | "down" | "keep";
}

type ModeState = QuizMode | FreeMode | QsoMode | DictationMenuMode | DictationMode;
type PracticeModeId = "speed" | "free" | "qso" | "daily" | "review" | "dictation";

const QSO_TURNS: Array<{ heard: string; reply: string; meaning: { it: string; en: string }; hint: string }> = [
  { heard: "CQ CQ DE I4RON K", reply: "I4RON", meaning: { it: "«A tutti, a tutti, da I4RON, passo.» Rispondi con il tuo nominativo.", en: "“To all, to all, from I4RON, go ahead.” Answer with your callsign." }, hint: "Il tuo nominativo" },
  { heard: "I4RON DE BIANCA K", reply: "R", meaning: { it: "Bianca ti chiama e aspetta. Rispondi che hai ricevuto.", en: "Bianca is calling you and waiting. Say you received her." }, hint: "Ricevuto" },
  { heard: "BIANCA DE I4RON R R 73", reply: "73", meaning: { it: "Bianca ti saluta. Rispondi con lo stesso saluto radio.", en: "Bianca sends her regards. Reply with the same radio greeting." }, hint: "Saluto radio" },
  { heard: "73 TU", reply: "TU", meaning: { it: "«Grazie, a te.» Rispondi a tua volta.", en: "“Thank you, and to you.” Reply in kind." }, hint: "Anche a te" }
];

const PRACTICE_POOL: string[] = [...LETTERS, ...DIGITS, "SOS", "CQ", "AR", "73", "TU"];

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function unique<T>(list: T[]): T[] {
  return [...new Set(list)];
}

function symbolLabel(symbol: string): string {
  if (symbol === ".") return "Punto (.)";
  if (symbol === ",") return "Virgola (,)";
  if (symbol === "?") return "Domanda (?)";
  if (symbol === "-") return "Linea (-)";
  return symbol;
}

function codeFor(token: string): string {
  // encodeMorse handles prosigns and multi-letter words; symbolCode handles single symbols.
  const direct = symbolCode(token);
  if (direct && token.length <= 5 && !/^[A-Z0-9]{2,}$/.test(token)) return direct;
  if (token.length === 1) return symbolCode(token);
  return encodeMorse(token);
}

function prettyCode(token: string): string {
  return prettyMorse(codeFor(token));
}



export class App {
  private root: HTMLElement;
  private world: World | null = null;
  private screen: Screen = "title";
  private modal: ModalKind = null;
  private notebookTab: "notes" | "polaroids" | "alphabet" | "lessons" = "notes";
  private save: SaveData;
  private settings: Settings;
  private practice: PracticeState;
  private sceneLine = 0;
  private blockKey = "";
  private lesson: LessonSession | null = null;
  private summary: LessonSummary | null = null;
  private outro = false;
  private mode: ModeState | null = null;
  private modeId: PracticeModeId | null = null;
  private modeResult: { score: number; total: number; mode: PracticeModeId; adaptive?: boolean } | null = null;
  private playHandle: PlayHandle | null = null;
  private playTimer: number | null = null;
  private toastTimer: number | null = null;
  private freeCommitTimer: number | null = null;
  private holdKind: HoldKind | null = null;
  private holdStartedAt = 0;
  private holdPointerId: number | null = null;
  private keyHeld = false;
  private audioUnlocked = false;
  private finaleInput = "";
  private finaleStage: 0 | 1 | 2 = 0;
  private finaleHint = false;
  private finaleMistakes = 0;
  private finalePlaying = false;
  private finaleWrong = false;
  private dom: { screen: HTMLElement; modal: HTMLElement; toast: HTMLElement; canvas: HTMLCanvasElement } | null = null;
  private mediaReduced = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.save = loadSave();
    this.settings = loadSettings();
    this.practice = loadPractice();
  }

  start(): void {
    this.root.innerHTML = `
      <div class="world-layer" aria-hidden="true">
        <canvas id="world-canvas" class="world-canvas"></canvas>
        <div class="world-fallback"></div>
        <div class="world-vignette"></div>
      </div>
      <div id="screen-root" class="screen-root"></div>
      <div id="modal-root" class="modal-root"></div>
      <div id="toast-root" class="toast-root" aria-live="polite"></div>
    `;
    const screenEl = this.root.querySelector<HTMLElement>("#screen-root")!;
    const modalEl = this.root.querySelector<HTMLElement>("#modal-root")!;
    const toastEl = this.root.querySelector<HTMLElement>("#toast-root")!;
    const canvas = this.root.querySelector<HTMLCanvasElement>("#world-canvas")!;
    this.dom = { screen: screenEl, modal: modalEl, toast: toastEl, canvas };
    this.mediaReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    this.applySettings(false);
    stationAudio.setSettings({ volume: this.settings.volume, tone: this.settings.tone, lightsOnly: this.settings.lightsOnly || this.audioSilent() });

    this.world = new World(canvas);
    void this.world.start().then((ok) => {
      if (!this.world) return;
      if (ok) {
        this.world.setReducedMotion(this.reducedMotionActive());
        this.world.setMood("clear");
        this.world.setAttract(true);
        this.root.classList.add("has-world");
      }
    });

    this.bindEvents();
    this.showTitle();
  }

  // ---------------------------------------------------------------- settings / helpers

  private reducedMotionActive(): boolean {
    if (this.settings.reducedMotion === true) return true;
    if (this.settings.reducedMotion === false) return false;
    return this.mediaReduced;
  }

  private audioSilent(): boolean {
    return this.audioUnavailable();
  }

  private audioUnavailable(): boolean {
    return !stationAudio.available;
  }

  private t(key: StringKey, params?: Record<string, string | number>): string {
    return translate(this.settings.lang, key, params);
  }

  private loc(value: { it: string; en: string }): string {
    return localize(value, this.settings.lang);
  }

  private applySettings(persist = true): void {
    this.root.dataset.lang = this.settings.lang;
    this.root.dataset.screen = this.screen;
    this.root.classList.toggle("large-text", this.settings.largeText);
    this.root.classList.toggle("left-handed", this.settings.leftHanded);
    this.root.classList.toggle("lights-only", this.settings.lightsOnly);
    this.root.classList.toggle("reduced-motion", this.reducedMotionActive());
    this.root.dataset.audioMode = this.settings.lightsOnly ? "lights" : "sound";
    document.documentElement.lang = this.settings.lang;
    this.world?.setReducedMotion(this.reducedMotionActive());
    stationAudio.setSettings({
      volume: this.settings.volume,
      tone: this.settings.tone,
      lightsOnly: this.settings.lightsOnly || this.audioUnavailable()
    });
    if (persist) writeSettings(this.settings);
  }

  private saveGame(): void {
    writeSave(this.save);
  }

  private persistPractice(): void {
    writePractice(this.practice);
  }

  private hasProgress(): boolean {
    const p = this.save.progress;
    return p.flags.introSeen || p.blockIndex > 0 || p.completedLessons.length > 0 || p.night > 1 || p.flags.storyDone;
  }

  private toast(message: string): void {
    if (!this.dom) return;
    const el = this.dom.toast;
    el.innerHTML = `<div class="toast">${esc(message)}</div>`;
    el.classList.add("show");
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.classList.remove("show"), 3400);
  }

  private setScreen(screen: Screen): void {
    this.screen = screen;
    this.root.dataset.screen = screen;
  }

  // ---------------------------------------------------------------- events

  private bindEvents(): void {
    this.root.addEventListener("click", (event) => this.onClick(event));
    this.root.addEventListener("pointerdown", (event) => this.onPointerDown(event));
    window.addEventListener("pointerup", (event) => this.onPointerUp(event));
    window.addEventListener("pointercancel", (event) => this.onPointerUp(event));
    this.root.addEventListener("input", (event) => this.onInput(event));
    window.addEventListener("keydown", (event) => this.onKeyDown(event));
    window.addEventListener("keyup", (event) => this.onKeyUp(event));
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    media?.addEventListener?.("change", (event) => {
      this.mediaReduced = event.matches;
      if (this.settings.reducedMotion === "auto") this.applySettings(false);
    });
  }

  private async ensureAudio(): Promise<void> {
    if (this.audioUnlocked || this.settings.lightsOnly || this.audioUnavailable()) return;
    const ok = await stationAudio.unlock();
    if (ok) {
      this.audioUnlocked = true;
      this.root.dataset.audio = "on";
      void stationAudio.startAmbience();
    }
  }

  private findAction(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>("[data-action]");
  }

  private onClick(event: MouseEvent): void {
    void this.ensureAudio();
    const actionEl = this.findAction(event.target);
    if (this.modal && event.target instanceof Element && event.target.classList.contains("modal-backdrop")) {
      this.closeModal();
      return;
    }
    if (!actionEl) return;
    const action = actionEl.dataset.action || "";
    const actionArg = (name: string): string => actionEl.dataset[name] ?? "";
    switch (action) {
      case "new-game":
        if (this.hasProgress()) this.openModal("confirm-new");
        else this.startNewGame();
        break;
      case "confirm-new-yes":
        this.closeModal();
        this.startNewGame();
        break;
      case "continue-game":
        this.continueGame();
        break;
      case "begin-story":
        this.beginStory();
        break;
      case "next-line":
        this.nextLine();
        break;
      case "start-lesson":
        this.startLesson();
        break;
      case "lesson-next":
        this.lessonNext();
        break;
      case "play-listen":
        this.playListenAll();
        break;
      case "play-recognize":
        this.playRecognize();
        break;
      case "choice":
        this.answerRecognize(actionArg("choice"));
        break;
      case "key-element":
        this.appendElement(actionArg("element") as "." | "-");
        break;
      case "write-clear":
        this.setInputForHold("write", "");
        break;
      case "write-send":
        this.sendWrite();
        break;
      case "play-context":
        this.playContext();
        break;
      case "context-choice":
        this.answerContext(actionArg("choice"));
        break;
      case "skip-context":
        this.finishLesson();
        break;
      case "finish-lesson":
        this.finishLesson();
        break;
      case "continue-story":
        this.continueAfterLesson();
        break;
      case "finish-night":
        this.finishNightOutro();
        break;
      case "open-notebook":
        this.openModal("notebook");
        break;
      case "open-settings":
        this.openModal("settings");
        break;
      case "open-menu":
        this.openModal("menu");
        break;
      case "close-modal":
        this.closeModal();
        break;
      case "notebook-tab":
        this.notebookTab = actionArg("tab") as "notes" | "polaroids" | "alphabet" | "lessons";
        this.renderModal();
        break;
      case "toggle-audio":
        this.toggleAudio();
        break;
      case "set-lang":
        this.setLanguage(actionArg("lang") as "it" | "en");
        break;
      case "reset-ask":
        this.modal = "confirm-reset";
        this.renderModal();
        break;
      case "reset-progress":
        this.resetAll();
        break;
      case "reset-cancel":
        this.modal = "settings";
        this.renderModal();
        break;
      case "back-title":
        this.closeModal();
        this.showTitle();
        break;
      case "back-to-menu":
        this.closeModal();
        this.openModal("menu");
        break;
      case "open-practice":
        this.setScreen("practice");
        this.showPracticeHub();
        break;
      case "start-mode":
        this.startMode(actionArg("mode") as PracticeModeId);
        break;
      case "practice-back":
        this.leaveMode();
        break;
      case "mode-quit":
        this.leaveMode();
        break;
      case "try-again":
        if (this.modeId) this.startMode(this.modeId);
        break;
      case "quiz-play":
        this.playQuizSignal();
        break;
      case "quiz-choice":
        this.answerQuiz(actionArg("choice"));
        break;
      case "quiz-next":
        this.nextQuiz();
        break;
      case "free-element":
        this.appendElement(actionArg("element") as "." | "-");
        break;
      case "free-clear":
        this.clearFree();
        break;
      case "qso-play":
        this.playQsoHeard();
        break;
      case "qso-element":
        this.appendElement(actionArg("element") as "." | "-");
        break;
      case "qso-clear":
        this.setInputForHold("qso", "");
        break;
      case "qso-send":
        this.sendQso();
        break;
      case "qso-hint":
        if (this.mode?.kind === "qso") {
          this.mode.showHint = !this.mode.showHint;
          this.renderPracticeMode();
        }
        break;
      case "qso-next":
        this.nextQsoTurn();
        break;
      case "open-progress":
        this.showProgress();
        break;
      case "apply-wpm":
        this.applySuggestedWpm(Number(actionArg("wpm")));
        break;
      case "coach-drill":
        this.startCoachDrill();
        break;
      case "start-tape":
        this.startTape(actionArg("tape"));
        break;
      case "start-adaptive":
        this.startAdaptiveDictation();
        break;
      case "dictation-play":
        this.playDictationCurrent();
        break;
      case "dictation-slower":
        this.playDictationCurrent(true);
        break;
      case "dictation-check":
        this.checkDictation();
        break;
      case "dictation-reveal":
        this.revealDictation();
        break;
      case "dictation-next":
        this.nextDictation();
        break;
      case "diorama-interact":
        this.interactDiorama(actionArg("target") as "cat" | "radio" | "stove" | "window");
        break;
      case "finale-element":
        this.appendElement(actionArg("element") as "." | "-", "finale");
        break;
      case "finale-clear":
        this.finaleInput = "";
        this.renderGame();
        break;
      case "finale-send":
        this.sendFinale();
        break;
      case "finale-hint":
        this.finaleHint = !this.finaleHint;
        this.renderGame();
        break;
      case "finale-replay":
        this.playFinaleAnswer();
        break;
      case "finale-continue":
        this.continueAfterFinale();
        break;
      case "play-end-code": {
        const code = actionArg("code");
        if (!code) break;
        this.world?.setFocus("radio");
        this.playMorseToken(encodeMorse(code), { trackHeard: false });
        break;
      }
      default:
        break;
    }
  }

  private onInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target instanceof HTMLInputElement && target.dataset.dictationInput !== undefined) {
      if (this.mode?.kind === "dictation") this.mode.input = target.value;
      return;
    }
    const key = target.dataset.setting as keyof Settings | undefined;
    if (!key) return;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      (this.settings[key] as unknown) = target.checked;
    } else if (target instanceof HTMLInputElement && target.type === "range") {
      (this.settings[key] as unknown) = Number(target.value);
    } else if (target instanceof HTMLSelectElement) {
      if (key === "reducedMotion") {
        this.settings.reducedMotion = target.value === "auto" ? "auto" : target.value === "true";
      } else {
        (this.settings[key] as unknown) = target.value;
      }
    }
    if (key === "wpm" && this.settings.farnsworth > this.settings.wpm) this.settings.farnsworth = this.settings.wpm;
    this.applySettings();
    if (key === "lightsOnly" && !this.settings.lightsOnly) void this.ensureAudio();
    this.renderModal();
  }

  private refreshView(): void {
    if (this.screen === "game") {
      if (this.summary) this.renderGame();
      else if (this.outro || !currentBlock(this.save)) this.renderOutro(currentNight(this.save));
      else this.renderGame();
    } else if (this.screen === "practice" && (this.mode || this.modeResult)) {
      this.renderPracticeMode();
    } else {
      this.renderScreen();
    }
  }

  private toggleAudio(): void {
    this.settings.lightsOnly = !this.settings.lightsOnly;
    this.applySettings();
    if (!this.settings.lightsOnly) void this.ensureAudio();
    this.refreshView();
  }

  private setLanguage(lang: "it" | "en"): void {
    this.settings.lang = lang;
    this.applySettings();
    this.refreshView();
    if (this.modal) this.renderModal();
  }

  private resetAll(): void {
    clearSave();
    this.save = newSave();
    this.practice = defaultPractice();
    this.lesson = null;
    this.summary = null;
    this.mode = null;
    this.modeResult = null;
    this.outro = false;
    this.modal = null;
    this.resetFinale();
    this.notebookTab = "notes";
    this.persistPractice();
    this.toast(this.t("saved"));
    this.showTitle();
  }

  private holdTargetKind(): HoldKind | null {
    if (this.screen !== "game" && this.screen !== "practice") return null;
    if (this.modal) return null;
    if (this.screen === "game" && currentBlock(this.save)?.kind === "finale") {
      return this.finaleStage < 2 ? "finale" : null;
    }
    if (this.screen === "game" && this.lesson) {
      if (this.lesson.phase === 2 && !this.lesson.writeSolved) return "write";
      return null;
    }
    if (this.screen === "practice" && this.mode) {
      if (this.mode.kind === "free") return "free";
      if (this.mode.kind === "qso" && !this.mode.solved && !this.mode.done) return "qso";
    }
    return null;
  }

  private onPointerDown(event: PointerEvent): void {
    void this.ensureAudio();
    const el = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-hold-key]") : null;
    if (!el) return;
    const kind = el.dataset.holdKey as HoldKind;
    if (kind !== this.holdTargetKind()) return;
    event.preventDefault();
    this.holdPointerId = event.pointerId;
    this.beginHold(kind, "pointer");
  }

  private onPointerUp(event: PointerEvent): void {
    if (this.holdPointerId === null || event.pointerId !== this.holdPointerId) return;
    this.holdPointerId = null;
    this.endHold("pointer");
  }

  private beginHold(kind: HoldKind, source: "pointer" | "key"): void {
    if (this.holdKind) return;
    this.holdKind = kind;
    this.holdStartedAt = performance.now();
    this.world?.setKeyDown(true);
    stationAudio.click(0.7);
    this.root.classList.add("key-is-down");
    void source;
    window.setTimeout(() => {
      if (this.holdKind === kind) this.root.classList.add("key-is-held");
    }, 190);
  }

  private endHold(source: "pointer" | "key"): void {
    if (!this.holdKind) return;
    const kind = this.holdKind;
    const duration = performance.now() - this.holdStartedAt;
    this.holdKind = null;
    this.world?.setKeyDown(false);
    this.root.classList.remove("key-is-down", "key-is-held");
    const element = classifyPress(duration, this.settings.wpm);
    void source;
    if (element) this.appendElement(element, kind);
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      if (this.modal) {
        this.closeModal();
        event.preventDefault();
      }
      return;
    }
    const tag = (event.target instanceof HTMLElement ? event.target.tagName : "").toLowerCase();
    const editable = tag === "input" || tag === "select" || tag === "textarea";
    if (editable) return;
    if (this.modal) return;
    void this.ensureAudio();

    // Dialogues: Space / Enter advances.
    if (this.screen === "game" && currentBlock(this.save)?.kind === "scene" && !this.outro && !this.summary) {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        const btn = this.findVisibleAction("next-line");
        if (btn) {
          event.preventDefault();
          this.nextLine();
        }
      }
      return;
    }

    const kind = this.holdTargetKind();
    if (kind) {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (!this.keyHeld) {
          this.keyHeld = true;
          this.beginHold(kind, "key");
        }
        return;
      }
      if (event.key === "ArrowLeft" || event.key === ".") {
        event.preventDefault();
        this.appendElement(".", kind);
        return;
      }
      if (event.key === "ArrowRight" || event.key === "-") {
        event.preventDefault();
        this.appendElement("-", kind);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        if (kind === "free") this.backspaceFree();
        else this.setInputForHold(kind, this.currentInputFor(kind).slice(0, -1));
        return;
      }
    }
    if (this.screen === "game" && this.lesson?.phase === 3) {
      if (event.key === "Enter" && this.lesson.contextDone) {
        event.preventDefault();
        this.finishLesson();
        return;
      }
    }
    if (/^[1-4]$/.test(event.key)) {
      const buttons = [...this.root.querySelectorAll<HTMLButtonElement>(".choice-btn:not([disabled])")];
      const btn = buttons[Number(event.key) - 1];
      if (btn) {
        event.preventDefault();
        btn.click();
      }
    }
  }

  private onKeyUp(event: KeyboardEvent): void {
    if ((event.key === " " || event.key === "Enter") && this.keyHeld) {
      this.keyHeld = false;
      this.endHold("key");
    }
  }

  private findVisibleAction(action: string): HTMLElement | null {
    if (!this.dom) return null;
    return this.dom.screen.querySelector<HTMLElement>(`[data-action="${action}"]:not([disabled])`);
  }

  // ---------------------------------------------------------------- playback helpers

  private stopPlayback(): void {
    if (this.playHandle) {
      this.playHandle.cancel();
      this.playHandle = null;
    }
    if (this.playTimer) {
      window.clearTimeout(this.playTimer);
      this.playTimer = null;
    }
    this.world?.setSignal(false);
  }

  private playMorseToken(
    code: string,
    callbacks: { onToken?: (index: number) => void; onDone?: () => void; trackHeard?: boolean; wpm?: number; farnsworth?: number } = {}
  ): void {
    this.stopPlayback();
    const wpm = callbacks.wpm ?? this.settings.wpm;
    const farnsworth = callbacks.farnsworth ?? Math.min(this.settings.farnsworth, wpm);
    const events = morseEvents(code, timingFor(wpm, farnsworth));
    const isHeard = callbacks.trackHeard !== false;
    const seconds = totalDuration(events);
    if (isHeard) {
      const ms = Math.round(seconds * 1000);
      this.save.progress.stats.signalsHeard += 1;
      this.save.progress.stats.listeningMs += ms;
      logActivity(this.save, ms, dayKey());
      this.saveGame();
    }
    const handle = stationAudio.playEvents(events, {
      wpm,
      farnsworth,
      tone: this.settings.tone,
      volume: this.settings.volume,
      lightsOnly: this.settings.lightsOnly || this.audioUnavailable(),
      onTone: (active, element) => this.world?.setSignal(active, element ?? "."),
      onToken: callbacks.onToken
    });
    this.playHandle = handle;
    void handle.finished.then((result) => {
      if (result === "done") {
        this.playHandle = null;
        this.world?.setSignal(false);
        callbacks.onDone?.();
      }
    });
  }

  // ---------------------------------------------------------------- title / intro

  private showTitle(): void {
    this.stopPlayback();
    this.lesson = null;
    this.summary = null;
    this.outro = false;
    this.mode = null;
    this.modal = null;
    this.resetFinale();
    this.setScreen("title");
    this.root.dataset.practiceMode = "";
    this.applySettings(false);
    this.world?.setAttract(true);
    this.world?.setMood("clear");
    this.world?.setFocus("overview");
    this.renderScreen();
  }

  private continueGame(): void {
    if (this.save.progress.flags.storyDone) {
      this.showEnding();
      return;
    }
    if (!this.save.progress.flags.introSeen) {
      this.setScreen("intro");
      this.renderScreen();
      return;
    }
    this.enterGame();
  }

  private startNewGame(): void {
    this.stopPlayback();
    this.save = newSave();
    this.lesson = null;
    this.summary = null;
    this.outro = false;
    this.sceneLine = 0;
    this.blockKey = "";
    this.setScreen("intro");
    this.applySettings(false);
    this.world?.setAttract(false);
    this.world?.setMood("soft");
    this.world?.setFocus("window");
    this.saveGame();
    this.renderScreen();
  }

  private beginStory(): void {
    this.stopPlayback();
    this.save.progress.flags.introSeen = true;
    if (!this.save.progress.notes.includes("n-station")) this.save.progress.notes.push("n-station");
    this.save.progress.updatedAt = Date.now();
    this.saveGame();
    this.enterGame();
  }

  private enterGame(): void {
    this.setScreen("game");
    this.blockKey = "";
    this.sceneLine = 0;
    this.lesson = null;
    this.summary = null;
    this.outro = false;
    this.resetFinale();
    this.applySettings(false);
    this.world?.setAttract(false);
    this.renderGame();
  }

  private resetFinale(): void {
    this.finaleInput = "";
    this.finaleStage = 0;
    this.finaleHint = false;
    this.finaleMistakes = 0;
    this.finalePlaying = false;
    this.finaleWrong = false;
  }

  private topUtils(): string {
    const audioOn = !this.settings.lightsOnly && !this.audioUnavailable();
    return `
      <div class="top-utils">
        <div class="lang-switch" role="group" aria-label="${esc(this.t("language"))}">
          <button class="chip ${this.settings.lang === "it" ? "active" : ""}" data-action="set-lang" data-lang="it" aria-pressed="${this.settings.lang === "it"}">IT</button>
          <button class="chip ${this.settings.lang === "en" ? "active" : ""}" data-action="set-lang" data-lang="en" aria-pressed="${this.settings.lang === "en"}">EN</button>
        </div>
        <button class="icon-btn" data-action="toggle-audio" aria-label="${esc(this.t(audioOn ? "audioOn" : "audioOff"))}" title="${esc(this.t(audioOn ? "audioOn" : "audioOff"))}">
          <span class="audio-glyph ${audioOn ? "on" : "off"}">${audioOn ? "◖" : "○"}</span>
          <span class="icon-label">${esc(this.t(audioOn ? "audioOn" : "audioOff"))}</span>
        </button>
      </div>
    `;
  }

  private renderTitle(): string {
    const hasProgress = this.hasProgress();
    const done = this.save.progress.flags.storyDone;
    return `
      <section class="title-screen screen" aria-labelledby="game-title">
        <header class="title-top">
          <div class="brand-lockup">
            <span class="brand-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="brand-word">RONCIGLIO · 1987</span>
          </div>
          ${this.topUtils()}
        </header>
        <div class="title-grid">
          <div class="title-copy">
            <p class="eyebrow">${esc(this.t("appTitle"))} · PWA narrativa Morse</p>
            <h1 class="game-title" id="game-title"><span>${esc(this.t("appTitle").split(" · ")[0])}</span><em>·</em><span>${esc(this.t("appTitle").split(" · ")[1] ?? "LINEA")}</span></h1>
            <p class="game-sub">${esc(this.t("appSubtitle"))}</p>
            <p class="tagline">«${esc(this.t("appTagline"))}»</p>
            <p class="blurb">${esc(this.t("titleBlurb"))}</p>
            <div class="title-actions">
              <button class="btn primary" data-action="new-game">${esc(this.t(hasProgress ? "restartGame" : "newGame"))}</button>
              ${hasProgress ? `<button class="btn ghost" data-action="continue-game">${esc(this.t(done ? "toStation" : "continueGame"))}</button>` : ""}
              ${hasProgress ? `<button class="btn ghost" data-action="open-progress">${esc(this.t("openProgress"))}</button>` : ""}
            </div>
            <ul class="title-facts">
              <li><strong>5</strong><span>${this.settings.lang === "it" ? "notti" : "nights"}</span></li>
              <li><strong>24</strong><span>${this.settings.lang === "it" ? "lezioni Morse" : "Morse lessons"}</span></li>
              <li><strong>A–Z 0–9</strong><span>${this.settings.lang === "it" ? "procedure e segni" : "prosigns & punctuation"}</span></li>
              <li><strong>3D</strong><span>${this.settings.lang === "it" ? "diorama Blender" : "Blender diorama"}</span></li>
            </ul>
          </div>
          <aside class="title-postcard">
            <div class="postcard-frame">
              <img src="${import.meta.env.BASE_URL}art/backdrop-title.webp" alt="" width="1280" height="720" loading="eager" />
              <div class="postcard-caption"><span>Stazione Radio Ronciglio</span><span>quota 1456</span></div>
            </div>
            <p class="postcard-note">${esc(this.t("installHint"))}</p>
          </aside>
        </div>
        <footer class="title-footer">
          <span>${esc(this.t("appTagline"))}</span>
          <span>${this.settings.lang === "it" ? "IT / EN · offline · nessun dato lascia il dispositivo" : "IT / EN · offline · no data leaves your device"}</span>
        </footer>
      </section>
    `;
  }

  private renderIntro(): string {
    return `
      <section class="intro-screen screen">
        <header class="title-top">
          <div class="brand-lockup"><span class="brand-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-word">RADIO RONCIGLIO</span></div>
          ${this.topUtils()}
        </header>
        <article class="intro-card paper-card">
          <p class="eyebrow">${esc(this.t("introTitle"))}</p>
          <h1>${esc(this.t("appTitle"))} <span>${esc(this.t("appSubtitle"))}</span></h1>
          ${INTRO.map((p) => `<p>${esc(this.loc(p))}</p>`).join("")}
          <div class="row gap wrap">
            <button class="btn primary" data-action="begin-story">${esc(this.t("beginStory"))}</button>
            <button class="btn ghost" data-action="back-title">${esc(this.t("backToTitle"))}</button>
          </div>
        </article>
      </section>
    `;
  }

  // ---------------------------------------------------------------- game flow

  private renderGame(): void {
    if (this.save.progress.flags.storyDone) {
      this.showEnding();
      return;
    }
    this.setScreen("game");
    this.world?.setAttract(false);
    const night = currentNight(this.save);
    this.world?.setMood(night.mood as WorldMood);
    const block = currentBlock(this.save);

    if (this.summary) {
      this.dom!.screen.innerHTML = this.renderHud(night) + this.renderLessonSummary();
      return;
    }

    if (!block) {
      this.outro = true;
      this.renderOutro(night);
      return;
    }
    this.outro = false;
    const key = `${night.id}:${this.save.progress.blockIndex}:${block.kind === "lesson" ? block.id : block.id}`;
    if (key !== this.blockKey) {
      this.blockKey = key;
      if (block.kind === "scene") this.sceneLine = 0;
      if (block.kind === "lesson" && this.lesson?.id !== block.id) this.lesson = null;
      if (block.kind === "finale") this.resetFinale();
    }

    let content = "";
    if (block.kind === "scene") {
      content = this.renderScene(block.lines);
    } else if (block.kind === "finale") {
      content = this.renderFinale();
    } else if (this.lesson && this.lesson.id === block.id) {
      content = this.renderLesson();
    } else {
      content = this.renderLessonIntro(LESSON_BY_ID[block.id]);
    }
    this.dom!.screen.innerHTML = this.renderHud(night) + content;
    this.attachSceneFocus(block.kind === "scene" ? block.lines[this.sceneLine] : undefined);
  }

  private renderHud(night: ReturnType<typeof currentNight>): string {
    const blocks = night.blocks;
    const idx = Math.min(this.save.progress.blockIndex, blocks.length);
    const pct = Math.round((idx / blocks.length) * 100);
    const audioOn = !this.settings.lightsOnly && !this.audioUnavailable();
    return `
      <header class="game-hud">
        <div class="hud-left">
          <span class="hud-brand">PUNTO·LINEA</span>
          <span class="night-pill">${esc(this.t("nightLabel", { n: night.number }))} · ${esc(this.loc(night.title))}</span>
        </div>
        <div class="hud-progress" aria-hidden="true">
          <div class="hud-bar"><i style="width:${pct}%"></i></div>
          <span class="hud-step">${Math.min(idx + 1, blocks.length)}/${blocks.length}</span>
        </div>
        <div class="hud-right">
          <button class="hud-btn" data-action="open-notebook" title="${esc(this.t("notebook"))}"><span aria-hidden="true">▤</span><span class="hud-btn-label">${esc(this.t("notebook"))}</span></button>
          <button class="hud-btn" data-action="toggle-audio" aria-label="${esc(this.t(audioOn ? "audioOn" : "audioOff"))}"><span aria-hidden="true">${audioOn ? "◖" : "○"}</span></button>
          <button class="hud-btn" data-action="open-settings" title="${esc(this.t("settings"))}"><span aria-hidden="true">⚙</span><span class="hud-btn-label">${esc(this.t("settings"))}</span></button>
          <button class="hud-btn" data-action="open-menu" title="${esc(this.t("menu"))}"><span aria-hidden="true">☰</span></button>
        </div>
      </header>
      <div class="night-ribbon"><span>${esc(this.loc(night.date))}</span><span>${esc(this.loc(night.subtitle))}</span></div>
    `;
  }

  private speakerName(who: string): string {
    const key = ("speaker" + who.charAt(0).toUpperCase() + who.slice(1)) as StringKey;
    return this.t(key);
  }

  private renderScene(lines: StoryLine[]): string {
    const line = lines[Math.min(this.sceneLine, lines.length - 1)];
    const isLast = this.sceneLine >= lines.length - 1;
    return `
      <section class="story-stage">
        <div class="story-panel paper-card" data-speaker="${esc(line.who)}">
          <div class="story-speaker"><span class="speaker-dot" aria-hidden="true"></span>${esc(this.speakerName(line.who))}</div>
          <p class="story-text">${esc(this.loc(line.text))}</p>
          <div class="story-foot">
            <div class="story-dots" aria-hidden="true">${lines.map((_, i) => `<i class="${i === this.sceneLine ? "active" : i < this.sceneLine ? "done" : ""}"></i>`).join("")}</div>
            <button class="btn primary next-line" data-action="next-line">${esc(this.t(isLast ? "next" : "nextLine"))} <span aria-hidden="true">→</span></button>
          </div>
        </div>
      </section>
      <div class="diorama-dock" role="group" aria-label="${esc(this.t("dioramaHint"))}">
        <span class="diorama-dock-label">${esc(this.t("dioramaHint"))}</span>
        <button class="hotspot-btn" data-action="diorama-interact" data-target="cat" aria-label="${esc(this.t("hotspotCat"))}" title="${esc(this.t("hotspotCat"))}"><span aria-hidden="true">🐈</span><span class="hotspot-text">${esc(this.t("hotspotCat"))}</span></button>
        <button class="hotspot-btn" data-action="diorama-interact" data-target="radio" aria-label="${esc(this.t("hotspotRadio"))}" title="${esc(this.t("hotspotRadio"))}"><span aria-hidden="true">📻</span><span class="hotspot-text">${esc(this.t("hotspotRadio"))}</span></button>
        <button class="hotspot-btn" data-action="diorama-interact" data-target="stove" aria-label="${esc(this.t("hotspotStove"))}" title="${esc(this.t("hotspotStove"))}"><span aria-hidden="true">🔥</span><span class="hotspot-text">${esc(this.t("hotspotStove"))}</span></button>
        <button class="hotspot-btn" data-action="diorama-interact" data-target="window" aria-label="${esc(this.t("hotspotWindow"))}" title="${esc(this.t("hotspotWindow"))}"><span aria-hidden="true">❄</span><span class="hotspot-text">${esc(this.t("hotspotWindow"))}</span></button>
      </div>
    `;
  }

  private interactDiorama(target: "cat" | "radio" | "stove" | "window"): void {
    this.world?.interact(target);
    if (target === "cat") stationAudio.purr();
    else if (target === "radio") stationAudio.staticBurst();
    else if (target === "stove") stationAudio.click(1);
    else stationAudio.chime("ui");
    const key: StringKey = target === "cat" ? "hotspotCatText" : target === "radio" ? "hotspotRadioText" : target === "stove" ? "hotspotStoveText" : "hotspotWindowText";
    this.toast(this.t(key));
  }

  private attachSceneFocus(line: StoryLine | undefined): void {
    if (line?.focus) this.world?.setFocus(line.focus);
  }

  private nextLine(): void {
    const block = currentBlock(this.save);
    if (!block || block.kind !== "scene") return;
    if (this.sceneLine < block.lines.length - 1) {
      this.sceneLine += 1;
      this.renderGame();
      return;
    }
    const result = advanceBlock(this.save);
    this.saveGame();
    this.sceneLine = 0;
    this.blockKey = "";
    if (result === "night-end" || result === "story-end") {
      this.renderGame();
    } else {
      this.lesson = null;
      this.summary = null;
      this.renderGame();
    }
  }

  private renderLessonIntro(lesson: Lesson): string {
    const num = lessonNumber(lesson.id);
    return `
      <section class="lesson-stage">
        <article class="lesson-card paper-card">
          <div class="lesson-stamp">${esc(this.t("lessonLabel", { n: num }))}</div>
          <p class="eyebrow">${esc(this.settings.lang === "it" ? "Quaderno del guardiano" : "Keeper's notebook")}</p>
          <h2>${esc(this.loc(lesson.title))}</h2>
          <p class="lesson-brief">${esc(this.loc(lesson.brief))}</p>
          <div class="symbol-preview" aria-label="${esc(this.settings.lang === "it" ? "Simboli della lezione" : "Lesson symbols")}">
            ${lesson.symbols.map((s) => `<span class="symbol-chip"><b>${esc(symbolLabel(s))}</b><code>${esc(prettyCode(s))}</code></span>`).join("")}
          </div>
          <button class="btn primary" data-action="start-lesson">${esc(this.t("lessonStart"))}</button>
        </article>
      </section>
    `;
  }

  private renderOutro(night: ReturnType<typeof currentNight>): void {
    const isLast = this.save.progress.night >= NIGHTS.length;
    this.setScreen("game");
    this.dom!.screen.innerHTML =
      this.renderHud(night) +
      `
      <section class="chapter-overlay" role="dialog" aria-label="${esc(this.t("nightComplete", { n: this.save.progress.night }))}">
        <div class="chapter-card paper-card">
          <p class="eyebrow">${esc(this.t("nightComplete", { n: this.save.progress.night }))}</p>
          <h2>${esc(this.loc(night.title))}</h2>
          ${night.outro.map((l) => `<p class="outro-line">${esc(this.loc(l.text))}</p>`).join("")}
          <p class="outro-epigraph">«${esc(this.loc(night.epigraph))}»</p>
          <button class="btn primary" data-action="finish-night">${esc(this.t(isLast ? "continueGame" : "completeNight"))}</button>
        </div>
      </section>
    `;
  }

  private finishNightOutro(): void {
    const result = finishNight(this.save);
    this.saveGame();
    this.outro = false;
    this.blockKey = "";
    this.sceneLine = 0;
    this.lesson = null;
    this.summary = null;
    if (result.polaroid) {
      const pol = POLAROID_BY_ID[result.polaroid];
      if (pol) this.toast(this.t("polaroidUnlocked", { title: this.loc(pol.title) }));
    } else if (result.newNotes.length) {
      this.toast(this.t("noteUnlocked", { title: result.newNotes[0] }));
    }
    if (result.storyDone) {
      this.showEnding();
    } else {
      this.renderGame();
    }
  }

  // ---------------------------------------------------------------- lessons

  private optionPoolFor(lesson: Lesson): string[] {
    const base = lesson.vocabulary ?? unique([...lesson.symbols, ...lesson.drills]);
    if (base.length >= 2) return base;
    return unique([...base, ...ALL_SYMBOLS.filter((s) => s.length === 1)]).slice(0, 6);
  }

  private startLesson(): void {
    const block = currentBlock(this.save);
    if (!block || block.kind !== "lesson") return;
    const lesson = LESSON_BY_ID[block.id];
    const drills = lesson.drills;
    const recQueue = unique(drills).slice(0, 4);
    const writeQueue = lesson.write ?? unique(lesson.symbols).slice(0, 2);
    const pool = this.optionPoolFor(lesson);
    this.lesson = {
      id: lesson.id,
      phase: 0,
      listenIndex: 0,
      listenPlaying: false,
      listenPlayed: drills.map(() => false),
      recQueue,
      recIndex: 0,
      recOptions: optionsFor(recQueue[0], pool).slice(0, 4),
      recAnswered: false,
      recCorrect: false,
      recWrong: [],
      recTried: false,
      writeQueue: writeQueue.length ? writeQueue : unique(lesson.symbols).slice(0, 2),
      writeIndex: 0,
      writeInput: "",
      writeSolved: false,
      writeTried: false,
      writeMistakes: 0,
      contextWrong: [],
      contextDone: false,
      contextTried: false,
      firstTry: 0,
      answered: 0,
      mistakes: 0,
      playingRec: false
    };
    this.world?.setFocus("radio");
    this.renderGame();
    this.playListenIndex(0);
  }

  private phaseHeader(phase: number, title: string): string {
    const keys: StringKey[] = ["phaseListen", "phaseRecognize", "phaseWrite", "phaseContext"];
    return `
      <div class="lesson-head">
        <div class="lesson-head-top">
          <span class="phase-pill">${phase + 1}/4 · ${esc(this.t(keys[phase]))}</span>
          <div class="phase-dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i === phase ? "active" : i < phase ? "done" : ""}"></i>`).join("")}</div>
        </div>
        <h2>${esc(title)}</h2>
      </div>
    `;
  }

  private currentLesson(): { lesson: Lesson; s: LessonSession } | null {
    if (!this.lesson) return null;
    return { lesson: LESSON_BY_ID[this.lesson.id], s: this.lesson };
  }

  private renderLesson(): string {
    const ctx = this.currentLesson();
    if (!ctx) return "";
    const { lesson, s } = ctx;
    let body = "";
    if (s.phase === 0) body = this.renderListenPhase(lesson, s);
    else if (s.phase === 1) body = this.renderRecognizePhase(lesson, s);
    else if (s.phase === 2) body = this.renderWritePhase(lesson, s);
    else body = this.renderContextPhase(lesson, s);
    return `<section class="lesson-stage"><article class="lesson-panel paper-card" data-lesson-phase="${s.phase}">${body}</article></section>`;
  }

  private renderListenPhase(lesson: Lesson, s: LessonSession): string {
    const drills = lesson.drills;
    return `
      ${this.phaseHeader(0, this.t("listenTitle"))}
      <p class="lesson-body">${esc(this.t("listenBody"))}</p>
      <div class="drill-cards">
        ${drills.map((d, i) => `<div class="drill-card ${s.listenIndex === i && s.listenPlaying ? "playing" : ""} ${s.listenPlayed[i] ? "heard" : ""}" data-drill="${i}">
          <span class="drill-symbol">${esc(symbolLabel(d))}</span>
          <code>${esc(prettyCode(d))}</code>
        </div>`).join("")}
      </div>
      <div class="lesson-controls">
        <button class="btn ghost play-listen" data-action="play-listen">${esc(this.t(s.listenPlaying ? "playing" : s.listenPlayed.some(Boolean) ? "replaySignal" : "playSignal"))}</button>
        <button class="btn primary" data-action="lesson-next">${esc(this.t("next"))} →</button>
      </div>
      <p class="micro-hint">${esc(this.t("noSoundHint"))}</p>
    `;
  }

  private playListenIndex(index: number): void {
    const ctx = this.currentLesson();
    if (!ctx || ctx.s.phase !== 0) return;
    const { lesson, s } = ctx;
    if (index >= lesson.drills.length) {
      s.listenPlaying = false;
      s.listenIndex = 0;
      this.refreshLessonDom();
      return;
    }
    s.listenIndex = index;
    s.listenPlaying = true;
    this.refreshLessonDom();
    const drill = lesson.drills[index];
    this.playMorseToken(codeFor(drill), {
      onToken: (i) => {
        void i;
        this.highlightDrill(index);
      },
      onDone: () => {
        const cur = this.currentLesson();
        if (!cur || cur.s.phase !== 0 || cur.s !== this.lesson) return;
        cur.s.listenPlayed[index] = true;
        this.playListenIndex(index + 1);
      }
    });
  }

  private playListenAll(): void {
    const ctx = this.currentLesson();
    if (!ctx || ctx.s.phase !== 0) return;
    if (ctx.s.listenPlaying) {
      this.stopPlayback();
      ctx.s.listenPlaying = false;
      this.refreshLessonDom();
      return;
    }
    ctx.s.listenPlayed = ctx.s.listenPlayed.map(() => false);
    this.playListenIndex(0);
  }

  private highlightDrill(index: number): void {
    if (!this.dom) return;
    this.dom.screen.querySelectorAll<HTMLElement>(".drill-card").forEach((el) => {
      el.classList.toggle("speaking", Number(el.dataset.drill) === index);
    });
  }

  private refreshLessonDom(): void {
    if (!this.dom) return;
    // Re-render only the current panel to keep the scene stable.
    if (this.screen === "game" && this.lesson && !this.summary) {
      const panel = this.dom.screen.querySelector<HTMLElement>(".lesson-panel");
      if (panel) {
        panel.outerHTML = `<article class="lesson-panel paper-card" data-lesson-phase="${this.lesson.phase}">${this.renderLessonInner()}</article>`;
        return;
      }
      this.renderGame();
    } else if (this.screen === "practice") {
      this.renderPracticeMode();
    }
  }

  private renderLessonInner(): string {
    const ctx = this.currentLesson();
    if (!ctx) return "";
    const { lesson, s } = ctx;
    if (s.phase === 0) return this.renderListenPhase(lesson, s);
    if (s.phase === 1) return this.renderRecognizePhase(lesson, s);
    if (s.phase === 2) return this.renderWritePhase(lesson, s);
    return this.renderContextPhase(lesson, s);
  }

  private renderRecognizePhase(lesson: Lesson, s: LessonSession): string {
    const item = s.recQueue[s.recIndex];
    return `
      ${this.phaseHeader(1, this.t("recognizeTitle"))}
      <div class="quiz-meta">${esc(this.t("writeProgress", { done: s.recIndex + 1, total: s.recQueue.length }))} · ${esc(this.loc(lesson.title))}</div>
      <div class="replay-row">
        <button class="btn lamp-btn" data-action="play-recognize" aria-label="${esc(this.t("recognizeAgain"))}"><span class="lamp-orb ${s.playingRec ? "lit" : ""}" aria-hidden="true"></span>${esc(this.t("recognizeAgain"))}</button>
      </div>
      <div class="choice-grid">
        ${s.recOptions.map((opt, i) => {
          const isWrong = s.recWrong.includes(opt);
          const isCorrect = s.recAnswered && opt === item;
          return `<button class="choice-btn ${isCorrect ? "correct" : ""} ${isWrong ? "wrong" : ""}" data-action="choice" data-choice="${esc(opt)}" ${isWrong || s.recAnswered ? "disabled" : ""}><span class="choice-key">${i + 1}</span>${esc(symbolLabel(opt))}</button>`;
        }).join("")}
      </div>
      ${s.recAnswered ? `<div class="feedback correct"><strong>${esc(this.t("correct"))}</strong><span>${esc(this.t("correctBody", { symbol: symbolLabel(item), code: prettyCode(item) }))}</span></div>
        <div class="lesson-controls"><button class="btn primary" data-action="lesson-next">${esc(this.t("next"))} →</button></div>` :
        s.recWrong.length ? `<div class="feedback wrong"><strong>${esc(this.t("wrong"))}</strong><span>${esc(this.t("wrongBody", { symbol: symbolLabel(item), code: prettyCode(item) }))}</span></div>
        <div class="lesson-controls"><button class="btn ghost" data-action="lesson-next">${esc(this.t("next"))} →</button></div>` : ""}
    `;
  }

  private beginRecognizeItem(): void {
    const ctx = this.currentLesson();
    if (!ctx) return;
    const { lesson, s } = ctx;
    const item = s.recQueue[s.recIndex];
    s.recOptions = unique(optionsFor(item, this.optionPoolFor(lesson))).slice(0, 4);
    if (!s.recOptions.includes(item)) s.recOptions[0] = item;
    s.recAnswered = false;
    s.recCorrect = false;
    s.recWrong = [];
    s.recTried = false;
    s.playingRec = true;
    this.refreshLessonDom();
    this.playRecognize();
  }

  private playRecognize(): void {
    const ctx = this.currentLesson();
    if (!ctx) return;
    const item = ctx.s.recQueue[ctx.s.recIndex];
    ctx.s.playingRec = true;
    this.refreshLessonDom();
    this.world?.setFocus("radio");
    this.playMorseToken(codeFor(item), {
      onToken: () => {
        if (this.lesson) this.lesson.playingRec = true;
      },
      onDone: () => {
        if (this.lesson && this.lesson.phase === 1) {
          this.lesson.playingRec = false;
          this.refreshLessonDom();
        }
      }
    });
  }

  private answerRecognize(choice: string): void {
    const ctx = this.currentLesson();
    if (!ctx || ctx.s.phase !== 1 || ctx.s.recAnswered) return;
    const { s } = ctx;
    const item = s.recQueue[s.recIndex];
    if (choice === item) {
      if (!s.recTried) s.firstTry += 1;
      s.recTried = true;
      s.answered += 1;
      s.recAnswered = true;
      s.recCorrect = true;
      const res = recordSignal(this.save, item, true);
      this.root.dataset.lastMastery = String(res.level);
      this.saveGame();
      stationAudio.chime("correct");
      this.refreshLessonDom();
    } else {
      if (!s.recWrong.includes(choice)) {
        s.recWrong.push(choice);
        s.mistakes += 1;
        recordSignal(this.save, item, false);
        this.saveGame();
      }
      stationAudio.chime("wrong");
      this.refreshLessonDom();
    }
  }

  private renderWritePhase(lesson: Lesson, s: LessonSession): string {
    const target = s.writeQueue[s.writeIndex];
    return `
      ${this.phaseHeader(2, this.t("writeTitle"))}
      <div class="quiz-meta">${esc(this.t("writeProgress", { done: s.writeIndex + 1, total: s.writeQueue.length }))} · ${esc(this.loc(lesson.title))}</div>
      <p class="write-prompt">${esc(this.t("writePrompt", { symbol: symbolLabel(target) }))}</p>
      <div class="target-code" aria-label="${esc(this.t("showedCode"))}">${esc(prettyCode(target))}</div>
      <div class="write-display" data-write-input="${esc(s.writeInput)}">
        <span class="morse-typed">${esc(prettyMorse(s.writeInput) || "…")}</span>
        <small>${esc(this.t("wroteSignal"))}</small>
      </div>
      ${this.keyPadHtml("write", s.writeInput)}
      ${s.writeSolved ?
        `<div class="feedback correct"><strong>${esc(this.t("writeOk", { symbol: symbolLabel(target) }))}</strong></div>
         <div class="lesson-controls"><button class="btn primary" data-action="lesson-next">${esc(this.t("next"))} →</button></div>` :
        s.writeTried ? `<div class="feedback wrong"><strong>${esc(this.t("writeWrong", { symbol: symbolLabel(target) }))}</strong><span>${esc(prettyCode(target))}</span></div>
         <div class="lesson-controls"><button class="btn primary" data-action="write-send">${esc(this.t("sendKey"))}</button></div>` :
        `<div class="lesson-controls"><button class="btn ghost" data-action="write-clear">${esc(this.t("clearKey"))}</button><button class="btn primary" data-action="write-send">${esc(this.t("sendKey"))}</button></div>`}
      <p class="micro-hint">${esc(this.t("holdKey"))}</p>
    `;
  }

  private keyPadHtml(kind: HoldKind, input: string): string {
    const action = kind === "write" ? "key-element" : `${kind}-element`;
    return `
      <div class="key-area">
        <button class="telegraph-key" data-hold-key="${kind}" aria-label="${esc(this.t("pressKey"))}" type="button">
          <span class="key-base" aria-hidden="true"></span>
          <span class="key-lever" aria-hidden="true"></span>
          <span class="key-knob" aria-hidden="true"></span>
        </button>
        <div class="key-element-buttons">
          <button class="key-element dot" data-action="${action}" data-element="." type="button"><b>·</b><span>${esc(this.t("keyDot"))}</span></button>
          <button class="key-element dash" data-action="${action}" data-element="-" type="button"><b>—</b><span>${esc(this.t("keyDash"))}</span></button>
        </div>
        <span class="sr-only" aria-live="polite">${esc(prettyMorse(input))}</span>
      </div>
    `;
  }

  private sendWrite(): void {
    const ctx = this.currentLesson();
    if (!ctx || ctx.s.phase !== 2 || ctx.s.writeSolved) return;
    const { s } = ctx;
    const target = s.writeQueue[s.writeIndex];
    if (!s.writeInput) {
      s.writeTried = true;
      this.refreshLessonDom();
      return;
    }
    if (matchesSymbol(s.writeInput, target)) {
      s.writeSolved = true;
      s.writeTried = false;
      s.firstTry += 1;
      s.answered += 1;
      const res = recordSignal(this.save, target, true);
      this.root.dataset.lastMastery = String(res.level);
      this.saveGame();
      stationAudio.chime("correct");
    } else {
      s.writeTried = true;
      s.writeMistakes += 1;
      s.mistakes += 1;
      recordSignal(this.save, target, false);
      this.saveGame();
      stationAudio.chime("wrong");
    }
    this.refreshLessonDom();
  }

  private renderContextPhase(lesson: Lesson, s: LessonSession): string {
    const c = lesson.context;
    return `
      ${this.phaseHeader(3, this.t("contextTitle"))}
      <blockquote class="radio-message">
        <code>${esc(prettyMorse(encodeMorse(c.message)))}</code>
        <button class="btn lamp-btn small" data-action="play-context"><span class="lamp-orb" aria-hidden="true"></span>${esc(this.t("decodeAgain"))}</button>
      </blockquote>
      <p class="write-prompt">${esc(this.t("contextPrompt"))}</p>
      <div class="choice-grid">
        ${c.choices.map((opt, i) => {
          const wrong = s.contextWrong.includes(opt);
          const right = s.contextDone && opt === c.answer;
          return `<button class="choice-btn ${right ? "correct" : ""} ${wrong ? "wrong" : ""}" data-action="context-choice" data-choice="${esc(opt)}" ${wrong || s.contextDone ? "disabled" : ""}><span class="choice-key">${i + 1}</span>${esc(opt)}</button>`;
        }).join("")}
      </div>
      ${s.contextDone ?
        `<div class="feedback correct"><strong>${esc(this.t("contextCorrect"))}</strong><span>${esc(this.loc(c.explain))}</span></div>
         <div class="lesson-controls"><button class="btn primary" data-action="finish-lesson">${esc(this.t("lessonDone"))} →</button></div>` :
        s.contextWrong.length ? `<div class="feedback wrong"><strong>${esc(this.t("contextWrong"))}</strong></div>` : ""}
      ${!s.contextDone ? `<div class="lesson-controls"><button class="btn ghost" data-action="skip-context">${esc(this.settings.lang === "it" ? "Salta per ora" : "Skip for now")}</button></div>` : ""}
    `;
  }

  private playContext(): void {
    const ctx = this.currentLesson();
    if (!ctx) return;
    const message = ctx.lesson.context.message;
    const code = encodeMorse(message);
    this.playMorseToken(code, {});
  }

  private answerContext(choice: string): void {
    const ctx = this.currentLesson();
    if (!ctx || ctx.s.phase !== 3 || ctx.s.contextDone) return;
    const { lesson, s } = ctx;
    if (choice === lesson.context.answer) {
      s.contextDone = true;
      s.answered += 1;
      s.firstTry += s.contextWrong.length ? 0 : 1;
      const fresh = markContextSolved(this.save, lesson.id);
      recordSignal(this.save, lesson.context.answer, true);
      this.saveGame();
      stationAudio.chime("correct");
      if (fresh) this.toast(this.t("contextSavedNote"));
      this.refreshLessonDom();
    } else {
      if (!s.contextWrong.includes(choice)) {
        s.contextWrong.push(choice);
        s.mistakes += 1;
        recordSignal(this.save, lesson.context.answer, false);
        this.saveGame();
      }
      stationAudio.chime("wrong");
      this.refreshLessonDom();
    }
  }

  private lessonNext(): void {
    const ctx = this.currentLesson();
    if (!ctx) return;
    const { lesson, s } = ctx;
    this.stopPlayback();
    if (s.phase === 0) {
      s.listenPlaying = false;
      s.phase = 1;
      s.recIndex = 0;
      this.refreshLessonDom();
      if (s.recQueue.length) this.playRecognize();
      return;
    }
    if (s.phase === 1) {
      if (s.recIndex < s.recQueue.length - 1) {
        s.recIndex += 1;
        this.beginRecognizeItem();
        this.playRecognize();
        return;
      }
      s.phase = 2;
      this.world?.setFocus("key");
      this.refreshLessonDom();
      return;
    }
    if (s.phase === 2) {
      if (s.writeIndex < s.writeQueue.length - 1) {
        s.writeIndex += 1;
        s.writeInput = "";
        s.writeSolved = false;
        s.writeTried = false;
        this.refreshLessonDom();
        return;
      }
      s.phase = 3;
      this.world?.setFocus("radio");
      this.refreshLessonDom();
      if (lesson.context.message) this.playContext();
      return;
    }
  }

  private finishLesson(): void {
    const ctx = this.currentLesson();
    if (!ctx) return;
    const { lesson, s } = ctx;
    this.stopPlayback();
    const score = s.answered > 0 ? Math.round((s.firstTry / Math.max(1, s.answered)) * 100) : 100;
    const completion = completeLesson(this.save, lesson.id, score);
    this.saveGame();
    this.summary = { lesson, newNotes: completion.newNotes, score, nightEnded: completion.nightEnded };
    this.lesson = null;
    this.root.dataset.lessonPhase = "";
    for (const title of completion.newNotes) this.toast(this.t("noteUnlocked", { title }));
    stationAudio.chime("complete");
    this.renderGame();
  }

  private renderLessonSummary(): string {
    const sum = this.summary!;
    return `
      <section class="lesson-stage">
        <article class="lesson-complete paper-card">
          <div class="stamp-badge" aria-hidden="true">✓</div>
          <p class="eyebrow">${esc(this.t("lessonLabel", { n: lessonNumber(sum.lesson.id) }))}</p>
          <h2>${esc(this.t("lessonDone"))}</h2>
          <p class="lesson-brief">${esc(this.loc(sum.lesson.title))}</p>
          <p class="lesson-body">${esc(this.t("lessonSummaryBody"))}</p>
          <div class="summary-stats">
            <span><b>${sum.score}%</b>${esc(this.settings.lang === "it" ? "al primo colpo" : "first try")}</span>
            ${sum.newNotes.length ? `<span><b>+${sum.newNotes.length}</b>${esc(this.t("tabNotes"))}</span>` : ""}
          </div>
          <button class="btn primary" data-action="continue-story">${esc(this.t("continueStory"))} →</button>
        </article>
      </section>
    `;
  }

  private continueAfterLesson(): void {
    this.summary = null;
    this.lesson = null;
    this.blockKey = "";
    this.sceneLine = 0;
    this.renderGame();
  }

  // ---------------------------------------------------------------- input & key routing

  private currentInputFor(kind: HoldKind): string {
    if (kind === "write") return this.lesson?.writeInput ?? "";
    if (kind === "free" && this.mode?.kind === "free") return this.mode.input;
    if (kind === "qso" && this.mode?.kind === "qso") return this.mode.input;
    if (kind === "finale") return this.finaleInput;
    return "";
  }

  private setInputForHold(kind: HoldKind, value: string): void {
    if (kind === "write" && this.lesson) {
      this.lesson.writeInput = value;
      this.lesson.writeTried = false;
      this.refreshLessonDom();
      return;
    }
    if (kind === "free" && this.mode?.kind === "free") {
      this.mode.input = value;
      this.renderPracticeMode();
      return;
    }
    if (kind === "qso" && this.mode?.kind === "qso") {
      this.mode.input = value;
      this.mode.tried = false;
      this.renderPracticeMode();
      return;
    }
    if (kind === "finale") {
      this.finaleInput = value;
      this.renderGame();
    }
  }

  private appendElement(element: "." | "-", forcedKind?: HoldKind): void {
    const kind = forcedKind ?? this.holdTargetKind();
    if (!kind) return;
    const ctx = this.lesson;
    if (kind === "write" && (!ctx || ctx.phase !== 2 || ctx.writeSolved)) return;
    if (kind === "free" && this.mode?.kind !== "free") return;
    if (kind === "qso" && (this.mode?.kind !== "qso" || this.mode.solved || this.mode.done)) return;
    if (kind === "finale" && (currentBlock(this.save)?.kind !== "finale" || this.finaleStage >= 2)) return;
    const next = this.currentInputFor(kind) + element;
    if (kind === "finale") this.finaleWrong = false;
    this.save.progress.stats.keyPresses += 1;
    this.world?.tapKeyFlash();
    stationAudio.click(0.55);
    if (kind === "free" && this.mode?.kind === "free") {
      this.mode.input = next;
      this.renderPracticeMode();
      if (this.freeCommitTimer) window.clearTimeout(this.freeCommitTimer);
      this.freeCommitTimer = window.setTimeout(() => this.commitFreeLetter(), 1100);
      return;
    }
    this.saveGame();
    this.setInputForHold(kind, next);
  }

  private backspaceFree(): void {
    if (this.mode?.kind !== "free") return;
    if (this.mode.input) this.mode.input = this.mode.input.slice(0, -1);
    else if (this.mode.text) this.mode.text = this.mode.text.slice(0, -1);
    this.renderPracticeMode();
  }

  private commitFreeLetter(): void {
    if (this.mode?.kind !== "free") return;
    const m = this.mode;
    if (!m.input) return;
    const decoded = decodeMorse(m.input, { raw: true });
    const text = decoded.length === 1 && /^[A-Z0-9.,?/+=:'!()"@&-]$/.test(decoded) ? decoded : `[${prettyMorse(m.input)}]`;
    m.text = (m.text ? m.text + " " : "") + text;
    m.input = "";
    this.save.progress.stats.signalsSent += 1;
    this.saveGame();
    this.renderPracticeMode();
  }

  private clearFree(): void {
    if (this.mode?.kind !== "free") return;
    if (this.freeCommitTimer) window.clearTimeout(this.freeCommitTimer);
    this.mode.input = "";
    this.mode.text = "";
    this.renderPracticeMode();
  }

  private sendQso(): void {
    if (this.mode?.kind !== "qso" || this.mode.solved || this.mode.done) return;
    const turn = QSO_TURNS[this.mode.turn];
    if (!this.mode.input) {
      this.mode.tried = true;
      this.renderPracticeMode();
      return;
    }
    if (matchesSymbol(this.mode.input, turn.reply)) {
      this.mode.solved = true;
      this.mode.tried = false;
      recordSignal(this.save, turn.reply, true);
      this.saveGame();
      this.world?.setSignal(true, "-");
      window.setTimeout(() => this.world?.setSignal(false), 160);
      stationAudio.chime("correct");
    } else {
      this.mode.tried = true;
      recordSignal(this.save, turn.reply, false);
      this.saveGame();
      stationAudio.chime("wrong");
    }
    this.renderPracticeMode();
  }

  private nextQsoTurn(): void {
    if (this.mode?.kind !== "qso") return;
    if (this.mode.turn >= QSO_TURNS.length - 1) {
      this.mode.done = true;
      this.mode.solved = false;
      this.save.progress.stats.signalsSent += 1;
      this.saveGame();
      stationAudio.chime("complete");
    } else {
      this.mode.turn += 1;
      this.mode.input = "";
      this.mode.solved = false;
      this.mode.tried = false;
      this.mode.wrong = [];
      this.mode.showHint = false;
    }
    this.renderPracticeMode();
  }

  // ---------------------------------------------------------------- finale (interactive key)

  private renderFinale(): string {
    if (this.finaleStage >= 2) {
      return `
        <section class="finale-stage">
          <article class="lesson-panel finale-panel paper-card" data-finale-stage="2">
            <div class="lesson-head">
              <div class="lesson-head-top">
                <span class="phase-pill">${esc(this.t("finaleTitle"))}</span>
                <div class="phase-dots" aria-hidden="true"><i class="done"></i><i class="done"></i></div>
              </div>
              <h2>${esc(this.t("finaleAnswerTitle"))}</h2>
            </div>
            <div class="radio-message finale-incoming">
              <code>${esc(prettyMorse(codeFor(FINALE_MESSAGE)))}</code>
            </div>
            <div class="finale-answer" data-finale-answer>
              <p class="finale-answer-voice"><span class="speaker-dot" aria-hidden="true"></span>${esc(this.t("speakerMichele"))}</p>
              <p class="finale-answer-text">${esc(FINALE_MESSAGE)}</p>
              <p class="lesson-body">${esc(this.t("finaleAnswerBody"))}</p>
            </div>
            <div class="lesson-controls">
              <button class="btn ghost" data-action="finale-replay"><span class="lamp-orb ${this.finalePlaying ? "lit" : ""}" aria-hidden="true"></span>${esc(this.t("finaleReplay"))}</button>
              <button class="btn primary" data-action="finale-continue">${esc(this.t("finaleContinue"))} →</button>
            </div>
          </article>
        </section>
      `;
    }
    const target = this.finaleStage === 0 ? "ARIA SERENA" : "73";
    const code = codeFor(target);
    return `
      <section class="finale-stage">
        <article class="lesson-panel finale-panel paper-card" data-finale-stage="${this.finaleStage}">
          <div class="lesson-head">
            <div class="lesson-head-top">
              <span class="phase-pill">${esc(this.t("finaleTitle"))}</span>
              <div class="phase-dots" aria-hidden="true">${[0, 1].map((i) => `<i class="${i === this.finaleStage ? "active" : i < this.finaleStage ? "done" : ""}"></i>`).join("")}</div>
            </div>
            <h2>${esc(this.t("finaleTitle"))}</h2>
          </div>
          <p class="lesson-body">${esc(this.t("finaleIntro"))}</p>
          <div class="quiz-meta">${esc(this.t("finaleStage", { n: this.finaleStage + 1 }))}</div>
          <p class="write-prompt">${esc(this.t("writePrompt", { symbol: target }))}</p>
          ${this.finaleHint ? `<div class="target-code finale-code" data-finale-code>${esc(prettyMorse(code))}</div>` : ""}
          <div class="write-display" data-finale-input="${esc(this.finaleInput)}">
            <span class="morse-typed">${esc(prettyMorse(this.finaleInput) || "…")}</span>
            <small>${esc(this.t("wroteSignal"))}</small>
          </div>
          ${this.keyPadHtml("finale", this.finaleInput)}
          ${this.finaleWrong ? `<div class="feedback wrong"><strong>${esc(this.t("finaleWrong"))}</strong></div>` : ""}
          <div class="lesson-controls">
            <button class="btn ghost small" data-action="finale-hint">${esc(this.t(this.finaleHint ? "finaleHideHint" : "finaleShowHint"))}</button>
            <button class="btn ghost" data-action="finale-clear">${esc(this.t("finaleClear"))}</button>
            <button class="btn primary" data-action="finale-send">${esc(this.t("finaleTransmit"))}</button>
          </div>
          <p class="micro-hint">${esc(this.t("finaleHelp"))}</p>
        </article>
      </section>
    `;
  }

  private sendFinale(): void {
    if (currentBlock(this.save)?.kind !== "finale" || this.finaleStage >= 2) return;
    const target = this.finaleStage === 0 ? "ARIA SERENA" : "73";
    if (!this.finaleInput) {
      this.finaleWrong = true;
      this.renderGame();
      return;
    }
    if (matchesSymbol(this.finaleInput, target)) {
      this.save.progress.stats.correct += 1;
      this.save.progress.stats.signalsSent += 1;
      this.finaleStage = (this.finaleStage + 1) as 0 | 1 | 2;
      this.finaleInput = "";
      this.finaleWrong = false;
      this.finaleHint = false;
      this.saveGame();
      stationAudio.chime("correct");
      this.renderGame();
      if (this.finaleStage >= 2) {
        window.setTimeout(() => this.playFinaleAnswer(), 220);
      }
    } else {
      this.save.progress.stats.mistakes += 1;
      this.finaleMistakes += 1;
      this.finaleWrong = true;
      this.saveGame();
      stationAudio.chime("wrong");
      this.renderGame();
    }
  }

  private playFinaleAnswer(): void {
    if (currentBlock(this.save)?.kind !== "finale" || this.finaleStage < 2) return;
    this.finalePlaying = true;
    this.world?.setFocus("radio");
    this.playMorseToken(codeFor(FINALE_MESSAGE), {
      trackHeard: false,
      wpm: this.settings.wpm,
      onDone: () => {
        this.finalePlaying = false;
      }
    });
  }

  private continueAfterFinale(): void {
    if (currentBlock(this.save)?.kind !== "finale") return;
    this.stopPlayback();
    this.finalePlaying = false;
    const result = advanceBlock(this.save);
    this.saveGame();
    this.blockKey = "";
    this.sceneLine = 0;
    this.resetFinale();
    if (result === "night-end" || result === "story-end") {
      this.renderGame();
    } else {
      this.renderGame();
    }
  }

  // ---------------------------------------------------------------- ending

  private showEnding(): void {
    this.stopPlayback();
    this.setScreen("ending");
    this.lesson = null;
    this.summary = null;
    this.outro = false;
    this.world?.setAttract(false);
    this.world?.setMood("dawn");
    this.world?.setFocus("window");
    this.save.progress.flags.storyDone = true;
    this.save.progress.flags.endingSeen = true;
    this.saveGame();
    this.renderScreen();
    stationAudio.chime("complete");
  }

  private renderEnding(): string {
    const evaluation = evaluateEnding(this.save);
    const best = this.save.bestSpeedWpm ? `${this.save.bestSpeedWpm} WPM` : "—";
    return `
      <section class="ending-screen screen">
        <header class="title-top">
          <div class="brand-lockup"><span class="brand-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-word">RADIO RONCIGLIO · 24.12.1987</span></div>
          ${this.topUtils()}
        </header>
        <div class="ending-card paper-card">
          <p class="eyebrow">${esc(this.t("endingSub"))}</p>
          <h1 class="ending-title">${esc(this.t("endingTitle"))}</h1>
          <div class="ending-body">
            ${ENDING_PARAGRAPHS.map((p) => `<p>${esc(this.loc(p))}</p>`).join("")}
          </div>
          <h3>${esc(this.t("endingCodesTitle"))}</h3>
          <div class="ending-codes">
            ${evaluation.codes.map((code) => `
              <div class="ending-code">
                <code>${esc(prettyMorse(codeFor(code)))}</code>
                <span>${esc(code)}</span>
                <button class="btn small ghost" data-action="play-end-code" data-code="${esc(code)}" aria-label="${esc(this.t("playSignal"))}">▶</button>
              </div>`).join("")}
          </div>
          <div class="ending-variants">
            ${evaluation.variants.map((v) => `
              <article class="ending-variant">
                <p class="eyebrow">${esc(this.t("endingVariant"))}</p>
                <h4>${esc(this.loc(v.heading))}</h4>
                <p>${esc(this.loc(v.text))}</p>
              </article>`).join("")}
          </div>
          <div class="summary-stats ending-stats">
            <span><b>${evaluation.masteredCount}</b>${esc(this.t("statMastered"))}</span>
            <span><b>${evaluation.contextsSolved}</b>${esc(this.settings.lang === "it" ? "messaggi decodificati" : "messages decoded")}</span>
            <span><b>${best}</b>${esc(this.t("statBest"))}</span>
          </div>
          <div class="row gap wrap">
            <button class="btn primary" data-action="open-practice">${esc(this.t("toStation"))} →</button>
            <button class="btn ghost" data-action="back-title">${esc(this.t("backToTitle"))}</button>
          </div>
        </div>
      </section>
    `;
  }

  // ---------------------------------------------------------------- progress notebook

  private showProgress(): void {
    this.closeModal();
    this.stopPlayback();
    this.setScreen("progress");
    this.world?.setAttract(false);
    this.world?.setMood("dawn");
    this.world?.setFocus("overview");
    this.applySettings(false);
    this.renderScreen();
  }

  private applySuggestedWpm(wpm: number): void {
    if (!Number.isFinite(wpm)) return;
    this.settings.wpm = Math.max(5, Math.min(12, Math.round(wpm * 2) / 2));
    if (this.settings.farnsworth > this.settings.wpm) this.settings.farnsworth = this.settings.wpm;
    this.applySettings();
    this.toast(this.t("saved"));
    this.renderScreen();
  }

  private startCoachDrill(): void {
    this.stopPlayback();
    const weak = weakestSymbols(this.save.mastery, 8);
    const targets = weak.length ? weak : this.practicePool().slice(0, 8);
    const optionPool = unique([...targets, ...PRACTICE_POOL]);
    const rng = Math.random;
    this.modeId = "review";
    this.modeResult = null;
    this.root.dataset.practiceMode = "review";
    this.setScreen("practice");
    this.applySettings(false);
    this.world?.setAttract(false);
    this.world?.setFocus("radio");
    this.mode = {
      kind: "quiz", mode: "review", titleKey: "coachTitle", queue: targets,
      optionSets: targets.map((item) => optionsFor(item, optionPool, rng).slice(0, 4)),
      index: 0, score: 0, answered: false, correct: false, wrong: [], tried: false, playing: false, finished: false
    };
    this.renderPracticeMode();
    this.playQuizSignal();
  }

  private renderProgress(): string {
    const today = dayKey();
    const activity = this.save.progress.activity;
    const streak = streakDays(activity, today);
    const minutesToday = Math.floor(dayMs(this.save, today) / 60_000);
    const cells = heatmapDays(activity, 28, today);
    const groups = groupMastery(this.save.mastery);
    const groupKeys: Record<string, StringKey> = { letters: "groupLetters", digits: "groupDigits", punctuation: "groupPunctuation", prosigns: "groupProsigns" };
    const weakest = weakestSymbols(this.save.mastery, 6);
    const suggestion = suggestedWpm(this.save, this.settings);
    const reasonKey: StringKey = suggestion.reason === "up" ? "progressWpmUp" : suggestion.reason === "down" ? "progressWpmDown" : "progressWpmKeep";
    const goals = softGoals(this.save, this.practice, today);
    const tapesCount = unlockedTapes(this.save).length;
    const polCount = this.save.progress.polaroids.length;
    const best = this.save.bestSpeedWpm ? `${this.save.bestSpeedWpm} WPM` : "—";
    const goalKeys: Record<string, StringKey> = { daily: "goalDaily", dictation: "goalDictation", polaroids: "goalPolaroids" };
    const activityTotal = cells.reduce((acc, c) => acc + c.minutes, 0);
    return `
      <section class="progress-screen screen">
        <header class="title-top">
          <div class="brand-lockup"><span class="brand-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-word">${esc(this.t("progressTitle"))}</span></div>
          ${this.topUtils()}
        </header>
        <div class="progress-wrap">
          <div class="progress-head paper-card">
            <p class="eyebrow">${esc(this.t("appTitle"))} · ${esc(this.t("openProgress"))}</p>
            <h1>${esc(this.t("progressTitle"))}</h1>
            <p>${esc(this.t("progressSub"))}</p>
            <div class="progress-kpis">
              <div class="progress-kpi"><b>${streak}</b><span>${esc(this.t("progressStreak"))}</span></div>
              <div class="progress-kpi"><b>${minutesToday}</b><span>${esc(this.t("progressToday"))}</span></div>
              <div class="progress-kpi"><b>${best}</b><span>${esc(this.t("statBest"))}</span></div>
              <div class="progress-kpi"><b>${polCount}/5</b><span>${esc(this.t("tabPolaroids"))}</span></div>
            </div>
          </div>
          <div class="progress-grid">
            <section class="paper-card progress-card progress-heat">
              <h2>${esc(this.t("progressHeatmap"))}</h2>
              <div class="heat-grid" role="img" aria-label="${esc(this.t("progressHeatmap"))}: ${activityTotal} minuti">
                ${cells.map((c) => `<span class="heat-cell level-${c.level} ${c.isToday ? "today" : ""}" data-date="${c.date}" title="${c.date} · ${c.minutes} min"></span>`).join("")}
              </div>
              <p class="micro-hint">${esc(this.t("progressHeatmapHint"))}</p>
            </section>
            <section class="paper-card progress-card progress-wpm">
              <h2>${esc(this.t("progressWpm"))}</h2>
              <p class="wpm-big">${suggestion.wpm} <small>WPM</small></p>
              <p class="lesson-body">${esc(this.t(reasonKey, { wpm: suggestion.wpm }))}</p>
              ${suggestion.wpm !== this.settings.wpm ? `<button class="btn small primary" data-action="apply-wpm" data-wpm="${suggestion.wpm}">${esc(this.t("progressApplyWpm", { wpm: suggestion.wpm }))}</button>` : ""}
            </section>
            <section class="paper-card progress-card progress-mastery">
              <h2>${esc(this.t("progressMastery"))}</h2>
              ${groups.map((g) => `<div class="group-row">
                <span class="group-label">${esc(this.t(groupKeys[g.id]))}</span>
                <div class="group-bar"><i style="width:${g.percent}%"></i></div>
                <span class="group-pct">${g.percent}%</span>
              </div>`).join("")}
            </section>
            <section class="paper-card progress-card progress-weakest">
              <h2>${esc(this.t("progressWeakest"))}</h2>
              ${weakest.length ? `
                <div class="weakest-grid">
                  ${weakest.map((sym) => {
                    const e = masteryOf(this.save.mastery, sym);
                    return `<div class="weakest-cell">
                      <span class="mastery-symbol">${esc(symbolLabel(sym))}</span>
                      <code>${esc(prettyCode(sym))}</code>
                      <span class="mastery-dots" aria-label="${esc(this.t("masteryLevel", { n: e.level }))}">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < e.level ? "on" : ""}"></i>`).join("")}</span>
                    </div>`;
                  }).join("")}
                </div>
                <div class="lesson-controls">
                  <button class="btn small primary" data-action="coach-drill">${esc(this.t("progressCoach"))} →</button>
                </div>
                <p class="micro-hint">${esc(this.t("progressCoachDesc"))}</p>
              ` : `<p class="modal-body">${esc(this.t("progressWeakestEmpty"))}</p>`}
            </section>
            <section class="paper-card progress-card progress-goals">
              <h2>${esc(this.t("progressGoals"))}</h2>
              ${goals.map((g) => `<div class="goal-row ${g.done ? "done" : ""}">
                <span class="goal-check" aria-hidden="true">${g.done ? "✓" : "○"}</span>
                <span class="goal-label">${esc(this.t(goalKeys[g.id]))}</span>
                <span class="goal-value">${g.value}/${g.target}</span>
              </div>`).join("")}
            </section>
            <section class="paper-card progress-card progress-collection">
              <h2>${esc(this.t("noteAndPolaroid"))}</h2>
              <p class="collection-line">${esc(this.t("progressTapesValue", { done: tapesCount, total: DICTATION_TAPES.length }))}</p>
              <p class="collection-line">${esc(this.t("progressPolaroidsValue", { done: polCount, total: POLAROIDS.length }))}</p>
              <p class="collection-line">${esc(this.t("tabNotes"))}: ${this.save.progress.notes.length}/${NOTES.length}</p>
            </section>
          </div>
          <div class="row gap wrap progress-actions">
            <button class="btn primary" data-action="open-practice">${esc(this.t("progressBack"))} →</button>
            <button class="btn ghost" data-action="back-title">${esc(this.t("backToTitle"))}</button>
          </div>
        </div>
      </section>
    `;
  }

  // ---------------------------------------------------------------- practice hub & modes

  private showPracticeHub(): void {
    this.stopPlayback();
    this.setScreen("practice");
    this.mode = null;
    this.modeId = null;
    this.modeResult = null;
    this.root.dataset.practiceMode = "";
    this.world?.setAttract(false);
    this.world?.setMood("dawn");
    this.world?.setFocus("overview");
    this.renderScreen();
  }

  private practicePool(): string[] {
    const completed = new Set(this.save.progress.completedLessons);
    if (completed.size === 0) return ["E", "T", "I", "A", "N", "M", "S", "O"];
    return PRACTICE_POOL;
  }

  private renderPracticeHub(): string {
    const cards: Array<{ id: PracticeModeId; key: StringKey; desc: StringKey; glyph: string }> = [
      { id: "speed", key: "practiceSpeed", desc: "practiceSpeedDesc", glyph: "⌁" },
      { id: "free", key: "practiceFree", desc: "practiceFreeDesc", glyph: "✍" },
      { id: "qso", key: "practiceQso", desc: "practiceQsoDesc", glyph: "⇄" },
      { id: "daily", key: "practiceDaily", desc: "practiceDailyDesc", glyph: "☀" },
      { id: "dictation", key: "practiceDictation", desc: "practiceDictationDesc", glyph: "⎙" },
      { id: "review", key: "practiceReview", desc: "practiceReviewDesc", glyph: "↻" }
    ];
    const s = this.save.progress.stats;
    const mastered = Object.values(this.save.mastery).filter((m) => m.level >= 4).length;
    return `
      <section class="practice-screen screen">
        <header class="title-top">
          <div class="brand-lockup"><span class="brand-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-word">${esc(this.t("practiceHub"))}</span></div>
          <div class="top-utils">
            <button class="btn small ghost" data-action="open-progress">${esc(this.t("openProgress"))}</button>
            <button class="btn small ghost" data-action="back-title">${esc(this.t("backToTitle"))}</button>
            <button class="icon-btn" data-action="toggle-audio"><span class="audio-glyph ${!this.settings.lightsOnly && !this.audioUnavailable() ? "on" : "off"}">${!this.settings.lightsOnly && !this.audioUnavailable() ? "◖" : "○"}</span></button>
          </div>
        </header>
        <div class="practice-wrap">
          <div class="practice-head paper-card">
            <p class="eyebrow">${esc(this.t("appTitle"))} · ${esc(this.t("practiceHub"))}</p>
            <h1>${esc(this.t("practiceHub"))}</h1>
            <p>${esc(this.t("practiceIntro"))}</p>
          </div>
          <div class="practice-grid">
            ${cards.map((c) => `<button class="practice-card paper-card" data-action="start-mode" data-mode="${c.id}">
              <span class="practice-glyph" aria-hidden="true">${c.glyph}</span>
              <strong>${esc(this.t(c.key))}</strong>
              <span>${esc(this.t(c.desc))}</span>
            </button>`).join("")}
          </div>
          <aside class="practice-stats paper-card">
            <h3>${esc(this.t("practiceStats"))}</h3>
            <div class="stat-grid">
              <span><b>${s.signalsHeard}</b>${esc(this.t("statSignalsHeard"))}</span>
              <span><b>${s.signalsSent}</b>${esc(this.t("statSignalsSent"))}</span>
              <span><b>${s.correct}</b>${esc(this.t("statCorrect"))}</span>
              <span><b>${s.mistakes}</b>${esc(this.t("statMistakes"))}</span>
              <span><b>${Math.round(s.listeningMs / 60000)}</b>${esc(this.t("statListening"))}</span>
              <span><b>${mastered}</b>${esc(this.t("statMastered"))}</span>
            </div>
            <div class="row gap wrap practice-stats-actions">
              <button class="btn small primary" data-action="open-progress">${esc(this.t("openProgress"))} →</button>
            </div>
          </aside>
        </div>
      </section>
    `;
  }

  private startMode(id: PracticeModeId): void {
    this.stopPlayback();
    this.modeId = id;
    this.modeResult = null;
    this.root.dataset.practiceMode = id;
    this.setScreen("practice");
    this.world?.setAttract(false);
    const pool = this.practicePool();
    if (id === "dictation") {
      this.mode = { kind: "dictation-menu" };
      this.world?.setFocus("radio");
      this.renderPracticeMode();
      return;
    }
    if (id === "free") {
      this.mode = { kind: "free", input: "", text: "", rawWords: [], finished: false };
    } else if (id === "qso") {
      this.mode = { kind: "qso", turn: 0, input: "", solved: false, tried: false, wrong: [], done: false, playing: false, showHint: false };
      this.world?.setFocus("radio");
      stationAudio.chime("ui");
    } else {
      const rng = Math.random;
      if (id === "speed") {
        const queue = shuffle(pool, rng).slice(0, 10);
        this.mode = {
          kind: "quiz", mode: "speed", titleKey: "practiceSpeed", queue,
          optionSets: queue.map((item) => optionsFor(item, pool, rng)),
          index: 0, score: 0, answered: false, correct: false, wrong: [], tried: false, playing: false, finished: false
        };
      } else if (id === "daily") {
        const today = dayKey();
        const items = dailyChallenge(today, pool, 10);
        this.mode = {
          kind: "quiz", mode: "daily", titleKey: "practiceDaily",
          queue: items.map((it) => it.symbol),
          optionSets: items.map((it) => it.options),
          index: 0, score: 0, answered: false, correct: false, wrong: [], tried: false, playing: false, finished: false,
          dailyDay: today
        };
      } else {
        const targets = pickReviewTargets(this.save.mastery, pool, 8, signalClock(this.save));
        this.mode = {
          kind: "quiz", mode: "review", titleKey: "practiceReview", queue: targets,
          optionSets: targets.map((item) => optionsFor(item, pool, rng)),
          index: 0, score: 0, answered: false, correct: false, wrong: [], tried: false, playing: false, finished: false
        };
      }
      this.world?.setFocus("radio");
      if (this.mode.kind === "quiz" && this.mode.queue.length) this.playQuizSignal();
    }
    this.renderPracticeMode();
  }

  private leaveMode(): void {
    this.stopPlayback();
    if (this.freeCommitTimer) window.clearTimeout(this.freeCommitTimer);
    this.mode = null;
    this.modeId = null;
    this.modeResult = null;
    this.root.dataset.practiceMode = "";
    if (this.screen === "practice") this.showPracticeHub();
    else this.renderGame();
  }

  private renderPracticeMode(): void {
    if (!this.dom) return;
    this.setScreen("practice");
    if (this.modeResult && this.modeId) {
      this.dom.screen.innerHTML = this.renderModeResults();
      return;
    }
    if (!this.mode) {
      this.showPracticeHub();
      return;
    }
    const m = this.mode;
    let body = "";
    if (m.kind === "quiz") body = this.renderQuizMode(m);
    else if (m.kind === "free") body = this.renderFreeMode(m);
    else if (m.kind === "dictation-menu") body = this.renderDictationMenu();
    else if (m.kind === "dictation") body = this.renderDictation(m);
    else body = this.renderQsoMode(m);
    this.dom.screen.innerHTML = `
      <section class="practice-mode screen">
        <header class="game-hud">
          <div class="hud-left"><span class="hud-brand">PUNTO·LINEA</span><span class="night-pill">${esc(this.t("practiceHub"))}</span></div>
          <div class="hud-right"><button class="hud-btn" data-action="mode-quit"><span aria-hidden="true">✕</span><span class="hud-btn-label">${esc(this.t("quitMode"))}</span></button></div>
        </header>
        ${body}
      </section>
    `;
  }

  private renderQuizMode(m: QuizMode): string {
    if (m.finished) return this.renderModeResults();
    if (!m.queue.length) return `<section class="lesson-stage"><article class="lesson-panel paper-card"><h2>${esc(this.t(m.titleKey))}</h2><p>${esc(this.t("reviewEmpty"))}</p><button class="btn primary" data-action="mode-quit">${esc(this.t("practiceBack"))}</button></article></section>`;
    const item = m.queue[m.index];
    const options = m.optionSets[m.index] ?? [item];
    const total = m.queue.length;
    return `
      <section class="lesson-stage">
        <article class="lesson-panel paper-card" data-practice-kind="quiz">
          <div class="lesson-head">
            <div class="lesson-head-top"><span class="phase-pill">${esc(this.t(m.titleKey))}</span><span class="quiz-meta">${m.index + 1}/${total}</span></div>
            <h2>${esc(this.t("recognizeTitle"))}</h2>
          </div>
          <div class="replay-row">
            <button class="btn lamp-btn" data-action="quiz-play"><span class="lamp-orb ${m.playing ? "lit" : ""}" aria-hidden="true"></span>${esc(this.t("replaySignal"))}</button>
            <span class="quiz-score">${esc(this.t("score"))}: ${m.score}/${total}</span>
          </div>
          <div class="choice-grid">
            ${options.map((opt, i) => {
              const wrong = m.wrong.includes(opt);
              const right = m.answered && opt === item;
              return `<button class="choice-btn ${right ? "correct" : ""} ${wrong ? "wrong" : ""}" data-action="quiz-choice" data-choice="${esc(opt)}" ${wrong || m.answered ? "disabled" : ""}><span class="choice-key">${i + 1}</span>${esc(symbolLabel(opt))}</button>`;
            }).join("")}
          </div>
          ${m.answered ? `<div class="feedback correct"><strong>${esc(this.t("correct"))}</strong><span>${esc(this.t("correctBody", { symbol: symbolLabel(item), code: prettyCode(item) }))}</span></div>
            <div class="lesson-controls"><button class="btn primary" data-action="quiz-next">${esc(m.index >= total - 1 ? this.t("results") : this.t("nextSignal"))} →</button></div>` :
            m.tried ? `<div class="feedback wrong"><strong>${esc(this.t("wrong"))}</strong></div>` : ""}
        </article>
      </section>
    `;
  }

  private renderFreeMode(m: FreeMode): string {
    return `
      <section class="lesson-stage">
        <article class="lesson-panel paper-card free-panel" data-practice-kind="free">
          <div class="lesson-head">
            <div class="lesson-head-top"><span class="phase-pill">${esc(this.t("practiceFree"))}</span></div>
            <h2>${esc(this.t("freeTitle"))}</h2>
          </div>
          <p class="lesson-body">${esc(this.t("freeBody"))}</p>
          <div class="free-readout">
            <div class="free-decoded" data-free-text>${esc(m.text || "…")}</div>
            <div class="free-current"><span class="morse-typed">${esc(prettyMorse(m.input) || "…")}</span><small>${esc(this.t("freeDecoded"))}</small></div>
          </div>
          ${this.keyPadHtml("free", m.input)}
          <div class="lesson-controls">
            <button class="btn ghost" data-action="free-clear">${esc(this.t("freeClear"))}</button>
            <button class="btn ghost" data-action="mode-quit">${esc(this.t("quitMode"))}</button>
          </div>
        </article>
      </section>
    `;
  }

  // ---------------------------------------------------------------- dictation ("Nastri in arrivo")

  private renderDictationMenu(): string {
    const unlocked = new Set(unlockedTapes(this.save));
    return `
      <section class="lesson-stage">
        <article class="lesson-panel paper-card dictation-menu" data-practice-kind="dictation-menu">
          <div class="lesson-head">
            <div class="lesson-head-top"><span class="phase-pill">${esc(this.t("practiceDictation"))}</span><span class="quiz-meta">${esc(this.t("progressTapesValue", { done: String(unlocked.size), total: String(DICTATION_TAPES.length) }))}</span></div>
            <h2>${esc(this.t("dictationTitle"))}</h2>
          </div>
          <p class="lesson-body">${esc(this.t("dictationIntro"))}</p>
          <button class="tape-card tape-adaptive" data-action="start-adaptive">
            <span class="tape-glyph" aria-hidden="true">◈</span>
            <span class="tape-body"><strong>${esc(this.t("dictationAdaptiveTitle"))}</strong><span>${esc(this.t("dictationAdaptiveDesc"))}</span></span>
            <span class="tape-meta">${esc(this.t("startAdaptive"))}</span>
          </button>
          <div class="tape-list">
            ${DICTATION_TAPES.map((tape, i) => {
              const open = unlocked.has(tape.id);
              const title = esc(this.loc(tape.title));
              const meta = open ? esc(this.t("tapeGroups", { n: tape.groups.length })) : esc(this.t("tapeLocked", { n: lessonNumber(tape.unlockLesson) }));
              return open
                ? `<button class="tape-card" data-action="start-tape" data-tape="${tape.id}">
                    <span class="tape-glyph" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
                    <span class="tape-body"><strong>${title}</strong><span>${esc(this.loc(tape.intro))}</span></span>
                    <span class="tape-meta">${meta}</span>
                  </button>`
                : `<div class="tape-card locked" aria-disabled="true">
                    <span class="tape-glyph" aria-hidden="true">🔒</span>
                    <span class="tape-body"><strong>${title}</strong><span>${meta}</span></span>
                    <span class="tape-meta">${esc(this.t("tapeLocked", { n: lessonNumber(tape.unlockLesson) }))}</span>
                  </div>`;
            }).join("")}
          </div>
        </article>
      </section>
    `;
  }

  private startTape(id: string): void {
    const tape = TAPE_BY_ID[id];
    if (!tape || !this.save.progress.completedLessons.includes(tape.unlockLesson)) return;
    this.stopPlayback();
    this.mode = {
      kind: "dictation", adaptive: false, tapeId: id, groups: [...tape.groups], index: 0, input: "",
      phase: "listen", playing: false, score: 0, wpm: this.settings.wpm, revealed: false, finished: false
    };
    this.world?.setFocus("radio");
    this.renderPracticeMode();
    window.setTimeout(() => this.playDictationCurrent(), 200);
  }

  private startAdaptiveDictation(): void {
    this.stopPlayback();
    const pool = [...LETTERS, ...DIGITS];
    const lengths = [3, 4, 5, 5, 6];
    const groups = lengths.map((len) => Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)]).join(""));
    this.mode = {
      kind: "dictation", adaptive: true, groups, index: 0, input: "", phase: "listen", playing: false,
      score: 0, wpm: Math.max(5, Math.min(12, this.settings.wpm)), revealed: false, finished: false
    };
    this.world?.setFocus("radio");
    this.renderPracticeMode();
    window.setTimeout(() => this.playDictationCurrent(), 200);
  }

  private renderDictation(m: DictationMode): string {
    if (m.finished) return this.renderModeResults();
    const target = m.groups[m.index] ?? "";
    const total = m.groups.length;
    const tape = m.tapeId ? TAPE_BY_ID[m.tapeId] : undefined;
    const title = tape ? this.loc(tape.title) : this.t("dictationAdaptiveTitle");
    const intro = tape ? this.loc(tape.intro) : this.t("dictationAdaptiveDesc");
    const checked = m.phase === "checked" ? m.checked : undefined;
    return `
      <section class="lesson-stage">
        <article class="lesson-panel paper-card dictation-panel" data-practice-kind="dictation" data-adaptive="${m.adaptive}">
          <div class="lesson-head">
            <div class="lesson-head-top">
              <span class="phase-pill">${esc(this.t("practiceDictation"))}</span>
              <span class="quiz-meta">${esc(this.t("dictationGroupProgress", { done: m.index + 1, total }))}</span>
            </div>
            <h2>${esc(title)}</h2>
          </div>
          <p class="lesson-body">${esc(intro)}</p>
          <div class="dictation-toolbar">
            <span class="dictation-speed">${esc(this.t("dictationSpeed", { wpm: m.wpm }))}</span>
            ${m.phase === "listen" ? `
              <button class="btn lamp-btn small" data-action="dictation-play"><span class="lamp-orb ${m.playing ? "lit" : ""}" aria-hidden="true"></span>${esc(this.t("dictationReplay"))}</button>
              <button class="btn ghost small" data-action="dictation-slower">${esc(this.t("dictationSlower"))}</button>` : ""}
          </div>
          <label class="dictation-field">
            <span>${esc(this.t("dictationInputLabel"))}</span>
            <input class="dictation-input" type="text" data-dictation-input value="${esc(m.input)}" placeholder="${esc(this.t("dictationInputPlaceholder"))}" autocomplete="off" autocapitalize="characters" spellcheck="false" ${checked ? "readonly" : ""} />
          </label>
          ${m.revealed && !checked ? `<div class="dictation-answer"><span>${esc(this.t("dictationAnswer"))}</span><code>${esc(target)}</code><small>${esc(prettyMorse(codeFor(target)))}</small></div>` : ""}
          ${checked ? `
            <div class="dictation-result ${checked.correct ? "correct" : "wrong"}" data-dictation-result>
              <div class="dictation-chars" aria-label="${esc(this.t("dictationAnswer"))}: ${esc(checked.target)}">
                ${checked.chars.map((c) => `<span class="char ${c.ok ? "ok" : "bad"}">${esc(c.ch === " " ? "␣" : c.ch)}</span>`).join("")}
              </div>
              <strong>${esc(this.t(checked.correct ? "dictationCorrect" : "dictationWrong"))}</strong>
              ${!checked.correct ? `<span class="dictation-answer-line">${esc(this.t("dictationAnswerLabel"))}: <b>${esc(checked.target)}</b> · <code>${esc(prettyMorse(codeFor(checked.target)))}</code></span>` : ""}
              ${m.adaptive && m.note ? `<span class="dictation-adaptive-note">${esc(this.t(m.note === "up" ? "dictationAdaptiveUp" : m.note === "down" ? "dictationAdaptiveDown" : "dictationAdaptiveKeep", { wpm: m.wpm }))}</span>` : ""}
            </div>
            <div class="lesson-controls">
              <button class="btn primary" data-action="dictation-next">${esc(m.index >= total - 1 ? this.t("results") : this.t("dictationNext"))} →</button>
            </div>
          ` : `
            <div class="lesson-controls">
              <button class="btn ghost small" data-action="dictation-reveal">${esc(this.t("dictationReveal"))}</button>
              <button class="btn primary" data-action="dictation-check">${esc(this.t("dictationCheck"))}</button>
            </div>
          `}
          <p class="micro-hint">${esc(this.t("dictationHelp"))}</p>
        </article>
      </section>
    `;
  }

  private playDictationCurrent(slower = false): void {
    if (this.mode?.kind !== "dictation" || this.mode.phase !== "listen") return;
    const m = this.mode;
    const target = m.groups[m.index];
    if (!target) return;
    const base = m.adaptive ? m.wpm : this.settings.wpm;
    const wpm = slower ? Math.max(5, base - 2) : base;
    m.playing = true;
    this.renderPracticeMode();
    this.playMorseToken(encodeMorse(target), {
      wpm,
      farnsworth: Math.min(this.settings.farnsworth, wpm),
      onDone: () => {
        if (this.mode?.kind === "dictation") {
          this.mode.playing = false;
          this.renderPracticeMode();
        }
      }
    });
  }

  private normalizeDictation(input: string): string {
    return input.toUpperCase().trim().replace(/\s+/g, " ");
  }

  private checkDictation(): void {
    if (this.mode?.kind !== "dictation" || this.mode.phase !== "listen") return;
    const m = this.mode;
    const target = this.normalizeDictation(m.groups[m.index] ?? "");
    const typed = this.normalizeDictation(m.input);
    if (!typed) {
      this.toast(this.t("dictationEmpty"));
      return;
    }
    this.stopPlayback();
    const chars: Array<{ ch: string; ok: boolean }> = [];
    const length = Math.max(target.length, typed.length);
    for (let i = 0; i < length; i += 1) {
      const t = target[i] ?? "";
      const u = typed[i] ?? "";
      if (i >= target.length) chars.push({ ch: u, ok: false });
      else chars.push({ ch: t, ok: t === u });
    }
    const correct = typed === target;
    m.checked = { correct, chars, target };
    m.phase = "checked";
    m.playing = false;
    if (correct) {
      m.score += 1;
      this.save.progress.stats.correct += 1;
    } else {
      this.save.progress.stats.mistakes += 1;
    }
    if (m.adaptive) {
      const prev = m.wpm;
      if (correct && prev < 12) { m.wpm = Math.min(12, Math.round((prev + 0.5) * 2) / 2); m.note = "up"; }
      else if (!correct && prev > 5) { m.wpm = Math.max(5, Math.round((prev - 0.5) * 2) / 2); m.note = "down"; }
      else m.note = "keep";
    }
    this.saveGame();
    stationAudio.chime(correct ? "correct" : "wrong");
    this.renderPracticeMode();
  }

  private revealDictation(): void {
    if (this.mode?.kind !== "dictation" || this.mode.phase !== "listen") return;
    this.mode.revealed = true;
    this.renderPracticeMode();
  }

  private nextDictation(): void {
    if (this.mode?.kind !== "dictation") return;
    const m = this.mode;
    this.stopPlayback();
    if (m.index >= m.groups.length - 1) {
      m.finished = true;
      this.modeResult = { score: m.score, total: m.groups.length, mode: "dictation", adaptive: m.adaptive };
      if (m.adaptive) this.save.bestSpeedWpm = Math.max(this.save.bestSpeedWpm, m.wpm);
      this.practice.history.push({ id: `dictation-${Date.now()}`, date: Date.now(), mode: "dictation", score: m.score, total: m.groups.length, wpm: m.wpm });
      this.practice.history = this.practice.history.slice(-60);
      this.persistPractice();
      this.saveGame();
      stationAudio.chime("complete");
      this.renderPracticeMode();
      return;
    }
    m.index += 1;
    m.input = "";
    m.phase = "listen";
    m.checked = undefined;
    m.revealed = false;
    m.playing = false;
    m.note = undefined;
    this.renderPracticeMode();
    window.setTimeout(() => this.playDictationCurrent(), 180);
  }

  private playQuizSignal(): void {
    if (this.mode?.kind !== "quiz" || this.mode.finished) return;
    const m = this.mode;
    const item = m.queue[m.index];
    if (!item) return;
    m.playing = true;
    this.renderPracticeMode();
    this.playMorseToken(codeFor(item), {
      onToken: () => {
        if (this.mode?.kind === "quiz") this.mode.playing = true;
      },
      onDone: () => {
        if (this.mode?.kind === "quiz") {
          this.mode.playing = false;
          this.renderPracticeMode();
        }
      }
    });
  }

  private answerQuiz(choice: string): void {
    if (this.mode?.kind !== "quiz" || this.mode.answered || this.mode.finished) return;
    const m = this.mode;
    const item = m.queue[m.index];
    if (choice === item) {
      m.answered = true;
      m.correct = true;
      if (!m.tried) m.score += 1;
      m.tried = true;
      recordSignal(this.save, item, true);
      this.saveGame();
      stationAudio.chime("correct");
    } else {
      if (!m.wrong.includes(choice)) {
        m.wrong.push(choice);
        m.tried = true;
        recordSignal(this.save, item, false);
        this.saveGame();
      }
      stationAudio.chime("wrong");
    }
    this.renderPracticeMode();
  }

  private nextQuiz(): void {
    if (this.mode?.kind !== "quiz") return;
    const m = this.mode;
    if (m.index >= m.queue.length - 1) {
      this.finishQuiz(m);
      return;
    }
    m.index += 1;
    m.answered = false;
    m.correct = false;
    m.tried = false;
    m.wrong = [];
    m.playing = false;
    this.saveGame();
    this.renderPracticeMode();
    this.playQuizSignal();
  }

  private finishQuiz(m: QuizMode): void {
    m.finished = true;
    this.modeResult = { score: m.score, total: m.queue.length, mode: m.mode };
    if (m.mode === "speed") this.save.bestSpeedWpm = Math.max(this.save.bestSpeedWpm, this.settings.wpm);
    if (m.mode === "daily" && m.dailyDay) {
      this.practice.dailyDone = m.dailyDay;
      this.practice.dailySeed = m.dailyDay;
    }
    this.practice.history.push({ id: `${m.mode}-${Date.now()}`, date: Date.now(), mode: m.mode, score: m.score, total: m.queue.length, wpm: this.settings.wpm });
    this.practice.history = this.practice.history.slice(-60);
    this.persistPractice();
    this.saveGame();
    stationAudio.chime("complete");
    this.renderPracticeMode();
  }

  private renderQsoMode(m: QsoMode): string {
    if (m.done) {
      return `
        <section class="lesson-stage">
          <article class="lesson-panel paper-card" data-practice-kind="qso">
            <div class="stamp-badge" aria-hidden="true">73</div>
            <h2>${esc(this.t("qsoDone"))}</h2>
            <p class="lesson-body">${esc(this.settings.lang === "it" ? "Bianca ha ricevuto ogni tua risposta. Il collegamento è chiuso, ma la frequenza resta aperta." : "Bianca received every reply. The contact is closed, but the frequency stays open.")}</p>
            <div class="lesson-controls"><button class="btn primary" data-action="mode-quit">${esc(this.t("practiceBack"))}</button></div>
          </article>
        </section>
      `;
    }
    const turn = QSO_TURNS[m.turn];
    return `
      <section class="lesson-stage">
        <article class="lesson-panel paper-card" data-practice-kind="qso">
          <div class="lesson-head">
            <div class="lesson-head-top"><span class="phase-pill">${esc(this.t("practiceQso"))}</span><span class="quiz-meta">${m.turn + 1}/${QSO_TURNS.length}</span></div>
            <h2>${esc(this.t("qsoTitle"))}</h2>
          </div>
          <div class="qso-heard">
            <p class="eyebrow">${esc(this.t("qsoListen"))}</p>
            <code>${esc(prettyMorse(codeFor(turn.heard)))}</code>
            <span class="qso-plain">${esc(turn.heard)}</span>
            <p class="qso-meaning">${esc(this.loc(turn.meaning))}</p>
            <button class="btn lamp-btn small" data-action="qso-play"><span class="lamp-orb ${m.playing ? "lit" : ""}" aria-hidden="true"></span>${esc(this.t("playSignal"))}</button>
          </div>
          <p class="write-prompt">${esc(this.t("qsoPrompt"))} · ${esc(this.loc(turn.meaning))}</p>
          <div class="write-display" data-write-input="${esc(m.input)}">
            <span class="morse-typed">${esc(prettyMorse(m.input) || "…")}</span>
            <small>${esc(this.t("wroteSignal"))}</small>
          </div>
          ${m.showHint ? `<div class="target-code qso-hint">${esc(this.t("qsoTarget"))}: <b>${esc(turn.reply)}</b> · ${esc(prettyCode(turn.reply))}</div>` : ""}
          ${this.keyPadHtml("qso", m.input)}
          ${m.solved ? `<div class="feedback correct"><strong>${esc(this.t("correct"))}</strong><span>${esc(this.t("writeOk", { symbol: turn.reply }))}</span></div>
            <div class="lesson-controls"><button class="btn primary" data-action="qso-next">${esc(this.t("next"))} →</button></div>` :
            m.tried ? `<div class="feedback wrong"><strong>${esc(this.t("wrong"))}</strong><span>${esc(this.settings.lang === "it" ? "Riascolta il segnale e riprova con calma." : "Listen again and try slowly.")}</span></div>` : ""}
          <div class="lesson-controls">
            <button class="btn ghost" data-action="qso-hint">${esc(m.showHint ? (this.settings.lang === "it" ? "Nascondi aiuto" : "Hide hint") : (this.settings.lang === "it" ? "Mostra codice" : "Show code"))}</button>
            <button class="btn ghost" data-action="qso-clear">${esc(this.t("clearKey"))}</button>
            <button class="btn primary" data-action="qso-send">${esc(this.t("sendKey"))}</button>
          </div>
        </article>
      </section>
    `;
  }

  private playQsoHeard(): void {
    if (this.mode?.kind !== "qso") return;
    const m = this.mode;
    const turn = QSO_TURNS[m.turn];
    m.playing = true;
    this.renderPracticeMode();
    this.playMorseToken(codeFor(turn.heard), {
      onDone: () => {
        if (this.mode?.kind === "qso") {
          this.mode.playing = false;
          this.renderPracticeMode();
        }
      }
    });
  }

  private renderModeResults(): string {
    const r = this.modeResult!;
    const dailyDone = r.mode === "daily";
    const review = r.mode === "review";
    const dictation = r.mode === "dictation";
    const eyebrowKey: StringKey = dictation ? "practiceDictation" : r.mode === "speed" ? "practiceSpeed" : r.mode === "daily" ? "practiceDaily" : "reviewTitle";
    const heading = dictation ? this.t(r.adaptive ? "dictationAdaptiveDone" : "dictationTapeDone") : this.t("results");
    const body = dictation
      ? this.t("dictationResultsBody", { score: r.score, total: r.total })
      : dailyDone ? this.t("dailyDone", { score: r.score, total: r.total })
      : review ? (this.settings.lang === "it" ? "I segnali che hai sbagliato torneranno prima; quelli giusti torneranno più tardi." : "Signals you missed will come back sooner; ones you got right will come back later.")
      : this.t("resultsBody", { score: r.score, total: r.total });
    return `
      <section class="practice-mode screen">
        <header class="game-hud">
          <div class="hud-left"><span class="hud-brand">PUNTO·LINEA</span><span class="night-pill">${esc(this.t("results"))}</span></div>
          <div class="hud-right"><button class="hud-btn" data-action="mode-quit"><span aria-hidden="true">✕</span><span class="hud-btn-label">${esc(this.t("quitMode"))}</span></button></div>
        </header>
        <section class="lesson-stage">
          <article class="lesson-complete paper-card practice-results">
            <div class="stamp-badge" aria-hidden="true">${r.score === r.total ? "★" : "✓"}</div>
            <p class="eyebrow">${esc(this.t(eyebrowKey))}</p>
            <h2>${esc(heading)}</h2>
            <p class="score-big"><b>${r.score}</b><span>/${r.total}</span></p>
            <p class="lesson-body">${esc(body)}</p>
            <div class="lesson-controls">
              <button class="btn primary" data-action="mode-quit">${esc(this.t("practiceBack"))}</button>
              <button class="btn ghost" data-action="try-again">${esc(dailyDone ? this.t("dailyAgain") : this.t("tryAgain"))}</button>
            </div>
          </article>
        </section>
      </section>
    `;
  }

  // ---------------------------------------------------------------- modals

  private openModal(kind: ModalKind): void {
    this.modal = kind;
    this.renderModal();
  }

  private closeModal(): void {
    this.modal = null;
    if (this.dom) {
      this.dom.modal.innerHTML = "";
      this.dom.modal.classList.remove("open");
    }
  }

  private renderModal(): void {
    if (!this.dom) return;
    if (!this.modal) {
      this.closeModal();
      return;
    }
    const el = this.dom.modal;
    el.classList.add("open");
    let inner = "";
    if (this.modal === "notebook") inner = this.renderNotebookModal();
    else if (this.modal === "settings") inner = this.renderSettingsModal();
    else if (this.modal === "menu") inner = this.renderMenuModal();
    else if (this.modal === "confirm-new") inner = this.renderConfirmModal("confirm-new-yes", "newGame");
    else if (this.modal === "confirm-reset") inner = this.renderConfirmModal("reset-progress", "resetProgress");
    el.innerHTML = `<div class="modal-backdrop"><div class="modal-card paper-card" role="dialog" aria-modal="true">${inner}</div></div>`;
  }

  private modalHeader(title: string): string {
    return `<header class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" data-action="close-modal" aria-label="${esc(this.t("close"))}">✕</button></header>`;
  }

  private renderConfirmModal(action: string, titleKey: StringKey): string {
    const isNew = action === "confirm-new-yes";
    return `
      ${this.modalHeader(this.t(titleKey))}
      <p class="modal-body">${esc(isNew ? (this.settings.lang === "it" ? "Ricominciare la storia azzererà il taccuino, le lezioni e la padronanza dei segnali." : "Restarting the story will erase the notebook, lessons and signal mastery.") : this.t("resetConfirm"))}</p>
      <div class="row gap wrap">
        <button class="btn danger" data-action="${action}">${esc(isNew ? this.t("restartGame") : this.t("resetYes"))}</button>
        <button class="btn ghost" data-action="${isNew ? "close-modal" : "reset-cancel"}">${esc(this.t("cancel"))}</button>
      </div>
    `;
  }

  private renderMenuModal(): string {
    const night = currentNight(this.save);
    return `
      ${this.modalHeader(this.t("menu"))}
      <p class="modal-body">${esc(this.t("nightLabel", { n: Math.min(this.save.progress.night, 5) }))} · ${esc(this.loc(night.title))}<br><small>${esc(this.t("saved"))}</small></p>
      <div class="modal-stats">
        <span><b>${this.save.progress.completedLessons.length}/24</b>${esc(this.t("tabLessons"))}</span>
        <span><b>${this.save.progress.notes.length}/${NOTES.length}</b>${esc(this.t("tabNotes"))}</span>
        <span><b>${this.save.progress.stats.correct}</b>${esc(this.t("statCorrect"))}</span>
      </div>
      <div class="modal-actions">
        <button class="btn primary" data-action="close-modal">${esc(this.t("resume"))}</button>
        <button class="btn ghost" data-action="open-progress">${esc(this.t("openProgress"))}</button>
        <button class="btn ghost" data-action="open-settings">${esc(this.t("settings"))}</button>
        <button class="btn ghost" data-action="back-title">${esc(this.t("backToTitle"))}</button>
      </div>
    `;
  }

  private renderNotebookModal(): string {
    const tab = this.notebookTab;
    let content = "";
    if (tab === "notes") {
      const notes = NOTES.filter((n) => this.save.progress.notes.includes(n.id));
      content = notes.length
        ? `<div class="notes-list">${notes.map((n) => `<article class="note-entry"><h3>${esc(this.loc(n.title))}</h3><p>${esc(this.loc(n.text))}</p></article>`).join("")}</div>`
        : `<p class="modal-body">${esc(this.t("noNotes"))}</p>`;
    } else if (tab === "polaroids") {
      content = `<h3 class="mastery-title">${esc(this.t("polaroidTitle"))}</h3>
        ${this.save.progress.polaroids.length === 0 ? `<p class="modal-body">${esc(this.t("polaroidEmpty"))}</p>` : ""}
        <div class="polaroid-grid">
          ${POLAROIDS.map((pol) => {
            const owned = this.save.progress.polaroids.includes(pol.id);
            if (!owned) {
              return `<div class="polaroid-card locked"><div class="polaroid-photo placeholder" aria-hidden="true">?</div><div class="polaroid-caption"><strong>${esc(this.t("polaroidLocked", { n: pol.night }))}</strong></div></div>`;
            }
            return `<figure class="polaroid-card">
              <div class="polaroid-photo"><img src="${import.meta.env.BASE_URL}${esc(pol.image)}" alt="" width="640" height="360" loading="lazy" /></div>
              <figcaption class="polaroid-caption">
                <strong>${esc(this.loc(pol.title))}</strong>
                <p>${esc(this.loc(pol.caption))}</p>
                <small>${esc(this.t("polaroidStamp"))}</small>
              </figcaption>
            </figure>`;
          }).join("")}
        </div>`;
    } else if (tab === "alphabet") {
      const groups: Array<{ label: string; symbols: string[] }> = [
        { label: this.settings.lang === "it" ? "Lettere" : "Letters", symbols: LETTERS },
        { label: this.settings.lang === "it" ? "Numeri" : "Digits", symbols: DIGITS },
        { label: this.settings.lang === "it" ? "Segni e procedure" : "Punctuation and prosigns", symbols: [".", ",", "?", "SOS", "CQ", "DE", "K", "AR", "R", "AS", "TU", "73", "QTH"] }
      ];
      content = groups.map((g) => `
        <h3 class="mastery-title">${esc(g.label)}</h3>
        <div class="mastery-grid">
          ${g.symbols.map((sym) => {
            const e = masteryOf(this.save.mastery, sym);
            return `<div class="mastery-cell" title="${esc(this.t("masteryLevel", { n: e.level }))}">
              <span class="mastery-symbol">${esc(symbolLabel(sym))}</span>
              <code>${esc(prettyCode(sym))}</code>
              <span class="mastery-dots" aria-label="${esc(this.t("masteryLevel", { n: e.level }))}">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < e.level ? "on" : ""}"></i>`).join("")}</span>
            </div>`;
          }).join("")}
        </div>
      `).join("");
    } else {
      const rows = NIGHTS.map((night) => `
        <div class="lesson-list-night">
          <h3>${esc(this.t("nightLabel", { n: night.number }))} · ${esc(this.loc(night.title))}</h3>
          ${night.blocks.filter((b) => b.kind === "lesson").map((b) => {
            const id = (b as { id: string }).id;
            const lesson = LESSON_BY_ID[id];
            const done = this.save.progress.completedLessons.includes(id);
            return `<div class="lesson-row ${done ? "done" : ""}"><span>${done ? "✓" : "○"}</span><span>${lessonNumber(id)}. ${esc(this.loc(lesson.title))}</span><small>${done ? (this.save.progress.lessonScores[id] ?? 0) + "%" : ""}</small></div>`;
          }).join("")}
        </div>
      `).join("");
      content = `<div class="lessons-list">${rows}</div>`;
    }
    return `
      ${this.modalHeader(this.t("notebookTitle"))}
      <div class="tabs" role="tablist">
        <button class="tab ${tab === "notes" ? "active" : ""}" data-action="notebook-tab" data-tab="notes">${esc(this.t("tabNotes"))} <small>${this.save.progress.notes.length}/${NOTES.length}</small></button>
        <button class="tab ${tab === "polaroids" ? "active" : ""}" data-action="notebook-tab" data-tab="polaroids">${esc(this.t("tabPolaroids"))} <small>${this.save.progress.polaroids.length}/${POLAROIDS.length}</small></button>
        <button class="tab ${tab === "alphabet" ? "active" : ""}" data-action="notebook-tab" data-tab="alphabet">${esc(this.t("tabAlphabet"))}</button>
        <button class="tab ${tab === "lessons" ? "active" : ""}" data-action="notebook-tab" data-tab="lessons">${esc(this.t("tabLessons"))} <small>${this.save.progress.completedLessons.length}/24</small></button>
      </div>
      <div class="modal-scroll">${content}</div>
    `;
  }

  private rangeRow(label: string, key: keyof Settings, min: number, max: number, step: number, suffix = ""): string {
    const value = this.settings[key] as number;
    return `
      <label class="setting-row">
        <span>${esc(label)} <b data-value-for="${key}">${value}${suffix}</b></span>
        <input type="range" data-setting="${key}" min="${min}" max="${max}" step="${step}" value="${value}" />
      </label>
    `;
  }

  private toggleRow(label: string, key: keyof Settings): string {
    const value = Boolean(this.settings[key]);
    return `<label class="setting-toggle"><input type="checkbox" data-setting="${key}" ${value ? "checked" : ""} /><span>${esc(label)}</span></label>`;
  }

  private renderSettingsModal(): string {
    return `
      ${this.modalHeader(this.t("settingsTitle"))}
      <div class="modal-scroll settings-list">
        <div class="setting-row lang-row">
          <span>${esc(this.t("language"))}</span>
          <div class="lang-switch">
            <button class="chip ${this.settings.lang === "it" ? "active" : ""}" data-action="set-lang" data-lang="it">Italiano</button>
            <button class="chip ${this.settings.lang === "en" ? "active" : ""}" data-action="set-lang" data-lang="en">English</button>
          </div>
        </div>
        ${this.rangeRow(this.t("volume"), "volume", 0, 1, 0.05)}
        ${this.rangeRow(this.t("tone"), "tone", 500, 800, 10, " Hz")}
        ${this.rangeRow(this.t("wpm"), "wpm", 5, 12, 0.5, " WPM")}
        ${this.rangeRow(this.t("farnsworth"), "farnsworth", 5, 12, 0.5, " WPM")}
        <p class="micro-hint">${esc(this.t("farnsworthHint"))}</p>
        ${this.toggleRow(this.t("lightsOnly"), "lightsOnly")}
        ${this.toggleRow(this.t("largeText"), "largeText")}
        ${this.toggleRow(this.t("leftHanded"), "leftHanded")}
        <label class="setting-row">
          <span>${esc(this.t("reducedMotion"))}</span>
          <select data-setting="reducedMotion">
            <option value="auto" ${this.settings.reducedMotion === "auto" ? "selected" : ""}>${esc(this.t("reducedMotionAuto"))}</option>
            <option value="true" ${this.settings.reducedMotion === true ? "selected" : ""}>${esc(this.settings.lang === "it" ? "Sì" : "Yes")}</option>
            <option value="false" ${this.settings.reducedMotion === false ? "selected" : ""}>${esc(this.settings.lang === "it" ? "No" : "No")}</option>
          </select>
        </label>
        <div class="row gap wrap settings-foot">
          <button class="btn danger small" data-action="reset-ask">${esc(this.t("resetProgress"))}</button>
          <button class="btn primary" data-action="close-modal">${esc(this.t("close"))}</button>
        </div>
      </div>
    `;
  }

  // ---------------------------------------------------------------- top-level rendering

  private renderScreen(): void {
    if (!this.dom) return;
    this.root.dataset.screen = this.screen;
    let html = "";
    if (this.screen === "title") html = this.renderTitle();
    else if (this.screen === "intro") html = this.renderIntro();
    else if (this.screen === "ending") html = this.renderEnding();
    else if (this.screen === "practice") html = this.renderPracticeHub();
    else if (this.screen === "progress") html = this.renderProgress();
    else html = "";
    this.dom.screen.innerHTML = html;
  }
}
