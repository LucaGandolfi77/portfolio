import { CHAPTERS, CHARACTERS, ENDINGS, JOURNAL } from "../data/story";
import type { Chapter, Ending, Hotspot, Lang, StoryState } from "../data/types";
import {
  AURORA_FLAGS,
  AURORA_FACTS,
  AURORA_MAX_GIUNTE,
  activeDialogue,
  activeJournal,
  activeNode,
  advanceChapter,
  advanceDialogue,
  auroraReady,
  availableHotspots,
  canAdvance,
  canRewind,
  chooseOption,
  currentChapter,
  endingEpilogue,
  endingFor,
  initialState,
  isChapterComplete,
  missingJournal,
  rewindDialogue,
  startDialogue,
  visibleChoices
} from "../game/engine";
import {
  clearState,
  loadAudioVolumes,
  loadAutoAdvance,
  loadCaptions,
  loadEndings,
  loadFlickerReduced,
  loadGraphics,
  loadHintSeen,
  loadLang,
  loadSound,
  loadState,
  loadTextSize,
  saveAudioVolumes,
  saveAutoAdvance,
  saveCaptions,
  saveEndings,
  saveFlickerReduced,
  saveGraphics,
  saveHintSeen,
  saveLang,
  saveSound,
  saveState,
  saveTextSize
} from "../game/save";
import { interpolate, t } from "../data/strings";
import { chapterClock } from "../data/timeline";
import { AudioEngine, type AudioVolumes, type SoundEvent } from "../world/audio";
import {
  collectHardwareInfo,
  nextQualityChoice,
  resolveProfile,
  supportsWebGL2,
  type QualityChoice
} from "../world/quality";
import type { World } from "../world/world";
import {
  applyDocumentLanguage,
  bindVirtualJoystick,
  copyToClipboard,
  esc,
  focusOverlayLayer,
  hideContextOverlay,
  hideToast as clearToast,
  shareText,
  showContextOverlay,
  showToast,
  trapTabKey
} from "../../../_shared/narrative/ui";
import { createFinalReel, type FinalReelOutcome } from "./finalReel";
import { GamepadController, type GamepadInput } from "../game/gamepad";

// World (e Three) sono caricati lazy in ensureWorld: la schermata titolo
// non scarica il chunk 3D finché il giocatore non entra in partita.

type Screen = "title" | "intro" | "tutorial" | "game" | "ending";
type Overlay =
  | "journal"
  | "menu"
  | "help"
  | "endings"
  | "chapters"
  | "places"
  | "chapter"
  | "chapterComplete"
  | null;

/**
 * Fondale cinematografico renderizzato in Blender (public/art/backdrop-*.webp,
 * blender/render_backdrops.py). Se il file manca, il div è trasparente e resta
 * visibile ciò che sta sotto: nessuna immagine rotta.
 */
function titleBackdrop(kind: string): string {
  return `<div class="title-backdrop" style="background-image:url('${import.meta.env.BASE_URL}art/backdrop-${kind}.webp')" aria-hidden="true"></div>`;
}

/** Arte vettoriale di riserva (e atmosfera): fascio di luce, facciata, velluto. */
function titleArt(): string {
  return `<svg class="title-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="au-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#070d1b"/><stop offset=".55" stop-color="#152442"/><stop offset="1" stop-color="#2c2030"/>
      </linearGradient>
      <linearGradient id="au-beam" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffd58a" stop-opacity=".65"/><stop offset=".6" stop-color="#f2a94e" stop-opacity=".18"/><stop offset="1" stop-color="#f2a94e" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="au-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a2a30"/><stop offset="1" stop-color="#1b1520"/>
      </linearGradient>
      <radialGradient id="au-glow"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".95"/><stop offset="1" stop-color="#ffb45e" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1440" height="900" fill="url(#au-sky)"/>
    <g fill="#f4d9a0" opacity=".7">
      <circle cx="180" cy="120" r="2"/><circle cx="320" cy="210" r="1.5"/><circle cx="520" cy="90" r="2"/><circle cx="660" cy="180" r="1.4"/>
      <circle cx="90" cy="300" r="1.6"/><circle cx="440" cy="330" r="1.3"/><circle cx="760" cy="70" r="1.6"/>
    </g>
    <polygon points="1000,300 60,60 60,640" fill="url(#au-beam)"/>
    <g fill="#ffd58a" opacity=".55">
      <circle cx="860" cy="330" r="2"/><circle cx="720" cy="300" r="1.6"/><circle cx="560" cy="260" r="2"/><circle cx="610" cy="400" r="1.5"/>
      <circle cx="420" cy="230" r="1.7"/><circle cx="300" cy="360" r="1.4"/><circle cx="480" cy="470" r="1.5"/><circle cx="760" cy="420" r="1.3"/>
    </g>
    <g fill="#11101c" opacity=".85">
      <rect x="0" y="700" width="1440" height="200"/>
      <path d="M0 700 L0 660 L70 660 L70 620 L120 620 L120 670 L190 670 L190 650 L260 650 L260 690 L640 690 L640 630 L700 600 L760 630 L760 700 Z"/>
      <path d="M60 660 L60 600 L100 575 L140 600 L140 660 Z"/>
    </g>
    <g>
      <rect x="860" y="330" width="500" height="330" fill="url(#au-wall)" stroke="#5a3e3a" stroke-width="3"/>
      <rect x="860" y="300" width="500" height="52" fill="#241820" stroke="#c98f4a" stroke-width="2"/>
      <g fill="#ffd58a">
        <circle cx="880" cy="326" r="5"/><circle cx="940" cy="326" r="5"/><circle cx="1000" cy="326" r="5"/><circle cx="1060" cy="326" r="5"/>
        <circle cx="1120" cy="326" r="5"/><circle cx="1180" cy="326" r="5"/><circle cx="1240" cy="326" r="5"/><circle cx="1300" cy="326" r="5"/><circle cx="1340" cy="326" r="5"/>
      </g>
      <text x="1112" y="338" text-anchor="middle" font-family="Georgia, serif" font-size="36" letter-spacing="16" fill="#f6c979">AURORA</text>
      <rect x="960" y="352" width="44" height="44" fill="#1b1420" stroke="#c98f4a" stroke-width="2"/>
      <circle cx="982" cy="374" r="16" fill="url(#au-glow)"/>
      <circle cx="982" cy="374" r="5" fill="#ffe7b8"/>
      <polygon points="982,374 864,300 880,282" fill="#ffd58a" opacity=".28"/>
      <rect x="1060" y="470" width="150" height="190" fill="#1d1622" stroke="#6b4a3c" stroke-width="4"/>
      <rect x="1076" y="482" width="54" height="150" fill="#2a1f2c"/><rect x="1140" y="482" width="54" height="150" fill="#2a1f2c"/>
      <circle cx="1160" cy="560" r="4" fill="#e8b06a"/><circle cx="1110" cy="560" r="4" fill="#e8b06a"/>
      <rect x="1290" y="390" width="60" height="270" fill="#15101b"/>
      <text x="1320" y="520" font-family="Georgia, serif" font-size="20" fill="#d9a05a" transform="rotate(90 1320 520)" letter-spacing="4">CINEMA</text>
    </g>
    <g>
      <rect x="680" y="560" width="760" height="34" fill="#3a1620"/>
      <rect x="680" y="594" width="760" height="52" fill="#4a1a24"/>
      <rect x="680" y="646" width="760" height="52" fill="#3a141d"/>
      <rect x="680" y="698" width="760" height="52" fill="#2c1018"/>
      <g fill="#6a2632">
        <rect x="760" y="560" width="22" height="190" rx="8"/><rect x="860" y="560" width="22" height="190" rx="8"/>
        <rect x="960" y="560" width="22" height="190" rx="8"/><rect x="1060" y="560" width="22" height="190" rx="8"/>
        <rect x="1160" y="560" width="22" height="190" rx="8"/><rect x="1260" y="560" width="22" height="190" rx="8"/>
        <rect x="1360" y="560" width="22" height="190" rx="8"/>
      </g>
    </g>
    <g stroke="#f2b45e" stroke-width="2" fill="none" opacity=".4">
      <path d="M120 780 C 280 740 420 800 580 760"/>
      <path d="M40 830 C 220 790 380 850 560 810"/>
    </g>
    <g transform="rotate(-8 200 90)">
      <rect x="20" y="30" width="320" height="54" rx="4" fill="#2a1c18" opacity=".85"/>
      <g fill="#f2b45e" opacity=".55">
        <rect x="36" y="38" width="10" height="8"/><rect x="36" y="52" width="10" height="8"/><rect x="36" y="66" width="10" height="8"/>
        <rect x="56" y="38" width="10" height="8"/><rect x="56" y="52" width="10" height="8"/><rect x="56" y="66" width="10" height="8"/>
        <rect x="76" y="38" width="10" height="8"/><rect x="76" y="52" width="10" height="8"/><rect x="76" y="66" width="10" height="8"/>
        <rect x="96" y="38" width="10" height="8"/><rect x="96" y="52" width="10" height="8"/><rect x="96" y="66" width="10" height="8"/>
        <rect x="116" y="38" width="10" height="8"/><rect x="116" y="52" width="10" height="8"/><rect x="116" y="66" width="10" height="8"/>
        <rect x="136" y="38" width="10" height="8"/><rect x="136" y="52" width="10" height="8"/><rect x="136" y="66" width="10" height="8"/>
        <rect x="156" y="38" width="10" height="8"/><rect x="156" y="52" width="10" height="8"/><rect x="156" y="66" width="10" height="8"/>
        <rect x="176" y="38" width="10" height="8"/><rect x="176" y="52" width="10" height="8"/><rect x="176" y="66" width="10" height="8"/>
        <rect x="196" y="38" width="10" height="8"/><rect x="196" y="52" width="10" height="8"/><rect x="196" y="66" width="10" height="8"/>
        <rect x="216" y="38" width="10" height="8"/><rect x="216" y="52" width="10" height="8"/><rect x="216" y="66" width="10" height="8"/>
        <rect x="236" y="38" width="10" height="8"/><rect x="236" y="52" width="10" height="8"/><rect x="236" y="66" width="10" height="8"/>
        <rect x="256" y="38" width="10" height="8"/><rect x="256" y="52" width="10" height="8"/><rect x="256" y="66" width="10" height="8"/>
        <rect x="276" y="38" width="10" height="8"/><rect x="276" y="52" width="10" height="8"/><rect x="276" y="66" width="10" height="8"/>
        <rect x="296" y="38" width="10" height="8"/><rect x="296" y="52" width="10" height="8"/><rect x="296" y="66" width="10" height="8"/>
      </g>
    </g>
  </svg>`;
}

