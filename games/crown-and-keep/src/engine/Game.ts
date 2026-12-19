import {
  BUILDING_DEFS,
  TICK_DT,
  UNIT_DEFS,
} from '../core/config';
import { clamp, distance } from '../core/math';
import type {
  BuildingKind,
  GameEvent,
  MatchSummary,
  Stance,
  TechId,
  Unit,
  UnitKind,
} from '../core/types';
import type { CommandMode, GameState, HudGame, PlacementInfo, SaveInfo } from '../core/uiTypes';
import { AudioManager } from '../audio/AudioManager';
import { PathClient } from './PathClient';
import {
  clearSave,
  haptic,
  loadSave,
  loadSettings,
  recordMatch,
  saveGame,
  saveSettings,
  type Settings,
} from './persistence';
import { AssetLibrary } from '../render/assets';
import { sceneToTile } from '../render/CameraRig';
import { SceneRenderer } from '../render/SceneRenderer';
import { ScenarioRunner } from '../campaign/ScenarioRunner';
import { loadProgress, recordMissionWin, type CampaignProgress } from '../campaign/progress';
import { createScenarioWorld, findScenario, nextMission } from '../campaign/scenarios';
import type { Scenario, ScenarioStatus } from '../campaign/types';
import { ControlGroups } from '../core/controlGroups';
import type { AIDifficulty } from '../core/difficulty';
import { World, type WorldSave } from '../sim/World';
import { HUD } from '../ui/HUD';
import { TouchControls, type TouchGame } from '../ui/TouchControls';

export class Game implements HudGame, TouchGame {
  state: GameState = 'loading';
  world: World;
  selection = { units: new Set<number>(), buildings: new Set<number>() };
  settings: Settings;
  placement: PlacementInfo | null = null;
  commandMode: CommandMode = 'none';
  marqueeMode = false;
  hasSave = false;
  saveInfo: SaveInfo | null = null;
  summary: MatchSummary | null = null;

  private readonly sceneRoot: HTMLElement;
  private readonly uiRoot: HTMLElement;
  private readonly fxRoot: HTMLElement;
  readonly groups = new ControlGroups();
  /** Active tutorial / campaign mission, if any. */
  scenario: ScenarioRunner | null = null;
  scenarioStatus: ScenarioStatus | null = null;
  campaignProgress: CampaignProgress = loadProgress();
  private readonly audio = new AudioManager();
  private readonly pathing: PathClient;
  private assets: AssetLibrary;
  private renderer: SceneRenderer;
  private hud!: HUD;
  private touch!: TouchControls;
  private savedGame: WorldSave | null = null;
  private accumulator = 0;
  private lastFrame = 0;
  private raf = 0;
  private autosaveClock = 0;
  private idleCursor = 0;
  private lastTapUnitId = 0;
  private lastTapAt = 0;
  private lastTapBuildingId = 0;
  private started = false;
  private disposed = false;
  private saveFailed = false;
  private userActivated = false;

  constructor(sceneRoot: HTMLElement, uiRoot: HTMLElement, fxRoot: HTMLElement) {
    this.sceneRoot = sceneRoot;
    this.uiRoot = uiRoot;
    this.fxRoot = fxRoot;
    this.settings = loadSettings();
    this.audio.setEnabled(this.settings.audio);
    this.audio.setVolume(this.settings.volume);
    this.pathing = new PathClient();
    this.assets = new AssetLibrary();
    // The real world/renderer are prepared in boot(); a throwaway world keeps
    // strict property initialization honest for the menu-first lifecycle.
    this.world = new World(20261210, this.pathing);
    this.renderer = null as unknown as SceneRenderer;
    void this.fxRoot;
  }

  get cameraRig() {
    return this.renderer.cameraRig;
  }

  async boot(): Promise<void> {
    this.setBoot(0.04, 'Clearing the forest…');
    try {
      const save = await loadSave();
      if (save) {
        this.savedGame = save;
        this.hasSave = true;
        const age = save.economies[0]?.age ?? 1;
        this.saveInfo = { time: save.time, age, savedAt: Date.now() };
        this.setBoot(0.1, 'Restoring your keep…');
      }
      const seed = save?.seed ?? randomSeed();
      this.world = new World(seed, this.pathing);
      if (save) {
        try {
          this.world.restore(save);
          this.groups.load(save.controlGroups);
          this.attachScenario(findScenario(this.world.scenarioId));
          this.scenario?.load(save.scenarioMet);
        } catch {
          this.savedGame = null;
          this.hasSave = false;
          this.saveInfo = null;
          this.world = new World(randomSeed(), this.pathing);
        }
      }
      this.setBoot(0.16, 'Forging the asset pack…');
      let highestBoot = 0;
      await this.assets.load((loaded, total) => {
        const fraction = loaded / Math.max(1, total);
        highestBoot = Math.max(highestBoot, fraction);
        const progress = 0.15 + highestBoot * 0.55;
        this.setBoot(progress, loaded < total ? `Raising structures… ${loaded}/${total}` : 'Marshalling the garrison…');
      });
      this.setBoot(0.78, 'Waking the renderer…');
      this.renderer = new SceneRenderer(this.sceneRoot, this.world, this.assets, this.settings.quality);
      this.state = 'menu';
      this.setBoot(0.9, 'Sharpening quills…');
      this.hud = new HUD(this.uiRoot, this.fxRoot, this);
      this.touch = new TouchControls(this.sceneRoot, this);
      const markActivated = () => {
        this.userActivated = true;
      };
      window.addEventListener('pointerdown', markActivated, { once: true, capture: true });
      window.addEventListener('keydown', markActivated, { once: true, capture: true });
      this.bindLifecycle();
      this.setBoot(1, 'Ready');
      window.setTimeout(() => this.hideBoot(), 260);
      this.lastFrame = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    } catch (error) {
      console.error('[Crown & Keep] boot failed', error);
      this.setBootError(
        error instanceof Error ? error.message : 'The realm could not be rendered. WebGL 2 may be unavailable.',
      );
    }
  }

