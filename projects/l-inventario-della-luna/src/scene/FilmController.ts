import * as THREE from 'three';
import { Timeline } from '../animation/Timeline';
import { CharacterAnimator } from '../characters/CharacterAnimator';
import { DialogueController } from '../animation/DialogueController';
import { SubtitleManager } from '../subtitles/SubtitleManager';
import { AudioManager } from '../audio/AudioManager';
import { MainMenu } from '../ui/MainMenu';
import { PlayerControls } from '../ui/PlayerControls';
import { SettingsPanel } from '../ui/SettingsPanel';
import { EndCard } from '../ui/EndCard';
import { ActsPanel, ExtrasPanel, TranscriptPanel } from '../ui/Overlays';
import type { TranscriptSection } from '../ui/Overlays';
import type { PlayerSnapshot } from '../ui/types';
import {
  applyI18n,
  environmentLabel,
  localizeAct,
  setLanguage as setUiLanguage,
  t,
} from '../i18n';
import type { Lang } from '../i18n';
import {
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from '../utils/storage';
import type { Progress, Settings, QualitySetting, SubtitleSize } from '../utils/storage';
import { clamp01, smoothstep } from '../utils/math';
import { CameraDirector } from './CameraDirector';
import { PostFX } from './PostFX';
import { QualityManager } from './QualityManager';
import { StageWarmup } from './StageWarmup';
import { SceneManager } from './SceneManager';

type Mode = 'loading' | 'menu' | 'film' | 'ended';

interface FilmState {
  mode: Mode;
  time: number;
  playing: boolean;
  speed: number;
  currentStageId: string;
  actId: string;
  cinema: boolean;
  subtitles: boolean;
  voices: boolean;
}

export class FilmController {
  private readonly timeline = new Timeline();
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sceneManager: SceneManager;
  private readonly postfx: PostFX;
  private readonly cameraDirector: CameraDirector;
  private readonly animator: CharacterAnimator;
  private readonly audio: AudioManager;
  private readonly dialogue: DialogueController;
  private readonly subtitles: SubtitleManager;
  private readonly settingsPanel: SettingsPanel;
  private readonly menu: MainMenu;
  private readonly player: PlayerControls;
  private readonly endCard: EndCard;
  private readonly actsPanel: ActsPanel;
  private readonly transcriptPanel: TranscriptPanel;
  private readonly extrasPanel: ExtrasPanel;
  private readonly quality = new QualityManager();
  private readonly fadeEl: HTMLElement;
  private readonly actTitleEl: HTMLElement;
  private readonly actTitleKicker: HTMLElement;
  private readonly actTitleText: HTMLElement;
  private readonly loadingEl: HTMLElement;
  private readonly loadingFill: HTMLElement;
  private readonly loadingStatus: HTMLElement;
  private readonly app: HTMLElement;
  private readonly warmup: StageWarmup;
  private lastFrameAt = performance.now();

  private settings: Settings;
  private mode: Mode = 'loading';
  private time = 0;
  private playing = false;
  private speed = 1;
  private menuTime = 0;
  private currentStageId = '';
  private lastActTitleId = '';
  private lastUiUpdate = 0;
  private lastSavedAt = 0;
  private seekingUntil = 0;
  private lastStageBoundaryId = '';
  private debugReady = false;
  private wakeLock: {
    release: () => Promise<void>;
    addEventListener: (type: string, listener: () => void) => void;
  } | null = null;
  private lastPreloadActId = '';
  private preparingStart = false;
  private seekToken = 0;
  private awaitingAct = false;

  constructor() {
    this.settings = loadSettings();
    setUiLanguage(this.settings.language);
    applyI18n();
    this.quality.setSetting(this.settings.quality);
    this.speed = this.settings.speed;

    this.app = document.querySelector('#app') as HTMLElement;
    this.app.dataset.mode = 'loading';
    this.app.dataset.ui = 'visible';
    this.app.dataset.cinema = this.settings.cinema ? 'on' : 'off';

    this.fadeEl = document.querySelector('#fade') as HTMLElement;
    this.actTitleEl = document.querySelector('#act-title') as HTMLElement;
    this.actTitleKicker = this.actTitleEl.querySelector('.act-title__kicker') as HTMLElement;
    this.actTitleText = this.actTitleEl.querySelector('.act-title__title') as HTMLElement;
    this.loadingEl = document.querySelector('#loading') as HTMLElement;
    this.loadingFill = document.querySelector('#loading-fill') as HTMLElement;
    this.loadingStatus = document.querySelector('#loading-status') as HTMLElement;

    this.canvas = document.querySelector('#film-canvas') as HTMLCanvasElement;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch (error) {
      this.showFatalError(t('loading.webgl'));
      throw error;
    }

    this.renderer = renderer;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x060a12, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      420,
    );
    this.sceneManager = new SceneManager(this.renderer);
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // reading the log waits for the driver
    this.warmup = new StageWarmup(this.sceneManager);
    // every place built from now on gets its shaders ready before the film reaches it
    this.sceneManager.onStageBuilt = (stageId) => this.warmup.add(stageId);
    this.postfx = new PostFX(this.renderer, this.sceneManager.scene, this.camera);
    this.cameraDirector = new CameraDirector(this.camera);
    this.sceneManager.scene.add(this.cameraDirector.faceLight, this.cameraDirector.faceLight.target);
    this.animator = new CharacterAnimator(this.timeline.film);
    this.audio = new AudioManager(this.timeline.film, this.settings);
    this.dialogue = new DialogueController(this.audio);
    this.subtitles = new SubtitleManager(
      document.querySelector('#subtitles') as HTMLElement,
    );
    this.subtitles.setLanguage(this.settings.language);
    this.subtitles.setSize(this.settings.subtitleSize);
    this.subtitles.setEnabled(this.settings.subtitles);

    this.settingsPanel = new SettingsPanel(
      document.querySelector('#settings-panel') as HTMLElement,
      {
        onQuality: (quality) => this.setQuality(quality),
        onSubtitleSize: (size) => this.setSubtitleSize(size),
        onSubtitles: (enabled) => this.setSubtitles(enabled),
        onVoices: (enabled) => this.setVoices(enabled),
        onCinema: (enabled) => this.setCinema(enabled),
        onReducedEffects: (enabled) => this.setReducedEffects(enabled),
        onLanguage: (language) => this.setLanguage(language),
        onTranscript: () => this.openTranscript(),
        onDownloadSrt: () => this.subtitles.downloadSrt(),
        onMenu: () => this.showMenu(),
      },
    );

    this.menu = new MainMenu({
      onWatch: () => this.startFilm(0),
      onResume: () => {
        const progress = loadProgress();
        this.startFilm(progress && !progress.completed ? progress.time : 0);
      },
      onSettings: () => this.openSettings(),
      onActs: () => this.openActs(),
      onExtras: () => this.extrasPanel.open('gallery'),
      onShare: () => this.shareFilm(),
      onLanguage: () => this.toggleLanguage(),
    });

    this.player = new PlayerControls(
      {
        onTogglePlay: () => this.togglePlay(),
        onSeek: (time) => this.seek(time),
        onRestart: () => this.restart(),
        onSkipAct: (direction) => this.skipAct(direction),
        onVolume: (volume) => this.setVolume(volume),
        onToggleMute: () => this.setMuted(!this.settings.muted),
        onToggleSubtitles: () => this.setSubtitles(!this.settings.subtitles),
        onToggleVoices: () => this.setVoices(!this.settings.voices),
        onToggleCinema: (enabled) => this.setCinema(enabled),
        onSetSpeed: (speed) => this.setSpeed(speed),
        onOpenSettings: () => this.openSettings(),
        onMenu: () => this.showMenu(),
        onToggleFullscreen: () => this.toggleFullscreen(),
      },
      this.settingsPanel,
    );

    this.endCard = new EndCard({
      onReplay: () => this.startFilm(0),
      onMenu: () => this.showMenu(),
      onShare: () => this.shareFilm(),
      onExtras: () => this.extrasPanel.open('gallery'),
      onTranscript: () => this.openTranscript(),
    });

    this.actsPanel = new ActsPanel((actId) => {
      const act = this.timeline.film.acts.find((item) => item.id === actId);
      this.actsPanel.close();
      if (!act) return;
      if (this.mode === 'film') {
        this.seek(act.start + 0.05);
        this.player.toast(`${localizeAct(act).number} — ${localizeAct(act).title}`, 2200);
      } else {
        this.startFilm(act.start + 0.05);
      }
    });
    this.transcriptPanel = new TranscriptPanel();
    this.extrasPanel = new ExtrasPanel(this.timeline.film);
    this.player.isOverlayOpen = () =>
      this.actsPanel.isOpen || this.transcriptPanel.isOpen || this.extrasPanel.isOpen;

    document.getElementById('btn-rotate-dismiss')?.addEventListener('click', () => {
      document.body.classList.add('allow-portrait');
      const hint = document.getElementById('rotate-hint');
      if (hint) hint.hidden = true;
    });

    this.settingsPanel.sync(this.settings);
    this.app.dataset.mode = 'loading';
    this.bindWindowEvents();
    this.exposeDebugApi();

    void this.init();
    this.loop();
  }

  private async init(): Promise<void> {
    try {
      this.loadingStatus.textContent = t('loading.compile');
      this.loadingFill.style.width = '8%';
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      this.sceneManager.expectQuality(this.effectiveLow());
      await this.sceneManager.build(this.timeline.film, ({ ratio, label }) => {
        this.loadingFill.style.width = `${8 + ratio * 88}%`;
        this.loadingStatus.textContent = t('loading.building', { label });
      });

      this.applyEffectsQuality();
      this.loadingFill.style.width = '100%';
      this.loadingStatus.textContent = t('loading.finishing');
      const menuId = this.sceneManager.menuStageKey;
      while (menuId && this.warmup.has(menuId)) {
        this.warmup.step();
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }

      this.mode = 'menu';
      this.currentStageId = '';
      this.sceneManager.enterMenuMode();
      const menuStage = this.sceneManager.getMenuStage();
      if (menuStage?.menuCamera) {
        this.cameraDirector.applyMenu(menuStage.menuCamera, this.menuTime);
      }
      this.subtitles.clear();
      this.app.dataset.mode = 'menu';
      this.showMenuProgress();
      this.hideLoading();
      this.updatePlayerSnapshot(true);
      this.renderOnce();
      // Precaricamento in background del primo atto: il menu è già pronto.
      const firstAct = this.timeline.film.acts[0];
      if (firstAct && !this.sceneManager.isActReady(firstAct.id)) {
        this.sceneManager.preloadAct(firstAct.id);
      }
    } catch (error) {
      console.error(error);
      this.showFatalError(t('loading.error'));
    }
  }

  private loop = (): void => {
    requestAnimationFrame(this.loop);

    if (this.mode === 'loading' || this.mode === 'ended') return;

    const now = performance.now();
    const delta = Math.min((now - this.lastFrameAt) / 1000, 0.1);
    this.lastFrameAt = now;

    if (this.mode === 'menu') {
      this.menuTime += delta;
      const stage = this.sceneManager.getMenuStage();
      if (stage) {
        this.sceneManager.update(this.menuTime, false);
        if (stage.menuCamera) this.cameraDirector.applyMenu(stage.menuCamera, this.menuTime);
      }
      this.renderOnce();
      this.warmup.step();
      return;
    }

    if (this.playing) {
      this.time = Math.min(this.timeline.duration, this.time + delta * this.speed);
    }

    this.applyFilmFrame();
    this.renderOnce();
    this.warmup.step();

    if (this.playing) this.maybeSaveProgress();

    if (this.playing && this.time >= this.timeline.duration - 0.001) {
      this.complete();
    }
  };

  private applyFilmFrame(): void {
    const time = this.time;
    const stageInfo = this.timeline.getStageAt(time);
    if (!this.sceneManager.getStage(stageInfo.id)) {
      // the next act is still loading (slow network, or offline): wait for it
      if (!this.awaitingAct) this.seek(time);
      return;
    }
    if (this.currentStageId !== stageInfo.id) {
      this.sceneManager.activate(stageInfo.id);
      this.currentStageId = stageInfo.id;
      const stages = this.timeline.film.stages;
      const following = stages[stages.findIndex((item) => item.id === stageInfo.id) + 1];
      if (following) this.warmup.prioritise(following.id);
      this.animator.setStage(this.sceneManager.getActiveStage());
    }

    const stage = this.sceneManager.getActiveStage();
    if (!stage) return;

    const currentAct = this.timeline.getActAt(time);
    if (currentAct.id !== this.lastPreloadActId) {
      this.lastPreloadActId = currentAct.id;
      this.preloadNextAct(time);
    }

    const activeLine = this.timeline.getDialogueAt(time);
    stage.viewer.copy(this.camera.position);
    stage.speaking = activeLine !== null;
    this.animator.update(time, this.camera.position, activeLine);

    // Environment update runs before camera evaluation so actor-relative shots
    // (chariot riders, boat, whale) use the exact same-frame positions.
    this.sceneManager.update(time, this.playing);

    const segment = this.timeline.getShotAt(time);
    const shot = this.timeline.cues.shots[segment.camera];
    if (shot) this.cameraDirector.applyShot(shot, segment.progress, stage, time);

    this.subtitles.setTime(time);
    const audioAllowed = this.playing && performance.now() >= this.seekingUntil;
    this.audio.update(time, audioAllowed, this.speed);
    this.dialogue.update(time, activeLine, audioAllowed);

    this.updateFade(time);
    this.updateActTitle(time);

    const now = performance.now();
    if (now - this.lastUiUpdate > 100 || !this.playing) {
      this.lastUiUpdate = now;
      this.updatePlayerSnapshot();
    }
  }

  private showLoading(title: string, ratio = 0): void {
    this.loadingEl.classList.remove('is-done');
    this.loadingEl.setAttribute('aria-hidden', 'false');
    this.loadingStatus.textContent = title;
    this.loadingFill.style.width = `${Math.round(6 + ratio * 90)}%`;
  }

  private hideLoading(): void {
    this.loadingFill.style.width = '100%';
    this.loadingEl.classList.add('is-done');
    this.loadingEl.setAttribute('aria-hidden', 'true');
  }

  private preloadNextAct(time: number): void {
    const acts = this.timeline.film.acts;
    const current = this.timeline.getActAt(time);
    const index = acts.findIndex((act) => act.id === current.id);
    const next = acts[index + 1];
    if (next && !this.sceneManager.isActReady(next.id)) {
      this.sceneManager.preloadAct(next.id);
    }
  }

  /**
   * Behind the loading screen, compiles the shaders of the place the film is
   * about to show, so the first frame there does not freeze.
   */
  private async warmStage(stageId: string): Promise<void> {
    this.loadingStatus.textContent = t('loading.finishing');
    this.warmup.prioritise(stageId);
    while (this.warmup.has(stageId)) {
      this.warmup.step();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  /** Avvia (o riprende) la proiezione dopo aver caricato i modelli dell'atto. */
  private startFilm(fromTime: number): void {
    if (this.mode === 'loading' || this.preparingStart) return;
    const target = Math.max(0, Math.min(this.timeline.duration - 0.01, fromTime));
    const act = this.timeline.getActAt(target);
    const stageId = this.timeline.getStageAt(target).id;
    if (this.sceneManager.isActReady(act.id) && !this.warmup.has(stageId)) {
      this.beginFilm(target);
      return;
    }

    this.preparingStart = true;
    this.settingsPanel.close();
    const loc = localizeAct(act);
    this.showLoading(t('loading.act', { act: `${loc.number} — ${loc.title}` }), 0);
    void this.sceneManager
      .ensureActReady(act.id, (ratio, label) => {
        this.loadingStatus.textContent = t('loading.building', { label });
        this.loadingFill.style.width = `${Math.round(6 + ratio * 90)}%`;
      })
      .then(() => this.warmStage(stageId))
      .then(() => {
        this.preparingStart = false;
        this.hideLoading();
        this.beginFilm(target);
      })
      .catch((error) => {
        console.error(error);
        this.preparingStart = false;
        this.showRetry(() => this.startFilm(target));
      });
  }

  private beginFilm(fromTime: number): void {
    this.endCard.hide();
    this.settingsPanel.close();
    this.menu.hide();
    this.sceneManager.leaveMenuMode();
    this.app.dataset.mode = 'film';
    this.app.dataset.ui = 'visible';
    this.app.dataset.cinema = this.settings.cinema ? 'on' : 'off';
    if (this.settings.cinema) void this.requestFullscreen();

    this.mode = 'film';
    this.time = Math.max(0, Math.min(this.timeline.duration - 0.01, fromTime));
    this.playing = true;
    this.currentStageId = '';
    this.lastActTitleId = '';
    this.lastPreloadActId = '';
    this.dialogue.seek();
    this.subtitles.clear();

    const stageInfo = this.timeline.getStageAt(this.time);
    this.sceneManager.activate(stageInfo.id);
    this.currentStageId = stageInfo.id;
    this.animator.setStage(this.sceneManager.getActiveStage());

    this.audio.start(this.time);
    this.audio.setVolume(this.settings.volume);
    this.audio.setMuted(this.settings.muted);
    this.audio.setVoicesEnabled(this.settings.voices);
    this.dialogue.setVoicesEnabled(this.settings.voices);
    void this.requestWakeLock();

    saveProgress({
      time: this.time,
      actId: this.timeline.getActAt(this.time).id,
      completed: false,
      updatedAt: Date.now(),
    });

    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.updatePlayerSnapshot(true);
    this.applyFilmFrame();
    this.renderOnce();
    const startAct = localizeAct(this.timeline.getActAt(this.time));
    this.player.toast(`${startAct.number} — ${startAct.title}`, 2400);
    this.lastFrameAt = performance.now();
  }

  private togglePlay(): void {
    if (this.mode === 'menu') {
      this.startFilm(0);
      return;
    }
    if (this.mode === 'ended') {
      this.startFilm(0);
      return;
    }
    if (this.mode !== 'film') return;

    if (this.playing) {
      this.pause();
    } else {
      this.playing = true;
      this.audio.resume();
      this.audio.setVoicesEnabled(this.settings.voices);
      this.dialogue.seek();
      void this.requestWakeLock();
      this.updatePlayerSnapshot(true);
      this.lastFrameAt = performance.now();
    }
  }

  private pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.audio.pause();
    void this.releaseWakeLock();
    this.saveProgressNow(false);
    this.updatePlayerSnapshot(true);
  }

  private async requestWakeLock(): Promise<void> {
    try {
      if (this.wakeLock || typeof navigator === 'undefined') return;
      const wakeLock = (navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void>; addEventListener: (type: string, listener: () => void) => void }> };
      }).wakeLock;
      if (!wakeLock) return;
      const sentinel = await wakeLock.request('screen');
      this.wakeLock = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.wakeLock === sentinel) this.wakeLock = null;
      });
    } catch {
      this.wakeLock = null;
    }
  }

  private async releaseWakeLock(): Promise<void> {
    const lock = this.wakeLock;
    this.wakeLock = null;
    if (!lock) return;
    try {
      await lock.release();
    } catch {
      // Already released by the browser.
    }
  }

  private seek(time: number): void {
    if (this.mode === 'menu') return;
    if (this.mode === 'ended') {
      this.mode = 'film';
      this.endCard.hide();
      this.app.dataset.mode = 'film';
    }

    const target = Math.max(0, Math.min(this.timeline.duration - 0.01, time));
    const act = this.timeline.getActAt(target);
    const stageId = this.timeline.getStageAt(target).id;
    if (this.sceneManager.isActReady(act.id) && !this.warmup.has(stageId)) {
      this.applySeek(target);
      return;
    }

    const resumeAfter = this.playing;
    this.playing = false;
    this.audio.cancelVoice();
    this.audio.pause();
    void this.releaseWakeLock();
    this.updatePlayerSnapshot(true);
    const token = ++this.seekToken;
    this.awaitingAct = true;
    const loc = localizeAct(act);
    this.showLoading(t('loading.act', { act: `${loc.number} — ${loc.title}` }), 0);
    void this.sceneManager
      .ensureActReady(act.id, (ratio, label) => {
        if (this.seekToken !== token) return;
        this.loadingStatus.textContent = t('loading.building', { label });
        this.loadingFill.style.width = `${Math.round(6 + ratio * 90)}%`;
      })
      .then(() => (this.seekToken === token ? this.warmStage(stageId) : undefined))
      .then(() => {
        if (this.seekToken !== token) return;
        this.awaitingAct = false;
        this.hideLoading();
        this.applySeek(target);
        if (resumeAfter && this.mode === 'film') {
          this.playing = true;
          this.audio.resume();
          this.audio.setVoicesEnabled(this.settings.voices);
          this.dialogue.seek();
          void this.requestWakeLock();
          this.lastFrameAt = performance.now();
          this.updatePlayerSnapshot(true);
        }
      })
      .catch((error) => {
        console.error(error);
        if (this.seekToken !== token) return;
        this.awaitingAct = false;
        this.showRetry(() => {
          this.playing = resumeAfter;
          this.seek(target);
        });
      });
  }

  private applySeek(time: number): void {
    this.time = Math.max(0, Math.min(this.timeline.duration - 0.01, time));
    this.currentStageId = '';
    this.lastPreloadActId = '';
    this.dialogue.seek();
    this.subtitles.clear();
    this.audio.cancelVoice();
    this.audio.seek(this.time);
    this.seekingUntil = performance.now() + 320;
    this.saveProgressNow(false);
    this.applyFilmFrame();
    this.renderOnce();
    this.updatePlayerSnapshot(true);
  }

  private restart(): void {
    this.startFilm(0);
  }

  private skipAct(direction: -1 | 1): void {
    if (this.mode === 'menu') {
      this.startFilm(0);
      return;
    }

    const current = this.timeline.getActAt(this.time);
    const index = this.timeline.film.acts.findIndex((act) => act.id === current.id);
    if (direction > 0 && index === this.timeline.film.acts.length - 1) {
      this.seek(this.timeline.duration - 0.2);
      return;
    }

    const targetIndex =
      direction > 0
        ? Math.min(this.timeline.film.acts.length - 1, index + 1)
        : Math.max(0, index - 1);
    const target = this.timeline.film.acts[targetIndex];
    this.seek(target.start + 0.05);
    const loc = localizeAct(target);
    this.player.toast(`${loc.number} — ${loc.title}`, 2200);
  }

  private complete(): void {
    if (this.mode === 'ended') return;
    this.playing = false;
    this.time = this.timeline.duration;
    this.mode = 'ended';
    this.app.dataset.mode = 'ended';
    this.audio.finish();
    void this.releaseWakeLock();
    this.dialogue.seek();
    this.subtitles.clear();
    this.actTitleEl.classList.remove('is-visible');
    this.endCard.show();
    saveProgress({
      time: this.time,
      actId: this.timeline.film.acts[this.timeline.film.acts.length - 1]?.id ?? '',
      completed: true,
      updatedAt: Date.now(),
    });
    this.updatePlayerSnapshot(true);
  }

  private showMenu(): void {
    if (this.mode === 'loading') return;
    this.audio.finish();
    void this.releaseWakeLock();
    this.playing = false;
    this.mode = 'menu';
    this.endCard.hide();
    this.settingsPanel.close();
    this.sceneManager.enterMenuMode();
    this.currentStageId = '';
    this.animator.setStage(null);
    this.subtitles.clear();
    this.actTitleEl.classList.remove('is-visible');
    this.lastActTitleId = '';
    this.app.dataset.mode = 'menu';
    this.app.dataset.ui = 'visible';
    this.app.dataset.cinema = 'off';
    this.fadeEl.style.opacity = '0';
    this.menuTime = 0;
    const menuAct = localizeAct(this.timeline.getActAt(this.time));
    this.menu.show(
      loadProgress(),
      `${menuAct.number} — ${menuAct.title}`,
      this.timeline.duration,
    );
    this.updatePlayerSnapshot(true);
    this.saveProgressNow(false);
    this.renderOnce();
  }

  private showMenuProgress(): void {
    const progress = loadProgress();
    const act = progress ? this.timeline.getActAt(progress.time) : this.timeline.getActAt(0);
    const loc = act ? localizeAct(act) : null;
    this.menu.show(
      progress,
      loc ? `${loc.number} — ${loc.title}` : '',
      this.timeline.duration,
    );
  }

  private updateFade(time: number): void {
    let alpha = 0;

    if (time < 1.2) alpha = Math.max(alpha, 1 - smoothstep(0, 1.2, time));

    for (const act of this.timeline.film.acts) {
      if (time < act.end && time > act.end - 0.75) {
        alpha = Math.max(alpha, smoothstep(act.end - 0.75, act.end, time));
      }
      if (time >= act.start && time < act.start + 0.8) {
        alpha = Math.max(alpha, 1 - smoothstep(act.start, act.start + 0.8, time));
      }
    }

    for (const stage of this.timeline.film.stages) {
      const act = this.timeline.film.acts.find((item) => item.id === stage.actId);
      if (!act || Math.abs(stage.start - act.start) < 0.01) continue;
      if (Math.abs(time - stage.start) < 0.55) {
        alpha = Math.max(alpha, 1 - Math.abs(time - stage.start) / 0.55);
      }
    }

    const duration = this.timeline.duration;
    if (time > duration - 3.2) {
      alpha = Math.max(alpha, smoothstep(duration - 3.2, duration - 0.4, time));
    }

    this.fadeEl.style.opacity = clamp01(alpha).toFixed(3);
  }

  private updateActTitle(time: number): void {
    const card = this.timeline.getTitleCardAt(time);
    if (!card) {
      if (this.lastActTitleId) {
        this.actTitleEl.classList.remove('is-visible');
        this.lastActTitleId = '';
      }
      return;
    }

    if (this.lastActTitleId !== card.actId) {
      this.lastActTitleId = card.actId;
      const act = this.timeline.film.acts.find((item) => item.id === card.actId);
      const loc = act ? localizeAct(act) : { number: card.number, title: card.title };
      this.actTitleKicker.textContent = loc.number;
      this.actTitleText.textContent = loc.title;
      this.actTitleEl.classList.add('is-visible');
    }
  }

  private buildSnapshot(): PlayerSnapshot {
    const act = this.timeline.getActAt(this.time || 0);
    const locAct = localizeAct(act);
    return {
      mode: this.mode,
      playing: this.playing,
      time: this.mode === 'menu' ? 0 : this.time,
      duration: this.timeline.duration,
      speed: this.speed,
      volume: this.settings.volume,
      muted: this.settings.muted,
      subtitles: this.settings.subtitles,
      voices: this.settings.voices,
      cinema: this.settings.cinema,
      acts: this.timeline.film.acts.map((item) => {
        const loc = localizeAct(item);
        return {
          id: item.id,
          number: loc.number,
          title: loc.title,
          start: item.start,
          duration: item.duration,
        };
      }),
      actNumber: locAct.number,
      actTitle: locAct.title,
    };
  }

  private updatePlayerSnapshot(force = false): void {
    if (!force && this.mode === 'menu') return;
    this.player.update(this.buildSnapshot());
  }

  private maybeSaveProgress(): void {
    const now = performance.now();
    if (now - this.lastSavedAt < 2000) return;
    this.lastSavedAt = now;
    this.saveProgressNow(false);
  }

  private saveProgressNow(completed: boolean): void {
    saveProgress({
      time: this.time,
      actId: this.timeline.getActAt(this.time).id,
      completed,
      updatedAt: Date.now(),
    });
  }

  private setVolume(volume: number): void {
    this.settings.volume = Math.min(1, Math.max(0, volume));
    this.settings.muted = this.settings.volume === 0 ? true : false;
    this.audio.setVolume(this.settings.volume);
    this.audio.setMuted(this.settings.muted);
    saveSettings(this.settings);
    this.updatePlayerSnapshot(true);
  }

  private setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.audio.setMuted(muted);
    saveSettings(this.settings);
    this.updatePlayerSnapshot(true);
    this.player.toast(t(muted ? 'toast.audioOff' : 'toast.audioOn'));
  }

  private setSubtitles(enabled: boolean): void {
    this.settings.subtitles = enabled;
    this.subtitles.setEnabled(enabled);
    saveSettings(this.settings);
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.updatePlayerSnapshot(true);
    this.player.toast(t(enabled ? 'toast.subsOn' : 'toast.subsOff'));
  }

  private setVoices(enabled: boolean): void {
    this.settings.voices = enabled;
    this.audio.setVoicesEnabled(enabled);
    this.dialogue.setVoicesEnabled(enabled);
    saveSettings(this.settings);
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.updatePlayerSnapshot(true);
    this.player.toast(
      enabled
        ? this.audio.voiceAvailable
          ? t('toast.voicesOn')
          : t('toast.voicesUnavailable')
        : t('toast.voicesOff'),
    );
  }

  private setSubtitleSize(size: SubtitleSize): void {
    this.settings.subtitleSize = size;
    this.subtitles.setSize(size);
    saveSettings(this.settings);
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
  }

  private setSpeed(speed: number): void {
    this.speed = speed;
    this.settings.speed = speed;
    saveSettings(this.settings);
    this.updatePlayerSnapshot(true);
  }

  private effectiveLow(): boolean {
    return this.quality.isLow || this.settings.reducedEffects;
  }

  private applyEffectsQuality(): void {
    const low = this.effectiveLow();
    const changed = low !== this.sceneManager.isLow;
    this.sceneManager.applyQuality(low);
    if (changed) this.warmup.rewarm(); // shadows on or off means different shaders
    this.postfx.setLow(low);
    this.postfx.setSize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  }

  private setQuality(quality: QualitySetting): void {
    this.settings.quality = quality;
    saveSettings(this.settings);
    const low = this.quality.setSetting(quality);
    this.applyEffectsQuality();
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.player.toast(t(this.quality.isLow ? 'toast.qualityLow' : 'toast.qualityHigh'));
    if (low) this.lastFrameAt = performance.now();
  }

  private setReducedEffects(enabled: boolean): void {
    this.settings.reducedEffects = enabled;
    saveSettings(this.settings);
    this.applyEffectsQuality();
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.player.toast(t(enabled ? 'toast.reducedOn' : 'toast.reducedOff'));
  }

  private setLanguage(lang: Lang): void {
    if (this.settings.language === lang) return;
    this.settings.language = lang;
    saveSettings(this.settings);
    setUiLanguage(lang);
    this.audio.setLanguage(lang);
    this.subtitles.setLanguage(lang);
    applyI18n();
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.menu.refresh();
    this.actsPanel.refresh();
    this.transcriptPanel.refresh(this.buildTranscript());
    this.extrasPanel.refresh();
    this.updatePlayerSnapshot(true);
    this.player.toast(t('toast.language'));
  }

  private toggleLanguage(): void {
    this.setLanguage(this.settings.language === 'it' ? 'en' : 'it');
  }

  private openActs(): void {
    if (this.mode === 'loading') return;
    const time = this.mode === 'menu' ? (loadProgress()?.time ?? 0) : this.time;
    const currentAct = this.timeline.getActAt(time);
    const acts = this.timeline.film.acts.map((act) => ({
      id: act.id,
      number: act.number,
      title: act.title,
      start: act.start,
      duration: act.duration,
    }));
    this.actsPanel.open(acts, currentAct.id);
  }

  private buildTranscript(): TranscriptSection[] {
    const captions = this.subtitles.getCaptions(this.settings.language);
    return this.timeline.film.acts.map((act) => {
      const loc = localizeAct(act);
      return {
        actId: act.id,
        number: loc.number,
        title: loc.title,
        lines: captions
          .filter((caption) => caption.actId === act.id)
          .map((caption) => ({
            start: caption.start,
            speaker: caption.speaker,
            text: caption.text,
          })),
      };
    });
  }

  private openTranscript(): void {
    if (this.mode === 'loading') return;
    if (this.playing) this.pause();
    this.transcriptPanel.open(this.buildTranscript());
  }

  private shareFilm(): void {
    const url = 'https://lucagandolfi77.github.io/portfolio/projects/l-inventario-della-luna/';
    const data = { title: t('app.shareTitle'), text: t('app.shareText'), url };
    const report = (ok: boolean): void => {
      this.player.toast(t(ok ? 'toast.linkCopied' : 'toast.shareUnavailable'));
    };
    try {
      if (typeof navigator.share === 'function') {
        void navigator
          .share(data)
          .then(() => undefined)
          .catch((error: unknown) => {
            if (error && (error as Error).name === 'AbortError') return;
            this.copyShareLink(url, report);
          });
        return;
      }
    } catch {
      // Fall through to clipboard copy.
    }
    this.copyShareLink(url, report);
  }

  private copyShareLink(url: string, report: (ok: boolean) => void): void {
    if (typeof navigator.clipboard?.writeText === 'function') {
      void navigator.clipboard
        .writeText(url)
        .then(() => report(true))
        .catch(() => report(this.legacyCopy(url)));
      return;
    }
    report(this.legacyCopy(url));
  }

  private legacyCopy(text: string): boolean {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }

  private setCinema(enabled: boolean): void {
    this.settings.cinema = enabled;
    saveSettings(this.settings);
    this.app.dataset.cinema = enabled ? 'on' : 'off';
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.updatePlayerSnapshot(true);
    if (enabled) {
      void this.requestFullscreen();
      this.player.toast(t('toast.cinemaOn'));
    } else {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      this.player.toast(t('toast.cinemaOff'));
    }
  }

  private toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void this.requestFullscreen();
    }
  }

  private async requestFullscreen(): Promise<void> {
    try {
      if (!document.fullscreenElement) {
        await this.app.requestFullscreen();
      }
    } catch {
      this.player.toast(t('toast.fullscreenUnavailable'));
    }
  }

  private openSettings(): void {
    if (this.mode === 'loading') return;
    this.settingsPanel.sync(this.settings, this.audio.voiceStatus);
    this.settingsPanel.open(this.audio.voiceStatus);
    this.app.dataset.ui = 'visible';
  }

  private renderOnce(): void {
    if (!this.renderer) return;
    const actId = this.mode === 'menu' ? 'atto3' : this.timeline.getActAt(this.time).id;
    const renderTime = this.mode === 'menu' ? this.menuTime : this.time;
    this.postfx.render(renderTime, actId);
  }

  private bindWindowEvents(): void {
    window.addEventListener('resize', () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.camera.aspect = width / Math.max(1, height);
      this.cameraDirector.refreshLens();
      this.sceneManager.setRendererSize(width, height);
      this.postfx.setSize(width, height, window.devicePixelRatio || 1);
      if (this.mode === 'film' || this.mode === 'menu') this.renderOnce();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing) {
        this.pause();
      }
    });

    window.addEventListener('beforeunload', () => {
      if (this.mode === 'film') this.saveProgressNow(false);
    });

    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.playing = false;
      this.audio.pause();
      void this.releaseWakeLock();
      this.player.toast(t('toast.contextLost'), 5000);
    });

    this.canvas.addEventListener('webglcontextrestored', () => {
      this.player.toast(t('toast.contextRestored'));
      this.renderOnce();
    });

    window.addEventListener('fullscreenchange', () => {
      this.updatePlayerSnapshot(true);
    });
  }

  private exposeDebugApi(): void {
    if (this.debugReady) return;
    this.debugReady = true;

    (window as unknown as { __INVENTARIO_LUNA__: unknown }).__INVENTARIO_LUNA__ = {
      getState: () => ({
        mode: this.mode,
        time: this.time,
        playing: this.playing,
        speed: this.speed,
        stage: this.currentStageId,
        act: this.timeline.getActAt(this.time).id,
        beat: this.timeline.getBeatAt(this.time).id,
        duration: this.timeline.duration,
        subtitles: this.settings.subtitles,
        voices: this.settings.voices,
        cinema: this.settings.cinema,
        volume: this.settings.volume,
        muted: this.settings.muted,
        captions: this.subtitles.count,
        language: this.settings.language,
        reducedEffects: this.settings.reducedEffects,
        wakeLock: Boolean(this.wakeLock),
      }),
      start: (time = 0) => this.startFilm(time),
      seek: (time: number) => this.seek(time),
      play: () => this.togglePlay(),
      pause: () => this.pause(),
      restart: () => this.restart(),
      menu: () => this.showMenu(),
      setCinema: (enabled: boolean) => this.setCinema(enabled),
      setLanguage: (lang: Lang) => this.setLanguage(lang),
      openActs: () => this.openActs(),
      openExtras: () => this.extrasPanel.open('gallery'),
      openTranscript: () => this.openTranscript(),
      share: () => this.shareFilm(),
      transcriptText: () => this.transcriptPanel.isOpen,
      scene: this.sceneManager.scene,
      camera: this.camera,
      audio: () => this.audio.getState(),
      screenshotState: () => ({
        time: this.time,
        stage: this.currentStageId,
        act: this.timeline.getActAt(this.time).id,
        beat: this.timeline.getBeatAt(this.time).id,
      }),
    };
  }

  /** Shows that an act could not be loaded; a tap on the loading screen tries again. */
  private showRetry(retry: () => void): void {
    const previous = this.mode;
    this.showFatalError(t('loading.unavailable'));
    const again = (): void => {
      this.loadingEl.removeEventListener('click', again);
      this.loadingFill.style.background = '';
      this.mode = previous;
      retry();
    };
    this.loadingEl.addEventListener('click', again);
  }

  private showFatalError(message: string): void {
    this.loadingStatus.textContent = message;
    this.loadingFill.style.width = '100%';
    this.loadingFill.style.background = '#a6524b';
    this.loadingEl.classList.remove('is-done');
    this.loadingEl.setAttribute('aria-hidden', 'false');
    this.mode = 'loading';
  }
}
