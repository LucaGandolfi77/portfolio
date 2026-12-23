import { CHARACTERS, ENDINGS, JOURNAL } from "../data/story";
import type { Ending, Hotspot, Lang, SignalChallenge, SignalCode, StoryState } from "../data/types";
import {
  activeDialogue,
  activeJournal,
  activeNode,
  activeScene,
  advanceChapter,
  advanceDialogue,
  availableHotspots,
  canRewind,
  chooseOption,
  currentChapter,
  endingBonusLines,
  endingFor,
  endingPeople,
  initialState,
  isChapterComplete,
  resolveSignal,
  rewindDialogue,
  startDialogue,
  visibleChoices
} from "../game/engine";
import {
  clearState,
  loadEndings,
  loadGraphics,
  loadLang,
  loadMode,
  loadSound,
  loadState,
  loadTextSize,
  saveEndings,
  saveGraphics,
  saveLang,
  saveMode,
  saveSound,
  saveState,
  saveTextSize,
  type StoryMode
} from "../game/save";
import type { GameStage } from "../game/stage";
import { interpolate, t } from "../data/strings";
import { AudioEngine } from "../world/audio";
import {
  collectHardwareInfo,
  nextQualityChoice,
  resolveProfile,
  supportsWebGL2,
  type QualityChoice
} from "../world/quality";
import { isSpriteCharacter, mangaAsset, moodForNode, spriteFile } from "../manga/sprites";

// World (e Three) e MangaStage sono caricati lazy in ensureStage: la
// schermata titolo non scarica né il chunk 3D né quello manga finché il
// giocatore non entra in partita.

type Screen = "title" | "intro" | "tutorial" | "game" | "ending";
type Overlay = "journal" | "menu" | "help" | "endings" | "chapter" | "chapterComplete" | null;

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Fondale cinematografico renderizzato in Blender (public/art/backdrop-*.webp,
 * blender/render_backdrops.py). Se il file manca, il div è trasparente e resta
 * visibile ciò che sta sotto: nessuna immagine rotta.
 */
function titleBackdrop(kind: string, manga = false): string {
  // Desktop 1280x720; su mobile/coarse il CSS sceglie la variante 960x540
  // (--bd-sm) per dimezzare la memoria decodificata.
  // URL assoluti: le custom property con url() vengono risolte rispetto al
  // foglio di stile, non al documento, quindi qui si parte da document.baseURI.
  if (manga) {
    // Edizione manga: tavola a inchiostro (1600x900, già leggera per il mobile).
    const src = mangaAsset(`manga/plate-${kind}.webp`);
    return `<div class="title-backdrop is-manga kind-${kind}" style="--bd-lg:url('${src}');--bd-sm:url('${src}')" aria-hidden="true"></div>`;
  }
  const asset = (name: string) => new URL(`${import.meta.env.BASE_URL}art/${name}`, document.baseURI).href;
  return `<div class="title-backdrop kind-${kind}" style="--bd-lg:url('${asset(`backdrop-${kind}.webp`)}');--bd-sm:url('${asset(`backdrop-${kind}-sm.webp`)}')" aria-hidden="true"></div>`;
}

function titleArt(): string {
  return `<svg class="title-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="ta-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1a2438"/><stop offset=".48" stop-color="#4c5a7a"/><stop offset=".78" stop-color="#c98a6a"/><stop offset="1" stop-color="#f2d2a2"/>
      </linearGradient>
      <linearGradient id="ta-hill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3c4a3a"/><stop offset="1" stop-color="#141c18"/>
      </linearGradient>
      <linearGradient id="ta-fog" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c8d2dc" stop-opacity=".08"/><stop offset=".55" stop-color="#c8d2dc" stop-opacity=".5"/><stop offset="1" stop-color="#95a3b5" stop-opacity=".78"/>
      </linearGradient>
      <radialGradient id="ta-glow"><stop offset="0" stop-color="#ffd88f" stop-opacity=".95"/><stop offset=".5" stop-color="#f2b45e" stop-opacity=".4"/><stop offset="1" stop-color="#f2b45e" stop-opacity="0"/></radialGradient>
      <linearGradient id="ta-glass" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffe2a8" stop-opacity=".9"/><stop offset="1" stop-color="#e8a45a" stop-opacity=".45"/>
      </linearGradient>
    </defs>
    <rect width="1440" height="900" fill="url(#ta-sky)"/>
    <circle cx="1080" cy="300" r="200" fill="url(#ta-glow)" opacity=".55"/>
    <circle cx="1080" cy="300" r="42" fill="#ffe2a8" opacity=".85"/>
    <g fill="#e8eef4" opacity=".5">
      <circle cx="220" cy="120" r="2"/><circle cx="380" cy="80" r="1.5"/><circle cx="520" cy="150" r="2.2"/><circle cx="700" cy="90" r="1.6"/>
      <circle cx="860" cy="140" r="2"/><circle cx="1240" cy="90" r="1.8"/><circle cx="1340" cy="170" r="2.2"/><circle cx="620" cy="200" r="1.4"/>
    </g>
    <!-- collina e valle nella nebbia -->
    <path d="M0 620 Q220 540 480 590 T940 560 T1440 620 L1440 900 L0 900 Z" fill="url(#ta-hill)"/>
    <rect y="660" width="1440" height="240" fill="url(#ta-fog)"/>
    <g fill="#ffd88f" opacity=".8">
      <circle cx="180" cy="760" r="3"/><circle cx="230" cy="782" r="2"/><circle cx="300" cy="752" r="2.5"/><circle cx="360" cy="790" r="2"/><circle cx="1280" cy="770" r="2.6"/><circle cx="1340" cy="800" r="2"/><circle cx="1210" cy="800" r="1.8"/>
    </g>
    <!-- pero antico -->
    <g stroke="#1d2a22" stroke-linecap="round" fill="none">
      <path d="M1110 620 Q1128 500 1106 420 Q1090 370 1118 320" stroke-width="26"/>
      <path d="M1108 420 Q1040 360 1000 350 M1112 380 Q1170 330 1230 320 M1112 350 Q1080 290 1060 270 M1116 330 Q1150 280 1190 260" stroke-width="11"/>
      <path d="M1000 350 Q970 340 950 352 M1230 320 Q1260 310 1280 322 M1060 270 Q1040 258 1030 272" stroke-width="5"/>
    </g>
    <g fill="#f0c98a" opacity=".85">
      <circle cx="990" cy="342" r="5"/><circle cx="1012" cy="330" r="4"/><circle cx="1188" cy="262" r="5"/><circle cx="1214" cy="306" r="4.5"/><circle cx="1246" cy="312" r="4"/><circle cx="1062" cy="264" r="4.5"/><circle cx="1120" cy="300" r="5"/><circle cx="1090" cy="292" r="4"/>
    </g>
    <!-- serra -->
    <g>
      <ellipse cx="640" cy="580" rx="280" ry="200" fill="url(#ta-glow)" opacity=".4"/>
      <path d="M440 620 L440 460 L520 380 L760 380 L840 460 L840 620 Z" fill="#22302c"/>
      <path d="M452 610 L452 464 L526 392 L754 392 L828 464 L828 610 Z" fill="url(#ta-glass)" opacity=".88"/>
      <g stroke="#1b2422" stroke-width="7" fill="none">
        <path d="M440 460 L840 460 M520 380 L520 620 M640 380 L640 620 M760 380 L760 620 M640 380 L640 292"/>
        <path d="M440 620 L440 460 L520 380 L760 380 L840 460 L840 620 Z"/>
        <path d="M520 620 L520 380 M640 620 L640 380 M760 620 L760 380"/>
        <path d="M440 520 L520 450 L640 470 L760 450 L840 520"/>
      </g>
      <rect x="566" y="500" width="70" height="120" fill="#33261e"/>
      <rect x="574" y="510" width="54" height="100" fill="#ffd88f" opacity=".88"/>
      <circle cx="641" cy="424" r="18" fill="#fff3cf"/>
      <rect x="486" y="560" width="120" height="60" fill="#3a2c22"/>
      <path d="M506 560 L546 530 L590 560 Z" fill="#c96f4a"/>
      <!-- comignolo -->
      <rect x="690" y="316" width="20" height="64" fill="#283430"/>
      <path d="M684 316 L716 316 L700 292 Z" fill="#3c4a44"/>
    </g>
    <!-- lanterne e panca -->
    <g fill="#ffd88f">
      <circle cx="360" cy="540" r="12"/><circle cx="380" cy="560" r="7" opacity=".7"/>
      <circle cx="920" cy="560" r="13"/><circle cx="946" cy="592" r="7" opacity=".7"/>
      <circle cx="130" cy="640" r="9"/><circle cx="1000" cy="680" r="8"/>
    </g>
    <g stroke="#141c18" stroke-width="8" stroke-linecap="round">
      <path d="M360 552 L360 640 M920 573 L920 650"/>
    </g>
    <g fill="#1b2620">
      <rect x="250" y="650" width="150" height="14" rx="4"/>
      <rect x="270" y="664" width="10" height="34"/><rect x="370" y="664" width="10" height="34"/>
    </g>
    <!-- muretto a secco e fiori -->
    <g fill="#2c3a32">
      <rect x="0" y="688" width="420" height="26" rx="4"/>
      <rect x="30" y="714" width="360" height="22" rx="4" opacity=".85"/>
      <rect x="1040" y="694" width="400" height="24" rx="4"/>
    </g>
    <g fill="#e7a06a" opacity=".85">
      <circle cx="86" cy="684" r="6"/><circle cx="140" cy="676" r="5"/><circle cx="210" cy="684" r="6"/><circle cx="1110" cy="686" r="5"/><circle cx="1180" cy="690" r="6"/>
    </g>
    <g fill="#f0d27a" opacity=".8">
      <circle cx="116" cy="690" r="4"/><circle cx="180" cy="682" r="4"/><circle cx="1148" cy="692" r="4"/>
    </g>
  </svg>`;
}

