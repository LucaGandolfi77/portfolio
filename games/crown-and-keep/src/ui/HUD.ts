import {
  AGE_COST,
  BUILDING_DEFS,
  PLAYER_NAMES,
  PLAYER_TEAM_NAMES,
  TECH_DEFS,
  UNIT_DEFS,
} from '../core/config';
import { AGE_NAMES } from '../core/types';
import { AI_PROFILES, DIFFICULTIES } from '../core/difficulty';
import { CAMPAIGN } from '../campaign/scenarios';
import { canAfford, costToText, formatTime } from '../core/math';
import type {
  Age,
  Building,
  BuildingKind,
  MatchSummary,
  ResourceType,
  Stance,
  TechId,
  Unit,
  UnitKind,
} from '../core/types';
import type { HudGame } from '../core/uiTypes';
import { buildingIcon, icon, resourceIcon, unitIcon } from './icons';
import { Minimap } from './Minimap';

const RESOURCES: ResourceType[] = ['food', 'wood', 'gold', 'stone'];

export class HUD {
  private readonly game: HudGame;
  private readonly uiRoot: HTMLElement;
  private readonly fxLayer: HTMLElement;
  private readonly minimap: Minimap;
  private readonly panelContent: HTMLElement;
  private readonly minimapCanvas!: HTMLCanvasElement;
  private buildOpen = false;
  private buildTab: 'economy' | 'military' = 'economy';
  private lastPanelKey = '';
  private lastMissionKey = '';
  private missionCollapsed = false;
  private lastPanelRender = 0;
  private lastTopbarRender = 0;
  private lastMinimapRender = 0;
  private lastState = '';
  private lastSelectionKey = '';
  private toasts: HTMLElement[] = [];
  private floats: HTMLElement[] = [];
  private flashTimer = 0;
  private surrenderArmed = false;
  private surrenderTimer = 0;
  private lastMenuSaveSignature = '';

  constructor(uiRoot: HTMLElement, fxLayer: HTMLElement, game: HudGame) {
    this.game = game;
    this.uiRoot = uiRoot;
    this.fxLayer = fxLayer;
    uiRoot.innerHTML = this.template();
    this.panelContent = uiRoot.querySelector<HTMLElement>('#panel-content')!;
    this.minimapCanvas = uiRoot.querySelector<HTMLCanvasElement>('#minimap')!;
    this.minimap = new Minimap(this.minimapCanvas, {
      world: () => this.game.world,
      camera: () => this.game.cameraRig,
      selection: () => this.game.selection,
    });
    this.bindEvents();
    this.syncState(true);
    this.renderTopbar();
    this.renderPauseSettings();
    this.renderMenu();
  }

  private template(): string {
    return `
      <div class="hud" data-state="loading">
        <div class="hud-vignette" aria-hidden="true"></div>
        <div class="under-attack-flash" aria-hidden="true"></div>

        <header class="topbar hud-panel">
          <div class="resource-strip">
            ${RESOURCES.map(
              (resource) => `
              <div class="resource-chip" data-resource-chip="${resource}" title="${resource}">
                ${resourceIcon(resource)}
                <span class="resource-value" data-resource="${resource}">0</span>
              </div>`,
            ).join('')}
            <div class="resource-chip pop-chip" data-pop-chip title="Population">
              ${icon('pop')}
              <span class="resource-value"><b data-pop>0</b><em>/</em><span data-popcap>0</span></span>
            </div>
          </div>
          <div class="top-meta">
            <div class="age-badge" data-age-badge title="Current Age">
              ${icon('crown')}
              <span data-age>Dark Age</span>
            </div>
            <div class="match-clock">${icon('clock')}<span data-clock>00:00</span></div>
            <button class="icon-button pause-button" data-action="pause" aria-label="Pause and settings">${icon('settings')}</button>
          </div>
        </header>

        <div class="quick-cluster">
          <button class="quick-button" data-action="idle" aria-label="Cycle idle villagers" title="Idle villager">
            <span class="quick-icon">${icon('idle')}</span>
            <span class="quick-badge" data-idle-count>0</span>
            <small>Idle</small>
          </button>
          <button class="quick-button" data-action="army" aria-label="Select all military" title="Select all military">
            <span class="quick-icon">${icon('army')}</span>
            <span class="quick-badge" data-army-count>0</span>
            <small>Army</small>
          </button>
          <div class="group-bar" role="group" aria-label="Control groups. Tap to recall, press and hold to assign the current selection.">
            ${[1, 2, 3, 4, 5].map((n) => `<button class="group-chip" data-group="${n}" aria-label="Control group ${n}" title="Group ${n}: tap to select, hold to assign (key ${n}; Shift+${n} assigns)"><b>${n}</b><span data-group-size="${n}"></span></button>`).join('')}
          </div>
        </div>

        <aside class="mission-card hud-panel" data-mission-card hidden></aside>

        <aside class="minimap-panel hud-panel">
          <div class="minimap-topline"><span>Realm</span><span class="minimap-sub">Tap to scout</span></div>
          <div class="minimap-frame">
            <canvas id="minimap" aria-label="Minimap; tap to move the camera"></canvas>
            <div class="minimap-corner tl"></div><div class="minimap-corner tr"></div>
            <div class="minimap-corner bl"></div><div class="minimap-corner br"></div>
          </div>
          <div class="minimap-tools">
            <button class="mini-tool" data-action="home" title="Jump to Town Center">${icon('towncenter')}</button>
            <span class="minimap-help">Drag or tap</span>
            <button class="mini-tool" data-action="zoom-out" title="Zoom out">${icon('zoomOut')}</button>
            <button class="mini-tool" data-action="zoom-in" title="Zoom in">${icon('zoomIn')}</button>
          </div>
        </aside>

        <div class="action-rail">
          <button class="rail-button" data-action="attack-move" title="Attack-move (M)">
            ${icon('attackMove')}<span>Attack</span>
          </button>
          <button class="rail-button" data-action="marquee" title="Marquee selection (V)">
            ${icon('target')}<span>Marquee</span>
          </button>
          <button class="rail-button" data-action="stop" title="Stop (X)">
            ${icon('stop')}<span>Stop</span>
          </button>
        </div>

        <section class="command-panel hud-panel">
          <div id="panel-content" class="panel-content"></div>
        </section>

        <div class="mode-banner" hidden>
          <span class="mode-icon">${icon('info')}</span>
          <span class="mode-text"></span>
          <button class="small-ghost" data-action="cancel-mode">Cancel</button>
        </div>

        <div class="toast-stack" aria-live="polite"></div>
        <div class="fps-debug" hidden></div>
      </div>

      <div class="overlay-root">
        <section class="overlay menu-overlay" data-overlay="menu" hidden>
          <div class="menu-atmosphere"></div>
          <div class="menu-frame">
            <div class="menu-crest" aria-hidden="true">${icon('crown')}</div>
            <p class="eyebrow">A MEDIEVAL REAL-TIME SKIRMISH</p>
            <h1 class="game-title">Crown <span>&amp;</span> Keep</h1>
            <p class="menu-lede">
              Raise a settlement from the wilds. Fell timber, mine the hills, advance through three Ages,
              and break the Iron Banner before its warbands break you.
            </p>
            <div class="difficulty-pick" role="group" aria-label="Rival difficulty">
              <span class="difficulty-label">Rival · applies to new skirmishes</span>
              <div class="segmented difficulty-select">
                ${DIFFICULTIES.map((d) => `<button data-action="difficulty" data-difficulty="${d}" title="${AI_PROFILES[d].blurb}">${AI_PROFILES[d].label}</button>`).join('')}
              </div>
              <small class="difficulty-blurb" data-difficulty-blurb></small>
            </div>
            <div class="menu-actions">
              <button class="primary menu-main-button" data-action="new-game">
                ${icon('sword')} Begin New Skirmish
              </button>
              <button class="secondary menu-main-button continue-button" data-action="continue-game">
                ${icon('save')} Continue Skirmish
                <small class="continue-detail">No realm saved</small>
              </button>
            </div>
            <div class="menu-actions menu-secondary-actions">
              <button class="secondary menu-main-button" data-action="start-mission" data-mission="tutorial">
                ${icon('target')} Interactive Tutorial
              </button>
              <button class="secondary menu-main-button" data-action="open-campaign">
                ${icon('crown')} Campaign
              </button>
            </div>
            <div class="menu-features">
              <span>${icon('food')} Four resources</span>
              <span>${icon('crown')} Three Ages</span>
              <span>${icon('army')} Counter-based armies</span>
              <span>${icon('eye')} Fog of war</span>
            </div>
            <div class="menu-grid">
              <div class="how-card">
                <h3>${icon('target')} Command</h3>
                <p>Tap a villager or building to select. Tap a resource to gather, a foundation to build, or an enemy to attack.</p>
              </div>
              <div class="how-card">
                <h3>${icon('move')} Navigate</h3>
                <p>Drag to pan. Pinch to zoom. Tap the minimap to leap across the realm. Use Attack-move for a cautious advance.</p>
              </div>
              <div class="how-card">
                <h3>${icon('house')} Prosper</h3>
                <p>Keep houses ahead of your population. Reach the Town Center to advance Ages and unlock a wider army.</p>
              </div>
            </div>
            <p class="menu-foot">Built for touch · offline-ready PWA · auto-saves your skirmish</p>
          </div>
        </section>

        <section class="overlay pause-overlay" data-overlay="pause" hidden>
          <div class="modal-card pause-card">
            <div class="modal-heading">
              <span class="modal-icon">${icon('pause')}</span>
              <div><p class="eyebrow">SKIRMISH</p><h2>Paused</h2></div>
            </div>
            <div class="settings-block">
              <div class="setting-row">
                <div><strong>Graphics quality</strong><span>Pixel ratio and effects density</span></div>
                <div class="segmented quality-select" role="group" aria-label="Graphics quality">
                  <button data-action="quality" data-quality="low">Low</button>
                  <button data-action="quality" data-quality="medium">Medium</button>
                  <button data-action="quality" data-quality="high">High</button>
                </div>
              </div>
              <div class="setting-row">
                <div><strong>Sound</strong><span>Procedural effects &amp; ambience</span></div>
                <div class="toggle-group">
                  <button class="toggle-button" data-action="toggle-audio">${icon('sound')}<span>On</span></button>
                  <button class="toggle-button" data-action="toggle-haptics">${icon('vibrate')}<span>Haptics</span></button>
                </div>
              </div>
              <div class="setting-row volume-row">
                <div><strong>Volume</strong><span>Master output</span></div>
                <input class="volume-slider" type="range" min="0" max="1" step="0.05" value="0.75" aria-label="Master volume" />
              </div>
            </div>
            <div class="pause-actions">
              <button class="primary wide" data-action="resume">${icon('play')} Resume Skirmish</button>
              <button class="secondary" data-action="restart">${icon('restart')} Restart</button>
              <button class="danger" data-action="surrender">${icon('surrender')} Surrender</button>
            </div>
            <div class="pause-footer">
              <button class="text-button" data-action="return-menu">Return to menu</button>
              <span>Progress auto-saves to this device.</span>
            </div>
          </div>
        </section>

        <section class="overlay campaign-overlay" data-overlay="campaign" hidden>
          <div class="modal-card campaign-card">
            <div class="campaign-head">
              <div><p class="eyebrow">AZURE CROWN VS IRON BANNER</p><h2>Campaign</h2></div>
              <button class="icon-button" data-action="close-campaign" aria-label="Close campaign">${icon('close')}</button>
            </div>
            <div class="campaign-list" data-campaign-list></div>
          </div>
        </section>

        <section class="overlay summary-overlay" data-overlay="summary" hidden>
          <div class="modal-card summary-card">
            <div id="summary-body"></div>
          </div>
        </section>
      </div>
    `;
  }

