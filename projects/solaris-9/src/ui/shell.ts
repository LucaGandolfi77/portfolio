import { cinemaScore } from '../audio/cinema-score';
import type { ProgressStore } from '../core/progress-store';
import { getLocale, onLocaleChange, setLocale, t } from '../i18n';
import type { PlatformBridge } from '../platform/native-bridge';
import { CharacterStageModule } from '../render/character-stage';
import { DioramaStageModule } from '../render/diorama-sets';
import { PlanetGlobeModule } from '../render/planet-globe';
import type { StageEngine } from '../render/stage-engine';
import { TheaterStageModule } from '../render/theater-stage';
import { TrailerDirectorModule } from '../render/trailer-director';
import { CastHud } from './cast-hud';
import { LenticularVaultView } from './lenticular-vault';
import { PlanetHud } from './planet-hud';
import { PremiereStudioView } from './premiere-studio';
import { TrailerHud } from './trailer-hud';

export type AppTab = 'stage' | 'planet' | 'trailer' | 'vault' | 'premiere';

export class SolarisShell {
  private readonly appRoot: HTMLElement;
  private readonly header = document.createElement('header');
  private readonly workspace = document.createElement('main');
  private readonly bottomNav = document.createElement('nav');
  private activeTab: AppTab = 'stage';
  private showSettings = false;
  private toastEl: HTMLElement | null = null;
  private toastTimer = 0;

  private readonly castStage: CharacterStageModule;
  private readonly castHud: CastHud;
  private readonly globeStage: PlanetGlobeModule;
  private readonly dioramaStage: DioramaStageModule;
  private readonly planetHud: PlanetHud;
  private readonly trailerStage: TrailerDirectorModule;
  private readonly trailerHud: TrailerHud;
  private readonly vaultView: LenticularVaultView;
  private readonly theaterStage: TheaterStageModule;
  private readonly premiereView: PremiereStudioView;

  constructor(
    appRoot: HTMLElement,
    private readonly engine: StageEngine,
    private readonly progress: ProgressStore,
    private readonly bridge: PlatformBridge
  ) {
    this.appRoot = appRoot;
    this.header.className = 'top-header glass-bar interactive';
    this.workspace.className = 'hud-workspace';
    this.bottomNav.className = 'bottom-nav glass-bar interactive';

    this.castStage = new CharacterStageModule(engine, (pins) => this.castHud.updateCallouts(pins));
    this.castHud = new CastHud(this.castStage, bridge);

    this.globeStage = new PlanetGlobeModule((biomeId) => this.planetHud.enterBiome(biomeId));
    this.dioramaStage = new DioramaStageModule((spot) => this.planetHud.handleScanSpot(spot));
    this.planetHud = new PlanetHud(
      engine,
      this.globeStage,
      this.dioramaStage,
      progress,
      bridge,
      (msg) => this.showToast(msg)
    );

    this.trailerStage = new TrailerDirectorModule((timeSec, playing) =>
      this.trailerHud.onTimelineTick(timeSec, playing)
    );
    this.trailerHud = new TrailerHud(this.trailerStage, progress, bridge);

    this.vaultView = new LenticularVaultView(progress, bridge);
    this.theaterStage = new TheaterStageModule();
    this.premiereView = new PremiereStudioView(this.theaterStage, progress, bridge, (msg) =>
      this.showToast(msg)
    );

    this.appRoot.append(this.header, this.workspace, this.bottomNav);
    onLocaleChange(() => this.refreshAll());
    this.switchTab('stage');
  }

  private showToast(msg: string): void {
    this.toastEl?.remove();
    clearTimeout(this.toastTimer);
    const el = document.createElement('div');
    el.className = 'toast-banner';
    el.textContent = msg;
    document.body.appendChild(el);
    this.toastEl = el;
    this.toastTimer = window.setTimeout(() => el.remove(), 2600);
  }

  private switchTab(tab: AppTab): void {
    this.activeTab = tab;
    this.bridge.hapticImpact('light');
    cinemaScore.playUiTick();

    this.workspace.innerHTML = '';
    if (tab === 'stage') {
      this.engine.setModule(this.castStage);
      this.workspace.appendChild(this.castHud.getElement());
    } else if (tab === 'planet') {
      this.planetHud.returnToGlobe();
      this.workspace.appendChild(this.planetHud.getElement());
    } else if (tab === 'trailer') {
      this.engine.setModule(this.trailerStage);
      this.workspace.appendChild(this.trailerHud.getElement());
    } else if (tab === 'vault') {
      this.vaultView.render();
      this.workspace.appendChild(this.vaultView.getElement());
    } else if (tab === 'premiere') {
      this.engine.setModule(this.theaterStage);
      this.premiereView.render();
      this.workspace.appendChild(this.premiereView.getElement());
    }

    if (this.showSettings) {
      this.renderSettingsModal();
    }

    this.renderChrome();
  }