export class App {
  private readonly root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private readonly ui: HTMLElement;
  private readonly audio = new AudioEngine();
  private world: World | null = null;
  private state: StoryState | null = null;
  private lang: Lang = loadLang();
  private screen: Screen = "title";
  private overlay: Overlay = null;
  private nearby: Hotspot | null = null;
  private worldError = false;
  private lastTime = 0;
  private raf = 0;
  private soundOn = loadSound();
  private lastVoiceNode = "";
  private endings = loadEndings();
  private textSize = loadTextSize();
  private photoMode = false;
  private qualityChoice: QualityChoice = loadGraphics();
  private graphicsApplying = false;
  private contextLost = false;
  private contextOverlay: HTMLDivElement;
  private contextOverlayTimer = 0;
  private reelActive = false;
  private reelElement: HTMLElement | null = null;
  private bookMode = false;
  private flickerReduced = loadFlickerReduced();
  private firstHint = false;
  private previousFocus: HTMLElement | null = null;
  private volumes: AudioVolumes = loadAudioVolumes();
  private captions = loadCaptions();
  private autoAdvance = loadAutoAdvance();
  private autoTimer = 0;
  private captionTimer = 0;
  private captionEl: HTMLDivElement;
  private readonly gamepad = new GamepadController();
  private gamepadStickActive = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.root.innerHTML = `<canvas id="scene" class="scene" aria-label="Vignale di Sotto, 1968"></canvas><div id="ui" class="ui"></div><div id="toast" class="toast" role="status" aria-live="polite"></div><div id="sr-status" class="sr-only" role="status" aria-live="polite"></div><div id="caption" class="caption" role="status" aria-live="polite"></div><div id="gpu-overlay" class="context-overlay" hidden></div>`;
    this.canvas = this.root.querySelector<HTMLCanvasElement>("#scene")!;
    this.ui = this.root.querySelector<HTMLElement>("#ui")!;
    this.captionEl = this.root.querySelector<HTMLDivElement>("#caption")!;
    this.contextOverlay = this.root.querySelector<HTMLDivElement>("#gpu-overlay")!;
    this.audio.setVolumes(this.volumes);
    this.audio.setSoundListener((event) => this.onSoundEvent(event));
    this.ui.addEventListener("click", (event) => void this.onClick(event));
    this.ui.addEventListener("input", (event) => this.onInput(event));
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
    document.documentElement.dataset.auroraQualityChoice = this.qualityChoice;
    document.documentElement.dataset.auroraMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "reduced"
      : "full";
    document.documentElement.dataset.auroraFlicker = this.flickerReduced ? "reduced" : "full";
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
    this.clearAutoAdvance();
  };

  private onPageShow = (): void => {
    if (document.hidden) return;
    this.audio.resume();
    if (this.screen === "game" && this.state && this.world && !this.contextLost) {
      this.world.setInputEnabled(!this.overlay && !this.state.dialogue);
    }
    this.scheduleAutoAdvance();
  };

  private onWindowBlur = (): void => {
    this.world?.clearInput();
    this.releaseGamepadStick();
  };

  start(): void {
    this.renderTitle();
  }

  /** Tiene allineati lang del documento, dataset diagnostico e titolo localizzato. */
  private applyDocumentLanguage(): void {
    applyDocumentLanguage(this.lang, {
      datasetKey: "auroraLang",
      title: `${t(this.lang, "appName")} — ${t(this.lang, "appSubtitle")}`
    });
  }

  /** Slider del mixaggio audio nel menu: aggiorna volumi salvati e AudioEngine. */
  private onInput(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.dataset.volume) return;
    const key = input.dataset.volume as keyof AudioVolumes;
    if (!(key in this.volumes)) return;
    const raw = Number(input.value) / 100;
    if (!Number.isFinite(raw)) return;
    const value = Math.min(1, Math.max(0, raw));
    this.volumes = { ...this.volumes, [key]: value };
    saveAudioVolumes(this.volumes);
    this.audio.setVolumes(this.volumes);
    const label = `${Math.round(value * 100)}%`;
    input.setAttribute("aria-valuetext", label);
    const output = input.parentElement?.querySelector<HTMLOutputElement>("output");
    if (output) output.textContent = label;
    if (!this.audio.isStarted) void this.ensureAudio();
  }

  private volumeRow(key: keyof AudioVolumes, label: string): string {
    const value = Math.round(this.volumes[key] * 100);
    return `<label class="volume-row"><span>${esc(label)}</span><input type="range" min="0" max="100" step="5" value="${value}" data-volume="${key}" aria-label="${esc(label)}" aria-valuetext="${value}%"><output>${value}%</output></label>`;
  }

  /** Didascalie dei suoni: testo a schermo per tuoni, campana e ingressi nei rulli. */
  private caption(text: string, durationMs = 3800): void {
    if (!this.captions || !text) return;
    this.captionEl.textContent = text;
    this.captionEl.classList.add("show");
    window.clearTimeout(this.captionTimer);
    this.captionTimer = window.setTimeout(() => {
      this.captionEl.classList.remove("show");
      this.captionTimer = 0;
    }, durationMs);
  }

  private clearCaption(): void {
    window.clearTimeout(this.captionTimer);
    this.captionTimer = 0;
    this.captionEl.classList.remove("show");
    this.captionEl.textContent = "";
  }

  private chapterCaption(chapter: Chapter): string {
    switch (chapter.id) {
      case "cabina":
        return this.tt("captionChapterCabina");
      case "paese":
        return this.tt("captionChapterPaese");
      case "biglietto":
        return this.tt("captionChapterBiglietto");
      case "brucia":
        return this.tt("captionChapterBrucia");
      default:
        return this.tt("captionChapterLuce");
    }
  }

  private onSoundEvent(event: SoundEvent): void {
    if (event === "thunder") this.caption(this.tt("captionThunder"));
    else if (event === "bell") this.caption(this.tt("captionBell"));
  }

  /** Annuncia un cambio di scena o di finale agli screen reader. */
  private announce(message: string): void {
    const region = this.root.querySelector<HTMLElement>("#sr-status");
    if (region) region.textContent = message;
  }

  /** Ricorda il controllo che ha aperto un overlay per restituirgli il focus. */
  private captureFocus(): void {
    if (this.overlay) return;
    const active = document.activeElement;
    this.previousFocus = active instanceof HTMLElement && active !== document.body ? active : null;
  }

  private restoreFocus(): void {
    const target = this.previousFocus;
    this.previousFocus = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }

  /** Porta il focus sul dialogo aperto, così tastiera e screen reader restano nel contesto. */
  private focusOverlay(): void {
    focusOverlayLayer(this.ui);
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

  private setScreen(screen: Screen): void {
    this.screen = screen;
    this.root.dataset.screen = screen;
    this.root.classList.toggle("is-title", screen === "title" || screen === "intro" || screen === "tutorial");
    this.root.classList.toggle("is-ending", screen === "ending");
    this.canvas.classList.toggle("is-hidden", screen === "title" || screen === "intro" || screen === "tutorial");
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
    this.clearAutoAdvance();
    this.clearCaption();
    this.setScreen("title");
    this.stopLoop();
    const saved = loadState();
    const continueLabel = saved?.finalChoice ? this.tt("ending") : this.tt("continueStory");
    this.ui.innerHTML = `<div class="screen title-screen">
      ${titleArt()}
      ${titleBackdrop("paese")}
      <div class="title-shade"></div>
      <header class="title-top">
        <span class="seal">A</span>
        <span class="seal seal-two">35</span>
        <div class="title-actions">
          ${this.endings.length ? `<button class="chip-button" type="button" data-action="chapters" title="${esc(this.tt("reelsTitle"))}" aria-label="${esc(this.tt("reelsTitle"))}">▤ ${esc(this.tt("reelsGallery"))}</button>` : ""}
          ${this.endings.length ? `<button class="chip-button" type="button" data-action="endings" title="${esc(this.tt("endingsGallery"))}" aria-label="${esc(this.tt("endingsGallery"))}">◉ ${this.endings.length}/4</button>` : ""}
          <button class="chip-button" type="button" data-action="lang" title="${esc(this.tt("language"))}" aria-label="${esc(this.tt("language"))}">${this.lang === "it" ? "EN" : "IT"}</button>
          <button class="chip-button" type="button" data-action="sound" title="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}" aria-label="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}">${this.soundOn ? "♪" : "🔇"}</button>
          <button class="chip-button" type="button" data-action="about" title="${esc(this.tt("about"))}" aria-label="${esc(this.tt("about"))}">?</button>
        </div>
      </header>
      <div class="title-copy">
        <p class="eyebrow">${esc(this.tt("titleEyebrow"))}</p>
        <h1>${esc(this.tt("appName"))}</h1>
        <h2>${esc(this.tt("appSubtitle"))}</h2>
        <p class="title-lead">${esc(this.tt("introBody"))}</p>
        <div class="title-button-row">
          <button class="button button-primary" type="button" data-action="new-game">${esc(this.tt("newGame"))} <span>→</span></button>
          ${saved ? `<button class="button button-ghost" type="button" data-action="continue">${esc(continueLabel)}</button>` : ""}
        </div>
        <p class="title-meta">${esc(this.tt("controlsDesktop"))}</p>
      </div>
      <div class="title-foot">
        <span>${esc(this.tt("creditsFoot"))}</span>
        <span>${esc(this.tt("offline"))} · ${esc(this.tt("install"))}</span>
      </div>
      ${this.overlay === "help" || this.overlay === "endings" || this.overlay === "chapters" ? this.overlayHtml() : ""}
    </div>`;
    if (this.overlay === "help" || this.overlay === "endings" || this.overlay === "chapters") this.focusOverlay();
  }

  private renderIntro(): void {
    this.clearAutoAdvance();
    this.setScreen("intro");
    this.stopLoop();
    this.ui.innerHTML = `<div class="screen title-screen">
      ${titleArt()}${titleBackdrop("cabina")}<div class="title-shade"></div>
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
    this.clearAutoAdvance();
    this.setScreen("tutorial");
    this.stopLoop();
    this.ui.innerHTML = `<div class="screen title-screen">
      ${titleArt()}${titleBackdrop("brucia")}<div class="title-shade"></div>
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
    showContextOverlay(this.contextOverlay, kind, {
      busyTitle: this.tt("gpuBusyTitle"),
      busyBody: this.tt("gpuBusyBody"),
      missingTitle: this.tt("webglMissingTitle"),
      missing: this.tt("webglMissing"),
      reloadHint: this.tt("gpuReloadHint"),
      reload: this.tt("reload")
    });
  }

  private hideGpuOverlay(): void {
    hideContextOverlay(this.contextOverlay);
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
        alreadyReloaded = sessionStorage.getItem("aurora.ctx.reload") === "1";
        if (!alreadyReloaded) sessionStorage.setItem("aurora.ctx.reload", "1");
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
      sessionStorage.removeItem("aurora.ctx.reload");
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
    const detected = document.documentElement.dataset.auroraQuality;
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

  /** Cambio grafica a partita in corso: nuovo contesto WebGL sul rullo
   *  corrente, stato narrativo e overlay invariati. */
  private async applyQualityChange(): Promise<void> {
    if (this.graphicsApplying) return;
    this.graphicsApplying = true;
    try {
      if (this.world) {
        this.world.dispose();
        this.world = null;
        // Nuovo canvas: il contesto WebGL nasce con i nuovi attributi (es. MSAA).
        const fresh = document.createElement("canvas");
        fresh.id = "scene";
        fresh.className = this.canvas.className;
        fresh.setAttribute("aria-label", "Vignale di Sotto, 1968");
        this.canvas.replaceWith(fresh);
        this.canvas = fresh;
      }
      if (this.state && this.screen === "game") {
        if (!(await this.ensureWorld())) return;
        this.loadWorld();
        (this.world as World | null)?.setInputEnabled(!this.overlay && !this.state.dialogue);
      }
      this.renderCurrent();
      this.toast(`${this.tt("graphics")}: ${this.graphicsLabel()}`);
    } finally {
      this.graphicsApplying = false;
    }
  }

  private async ensureWorld(): Promise<boolean> {
    if (this.world) return true;
    if (this.worldError) return false;
    if (!supportsWebGL2()) {
      this.hideToast();
      this.showGpuOverlay("unsupported");
      return false;
    }
    try {
      const { World } = await import("../world/world");
      const profile = resolveProfile(this.qualityChoice, collectHardwareInfo());
      document.documentElement.dataset.auroraQualityChoice = this.qualityChoice;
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
      this.world.setCalmLights(this.flickerReduced);
      return true;
    } catch (error) {
      console.error(error);
      this.worldError = true;
      return false;
    }
  }

  private async enterGame(showChapterCard: boolean): Promise<void> {
    if (!this.state) this.state = initialState();
    // Senza WebGL 2 (o se il giocatore ha scelto la modalità lettura) si entra
    // nel libro 2D: stessa storia, stessi salvataggi, nessun canvas 3D.
    if (this.bookMode || !supportsWebGL2()) {
      this.enterBookMode(showChapterCard);
      return;
    }
    // Stato di caricamento visibile finché chunk 3D e kit non sono pronti;
    // se il kit non arriva in tempo si entra col procedurale e la scelta
    // resta fissata per la sessione (niente pop-in a metà partita).
    const toastEl = this.root.querySelector<HTMLElement>("#toast");
    if (toastEl) {
      clearToast(this.root);
      toastEl.textContent = this.tt("loadingWorld");
      toastEl.classList.add("show");
    }
    const kit = await import("../world/kit");
    const kitOk = await kit.preloadKit(12000);
    if (!kitOk) kit.lockKitFallback();
    this.hideToast();
    if (!(await this.ensureWorld())) {
      this.enterBookMode(showChapterCard);
      return;
    }
    this.setScreen("game");
    this.overlay = showChapterCard ? "chapter" : null;
    this.loadWorld();
    this.renderGame();
    this.startLoop();
    void this.ensureAudio();
  }

  /** Modalità lettura 2D: luoghi, dialoghi, scelte e riavvolgimento senza 3D. */
  private enterBookMode(showChapterCard: boolean, announceMode = true): void {
    this.bookMode = true;
    this.photoMode = false;
    this.root.dataset.book = "on";
    this.hideGpuOverlay();
    this.stopLoop();
    this.world?.setInputEnabled(false);
    this.setScreen("game");
    this.overlay = showChapterCard ? "chapter" : null;
    if (this.state) {
      const chapter = currentChapter(this.state);
      this.audio.enterChapter(chapter.id, chapter.weather);
      this.announce(`${interpolate(this.tt("chapterOf"), { n: chapter.number })}: ${chapter.title[this.lang]}`);
      this.caption(this.chapterCaption(chapter));
    }
    this.renderGame();
    void this.ensureAudio();
    if (announceMode) this.toast(this.tt("bookModeToast"));
  }

  private loadWorld(): void {
    if (!this.state) return;
    if (this.overlay === "chapterComplete") return;
    const chapter = currentChapter(this.state);
    this.announce(`${interpolate(this.tt("chapterOf"), { n: chapter.number })}: ${chapter.title[this.lang]}`);
    this.caption(this.chapterCaption(chapter));
    if (this.bookMode || !this.world) {
      this.audio.enterChapter(chapter.id, chapter.weather);
      return;
    }
    this.world.loadChapter(chapter, availableHotspots(this.state, chapter));
    this.world.setInputEnabled(!this.overlay && !this.state.dialogue);
    if (this.state.dialogue) {
      const node = activeNode(this.state);
      this.world.focusDialogue(node && node.speaker !== "ada" && node.speaker !== "narrator" ? node.speaker : null);
    } else {
      this.world.clearDialogueFocus();
    }
    this.audio.enterChapter(chapter.id, chapter.weather);
  }

  /** Photo mode: UI nascosta, camera libera, cartolina scaricabile. */
  private togglePhotoMode(enabled: boolean): void {
    if (this.bookMode) return;
    this.photoMode = enabled;
    this.world?.setPhotoMode(enabled);
    this.renderGame();
  }

  private capturePhoto(): void {
    const url = this.world?.captureFrame();
    if (!url) return;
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
      ctx.strokeStyle = "rgba(244,230,200,0.9)";
      ctx.lineWidth = 10;
      ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
      ctx.fillStyle = "rgba(8,12,22,0.6)";
      ctx.fillRect(18, canvas.height - 120, canvas.width - 36, 102);
      ctx.fillStyle = "#f4e6c8";
      ctx.font = "italic 34px Georgia, serif";
      ctx.fillText(
        `${this.tt("appName")} · ${chapter ? chapter.title[this.lang] : ""} · Vignale di Sotto 1968`,
        48,
        canvas.height - 60
      );
      ctx.fillStyle = "#b83a34";
      ctx.beginPath();
      ctx.arc(canvas.width - 90, canvas.height - 70, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f4e6c8";
      ctx.font = "bold 40px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("A", canvas.width - 90, canvas.height - 72);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `aurora-${chapter?.id ?? "vignale"}-${Date.now()}.png`;
      link.click();
      this.toast(this.tt("photoSaved"));
    };
    image.src = url;
  }

  private factsLabel(count: number): string {
    return interpolate(this.tt(count === 1 ? "factsCountOne" : "factsCount"), { n: count });
  }

  /** Striscia di pellicola in HUD: fotogrammi chiave e giunte sempre visibili. */
  private filmHudHtml(staticLayout = false): string {
    if (!this.state) return "";
    const keyFrames = AURORA_FACTS.filter((fact) => this.state!.facts.includes(fact)).length;
    const alliances = AURORA_FLAGS.filter((flag) => this.state!.flags.includes(flag)).length;
    const splices = this.state.rewinds;
    const torn = splices > AURORA_MAX_GIUNTE;
    const cells = AURORA_FACTS.map((_, index) => {
      const filled = index < keyFrames;
      const spliced = index < Math.min(splices, AURORA_FACTS.length);
      return `<span class="film-cell${filled ? " is-filled" : ""}${spliced ? " is-spliced" : ""}"></span>`;
    }).join("");
    const label = interpolate(this.tt("filmStripLabel"), { frames: keyFrames, alliances, splices });
    return `<div class="film-hud${torn ? " is-torn" : ""}${staticLayout ? " is-static" : ""}" role="img" aria-label="${esc(label)}" title="${esc(`${this.tt("filmStripTitle")} · ${label}`)}">
      <span class="film-hud-tag">${esc(this.tt("filmStripTitle"))}</span>
      <div class="film-cells" aria-hidden="true">${cells}</div>
    </div>`;
  }

  private firstHintHtml(book: boolean): string {
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const text = book
      ? this.tt("firstTimeHintBook")
      : coarse
        ? this.tt("firstTimeHintMobile")
        : this.tt("firstTimeHint");
    return `<div class="first-hint" role="note"><p>${esc(text)}</p><button class="button button-ghost button-small" type="button" data-action="dismiss-hint">${esc(this.tt("gotIt"))}</button></div>`;
  }

  private placeCardHtml(hotspot: Hotspot): string {
    const kind = hotspot.kind === "sit" ? this.tt("sit") : hotspot.kind === "look" ? this.tt("inspect") : this.tt("interact");
    const icon = hotspot.kind === "sit" ? "◌" : hotspot.kind === "look" ? "◎" : "✦";
    const action = hotspot.dialogueId ? `data-action="hotspot-go" data-dialogue="${esc(hotspot.dialogueId)}"` : "disabled";
    return `<button class="place-card" type="button" ${action}>
      <span class="place-icon" aria-hidden="true">${icon}</span>
      <span class="place-body"><small>${esc(kind)}</small><b>${esc(hotspot.label[this.lang])}</b><span>${esc(hotspot.hint[this.lang])}</span></span>
    </button>`;
  }

  private placesGridHtml(): string {
    if (!this.state) return "";
    const chapter = currentChapter(this.state);
    return availableHotspots(this.state, chapter)
      .map((hotspot) => this.placeCardHtml(hotspot))
      .join("");
  }

  private placesHtml(): string {
    if (!this.state) return "";
    const chapter = currentChapter(this.state);
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="places-title" tabindex="-1">
      <div class="modal places-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(chapter.title[this.lang])}</p><h2 id="places-title">${esc(this.tt("placesTitle"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <p class="modal-lead">${esc(this.tt("placesIntro"))}</p>
        <div class="place-grid">${this.placesGridHtml()}</div>
      </div>
    </div>`;
  }

  /** Modalità lettura: la stessa storia senza mondo 3D, con elenco di luoghi. */
  private renderBook(): void {
    if (!this.state) return;
    this.setScreen("game");
    const chapter = currentChapter(this.state);
    const dialogue = activeDialogue(this.state);
    const node = activeNode(this.state);
    const hasDialogue = Boolean(this.state.dialogue && dialogue && node);
    if (hasDialogue && node && node.id !== this.lastVoiceNode) {
      this.lastVoiceNode = node.id;
      this.audio.voice(node.speaker);
    }
    this.ui.innerHTML = `<div class="book-screen${hasDialogue ? " is-dialogue" : ""}">
      <div class="book-bg" aria-hidden="true"><div class="title-backdrop" style="background-image:url('${import.meta.env.BASE_URL}art/backdrop-${chapter.id}.webp')"></div><div class="title-shade"></div></div>
      <header class="book-top">
        <div class="chapter-badge">
          <small>${esc(`${interpolate(this.tt("chapterOf"), { n: chapter.number })} · ${chapterClock(chapter.id)}`)}</small>
          <b>${esc(chapter.title[this.lang])}</b>
          <span>${esc(chapter.location[this.lang])}</span>
        </div>
        <div class="hud-actions">
          <button class="icon-button" type="button" data-action="journal" title="${esc(this.tt("journal"))}" aria-label="${esc(this.tt("journal"))}">${this.tt("journal")}</button>
          <button class="icon-button" type="button" data-action="sound" title="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}" aria-label="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}">${this.soundOn ? "♪" : "🔇"}</button>
          <button class="icon-button" type="button" data-action="lang" title="${esc(this.tt("language"))}" aria-label="${esc(this.tt("language"))}">${this.lang === "it" ? "EN" : "IT"}</button>
          <button class="icon-button" type="button" data-action="menu" title="${esc(this.tt("settings"))}" aria-label="${esc(this.tt("settings"))}">☰</button>
        </div>
      </header>
      <main class="book-main">
        <section class="book-hero">
          <p class="eyebrow">${esc(this.tt("bookMode"))} · ${esc(interpolate(this.tt("chapterOf"), { n: chapter.number }))}</p>
          <h1>${esc(chapter.title[this.lang])}</h1>
          <h2>${esc(chapter.subtitle[this.lang])}</h2>
          <p class="book-objective"><b>${esc(this.tt("objective"))}</b> ${esc(chapter.objective[this.lang])}</p>
          ${this.filmHudHtml(true)}
        </section>
        <section class="book-places" aria-label="${esc(this.tt("placesTitle"))}">
          <h3 class="section-label">${esc(this.tt("placesTitle"))}</h3>
          <div class="place-grid">${this.placesGridHtml()}</div>
          <p class="book-hint">${esc(this.tt("bookHint"))}</p>
        </section>
      </main>
      ${this.firstHint && !hasDialogue ? this.firstHintHtml(true) : ""}
      ${hasDialogue ? this.dialogueHtml() : ""}
      ${this.overlay ? this.overlayHtml() : ""}
    </div>`;
    if (this.overlay) this.focusOverlay();
    this.scheduleAutoAdvance();
  }

  private renderGame(): void {
    if (!this.state) return;
    if (this.bookMode) {
      this.renderBook();
      return;
    }
    this.setScreen("game");
    if (this.photoMode) {
      this.clearAutoAdvance();
      this.ui.innerHTML = `<div class="photo-bar" role="toolbar" aria-label="${esc(this.tt("photo"))}">
        <button class="button button-primary" data-action="photo-shot" type="button">${esc(this.tt("photoShot"))}</button>
        <button class="button button-ghost" data-action="photo-exit" type="button">${esc(this.tt("photoExit"))}</button>
        <span class="photo-hint">${esc(this.tt("photoHint"))}</span>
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
          <small>${esc(`${interpolate(this.tt("chapterOf"), { n: chapter.number })} · ${chapterClock(chapter.id)}`)}</small>
          <b>${esc(chapter.title[this.lang])}</b>
          <span>${esc(chapter.location[this.lang])}</span>
        </div>
        <div class="hud-actions">
          <button class="icon-button" type="button" data-action="photo" title="${esc(this.tt("photo"))}" aria-label="${esc(this.tt("photo"))}">📷</button>
          <button class="icon-button" type="button" data-action="places" title="${esc(this.tt("places"))}" aria-label="${esc(this.tt("places"))}">✦</button>
          <button class="icon-button" type="button" data-action="journal" title="${esc(this.tt("journal"))}" aria-label="${esc(this.tt("journal"))}">${this.tt("journal")}</button>
          <button class="icon-button" type="button" data-action="sound" title="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}" aria-label="${esc(this.soundOn ? this.tt("soundOn") : this.tt("soundOff"))}">${this.soundOn ? "♪" : "🔇"}</button>
          <button class="icon-button" type="button" data-action="lang" title="${esc(this.tt("language"))}" aria-label="${esc(this.tt("language"))}">${this.lang === "it" ? "EN" : "IT"}</button>
          <button class="icon-button" type="button" data-action="menu" title="${esc(this.tt("settings"))}" aria-label="${esc(this.tt("settings"))}">☰</button>
        </div>
      </div>
      ${this.filmHudHtml()}
      <div class="objective"><span>${esc(this.tt("objective"))}</span><p>${esc(chapter.objective[this.lang])}</p></div>
      <div class="hud-bottom">
        <div class="joystick" id="joystick" aria-label="${esc(this.tt("controls"))}"><div class="joystick-knob" id="joystick-knob"></div></div>
        <div class="action-cluster">
          <div class="prompt" id="prompt"></div>
          <button class="action-button" id="interact-button" type="button" data-action="interact" ${canInteract ? "" : "disabled"}>E · ${esc(this.tt("interact"))}</button>
          ${this.state.lastDialogue && !hasDialogue && !this.overlay ? `<button class="rewind-button" type="button" data-action="rewind-last">↺ ${esc(this.tt("rewind"))} <small>+1 ${esc(this.tt("giunte"))}</small></button>` : ""}
        </div>
      </div>
      ${this.firstHint && !hasDialogue && !this.overlay ? this.firstHintHtml(false) : ""}
      ${hasDialogue ? this.dialogueHtml() : ""}
      ${this.overlay ? this.overlayHtml() : ""}
    </div>`;
    this.bindJoystick();
    this.updatePrompt();
    if (this.overlay) this.focusOverlay();
    this.scheduleAutoAdvance();
  }

  private dialogueHtml(): string | null {
    if (!this.state?.dialogue) return null;
    const node = activeNode(this.state);
    const dialogue = activeDialogue(this.state);
    if (!node || !dialogue) return null;
    const character = CHARACTERS[node.speaker] ?? CHARACTERS.narrator;
    const speakerName = node.speaker === "ada" ? this.tt("speakerYou") : node.speaker === "narrator" ? this.tt("narrator") : character.name[this.lang];
    const role = node.speaker === "narrator" || node.speaker === "ada" ? "" : character.role[this.lang];
    const choices = visibleChoices(this.state);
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
    return `<div class="dialogue-layer">
      <div class="dialogue-box" role="group" aria-live="polite">
        <div class="dialogue-head">
          <span class="speaker">${esc(speakerName)}</span>
          ${role ? `<span class="speaker-role">${esc(role)}</span>` : ""}
          <span class="dialogue-progress">${esc(this.factsLabel(this.state.facts.length))}${this.state.rewinds > 0 ? ` · ${esc(this.tt("giunte"))} ${this.state.rewinds}` : ""}</span>
        </div>
        <p class="dialogue-text">${esc(node.text[this.lang])}</p>
        ${node.rewindHint ? `<p class="rewind-hint">${esc(node.rewindHint[this.lang])}</p>` : ""}
        ${choicesHtml}
        <div class="dialogue-footer">
          <button class="rewind-button" data-action="rewind" type="button">↺ ${esc(this.tt("rewind"))} <small>+1 ${esc(this.tt("giunte"))}</small> <kbd>R</kbd></button>
          ${choices.length ? "" : `<button class="button button-small" data-action="advance" type="button">${esc(this.tt("continueDialogue"))} <span>→</span></button>`}
        </div>
        ${this.state.rewinds > 0 ? `<p class="rewind-count">${esc(this.tt("rewindUsed").replace("{n}", String(this.state.rewinds)))}</p>` : ""}
      </div>
    </div>`;
  }

  private overlayHtml(): string {
    if (this.overlay === "chapter" || this.overlay === "chapterComplete") return this.chapterOverlayHtml();
    if (this.overlay === "journal") return this.journalHtml();
    if (this.overlay === "menu") return this.menuHtml();
    if (this.overlay === "help") return this.helpHtml();
    if (this.overlay === "endings") return this.endingsHtml();
    if (this.overlay === "chapters") return this.chaptersHtml();
    if (this.overlay === "places") return this.placesHtml();
    return "";
  }

  /** Selezione dei rulli, sbloccata dopo il primo finale. */
  private chaptersHtml(): string {
    const cards = CHAPTERS.map(
      (chapter) => `<article class="reel-card">
        <div class="reel-card-number">${String(chapter.number).padStart(2, "0")}</div>
        <div class="reel-card-body">
          <h3>${esc(chapter.title[this.lang])}</h3>
          <p>${esc(chapter.subtitle[this.lang])}</p>
          <small>${esc(chapter.location[this.lang])}</small>
        </div>
        <button class="button button-ghost button-small" type="button" data-action="start-chapter" data-chapter="${chapter.number}">${esc(interpolate(this.tt("reelPlay"), { n: chapter.number }))}</button>
      </article>`
    ).join("");
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="reels-title" tabindex="-1">
      <div class="modal chapters-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(this.tt("chapter"))}</p><h2 id="reels-title">${esc(this.tt("reelsTitle"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <p class="modal-lead">${esc(this.tt("reelsIntro"))}</p>
        <div class="reel-cards">${cards}</div>
        <p class="modal-note">${esc(this.tt("reelsNote"))}</p>
        <button class="button button-primary" type="button" data-action="close-overlay">${esc(this.tt("gotIt"))}</button>
      </div>
    </div>`;
  }

  /** Galleria dei finali: fotogrammi sbloccati in locale, gli altri restano segreti. */
  private endingsHtml(): string {
    const cards = Object.values(ENDINGS)
      .map((ending) => {
        const unlocked = this.endings.includes(ending.id);
        return unlocked
          ? `<article class="ending-stamp is-unlocked"><span class="stamp-seal">A</span><h3>${esc(ending.title[this.lang])}</h3><p class="stamp-kicker">${esc(ending.kicker[this.lang])}</p></article>`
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
    const rewindHtml =
      complete && canRewind(this.state)
        ? `<button class="button button-ghost rewind-overlay" type="button" data-action="rewind-overlay">${esc(interpolate(this.tt("rewindOverlay"), { n: this.state.rewinds + 1 }))}</button>
           <p class="chapter-rewind-hint">${esc(this.tt("rewindOverlayHint"))}</p>`
        : "";
    return `<div class="chapter-overlay" role="dialog" aria-modal="true" aria-labelledby="chapter-card-title" tabindex="-1">
      ${titleBackdrop(chapter.id)}
      <div class="title-shade"></div>
      <div class="chapter-card">
        <p class="eyebrow">${complete ? esc(this.tt("chapterComplete")) : esc(this.tt("newChapter"))}</p>
        <div class="chapter-number">${String(chapter.number).padStart(2, "0")}</div>
        <h2 id="chapter-card-title">${esc(chapter.title[this.lang])}</h2>
        <h3>${esc(chapter.subtitle[this.lang])}</h3>
        <p>${esc(complete ? this.tt("chapterCompleteBody") : chapter.objective[this.lang])}</p>
        <p class="chapter-location">${esc(chapter.location[this.lang])}</p>
        <div class="chapter-actions">
          <button class="button button-primary" type="button" data-action="${complete ? "next-chapter" : "begin-chapter"}">${esc(complete ? this.tt("chapterCompleteCta") : this.tt("start"))} <span>→</span></button>
          ${rewindHtml}
        </div>
      </div>
    </div>`;
  }

  private journalHtml(): string {
    if (!this.state) return "";
    const entries = activeJournal(this.state);
    const factEntries = JOURNAL.filter((entry) => entry.id !== "j-final");
    const missing = missingJournal(this.state);
    const collected = factEntries.length - missing.length;
    // La pellicola dei fotogrammi: ogni ricordo è un fotogramma con le sue perforazioni.
    const factsHtml = entries.length
      ? `<div class="film-strip">
          ${entries
            .map(
              (entry, index) => `<article class="film-frame">
                <span class="frame-number">${String(index + 1).padStart(2, "0")}</span>
                <div class="frame-body">
                  <h3>${esc(entry.title[this.lang])}</h3>
                  <p>${esc(entry.body[this.lang])}</p>
                </div>
              </article>`
            )
            .join("")}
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
    const ready = auroraReady(this.state);
    const torn = this.state.rewinds > AURORA_MAX_GIUNTE;
    const keyFrames = AURORA_FACTS.filter((fact) => this.state!.facts.includes(fact)).length;
    const alliances = AURORA_FLAGS.filter((flag) => this.state!.flags.includes(flag)).length;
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
        <div class="reel-meter ${ready ? "is-ready" : ""}${torn ? " is-torn" : ""}">
          <div class="reel-meter-row">
            <span>${esc(this.tt("factsTitle"))} <b>${keyFrames}/${AURORA_FACTS.length}</b></span>
            <span>${esc(this.tt("alliances"))} <b>${alliances}/${AURORA_FLAGS.length}</b></span>
            <span>${esc(this.tt("rewindsUsed"))} <b>${this.state.rewinds}/${AURORA_MAX_GIUNTE}</b></span>
          </div>
          <div class="reel-meter-track"><span style="width:${Math.min(100, Math.round((keyFrames / AURORA_FACTS.length + alliances / AURORA_FLAGS.length + Math.max(0, 1 - this.state.rewinds / (AURORA_MAX_GIUNTE + 1))) / 3 * 100))}%"></span></div>
          ${torn ? `<p class="reel-meter-warn">${esc(this.tt("reelMeterTorn"))}</p>` : ""}
        </div>
        <div class="journal-progress">
          <div class="journal-progress-head"><span>${esc(this.tt("journalCollected"))} <b>${collected}/${factEntries.length}</b></span></div>
          <div class="journal-progress-track"><span style="width:${Math.round((collected / factEntries.length) * 100)}%"></span></div>
          <p class="journal-missing">${missing.length ? `${esc(this.tt("journalMissing"))}: ${missing.map((entry) => esc(entry.title[this.lang])).join(" · ")}` : esc(this.tt("journalComplete"))}</p>
        </div>
        <div class="journal-columns">
          <section><h3 class="section-label">${esc(this.tt("facts"))}</h3>${factsHtml}</section>
          <section><h3 class="section-label">${esc(this.tt("characters"))}</h3><div class="cast-list">${cast}</div></section>
        </div>
        <p class="modal-note">${esc(this.tt("factsHint"))}</p>
      </div>
    </div>`;
  }

  private menuHtml(): string {
    if (!this.state) return "";
    const modeItem = this.bookMode
      ? supportsWebGL2()
        ? `<button class="menu-item" data-action="world-mode"><b>${esc(this.tt("worldMode"))}</b><small>${esc(this.tt("worldModeHint"))}</small></button>`
        : ""
      : `<button class="menu-item" data-action="book-mode"><b>${esc(this.tt("bookMode"))}</b><small>${esc(this.tt("bookModeHint"))}</small></button>`;
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="menu-title" tabindex="-1">
      <div class="modal menu-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(this.tt("settings"))}</p><h2 id="menu-title">${esc(this.tt("appName"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <div class="menu-grid">
          <button class="menu-item" data-action="close-overlay"><b>${esc(this.tt("continue"))}</b><small>${esc(this.tt("objective"))}</small></button>
          <button class="menu-item" data-action="journal"><b>${esc(this.tt("journal"))}</b><small>${esc(this.tt("facts"))}: ${this.state.facts.length} · ${esc(this.tt("giunte"))}: ${this.state.rewinds}</small></button>
          <button class="menu-item" data-action="sound"><b>${this.soundOn ? esc(this.tt("soundOn")) : esc(this.tt("soundOff"))}</b><small>${esc(this.tt("audioHint"))}</small></button>
          <button class="menu-item" data-action="lang"><b>${this.lang === "it" ? "English" : "Italiano"}</b><small>${esc(this.tt("language"))}</small></button>
          ${modeItem}
          <button class="menu-item" data-action="text-size"><b>Aa ${esc(this.tt("textSize"))}</b><small>${this.textSize === "large" ? esc(this.tt("textLarge")) : esc(this.tt("textNormal"))}</small></button>
          <button class="menu-item" data-action="flicker"><b>${esc(this.tt("flickerReduce"))}: ${this.flickerReduced ? esc(this.tt("on")) : esc(this.tt("off"))}</b><small>${esc(this.tt("flickerHint"))}</small></button>
          <button class="menu-item" data-action="captions"><b>${esc(this.tt("captions"))}: ${this.captions ? esc(this.tt("on")) : esc(this.tt("off"))}</b><small>${esc(this.tt("captionsHint"))}</small></button>
          <button class="menu-item" data-action="auto-advance"><b>${esc(this.tt("autoAdvance"))}: ${this.autoAdvance ? esc(this.tt("on")) : esc(this.tt("off"))}</b><small>${esc(this.tt("autoAdvanceHint"))}</small></button>
          <button class="menu-item" data-action="graphics"><b>${esc(this.tt("graphics"))}: ${esc(this.graphicsLabel())}</b><small>${esc(this.tt("graphicsHint"))}</small></button>
          <button class="menu-item" data-action="help"><b>${esc(this.tt("help"))}</b><small>${esc(this.tt("controls"))}</small></button>
          <button class="menu-item" data-action="restart"><b>${esc(this.tt("restart"))}</b><small>${esc(this.tt("restartConfirm"))}</small></button>
          <button class="menu-item danger" data-action="to-title"><b>${esc(this.tt("toTitle"))}</b><small>${esc(this.tt("quitConfirm"))}</small></button>
        </div>
        <div class="audio-mix" role="group" aria-label="${esc(this.tt("audioMix"))}">
          <p class="audio-mix-title">${esc(this.tt("audioMix"))}</p>
          ${this.volumeRow("master", this.tt("volumeMaster"))}
          ${this.volumeRow("music", this.tt("volumeMusic"))}
          ${this.volumeRow("ambience", this.tt("volumeAmbience"))}
          ${this.volumeRow("sfx", this.tt("volumeSfx"))}
        </div>
        <p class="modal-note">${esc(this.tt("credits"))}<br>${esc(this.tt("creditsBody"))}</p>
      </div>
    </div>`;
  }

  private helpHtml(): string {
    return `<div class="modal-layer" role="dialog" aria-modal="true" aria-labelledby="help-title" tabindex="-1">
      <div class="modal help-modal">
        <header class="modal-head"><div><p class="eyebrow">${esc(this.tt("help"))}</p><h2 id="help-title">${esc(this.tt("controls"))}</h2></div><button class="icon-button" type="button" data-action="close-overlay" aria-label="${esc(this.tt("close"))}">✕</button></header>
        <p>${esc(this.tt("helpBody"))}</p>
        <div class="help-row"><kbd>WASD</kbd><span>${esc(this.tt("controlsDesktop"))}</span></div>
        <div class="help-row"><kbd>E</kbd><span>${esc(this.tt("interact"))}</span></div>
        <div class="help-row"><kbd>R</kbd><span>${esc(this.tt("rewindTutorialBody"))}</span></div>
        <div class="help-row"><kbd>J</kbd><span>${esc(this.tt("journal"))}</span></div>
        <div class="help-row"><kbd>Pad</kbd><span>${esc(this.tt("controlsGamepad"))}</span></div>
        <button class="button button-primary" type="button" data-action="close-overlay">${esc(this.tt("gotIt"))}</button>
      </div>
    </div>`;
  }

  private renderEnding(): void {
    this.clearAutoAdvance();
    this.clearCaption();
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
    const backdrop = ending.id === "aurora" ? "luce" : ending.id === "bruciato" ? "brucia" : ending.id === "copia" ? "paese" : "cabina";
    const epilogue = endingEpilogue(this.state, ending);
    this.announce(`${this.tt("ending")}: ${ending.title[this.lang]}`);
    this.previousFocus = null;
    this.setScreen("ending");
    this.ui.innerHTML = `<div class="ending-screen ending-${ending.id}">
      ${titleArt()}${titleBackdrop(backdrop)}<div class="title-shade"></div>
      <div class="ending-card">
        <p class="eyebrow">${esc(this.tt("ending"))} · ${esc(this.tt("finalEnding"))}</p>
        <h1>${esc(ending.title[this.lang])}</h1>
        <h2>${esc(ending.kicker[this.lang])}</h2>
        <p class="ending-body">${esc(ending.body[this.lang])}</p>
        <div class="epilogue">
          <h3>${esc(this.tt("epilogue"))}</h3>
          ${epilogue.map((line) => `<p>${esc(line[this.lang])}</p>`).join("")}
        </div>
        <p class="ending-stats">${esc(interpolate(this.tt("endingStats"), { facts: this.state.facts.length, rewinds: this.state.rewinds }))}</p>
        <div class="ending-actions">
          <button class="button button-primary" data-action="share">${esc(this.tt("share"))} <span>↗</span></button>
          <button class="button button-ghost" data-action="download">${esc(this.tt("download"))}</button>
          <button class="button button-ghost" data-action="copy">${esc(this.tt("copy"))}</button>
          <button class="button button-ghost" data-action="chapters">${esc(this.tt("reelsGallery"))}</button>
          <button class="button button-ghost" data-action="replay">${esc(this.tt("playAgain"))}</button>
        </div>
        <p class="ending-note">${esc(this.tt("restartHint"))} · ${esc(this.tt("disclaimer"))}</p>
      </div>
    </div>`;
  }

  /** Proietta la pellicola rossa prima del finale (Aurora o Quadro bruciato). */
  private playFinalReel(outcome: FinalReelOutcome): void {
    if (this.reelActive) return;
    this.clearAutoAdvance();
    this.reelActive = true;
    this.hideToast();
    const el = createFinalReel({
      outcome,
      lang: this.lang,
      reducedMotion:
        (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false) || this.flickerReduced,
      onCue: (cue, index) => {
        if (cue === "start") {
          this.audio.lullaby(0.045);
        } else if (cue === "frame") {
          if (outcome === "aurora" && index === 2) this.audio.lullaby(0.05);
          if (outcome === "bruciato" && index === 1) this.audio.lullaby(0.032);
        } else if (cue === "burn") {
          this.audio.burn();
        } else if (cue === "end") {
          this.audio.chapter();
        }
      },
      onFinish: () => {
        this.reelActive = false;
        this.reelElement?.remove();
        this.reelElement = null;
        this.renderEnding();
      }
    });
    this.reelElement = el;
    this.root.appendChild(el);
    el.focus({ preventScroll: true });
  }

  /* --------------------------------------------------------- dialogue */

  private openDialogue(id: string): void {
    if (!this.state || this.state.dialogue) return;
    this.hideToast();
    this.overlay = null;
    try {
      const before = [...this.state.facts];
      this.state = startDialogue(this.state, id);
      this.save();
      this.notifyFacts(before);
      this.world?.setInputEnabled(false);
      const node = activeNode(this.state);
      this.world?.focusDialogue(node && node.speaker !== "ada" && node.speaker !== "narrator" ? node.speaker : null);
      this.audio.interact();
      this.renderGame();
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  private advance(): void {
    if (!this.state) return;
    try {
      const before = [...this.state.facts];
      this.state = advanceDialogue(this.state);
      this.save();
      this.notifyFacts(before);
      if (this.state.dialogue) {
        const node = activeNode(this.state);
        this.world?.focusDialogue(node && node.speaker !== "ada" && node.speaker !== "narrator" ? node.speaker : null);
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
      if (this.state.dialogue) {
        const node = activeNode(this.state);
        this.world?.focusDialogue(node && node.speaker !== "ada" && node.speaker !== "narrator" ? node.speaker : null);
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
      this.overlay = null;
      this.save();
      this.audio.rewind();
      this.caption(this.tt("captionRewind"));
      this.world?.punchRewind();
      this.root.classList.remove("is-rewinding");
      void this.root.offsetWidth;
      this.root.classList.add("is-rewinding");
      window.setTimeout(() => this.root.classList.remove("is-rewinding"), 900);
      this.world?.setInputEnabled(false);
      const node = activeNode(this.state);
      this.world?.focusDialogue(node && node.speaker !== "ada" && node.speaker !== "narrator" ? node.speaker : null);
      this.renderGame();
      this.toast(interpolate(this.tt("spliceAdded"), { n: this.state.rewinds }));
    } catch (error) {
      console.error(error);
      this.toast(this.tt("errorGeneric"));
    }
  }

  private afterDialogue(): void {
    if (!this.state) return;
    this.world?.clearDialogueFocus();
    this.world?.setInputEnabled(true);
    const chapter = currentChapter(this.state);
    if (this.state.finalChoice) {
      this.world?.setInputEnabled(false);
      this.audio.chapter();
      const ending = endingFor(this.state);
      if (ending && (ending.id === "aurora" || ending.id === "bruciato")) {
        this.playFinalReel(ending.id);
      } else {
        this.renderEnding();
      }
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

  /* ----------------------------------------------------------- auto-advance */

  private clearAutoAdvance(): void {
    if (this.autoTimer) window.clearTimeout(this.autoTimer);
    this.autoTimer = 0;
  }

  /** Avanzamento automatico: solo nodi senza scelte/segnali, mai con overlay o photo mode. */
  private scheduleAutoAdvance(): void {
    this.clearAutoAdvance();
    if (!this.autoAdvance || !this.state?.dialogue || this.overlay || this.photoMode || this.reelActive) return;
    const node = activeNode(this.state);
    if (!node || !canAdvance(this.state)) return;
    const text = node.text[this.lang] ?? "";
    const delay = Math.min(4500, 900 + text.length * 18);
    this.autoTimer = window.setTimeout(() => {
      this.autoTimer = 0;
      if (!this.autoAdvance || !this.state?.dialogue || this.overlay || this.photoMode || this.reelActive) return;
      if (!canAdvance(this.state)) return;
      this.advance();
    }, delay);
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
          if (!loadHintSeen() && this.state && this.state.chapter === 1) {
            this.firstHint = true;
            saveHintSeen();
          }
          this.world?.setInputEnabled(true);
          this.world?.clearDialogueFocus();
          this.renderGame();
          break;
        case "dismiss-hint":
          this.firstHint = false;
          this.renderGame();
          break;
        case "hotspot-go": {
          const dialogueId = target.dataset.dialogue;
          if (dialogueId) this.openDialogue(dialogueId);
          break;
        }
        case "next-chapter":
          if (!this.state) break;
          this.state = advanceChapter(this.state);
          this.save();
          this.overlay = "chapter";
          this.loadWorld();
          this.renderGame();
          break;
        case "interact":
          if (this.nearby?.dialogueId) this.openDialogue(this.nearby.dialogueId);
          break;
        case "rewind":
        case "rewind-last":
        case "rewind-overlay":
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
        case "journal":
          this.captureFocus();
          this.hideToast();
          this.overlay = "journal";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "places":
          this.captureFocus();
          this.hideToast();
          this.overlay = "places";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "menu":
          this.captureFocus();
          this.hideToast();
          this.overlay = "menu";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "help":
          this.captureFocus();
          this.hideToast();
          this.overlay = "help";
          this.world?.setInputEnabled(false);
          this.renderGame();
          break;
        case "close-overlay":
          this.overlay = null;
          this.world?.setInputEnabled(!this.state?.dialogue);
          this.renderCurrent();
          this.restoreFocus();
          break;
        case "book-mode":
          if (!this.state) break;
          this.hideToast();
          this.overlay = null;
          this.enterBookMode(false);
          break;
        case "world-mode":
          if (!supportsWebGL2()) {
            this.toast(this.tt("webglMissing"));
            break;
          }
          this.hideToast();
          this.overlay = null;
          this.bookMode = false;
          delete this.root.dataset.book;
          void this.enterGame(false);
          break;
        case "flicker":
          this.flickerReduced = !this.flickerReduced;
          saveFlickerReduced(this.flickerReduced);
          document.documentElement.dataset.auroraFlicker = this.flickerReduced ? "reduced" : "full";
          this.world?.setCalmLights(this.flickerReduced);
          this.renderCurrent();
          this.toast(`${this.tt("flickerReduce")}: ${this.flickerReduced ? this.tt("on") : this.tt("off")}`);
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
          this.captureFocus();
          this.overlay = "help";
          this.renderTitle();
          break;
        case "endings":
          this.captureFocus();
          this.overlay = "endings";
          this.renderTitle();
          break;
        case "chapters":
          this.captureFocus();
          this.hideToast();
          this.overlay = "chapters";
          if (this.screen === "game" || this.screen === "ending") {
            if (this.screen === "game") this.save();
            this.world?.setInputEnabled(false);
            this.setScreen("title");
          }
          this.renderTitle();
          break;
        case "start-chapter": {
          const chapterNumber = Number(target.dataset.chapter);
          if (Number.isInteger(chapterNumber) && chapterNumber >= 1 && chapterNumber <= CHAPTERS.length) {
            clearState();
            this.state = { ...initialState(), chapter: chapterNumber };
            this.overlay = null;
            this.save();
            void this.enterGame(true);
          }
          break;
        }
        case "text-size":
          this.textSize = this.textSize === "large" ? "normal" : "large";
          saveTextSize(this.textSize);
          document.documentElement.classList.toggle("text-large", this.textSize === "large");
          this.renderCurrent();
          break;
        case "graphics":
          this.qualityChoice = nextQualityChoice(this.qualityChoice);
          saveGraphics(this.qualityChoice);
          document.documentElement.dataset.auroraQualityChoice = this.qualityChoice;
          void this.applyQualityChange();
          break;
        case "captions":
          this.captions = !this.captions;
          saveCaptions(this.captions);
          if (!this.captions) this.clearCaption();
          this.renderCurrent();
          this.toast(`${this.tt("captions")}: ${this.captions ? this.tt("on") : this.tt("off")}`);
          break;
        case "auto-advance":
          this.autoAdvance = !this.autoAdvance;
          saveAutoAdvance(this.autoAdvance);
          this.renderCurrent();
          this.scheduleAutoAdvance();
          this.toast(`${this.tt("autoAdvance")}: ${this.autoAdvance ? this.tt("on") : this.tt("off")}`);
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
    if (this.reelActive) return;
    if (this.overlay && trapTabKey(event, this.ui)) return;
    if (this.screen === "title" && key === "enter" && !this.overlay) {
      const button = this.ui.querySelector<HTMLButtonElement>('[data-action="continue"]') ?? this.ui.querySelector<HTMLButtonElement>('[data-action="new-game"]');
      button?.click();
      return;
    }
    if (this.screen === "title" && key === "escape" && this.overlay) {
      this.overlay = null;
      this.renderTitle();
      this.restoreFocus();
      return;
    }
    if (this.screen !== "game" || !this.state) return;
    if (this.overlay === "chapterComplete" && key === "r" && canRewind(this.state)) {
      this.rewind();
      return;
    }
    if (key === "escape") {
      if (this.state.dialogue) return;
      if (this.overlay && this.overlay !== "chapter" && this.overlay !== "chapterComplete") {
        this.overlay = null;
        this.world?.setInputEnabled(!this.state.dialogue);
        this.renderGame();
        this.restoreFocus();
      } else if (!this.overlay) {
        this.captureFocus();
        this.overlay = "menu";
        this.world?.setInputEnabled(false);
        this.renderGame();
      }
      return;
    }
    if (this.state.dialogue) {
      if (key === "r") this.rewind();
      if ((key === " " || key === "enter") && !activeNode(this.state)?.choices?.length) this.advance();
      return;
    }
    if (this.overlay) return;
    if (key === "f" && !this.bookMode) {
      this.togglePhotoMode(!this.photoMode);
      return;
    }
    if (this.photoMode) return;
    if (key === "j") {
      if (this.overlay === "journal") {
        this.overlay = null;
        this.world?.setInputEnabled(!this.state.dialogue);
        this.renderGame();
        this.restoreFocus();
      } else {
        this.captureFocus();
        this.overlay = "journal";
        this.world?.setInputEnabled(false);
        this.renderGame();
      }
      return;
    }
    if (key === "e" && this.nearby?.dialogueId) this.openDialogue(this.nearby.dialogueId);
    if (key === "r" && canRewind(this.state)) this.rewind();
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
    bindVirtualJoystick({
      root: joystick,
      knob,
      onChange: (x, y) => this.world?.setJoystick(x, y)
    });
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
      this.pollGamepad();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /* ------------------------------------------------------------ gamepad */

  private pollGamepad(): void {
    if (this.screen !== "game") {
      this.releaseGamepadStick();
      return;
    }
    const input = this.gamepad.poll();
    if (!input) {
      this.releaseGamepadStick();
      return;
    }
    this.applyGamepadInput(input);
  }

  private releaseGamepadStick(): void {
    if (!this.gamepadStickActive) return;
    this.gamepadStickActive = false;
    this.world?.setJoystick(0, 0);
  }

  private applyGamepadInput(input: GamepadInput): void {
    const canMove =
      Boolean(this.world) && !this.overlay && !this.state?.dialogue && !this.photoMode && !this.reelActive;
    const moving = Math.hypot(input.moveX, input.moveZ) > 0;
    if (canMove && moving) {
      this.world?.setJoystick(input.moveX, input.moveZ);
      this.gamepadStickActive = true;
    } else if (this.gamepadStickActive) {
      this.releaseGamepadStick();
    }
    if (this.reelActive) return;

    if (input.menu) {
      if (this.overlay === "menu") {
        this.overlay = null;
        this.world?.setInputEnabled(!this.state?.dialogue);
        this.renderGame();
        this.restoreFocus();
      } else if (!this.overlay && !this.state?.dialogue) {
        this.captureFocus();
        this.hideToast();
        this.overlay = "menu";
        this.world?.setInputEnabled(false);
        this.renderGame();
      }
    }
    if (input.confirm) this.gamepadConfirm();
    if (input.back) this.gamepadBack();
    if (input.rewind) {
      const canRewindNow =
        this.state !== null && canRewind(this.state) && (!this.overlay || this.overlay === "chapterComplete");
      if (canRewindNow) this.rewind();
    }
  }

  private gamepadConfirm(): void {
    if (this.overlay) {
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && active.closest(".modal-layer, .chapter-overlay")) {
        active.click();
        return;
      }
      const primary = this.ui.querySelector<HTMLButtonElement>(
        ".modal-layer .button-primary, .chapter-overlay .button-primary"
      );
      primary?.click();
      return;
    }
    if (this.state?.dialogue) {
      const choices = this.ui.querySelectorAll<HTMLButtonElement>(
        ".dialogue-choices .choice-button:not([disabled])"
      );
      if (choices.length > 0) {
        const active = document.activeElement;
        if (active instanceof HTMLButtonElement && active.matches(".dialogue-choices .choice-button")) {
          active.click();
        } else {
          choices[0].focus();
        }
        return;
      }
      if (canAdvance(this.state)) this.advance();
      return;
    }
    const interact = this.ui.querySelector<HTMLButtonElement>("#interact-button");
    if (interact && !interact.disabled) interact.click();
  }

  private gamepadBack(): void {
    if (this.overlay && this.overlay !== "chapter" && this.overlay !== "chapterComplete") {
      this.overlay = null;
      this.world?.setInputEnabled(!this.state?.dialogue);
      this.renderGame();
      this.restoreFocus();
      return;
    }
    if (this.state?.dialogue && canRewind(this.state)) this.rewind();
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
    const outcome = await shareText({
      title: ending.title[this.lang],
      text: this.endingText(ending),
      url: window.location.href
    });
    if (outcome === "shared") return;
    this.toast(outcome === "copied" ? this.tt("shareCopied") : this.tt("shareUnsupported"));
  }

  private async copyEnding(): Promise<void> {
    if (!this.state) return;
    const ending = endingFor(this.state);
    if (!ending) return;
    const ok = await copyToClipboard(this.endingText(ending));
    this.toast(ok ? this.tt("copied") : this.tt("shareUnsupported"));
  }

  private async downloadEnding(): Promise<void> {
    if (!this.state) return;
    const ending = endingFor(this.state);
    if (!ending) return;
    const epilogue = endingEpilogue(this.state, ending);
    const width = 1080;
    const height = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#0a1222";
    ctx.fillRect(0, 0, width, height);
    // Fascio di luce e perforazioni: la cartolina è un fotogramma di pellicola.
    const beam = ctx.createLinearGradient(0, 0, width, height);
    beam.addColorStop(0, "rgba(242,180,94,0.18)");
    beam.addColorStop(0.6, "rgba(242,180,94,0.03)");
    beam.addColorStop(1, "rgba(242,180,94,0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#070c17";
    ctx.fillRect(0, 0, width, 34);
    ctx.fillRect(0, height - 34, width, 34);
    ctx.fillStyle = "rgba(242,180,94,.65)";
    for (let x = 26; x < width; x += 46) {
      ctx.fillRect(x, 10, 20, 14);
      ctx.fillRect(x, height - 24, 20, 14);
    }
    ctx.strokeStyle = "#e8b06a";
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 64, width - 84, height - 128);
    ctx.strokeStyle = "rgba(242,180,94,.25)";
    ctx.strokeRect(58, 80, width - 116, 1136);
    ctx.fillStyle = "#f2b45e";
    ctx.font = "600 22px Georgia, serif";
    ctx.fillText(`${this.tt("appName")} — ${this.tt("appSubtitle")}`, 92, 134);
    ctx.fillStyle = "#f4e7cf";
    ctx.font = "700 70px Georgia, serif";
    let line = "";
    let y = 248;
    for (const word of ending.title[this.lang].split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 880 && line) {
        ctx.fillText(line, 92, y);
        line = word;
        y += 76;
      } else line = test;
    }
    if (line) ctx.fillText(line, 92, y);
    ctx.fillStyle = "#f2b45e";
    ctx.font = "italic 26px Georgia, serif";
    ctx.fillText(ending.kicker[this.lang], 94, y + 54);

    const wrap = (text: string, maxWidth: number): string[] => {
      const out: string[] = [];
      let current = "";
      for (const word of text.split(" ")) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
          out.push(current);
          current = word;
        } else current = test;
      }
      if (current) out.push(current);
      return out;
    };

    // Auto-fit: i finali con epilogo lungo (Aurora) rimpiccioliscono il corpo
    // quanto basta per non sovrapporsi a statistiche e crediti.
    const bodyTop = y + 108;
    const limit = 1186;
    let scale = 1;
    let bodyLines: string[] = [];
    let bodyLine = 33;
    let epiLine = 29;
    let epiGap = 36;
    let epiFont = 20;
    let bodyFont = 23;
    for (const candidate of [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.64]) {
      bodyFont = Math.round(23 * candidate);
      bodyLine = Math.round(33 * candidate);
      epiFont = Math.round(20 * candidate);
      epiLine = Math.round(29 * candidate);
      epiGap = Math.round(36 * candidate);
      ctx.font = `500 ${bodyFont}px system-ui, sans-serif`;
      bodyLines = wrap(ending.body[this.lang], 880);
      ctx.font = `500 ${epiFont}px system-ui, sans-serif`;
      let epiCount = 0;
      for (const paragraph of epilogue) epiCount += wrap(paragraph[this.lang], 880).length;
      const total = bodyLines.length * bodyLine + 26 + 34 + epiCount * epiLine + epilogue.length * (epiGap - epiLine);
      scale = candidate;
      if (bodyTop + total <= limit) break;
    }
    void scale;
    ctx.fillStyle = "#e2d5bf";
    ctx.font = `500 ${bodyFont}px system-ui, sans-serif`;
    let textY = bodyTop;
    for (const bodyLineText of bodyLines) {
      ctx.fillText(bodyLineText, 94, textY);
      textY += bodyLine;
    }
    textY += 26;
    ctx.fillStyle = "#f2b45e";
    ctx.font = "600 19px system-ui, sans-serif";
    ctx.fillText(this.tt("epilogue").toUpperCase(), 94, textY);
    textY += 34;
    ctx.fillStyle = "#cfc4b2";
    ctx.font = `500 ${epiFont}px system-ui, sans-serif`;
    for (const paragraph of epilogue) {
      ctx.font = `500 ${epiFont}px system-ui, sans-serif`;
      for (const epiLineText of wrap(paragraph[this.lang], 880)) {
        ctx.fillText(epiLineText, 94, textY);
        textY += epiLine;
      }
      textY += epiGap - epiLine;
    }
    ctx.fillStyle = "#d9a05a";
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillText(interpolate(this.tt("endingStats"), { facts: this.state.facts.length, rewinds: this.state.rewinds }), 94, 1248);
    ctx.fillStyle = "#8fa4a4";
    ctx.font = "500 16px system-ui, sans-serif";
    ctx.fillText(this.tt("creditsFoot"), 94, 1274);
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
    showToast(this.root, message);
  }

  private hideToast(): void {
    clearToast(this.root);
  }
}