  private setBoot(progress: number, status: string): void {
    const bar = document.querySelector<HTMLElement>('.boot-progress > span');
    const label = document.querySelector<HTMLElement>('.boot-status');
    const percent = document.querySelector<HTMLElement>('.boot-percent');
    if (bar) bar.style.width = `${Math.round(clamp(progress, 0, 1) * 100)}%`;
    if (label) label.textContent = status;
    if (percent) percent.textContent = `${Math.round(clamp(progress, 0, 1) * 100)}%`;
  }

  private setBootError(message: string): void {
    const card = document.querySelector<HTMLElement>('.boot-card');
    if (card) card.innerHTML = `<div class="boot-crest">!</div><h1>The drawbridge is stuck</h1><p>${message}</p><p class="boot-hint">Requires a WebGL 2 capable browser. Try Chrome or Safari with hardware acceleration enabled.</p>`;
  }

  private hideBoot(): void {
    const boot = document.getElementById('boot');
    if (!boot) return;
    boot.classList.add('leaving');
    window.setTimeout(() => boot.remove(), 450);
  }

  private bindLifecycle(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (this.state === 'playing') {
          this.state = 'paused';
          void this.persist();
        }
      }
    });
    window.addEventListener('pagehide', () => {
      if (this.state === 'playing' || this.state === 'paused') void this.persist();
    });
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const raw = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.1, Math.max(0, raw));
    if (this.state === 'playing' && this.touch) this.touch.update(dt);
    if (this.state === 'playing') {
      this.accumulator = Math.min(this.accumulator + dt, 0.22);
      let steps = 0;
      while (this.accumulator >= TICK_DT && steps < 5) {
        this.world.update(TICK_DT);
        this.drainEvents();
        if (this.scenario && (this.world.tick & 7) === 0) this.evaluateScenario();
        this.accumulator -= TICK_DT;
        steps++;
        if (this.state !== 'playing') break;
      }
      this.autosaveClock += dt;
      if (this.autosaveClock >= 14) {
        this.autosaveClock = 0;
        void this.persist();
      }
    } else {
      this.accumulator = 0;
    }
    this.pruneSelection();
    const alpha = this.state === 'playing' ? clamp(this.accumulator / TICK_DT, 0, 1) : 1;
    if (this.renderer) {
      this.renderer.render(dt, alpha, this.selection);
      const listener = sceneToTile(this.renderer.cameraRig.target.x, this.renderer.cameraRig.target.z);
      this.audio.setListener(listener.x, listener.z);
    }
    this.hud?.update(dt, now / 1000);
  };

  // ───────────────────────────────────── Events ─────────────────────────────────────

  private drainEvents(): void {
    if (this.world.events.length === 0) return;
    const events = this.world.events.splice(0, this.world.events.length);
    for (const event of events) this.handleEvent(event);
  }

  private handleEvent(event: GameEvent): void {
    switch (event.type) {
      case 'sfx':
        this.audio.play(event.name, { x: event.x, z: event.z, volume: event.volume });
        break;
      case 'fx':
        if (this.world.isTileVisible(event.x, event.z)) this.renderer?.handleEvent(event);
        break;
      case 'popup': {
        if (!this.renderer) break;
        if (!this.world.isTileVisible(event.x, event.z)) break;
        const projected = this.renderer.cameraRig.tileToScreen(event.x, event.z, 2.4);
        this.hud?.floatText(
          event.text,
          projected.x + (Math.random() - 0.5) * 24,
          projected.y + (Math.random() - 0.5) * 12,
          event.kind,
        );
        break;
      }
      case 'alert':
        this.hud?.showToast(event.text, event.tone);
        break;
      case 'attackPing':
        this.hud?.pingMinimap(event.x, event.z, event.owner !== 0);
        break;
      case 'underAttack':
        this.hud?.flashUnderAttack();
        this.hud?.pingMinimap(event.x, event.z, true);
        this.haptic([35, 55, 55, 35]);
        break;
      case 'ageUp':
        this.haptic([25, 40, 25, 40, 110]);
        break;
      case 'buildingPlaced':
        this.haptic(18);
        break;
      case 'gameOver':
        this.finishMatch(event.summary);
        break;
      default:
        break;
    }
  }

  private finishMatch(summary: MatchSummary): void {
    if (this.state === 'matchover') return;
    this.state = 'matchover';
    this.summary = summary;
    this.selection.units.clear();
    this.selection.buildings.clear();
    this.placement = null;
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.renderer?.hidePlacement();
    this.audio.play(summary.winner === 0 ? 'victory' : 'defeat', { volume: 0.7 });
    recordMatch(summary);
    if (this.scenario && summary.winner === 0) {
      this.campaignProgress = recordMissionWin(this.scenario.scenario.id, summary.duration);
    }
    this.haptic(summary.winner === 0 ? [40, 60, 40, 60, 160] : [160, 70, 160]);
    this.hasSave = false;
    this.saveInfo = null;
    this.savedGame = null;
    void clearSave();
  }

  private pruneSelection(): void {
    for (const id of [...this.selection.units]) {
      const unit = this.world.getUnit(id);
      if (!unit || unit.phase === 'dead' || unit.garrisonedIn) this.selection.units.delete(id);
    }
    for (const id of [...this.selection.buildings]) {
      const building = this.world.getBuilding(id);
      if (!building || building.owner !== 0 || building.destroyedAt >= 0) {
        this.selection.buildings.delete(id);
      }
    }
  }

  // ───────────────────────────────────── Menus / state ────────────────────────────────────

  startNewGame(): void {
    void this.audio.unlock();
    this.requestOrientationLock();
    this.buildFreshWorld(null);
  }

  newGame(): void {
    this.startNewGame();
  }

  restart(): void {
    void this.audio.unlock();
    this.requestOrientationLock();
    this.buildFreshWorld(this.scenario?.scenario ?? null);
  }

  continueGame(): void {
    if (!this.hasSave && !this.savedGame) {
      this.hud?.showToast('No saved realm yet. Begin a new skirmish.', 'info');
      return;
    }
    void this.audio.unlock();
    this.requestOrientationLock();
    this.state = 'playing';
    this.lastFrame = performance.now();
    this.accumulator = 0;
    this.commandMode = 'none';
    this.placement = null;
    this.renderer.hidePlacement();
    this.hud?.showToast('Your realm awaits, my liege. Tap a villager to begin.', 'info');
    this.haptic(12);
  }

  /** Begin a tutorial or campaign mission from the menu. */
  startMission(id: string): void {
    const scenario = findScenario(id);
    if (!scenario) return;
    void this.audio.unlock();
    this.requestOrientationLock();
    this.buildFreshWorld(scenario);
    for (const line of scenario.brief) this.hud?.showToast(line, 'info');
  }

  nextMissionId(): string | null {
    return this.scenario ? (nextMission(this.scenario.scenario.id)?.id ?? null) : null;
  }

  private attachScenario(scenario: Scenario | null): void {
    this.scenario = scenario ? new ScenarioRunner(scenario) : null;
    this.scenarioStatus = null;
  }

  private evaluateScenario(): void {
    if (!this.scenario || this.world.gameOver) return;
    const kinds = new Set<import('../core/types').UnitKind>();
    for (const id of this.selection.units) {
      const unit = this.world.getUnit(id);
      if (unit) kinds.add(unit.kind);
    }
    let filled = 0;
    for (let slot = 1; slot <= 9; slot++) if (this.groups.size(slot) > 0) filled++;
    const status = this.scenario.evaluate(this.world, { selectedKinds: kinds, filledGroups: filled });
    this.scenarioStatus = status;
    if (status.complete) this.world.declareVictory(0, 'objective');
    else if (status.timedOut) this.world.declareVictory(1, 'timeout');
    this.drainEvents();
  }

  private buildFreshWorld(scenario: Scenario | null = null): void {
    this.attachScenario(scenario);
    const seed = randomSeed();
    this.world = scenario
      ? createScenarioWorld(scenario, this.pathing)
      : new World(seed, this.pathing, { difficulty: this.settings.difficulty });
    this.selection.units.clear();
    this.selection.buildings.clear();
    this.groups.clear();
    this.summary = null;
    this.hasSave = false;
    this.saveInfo = null;
    this.savedGame = null;
    this.placement = null;
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.idleCursor = 0;
    this.lastTapUnitId = 0;
    this.lastTapBuildingId = 0;
    this.autosaveClock = 0;
    this.accumulator = 0;
    if (this.renderer) {
      this.renderer.dispose();
      this.sceneRoot.innerHTML = '';
    }
    this.renderer = new SceneRenderer(this.sceneRoot, this.world, this.assets, this.settings.quality);
    this.renderer.setSelection(this.selection);
    this.state = 'playing';
    this.lastFrame = performance.now();
    void clearSave();
    this.hud?.showToast(
      scenario ? `Mission: ${scenario.title}` : 'A new skirmish begins. Raise your keep and gather the wilds.',
      'good',
    );
    this.haptic(16);
  }

  togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.cancelModes(true);
      void this.persist();
      this.audio.play('click');
    } else if (this.state === 'paused') {
      this.resume();
    }
  }

  resume(): void {
    if (this.state !== 'paused') return;
    void this.audio.unlock();
    this.state = 'playing';
    this.accumulator = 0;
    this.lastFrame = performance.now();
  }

  returnToMenu(): void {
    if (this.world.gameOver) {
      this.state = 'menu';
      this.selection.units.clear();
      this.selection.buildings.clear();
      this.cancelModes(true);
      return;
    }
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'matchover') {
      void this.persist().then(() => {
        this.hasSave = true;
        this.saveInfo = { time: this.world.time, age: this.world.getBank(0).age, savedAt: Date.now() };
        this.state = 'menu';
        this.selection.units.clear();
        this.selection.buildings.clear();
        this.cancelModes(true);
      });
    }
  }

  surrender(): void {
    if (this.world.gameOver) return;
    this.world.surrender(0);
    this.drainEvents();
    if (this.state === 'paused') {
      // Finish immediately even though simulation ticks are paused.
      this.drainEvents();
    }
  }

  setQuality(quality: 'low' | 'medium' | 'high'): void {
    this.settings.quality = quality;
    saveSettings(this.settings);
    this.renderer?.setQuality(quality);
  }

  setDifficulty(difficulty: AIDifficulty): void {
    this.settings.difficulty = difficulty;
    saveSettings(this.settings);
  }

  toggleAudio(): void {
    this.settings.audio = !this.settings.audio;
    this.audio.setEnabled(this.settings.audio);
    saveSettings(this.settings);
    if (this.settings.audio) void this.audio.unlock();
  }

  toggleHaptics(): void {
    this.settings.haptics = !this.settings.haptics;
    saveSettings(this.settings);
    if (this.settings.haptics) haptic(14);
  }

  setVolume(value: number): void {
    this.settings.volume = clamp(value, 0, 1);
    this.audio.setVolume(this.settings.volume);
    saveSettings(this.settings);
  }

  private haptic(pattern: number | number[]): void {
    if (this.settings.haptics && this.userActivated) haptic(pattern);
  }

  private async persist(): Promise<void> {
    if (this.world.gameOver) return;
    const ok = await saveGame({
      ...this.world.serialize(),
      controlGroups: this.groups.toJSON(),
      ...(this.scenario ? { scenarioMet: this.scenario.snapshot() } : {}),
    });
    if (ok) {
      this.hasSave = true;
      this.saveInfo = { time: this.world.time, age: this.world.getBank(0).age, savedAt: Date.now() };
      this.saveFailed = false;
    } else if (!this.saveFailed) {
      this.saveFailed = true;
      this.hud?.showToast('Autosave failed — storage is unavailable.', 'warn');
    }
  }

  private requestOrientationLock(): void {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      orientation.lock?.('landscape').catch(() => undefined);
    } catch {
      // iOS Safari does not support orientation locking; the manifest hint remains.
    }
  }

  // ───────────────────────────────────── Selection / commands ─────────────────────────────────────

  clearSelection(): void {
    this.selection.units.clear();
    this.selection.buildings.clear();
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.cancelPlacement(true);
    this.lastTapUnitId = 0;
    this.lastTapBuildingId = 0;
  }

  private selectUnits(ids: Iterable<number>): void {
    this.selection.units.clear();
    this.selection.buildings.clear();
    for (const id of ids) {
      const unit = this.world.getUnit(id);
      if (unit && unit.owner === 0 && unit.phase !== 'dead' && !unit.garrisonedIn) this.selection.units.add(id);
    }
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.audio.play('click', { volume: 0.2 });
  }

  private selectBuilding(id: number): void {
    const building = this.world.getBuilding(id);
    if (!building || building.owner !== 0 || building.destroyedAt >= 0) return;
    this.selection.units.clear();
    this.selection.buildings.clear();
    this.selection.buildings.add(id);
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.audio.play('click', { volume: 0.2 });
  }

  cycleIdleVillager(): void {
    if (this.state !== 'playing') return;
    const idle = this.world.getIdleVillagers(0).sort((a, b) => a.id - b.id);
    if (idle.length === 0) {
      this.hud.showToast('All villagers are busy.', 'info');
      return;
    }
    this.idleCursor %= idle.length;
    const unit = idle[this.idleCursor]!;
    this.idleCursor++;
    this.selectUnits([unit.id]);
    this.renderer.cameraRig.focusTile(unit.x, unit.z);
    this.haptic(8);
  }

  /** Store the current unit selection in a control group (add = append). */
  assignGroup(slot: number, add = false): void {
    if (this.state !== 'playing') return;
    const ids = this.selectedUnitIds();
    if (ids.length === 0) {
      this.hud.showToast('Select units first, then assign them to a group.', 'info');
      return;
    }
    const size = this.groups.assign(slot, ids, add);
    this.audio.play('click', { volume: 0.3 });
    this.haptic(14);
    this.hud.showToast(`Group ${slot}: ${size} unit${size === 1 ? '' : 's'}.`, 'good');
  }

  /** Select a control group; a quick second recall centres the camera on it. */
  recallGroup(slot: number): void {
    if (this.state !== 'playing') return;
    const ids = this.groups.members(slot, (id) => {
      const unit = this.world.getUnit(id);
      return !!unit && unit.owner === 0 && unit.phase !== 'dead';
    });
    const usable = ids.filter((id) => !this.world.getUnit(id)?.garrisonedIn);
    if (usable.length === 0) {
      this.hud.showToast(`Group ${slot} is empty.`, 'info');
      return;
    }
    const repeat = this.groups.noteRecall(slot, performance.now());
    this.selectUnits(usable);
    if (repeat) {
      const units = usable.map((id) => this.world.getUnit(id)!);
      const x = units.reduce((s, u) => s + u.x, 0) / units.length;
      const z = units.reduce((s, u) => s + u.z, 0) / units.length;
      this.renderer.cameraRig.focusTile(x, z);
    }
    this.haptic(8);
  }

  groupSize(slot: number): number {
    return this.groups.size(slot);
  }

  selectAllMilitary(): void {
    if (this.state !== 'playing') return;
    const army = this.world.getMilitary(0).filter((unit) => !unit.garrisonedIn);
    if (army.length === 0) {
      this.hud.showToast('No soldiers have answered the call yet.', 'info');
      return;
    }
    this.selectUnits(army.map((unit) => unit.id));
    const avgX = army.reduce((sum, unit) => sum + unit.x, 0) / army.length;
    const avgZ = army.reduce((sum, unit) => sum + unit.z, 0) / army.length;
    this.renderer.cameraRig.focusTile(avgX, avgZ);
    this.hud.showToast(`${army.length} soldiers selected.`, 'good');
  }

  focusOnTownCenter(): void {
    const tc = this.world.getCompletedBuildings(0, 'towncenter')[0] ?? this.world.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter');
    if (!tc) return;
    this.renderer.cameraRig.focusTile(tc.x, tc.z);
    this.selectBuilding(tc.id);
    this.audio.play('click');
  }

  toggleAttackMove(): void {
    if (this.state !== 'playing') return;
    if (this.selectedUnitIds().length === 0) {
      this.hud.showToast('Select soldiers or villagers first.', 'info');
      return;
    }
    this.marqueeMode = false;
    this.cancelPlacement(true);
    this.commandMode = this.commandMode === 'attackMove' ? 'none' : 'attackMove';
    this.audio.play('click');
    if (this.commandMode === 'attackMove') this.hud.showToast('Attack-move armed — tap a destination.', 'warn');
  }

  toggleMarquee(): void {
    if (this.state !== 'playing') return;
    this.commandMode = 'none';
    this.cancelPlacement(true);
    this.marqueeMode = !this.marqueeMode;
    this.audio.play('click');
    if (this.marqueeMode) this.hud.showToast('Marquee armed — drag a box around your units.', 'info');
  }

  stopSelected(): void {
    const ids = this.selectedUnitIds();
    if (ids.length === 0) return;
    this.world.orderStop(ids);
    this.audio.play('ack', { volume: 0.35 });
    this.haptic(8);
  }

  cancelCommandMode(): void {
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.cancelPlacement(true);
  }

  cancelModes(silent = false): void {
    this.commandMode = 'none';
    this.marqueeMode = false;
    this.cancelPlacement(true);
    if (!silent) this.audio.play('click');
  }

  private selectedUnitIds(): number[] {
    const ids: number[] = [];
    for (const id of this.selection.units) {
      const unit = this.world.getUnit(id);
      if (unit && unit.owner === 0 && unit.phase !== 'dead' && !unit.garrisonedIn) ids.push(id);
    }
    return ids;
  }

  private selectedBuildings(): import('../core/types').Building[] {
    const out: import('../core/types').Building[] = [];
    for (const id of this.selection.buildings) {
      const building = this.world.getBuilding(id);
      if (building && building.owner === 0 && building.destroyedAt < 0) out.push(building);
    }
    return out;
  }

  setStance(stance: Stance): void {
    const military = this.selectedUnitIds().filter((id) => this.world.getUnit(id)?.kind !== 'villager');
    if (military.length === 0) return;
    this.world.setStance(military, stance);
    this.audio.play('ack', { volume: 0.3 });
    this.haptic(6);
  }

  beginGarrison(): void {
    const ids = this.selectedUnitIds();
    if (ids.length === 0) {
      this.hud.showToast('Select units to garrison.', 'info');
      return;
    }
    if (!this.world.getCompletedBuildings(0, 'towncenter').length) {
      this.hud.showToast('A completed Town Center is required.', 'warn');
      return;
    }
    this.marqueeMode = false;
    this.cancelPlacement(true);
    this.commandMode = 'garrison';
    this.hud.showToast('Tap your Town Center to garrison the selected units.', 'info');
  }

  ungarrisonSelected(): void {
    const building = this.selectedBuildings()[0];
    if (!building || building.kind !== 'towncenter') return;
    this.world.ungarrison(building.id);
    this.hud.showToast('Garrison released.', 'info');
    this.audio.play('ack');
  }

  beginRally(): void {
    const building = this.selectedBuildings()[0];
    if (!building) {
      this.hud.showToast('Select a building first.', 'info');
      return;
    }
    this.marqueeMode = false;
    this.cancelPlacement(true);
    this.commandMode = 'rally';
    this.hud.showToast('Tap the field to set the rally point.', 'info');
  }

  startPlacement(kind: BuildingKind): void {
    if (this.state !== 'playing') return;
    const def = BUILDING_DEFS[kind];
    if (this.world.getBank(0).age < def.ageUnlock) {
      this.hud.showToast(`${def.name} unlocks in the ${def.ageUnlock === 2 ? 'Feudal' : 'Castle'} Age.`, 'warn');
      return;
    }
    const villagers = this.selectedUnitIds().filter((id) => this.world.getUnit(id)?.kind === 'villager');
    if (villagers.length === 0) {
      this.hud.showToast('Select at least one villager to build.', 'warn');
      return;
    }
    if (!this.world.canAfford(0, def.cost)) {
      this.hud.showToast(`Not enough resources for a ${def.name}.`, 'warn');
      this.audio.play('placeError');
      return;
    }
    this.commandMode = 'none';
    this.marqueeMode = false;
    const near = this.world.getUnit(villagers[0]!) ?? this.world.getPlayerStart();
    const spot = this.world.findBuildSpot(0, kind, near.x, near.z, 9);
    let tx = spot?.tx ?? Math.round(near.x - def.size / 2);
    let tz = spot?.tz ?? Math.round(near.z - def.size / 2);
    tx = clamp(tx, 1, 64 - def.size - 1);
    tz = clamp(tz, 1, 64 - def.size - 1);
    const valid = this.world.canPlace(0, kind, tx, tz, true);
    this.placement = { kind, tx, tz, valid };
    this.renderer.setPlacement(kind, tx, tz, valid);
    this.audio.play('click');
  }

  cancelPlacement(silent = false): void {
    if (!this.placement) return;
    this.placement = null;
    this.renderer?.hidePlacement();
    if (!silent) this.audio.play('click');
  }

  confirmPlacement(): void {
    const placement = this.placement;
    if (!placement) return;
    const def = BUILDING_DEFS[placement.kind];
    if (!this.world.canPlace(0, placement.kind, placement.tx, placement.tz, true)) {
      this.hud.showToast('That site is blocked or lies in the fog.', 'warn');
      this.audio.play('placeError');
      this.haptic(35);
      return;
    }
    const builderIds = this.selectedUnitIds().filter((id) => this.world.getUnit(id)?.kind === 'villager');
    if (builderIds.length === 0) {
      this.hud.showToast('No villagers remain to raise this structure.', 'warn');
      this.cancelPlacement();
      return;
    }
    const building = this.world.placeBuilding(0, placement.kind, placement.tx, placement.tz, builderIds, true);
    if (!building) {
      this.hud.showToast(`Cannot place the ${def.name} here.`, 'warn');
      this.audio.play('placeError');
      this.haptic(30);
      return;
    }
    this.placement = null;
    this.renderer.hidePlacement();
    this.haptic([12, 25, 16]);
    this.audio.play('place');
    this.hud.showToast(`${def.name} foundation laid. Villagers are on their way.`, 'good');
  }

  train(kind: UnitKind): void {
    const building = this.selectedBuildings()[0];
    if (!building) return;
    if (!this.world.queueUnit(building.id, kind)) {
      const check = this.world.canTrain(building.id, kind);
      if (check.reason) this.hud.showToast(`Cannot train ${UNIT_DEFS[kind].name}: ${check.reason}.`, 'warn');
      this.audio.play('placeError');
      return;
    }
    this.audio.play('ack', { volume: 0.45 });
    this.haptic(8);
  }

  research(tech: TechId): void {
    const building = this.selectedBuildings()[0];
    if (!building) return;
    if (!this.world.researchTech(building.id, tech)) {
      this.hud.showToast('Research requirements are not met.', 'warn');
      this.audio.play('placeError');
      return;
    }
    this.audio.play('ack', { volume: 0.4 });
  }

  advanceAge(): void {
    const tc =
      this.selectedBuildings().find((building) => building.kind === 'towncenter') ??
      this.world.getCompletedBuildings(0, 'towncenter')[0];
    if (!tc) {
      this.hud.showToast('A Town Center is required to advance Ages.', 'warn');
      return;
    }
    const check = this.world.canResearchAge(0);
    if (!check.ok) {
      this.hud.showToast(check.reason, 'warn');
      this.audio.play('placeError');
      return;
    }
    if (!this.world.researchAge(tc.id)) {
      this.hud.showToast(check.reason, 'warn');
      return;
    }
    this.audio.play('horn', { volume: 0.5 });
    this.haptic([20, 35, 20]);
  }

  cancelQueue(index: number): void {
    const building = this.selectedBuildings()[0];
    if (!building) return;
    this.world.cancelQueue(building.id, index);
    this.audio.play('click');
  }

  // ───────────────────────────────────── Touch input ─────────────────────────────────────

  tapAt(screenX: number, screenY: number): void {
    if (this.state !== 'playing') return;
    const camera = this.renderer.cameraRig;
    const ground = camera.screenToGround(screenX, screenY);
    if (this.placement) {
      const def = BUILDING_DEFS[this.placement.kind];
      const tx = clamp(Math.round(ground.x - def.size / 2), 1, 64 - def.size - 1);
      const tz = clamp(Math.round(ground.z - def.size / 2), 1, 64 - def.size - 1);
      const valid = this.world.canPlace(0, this.placement.kind, tx, tz, true);
      const changed = tx !== this.placement.tx || tz !== this.placement.tz || valid !== this.placement.valid;
      this.placement = { kind: this.placement.kind, tx, tz, valid };
      this.renderer.setPlacement(this.placement.kind, tx, tz, valid);
      if (changed && valid) this.haptic(6);
      else if (changed && !valid) this.audio.play('placeError', { volume: 0.15 });
      return;
    }

    const pick = this.pickAt(screenX, screenY, ground);
    if (this.commandMode === 'attackMove') {
      this.issueMove(ground.x, ground.z, true);
      this.commandMode = 'none';
      return;
    }
    if (this.commandMode === 'garrison') {
      if (pick.building && pick.building.owner === 0 && pick.building.kind === 'towncenter' && pick.building.complete) {
        const ids = this.selectedUnitIds();
        if (this.world.orderGarrison(ids, pick.building.id)) {
          this.commandMode = 'none';
          this.audio.play('ack');
          this.haptic(10);
          this.hud.showToast(`Garrison ordered (${ids.length} units).`, 'info');
        }
      } else {
        this.hud.showToast('Tap one of your completed Town Centers.', 'info');
      }
      return;
    }
    if (this.commandMode === 'rally') {
      const building = this.selectedBuildings()[0];
      if (building) {
        this.world.setRally(building.id, ground.x, ground.z);
        this.renderer.showMoveMarker(ground.x, ground.z, false);
        this.commandMode = 'none';
        this.audio.play('ack');
        this.hud.showToast('Rally point set.', 'good');
        this.haptic(8);
      }
      return;
    }

    const selectedUnits = this.selectedUnitIds();
    const villagers = selectedUnits.filter((id) => this.world.getUnit(id)?.kind === 'villager');
    const military = selectedUnits.filter((id) => this.world.getUnit(id)?.kind !== 'villager');

    // 1. Enemy target with units selected.
    if (selectedUnits.length > 0 && pick.unit && pick.unit.owner === 1) {
      this.world.orderAttack(selectedUnits, 'unit', pick.unit.id, pick.unit.x, pick.unit.z);
      this.renderer.showMoveMarker(pick.unit.x, pick.unit.z, true);
      this.audio.play('ack');
      this.haptic(12);
      return;
    }
    if (selectedUnits.length > 0 && pick.building && pick.building.owner === 1 && this.world.isTileVisible(pick.building.x, pick.building.z)) {
      this.world.orderAttack(selectedUnits, 'building', pick.building.id, pick.building.x, pick.building.z);
      this.renderer.showMoveMarker(pick.building.x, pick.building.z, true);
      this.audio.play('ack');
      this.haptic(12);
      return;
    }

    // 2. Resource with villagers selected.
    if (villagers.length > 0 && pick.node) {
      this.world.orderGather(villagers, pick.node.id);
      if (military.length > 0) {
        this.world.orderMove(military, pick.node.x, pick.node.z, false);
      }
      this.renderer.showMoveMarker(pick.node.x, pick.node.z, false);
      this.audio.play('ack');
      this.haptic(8);
      return;
    }

    // 3. Friendly construction / repair / farm harvest.
    if (pick.building && pick.building.owner === 0) {
      const building = pick.building;
      if (building.kind === 'farm' && building.complete && villagers.length > 0) {
        const node = this.world.nodes.get(-building.id);
        if (node && !node.depleted) {
          this.world.orderGather(villagers, node.id);
          this.audio.play('ack');
          return;
        }
      }
      if (villagers.length > 0 && (!building.complete || building.hp < building.maxHp)) {
        const workerIds = selectedUnits.filter((id) => this.world.getUnit(id)?.kind === 'villager');
        this.world.orderBuild(workerIds, building.id);
        this.renderer.showMoveMarker(building.x, building.z, false);
        this.audio.play('ack');
        this.haptic(8);
        return;
      }
      this.selectBuilding(building.id);
      return;
    }

    // 4. Friendly unit: select / double-tap select type.
    if (pick.unit && pick.unit.owner === 0) {
      this.handleUnitTap(pick.unit);
      return;
    }

    // 5. With units selected, an empty tap is a move.
    if (selectedUnits.length > 0) {
      this.issueMove(ground.x, ground.z, false);
      return;
    }

    // 6. A selected building + ground tap sets its rally point.
    const selectedBuilding = this.selectedBuildings()[0];
    if (selectedBuilding) {
      if (BUILDING_DEFS[selectedBuilding.kind].trains.length > 0) {
        this.world.setRally(selectedBuilding.id, ground.x, ground.z);
        this.renderer.showMoveMarker(ground.x, ground.z, false);
        this.hud.showToast('Rally point set.', 'good');
        this.audio.play('ack');
        return;
      }
    }

    // 7. Tapping empty ground with no units clears focus.
    if (!pick.unit && !pick.building && !pick.node) this.clearSelection();
    else if (pick.unit && pick.unit.owner === 1) {
      this.hud.showToast('Select soldiers to attack the Iron Banner.', 'info');
    }
  }

  private handleUnitTap(unit: Unit): void {
    const now = performance.now();
    const isDouble = this.lastTapUnitId === unit.id && now - this.lastTapAt < 330;
    this.lastTapAt = now;
    this.lastTapUnitId = unit.id;
    this.lastTapBuildingId = 0;
    if (isDouble) {
      const camera = this.renderer.cameraRig;
      const size = camera.getScreenSize();
      const ids: number[] = [];
      for (const candidate of this.world.getUnits(0)) {
        if (candidate.kind !== unit.kind || candidate.garrisonedIn) continue;
        const screen = camera.tileToScreen(candidate.x, candidate.z, 0.9);
        if (screen.visible && screen.x >= -20 && screen.y >= -20 && screen.x <= size.width + 20 && screen.y <= size.height + 20) {
          ids.push(candidate.id);
        }
      }
      this.selectUnits(ids);
      this.hud.showToast(`${ids.length} ${this.world.unitLabel(unit.kind, 0).toLowerCase()}${ids.length === 1 ? '' : 's'} selected.`, 'info');
      this.lastTapUnitId = 0;
    } else {
      this.selectUnits([unit.id]);
    }
  }

  private issueMove(x: number, z: number, attackMove: boolean): void {
    const ids = this.selectedUnitIds();
    if (ids.length === 0) return;
    const tx = clamp(x, 0.5, 63.5);
    const tz = clamp(z, 0.5, 63.5);
    this.world.orderMove(ids, tx, tz, attackMove);
    this.renderer.showMoveMarker(tx, tz, false);
    this.audio.play('ack', { volume: 0.35 });
    this.haptic(7);
  }

  private pickAt(
    screenX: number,
    screenY: number,
    ground: { x: number; z: number },
  ): { unit: Unit | null; building: import('../core/types').Building | null; node: import('../core/types').ResourceNode | null } {
    const camera = this.renderer.cameraRig;
    const threshold = clamp(camera.getScreenSize().width / 26, 22, 42);
    let pickedUnit: Unit | null = null;
    let bestDistance = threshold * threshold;
    for (const unit of this.world.units) {
      if (unit.phase === 'dead' || unit.garrisonedIn) continue;
      if (unit.owner === 1 && !this.world.isTileVisible(unit.x, unit.z)) continue;
      const screen = camera.tileToScreen(unit.x, unit.z, 0.8);
      if (!screen.visible) continue;
      const dx = screen.x - screenX;
      const dy = screen.y - screenY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestDistance) {
        bestDistance = d2;
        pickedUnit = unit;
      }
    }
    const tx = Math.floor(ground.x);
    const tz = Math.floor(ground.z);
    let pickedBuilding = this.world.buildingAtTile(tx, tz) ?? null;
    if (!pickedBuilding) {
      let best = 10_000;
      for (const building of this.world.buildings) {
        if (building.destroyedAt >= 0) continue;
        if (building.owner === 1 && !this.world.isTileExplored(building.x, building.z)) continue;
        const screen = camera.tileToScreen(building.x, building.z, 2.8);
        if (!screen.visible) continue;
        const dx = screen.x - screenX;
        const dy = screen.y - screenY;
        const d2 = dx * dx + dy * dy;
        const limit = (threshold + building.size * 7) ** 2;
        if (d2 < limit && d2 < best) {
          best = d2;
          pickedBuilding = building;
        }
      }
    }
    let pickedNode: import('../core/types').ResourceNode | null = null;
    let nodeDistance = 1.35;
    for (const node of this.world.nodes.values()) {
      if (node.depleted || node.id < 0) continue;
      if (!this.world.isTileExplored(node.x, node.z)) continue;
      const d = distance(ground.x, ground.z, node.x, node.z);
      if (d < nodeDistance) {
        nodeDistance = d;
        pickedNode = node;
      }
    }
    return { unit: pickedUnit, building: pickedBuilding, node: pickedNode };
  }

  marqueeSelect(left: number, top: number, right: number, bottom: number): void {
    if (this.state !== 'playing') return;
    const camera = this.renderer.cameraRig;
    const ids: number[] = [];
    const size = camera.getScreenSize();
    const rectLeft = clamp(left, 0, size.width);
    const rectTop = clamp(top, 0, size.height);
    const rectRight = clamp(right, 0, size.width);
    const rectBottom = clamp(bottom, 0, size.height);
    if (Math.abs(rectRight - rectLeft) < 8 && Math.abs(rectBottom - rectTop) < 8) return;
    for (const unit of this.world.getUnits(0)) {
      if (unit.garrisonedIn) continue;
      const screen = camera.tileToScreen(unit.x, unit.z, 0.9);
      if (!screen.visible) continue;
      if (screen.x >= rectLeft && screen.x <= rectRight && screen.y >= rectTop && screen.y <= rectBottom) {
        ids.push(unit.id);
      }
    }
    if (ids.length === 0) {
      this.hud.showToast('No units inside the marquee.', 'info');
      return;
    }
    this.selectUnits(ids);
    this.hud.showToast(`${ids.length} units selected.`, 'info');
    this.haptic(8);
  }

  visibleUnitPositions(): Array<{ id: number; x: number; y: number }> {
    const camera = this.renderer.cameraRig;
    return this.world.getUnits(0).map((unit) => {
      const projected = camera.tileToScreen(unit.x, unit.z, 0.8);
      return { id: unit.id, x: projected.x, y: projected.y };
    });
  }
}

function randomSeed(): number {
  try {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return (values[0]! || 1) >>> 0;
  } catch {
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
  }
}
