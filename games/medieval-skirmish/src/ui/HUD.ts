import type { ISimulation } from '../core/api';
import type { GameRenderer } from '../render/GameRenderer';
import type { AudioManager } from './AudioManager';
import type { Haptics } from './Haptics';
import { Minimap, focusCamera, rendererView, screenToWorld } from './Minimap';
import { loadSettings, saveSettings } from '../engine/Storage';

import {
  AGES,
  AGE_COST,
  BUILDING_COST,
  BUILDING_STATS,
  RESOURCES,
  RESOURCE_LABEL,
  TECHS,
  UNIT_COST,
  UNIT_STATS,
} from '../core/constants';
import { PLAYER } from '../core/types';
import type {
  Building,
  BuildingType,
  Command,
  MatchSummary,
  Quality,
  Resource,
  Stance,
  TechId,
  UnitType,
  Vec2,
} from '../core/types';

/* -------------------------------------------------------------------------- */
/* HUD -> host bridge. TouchManager registers a handler so HUD-only buttons    */
/* can still drive the callbacks main.ts supplied, without HUD needing to know */
/* anything about TouchManager.                                                */
/* -------------------------------------------------------------------------- */

export type HudAction =
  | 'selection'
  | 'command'
  | 'marquee'
  | 'attackMove'
  | 'minimapJump'
  | 'idleVillager'
  | 'selectMilitary'
  | 'pause'
  | 'buildTab';

export type HudActionHandler = (action: HudAction, value?: unknown) => void;

let currentActionHandler: HudActionHandler | null = null;

export function setHudActionHandler(handler: HudActionHandler | null): void {
  currentActionHandler = handler;
}

function emit(action: HudAction, value?: unknown): void {
  currentActionHandler?.(action, value);
}

/* -------------------------------------------------------------------------- */

const RESOURCE_ICON: Record<Resource, string> = {
  food: '\u{1F356}',
  wood: '\u{1FAB5}',
  gold: '\u{1FA99}',
  stone: '\u{1FAA8}',
};

const UNIT_LABEL: Record<UnitType, string> = {
  villager: 'Villager',
  militia: 'Militia',
  spearman: 'Spearman',
  archer: 'Archer',
  scout: 'Scout',
};

const UNIT_GLYPH: Record<UnitType, string> = {
  villager: '\u{1F9D1}',
  militia: '\u{1F6E1}',
  spearman: '\u{1F5E1}',
  archer: '\u{1F3F9}',
  scout: '\u{1F40E}',
};

const BUILDING_LABEL: Record<BuildingType, string> = {
  townCenter: 'Town Center',
  house: 'House',
  barracks: 'Barracks',
  archeryRange: 'Archery Range',
  lumberCamp: 'Lumber Camp',
  miningCamp: 'Mining Camp',
  farm: 'Farm',
};

const BUILDING_GLYPH: Record<BuildingType, string> = {
  townCenter: '\u{1F3E0}',
  house: '\u{1F3E1}',
  barracks: '\u{2694}',
  archeryRange: '\u{1F3F9}',
  lumberCamp: '\u{1FAB5}',
  miningCamp: '\u{26F0}',
  farm: '\u{1F33E}',
};

const ECONOMY_BUILDINGS: BuildingType[] = ['house', 'farm', 'lumberCamp', 'miningCamp', 'townCenter'];
const MILITARY_BUILDINGS: BuildingType[] = ['barracks', 'archeryRange'];
const STANCES: Stance[] = ['aggressive', 'defensive', 'standGround'];
const STANCE_LABEL: Record<Stance, string> = {
  aggressive: 'Aggressive',
  defensive: 'Defensive',
  standGround: 'Stand Ground',
};

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function costText(cost: Partial<Record<Resource, number>> | undefined): string {
  if (!cost) return '';
  return RESOURCES.filter((r) => !!cost[r])
    .map((r) => `${RESOURCE_ICON[r]}${cost[r]}`)
    .join(' ');
}

export class HUD {
  private readonly root: HTMLElement;
  private readonly sim: ISimulation;
  private readonly renderer: GameRenderer;
  private readonly audio: AudioManager;
  private readonly haptics: Haptics;
  private readonly minimap: Minimap;
  private readonly aborter = new AbortController();
  private readonly unsubs: Array<() => void> = [];
  private readonly toastTimers: number[] = [];

  private readonly resValues = new Map<Resource, HTMLElement>();
  private readonly resBoxes = new Map<Resource, HTMLElement>();
  private popEl!: HTMLElement;
  private ageEl!: HTMLElement;
  private timerEl!: HTMLElement;
  private nameEl!: HTMLElement;
  private hpFill!: HTMLElement;
  private statsEl!: HTMLElement;
  private queueRow!: HTMLElement;
  private queueRing!: HTMLElement;
  private queueInfo!: HTMLElement;
  private marqueeBtn!: HTMLButtonElement;
  private attackBtn!: HTMLButtonElement;
  private ageUpBtn!: HTMLButtonElement;
  private settingsPanel!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private summaryOverlay!: HTMLElement;
  private summaryTitle!: HTMLElement;
  private summarySub!: HTMLElement;
  private summaryGrid!: HTMLElement;
  private buildHint!: HTMLElement;
  private toastStack!: HTMLElement;
  private buildGrid!: HTMLElement;
  private trainGrid!: HTMLElement;
  private researchGrid!: HTMLElement;
  private contextActions!: HTMLElement;