  private refreshAll(): void {
    this.renderChrome();
    this.castHud.render();
    this.planetHud.render();
    this.trailerHud.renderControls();
    this.vaultView.render();
    this.premiereView.render();
  }

  private renderSettingsModal(): void {
    const dict = t();
    const state = this.progress.getState();
    const modal = document.createElement('div');
    modal.className = 'modal-overlay glass-bar';
    modal.style.cssText = 'position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;gap:12px;';
    modal.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:15px;color:var(--accent-flora);">${dict.common.settings}</strong>
        <button class="pill-btn" data-role="close">${dict.common.close}</button>
      </div>
      <label style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;border-radius:12px;background:rgba(15,25,48,0.65);">
        <div>
          <div style="font-size:13px;font-weight:700;">${dict.common.showcaseMode}</div>
          <div style="font-size:11px;color:var(--text-muted);">${dict.common.showcaseHint}</div>
        </div>
        <input type="checkbox" data-role="showcase" ${state.showcaseMode ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent-flora);" />
      </label>
      <button class="pill-btn" data-role="reset">${dict.common.resetProgress}</button>
    `;

    (modal.querySelector('[data-role="close"]') as HTMLButtonElement).onclick = () => {
      this.showSettings = false;
      modal.remove();
    };
    (modal.querySelector('[data-role="showcase"]') as HTMLInputElement).onchange = (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.progress.setShowcaseMode(checked);
      this.vaultView.render();
    };
    (modal.querySelector('[data-role="reset"]') as HTMLButtonElement).onclick = () => {
      this.progress.reset();
      this.refreshAll();
    };

    this.workspace.appendChild(modal);
  }

  private renderChrome(): void {
    const dict = t();
    const loc = getLocale();
    const muted = cinemaScore.isMuted();

    this.header.innerHTML = `
      <div class="brand-lockup">
        <span class="brand-dot"></span>
        <div class="brand-titles">
          <span class="brand-studio">${dict.studioBadge}</span>
          <span class="brand-film">${dict.appTitle} · ${dict.appSubtitle}</span>
        </div>
      </div>
      <div class="header-actions">
        <button class="pill-btn" data-role="lang" aria-label="Language">${loc.toUpperCase()}</button>
        <button class="pill-btn" data-role="audio" aria-label="Audio">${muted ? '🔇' : '🔊'}</button>
        <button class="pill-btn" data-role="settings" aria-label="Settings">⚙</button>
      </div>
    `;

    (this.header.querySelector('[data-role="lang"]') as HTMLButtonElement).onclick = () => {
      setLocale(loc === 'en' ? 'it' : 'en');
    };
    (this.header.querySelector('[data-role="audio"]') as HTMLButtonElement).onclick = () => {
      const next = !cinemaScore.isMuted();
      cinemaScore.setMuted(next);
      this.progress.setAudioMuted(next);
      this.renderChrome();
    };
    (this.header.querySelector('[data-role="settings"]') as HTMLButtonElement).onclick = () => {
      this.showSettings = !this.showSettings;
      if (this.showSettings) {
        this.renderSettingsModal();
      } else {
        this.workspace.querySelector('.modal-overlay')?.remove();
      }
    };

    const tabs: Array<{ id: AppTab; ico: string; label: string }> = [
      { id: 'stage', ico: '🤖', label: dict.tabs.stage },
      { id: 'planet', ico: '🪐', label: dict.tabs.planet },
      { id: 'trailer', ico: '🎬', label: dict.tabs.trailer },
      { id: 'vault', ico: '✦', label: dict.tabs.vault },
      { id: 'premiere', ico: '🎟', label: dict.tabs.premiere },
    ];

    this.bottomNav.innerHTML = '';
    for (const item of tabs) {
      const btn = document.createElement('button');
      btn.className = `nav-tab ${this.activeTab === item.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="nav-ico">${item.ico}</span><span>${item.label}</span>`;
      btn.onclick = () => this.switchTab(item.id);
      this.bottomNav.appendChild(btn);
    }
  }
}