export class App {
  private readonly root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private readonly ui: HTMLElement;
  private readonly mangaStage: HTMLElement;
  private readonly audio = new AudioEngine();
  private world: GameStage | null = null;
  private mode: StoryMode = loadMode();
  private stageToken = 0;
  private state: StoryState | null = null;
  private lang: Lang = loadLang();
  private screen: Screen = "title";
  private overlay: Overlay = null;
  private nearby: Hotspot | null = null;
  private worldError = false;
  private lastTime = 0;
  private raf = 0;
  private toastTimer = 0;
  private soundOn = loadSound();
  private joystickPointer: number | null = null;
  private lastVoiceNode = "";
  private endings = loadEndings();
  private textSize = loadTextSize();
  private photoMode = false;
  private signalFeedback = "";
  private qualityChoice: QualityChoice = loadGraphics();
  private graphicsApplying = false;
  private contextLost = false;
  private contextOverlay: HTMLDivElement;
  private contextOverlayTimer = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.root.innerHTML = `<canvas id="scene" class="scene" aria-label="Colle delle Ore Fredde"></canvas><div id="manga-stage" class="manga-stage" hidden></div><div id="ui" class="ui"></div><div id="toast" class="toast" role="status" aria-live="polite"></div><div id="gpu-overlay" class="context-overlay" hidden></div>`;
    this.canvas = this.root.querySelector<HTMLCanvasElement>("#scene")!;
    this.mangaStage = this.root.querySelector<HTMLElement>("#manga-stage")!;
    this.ui = this.root.querySelector<HTMLElement>("#ui")!;
    this.contextOverlay = this.root.querySelector<HTMLDivElement>("#gpu-overlay")!;
    this.ui.addEventListener("click", (event) => void this.onClick(event));
    window.addEventListener("keydown", (event) => this.onKeyDown(event));
    // Audio iOS: ogni gesto (non solo il primo) prova a riprendere il contesto
    // sospeso da background o da una chiamata.
    this.root.addEventListener("pointerdown", () => {
      this.audio.resume();
      void this.ensureAudio();
    });
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    window.addEventListener("pagehide", this.onPageHide);
    window.addEventListener("pageshow", this.onPageShow);
    window.addEventListener("blur", this.onWindowBlur);
    document.documentElement.classList.toggle("text-large", this.textSize === "large");
    this.applyDocumentMode();
    document.documentElement.dataset.giardinoQualityChoice = this.qualityChoice;
    document.documentElement.dataset.giardinoMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "reduced"
      : "full";
    this.applyDocumentLanguage();
  }

  private onVisibilityChange = (): void => {
    if (document.hidden) this.onPageHide();
    else this.onPageShow();
  };

  private onPageHide = (): void => {
    this.audio.suspend();
    this.world?.clearInput();
    this.world?.setInputEnabled(false);
  };

  private onPageShow = (): void => {
    if (document.hidden) return;
    this.audio.resume();
    if (this.screen === "game" && this.state && this.world && !this.contextLost) {
      this.world.setInputEnabled(!this.overlay && !this.state.dialogue);
    }
  };

  private onWindowBlur = (): void => {
    this.world?.clearInput();
  };

  start(): void {
    this.renderTitle();
  }

  /** Tiene allineati lang del documento, dataset diagnostico e titolo localizzato. */
  private applyDocumentLanguage(): void {
    document.documentElement.lang = this.lang;
    document.documentElement.dataset.giardinoLang = this.lang;
    document.title = `${t(this.lang, "appName")} — ${t(this.lang, "appSubtitle")}`;
  }

  /** Porta il focus sul dialogo aperto, così tastiera e screen reader restano nel contesto. */
  private focusOverlay(): void {
    const layer = this.ui.querySelector<HTMLElement>(".modal-layer, .chapter-overlay");
    if (!layer) return;
    if (layer.tabIndex < 0) layer.tabIndex = -1;
    layer.focus({ preventScroll: true });
  }

  private async ensureAudio(): Promise<void> {
    if (!this.soundOn) return;
    await this.audio.start();
  }

  private async toggleSound(): Promise<void> {
    this.soundOn = !this.soundOn;
    saveSound(this.soundOn);
    if (this.soundOn) {
      await this.audio.start();
      this.audio.setEnabled(true);
    } else {
      this.audio.setEnabled(false);
    }
    this.renderCurrent();
  }

  private save(): void {
    if (this.state) saveState(this.state);
  }

  private applyDocumentMode(): void {
    const html = document.documentElement;
    html.classList.toggle("manga-mode", this.mode === "manga");
    html.dataset.giardinoMode = this.mode;
    this.root.classList.toggle("is-manga", this.mode === "manga");
    this.syncStageVisibility();
  }

  private syncStageVisibility(): void {
    const inGame = this.screen === "game";
    this.mangaStage.hidden = !(this.mode === "manga" && inGame);
    this.canvas.classList.toggle(
      "is-hidden",
      this.mode === "manga" || this.screen === "title" || this.screen === "intro" || this.screen === "tutorial"
    );
  }

  private setScreen(screen: Screen): void {
    this.screen = screen;
    this.root.dataset.screen = screen;
    this.root.classList.toggle("is-title", screen === "title" || screen === "intro" || screen === "tutorial");
    this.root.classList.toggle("is-ending", screen === "ending");
    this.syncStageVisibility();
  }

  /** Sostituisce il canvas WebGL: dopo dispose/context-lost serve un contesto nuovo. */
  private replaceCanvas(): void {
    const fresh = document.createElement("canvas");
    fresh.id = "scene";
    fresh.className = this.canvas.className;
    fresh.setAttribute("aria-label", "Colle delle Ore Fredde");
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
    this.syncStageVisibility();
  }

  private renderCurrent(): void {
    if (this.screen === "title") this.renderTitle();
    else if (this.screen === "intro") this.renderIntro();
    else if (this.screen === "tutorial") this.renderTutorial();
    else if (this.screen === "ending") this.renderEnding();
    else this.renderGame();
  }

  /* ------------------------------------------------------------ title */

  private renderTitle(): void {
    this.setScreen("title");
    this.stopLoop();
    const saved = loadState();
    const continueLabel = saved?.finalChoice ? this.tt("ending") : this.tt("continueStory");
    this.ui.innerHTML = `<div class="screen title-screen">
      ${titleArt()}
      ${titleBackdrop(this.mode === "manga" ? "title" : "ultimaEstate", this.mode === "manga")}
      <div class="title-shade"></div>
      <header class="title-top">
        <span class="seal">芽</span>
        <span class="seal seal-two">露</span>
        <div class="title-actions">
          ${this.endings.length ? `<button class="chip-button" type="button" data-action="endings" title="${esc(this.tt("endingsGallery"))}" aria-label="${esc(this.tt("endingsGallery"))}">✉ ${this.endings.length}/4</button>` : ""}
          <button class="chip-button" type="button" data-action="lang" title="${esc(this.tt("language"))}" aria-label="${esc(this.tt("language"))}">${this.lang === "it" ? "EN" : "IT"}</button>
          <button class="chip-button" type="button" data-action="sound" title="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}" aria-label="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}">${this.soundOn ? "♪" : "🔇"}</button>
          <button class="chip-button" type="button" data-action="about" title="${esc(this.tt("about"))}" aria-label="${esc(this.tt("about"))}">?</button>
        </div>
      </header>
      <div class="title-copy">
        <p class="eyebrow">${esc(this.tt("titleEyebrow"))}${this.mode === "manga" ? ` · ${esc(this.tt("mangaEdition"))}` : ""}</p>
        <h1>${esc(this.tt("appName"))}</h1>
        <h2>${esc(this.tt("appSubtitle"))}</h2>
        <p class="title-lead">${esc(this.tt("introBody"))}</p>
        <div class="title-button-row">
          <button class="button button-primary" type="button" data-action="new-game">${esc(this.tt("newGame"))} <span>→</span></button>
          ${saved ? `<button class="button button-ghost" type="button" data-action="continue">${esc(continueLabel)}</button>` : ""}
          <button class="button button-ghost mode-button" type="button" data-action="mode">${this.mode === "manga" ? "" : "漫 "}${esc(this.tt(this.mode === "manga" ? "modeTo3d" : "modeToManga"))}</button>
        </div>
        <p class="title-meta">${esc(this.tt(this.mode === "manga" ? "controlsManga" : "controlsDesktop"))}</p>
      </div>
      <div class="title-foot">
        <span>${esc(this.tt("creditsFoot"))}</span>
        <span>${esc(this.tt("offline"))} · ${esc(this.tt("install"))}</span>
      </div>
      ${this.overlay === "help" || this.overlay === "endings" ? this.overlayHtml() : ""}
    </div>`;
    if (this.overlay === "help" || this.overlay === "endings") this.focusOverlay();
  }

  private renderIntro(): void {
    this.setScreen("intro");
    this.stopLoop();
    this.ui.innerHTML = `<div class="screen title-screen">
      ${titleArt()}${this.mode === "manga" ? titleBackdrop("title", true) : ""}<div class="title-shade"></div>
      <div class="intro-card">
        <p class="eyebrow">${esc(this.tt("prologue"))}</p>
        <h1>${esc(this.tt("introTitle"))}</h1>
        <p>${esc(this.tt("introBody"))}</p>
        <p class="intro-prologue">${esc(this.tt("prologueBody"))}</p>
        <button class="button button-primary" data-action="intro-next">${esc(this.tt("introCta"))} <span>→</span></button>
      </div>
    </div>`;
  }

  private renderTutorial(): void {
    this.setScreen("tutorial");
    this.stopLoop();
    this.ui.innerHTML = `<div class="screen title-screen">
      ${titleArt()}${this.mode === "manga" ? titleBackdrop("title", true) : ""}<div class="title-shade"></div>
      <div class="intro-card tutorial-card">
        <p class="eyebrow">${esc(this.tt("rewindTutorialTitle"))}</p>
        <h1>${esc(this.tt("rewind"))}</h1>
        <p>${esc(this.tt("rewindTutorialBody"))}</p>
        <div class="tutorial-key"><span>R</span><small>${esc(this.tt("rewind"))}</small></div>
        <button class="button button-primary" data-action="begin-story">${esc(this.tt("startStory"))} <span>→</span></button>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------- game */

  private showGpuOverlay(kind: "lost" | "reload" | "unsupported"): void {
    const title = kind === "unsupported" ? this.tt("webglMissingTitle") : this.tt("gpuBusyTitle");
    const body =
      kind === "unsupported"
        ? this.tt("webglMissing")
        : kind === "reload"
          ? this.tt("gpuReloadHint")
          : this.tt("gpuBusyBody");
    this.contextOverlay.hidden = false;
    this.contextOverlay.innerHTML = `<div class="context-card" role="alertdialog" aria-modal="true" aria-labelledby="gpu-overlay-title" tabindex="-1"><h2 id="gpu-overlay-title">${esc(title)}</h2><p>${esc(body)}</p>${
      kind === "reload"
        ? `<button class="button button-primary" type="button" data-gpu-reload>${esc(this.tt("reload"))}</button>`
        : ""
    }</div>`;
    const button = this.contextOverlay.querySelector<HTMLButtonElement>("[data-gpu-reload]");
    button?.addEventListener("click", () => window.location.reload());
    (button ?? this.contextOverlay.querySelector<HTMLElement>(".context-card"))?.focus();
  }

  private hideGpuOverlay(): void {
    this.contextOverlay.hidden = true;
    this.contextOverlay.innerHTML = "";
  }

  private handleContextLost(): void {
    if (this.contextLost) return;
    this.contextLost = true;
    this.audio.suspend();
    this.world?.clearInput();
    this.world?.setInputEnabled(false);
    this.showGpuOverlay("lost");
    if (this.contextOverlayTimer) window.clearTimeout(this.contextOverlayTimer);
    // Se il contesto non torna entro pochi secondi (iOS sotto pressione),
    // un solo reload automatico per sessione; poi si offre il pulsante.
    this.contextOverlayTimer = window.setTimeout(() => {
      this.contextOverlayTimer = 0;
      let alreadyReloaded = false;
      try {
        alreadyReloaded = sessionStorage.getItem("giardino.ctx.reload") === "1";
        if (!alreadyReloaded) sessionStorage.setItem("giardino.ctx.reload", "1");
      } catch {
        /* ignore */
      }
      if (!alreadyReloaded) {
        window.location.reload();
        return;
      }
      this.showGpuOverlay("reload");
    }, 6000);
  }

  private handleContextRestored(): void {
    this.contextLost = false;
    if (this.contextOverlayTimer) window.clearTimeout(this.contextOverlayTimer);
    this.contextOverlayTimer = 0;
    try {
      sessionStorage.removeItem("giardino.ctx.reload");
    } catch {
      /* ignore */
    }
    this.hideGpuOverlay();
    this.audio.resume();
    if (this.screen === "game" && this.state) {
      this.world?.setInputEnabled(!this.overlay && !this.state.dialogue);
    }
  }

  private graphicsLabel(): string {
    const names: Record<QualityChoice, string> = {
      auto: this.tt("gfxAuto"),
      high: this.tt("gfxHigh"),
      medium: this.tt("gfxMedium"),
      low: this.tt("gfxLow")
    };
    if (this.qualityChoice !== "auto") return names[this.qualityChoice];
    const detected = document.documentElement.dataset.giardinoQuality;
    const tier =
      detected === "high"
        ? this.tt("gfxHigh")
        : detected === "medium"
          ? this.tt("gfxMedium")
          : detected === "low"
            ? this.tt("gfxLow")
            : "";
    return tier ? `${names.auto} · ${tier}` : names.auto;
  }

  /** Cambio grafica a partita in corso: nuovo contesto WebGL sul capitolo
   *  corrente, stato narrativo e overlay invariati. */
  private async applyQualityChange(): Promise<void> {
    if (this.mode !== "3d" || this.graphicsApplying) return;
    this.graphicsApplying = true;
    try {
      if (this.world) {
        this.world.dispose();
        this.world = null;
        // Nuovo canvas: il contesto WebGL nasce con i nuovi attributi (es. MSAA).
        this.replaceCanvas();
      }
      if (this.state && this.screen === "game") {
        if (!(await this.ensureStage())) return;
        this.loadWorld();
        (this.world as GameStage | null)?.setInputEnabled(!this.overlay && !this.state.dialogue);
      }
      this.renderCurrent();
      this.toast(`${this.tt("graphics")}: ${this.graphicsLabel()}`);
    } finally {
      this.graphicsApplying = false;
    }
  }

  /** Prepara lo stage della modalità corrente (3D o manga). */
  private async ensureStage(): Promise<boolean> {
    if (this.world) return true;
    if (this.mode === "manga") {
      try {
        const { MangaStage } = await import("../manga/MangaStage");
        this.world = new MangaStage(this.mangaStage, {
          onHotspot: (hotspot) => this.activateHotspot(hotspot),
          onNearby: (hotspot) => {
            this.nearby = hotspot;
            this.updatePrompt();
          }
        });
        return true;
      } catch (error) {
        console.error(error);
        this.toast(this.tt("errorGeneric"));
        return false;
      }
    }
    if (this.worldError) return false;
    if (!supportsWebGL2()) {
      this.hideToast();
      this.showGpuOverlay("unsupported");
      return false;
    }
    try {
      const { World } = await import("../world/world");
      const profile = resolveProfile(this.qualityChoice, collectHardwareInfo());
      document.documentElement.dataset.giardinoQualityChoice = this.qualityChoice;
      this.world = new World(
        this.canvas,
        {
          onNearby: (hotspot) => {
            this.nearby = hotspot;
            this.updatePrompt();
          },
          onContextLost: () => this.handleContextLost(),
          onContextRestored: () => this.handleContextRestored()
        },
        profile
      );
      return true;
    } catch (error) {
      console.error(error);
      this.worldError = true;
      this.toast(this.tt("errorWebgl"));
      return false;
    }
  }

  /** Solo in 3D: preload del kit Blender prima di creare il mondo. */
  private async prepareStage(): Promise<boolean> {
    if (this.mode === "3d") {
      const kit = await import("../world/kit");
      const kitOk = await kit.preloadKit(12000);
      if (!kitOk) kit.lockKitFallback();
    }
    return this.ensureStage();
  }

  private showLoadingToast(text: string): void {
    const toastEl = this.root.querySelector<HTMLElement>("#toast");
    if (!toastEl) return;
    window.clearTimeout(this.toastTimer);
    toastEl.textContent = text;
    toastEl.classList.add("show");
  }

  private async enterGame(showChapterCard: boolean): Promise<void> {
    if (!this.state) this.state = initialState();
    // Stato di caricamento visibile finché stage e (in 3D) chunk/kit non sono
    // pronti; se il kit non arriva in tempo si entra col procedurale.
    this.showLoadingToast(this.tt("loadingWorld"));
    const ok = await this.prepareStage();
    this.hideToast();
    if (!ok) {
      this.toast(this.tt(this.mode === "3d" ? "errorWebgl" : "errorGeneric"));
      return;
    }
    this.setScreen("game");
    this.overlay = showChapterCard ? "chapter" : null;
    this.loadWorld();
    this.renderGame();
    this.startLoop();
    void this.ensureAudio();
  }

  /** Cambia edizione (3D ↔ manga) senza perdere stato né salvataggi. */
  private switchMode(mode: StoryMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    saveMode(mode);
    this.photoMode = false;
    this.nearby = null;
    this.hideToast();
    this.applyDocumentMode();
    const token = ++this.stageToken;
    // Lo stage dell'altra edizione va sempre smaltito (anche se siamo tornati
    // al titolo: altrimenti resterebbe vivo un World 3D o un MangaStage).
    const previous = this.world;
    if (previous) {
      this.world = null;
      previous.dispose();
      if (this.mode === "3d") this.replaceCanvas();
    }
    this.worldError = false;
    if (this.screen === "game" && this.state) {
      this.syncStageVisibility();
      void this.reenterStage(token);
      return;
    }
    this.syncStageVisibility();
    this.renderCurrent();
  }

  private async reenterStage(token: number): Promise<void> {
    if (this.screen !== "game" || !this.state) return;
    this.showLoadingToast(this.tt("loadingWorld"));
    const ok = await this.prepareStage();
    if (token !== this.stageToken) return;
    this.hideToast();
    if (!ok) {
      this.toast(this.tt(this.mode === "3d" ? "errorWebgl" : "errorGeneric"));
      return;
    }
    if (this.screen !== "game" || !this.state) return;
    this.loadWorld();
    this.renderGame();
    this.startLoop();
    this.toast(this.tt(this.mode === "manga" ? "modeMangaOn" : "mode3dOn"));
  }

  private activateHotspot(hotspot: Hotspot): void {
    if (!this.state || this.state.dialogue || this.overlay || this.photoMode) return;
    this.nearby = hotspot;
    if (hotspot.dialogueId) this.openDialogue(hotspot.dialogueId);
  }

  private loadWorld(): void {
    if (!this.state || !this.world) return;
    const chapter = currentChapter(this.state);
    this.world.loadChapter(chapter, availableHotspots(this.state, chapter));
    this.world.setScene(activeScene(this.state));
    this.world.setInputEnabled(!this.overlay && !this.state.dialogue);
    if (this.state.dialogue) {
      const node = activeNode(this.state);
      this.world.focusDialogue(node && node.speaker !== "nella" && node.speaker !== "narrator" ? node.speaker : null);
    } else {
      this.world.clearDialogueFocus();
    }
    this.audio.enterChapter(chapter.id, chapter.weather);
  }

  /** Photo mode: UI nascosta, camera libera, cartolina scaricabile. */
  private togglePhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    this.world?.setPhotoMode(enabled);
    this.renderGame();
  }

  private capturePhoto(): void {
    const url = this.world?.captureFrame();
    if (!url) return;
    const manga = this.mode === "manga";
    const chapter = this.state ? currentChapter(this.state) : null;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      ctx.strokeStyle = manga ? "#121213" : "rgba(244,230,200,0.9)";
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
      if (manga) {
        // Didascalia manga: nastro di carta, inchiostro e timbro 漫.
        ctx.fillStyle = "rgba(244,240,228,0.95)";
        ctx.fillRect(14, canvas.height - 118, canvas.width - 28, 104);
        ctx.strokeStyle = "#121213";
        ctx.lineWidth = 4;
        ctx.strokeRect(14, canvas.height - 118, canvas.width - 28, 104);
        ctx.fillStyle = "#121213";
        ctx.font = "italic 34px Georgia, serif";
        ctx.fillText(
          `${this.tt("appName")} · MANGA · ${chapter ? chapter.title[this.lang] : "Colle delle Ore Fredde"}`,
          42,
          canvas.height - 56
        );
        ctx.beginPath();
        ctx.arc(canvas.width - 84, canvas.height - 100, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4f0e4";
        ctx.font = "bold 38px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("漫", canvas.width - 84, canvas.height - 102);
        ctx.textAlign = "start";
        ctx.textBaseline = "alphabetic";
      } else {
        ctx.fillStyle = "rgba(10,20,24,0.55)";
        ctx.fillRect(18, canvas.height - 120, canvas.width - 36, 102);
        ctx.fillStyle = "#f4e6c8";
        ctx.font = "italic 34px Georgia, serif";
        ctx.fillText(
          `${this.tt("appName")} · ${chapter ? chapter.title[this.lang] : ""} · Isola di Sale`,
          48,
          canvas.height - 60
        );
        ctx.fillStyle = "#b94b3f";
        ctx.beginPath();
        ctx.arc(canvas.width - 90, canvas.height - 70, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4e6c8";
        ctx.font = "bold 40px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("種", canvas.width - 90, canvas.height - 72);
        ctx.textAlign = "start";
        ctx.textBaseline = "alphabetic";
      }
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `${manga ? "giardino-manga" : "giardino"}-${chapter?.id ?? "colle"}-${Date.now()}.png`;
      link.click();
      this.toast(this.tt(manga ? "mangaSaved" : "photoSaved"));
    };
    image.src = url;
  }

  private renderGame(): void {
    if (!this.state) return;
    this.setScreen("game");
    if (this.photoMode) {
      const manga = this.mode === "manga";
      this.ui.innerHTML = `<div class="photo-bar" role="toolbar" aria-label="${esc(this.tt(manga ? "mangaPhotoLabel" : "photo"))}">
        <button class="button button-primary" data-action="photo-shot" type="button">${esc(this.tt(manga ? "mangaShot" : "photoShot"))}</button>
        <button class="button button-ghost" data-action="photo-exit" type="button">${esc(this.tt("photoExit"))}</button>
        <span class="photo-hint">${esc(this.tt(manga ? "mangaPhotoHint" : "photoHint"))}</span>
      </div>`;
      return;
    }
    const chapter = currentChapter(this.state);
    const dialogue = activeDialogue(this.state);
    const node = activeNode(this.state);
    const hasDialogue = Boolean(this.state.dialogue && dialogue && node);
    if (hasDialogue && node && node.id !== this.lastVoiceNode) {
      this.lastVoiceNode = node.id;
      this.audio.voice(node.speaker);
    }
    const canInteract = this.nearby && !hasDialogue && !this.overlay;
    const hudClass = hasDialogue ? "hud is-dialogue" : "hud";
    this.ui.innerHTML = `<div class="${hudClass}">
      <div class="hud-top">
        <div class="chapter-badge">
          <small>${esc(interpolate(this.tt("chapterOf"), { n: chapter.number }))}</small>
          <b>${esc(chapter.title[this.lang])}</b>
          <span>${esc(chapter.location[this.lang])}</span>
        </div>
        <div class="hud-actions">
          <button class="icon-button" type="button" data-action="photo" title="${esc(this.tt(this.mode === "manga" ? "mangaPhotoLabel" : "photo"))}" aria-label="${esc(this.tt(this.mode === "manga" ? "mangaPhotoLabel" : "photo"))}">${this.mode === "manga" ? "✂" : "📷"}</button>
          <button class="icon-button" type="button" data-action="journal" title="${esc(this.tt("journal"))}" aria-label="${esc(this.tt("journal"))}">${this.tt("journal")}</button>
          <button class="icon-button" type="button" data-action="sound" title="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}" aria-label="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}">${this.soundOn ? "♪" : "🔇"}</button>
          <button class="icon-button" type="button" data-action="lang" title="${esc(this.tt("language"))}" aria-label="${esc(this.tt("language"))}">${this.lang === "it" ? "EN" : "IT"}</button>
          <button class="icon-button" type="button" data-action="menu" title="${esc(this.tt("settings"))}" aria-label="${esc(this.tt("settings"))}">☰</button>
        </div>
      </div>
      <div class="objective"><span>${esc(this.tt("objective"))}</span><p>${esc(chapter.objective[this.lang])}</p></div>
      <div class="hud-bottom">
        <div class="joystick" id="joystick" aria-label="${esc(this.tt("controls"))}"><div class="joystick-knob" id="joystick-knob"></div></div>
        <div class="action-cluster">
          <div class="prompt" id="prompt"></div>
          <button class="action-button" id="interact-button" type="button" data-action="interact" ${canInteract ? "" : "disabled"}>E · ${esc(this.tt("interact"))}</button>
          ${this.state.lastDialogue && !hasDialogue ? `<button class="rewind-button" type="button" data-action="rewind-last">↺ ${esc(this.tt("rewind"))}</button>` : ""}
        </div>
      </div>
      ${hasDialogue ? this.dialogueHtml() : ""}
      ${this.overlay ? this.overlayHtml() : ""}
    </div>`;
    this.bindJoystick();
    this.updatePrompt();
    if (this.overlay) this.focusOverlay();
  }

  private dialogueHtml(): string | null {
    if (!this.state?.dialogue) return null;
    const node = activeNode(this.state);
    const dialogue = activeDialogue(this.state);
    if (!node || !dialogue) return null;
    const character = CHARACTERS[node.speaker] ?? CHARACTERS.narrator;
    const speakerName = node.speaker === "nella" ? this.tt("speakerYou") : character.name[this.lang];
    const role = node.speaker === "narrator" ? "" : character.role[this.lang];
    const signal = node.signal ?? null;
    const choices = signal ? [] : visibleChoices(this.state);
    const choicesHtml = choices.length
      ? `<div class="dialogue-choices">${choices
          .map(({ choice, locked }) => {
            if (locked) {
              return `<button class="choice-button is-locked" type="button" disabled>${esc(choice.text[this.lang])}<small>${esc(choice.lockedHint?.[this.lang] ?? this.tt("lockedHint"))}</small></button>`;
            }
            return `<button class="choice-button ${choice.tone ? `tone-${choice.tone}` : ""}" data-action="choice" data-id="${esc(choice.id)}" type="button">${esc(choice.text[this.lang])}</button>`;
          })
          .join("")}</div>`
      : "";
    const chapter = currentChapter(this.state);
    const manga = this.mode === "manga";
    const portrait =
      manga && isSpriteCharacter(node.speaker)
        ? `<img class="manga-portrait" src="${esc(mangaAsset(spriteFile(node.speaker, moodForNode(node, chapter.id))))}" alt="" aria-hidden="true" draggable="false">`
        : "";
    return `<div class="dialogue-layer${manga ? " manga-dialogue" : ""}">
      ${portrait}
      <div class="dialogue-box" data-speaker="${esc(node.speaker)}" role="group" aria-live="polite">
        <div class="dialogue-head">
          <span class="speaker">${esc(speakerName)}</span>
          ${role ? `<span class="speaker-role">${esc(role)}</span>` : ""}
          <span class="dialogue-progress">${esc(this.tt("factsCount").replace("{n}", String(this.state.facts.length)))}</span>
        </div>
        <p class="dialogue-text">${esc(node.text[this.lang])}</p>
        ${node.rewindHint ? `<p class="rewind-hint">${esc(node.rewindHint[this.lang])}</p>` : ""}
        ${signal ? this.signalHtml(signal) : choicesHtml}
        <div class="dialogue-footer">
          <button class="rewind-button" data-action="rewind" type="button">↺ ${esc(this.tt("rewind"))} <kbd>R</kbd></button>
          ${choices.length || signal ? "" : `<button class="button button-small" data-action="advance" type="button">${esc(this.tt("continueDialogue"))} <span>→</span></button>`}
        </div>
        ${this.state.rewinds > 0 ? `<p class="rewind-count">${esc(this.tt("rewindUsed").replace("{n}", String(this.state.rewinds)))}</p>` : ""}
      </div>
    </div>`;
  }

  /** Compositore della lingua dei lampi: 1 lungo, 2 o 3 lampi brevi. */
  private signalHtml(signal: SignalChallenge): string {
    const buttons: Array<[SignalCode, string, string]> = [
      ["one", "━", this.tt("flashOne")],
      ["two", "● ●", this.tt("flashTwo")],
      ["three", "● ● ●", this.tt("flashThree")]
    ];
    return `<div class="flash-game" role="group" aria-label="${esc(this.tt("flashChoose"))}">
      <p class="flash-hint"><span>${esc(this.tt("flashCode"))}</span> ${esc(signal.hint[this.lang])}</p>
      <div class="flash-buttons">${buttons
        .map(
          ([code, dots, label], index) =>
            `<button class="flash-button" type="button" data-action="flash" data-flash="${code}"><span class="flash-dots" aria-hidden="true">${dots}</span><b>${esc(label)}</b><kbd>${index + 1}</kbd></button>`
        )
        .join("")}</div>
      <p class="flash-feedback" role="status" aria-live="polite">${esc(this.signalFeedback)}</p>
    </div>`;
  }

  private overlayHtml(): string {
    if (this.overlay === "chapter" || this.overlay === "chapterComplete") return this.chapterOverlayHtml();
    if (this.overlay === "journal") return this.journalHtml();
    if (this.overlay === "menu") return this.menuHtml();
    if (this.overlay === "help") return this.helpHtml();
    if (this.overlay === "endings") return this.endingsHtml();
    return "";
  }

  /** Galleria dei finali: timbri sbloccati in locale, gli altri restano segreti. */
  private endingsHtml(): string {
    const cards = Object.values(ENDINGS)
      .map((ending) => {
        const unlocked = this.endings.includes(ending.id);
        return unlocked
          ? `<article class="ending-stamp is-unlocked"><span class="stamp-seal">印</span><h3>${esc(ending.title[this.lang])}</h3><p class="stamp-kicker">${esc(ending.kicker[this.lang])}</p></article>`
          : `<article class="ending-stamp"><span class="stamp-seal">?</span><h3>${esc(this.tt("endingLocked"))}</h3><p class="stamp-kicker">${esc(this.tt("endingLockedHint"))}</p></article>`;
      })
      .join("");
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="endings-title" tabindex="-1">
      <div class="modal endings-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(this.tt("ending"))}</p><h2 id="endings-title">${esc(this.tt("endingsGallery"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <div class="ending-stamps">${cards}</div>
        <button class="button button-primary" type="button" data-action="close-overlay">${esc(this.tt("gotIt"))}</button>
      </div>
    </div>`;
  }

  private chapterOverlayHtml(): string {
    if (!this.state) return "";
    const chapter = currentChapter(this.state);
    const complete = this.overlay === "chapterComplete";
    return `<div class="chapter-overlay" role="dialog" aria-modal="true" aria-labelledby="chapter-card-title" tabindex="-1">
      ${titleBackdrop(chapter.id, this.mode === "manga")}
      <div class="title-shade"></div>
      <div class="chapter-card">
        <p class="eyebrow">${complete ? esc(this.tt("chapterComplete")) : esc(this.tt("newChapter"))}</p>
        <div class="chapter-number">${String(chapter.number).padStart(2, "0")}</div>
        <h2 id="chapter-card-title">${esc(chapter.title[this.lang])}</h2>
        <h3>${esc(chapter.subtitle[this.lang])}</h3>
        <p>${esc(complete ? this.tt("chapterCompleteBody") : chapter.objective[this.lang])}</p>
        <p class="chapter-location">${esc(chapter.location[this.lang])}</p>
        <button class="button button-primary" type="button" data-action="${complete ? "next-chapter" : "begin-chapter"}">${esc(complete ? this.tt("chapterCompleteCta") : this.tt("start"))} <span>→</span></button>
      </div>
    </div>`;
  }

  private journalHtml(): string {
    if (!this.state) return "";
    const entries = activeJournal(this.state);
    // Mappa del filo: le parole sono nodi su un filo di luce che attraversa i ricordi.
    const factsHtml = entries.length
      ? `<div class="thread-map">
          <svg class="thread-line" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M20 0 C 7 16, 33 30, 20 46 C 9 60, 31 74, 20 88 C 14 94, 24 98, 20 100" />
          </svg>
          <ol>${entries
            .map(
              (entry, index) => `<li class="thread-node ${index % 2 ? "side-b" : "side-a"}">
                <span class="thread-knot" aria-hidden="true"></span>
                <article class="journal-entry">
                  <h3>${esc(entry.title[this.lang])}</h3>
                  <p>${esc(entry.body[this.lang])}</p>
                </article>
              </li>`
            )
            .join("")}</ol>
        </div>`
      : `<p class="empty-note">${esc(this.tt("journalEmpty"))}</p>`;
    const cast = Object.values(CHARACTERS)
      .filter((character) => character.id !== "narrator")
      .map(
        (character) => `<article class="cast-card" style="--cast:${character.accent.toString(16).padStart(6, "0")}">
          <span class="cast-dot"></span>
          <div><b>${esc(character.name[this.lang])}</b><small>${esc(character.role[this.lang])}</small></div>
          <p>${esc(character.bio[this.lang])}</p>
        </article>`
      )
      .join("");
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="journal-title" tabindex="-1">
      <div class="modal journal-modal">
        <header class="modal-head">
          <div><p class="eyebrow">${esc(this.tt("journalSubtitle"))}</p><h2 id="journal-title">${esc(this.tt("journalIntro"))}</h2></div>
          <button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button>
        </header>
        <p class="modal-lead">${esc(this.tt("journalIntroBody"))}</p>
        <div class="journal-stats">
          <span><b>${this.state.facts.length}</b>${esc(this.tt("facts"))}</span>
          <span><b>${this.state.rewinds}</b>${esc(this.tt("rewindsUsed"))}</span>
          <span><b>${this.state.chapter}</b>${esc(this.tt("chaptersSeen"))}</span>
        </div>
        <div class="journal-columns">
          <section><h3 class="section-label">${esc(this.tt("facts"))}</h3>${factsHtml}</section>
          <section><h3 class="section-label">${esc(this.tt("characters"))}</h3><div class="cast-list">${cast}</div></section>
        </div>
        ${this.mode === "manga" ? this.mangaInsertsHtml() : ""}
        <p class="modal-note">${esc(this.tt("factsHint"))}</p>
      </div>
    </div>`;
  }

  private mangaInsertsHtml(): string {
    const figures: Array<[string, string]> = [
      ["manga/plate-insert-tazze.webp", this.tt("insertCups")],
      ["manga/plate-insert-semi.webp", this.tt("insertSeeds")],
      ["manga/plate-insert-arnie.webp", this.tt("insertHives")],
      ["manga/plate-insert-gelo.webp", this.tt("insertFrost")]
    ];
    return `<div class="manga-inserts" aria-hidden="true">${figures
      .map(
        ([file, caption]) =>
          `<figure><img src="${esc(mangaAsset(file))}" alt="" loading="lazy" decoding="async"><figcaption>${esc(caption)}</figcaption></figure>`
      )
      .join("")}</div>`;
  }

  private menuHtml(): string {
    if (!this.state) return "";
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="menu-title" tabindex="-1">
      <div class="modal menu-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(this.tt("settings"))}</p><h2 id="menu-title">${esc(this.tt("appName"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <div class="menu-grid">
          <button class="menu-item" data-action="close-overlay"><b>${esc(this.tt("continue"))}</b><small>${esc(this.tt("objective"))}</small></button>
          <button class="menu-item" data-action="journal"><b>${esc(this.tt("journal"))}</b><small>${esc(this.tt("facts"))}: ${this.state.facts.length}</small></button>
          <button class="menu-item" data-action="sound"><b>${this.soundOn ? esc(this.tt("soundOn")) : esc(this.tt("soundOff"))}</b><small>${esc(this.tt("audioHint"))}</small></button>
          <button class="menu-item" data-action="lang"><b>${this.lang === "it" ? "English" : "Italiano"}</b><small>${esc(this.tt("language"))}</small></button>
          <button class="menu-item" data-action="text-size"><b>Aa ${esc(this.tt("textSize"))}</b><small>${this.textSize === "large" ? esc(this.tt("textLarge")) : esc(this.tt("textNormal"))}</small></button>
          ${this.mode === "3d" ? `<button class="menu-item" data-action="graphics"><b>${esc(this.tt("graphics"))}: ${esc(this.graphicsLabel())}</b><small>${esc(this.tt("graphicsHint"))}</small></button>` : ""}
          <button class="menu-item" data-action="mode"><b>${esc(this.tt(this.mode === "manga" ? "modeTo3d" : "modeToManga"))}</b><small>${esc(this.tt("modeHint"))}</small></button>
          <button class="menu-item" data-action="help"><b>${esc(this.tt("help"))}</b><small>${esc(this.tt("controls"))}</small></button>
          <button class="menu-item" data-action="restart"><b>${esc(this.tt("restart"))}</b><small>${esc(this.tt("restartHint"))}</small></button>
          <button class="menu-item danger" data-action="to-title"><b>${esc(this.tt("toTitle"))}</b><small>${esc(this.tt("quitConfirm"))}</small></button>
        </div>
        <p class="modal-note">${esc(this.tt("credits"))}<br>${esc(this.tt("creditsBody"))}</p>
      </div>
    </div>`;
  }

  private helpHtml(): string {
    const manga = this.mode === "manga";
    const rows = manga
      ? `<div class="help-row"><kbd>Tap</kbd><span>${esc(this.tt("mangaHelpTap"))}</span></div>
        <div class="help-row"><kbd>R</kbd><span>${esc(this.tt("rewindTutorialBody"))}</span></div>
        <div class="help-row"><kbd>J</kbd><span>${esc(this.tt("mangaHelpMode"))}</span></div>`
      : `<div class="help-row"><kbd>WASD</kbd><span>${esc(this.tt("controlsDesktop"))}</span></div>
        <div class="help-row"><kbd>E</kbd><span>${esc(this.tt("interact"))}</span></div>
        <div class="help-row"><kbd>R</kbd><span>${esc(this.tt("rewindTutorialBody"))}</span></div>
        <div class="help-row"><kbd>J</kbd><span>${esc(this.tt("journal"))}</span></div>`;
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="help-title" tabindex="-1">
      <div class="modal help-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(this.tt("help"))}</p><h2 id="help-title">${esc(this.tt("controls"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <p>${esc(this.tt(manga ? "helpBodyManga" : "helpBody"))}</p>
        ${rows}
        <button class="button button-primary" type="button" data-action="close-overlay">${esc(this.tt("gotIt"))}</button>
      </div>
    </div>`;
  }

  private renderEnding(): void {
    if (!this.state) return;
    const ending = endingFor(this.state);
    if (!ending) {
      this.screen = "game";
      this.renderGame();
      return;
    }
    if (!this.endings.includes(ending.id)) {
      this.endings = [...this.endings, ending.id];
      saveEndings(this.endings);
    }
    const bonusLines = endingBonusLines(this.state, ending);
    const people = endingPeople(this.state, ending);
    const jarCount = ["semeNella", "semeSami", "semeRosa", "semeMira", "semeTeo"].filter((fact) =>
      this.state!.facts.includes(fact)
    ).length;
    const peopleHtml = people.length
      ? `<div class="people-epilogue">
          <h3>${esc(this.tt("peopleEpilogueTitle"))}</h3>
          <div class="people-list">${people
            .map((entry) => {
              const who = CHARACTERS[entry.character];
              return `<article class="people-card"><b>${esc(who.name[this.lang])}</b><small>${esc(who.role[this.lang])}</small><p>${esc(entry.text[this.lang])}</p></article>`;
            })
            .join("")}</div>
        </div>`
      : "";
    this.setScreen("ending");
    this.ui.innerHTML = `<div class="ending-screen">
      ${titleArt()}${titleBackdrop(this.mode === "manga" ? `ending-${ending.id}` : "disgelo", this.mode === "manga")}<div class="title-shade"></div>
      <div class="ending-card">
        <p class="eyebrow">${esc(this.tt("ending"))} · ${esc(this.tt("finalEnding"))}</p>
        <h1>${esc(ending.title[this.lang])}</h1>
        <h2>${esc(ending.kicker[this.lang])}</h2>
        <p class="ending-body">${esc(ending.body[this.lang])}</p>
        <div class="epilogue">
          <h3>${esc(this.tt("epilogue"))}</h3>
          ${ending.epilogue.map((line) => `<p>${esc(line[this.lang])}</p>`).join("")}
        </div>
        ${
          bonusLines.length
            ? `<div class="epilogue bonus-epilogue">
          <h3>${esc(this.tt("bonusEpilogueTitle"))}</h3>
          ${bonusLines.map((line) => `<p>${esc(line[this.lang])}</p>`).join("")}
        </div>`
            : ""
        }
        ${peopleHtml}
        <p class="ending-stats">${esc(interpolate(this.tt("endingStats"), { facts: this.state.facts.length, rewinds: this.state.rewinds }))}</p>
        <p class="ending-jars">${esc(interpolate(this.tt("endingJars"), { n: jarCount }))}</p>
        <div class="ending-actions">
          <button class="button button-primary" data-action="share">${esc(this.tt("share"))} <span>↗</span></button>
          <button class="button button-ghost" data-action="download">${esc(this.tt(this.mode === "manga" ? "mangaDownload" : "download"))}</button>
          <button class="button button-ghost" data-action="copy">${esc(this.tt("copy"))}</button>
          <button class="button button-ghost" data-action="replay">${esc(this.tt("playAgain"))}</button>
        </div>
        <p class="ending-note">${esc(this.tt("restartHint"))} · ${esc(this.tt("disclaimer"))}</p>
      </div>
    </div>`;
  }

  /* --------------------------------------------------------- dialogue */

  private openDialogue(id: string): void {
    if (!this.state || !this.world) return;
    if (this.state.dialogue) return;
    this.hideToast();
    try {
      const before = [...this.state.facts];
      this.state = startDialogue(this.state, id);
      this.save();
      this.notifyFacts(before);
      this.signalFeedback = "";
      this.world.setScene(activeScene(this.state));
      this.world.setInputEnabled(false);
      const node = activeNode(this.state);
      this.world.focusDialogue(node && node.speaker !== "nella" && node.speaker !== "narrator" ? node.speaker : null);
      this.audio.interact();
      this.renderGame();
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  private advance(): void {
    if (!this.state) return;
    if (activeNode(this.state)?.signal) return;
    try {
      const before = [...this.state.facts];
      this.state = advanceDialogue(this.state);
      this.save();
      this.notifyFacts(before);
      this.signalFeedback = "";
      this.world?.setScene(activeScene(this.state));
      if (this.state.dialogue) {
        const node = activeNode(this.state);
        this.world?.focusDialogue(node && node.speaker !== "nella" && node.speaker !== "narrator" ? node.speaker : null);
        this.renderGame();
      } else {
        this.afterDialogue();
      }
    } catch (error) {
      console.error(error);
    }
  }

  private choose(id: string): void {
    if (!this.state) return;
    try {
      const before = [...this.state.facts];
      this.state = chooseOption(this.state, id);
      this.save();
      this.notifyFacts(before);
      this.signalFeedback = "";
      this.world?.setScene(activeScene(this.state));
      if (this.state.dialogue) {
        const node = activeNode(this.state);
        this.world?.focusDialogue(node && node.speaker !== "nella" && node.speaker !== "narrator" ? node.speaker : null);
        this.renderGame();
      } else {
        this.afterDialogue();
      }
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  /**
   * Lingua dei lampi: il segnale giusto prosegue (con animazione nel mondo o
   * nella tavola manga), quello sbagliato lascia il nodo aperto per riprovare.
   */
  private answerSignal(code: SignalCode): void {
    if (!this.state) return;
    const node = activeNode(this.state);
    if (!node?.signal) return;
    try {
      const before = [...this.state.facts];
      const result = resolveSignal(this.state, code);
      this.world?.playFlashSignal(code, result.correct);
      if (!result.correct) {
        this.signalFeedback = this.tt("flashWrong");
        this.renderGame();
        return;
      }
      this.signalFeedback = "";
      this.state = result.state;
      this.save();
      this.notifyFacts(before);
      if (this.state.dialogue) {
        const current = activeNode(this.state);
        this.world?.focusDialogue(
          current && current.speaker !== "nella" && current.speaker !== "narrator" ? current.speaker : null
        );
        this.world?.setScene(activeScene(this.state));
        this.renderGame();
      } else {
        this.afterDialogue();
      }
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  private rewind(): void {
    if (!this.state) return;
    this.hideToast();
    try {
      this.state = rewindDialogue(this.state);
      this.save();
      this.signalFeedback = "";
      this.world?.setScene(activeScene(this.state));
      this.audio.rewind();
      this.world?.punchRewind();
      this.root.classList.remove("is-rewinding");
      void this.root.offsetWidth;
      this.root.classList.add("is-rewinding");
      window.setTimeout(() => this.root.classList.remove("is-rewinding"), 900);
      const node = activeNode(this.state);
      this.world?.focusDialogue(node && node.speaker !== "nella" && node.speaker !== "narrator" ? node.speaker : null);
      this.renderGame();
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  private afterDialogue(): void {
    if (!this.state) return;
    this.signalFeedback = "";
    this.world?.setScene(activeScene(this.state));
    this.world?.clearDialogueFocus();
    this.world?.setInputEnabled(true);
    const chapter = currentChapter(this.state);
    if (this.state.finalChoice) {
      this.world?.setInputEnabled(false);
      this.audio.chapter();
      this.renderEnding();
      return;
    }
    if (isChapterComplete(this.state, chapter)) {
      this.overlay = "chapterComplete";
      this.world?.setInputEnabled(false);
      this.renderGame();
      return;
    }
    this.refreshHotspots();
    this.renderGame();
    if (canRewind(this.state)) {
      this.toast(this.tt("rewindPrompt"));
    }
  }

  private refreshHotspots(): void {
    if (!this.state || !this.world) return;
    const chapter = currentChapter(this.state);
    this.world.setHotspots(availableHotspots(this.state, chapter));
    this.nearby = null;
  }

  private notifyFacts(before: string[]): void {
    if (!this.state) return;
    const added = this.state.facts.filter((fact) => !before.includes(fact));
    if (!added.length) return;
    const entry = JOURNAL.find((item) => item.requires?.facts?.some((fact) => added.includes(fact)));
    this.toast(interpolate(this.tt("factAdded"), { name: entry ? entry.title[this.lang] : this.tt("facts") }));
  }

  /* ----------------------------------------------------------- actions */

  private async onClick(event: Event): Promise<void> {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    try {
      switch (action) {
        case "lang":
          this.lang = this.lang === "it" ? "en" : "it";
          saveLang(this.lang);
          this.applyDocumentLanguage();
          if (this.screen === "game" && this.state) this.world?.refreshLanguage?.();
          this.renderCurrent();
          break;
        case "sound":
          await this.toggleSound();
          break;
        case "new-game":
          clearState();
          this.state = initialState();
          this.overlay = null;
          this.renderIntro();
          void this.ensureAudio();
          break;
        case "continue": {
          const loaded = loadState();
          if (!loaded) {
            this.toast(this.tt("noSave"));
            break;
          }
          this.state = loaded;
          if (loaded.finalChoice) {
            this.setScreen("ending");
            this.renderEnding();
            break;
          }
          void this.enterGame(false);
          break;
        }
        case "intro-next":
          this.renderTutorial();
          break;
        case "begin-story":
          if (!this.state) this.state = initialState();
          void this.enterGame(true);
          break;
        case "begin-chapter":
          this.overlay = null;
          this.world?.setInputEnabled(true);
          this.renderGame();
          this.world?.clearDialogueFocus();
          break;
        case "next-chapter":
          if (!this.state) break;
          this.state = advanceChapter(this.state);
          this.save();
          this.loadWorld();
          this.overlay = "chapter";
          this.renderGame();
          break;
        case "interact":
          if (this.nearby?.dialogueId) this.openDialogue(this.nearby.dialogueId);
          break;
        case "rewind":
          this.rewind();
          break;
        case "rewind-last":
          this.rewind();
          break;
        case "advance":
          this.advance();
          break;
        case "choice": {
          const id = target.dataset.id;
          if (id) this.choose(id);
          break;
        }
        case "flash": {
          const code = target.dataset.flash;
          if (code === "one" || code === "two" || code === "three") this.answerSignal(code);
          break;
        }
        case "journal":
          this.hideToast();
          this.overlay = "journal";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "menu":
          this.hideToast();
          this.overlay = "menu";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "help":
          this.hideToast();
          this.overlay = "help";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "close-overlay":
          this.overlay = null;
          this.world?.setInputEnabled(!this.state?.dialogue);
          this.renderCurrent();
          break;
        case "photo":
          this.togglePhotoMode(true);
          break;
        case "photo-shot":
          this.capturePhoto();
          break;
        case "photo-exit":
          this.togglePhotoMode(false);
          break;
        case "restart":
          if (window.confirm(this.tt("restartConfirm"))) {
            clearState();
            this.state = initialState();
            this.overlay = null;
            this.screen = "intro";
            this.world?.clearDialogueFocus();
            this.renderIntro();
          }
          break;
        case "to-title":
          this.save();
          this.overlay = null;
          this.world?.setInputEnabled(false);
          this.world?.clearDialogueFocus();
          this.renderTitle();
          break;
        case "replay":
          clearState();
          this.state = initialState();
          this.overlay = null;
          this.renderIntro();
          break;
        case "share":
          await this.shareEnding();
          break;
        case "copy":
          await this.copyEnding();
          break;
        case "download":
          await this.downloadEnding();
          break;
        case "about":
          this.overlay = "help";
          this.renderTitle();
          break;
        case "endings":
          this.overlay = "endings";
          this.renderTitle();
          break;
        case "text-size":
          this.textSize = this.textSize === "large" ? "normal" : "large";
          saveTextSize(this.textSize);
          document.documentElement.classList.toggle("text-large", this.textSize === "large");
          this.renderCurrent();
          break;
        case "graphics":
          this.qualityChoice = nextQualityChoice(this.qualityChoice);
          saveGraphics(this.qualityChoice);
          document.documentElement.dataset.giardinoQualityChoice = this.qualityChoice;
          void this.applyQualityChange();
          break;
        case "mode":
          this.switchMode(this.mode === "manga" ? "3d" : "manga");
          break;
        default:
          break;
      }
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (event.key === "Tab" && this.overlay) {
      const layer = this.ui.querySelector<HTMLElement>(".modal-layer, .chapter-overlay");
      if (layer) {
        const focusables = Array.from(
          layer.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
        ).filter((el) => el.getClientRects().length > 0);
        if (focusables.length > 0) {
          event.preventDefault();
          const active = document.activeElement as HTMLElement | null;
          const index = active ? focusables.indexOf(active) : -1;
          const next = event.shiftKey
            ? index <= 0
              ? focusables.length - 1
              : index - 1
            : index === -1 || index >= focusables.length - 1
              ? 0
              : index + 1;
          focusables[next].focus();
          return;
        }
      }
    }
    if (this.screen === "title" && key === "enter") {
      const button = this.ui.querySelector<HTMLButtonElement>('[data-action="continue"]') ?? this.ui.querySelector<HTMLButtonElement>('[data-action="new-game"]');
      button?.click();
      return;
    }
    if (this.screen === "title" && key === "escape" && this.overlay) {
      this.overlay = null;
      this.renderTitle();
      return;
    }
    if (this.screen !== "game" || !this.state) return;
    if (key === "escape") {
      if (this.state.dialogue) return;
      if (this.overlay) {
        this.overlay = null;
        this.world?.setInputEnabled(!this.state.dialogue);
        this.renderGame();
      } else {
        this.overlay = "menu";
        this.world?.setInputEnabled(false);
        this.renderGame();
      }
      return;
    }
    if (this.state.dialogue) {
      if (key === "r") this.rewind();
      const active = activeNode(this.state);
      if (active?.signal) {
        if (key === "1") this.answerSignal("one");
        else if (key === "2") this.answerSignal("two");
        else if (key === "3") this.answerSignal("three");
        return;
      }
      if ((key === " " || key === "enter") && !active?.choices?.length) this.advance();
      return;
    }
    if (key === "f" && !this.overlay) {
      this.togglePhotoMode(!this.photoMode);
      return;
    }
    if (this.photoMode) return;
    if (key === "j") {
      if (this.overlay === "journal") {
        this.overlay = null;
        this.world?.setInputEnabled(!this.state.dialogue);
        this.renderGame();
      } else {
        this.overlay = "journal";
        this.world?.setInputEnabled(false);
        this.renderGame();
      }
      return;
    }
    if (key === "e" && this.nearby?.dialogueId && !this.overlay) this.openDialogue(this.nearby.dialogueId);
    if (key === "r" && canRewind(this.state) && !this.overlay) this.rewind();
  }

  private updatePrompt(): void {
    const prompt = this.ui.querySelector<HTMLElement>("#prompt");
    if (!prompt) return;
    const button = this.ui.querySelector<HTMLButtonElement>("#interact-button");
    if (button) button.disabled = !this.nearby || Boolean(this.overlay) || Boolean(this.state?.dialogue);
    if (!this.nearby || this.overlay || this.state?.dialogue) {
      prompt.innerHTML = "";
      prompt.classList.remove("is-visible");
      return;
    }
    const label = this.nearby.label[this.lang];
    const verb =
      this.nearby.kind === "sit"
        ? this.tt("sitWith")
        : this.nearby.kind === "look"
          ? this.tt("lookAt")
          : this.tt("interactWith");
    prompt.innerHTML = `<kbd>E</kbd><span>${esc(interpolate(verb, { name: label }))}</span>`;
    prompt.classList.add("is-visible");
  }

  private bindJoystick(): void {
    const joystick = this.ui.querySelector<HTMLElement>("#joystick");
    const knob = this.ui.querySelector<HTMLElement>("#joystick-knob");
    if (!joystick || !knob) return;
    const move = (event: PointerEvent): void => {
      if (this.joystickPointer !== event.pointerId) return;
      const rect = joystick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const radius = rect.width * 0.38;
      const distance = Math.hypot(dx, dy);
      const scale = distance > radius ? radius / distance : 1;
      const x = (dx * scale) / radius;
      const y = (-dy * scale) / radius;
      knob.style.transform = `translate(${x * radius}px, ${-y * radius}px)`;
      this.world?.setJoystick(x, y);
    };
    const stop = (event?: PointerEvent): void => {
      if (event && event.pointerId !== this.joystickPointer) return;
      this.joystickPointer = null;
      knob.style.transform = "translate(0, 0)";
      this.world?.setJoystick(0, 0);
    };
    joystick.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.joystickPointer = event.pointerId;
      joystick.setPointerCapture(event.pointerId);
      move(event);
    });
    joystick.addEventListener("pointermove", move);
    joystick.addEventListener("pointerup", stop);
    joystick.addEventListener("pointercancel", stop);
  }

  /* ------------------------------------------------------------ loop */

  private startLoop(): void {
    if (this.raf) return;
    this.lastTime = performance.now();
    const loop = (now: number): void => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (this.screen === "game" && this.world) {
        this.world.update(this.overlay ? 0 : dt);
        this.audio.tick(dt, !this.overlay && this.world.isMoving());
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /* ----------------------------------------------------------- ending */

  private endingText(ending: Ending): string {
    return `${this.tt("shareText")
      .replace("{title}", ending.title[this.lang])
      .replace("{body}", ending.body[this.lang])}\n${this.tt("shareCta")} ${window.location.origin}${window.location.pathname}`;
  }

  private async shareEnding(): Promise<void> {
    if (!this.state) return;
    const ending = endingFor(this.state);
    if (!ending) return;
    const text = this.endingText(ending);
    if (navigator.share) {
      try {
        await navigator.share({ title: ending.title[this.lang], text, url: window.location.href });
        return;
      } catch {
        /* fall through to clipboard */
      }
    }
    const ok = await this.copyText(text);
    this.toast(ok ? this.tt("shareCopied") : this.tt("shareUnsupported"));
  }

  private async copyEnding(): Promise<void> {
    if (!this.state) return;
    const ending = endingFor(this.state);
    if (!ending) return;
    const ok = await this.copyText(this.endingText(ending));
    this.toast(ok ? this.tt("copied") : this.tt("shareUnsupported"));
  }

  private async copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  private async downloadEnding(): Promise<void> {
    if (!this.state) return;
    const ending = endingFor(this.state);
    if (!ending) return;
    const width = 1080;
    const height = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#0b1c24";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#d9a441";
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, width - 84, height - 84);
    ctx.strokeStyle = "rgba(242,193,94,.25)";
    ctx.strokeRect(58, 58, width - 116, height - 116);
    ctx.fillStyle = "#f2c15e";
    ctx.font = "600 22px Georgia, serif";
    ctx.fillText(this.tt("appName"), 92, 118);
    ctx.fillStyle = "#e9dfc7";
    ctx.font = "700 76px Georgia, serif";
    const titleWords = ending.title[this.lang].split(" ");
    let line = "";
    let y = 240;
    for (const word of titleWords) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 880 && line) {
        ctx.fillText(line, 92, y);
        line = word;
        y += 82;
      } else line = test;
    }
    if (line) ctx.fillText(line, 92, y);
    ctx.fillStyle = "#9fd7df";
    ctx.font = "italic 26px Georgia, serif";
    ctx.fillText(ending.kicker[this.lang], 94, y + 60);
    ctx.fillStyle = "#d8d2c2";
    ctx.font = "500 24px system-ui, sans-serif";
    let textY = y + 118;
    const words = ending.body[this.lang].split(" ");
    line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 880 && line) {
        ctx.fillText(line, 94, textY);
        line = word;
        textY += 34;
      } else line = test;
    }
    if (line) ctx.fillText(line, 94, textY);
    textY += 60;
    ctx.fillStyle = "#f2c15e";
    ctx.font = "600 20px system-ui, sans-serif";
    ctx.fillText(this.tt("epilogue").toUpperCase(), 94, textY);
    textY += 36;
    ctx.fillStyle = "#cfc8b8";
    ctx.font = "500 21px system-ui, sans-serif";
    for (const epilogue of ending.epilogue) {
      const epWords = epilogue[this.lang].split(" ");
      line = "";
      for (const word of epWords) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > 880 && line) {
          ctx.fillText(line, 94, textY);
          line = word;
          textY += 30;
        } else line = test;
      }
      if (line) {
        ctx.fillText(line, 94, textY);
        textY += 42;
      }
    }
    ctx.fillStyle = "#8fa4a4";
    ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText(interpolate(this.tt("endingStats"), { facts: this.state.facts.length, rewinds: this.state.rewinds }), 94, 1230);
    ctx.fillText(this.tt("creditsFoot"), 94, 1270);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = interpolate(this.tt("downloadName"), { ending: ending.id });
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    this.toast(this.tt("downloadDone"));
  }

  /* ----------------------------------------------------------- helpers */

  private tt(key: Parameters<typeof t>[1]): string {
    return t(this.lang, key);
  }

  private toast(message: string): void {
    const element = this.root.querySelector<HTMLElement>("#toast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("show");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => element.classList.remove("show"), 3200);
  }

  private hideToast(): void {
    this.root.querySelector<HTMLElement>("#toast")?.classList.remove("show");
    window.clearTimeout(this.toastTimer);
  }

}