  private bindEvents(): void {
    this.uiRoot.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest<HTMLButtonElement>('[data-action]');
      if (!button || button.disabled) return;
      const action = button.dataset.action;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      this.handleAction(action, button);
    });
    this.bindGroupChips();
    this.uiRoot.addEventListener('pointerdown', (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.hud-panel, .action-rail, .quick-cluster, .mode-banner, .placement-bar, .overlay')) {
        event.stopPropagation();
      }
    });
    this.uiRoot.querySelector<HTMLInputElement>('.volume-slider')?.addEventListener('input', (event) => {
      const value = Number((event.target as HTMLInputElement).value);
      this.game.setVolume(value);
      this.renderPauseSettings();
    });
  }

  /** Tap = recall, long press = assign. Handled on pointer events so touch and mouse behave alike. */
  private bindGroupChips(): void {
    const LONG_MS = 480;
    let timer = 0;
    let longFired = false;
    this.uiRoot.addEventListener('pointerdown', (event) => {
      const chip = (event.target as HTMLElement | null)?.closest<HTMLElement>('.group-chip');
      if (!chip) return;
      const slot = Number(chip.dataset.group);
      longFired = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        longFired = true;
        this.game.assignGroup(slot, false);
      }, LONG_MS);
    });
    const finish = (event: PointerEvent, cancelled: boolean): void => {
      window.clearTimeout(timer);
      const chip = (event.target as HTMLElement | null)?.closest<HTMLElement>('.group-chip');
      if (!chip || cancelled || longFired) return;
      this.game.recallGroup(Number(chip.dataset.group));
    };
    this.uiRoot.addEventListener('pointerup', (event) => finish(event, false));
    this.uiRoot.addEventListener('pointercancel', (event) => finish(event, true));
    this.uiRoot.addEventListener('contextmenu', (event) => {
      if ((event.target as HTMLElement | null)?.closest('.group-chip')) event.preventDefault();
    });
  }

  private handleAction(action: string, button: HTMLButtonElement): void {
    switch (action) {
      case 'pause':
        this.game.togglePause();
        break;
      case 'resume':
        this.game.resume();
        break;
      case 'new-game':
        this.game.newGame();
        break;
      case 'continue-game':
        this.game.continueGame();
        break;
      case 'restart':
        this.game.restart();
        break;
      case 'start-mission': {
        const id = button.dataset.mission;
        if (id) {
          this.setCampaignOpen(false);
          this.game.startMission(id);
        }
        break;
      }
      case 'open-campaign':
        this.renderCampaign();
        this.setCampaignOpen(true);
        break;
      case 'close-campaign':
        this.setCampaignOpen(false);
        break;
      case 'toggle-mission':
        this.missionCollapsed = !this.missionCollapsed;
        this.lastMissionKey = '';
        break;
      case 'next-mission': {
        const next = this.game.nextMissionId();
        if (next) this.game.startMission(next);
        break;
      }
      case 'return-menu':
        this.game.returnToMenu();
        break;
      case 'idle':
        this.game.cycleIdleVillager();
        break;
      case 'army':
        this.game.selectAllMilitary();
        break;
      case 'attack-move':
        this.game.toggleAttackMove();
        break;
      case 'marquee':
        this.game.toggleMarquee();
        break;
      case 'stop':
        this.game.stopSelected();
        break;
      case 'zoom-in':
        this.game.cameraRig.zoomBy(1.18);
        break;
      case 'zoom-out':
        this.game.cameraRig.zoomBy(1 / 1.18);
        break;
      case 'home':
        this.game.focusOnTownCenter();
        break;
      case 'cancel-mode':
        this.game.cancelCommandMode();
        break;
      case 'cancel-placement':
        this.game.cancelPlacement();
        break;
      case 'confirm-placement':
        this.game.confirmPlacement();
        break;
      case 'toggle-build':
        this.buildOpen = !this.buildOpen;
        this.forcePanelRefresh();
        if (this.buildOpen) this.scrollBuildIntoView();
        else this.panelContent.scrollTop = 0;
        break;
      case 'build-tab':
        this.buildTab = button.dataset.tab === 'military' ? 'military' : 'economy';
        this.forcePanelRefresh();
        this.scrollBuildIntoView();
        break;
      case 'build': {
        const kind = button.dataset.kind as BuildingKind | undefined;
        if (kind) this.game.startPlacement(kind);
        break;
      }
      case 'train': {
        const kind = button.dataset.kind as UnitKind | undefined;
        if (kind) this.game.train(kind);
        break;
      }
      case 'research': {
        const tech = button.dataset.tech as TechId | undefined;
        if (tech) this.game.research(tech);
        break;
      }
      case 'advance-age':
        this.game.advanceAge();
        break;
      case 'stance': {
        const stance = button.dataset.stance as Stance | undefined;
        if (stance) this.game.setStance(stance);
        break;
      }
      case 'garrison':
        this.game.beginGarrison();
        break;
      case 'ungarrison':
        this.game.ungarrisonSelected();
        break;
      case 'rally':
        this.game.beginRally();
        break;
      case 'cancel-queue': {
        const index = Number(button.dataset.index ?? -1);
        if (index >= 0) this.game.cancelQueue(index);
        break;
      }
      case 'deselect':
        this.game.clearSelection();
        break;
      case 'difficulty': {
        const level = button.dataset.difficulty;
        if (level === 'easy' || level === 'normal' || level === 'hard') {
          this.game.setDifficulty(level);
          this.renderPauseSettings();
        }
        break;
      }
      case 'quality': {
        const quality = button.dataset.quality;
        if (quality === 'low' || quality === 'medium' || quality === 'high') {
          this.game.setQuality(quality);
          this.renderPauseSettings();
        }
        break;
      }
      case 'toggle-audio':
        this.game.toggleAudio();
        this.renderPauseSettings();
        break;
      case 'toggle-haptics':
        this.game.toggleHaptics();
        this.renderPauseSettings();
        break;
      case 'surrender': {
        if (!this.surrenderArmed) {
          this.surrenderArmed = true;
          button.classList.add('armed');
          button.innerHTML = `${icon('surrender')} Tap again to confirm`;
          window.clearTimeout(this.surrenderTimer);
          this.surrenderTimer = window.setTimeout(() => {
            this.surrenderArmed = false;
            this.renderPauseSettings();
          }, 3200);
        } else {
          this.surrenderArmed = false;
          this.game.surrender();
        }
        break;
      }
      default:
        break;
    }
  }

  update(dt: number, realNow: number): void {
    const state = this.game.state;
    if (state !== this.lastState) {
      this.lastState = state;
      this.syncState();
    }
    this.updateFloatingTimers(realNow);
    if (state !== 'playing' && state !== 'paused') {
      if (state === 'menu') this.updateMenuSave();
      if (state === 'matchover') this.renderSummary();
      return;
    }
    if (realNow - this.lastTopbarRender > 0.1) {
      this.lastTopbarRender = realNow;
      this.renderTopbar();
    }
    if (realNow - this.lastMinimapRender > 0.12) {
      this.lastMinimapRender = realNow;
      this.minimap.render(realNow * 1000);
    }
    this.renderMission();
    const selectionKey = this.selectionKey();
    if (selectionKey !== this.lastSelectionKey) {
      this.lastSelectionKey = selectionKey;
      this.panelContent.scrollTop = 0;
      this.forcePanelRefresh();
    }
    const signature = this.panelSignature();
    if (signature !== this.lastPanelKey) {
      this.lastPanelKey = signature;
      if (this.game.placement) this.panelContent.scrollTop = 0;
      this.forcePanelRefresh();
    } else if (realNow - this.lastPanelRender > 0.22) {
      this.lastPanelRender = realNow;
      this.updatePanelDynamics();
      this.renderModes();
    }
    void dt;
  }

  private syncState(force = false): void {
    const state = this.game.state;
    const hud = this.uiRoot.querySelector<HTMLElement>('.hud');
    if (hud) hud.dataset.state = state;
    const overlays: Array<[string, boolean]> = [
      ['menu', state === 'menu'],
      ['pause', state === 'paused'],
      ['summary', state === 'matchover'],
    ];
    for (const [name, visible] of overlays) {
      const overlay = this.uiRoot.querySelector<HTMLElement>(`[data-overlay="${name}"]`);
      if (overlay) overlay.hidden = !visible;
    }
    if (state === 'menu') this.renderMenu();
    if (state === 'paused') {
      this.renderPauseSettings();
      this.surrenderArmed = false;
    }
    if (state === 'matchover') this.renderSummary();
    if (state === 'playing' || force) {
      this.forcePanelRefresh();
    }
  }

  private renderTopbar(): void {
    const world = this.game.world;
    if (!world) return;
    const bank = world.getBank(0);
    for (const resource of RESOURCES) {
      const el = this.uiRoot.querySelector<HTMLElement>(`[data-resource="${resource}"]`);
      if (el) el.textContent = Math.floor(bank[resource]).toString();
      const chip = this.uiRoot.querySelector<HTMLElement>(`[data-resource-chip="${resource}"]`);
      if (chip) chip.classList.toggle('low', bank[resource] < 30);
    }
    const pop = world.population(0);
    const cap = world.popCap(0);
    const popEl = this.uiRoot.querySelector<HTMLElement>('[data-pop]');
    const capEl = this.uiRoot.querySelector<HTMLElement>('[data-popcap]');
    if (popEl) popEl.textContent = pop.toString();
    if (capEl) capEl.textContent = cap.toString();
    this.uiRoot.querySelector<HTMLElement>('[data-pop-chip]')?.classList.toggle('capped', pop >= cap);
    const ageEl = this.uiRoot.querySelector<HTMLElement>('[data-age]');
    if (ageEl) ageEl.textContent = AGE_NAMES[bank.age];
    const clockEl = this.uiRoot.querySelector<HTMLElement>('[data-clock]');
    if (clockEl) clockEl.textContent = formatTime(world.time);
    const idle = world.getIdleVillagers(0).length;
    const army = world.getMilitary(0).length;
    const idleEl = this.uiRoot.querySelector<HTMLElement>('[data-idle-count]');
    const armyEl = this.uiRoot.querySelector<HTMLElement>('[data-army-count]');
    for (let slot = 1; slot <= 5; slot++) {
      const sizeEl = this.uiRoot.querySelector<HTMLElement>(`[data-group-size="${slot}"]`);
      const size = this.game.groupSize(slot);
      if (sizeEl) sizeEl.textContent = size > 0 ? size.toString() : '';
      sizeEl?.closest('.group-chip')?.classList.toggle('filled', size > 0);
    }
    if (idleEl) idleEl.textContent = idle.toString();
    if (armyEl) armyEl.textContent = army.toString();
    const idleButton = this.uiRoot.querySelector<HTMLButtonElement>('[data-action="idle"]');
    const armyButton = this.uiRoot.querySelector<HTMLButtonElement>('[data-action="army"]');
    if (idleButton) idleButton.disabled = idle === 0;
    if (armyButton) armyButton.disabled = army === 0;
    const railAttack = this.uiRoot.querySelector<HTMLElement>('[data-action="attack-move"]');
    const railMarquee = this.uiRoot.querySelector<HTMLElement>('[data-action="marquee"]');
    railAttack?.classList.toggle('active', this.game.commandMode === 'attackMove');
    railMarquee?.classList.toggle('active', this.game.marqueeMode);
  }

  private renderModes(): void {
    const banner = this.uiRoot.querySelector<HTMLElement>('.mode-banner');
    const text = this.uiRoot.querySelector<HTMLElement>('.mode-text');
    if (!banner || !text) return;
    let message = '';
    if (this.game.commandMode === 'attackMove') message = 'Attack-move — tap a destination on the battlefield.';
    else if (this.game.commandMode === 'garrison') message = 'Garrison — tap one of your Town Centers.';
    else if (this.game.commandMode === 'rally') message = 'Rally point — tap where new units should gather.';
    else if (this.game.marqueeMode) message = 'Marquee enabled — drag a box around your troops.';
    banner.hidden = message === '' || !!this.game.placement;
    text.textContent = message;
  }

  private forcePanelRefresh(): void {
    this.lastPanelRender = -999;
    this.lastPanelKey = this.panelSignature();
    this.renderPanel();
    this.renderModes();
    this.renderTopbar();
  }

  private panelSignature(): string {
    const unitPart = [...this.game.selection.units]
      .sort((a, b) => a - b)
      .map((id) => {
        const unit = this.game.world.getUnit(id);
        return unit ? `${id}:${unit.kind}:${unit.stance}:${unit.phase === 'dead' ? 'x' : 'a'}` : `${id}:x`;
      })
      .join(',');
    const buildingPart = [...this.game.selection.buildings]
      .sort((a, b) => a - b)
      .map((id) => {
        const b = this.game.world.getBuilding(id);
        if (!b) return `${id}:x`;
        return [
          id,
          b.complete ? 'c' : 'b',
          b.queue.length,
          b.queue[0]?.unit ?? '',
          b.research?.id ?? '',
          b.research ? Math.floor((b.research.progress / b.research.time) * 10) : '',
          b.ageResearch?.targetAge ?? '',
          b.ageResearch ? Math.floor((b.ageResearch.progress / b.ageResearch.time) * 10) : '',
          b.garrison.length,
          b.complete ? '' : Math.floor(b.progress * 20),
        ].join(':');
      })
      .join(',');
    return `${this.lastMissionKey.length}:${this.lastMissionKey.slice(-40)}|${unitPart}|${buildingPart}|${this.buildOpen}|${this.buildTab}|${this.game.commandMode}|${this.game.marqueeMode}|${this.game.world.getBank(0).age}|${
      this.game.placement
        ? `p:${this.game.placement.kind}:${this.game.placement.tx}:${this.game.placement.tz}:${this.game.placement.valid}`
        : 'none'
    }`;
  }

  /** Update progress, HP and affordability without replacing interactive DOM. */
  private updatePanelDynamics(): void {
    if (this.game.placement) return;
    const units = this.selectedUnits();
    const buildings = this.selectedBuildings();
    const hpSpan = this.panelContent.querySelector<HTMLElement>('.hp-track span');
    const hpLabel = this.panelContent.querySelector<HTMLElement>('.hp-label b');
    if (units.length > 0) {
      const hp = units.reduce((sum, unit) => sum + unit.hp, 0);
      const max = units.reduce((sum, unit) => sum + unit.maxHp, 0);
      if (hpSpan) hpSpan.style.width = `${Math.max(1, (hp / Math.max(1, max)) * 100)}%`;
      if (hpLabel) hpLabel.textContent = `${Math.ceil(hp)} / ${max}`;
    } else if (buildings.length > 0) {
      const building = buildings[0]!;
      const fraction = building.complete ? building.hp / building.maxHp : building.progress;
      if (hpSpan) hpSpan.style.width = `${Math.max(0, fraction * 100)}%`;
      if (hpLabel) {
        hpLabel.textContent = building.complete
          ? `${Math.ceil(building.hp)} / ${building.maxHp}`
          : `${Math.round(building.progress * 100)}%`;
      }
    }

    const building = buildings[0];
    if (building) {
      const radials = this.panelContent.querySelectorAll<HTMLElement>('.queue-radial');
      radials.forEach((radial, index) => {
        const item = building.queue[index];
        if (!item) return;
        const progress = index === 0 ? Math.min(1, item.progress / item.time) : 0;
        radial.style.setProperty('--progress', `${Math.round(progress * 360)}deg`);
      });
      const ageFill = this.panelContent.querySelector<HTMLElement>('[data-age-fill]');
      const ageLabel = this.panelContent.querySelector<HTMLElement>('[data-age-label]');
      if (ageFill && building.ageResearch) {
        const fraction = building.ageResearch.progress / building.ageResearch.time;
        ageFill.style.width = `${Math.min(100, fraction * 100)}%`;
        if (ageLabel) {
          ageLabel.textContent = `Researching ${AGE_NAMES[building.ageResearch.targetAge]} · ${Math.round(fraction * 100)}%`;
        }
      }
      const researchFill = this.panelContent.querySelector<HTMLElement>('[data-research-fill]');
      if (researchFill && building.research) {
        researchFill.style.width = `${Math.min(100, (building.research.progress / building.research.time) * 100)}%`;
      }
      for (const card of this.panelContent.querySelectorAll<HTMLButtonElement>('[data-action="train"]')) {
        const kind = card.dataset.kind as UnitKind | undefined;
        if (!kind) continue;
        const check = this.game.world.canTrain(building.id, kind);
        card.disabled = !check.ok;
      }
      const ageButton = this.panelContent.querySelector<HTMLButtonElement>('[data-action="advance-age"]');
      if (ageButton && !building.ageResearch) {
        const check = this.game.world.canResearchAge(0);
        ageButton.disabled = !check.ok;
      }
    }
  }

  private selectionKey(): string {
    const units = [...this.game.selection.units].sort((a, b) => a - b).join(',');
    const buildings = [...this.game.selection.buildings].sort((a, b) => a - b).join(',');
    return `${units}|${buildings}|${this.buildOpen}|${this.buildTab}|${this.game.commandMode}|${this.game.marqueeMode}`;
  }

  private selectedUnits(): Unit[] {
    const out: Unit[] = [];
    for (const id of this.game.selection.units) {
      const unit = this.game.world.getUnit(id);
      if (unit && unit.owner === 0 && unit.phase !== 'dead') out.push(unit);
    }
    return out;
  }

  private selectedBuildings(): Building[] {
    const out: Building[] = [];
    for (const id of this.game.selection.buildings) {
      const building = this.game.world.getBuilding(id);
      if (building && building.owner === 0 && building.destroyedAt < 0) out.push(building);
    }
    return out;
  }

  private renderPanel(): void {
    if (!this.panelContent) return;
    if (this.game.placement) {
      this.panelContent.innerHTML = this.placementPanel();
      return;
    }
    const units = this.selectedUnits();
    const buildings = this.selectedBuildings();
    let markup = '';
    if (units.length > 0) markup = this.unitPanel(units);
    else if (buildings.length > 0) markup = this.buildingPanel(buildings[0]!);
    else markup = this.emptyPanel();
    // Short screens hide the floating card, so every panel carries a one-line goal strip.
    if (!(units.length === 0 && buildings.length === 0)) markup = this.missionStrip() + markup;
    this.panelContent.innerHTML = markup;
  }

  private placementPanel(): string {
    const placement = this.game.placement!;
    const def = BUILDING_DEFS[placement.kind];
    const valid = placement.valid;
    return `
      <div class="panel-header">
        <div class="portrait building-portrait">${buildingIcon(placement.kind)}</div>
        <div class="panel-title">
          <p class="eyebrow">CONSTRUCTION SITE</p>
          <h2>Place ${def.name}</h2>
          <span class="subtitle">${valid ? 'Site is clear. Tap the field to adjust.' : 'Blocked or hidden by fog. Move the ghost.'}</span>
        </div>
        <button class="icon-button close-panel" data-action="cancel-placement" aria-label="Cancel placement">${icon('close')}</button>
      </div>
      <div class="panel-body">
        <div class="placement-state ${valid ? 'valid' : 'invalid'}">
          <span class="placement-state-icon">${icon(valid ? 'check' : 'close')}</span>
          <div>
            <strong>${valid ? 'Ready to build' : 'Cannot build here'}</strong>
            <span>${valid ? 'The footprint is clear, visible and inside your realm.' : 'Terrain, resources, another structure or unexplored fog blocks this site.'}</span>
          </div>
        </div>
        <div class="stat-grid placement-stats">
          <div><span>Footprint</span><b>${def.size}×${def.size}</b></div>
          <div><span>Build time</span><b>${def.buildTime}s</b></div>
          <div><span>Stone</span><b>${def.cost.stone ?? 0}</b></div>
          <div><span>Wood</span><b>${def.cost.wood ?? 0}</b></div>
        </div>
        <p class="panel-hint">Tap anywhere on the battlefield to move the ghost. Foundations are raised by the currently selected villagers.</p>
        <div class="placement-panel-actions">
          <button class="secondary" data-action="cancel-placement">${icon('close')} Cancel</button>
          <button class="primary" data-action="confirm-placement" ${valid ? '' : 'disabled'}>${icon('check')} Place building</button>
        </div>
      </div>
    `;
  }

  private emptyPanel(): string {
    const world = this.game.world;
    const check = world.canResearchAge(0);
    const hasHouse = world.hasBuilding(0, 'house');
    const idle = world.getIdleVillagers(0).length;
    const target = check.target;
    return `
      <div class="panel-header">
        <div class="portrait crest-portrait">${icon('crown')}</div>
        <div class="panel-title">
          <p class="eyebrow">YOUR COMMAND</p>
          <h2>${PLAYER_TEAM_NAMES[0]}</h2>
          <span class="subtitle">${AGE_NAMES[world.getBank(0).age]} · ${PLAYER_NAMES[0]}</span>
        </div>
        <button class="icon-button close-panel" data-action="deselect" aria-label="Clear selection">${icon('close')}</button>
      </div>
      <div class="panel-body">
        ${this.game.scenario ? `<div class="mission-panel">${this.missionPanelBody()}</div>` : ''}
        <div class="objective-list" ${this.game.scenario ? 'hidden' : ''}>
          <div class="objective ${idle > 0 ? 'attention' : ''}">
            <span class="objective-mark">${icon(idle > 0 ? 'idle' : 'check')}</span>
            <div><strong>${idle > 0 ? `${idle} idle villager${idle === 1 ? '' : 's'}` : 'Villagers at work'}</strong>
            <span>Tap a villager, then tap berries, trees, gold or stone.</span></div>
          </div>
          <div class="objective ${hasHouse ? 'done' : ''}">
            <span class="objective-mark">${icon(hasHouse ? 'check' : 'house')}</span>
            <div><strong>${hasHouse ? 'Housing secured' : 'Raise a house'}</strong>
            <span>Each house grants +5 population space.</span></div>
          </div>
          <div class="objective">
            <span class="objective-mark">${icon('crown')}</span>
            <div><strong>${world.getBank(0).age >= 3 ? 'Castle Age reached' : `Advance to the ${AGE_NAMES[target]}`}</strong>
            <span>${check.ok ? 'Select the Town Center to begin the ascent.' : check.reason}</span></div>
          </div>
        </div>
        <div class="quick-commands">
          <button class="secondary compact" data-action="idle" ${idle === 0 ? 'disabled' : ''}>${icon('idle')} Find idle villager</button>
          <button class="secondary compact" data-action="army">${icon('army')} Select army</button>
        </div>
        <p class="panel-hint">Tip: double-tap a unit to select every visible unit of that type.</p>
      </div>
    `;
  }

  private unitPanel(units: Unit[]): string {
    const world = this.game.world;
    const counts = new Map<UnitKind, number>();
    for (const unit of units) counts.set(unit.kind, (counts.get(unit.kind) ?? 0) + 1);
    const hasVillagers = units.some((unit) => unit.kind === 'villager');
    const military = units.filter((unit) => unit.kind !== 'villager');
    const hasMilitary = military.length > 0;
    const first = units[0]!;
    const totalHp = units.reduce((sum, unit) => sum + unit.hp, 0);
    const totalMax = units.reduce((sum, unit) => sum + unit.maxHp, 0);
    const primaryName =
      units.length === 1 ? world.unitLabel(first.kind, 0) : hasMilitary && hasVillagers ? 'Mixed host' : hasMilitary ? 'War host' : 'Villagers';
    const subtitle =
      units.length === 1
        ? `${UNIT_DEFS[first.kind].role} · ${UNIT_DEFS[first.kind].description}`
        : `${units.length} units selected`;
    const chips = [...counts.entries()]
      .map(
        ([kind, count]) =>
          `<span class="unit-chip">${unitIcon(kind)}<b>${count}</b><span>${world.unitLabel(kind, 0)}</span></span>`,
      )
      .join('');
    const stance = this.stanceButtons(units);
    const tc = world.getCompletedBuildings(0, 'towncenter')[0];
    const buildButton = hasVillagers
      ? `<button class="primary compact ${this.buildOpen ? 'active' : ''}" data-action="toggle-build">${icon('build')} Build</button>`
      : '';
    const garrisonButton = hasMilitary || hasVillagers
      ? `<button class="secondary compact" data-action="garrison" ${tc ? '' : 'disabled'}>${icon('garrison')} Garrison</button>`
      : '';
    const stats =
      units.length === 1
        ? `<div class="stat-grid">
            <div><span>Attack</span><b>${world.getUnitAttack(0, first.kind)}</b></div>
            <div><span>Armor</span><b>${world.getUnitArmor(0, first.kind)}</b></div>
            <div><span>Range</span><b>${world.getUnitRange(0, first.kind).toFixed(1)}</b></div>
            <div><span>Speed</span><b>${UNIT_DEFS[first.kind].speed.toFixed(1)}</b></div>
          </div>`
        : '';
    const buildPalette = hasVillagers && this.buildOpen ? this.buildMenu() : '';
    return `
      <div class="panel-header">
        <div class="portrait">${units.length === 1 ? unitIcon(first.kind) : icon('army')}</div>
        <div class="panel-title">
          <p class="eyebrow">SELECTION · ${units.length}</p>
          <h2>${primaryName}</h2>
          <span class="subtitle">${subtitle}</span>
        </div>
        <button class="icon-button close-panel" data-action="deselect" aria-label="Clear selection">${icon('close')}</button>
      </div>
      <div class="panel-body">
        <div class="hp-block">
          <div class="hp-label"><span>Hit points</span><b>${Math.ceil(totalHp)} / ${totalMax}</b></div>
          <div class="hp-track"><span style="width:${Math.max(1, (totalHp / Math.max(1, totalMax)) * 100)}%"></span></div>
        </div>
        <div class="unit-chip-row">${chips}</div>
        ${stats}
        <div class="command-row">
          ${buildButton}
          ${hasMilitary ? `<button class="secondary compact ${this.game.commandMode === 'attackMove' ? 'active' : ''}" data-action="attack-move">${icon('attackMove')} Attack-move</button>` : ''}
          ${garrisonButton}
          <button class="secondary compact" data-action="stop">${icon('stop')} Stop</button>
        </div>
        ${hasMilitary ? `<div class="subhead-row"><span>Tactics</span>${stance}</div>` : ''}
        ${buildPalette}
        <p class="panel-hint">${
          hasVillagers
            ? 'Tap a resource to gather. Tap a foundation or damaged building to build or repair.'
            : 'Tap an enemy to attack. Attack-move scouts ahead and engages on contact.'
        }</p>
      </div>
    `;
  }

  private stanceButtons(units: Unit[]): string {
    const stance = units.find((unit) => unit.kind !== 'villager')?.stance ?? 'aggressive';
    const labels: Array<[Stance, string]> = [
      ['aggressive', 'Aggressive'],
      ['defensive', 'Defensive'],
      ['standground', 'Stand ground'],
    ];
    return `<div class="segmented stance-select">${labels
      .map(
        ([value, label]) =>
          `<button data-action="stance" data-stance="${value}" class="${stance === value ? 'active' : ''}">${label}</button>`,
      )
      .join('')}</div>`;
  }

  private buildMenu(): string {
    const world = this.game.world;
    const age = world.getBank(0).age;
    const kinds: BuildingKind[] =
      this.buildTab === 'economy'
        ? ['house', 'lumbercamp', 'miningcamp', 'farm']
        : ['barracks', 'archery', 'stable'];
    const tabs = `
      <div class="segmented build-tabs">
        <button data-action="build-tab" data-tab="economy" class="${this.buildTab === 'economy' ? 'active' : ''}">Economy</button>
        <button data-action="build-tab" data-tab="military" class="${this.buildTab === 'military' ? 'active' : ''}">Military</button>
      </div>`;
    const cards = kinds
      .map((kind) => {
        const def = BUILDING_DEFS[kind];
        const locked = age < def.ageUnlock;
        const affordable = world.canAfford(0, def.cost);
        const cost = this.costMarkup(def.cost);
        return `<button class="build-card ${locked ? 'locked' : ''} ${affordable ? '' : 'unaffordable'}" data-action="build" data-kind="${kind}" ${locked ? 'disabled' : ''}>
          <span class="build-icon">${buildingIcon(kind)}</span>
          <span class="build-copy"><strong>${def.name}</strong><span>${locked ? AGE_NAMES[def.ageUnlock] : this.costText(def.cost)}</span></span>
          ${locked ? `<span class="lock-tag">${icon('crown')} Locked</span>` : `<span class="cost">${cost}</span>`}
        </button>`;
      })
      .join('');
    return `<div class="build-section">
      <div class="subhead-row"><span>Build</span>${tabs}</div>
      <div class="build-grid">${cards}</div>
      <p class="panel-hint">Pick a structure, tap the field to place its ghost, then confirm.</p>
      <button class="secondary compact build-close" data-action="toggle-build">${icon('close')} Close build menu</button>
    </div>`;
  }

  private buildingPanel(building: Building): string {
    const world = this.game.world;
    const def = BUILDING_DEFS[building.kind];
    const hpPct = Math.max(0, (building.hp / building.maxHp) * 100);
    const progress = Math.max(0, building.progress * 100);
    const queue = building.queue;
    const trains = def.trains;
    const techButtons = def.researches
      .map((techId) => {
        const tech = TECH_DEFS[techId];
        const done = world.hasTech(0, techId);
        const active = building.research?.id === techId;
        const locked = world.getBank(0).age < tech.age;
        const affordable = world.canAfford(0, tech.cost);
        const progressPct = active && building.research ? (building.research.progress / building.research.time) * 100 : 0;
        return `<button class="tech-row ${done ? 'done' : ''} ${locked ? 'locked' : ''}" data-action="research" data-tech="${techId}" ${done || active || locked ? 'disabled' : ''}>
          <span class="tech-icon">${icon('tech')}</span>
          <span class="tech-copy"><strong>${tech.name}</strong><span>${done ? 'Researched' : locked ? `Requires ${AGE_NAMES[tech.age]}` : tech.description}</span></span>
          <span class="tech-status">${done ? icon('check') : active ? `${Math.round(progressPct)}%` : this.costMarkup(tech.cost, !affordable)}</span>
        </button>`;
      })
      .join('');

    const trainCards = trains
      .map((kind) => {
        const unitDef = UNIT_DEFS[kind];
        const check = world.canTrain(building.id, kind);
        const unlocked = world.getBank(0).age >= unitDef.ageUnlock;
        const affordable = canAfford(
          { food: world.getBank(0).food, wood: world.getBank(0).wood, gold: world.getBank(0).gold, stone: world.getBank(0).stone },
          unitDef.cost,
        );
        return `<button class="train-card ${unlocked ? '' : 'locked'} ${affordable ? '' : 'unaffordable'}" data-action="train" data-kind="${kind}" ${check.ok ? '' : 'disabled'}>
          <span class="unit-icon">${unitIcon(kind)}</span>
          <span class="train-copy"><strong>${world.unitLabel(kind, 0)}</strong><span>${unlocked ? this.costText(unitDef.cost) : AGE_NAMES[unitDef.ageUnlock]}</span></span>
          <span class="train-time">${unitDef.trainTime}s</span>
          ${!unlocked ? `<span class="lock-tag">${icon('crown')} Locked</span>` : ''}
        </button>`;
      })
      .join('');

    const queueMarkup =
      queue.length > 0
        ? `<div class="queue-list">${queue
            .map((item, index) => {
              const pct = index === 0 ? Math.min(1, item.progress / item.time) : 0;
              return `<div class="queue-item" title="${UNIT_DEFS[item.unit].name}">
                <span class="queue-radial" data-queue-index="${index}" style="--progress:${Math.round(pct * 360)}deg">${unitIcon(item.unit)}</span>
                <span class="queue-name">${UNIT_DEFS[item.unit].name}</span>
              </div>`;
            })
            .join('')}</div>`
        : `<p class="empty-queue">Idle. The mustering yard awaits orders.</p>`;

    const ageCheck = world.canResearchAge(0);
    const ageProgress = building.ageResearch ? Math.min(1, building.ageResearch.progress / building.ageResearch.time) * 100 : 0;
    const ageButton =
      building.kind === 'towncenter'
        ? `<div class="age-up-card">
            <div class="age-up-head"><span>${icon('crown')}</span><div><strong>${world.getBank(0).age >= 3 ? 'The Crown Stands Supreme' : `Advance to the ${AGE_NAMES[ageCheck.target]}`}</strong>
            <small>${world.getBank(0).age >= 3 ? 'All Ages reached.' : ageCheck.ok ? 'A new era of soldiers and stone.' : ageCheck.reason}</small></div></div>
            ${
              building.ageResearch
                ? `<div class="progress-track"><span data-age-fill style="width:${ageProgress}%"></span></div><div class="progress-label" data-age-label>Researching ${AGE_NAMES[building.ageResearch.targetAge]} · ${Math.round(ageProgress)}%</div>`
                : world.getBank(0).age < 3
                  ? `<button class="primary compact wide" data-action="advance-age" ${ageCheck.ok && !building.ageResearch ? '' : 'disabled'}>${icon('crown')} ${AGE_COST[ageCheck.target].food} food${AGE_COST[ageCheck.target].gold ? ` · ${AGE_COST[ageCheck.target].gold} gold` : ''}</button>`
                  : ''
            }
          </div>`
        : '';

    const garrisonMarkup =
      building.kind === 'towncenter' && building.garrison.length > 0
        ? `<div class="garrison-row">${icon('garrison')}<span>${building.garrison.length} garrisoned</span><button class="secondary compact" data-action="ungarrison">Release</button></div>`
        : '';

    const status = !building.complete
      ? `Under construction · ${Math.round(progress)}% · ${Math.ceil(building.hp)} / ${building.maxHp} HP`
      : building.kind === 'farm'
        ? `Farm · ${Math.ceil(building.farmAmount)} food remaining`
        : def.description;

    return `
      <div class="panel-header">
        <div class="portrait building-portrait">${buildingIcon(building.kind)}</div>
        <div class="panel-title">
          <p class="eyebrow">${building.complete ? 'STRUCTURE' : 'CONSTRUCTION SITE'}</p>
          <h2>${def.name}</h2>
          <span class="subtitle">${status}</span>
        </div>
        <button class="icon-button close-panel" data-action="deselect" aria-label="Clear selection">${icon('close')}</button>
      </div>
      <div class="panel-body">
        <div class="hp-block">
          <div class="hp-label"><span>${building.complete ? 'Structural integrity' : 'Build progress'}</span><b>${building.complete ? `${Math.ceil(building.hp)} / ${building.maxHp}` : `${Math.round(progress)}%`}</b></div>
          <div class="hp-track ${!building.complete ? 'construction' : ''}"><span style="width:${building.complete ? hpPct : progress}%"></span></div>
        </div>
        ${building.complete && trainCards ? `<div class="section-label">Train</div><div class="train-grid">${trainCards}</div>` : ''}
        ${building.complete ? queueMarkup : ''}
        ${building.complete && techButtons ? `<div class="section-label">Research</div><div class="tech-list">${techButtons}</div>` : ''}
        ${ageButton}
        ${garrisonMarkup}
        <div class="command-row">
          ${def.trains.length > 0 ? `<button class="secondary compact ${this.game.commandMode === 'rally' ? 'active' : ''}" data-action="rally">${icon('rally')} Set rally</button>` : ''}
          <button class="secondary compact" data-action="deselect">${icon('close')} Deselect</button>
        </div>
        <p class="panel-hint">${building.complete ? def.description : 'Assign villagers by tapping this site after selecting them.'}</p>
      </div>
    `;
  }

  private costMarkup(cost: Partial<Record<ResourceType, number>>, muted = false): string {
    const bank = this.game.world.getBank(0);
    return `<span class="cost-inline ${muted ? 'muted' : ''}">${RESOURCES.filter((resource) => (cost[resource] ?? 0) > 0)
      .map((resource) => {
        const amount = cost[resource]!;
        const affordable = bank[resource] >= amount;
        return `<span class="cost-part ${affordable ? '' : 'short'}">${resourceIcon(resource)}${amount}</span>`;
      })
      .join('')}</span>`;
  }

  private costText(cost: Partial<Record<ResourceType, number>>): string {
    return costToText(cost);
  }

  private scrollBuildIntoView(): void {
    requestAnimationFrame(() => {
      const section = this.panelContent.querySelector<HTMLElement>('.build-section');
      const header = this.panelContent.querySelector<HTMLElement>('.panel-header');
      if (section) {
        this.panelContent.scrollTop = Math.max(
          0,
          section.offsetTop - (header?.offsetHeight ?? 0) - 4,
        );
      }
    });
  }

  renderMenu(): void {
    const continueButton = this.uiRoot.querySelector<HTMLButtonElement>('.continue-button');
    if (!continueButton) return;
    const hasSave = this.game.hasSave && !!this.game.saveInfo;
    continueButton.disabled = !hasSave;
    const detail = continueButton.querySelector<HTMLElement>('.continue-detail');
    if (detail) {
      detail.textContent = hasSave && this.game.saveInfo
        ? `${AGE_NAMES[this.game.saveInfo.age]} · ${formatTime(this.game.saveInfo.time)} played`
        : 'No realm saved';
    }
  }

  private updateMenuSave(): void {
    const signature = `${this.game.hasSave}:${this.game.saveInfo?.time ?? 0}:${this.game.saveInfo?.age ?? 0}`;
    if (signature !== this.lastMenuSaveSignature) {
      this.lastMenuSaveSignature = signature;
      this.renderMenu();
    }
  }

  private setCampaignOpen(open: boolean): void {
    const overlay = this.uiRoot.querySelector<HTMLElement>('[data-overlay="campaign"]');
    if (overlay) overlay.hidden = !open;
  }

  private renderCampaign(): void {
    const list = this.uiRoot.querySelector<HTMLElement>('[data-campaign-list]');
    if (!list) return;
    const progress = this.game.campaignProgress;
    list.innerHTML = CAMPAIGN.map((m, i) => {
      const done = progress[m.id];
      return `<article class="mission-entry ${done ? 'done' : ''}">
        <div class="mission-index">${done ? icon('check') : i + 1}</div>
        <div class="mission-text">
          <h3>${m.title}</h3>
          <p>${m.tagline}</p>
          <small>${AI_PROFILES[m.difficulty].label} rival${m.timeLimit ? ` · ${Math.round(m.timeLimit / 60)} min limit` : ''}${done ? ` · best ${formatTime(done.bestTime)}` : ''}</small>
        </div>
        <button class="${done ? 'secondary' : 'primary'} compact" data-action="start-mission" data-mission="${m.id}">${done ? 'Replay' : 'Begin'}</button>
      </article>`;
    }).join('');
  }

  private missionRows(status: import('../campaign/types').ScenarioStatus): string {
    return status.objectives
      .map((o, i) => {
        const counter = o.showCount && !o.done ? ` <em>${Math.floor(o.current)}/${o.target}</em>` : '';
        const cls = ['mission-objective', o.done ? 'done' : '', i === status.activeIndex ? 'active' : '', o.optional ? 'optional' : ''].join(' ');
        return `<li class="${cls}"><span class="mission-mark">${o.done ? icon('check') : ''}</span><span>${o.text}${o.optional ? ' (bonus)' : ''}${counter}</span></li>`;
      })
      .join('');
  }

  private missionStrip(): string {
    const status = this.game.scenarioStatus;
    const runner = this.game.scenario;
    if (!status || !runner) return '';
    const active = status.activeIndex >= 0 ? status.objectives[status.activeIndex] : null;
    if (!active) return '';
    const hint = runner.scenario.tutorial && active.hint ? ` <span>${active.hint}</span>` : '';
    const count = active.showCount ? ` ${Math.floor(active.current)}/${active.target}` : '';
    return `<div class="mission-strip"><b>${active.text}${count}</b>${hint}</div>`;
  }

  private missionPanelBody(): string {
    const runner = this.game.scenario;
    const status = this.game.scenarioStatus;
    if (!runner || !status) return '';
    const scenario = runner.scenario;
    const active = status.activeIndex >= 0 ? status.objectives[status.activeIndex] : null;
    const clock = status.timeLeft === null ? '' : `<p class="panel-hint">Time left: ${formatTime(status.timeLeft)}</p>`;
    return `
        <p class="eyebrow">${scenario.tutorial ? 'LESSON' : 'MISSION'} · ${scenario.title}</p>
        <ul class="mission-list panel-mission">${this.missionRows(status)}</ul>
        ${scenario.tutorial && active?.hint ? `<p class="mission-hint">${active.hint}</p>` : ''}${clock}`;
  }

  private renderMission(): void {
    const card = this.uiRoot.querySelector<HTMLElement>('[data-mission-card]');
    if (!card) return;
    const runner = this.game.scenario;
    const status = this.game.scenarioStatus;
    if (!runner || !status) {
      if (!card.hidden) card.hidden = true;
      this.lastMissionKey = '';
      return;
    }
    const scenario = runner.scenario;
    const key = JSON.stringify([scenario.id, this.missionCollapsed, status.objectives.map((o) => [o.done, o.current]), status.timeLeft === null ? null : Math.floor(status.timeLeft / 5)]);
    if (key === this.lastMissionKey) return;
    this.lastMissionKey = key;
    card.hidden = false;
    const active = status.activeIndex >= 0 ? status.objectives[status.activeIndex] : null;
    const rows = this.missionRows(status);
    const clock = status.timeLeft === null ? '' : `<span class="mission-clock">${icon('clock')} ${formatTime(status.timeLeft)}</span>`;
    card.innerHTML = `
      <button class="mission-head" data-action="toggle-mission" aria-expanded="${!this.missionCollapsed}">
        <strong>${scenario.tutorial ? 'Lesson' : 'Mission'} · ${scenario.title}</strong>${clock}
        <span class="mission-caret" aria-hidden="true">${this.missionCollapsed ? '▸' : '▾'}</span>
      </button>
      ${this.missionCollapsed ? '' : `<ul class="mission-list">${rows}</ul>${scenario.tutorial && active?.hint ? `<p class="mission-hint">${active.hint}</p>` : ''}`}
    `;
  }

  private renderPauseSettings(): void {
    const audioButton = this.uiRoot.querySelector<HTMLButtonElement>('[data-action="toggle-audio"]');
    const hapticsButton = this.uiRoot.querySelector<HTMLButtonElement>('[data-action="toggle-haptics"]');
    if (audioButton) {
      audioButton.classList.toggle('active', this.game.settings.audio);
      const label = audioButton.querySelector('span');
      if (label) label.textContent = this.game.settings.audio ? 'Sound on' : 'Muted';
      audioButton.innerHTML = `${icon(this.game.settings.audio ? 'sound' : 'mute')}<span>${this.game.settings.audio ? 'Sound on' : 'Muted'}</span>`;
    }
    if (hapticsButton) {
      hapticsButton.classList.toggle('active', this.game.settings.haptics);
      hapticsButton.innerHTML = `${icon('vibrate')}<span>${this.game.settings.haptics ? 'Haptics on' : 'Haptics off'}</span>`;
    }
    for (const button of this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-action="quality"]')) {
      button.classList.toggle('active', button.dataset.quality === this.game.settings.quality);
    }
    for (const button of this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-action="difficulty"]')) {
      button.classList.toggle('active', button.dataset.difficulty === this.game.settings.difficulty);
    }
    const blurb = this.uiRoot.querySelector<HTMLElement>('[data-difficulty-blurb]');
    if (blurb) blurb.textContent = AI_PROFILES[this.game.settings.difficulty].blurb;
    const slider = this.uiRoot.querySelector<HTMLInputElement>('.volume-slider');
    if (slider && Number(slider.value) !== this.game.settings.volume) slider.value = String(this.game.settings.volume);
    const surrenderButton = this.uiRoot.querySelector<HTMLButtonElement>('[data-action="surrender"]');
    if (surrenderButton && !this.surrenderArmed) {
      surrenderButton.classList.remove('armed');
      surrenderButton.innerHTML = `${icon('surrender')} Surrender`;
    }
    this.renderPauseSummaryHint();
  }

  private renderPauseSummaryHint(): void {
    const pauseCard = this.uiRoot.querySelector<HTMLElement>('.pause-card');
    if (!pauseCard) return;
    let hint = pauseCard.querySelector<HTMLElement>('.pause-mini-stats');
    if (!hint) {
      hint = document.createElement('div');
      hint.className = 'pause-mini-stats';
      pauseCard.querySelector('.pause-footer')?.before(hint);
    }
    const world = this.game.world;
    const score = world.computeScore(0);
    hint.innerHTML = `<span>${icon('crown')}${AGE_NAMES[world.getBank(0).age]}</span><span>${icon('army')}${world.getMilitary(0).length} soldiers</span><span>${icon('clock')}${formatTime(world.time)}</span><span>${icon('tech')}Score ${score}</span>`;
  }

  private renderSummary(): void {
    const summary = this.game.summary;
    if (!summary) return;
    const body = this.uiRoot.querySelector<HTMLElement>('#summary-body');
    if (!body) return;
    const victory = summary.winner === 0;
    const mission = this.game.scenario?.scenario ?? null;
    const nextId = victory ? this.game.nextMissionId() : null;
    const player = summary.stats[0];
    const ai = summary.stats[1];
    const gathered = (stats: typeof player) => (Object.values(stats.gathered) as number[]).reduce((sum, n) => sum + n, 0);
    const ageTime = (age: 2 | 3) => (player.ageTimes[age] ? formatTime(player.ageTimes[age]!) : '—');
    body.innerHTML = `
      <div class="summary-banner ${victory ? 'victory' : 'defeat'}">
        <div class="summary-emblem">${icon(victory ? 'crown' : 'sword')}</div>
        <p class="eyebrow">${mission ? (victory ? 'MISSION COMPLETE' : summary.reason === 'timeout' ? 'THE HOUR IS LOST' : 'MISSION FAILED') : summary.reason === 'surrender' ? 'THE BANNER IS LOWERED' : 'THE SKIRMISH IS DECIDED'}</p>
        <h2>${victory ? 'Victory' : 'Defeat'}</h2>
        <p>${mission ? (victory ? `${mission.title} is won.` : `${mission.title} slips away. Take the lessons and try again.`) : victory ? 'The Iron Banner is broken. Your keep endures.' : 'The Iron Banner has taken the field. Your realm passes into memory.'}</p>
        <div class="summary-time">${formatTime(summary.duration)}</div>
      </div>
      <div class="summary-table">
        <div class="summary-row head"><span>Chronicle</span><span>${PLAYER_TEAM_NAMES[0]}</span><span>${PLAYER_TEAM_NAMES[1]}</span></div>
        <div class="summary-row"><span>Score</span><strong>${player.score}</strong><span>${ai.score}</span></div>
        <div class="summary-row"><span>Resources gathered</span><strong>${Math.floor(gathered(player))}</strong><span>${Math.floor(gathered(ai))}</span></div>
        <div class="summary-row"><span>Units trained</span><strong>${player.unitsTrained}</strong><span>${ai.unitsTrained}</span></div>
        <div class="summary-row"><span>Units killed</span><strong>${player.unitsKilled}</strong><span>${ai.unitsKilled}</span></div>
        <div class="summary-row"><span>Units lost</span><strong>${player.unitsLost}</strong><span>${ai.unitsLost}</span></div>
        <div class="summary-row"><span>Structures raised</span><strong>${player.buildingsBuilt}</strong><span>${ai.buildingsBuilt}</span></div>
        <div class="summary-row"><span>Time to Feudal</span><strong>${ageTime(2)}</strong><span>${ai.ageTimes[2] ? formatTime(ai.ageTimes[2]!) : '—'}</span></div>
        <div class="summary-row"><span>Time to Castle</span><strong>${ageTime(3)}</strong><span>${ai.ageTimes[3] ? formatTime(ai.ageTimes[3]!) : '—'}</span></div>
      </div>
      <div class="summary-actions">
        ${nextId ? `<button class="primary" data-action="next-mission">${icon('crown')} Next mission</button>` : ''}
        <button class="${nextId ? 'secondary' : 'primary'}" data-action="restart">${icon('restart')} ${mission ? 'Retry mission' : 'Rematch'}</button>
        <button class="secondary" data-action="return-menu">${icon('towncenter')} Return to menu</button>
      </div>
    `;
  }

  showToast(text: string, tone: 'info' | 'warn' | 'good' = 'info'): void {
    const stack = this.uiRoot.querySelector<HTMLElement>('.toast-stack');
    if (!stack) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${tone}`;
    const label = document.createElement('span');
    label.className = 'toast-label';
    label.textContent = text;
    const toneIcon = tone === 'warn' ? 'sword' : tone === 'good' ? 'check' : 'info';
    const glyph = document.createElement('span');
    glyph.className = 'toast-icon';
    glyph.innerHTML = icon(toneIcon);
    toast.append(glyph, label);
    stack.appendChild(toast);
    this.toasts.push(toast);
    if (this.toasts.length > 3) {
      const removed = this.toasts.shift();
      removed?.remove();
    }
    window.setTimeout(() => {
      toast.classList.add('leaving');
      window.setTimeout(() => {
        toast.remove();
        this.toasts = this.toasts.filter((item) => item !== toast);
      }, 400);
    }, 3800);
  }

  floatText(text: string, screenX: number, screenY: number, kind: 'resource' | 'damage' | 'info'): void {
    if (this.floats.length > 22) {
      this.floats.shift()?.remove();
    }
    const el = document.createElement('div');
    el.className = `float-text float-${kind}`;
    el.textContent = text;
    el.style.left = `${screenX}px`;
    el.style.top = `${screenY}px`;
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 36}px`);
    this.fxLayer.appendChild(el);
    this.floats.push(el);
    window.setTimeout(() => {
      el.remove();
      this.floats = this.floats.filter((item) => item !== el);
    }, 1500);
  }

  flashUnderAttack(): void {
    const flash = this.uiRoot.querySelector<HTMLElement>('.under-attack-flash');
    if (!flash) return;
    flash.classList.remove('active');
    void flash.offsetWidth;
    flash.classList.add('active');
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => flash.classList.remove('active'), 1100);
  }

  pingMinimap(x: number, z: number, hostile = true): void {
    this.minimap.addPing(x, z, hostile);
  }

  private updateFloatingTimers(now: number): void {
    void now;
  }

  focusMinimap(): void {
    this.minimap.render(performance.now());
  }
}