  private readonly buildButtons = new Map<BuildingType, HTMLButtonElement>();
  private readonly trainButtons = new Map<UnitType, HTMLButtonElement>();
  private readonly researchButtons = new Map<TechId, HTMLButtonElement>();
  private readonly stanceButtons = new Map<Stance, HTMLButtonElement>();
  private garrisonBtn!: HTMLButtonElement;
  private ungarrisonBtn!: HTMLButtonElement;
  private stopBtn!: HTMLButtonElement;

  private selectionIds: number[] = [];
  private idleIndex = -1;
  private buildTab: 'economy' | 'military' = 'economy';
  private pendingBuild: BuildingType | null = null;
  private pendingBuildSpot: Vec2 | null = null;
  private paused = false;
  private attackMoveActive = false;
  private marqueeActive = false;
  private quality: Quality = 'medium';
  private lastWrite = -Infinity;
  private loadingHidden = false;
  private disposed = false;
  private readonly orientationMql: MediaQueryList | null;
  private readonly onOrientationChange = (): void => this.applyOrientation();

  constructor(root: HTMLElement, sim: ISimulation, renderer: GameRenderer, audio: AudioManager, haptics: Haptics) {
    this.root = root;
    this.sim = sim;
    this.renderer = renderer;
    this.audio = audio;
    this.haptics = haptics;

    this.buildSkeleton();
    this.cacheElements();
    this.createButtons();
    this.bindEvents();

    const miniCanvas = this.root.querySelector('.minimap-canvas');
    if (!(miniCanvas instanceof HTMLCanvasElement)) throw new Error('HUD minimap canvas missing');
    this.minimap = new Minimap(miniCanvas, sim, renderer, (x, z) => {
      focusCamera(renderer, x, z);
      emit('minimapJump', { x, z } satisfies Vec2);
    });

    this.unsubs.push(
      sim.on('sfx', (p) => this.audio.play(p.sfx, p.team)),
      sim.on('toast', (p) => this.toast(p.text)),
      sim.on('select', (p) => {
        if (p.team === PLAYER && p.ids.length) this.setSelection(p.ids);
      }),
      sim.on('ageUp', (p) => {
        if (p.team !== PLAYER) return;
        this.audio.play('ageUp');
        this.haptics.vibrate('ageUp');
        this.toast(`${AGES[p.age]} reached`);
      }),
      sim.on('gameOver', () => this.showSummary(this.sim.summary())),
    );

    if (this.sim.time < 2) {
      this.toastTimers.push(
        window.setTimeout(
          () => this.toast('Tap a villager, then a tree or berry bush, to gather'),
          1400,
        ),
        window.setTimeout(
          () => this.toast('Build a House (30 wood) to raise the population cap'),
          9000,
        ),
      );
    }

    this.orientationMql = typeof window.matchMedia === 'function' ? window.matchMedia('(orientation: portrait)') : null;
    if (this.orientationMql) {
      if (typeof this.orientationMql.addEventListener === 'function') {
        this.orientationMql.addEventListener('change', this.onOrientationChange);
      } else {
        this.orientationMql.addListener(this.onOrientationChange);
      }
    }
    this.applyOrientation();
    this.syncTabs();
    this.syncAge();
    this.syncToggles();
  }

  update(dt: number): void {
    if (this.disposed) return;
    if (!this.loadingHidden) {
      document.getElementById('loading')?.classList.add('hidden');
      this.loadingHidden = true;
    }
    if (this.paused) return;
    if (Number.isFinite(dt) && dt < 0) return;

    const now = performance.now();
    if (now - this.lastWrite < 100) return;
    this.lastWrite = now;

    this.minimap.draw();
    this.syncResources();
    this.syncSelection();
    this.syncPanel();
    this.syncToggles();
    this.syncAge();
    this.timerEl.textContent = formatTime(this.sim.time);
  }

  showSummary(match: MatchSummary): void {
    if (this.disposed) return;
    const me = match.players.find((p) => p.team === PLAYER) ?? this.sim.player(PLAYER);
    const won = match.winner === PLAYER;
    const gathered = RESOURCES.reduce((sum, r) => sum + (me.gathered[r] ?? 0), 0);
    const stats: Array<[string, string]> = [
      ['Score', String(Math.round(me.score))],
      ['Resources Gathered', String(Math.round(gathered))],
      ['Units Killed', String(me.kills)],
      ['Units Lost', String(me.losses)],
      ['Time to Feudal', me.feudalAt == null ? '\u{2014}' : formatTime(me.feudalAt)],
      ['Time to Castle', me.castleAt == null ? '\u{2014}' : formatTime(me.castleAt)],
    ];

    this.summaryTitle.textContent = won ? 'Victory' : 'Defeat';
    this.summarySub.textContent = `Match length ${formatTime(match.duration)}`;
    this.summaryGrid.replaceChildren();
    for (const [label, value] of stats) {
      const box = document.createElement('div');
      box.className = 'summary-stat';
      const span = document.createElement('span');
      span.textContent = label;
      const strong = document.createElement('b');
      strong.textContent = value;
      box.append(span, strong);
      this.summaryGrid.append(box);
    }
    this.summaryOverlay.classList.remove('hidden');
    this.cancelPendingBuild();
  }

  setQuality(q: Quality): void {
    this.quality = q;
    const view = rendererView(this.renderer);
    if (typeof view.setQuality === 'function') {
      try {
        view.setQuality(q);
      } catch {
        // renderer may not implement quality switching yet
      }
    }
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('[data-q]')) {
      btn.classList.toggle('on', btn.dataset.q === q);
    }
    this.persistSettings();
  }

  private persistSettings(): void {
    const current = loadSettings<{ quality?: Quality; muted?: boolean; haptics?: boolean }>(
      'settings',
      {},
    );
    saveSettings('settings', {
      ...current,
      quality: this.quality,
      muted: this.audio.muted,
      haptics: this.haptics.enabled,
    });
  }

  setSelection(ids: number[]): void {
    if (this.disposed) return;
    this.selectionIds = ids.slice();
    const set = new Set(this.selectionIds);
    for (const entity of this.sim.entities()) entity.selected = set.has(entity.id);
    this.syncSelection();
    this.syncPanel();
  }

  get isPaused(): boolean {
    return this.paused;
  }

  togglePause(): void {
    if (this.disposed) return;
    this.paused = !this.paused;
    this.pauseOverlay.classList.toggle('hidden', !this.paused);
    const btn = this.root.querySelector('[data-act="pause"]');
    if (btn) btn.textContent = this.paused ? '\u{25B6}' : '\u{23F8}';
    this.cancelPendingBuild();
    if (this.paused) this.haptics.vibrate('tap');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.aborter.abort();
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    for (const timer of this.toastTimers) window.clearTimeout(timer);
    this.toastTimers.length = 0;
    this.minimap.dispose();
    if (this.orientationMql) {
      if (typeof this.orientationMql.removeEventListener === 'function') {
        this.orientationMql.removeEventListener('change', this.onOrientationChange);
      } else {
        this.orientationMql.removeListener(this.onOrientationChange);
      }
    }
    this.root.replaceChildren();
  }

  /* ---------------------------------------------------------------------- */

  private buildSkeleton(): void {
    const resourceCells = RESOURCES.map(
      (r) =>
        `<div class="res" data-res="${r}"><span class="ico">${RESOURCE_ICON[r]}</span><span class="val">0</span></div>`,
    ).join('');

    this.root.innerHTML = `
      <div class="hud-layer">
        <div class="hud-top">
          <div class="resources">
            ${resourceCells}
            <div class="res" data-res="pop"><span class="ico">\u{1F465}</span><span class="val">0/0</span></div>
          </div>
          <div class="hud-top-right">
            <div class="age-badge">Dark Age</div>
            <div class="timer">00:00</div>
            <button class="icon-btn" data-act="pause" aria-label="Pause">\u{23F8}</button>
            <button class="icon-btn" data-act="settings" aria-label="Settings">\u{2699}</button>
          </div>
        </div>

        <div class="hud-left">
          <button class="action-btn" data-act="idle" aria-label="Idle villager">\u{1F3E0}<span>Idle</span><b class="count">0</b></button>
          <button class="action-btn" data-act="military" aria-label="Select all military">\u{2694}<span>Military</span></button>
        </div>

        <div class="hud-bottom-left">
          <div class="minimap-wrap"><canvas class="minimap-canvas" width="192" height="192" aria-label="Minimap"></canvas></div>
          <button class="icon-btn minimap-focus-btn" data-act="camera" aria-label="Focus camera">\u{2316}</button>
        </div>

        <div class="hud-bottom-center">
          <button class="toggle-btn" data-act="attackMove" aria-pressed="false">\u{2197}<span>Attack Move</span></button>
          <button class="toggle-btn" data-act="marquee" aria-pressed="false">\u{25A2}<span>Marquee</span></button>
          <button class="action-btn age-up-btn" data-act="ageUp">\u{2B06}<span>Age Up</span><small class="cost"></small></button>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="sel-name">No selection</div>
            <div class="hp-wrap"><div class="hp-fill"></div></div>
            <div class="sel-stats"></div>
          </div>
          <div class="queue-row hidden">
            <div class="queue-ring"></div>
            <div class="queue-info"></div>
          </div>
          <div class="context-actions"></div>
          <div class="tabs">
            <button class="tab-btn" data-tab="economy">Economy</button>
            <button class="tab-btn" data-tab="military">Military</button>
          </div>
          <div class="build-grid"></div>
          <div class="train-grid"></div>
          <div class="research-grid"></div>
        </div>

        <div class="settings-panel hidden">
          <div class="settings-title">Settings</div>
          <div class="settings-row"><span>Quality</span><button class="grid-btn" data-q="low">Low</button><button class="grid-btn" data-q="medium">Medium</button><button class="grid-btn" data-q="high">High</button></div>
          <div class="settings-row"><span>Sound</span><button class="action-btn" data-act="mute">On</button></div>
          <div class="settings-row"><span>Haptics</span><button class="action-btn" data-act="haptics">On</button></div>
          <div class="settings-row"><button class="action-btn" data-act="surrender">Surrender</button></div>
        </div>

        <div class="pause-overlay hidden">
          <div class="pause-card"><h2>Paused</h2><button class="summary-btn primary" data-act="resume">Resume</button></div>
        </div>

        <div class="summary-overlay hidden">
          <div class="summary-card">
            <h2 class="summary-title">Victory</h2>
            <p class="summary-sub"></p>
            <div class="summary-grid"></div>
            <div class="summary-actions">
              <button class="summary-btn primary" data-act="rematch">New Match</button>
            </div>
          </div>
        </div>

        <div class="build-hint hidden"></div>
        <div class="toast-stack"></div>
      </div>`;
  }

  private cacheElements(): void {
    const q = <T extends Element>(selector: string): T => {
      const el = this.root.querySelector<T>(selector);
      if (!el) throw new Error(`HUD element missing: ${selector}`);
      return el;
    };
    for (const r of RESOURCES) {
      const box = q<HTMLElement>(`.res[data-res="${r}"]`);
      this.resBoxes.set(r, box);
      this.resValues.set(r, q<HTMLElement>(`.res[data-res="${r}"] .val`));
    }
    this.popEl = q<HTMLElement>('.res[data-res="pop"] .val');
    this.ageEl = q<HTMLElement>('.age-badge');
    this.timerEl = q<HTMLElement>('.timer');
    this.nameEl = q<HTMLElement>('.sel-name');
    this.hpFill = q<HTMLElement>('.hp-fill');
    this.statsEl = q<HTMLElement>('.sel-stats');
    this.queueRow = q<HTMLElement>('.queue-row');
    this.queueRing = q<HTMLElement>('.queue-ring');
    this.queueInfo = q<HTMLElement>('.queue-info');
    this.marqueeBtn = q<HTMLButtonElement>('[data-act="marquee"]');
    this.attackBtn = q<HTMLButtonElement>('[data-act="attackMove"]');
    this.ageUpBtn = q<HTMLButtonElement>('[data-act="ageUp"]');
    this.settingsPanel = q<HTMLElement>('.settings-panel');
    this.pauseOverlay = q<HTMLElement>('.pause-overlay');
    this.summaryOverlay = q<HTMLElement>('.summary-overlay');
    this.summaryTitle = q<HTMLElement>('.summary-title');
    this.summarySub = q<HTMLElement>('.summary-sub');
    this.summaryGrid = q<HTMLElement>('.summary-grid');
    this.buildHint = q<HTMLElement>('.build-hint');
    this.toastStack = q<HTMLElement>('.toast-stack');
    this.buildGrid = q<HTMLElement>('.build-grid');
    this.trainGrid = q<HTMLElement>('.train-grid');
    this.researchGrid = q<HTMLElement>('.research-grid');
    this.contextActions = q<HTMLElement>('.context-actions');
  }

  private makeGridButton(label: string, glyph: string, cost: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'grid-btn';
    btn.type = 'button';
    const g = document.createElement('span');
    g.className = 'glyph';
    g.textContent = glyph;
    const t = document.createElement('span');
    t.textContent = label;
    const c = document.createElement('span');
    c.className = 'cost';
    c.textContent = cost;
    btn.append(g, t, c);
    btn.addEventListener('click', onClick, { signal: this.aborter.signal });
    return btn;
  }

  private createButtons(): void {
    for (const type of Object.keys(BUILDING_COST) as BuildingType[]) {
      const ageNote =
        BUILDING_STATS[type].minAge > 0 ? ` \u{00B7} ${AGES[BUILDING_STATS[type].minAge]}` : '';
      const btn = this.makeGridButton(BUILDING_LABEL[type], BUILDING_GLYPH[type], costText(BUILDING_COST[type]) + ageNote, () => {
        if (this.pendingBuild === type) {
          this.cancelPendingBuild();
          return;
        }
        this.pendingBuild = type;
        this.pendingBuildSpot = null;
        this.buildHint.textContent = `Tap terrain to position the ${BUILDING_LABEL[type]}`;
        this.buildHint.classList.remove('hidden');
        this.audio.play('select');
        this.haptics.vibrate('tap');
      });
      this.buildButtons.set(type, btn);
      this.buildGrid.append(btn);
    }

    for (const unit of Object.keys(UNIT_COST) as UnitType[]) {
      const ageNote = UNIT_STATS[unit].minAge > 0 ? ` \u{00B7} ${AGES[UNIT_STATS[unit].minAge]}` : '';
      const btn = this.makeGridButton(UNIT_LABEL[unit], UNIT_GLYPH[unit], costText(UNIT_COST[unit]) + ageNote, () => {
        const building = this.primaryBuilding();
        if (!building) {
          this.audio.play('deny');
          return;
        }
        const cmd: Command = { type: 'train', buildingId: building.id, unit };
        const ok = this.sim.command(PLAYER, [building.id], cmd);
        this.feedback(ok, 'train');
      });
      this.trainButtons.set(unit, btn);
      this.trainGrid.append(btn);
    }

    for (const tech of Object.keys(TECHS) as TechId[]) {
      const btn = this.makeGridButton(TECHS[tech].name, '\u{1F4DA}', costText(TECHS[tech].cost), () => {
        const ok = this.sim.command(PLAYER, [], { type: 'research', tech });
        this.feedback(ok, 'train');
      });
      this.researchButtons.set(tech, btn);
      this.researchGrid.append(btn);
    }

    for (const stance of STANCES) {
      const btn = this.makeGridButton(STANCE_LABEL[stance], '\u{2694}', '', () => {
        const ok = this.sim.command(PLAYER, this.selectionIds, { type: 'stance', stance });
        this.feedback(ok, 'command');
      });
      this.stanceButtons.set(stance, btn);
      this.contextActions.append(btn);
    }

    this.garrisonBtn = this.makeGridButton('Garrison', '\u{1F3E0}', '', () => {
      const units = this.selectionIds.filter((id) => this.sim.entity(id)?.kind === 'unit');
      const building = this.primaryBuilding() ?? this.nearestOwnTownCenter(units);
      if (!building || units.length === 0) {
        this.feedback(false, 'command');
        return;
      }
      const ok = this.sim.command(PLAYER, units, { type: 'garrison', buildingId: building.id });
      this.feedback(ok, 'command');
    });
    this.ungarrisonBtn = this.makeGridButton('Ungarrison', '\u{1F6AA}', '', () => {
      let building = this.primaryBuilding();
      if (!building || building.garrison.length === 0) {
        for (const b of this.sim.buildings()) {
          if (b.team === PLAYER && b.garrison.length > 0) {
            building = b;
            break;
          }
        }
      }
      if (!building) {
        this.feedback(false, 'command');
        return;
      }
      const ok = this.sim.command(PLAYER, [], { type: 'ungarrison', buildingId: building.id });
      this.feedback(ok, 'command');
    });
    this.stopBtn = this.makeGridButton('Stop', '\u{23F9}', '', () => {
      const ok = this.sim.command(PLAYER, this.selectionIds, { type: 'stop' });
      this.feedback(ok, 'command');
    });
    this.contextActions.append(this.garrisonBtn, this.ungarrisonBtn, this.stopBtn);

    for (const q of ['low', 'medium', 'high'] as Quality[]) {
      const btn = this.root.querySelector<HTMLButtonElement>(`[data-q="${q}"]`);
      btn?.addEventListener('click', () => this.setQuality(q), { signal: this.aborter.signal });
    }
  }

  private bindEvents(): void {
    const click = (selector: string, fn: () => void): void => {
      for (const el of this.root.querySelectorAll(selector)) {
        el.addEventListener('click', fn, { signal: this.aborter.signal });
      }
    };
    click('[data-act="pause"]', () => emit('pause'));
    click('[data-act="resume"]', () => emit('pause'));
    click('[data-act="settings"]', () => {
      this.settingsPanel.classList.toggle('hidden');
      this.haptics.vibrate('tap');
    });
    click('[data-act="idle"]', () => this.cycleIdle());
    click('[data-act="military"]', () => this.selectMilitary());
    click('[data-act="camera"]', () => this.focusOnPlayer());
    click('[data-act="attackMove"]', () => {
      this.attackMoveActive = !this.attackMoveActive;
      emit('attackMove', this.attackMoveActive);
      this.syncToggles();
      this.audio.play('command');
      this.haptics.vibrate('tap');
    });
    click('[data-act="marquee"]', () => {
      this.marqueeActive = !this.marqueeActive;
      emit('marquee', this.marqueeActive);
      this.syncToggles();
      this.cancelPendingBuild();
      this.haptics.vibrate('tap');
    });
    click('[data-act="ageUp"]', () => {
      const player = this.sim.player(PLAYER);
      if (player.age >= 2 || !this.afford(AGE_COST[player.age + 1])) {
        this.audio.play('deny');
        return;
      }
      const ok = this.sim.command(PLAYER, [], { type: 'advanceAge' });
      this.feedback(ok, 'ageUp');
    });
    click('[data-act="mute"]', () => {
      this.audio.setMuted(!this.audio.muted);
      const btn = this.root.querySelector('[data-act="mute"]');
      if (btn) btn.textContent = this.audio.muted ? 'Off' : 'On';
      this.persistSettings();
      this.haptics.vibrate('tap');
    });
    click('[data-act="haptics"]', () => {
      this.haptics.setEnabled(!this.haptics.enabled);
      const btn = this.root.querySelector('[data-act="haptics"]');
      if (btn) btn.textContent = this.haptics.enabled ? 'On' : 'Off';
      this.persistSettings();
      this.haptics.vibrate('tap');
    });
    click('[data-act="surrender"]', () => {
      this.sim.command(PLAYER, [], { type: 'surrender' });
      this.haptics.vibrate('alert');
    });
    click('[data-act="rematch"]', () => {
      window.location.href = `${window.location.pathname}?new=1`;
    });

    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('.tab-btn')) {
      btn.addEventListener(
        'click',
        () => {
          this.buildTab = btn.dataset.tab === 'military' ? 'military' : 'economy';
          emit('buildTab', this.buildTab);
          this.syncTabs();
          this.syncPanel();
          this.haptics.vibrate('tap');
        },
        { signal: this.aborter.signal },
      );
    }

    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      canvas.addEventListener('pointerdown', this.onPlacementPointer, {
        capture: true,
        passive: false,
        signal: this.aborter.signal,
      });
    }
  }

  /**
   * Two-step touch placement: the first tap positions a colour-validated ghost
   * (green = legal, red = blocked); tapping the same tile again confirms.
   * This gives touch users the same pre-placement feedback as a mouse ghost.
   */
  private readonly onPlacementPointer = (e: PointerEvent): void => {
    if (this.disposed || !this.pendingBuild || !(e.currentTarget instanceof HTMLCanvasElement)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const canvas = e.currentTarget;
    const world = screenToWorld(this.renderer, canvas, e.clientX, e.clientY);
    const spot = this.sim.snapPlacement(this.pendingBuild, world.x, world.z);
    const firstTap = this.pendingBuildSpot === null;
    const sameSpot =
      this.pendingBuildSpot !== null &&
      Math.abs(this.pendingBuildSpot.x - spot.x) < 0.75 &&
      Math.abs(this.pendingBuildSpot.z - spot.z) < 0.75;

    if (firstTap || !sameSpot) {
      this.pendingBuildSpot = spot;
      const valid = this.sim.canPlace(this.pendingBuild, spot.x, spot.z, PLAYER);
      this.renderer.setGhost(this.pendingBuild, spot.x, spot.z, valid);
      this.buildHint.textContent = valid
        ? `Tap again to build ${BUILDING_LABEL[this.pendingBuild]}`
        : 'Blocked - tap another spot';
      this.buildHint.classList.remove('hidden');
      this.audio.play(valid ? 'select' : 'deny');
      this.haptics.vibrate('tap');
      return;
    }

    const cmd: Command = {
      type: 'place',
      building: this.pendingBuild,
      x: spot.x,
      z: spot.z,
    };
    const ok = this.sim.command(PLAYER, this.selectionIds, cmd);
    this.feedback(ok, 'build');
    if (ok) this.cancelPendingBuild();
  };

  private applyOrientation(): void {
    const warning = document.getElementById('portrait-warning');
    if (!warning) return;
    const portrait = this.orientationMql ? this.orientationMql.matches : window.innerHeight > window.innerWidth;
    warning.classList.toggle('show', portrait && !this.disposed);
    warning.classList.add('js-handled');
  }

  /* ---------------------------------------------------------------------- */

  private afford(cost: Partial<Record<Resource, number>> | undefined): boolean {
    if (!cost) return true;
    return this.sim.canAfford(PLAYER, cost as unknown as Partial<Record<string, number>>);
  }

  private feedback(ok: boolean, sfx: Parameters<AudioManager['play']>[0]): void {
    if (ok) {
      this.audio.play(sfx);
      this.haptics.vibrate(sfx === 'build' ? 'build' : 'tap');
    } else {
      this.audio.play('deny');
      this.haptics.vibrate('alert');
    }
  }

  private cancelPendingBuild(): void {
    this.pendingBuild = null;
    this.pendingBuildSpot = null;
    this.renderer.setGhost(null, 0, 0, false);
    this.buildHint.classList.add('hidden');
  }

  private primaryBuilding() {
    for (const id of this.selectionIds) {
      const entity = this.sim.entity(id);
      if (entity && entity.team === PLAYER && entity.kind === 'building') return entity;
    }
    return undefined;
  }

  /** Garrison shortcut: the nearest Town Center to the selected villagers. */
  private nearestOwnTownCenter(unitIds: number[]): Building | undefined {
    const first = unitIds.length > 0 ? this.sim.entity(unitIds[0]!) : undefined;
    let best: Building | undefined;
    let bestD = Infinity;
    for (const b of this.sim.buildings()) {
      if (b.team !== PLAYER || b.type !== 'townCenter' || !b.alive) continue;
      if (!first) return b;
      const d = (b.x - first.x) ** 2 + (b.z - first.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  private cycleIdle(): void {
    const idle = [...this.sim.units()].filter((u) => u.team === PLAYER && u.type === 'villager' && u.task.kind === 'idle');
    if (!idle.length) {
      this.audio.play('deny');
      this.toast('No idle villagers');
      return;
    }
    this.idleIndex = (this.idleIndex + 1) % idle.length;
    const unit = idle[this.idleIndex];
    focusCamera(this.renderer, unit.x, unit.z);
    this.selectInternal([unit.id]);
    this.audio.play('select');
    this.haptics.vibrate('tap');
    emit('idleVillager');
  }

  private selectMilitary(): void {
    const ids: number[] = [];
    let sx = 0;
    let sz = 0;
    for (const unit of this.sim.units()) {
      if (unit.team !== PLAYER || unit.type === 'villager') continue;
      ids.push(unit.id);
      sx += unit.x;
      sz += unit.z;
    }
    if (!ids.length) {
      this.audio.play('deny');
      this.toast('No military units');
      return;
    }
    focusCamera(this.renderer, sx / ids.length, sz / ids.length);
    this.selectInternal(ids);
    this.audio.play('select');
    this.haptics.vibrate('tap');
    emit('selectMilitary');
  }

  private focusOnPlayer(): void {
    const selected = this.selectionIds.length ? this.sim.entity(this.selectionIds[0]) : undefined;
    if (selected) {
      focusCamera(this.renderer, selected.x, selected.z);
      return;
    }
    for (const building of this.sim.buildings()) {
      if (building.team === PLAYER && building.type === 'townCenter') {
        focusCamera(this.renderer, building.x, building.z);
        return;
      }
    }
  }

  private selectInternal(ids: number[]): void {
    this.setSelection(ids);
    emit('selection', ids.slice());
  }

  private toast(text: string): void {
    if (this.disposed || !text) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toastStack.append(el);
    const timer = window.setTimeout(() => {
      el.remove();
      const i = this.toastTimers.indexOf(timer);
      if (i >= 0) this.toastTimers.splice(i, 1);
    }, 2600);
    this.toastTimers.push(timer);
    while (this.toastStack.childElementCount > 4) this.toastStack.firstElementChild?.remove();
  }

  /* ---------------------------------------------------------------------- */

  private syncResources(): void {
    const p = this.sim.player(PLAYER);
    for (const r of RESOURCES) {
      const value = Math.floor(p.resources[r] ?? 0);
      this.resValues.get(r)!.textContent = String(value);
      this.resBoxes.get(r)!.classList.toggle('low', value < 60);
    }
    this.popEl.textContent = `${p.pop}/${p.popCap}`;
    this.popEl.parentElement?.classList.toggle('low', p.pop >= p.popCap);
  }

  private syncSelection(): void {
    if (!this.selectionIds.length) {
      const flagged: number[] = [];
      for (const entity of this.sim.entities()) {
        if (entity.selected && entity.team === PLAYER) flagged.push(entity.id);
      }
      if (flagged.length) this.selectionIds = flagged;
    }
    const entity = this.selectionIds.length ? this.sim.entity(this.selectionIds[0]) : undefined;
    if (!entity) {
      this.nameEl.textContent = 'No selection';
      this.hpFill.style.width = '0%';
      this.statsEl.textContent = '';
      return;
    }
    const title =
      this.selectionIds.length > 1
        ? `${this.selectionIds.length} selected`
        : entity.kind === 'unit'
          ? UNIT_LABEL[entity.type as UnitType] ?? entity.type
          : entity.kind === 'building'
            ? BUILDING_LABEL[entity.type as BuildingType] ?? entity.type
            : RESOURCE_LABEL[entity.type as Resource] ?? entity.type;
    this.nameEl.textContent = title;
    const ratio = entity.maxHp > 0 ? Math.max(0, Math.min(1, entity.hp / entity.maxHp)) : 0;
    this.hpFill.style.width = `${ratio * 100}%`;
    this.hpFill.classList.toggle('hurt', ratio < 0.4);

    if (entity.kind === 'unit') {
      const carry = entity.carryType ? ` | Carry ${Math.floor(entity.carry)}/${entity.carryCap}` : '';
      this.statsEl.textContent = `HP ${Math.ceil(entity.hp)}/${entity.maxHp} | ATK ${entity.attack} | RNG ${entity.range.toFixed(1)} | SPD ${entity.speed.toFixed(1)} | ${STANCE_LABEL[entity.stance]}${carry}`;
    } else if (entity.kind === 'building') {
      const extra = entity.progress < 1 ? ` | Building ${Math.round(entity.progress * 100)}%` : '';
      this.statsEl.textContent = `HP ${Math.ceil(entity.hp)}/${entity.maxHp}${extra} | Garrison ${entity.garrison.length}`;
    } else if (entity.kind === 'resource') {
      this.statsEl.textContent = `${RESOURCE_LABEL[entity.resource] ?? entity.resource}: ${Math.ceil(entity.amount)} remaining`;
    } else {
      this.statsEl.textContent = '';
    }
  }

  private syncPanel(): void {
    const player = this.sim.player(PLAYER);
    const building = this.primaryBuilding();
    const hasUnits = this.selectionIds.some((id) => {
      const e = this.sim.entity(id);
      return !!e && e.team === PLAYER && e.kind === 'unit';
    });

    for (const [type, btn] of this.buildButtons) {
      const visible = this.buildTab === 'military' ? MILITARY_BUILDINGS.includes(type) : ECONOMY_BUILDINGS.includes(type);
      btn.classList.toggle('hidden', !visible);
      btn.disabled = !this.afford(BUILDING_COST[type]) || player.age < BUILDING_STATS[type].minAge;
    }

    for (const [unit, btn] of this.trainButtons) {
      const stats = UNIT_STATS[unit];
      const required = stats.requiredBuilding;
      const visible = !!building && (required ? required === building.type : building.type === 'townCenter');
      btn.classList.toggle('hidden', !visible);
      btn.disabled = !visible || player.age < stats.minAge || !this.afford(UNIT_COST[unit]) || player.pop >= player.popCap;
    }

    for (const [tech, btn] of this.researchButtons) {
      const info = TECHS[tech];
      const visible = !!building && info.building === building.type && info.age <= player.age;
      btn.classList.toggle('hidden', !visible);
      btn.disabled = !visible || !this.afford(info.cost) || player.researching === tech;
    }

    for (const [stance, btn] of this.stanceButtons) {
      btn.classList.toggle('hidden', !hasUnits);
      const first = this.selectionIds.map((id) => this.sim.entity(id)).find((e) => e && e.kind === 'unit');
      btn.classList.toggle('on', !!first && first.kind === 'unit' && first.stance === stance);
    }

    const unitIds = this.selectionIds.filter((id) => this.sim.entity(id)?.kind === 'unit');
    const garrisonTarget =
      building?.type === 'townCenter' ? building : this.nearestOwnTownCenter(unitIds);
    let ungarrisonTarget: Building | undefined =
      building?.type === 'townCenter' && building.garrison.length > 0 ? building : undefined;
    if (!ungarrisonTarget) {
      for (const b of this.sim.buildings()) {
        if (b.team === PLAYER && b.type === 'townCenter' && b.garrison.length > 0) {
          ungarrisonTarget = b;
          break;
        }
      }
    }
    this.garrisonBtn.classList.toggle('hidden', unitIds.length === 0 || !garrisonTarget);
    this.ungarrisonBtn.classList.toggle('hidden', !ungarrisonTarget);
    this.stopBtn.classList.toggle('hidden', !hasUnits);

    if (building && building.queue.length) {
      const order = building.queue[0];
      this.queueRow.classList.remove('hidden');
      const progress = order.duration > 0 ? Math.max(0, Math.min(1, order.progress / order.duration)) : 0;
      this.queueRing.style.setProperty('--p', String(Math.round(progress * 100)));
      this.queueInfo.replaceChildren();
      const label = document.createElement('b');
      label.textContent = UNIT_LABEL[order.type] ?? order.type;
      const detail = document.createElement('div');
      detail.textContent = `${building.queue.length} queued - ${Math.max(0, order.duration - order.progress).toFixed(1)}s`;
      this.queueInfo.append(label, detail);
    } else {
      this.queueRow.classList.add('hidden');
    }
  }

  private syncTabs(): void {
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('.tab-btn')) {
      const active = btn.dataset.tab === this.buildTab;
      btn.classList.toggle('on', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  private syncToggles(): void {
    this.marqueeBtn.classList.toggle('on', this.marqueeActive);
    this.attackBtn.classList.toggle('on', this.attackMoveActive);
    this.marqueeBtn.setAttribute('aria-pressed', String(this.marqueeActive));
    this.attackBtn.setAttribute('aria-pressed', String(this.attackMoveActive));
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('[data-q]')) {
      btn.classList.toggle('on', btn.dataset.q === this.quality);
    }
    const mute = this.root.querySelector('[data-act="mute"]');
    if (mute) mute.textContent = this.audio.muted ? 'Off' : 'On';
    const haptic = this.root.querySelector('[data-act="haptics"]');
    if (haptic) haptic.textContent = this.haptics.enabled ? 'On' : 'Off';
  }

  private hasComplete(type: BuildingType): boolean {
    for (const b of this.sim.buildings()) {
      if (b.team === PLAYER && b.type === type && b.progress >= 0.999) return true;
    }
    return false;
  }

  private syncAge(): void {
    const player = this.sim.player(PLAYER);
    this.ageEl.textContent = AGES[player.age] ?? 'Dark Age';
    const nextAge = player.age + 1;
    const nextCost = player.age < 2 ? AGE_COST[nextAge] : undefined;
    const prereqMet =
      nextAge === 1
        ? this.hasComplete('barracks')
        : nextAge === 2
          ? this.hasComplete('barracks') && this.hasComplete('archeryRange')
          : true;
    const cost = this.ageUpBtn.querySelector('.cost');
    if (cost) {
      cost.textContent = !nextCost
        ? 'Max'
        : prereqMet
          ? costText(nextCost)
          : nextAge === 1
            ? 'Barracks'
            : 'Barracks + Range';
    }
    this.ageUpBtn.disabled = player.age >= 2 || !this.afford(nextCost) || !prereqMet;
    const idle = this.root.querySelector('.action-btn[data-act="idle"] .count');
    if (idle) {
      let count = 0;
      for (const u of this.sim.units()) if (u.team === PLAYER && u.type === 'villager' && u.task.kind === 'idle') count++;
      idle.textContent = String(count);
    }
  }
}
