import type { CheatId, DeedId } from '../core/cheats';
import { type AIDifficulty, type Temper, parseDifficulty } from '../core/difficulty';
import { AudioManager } from '../audio/AudioManager';
import { ScenarioRunner } from '../campaign/ScenarioRunner';
import { type CampaignLevel, atLevel, mostStars } from '../campaign/level';
import { type CampaignProgress, loadProgress, recordMissionWin } from '../campaign/progress';
import { MISSIONS, createScenarioWorld, findScenario, nextMission } from '../campaign/scenarios';
import type { Scenario, ScenarioStatus } from '../campaign/types';
import { CIV_IDS, type CivId } from '../core/civs';
import { BUILDING_DEFS, TICK_DT, UNIT_DEFS } from '../core/config';
import { ControlGroups, GROUP_SLOTS } from '../core/controlGroups';
import { Feats, type FeatId } from '../core/feats';
import { type Lang, setLanguage, t } from '../core/i18n';
import { parseMapSize, MAP_TYPES } from '../core/map';
import { clamp, distance } from '../core/math';
import type { Building, BuildingKind, GameEvent, MatchSummary, ResourceNode, Stance, TechId, Unit, UnitKind, Vec2 } from '../core/types';
import type { CommandMode, GameState, Inspected, PlacementInfo, SaveInfo, SkirmishSetup } from '../core/uiTypes';
import type { CameraRig } from '../render/CameraRig';
import { type QualitySetting, SceneRenderer } from '../render/SceneRenderer';
import { keptPeoples } from '../render/gl/folkStore';
import { loadLibrary } from '../render/gl/library';
import { GARRISON, World, type WorldSave } from '../sim/World';
import { HUD } from '../ui/HUD';
import { Menus } from '../ui/Menus';
import { TouchControls, type TouchGame } from '../ui/TouchControls';
import { PathClient } from './PathClient';
import { clearSave, haptic, loadSave, loadSettings, saveGame, saveSettings, type Settings } from './persistence';

export const SPEEDS = [1, 1.5, 2] as const;
/** Seconds between the last blow and the results. */
const ENDING = 4;

export interface MatchResult {
  summary: MatchSummary;
  won: boolean;
  scenario: Scenario | null;
  stars: number;
  feats: FeatId[];
  /** A cheat was used: nothing was recorded. */
  cheated: boolean;
}

/** Owns the match: the clock, what is selected, what a tap means, saving, and the change of screens. */
export class Game implements TouchGame {
  state: GameState = 'loading';
  world: World;
  readonly selection = { units: new Set<number>(), buildings: new Set<number>() };
  readonly settings: Settings = loadSettings();
  readonly groups = new ControlGroups();
  readonly audio = new AudioManager();
  readonly feats = new Feats(safeStorage());
  portraits: Record<string, string> = {};
  /** The same for the soldiers of the other side. */
  /** By side. */
  rivalPortraits: Array<Record<string, string>> = [];
  private painted = '';
  /** The models of a people are on their way. */
  loading = false;
  /** Peoples whose models are being fetched, those that could not be, and those kept on this device. */
  readonly arriving = new Set<CivId>();
  readonly missing = new Set<CivId>();
  kept = new Set<CivId>(['crown']);
  placement: PlacementInfo | null = null;
  mode: CommandMode = 'none';
  inspected: Inspected = null;
  /** 0 = time stands still while orders can be given. */
  speed: number = 1;
  saveInfo: SaveInfo | null = null;
  result: MatchResult | null = null;
  scenario: ScenarioRunner | null = null;
  scenarioStatus: ScenarioStatus | null = null;
  /** Level chosen for the mission being played. */
  private missionLevel: CampaignLevel = 'story';
  progress: CampaignProgress = loadProgress();
  view!: SceneRenderer;
  hud!: HUD;
  menus!: Menus;
  private touch!: TouchControls;
  private readonly pathing = new PathClient();
  private save: WorldSave | null = null;
  private rest = 0;
  private lastFrame = 0;
  private saveClock = 0;
  private featClock = 0;
  private endClock = 0;
  private menuClock = 0;
  private idleCursor = 0;
  private tapped = { unit: 0, at: 0 };
  private grab: { dx: number; dz: number } | null = null;
  private wallFrom: { tx: number; tz: number } | null = null;
  private saveFailed = false;
  private touched = false;

  constructor(
    private readonly sceneRoot: HTMLElement,
    private readonly uiRoot: HTMLElement,
    private readonly fxRoot: HTMLElement,
  ) {
    setLanguage(this.settings.language);
    this.world = demoWorld(this.pathing);
  }

  get cameraRig(): CameraRig {
    return this.view.cameraRig;
  }

  get accepting(): boolean {
    return this.state === 'playing';
  }

  get framing(): boolean {
    return this.mode === 'box';
  }

  // ───────────────────────── start ─────────────────────────

  async boot(progress: (share: number, status: string) => void): Promise<void> {
    progress(0.05, t('boot.models'));
    const [library, save] = await Promise.all([loadLibrary('./', (share) => progress(0.05 + share * 0.6, t('boot.models'))), loadSave()]);
    progress(0.75, t('boot.world'));
    // Leave the browser a moment to show the bar before the shaders are compiled.
    await new Promise((resolve) => setTimeout(resolve, 20));
    this.view = new SceneRenderer(this.sceneRoot, library, this.settings.quality);
    this.view.allBars = this.settings.allBars;
    await this.view.preparePeoples(['crown']);
    void keptPeoples().then((list) => (this.kept = new Set(list)));
    this.showDemo();
    this.paintPortraits();
    this.save = save;
    this.saveInfo = save ? { time: save.time, age: save.economies[0]?.age ?? 1, scenarioId: save.scenarioId ?? null, cheated: save.cheated === true } : null;
    this.hud = new HUD(this.uiRoot, this.fxRoot, this);
    this.menus = new Menus(this.uiRoot, this);
    this.touch = new TouchControls(this.sceneRoot, this);
    this.applySettings();
    const unlock = () => {
      this.touched = true;
      void this.audio.unlock();
    };
    for (const type of ['pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(type, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.pauseInBackground();
      else void this.audio.wake();
    });
    window.addEventListener('pagehide', () => this.pauseInBackground());
    this.state = 'menu';
    this.menus.open('title');
    progress(1, '');
    this.lastFrame = performance.now();
    requestAnimationFrame(this.loop);
  }

  private pauseInBackground(): void {
    this.audio.sleep();
    if (this.state !== 'playing' && this.state !== 'paused') return;
    void this.persist();
    if (this.state === 'playing') this.pause();
  }

  private showDemo(): void {
    this.view.setWorld(this.world);
    const start = this.world.getStart(0);
    this.cameraRig.setZoom(1.25, true);
    this.cameraRig.focusTile(start.x + 1, start.z + 1, true);
  }

  // ───────────────────────── frame ─────────────────────────

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const dt = clamp((now - this.lastFrame) / 1000, 0, 0.1);
    this.lastFrame = now;
    let running = true;
    if (this.view.lost) running = false;
    else if (this.state === 'playing') {
      this.touch.update(dt);
      running = this.speed > 0;
      this.advance(dt * this.speed);
      this.saveClock += dt;
      if (this.saveClock > 20) {
        this.saveClock = 0;
        void this.persist();
      }
      this.featClock += dt;
      if (this.featClock > 3) {
        this.featClock = 0;
        if (!this.world.cheated) this.celebrate(this.feats.during(this.world));
      }
    } else if (this.state === 'menu') this.playDemo(dt);
    else if (this.state === 'ending' || this.state === 'matchover') {
      this.world.linger(dt);
      this.endClock += dt;
      if (this.state === 'ending' && this.endClock > ENDING) {
        this.state = 'matchover';
        this.menus.open('over');
      }
    } else running = false;
    this.prune();
    this.view.showBars = this.state === 'playing' || this.state === 'paused';
    this.view.render(dt * Math.max(0.0001, this.state === 'playing' ? this.speed || 1 : 1), this.state === 'playing' || this.state === 'menu' ? clamp(this.rest / TICK_DT, 0, 1) : 1, this.selection, running);
    const { x, z } = this.cameraRig.centre;
    this.audio.setListener(x, z);
    this.audio.update(this.state === 'playing' || this.state === 'ending' ? this.tension() : 0);
    this.hud.update(dt, now);
  };

  private advance(dt: number): void {
    this.rest = Math.min(this.rest + dt, 0.25);
    while (this.rest >= TICK_DT && this.state === 'playing') {
      this.world.update(TICK_DT);
      this.drain();
      if (this.scenario && this.world.tick % 8 === 0) this.judge();
      this.rest -= TICK_DT;
    }
  }

  /** A quiet village behind the menus. */
  private playDemo(dt: number): void {
    this.rest = Math.min(this.rest + dt, 0.15);
    while (this.rest >= TICK_DT) {
      this.world.update(TICK_DT);
      for (const event of this.world.events.splice(0)) if (event.type === 'fx') this.view.handleEvent(event);
      this.rest -= TICK_DT;
    }
    this.menuClock += dt;
    const start = this.world.getStart(0);
    this.cameraRig.focusTile(start.x + 1 + Math.sin(this.menuClock * 0.05) * 5, start.z + 1 + Math.sin(this.menuClock * 0.037) * 4);
  }

  /** 0 calm, 1 battle: drives the music. */
  private tension(): number {
    const attack = this.world.getRecentAttackOn(0);
    const since = this.world.time - Math.max(attack?.at ?? -99, this.world.lastStrikeAt);
    return clamp(1 - (since - 6) / 10, 0, 1);
  }

  private drain(): void {
    for (const event of this.world.events.splice(0)) this.handle(event);
  }

  private handle(event: GameEvent): void {
    switch (event.type) {
      case 'sfx':
        if (event.x === undefined || event.z === undefined || this.world.isTileVisible(event.x, event.z)) this.audio.play(event.name, event);
        break;
      case 'fx':
        if (this.world.isTileVisible(event.x, event.z)) this.view.handleEvent(event);
        break;
      case 'popup': {
        if (!this.world.isTileVisible(event.x, event.z)) break;
        const p = this.cameraRig.tileToScreen(event.x, event.z, 2.2);
        if (p.visible) this.hud.floatText(event.text, p.x, p.y, event.kind, event.resource);
        break;
      }
      case 'alert':
        this.hud.toast(event.text, event.tone, event.args, event.x !== undefined && event.z !== undefined ? { x: event.x, z: event.z } : undefined);
        break;
      case 'attackPing':
        this.hud.minimap.addPing(event.x, event.z, event.owner !== 0);
        break;
      case 'underAttack':
        this.hud.minimap.addPing(event.x, event.z, true);
        this.hud.flash();
        this.haptic([35, 55, 55, 35]);
        break;
      case 'power':
        if (event.owner === 0 || this.world.isTileVisible(event.x, event.z)) {
          this.view.showPower(event.owner, event.x, event.z);
          this.audio.play('power', { x: event.x, z: event.z, volume: 0.6 });
        }
        if (event.owner === 0) this.haptic([14, 30, 40]);
        else if (this.world.isTileVisible(event.x, event.z)) this.hud.toast('sim.enemyPower', 'warn', { name: `$pow.${this.world.civs[event.owner]}` }, event);
        break;
      case 'ageUp':
        if (event.owner === 0) this.haptic([25, 40, 25, 40, 110]);
        break;
      case 'gameOver':
        this.finish(event.summary);
        break;
      default:
        break;
    }
  }

  private judge(): void {
    if (!this.scenario || this.world.gameOver) return;
    const kinds = new Set<UnitKind>();
    for (const id of this.selection.units) kinds.add(this.world.getUnit(id)!.kind);
    let filled = 0;
    for (let slot = 1; slot <= GROUP_SLOTS; slot++) if (this.groups.size(slot) > 0) filled++;
    const before = this.scenario.snapshot();
    const status = this.scenario.evaluate(this.world, { selectedKinds: kinds, filledGroups: filled });
    if (this.scenarioStatus && this.scenario.snapshot().some((met, i) => met && !before[i]) && !status.complete) this.audio.play('buildDone', { volume: 0.5 });
    this.scenarioStatus = status;
    if (status.complete) this.world.declareVictory(0, 'objective');
    else if (status.timedOut) this.world.declareVictory(1, 'timeout');
    else if (status.bereft) this.world.declareVictory(1, 'villagers');
    this.drain();
  }

  private celebrate(feats: FeatId[]): void {
    for (const id of feats) {
      this.hud.toast('g.achievement', 'good', { name: `$f.${id}` });
      this.audio.play('achievement', { volume: 0.5 });
    }
  }

  private finish(summary: MatchSummary): void {
    if (this.state === 'ending' || this.state === 'matchover') return;
    const won = summary.winner === 0;
    this.clearSelection();
    this.menus.close();
    this.state = 'ending';
    this.endClock = 0;
    const scenario = this.scenario?.scenario ?? null;
    const { cheated, difficulty } = this.world;
    const written = scenario && findScenario(scenario.id)!;
    const stars = won && !cheated && this.scenario && !scenario!.tutorial ? Math.min(mostStars(written!, difficulty), this.scenario.stars(summary.duration)) : 0;
    // A match with cheats in it leaves no trace: no stars, no times, no feats, no mission opened.
    if (won && scenario && !cheated) this.progress = recordMissionWin(scenario.id, summary.duration, undefined, undefined, Math.max(1, stars), difficulty, written!.difficulty);
    const feats = cheated ? [] : this.feats.after(this.world, {
      won,
      scenario: scenario?.id ?? null,
      difficulty,
      reason: summary.reason,
      tales: ([['crown', 'story', 'stars'], ['recipe', 'broth', 'crumbs']] as const).flatMap(([tale, told, starred]) => {
        const records = MISSIONS[tale].map((mission) => this.progress[mission.id]);
        return [...(records.every(Boolean) ? [told] : []), ...(records.every((r) => r?.stars === 3) ? [starred] : [])];
      }),
    });
    this.result = { summary, won, scenario, stars, feats, cheated };
    this.audio.play(won ? 'victory' : 'defeat', { volume: 0.7 });
    this.haptic(won ? [40, 60, 40, 60, 160] : [160, 70, 160]);
    // Look at what decided it: the fallen hall, or our own people cheering.
    const ruin = this.world.rubble.find((r) => r.kind === 'towncenter' && r.owner !== summary.winner);
    const place = ruin && this.world.isTileExplored(ruin.x, ruin.z) ? ruin : this.world.getUnits(0)[0];
    if (place) this.cameraRig.focusTile(place.x, place.z);
    this.cameraRig.setZoom(1.2);
    this.save = null;
    this.saveInfo = null;
    void clearSave();
  }

  // ───────────────────────── screens ─────────────────────────

  /** `civs`: play the same peoples again even when they had been drawn by lot. */
  startSkirmish(setup: SkirmishSetup, civs?: readonly CivId[]): void {
    if (this.loading) return;
    this.settings.setup = setup;
    saveSettings(this.settings);
    const seed = randomSeed();
    const mapType = setup.map === 'random' ? MAP_TYPES[seed % MAP_TYPES.length]! : setup.map;
    const taken: CivId[] = [];
    const draw = (choice: SkirmishSetup['civ']): CivId => {
      if (choice !== 'random') return choice ?? 'crown';
      // Without a network, only those already here can turn up.
      const lots = CIV_IDS.filter((id) => !taken.includes(id) && (navigator.onLine || this.dressed(id) || this.kept.has(id)));
      return lots[Math.floor(Math.random() * lots.length)] ?? 'crown';
    };
    const choices = [setup.civ, ...setup.rivals.map((rival) => rival.civ)];
    // Whoever is drawn by lot is a people that nobody has chosen.
    for (const choice of choices) if (choice && choice !== 'random') taken.push(choice);
    const all = civs ?? choices.map((choice) => {
      const civ = draw(choice);
      taken.push(civ);
      return civ;
    });
    const tempers: Temper[] = ['warlike', ...setup.rivals.map((rival) => rival.temper)];
    this.withPeoples(all, () => this.begin(new World(seed, this.pathing, { difficulty: setup.difficulty, mapType, size: setup.size, players: all.length, tempers, wealth: setup.wealth, civs: all, powers: true, sites: true }), null, null, setup.weather));
  }

  dressed(civ: CivId): boolean {
    return this.view.hasPeoples([civ]);
  }

  /** Fetches the models of peoples somebody has chosen. True when all of them are here. */
  async summon(civs: readonly CivId[]): Promise<boolean> {
    const wanted = [...new Set(civs)].filter((civ) => !this.dressed(civ));
    for (const civ of wanted) this.arriving.add(civ), this.missing.delete(civ);
    await Promise.all(
      wanted.map(async (civ) => {
        await this.view.preparePeoples([civ]);
        this.arriving.delete(civ);
        if (this.dressed(civ)) this.kept.add(civ);
        else this.missing.add(civ);
      }),
    );
    return civs.every((civ) => this.dressed(civ));
  }

  /** At once when the models are here, otherwise as soon as they arrive. `anyway`: borrow the human ones if they do not. */
  private withPeoples(civs: readonly CivId[], go: () => void, anyway = false): void {
    if (this.view.hasPeoples(civs)) return go();
    this.loading = true;
    this.menus.wait();
    void this.summon(civs).then((here) => {
      this.loading = false;
      if (here || anyway) go();
      else this.menus.sorry(civs.filter((civ) => !this.dressed(civ)));
    });
  }

  private paintPortraits(): void {
    const { civs } = this.world;
    const key = this.world.sides.map((owner) => civs[owner]).join();
    if (key === this.painted) return;
    this.painted = key;
    this.portraits = this.view.portraits(civs[0]);
    this.rivalPortraits = this.world.sides.map((owner) => (owner ? this.view.portraits(civs[owner], owner) : {}));
  }

  startMission(id: string, level: CampaignLevel = this.settings.campaignLevel): void {
    const written = findScenario(id);
    if (!written || this.loading) return;
    const scenario = atLevel(written, level);
    this.withPeoples(scenario.civs ?? ['crown'], () => {
      this.begin(createScenarioWorld(scenario, this.pathing), scenario, null, undefined, scenario === written ? 'story' : level);
    });
  }

  restart(): void {
    if (this.scenario) this.startMission(this.scenario.scenario.id, this.missionLevel);
    else this.startSkirmish(this.settings.setup, this.settings.setup.rivals.length + 1 === this.world.sides.length ? this.world.sides.map((owner) => this.world.civs[owner]) : undefined);
  }

  nextMission(): Scenario | null {
    return this.scenario ? nextMission(this.scenario.scenario.id) : null;
  }

  continueGame(): void {
    if (!this.save || this.loading) return;
    const save = this.save;
    try {
      const world = new World(save.seed, this.pathing, { mapType: save.mapType ?? 'classic', size: parseMapSize(save.size), players: save.players ?? 2 });
      world.restore(save);
      const level: CampaignLevel = save.missionLevel ? parseDifficulty(save.missionLevel) : 'story';
      const written = findScenario(world.scenarioId);
      this.withPeoples(world.civs, () => this.begin(world, written && atLevel(written, level), save, undefined, level), true);
    } catch (error) {
      console.warn('[Crown & Keep] this save cannot be opened', error);
      this.save = null;
      this.saveInfo = null;
      void clearSave();
      this.menus.open('title', t('m.saveOld'));
    }
  }

  private begin(world: World, scenario: Scenario | null, save: WorldSave | null = null, weather?: SkirmishSetup['weather'], level: CampaignLevel = 'story'): void {
    this.missionLevel = level;
    if (weather && weather !== 'random') world.weather = weather;
    this.world = world;
    this.scenario = scenario ? new ScenarioRunner(scenario) : null;
    this.scenarioStatus = null;
    this.groups.clear();
    if (save) {
      this.groups.load(save.controlGroups);
      this.scenario?.load(save.scenarioMet);
    }
    this.clearSelection();
    this.result = null;
    this.idleCursor = 0;
    this.rest = 0;
    this.saveClock = 0;
    this.speed = 1;
    this.view.setWorld(world);
    this.audio.setWeather(world.weather);
    this.paintPortraits();
    const hall = world.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter') ?? world.getStart(0);
    this.cameraRig.setZoom(this.cameraRig.homeZoom, true);
    this.cameraRig.focusTile(hall.x + 1.5, hall.z - 0.5, true);
    this.menus.close();
    this.hud.reset();
    this.state = 'playing';
    this.judge();
    this.lockLandscape();
    this.haptic(16);
    if (!save) void this.persist();
  }

  /** The round button: at once for the peoples whose power is everywhere, otherwise the next tap says where. */
  callPower(): void {
    if (!this.accepting) return;
    const wait = this.world.powerWait(0);
    if (wait === Infinity) return;
    if (wait > 0) return this.refuse('h.powerWait', { n: Math.ceil(wait) });
    if (this.mode === 'power') return this.cancelModes();
    this.cancelModes();
    if (this.world.power(0).aim === 'all') {
      this.world.usePower(0, 0, 0);
      return this.drain();
    }
    this.mode = 'power';
    this.audio.play('click');
    this.hud.toast('g.power', 'info', { name: `$pow.${this.world.civs[0]}` });
  }

  /** Looks at one of the places in the middle and tells what it is. */
  showSite(index: number): void {
    const site = this.world.sites[index];
    if (!site || !this.accepting) return;
    if (!this.selection.units.size) {
      this.clearSelection();
      this.inspected = { type: 'site', id: index };
    }
    this.cameraRig.focusTile(site.x, site.z);
  }

  togglePause(): void {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  private pause(): void {
    this.state = 'paused';
    this.cancelModes();
    void this.persist();
    this.menus.open('pause');
  }

  resume(speed = this.speed || 1): void {
    if (this.state !== 'paused') return;
    this.speed = speed;
    this.menus.close();
    this.state = 'playing';
    this.rest = 0;
    if (!speed) this.hud.toast('g.frozen', 'info');
  }

  cycleSpeed(): void {
    const at = SPEEDS.findIndex((speed) => speed === this.speed);
    this.speed = SPEEDS[(at + 1) % SPEEDS.length]!;
    this.audio.play('click');
  }

  /** Back to the menu; an unfinished match is kept. */
  async toMenu(): Promise<void> {
    if (this.state === 'paused') await this.persist();
    this.clearSelection();
    this.scenario = null;
    this.world = demoWorld(this.pathing);
    this.audio.setWeather('clear');
    this.showDemo();
    this.rest = 0;
    this.state = 'menu';
    this.menus.open('title');
  }

  surrender(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.world.surrender(0);
    this.drain();
  }

  // ───────────────────────── cheats ─────────────────────────

  /** From the keyboard: straight to the page of the cheats, for whoever asked for it in the settings. */
  openCheats(): void {
    if (!this.settings.cheats || this.state !== 'playing') return;
    this.pause();
    this.menus.cheats();
  }

  /** Both are written down at once, so that closing the page does not wash the mark away. */
  setCheat(id: CheatId, on: boolean): void {
    if (this.state !== 'paused' || !this.settings.cheats) return;
    this.world.setCheat(id, on);
    void this.persist();
  }

  doDeed(id: DeedId): boolean {
    if (this.state !== 'paused' || !this.settings.cheats || !this.world.cheat(id)) return false;
    if (id === 'win') this.state = 'playing';
    else void this.persist();
    this.drain();
    return true;
  }

  // ───────────────────────── settings ─────────────────────────

  private applySettings(): void {
    const { sound, music, leftHanded } = this.settings;
    this.audio.setVolumes(sound, music);
    document.body.classList.toggle('left-handed', leftHanded);
    this.view.allBars = this.settings.allBars;
  }

  change(change: Partial<Settings>): void {
    Object.assign(this.settings, change);
    saveSettings(this.settings);
    if (change.quality) this.view.setQuality(change.quality as QualitySetting);
    if (change.language) {
      setLanguage(change.language as Lang);
      this.hud.reset();
      if (this.scenario) this.judge();
    }
    this.applySettings();
    if (change.haptics) haptic(14);
  }

  private haptic(pattern: number | number[]): void {
    if (this.settings.haptics && this.touched) haptic(pattern);
  }

  hapticTick(): void {
    this.haptic(10);
  }

  private async persist(): Promise<void> {
    if (this.world.gameOver || (this.state !== 'playing' && this.state !== 'paused')) return;
    const save: WorldSave = {
      ...this.world.serialize(),
      controlGroups: this.groups.toJSON(),
      ...(this.scenario ? { scenarioMet: this.scenario.snapshot() } : {}),
      ...(this.scenario && this.missionLevel !== 'story' ? { missionLevel: this.missionLevel as AIDifficulty } : {}),
    };
    this.save = save;
    this.saveInfo = { time: save.time, age: this.world.getBank(0).age, scenarioId: this.world.scenarioId, cheated: this.world.cheated };
    const ok = await saveGame(save);
    if (!ok && !this.saveFailed) this.hud.toast('g.saveFailed', 'warn');
    this.saveFailed = !ok;
  }

  private lockLandscape(): void {
    // Only some Android browsers allow it, and only in full screen; portrait stays playable.
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
      if (matchMedia('(display-mode: fullscreen)').matches) orientation.lock?.('landscape').catch(() => undefined);
    } catch {
      // Not supported.
    }
  }

  // ───────────────────────── selection ─────────────────────────

  private prune(): void {
    for (const id of this.selection.units) {
      const unit = this.world.getUnit(id);
      if (!this.world.isUnitAlive(unit) || unit.garrisonedIn) this.selection.units.delete(id);
    }
    for (const id of this.selection.buildings) if (!this.world.isBuildingAlive(this.world.getBuilding(id))) this.selection.buildings.delete(id);
  }

  selectedUnits(): Unit[] {
    const units: Unit[] = [];
    for (const id of this.selection.units) {
      const unit = this.world.getUnit(id);
      if (this.world.isUnitAlive(unit) && !unit.garrisonedIn) units.push(unit);
    }
    return units;
  }

  selectedBuilding(): Building | null {
    for (const id of this.selection.buildings) {
      const building = this.world.getBuilding(id);
      if (this.world.isBuildingAlive(building)) return building;
    }
    return null;
  }

  private ids(villagers?: boolean): number[] {
    return this.selectedUnits().filter((u) => villagers === undefined || (u.kind === 'villager') === villagers).map((u) => u.id);
  }

  clearSelection(): void {
    this.selection.units.clear();
    this.selection.buildings.clear();
    this.inspected = null;
    this.cancelModes();
  }

  selectUnits(ids: Iterable<number>): void {
    this.clearSelection();
    for (const id of ids) {
      const unit = this.world.getUnit(id);
      if (this.world.isUnitAlive(unit) && unit.owner === 0 && !unit.garrisonedIn) this.selection.units.add(id);
    }
    this.audio.play('click', { volume: 0.25 });
  }

  private selectBuilding(building: Building): void {
    this.clearSelection();
    this.selection.buildings.add(building.id);
    this.audio.play('click', { volume: 0.25 });
  }

  keepOnly(kind: UnitKind): void {
    this.selectUnits(this.selectedUnits().filter((u) => u.kind === kind).map((u) => u.id));
  }

  cycleIdleVillager(): void {
    if (!this.accepting) return;
    const idle = this.world.getIdleVillagers(0).sort((a, b) => a.id - b.id);
    if (!idle.length) return this.hud.toast('g.allBusy', 'info');
    const unit = idle[this.idleCursor++ % idle.length]!;
    this.selectUnits([unit.id]);
    this.cameraRig.focusTile(unit.x, unit.z);
    this.haptic(8);
  }

  private lookAt(units: Unit[]): void {
    // The place where most of them are, not an average in the middle of nowhere.
    let best = units[0]!;
    let most = -1;
    for (const unit of units) {
      const near = units.filter((other) => distance(unit.x, unit.z, other.x, other.z) < 5).length;
      if (near > most) [best, most] = [unit, near];
    }
    this.cameraRig.focusTile(best.x, best.z);
  }

  /** First press selects the soldiers in sight or, if there are none, all of them; pressing again takes all and goes there. */
  selectAllMilitary(): void {
    if (!this.accepting) return;
    const army = this.world.getMilitary(0).filter((u) => !u.garrisonedIn);
    if (!army.length) return this.hud.toast('g.noArmy', 'info');
    const seen = army.filter((u) => this.onScreen(u));
    const current = this.selectedUnits();
    const all = !seen.length || (current.length >= seen.length && seen.every((u) => this.selection.units.has(u.id)));
    this.selectUnits((all ? army : seen).map((u) => u.id));
    if (all) this.lookAt(army);
    this.haptic(8);
  }

  private onScreen(unit: Unit): boolean {
    const p = this.cameraRig.tileToScreen(unit.x, unit.z, 0.8);
    const { width, height } = this.cameraRig.getScreenSize();
    return p.visible && p.x > 0 && p.y > 0 && p.x < width && p.y < height;
  }

  assignGroup(slot: number, add = false): void {
    if (!this.accepting) return;
    const ids = this.ids();
    if (!ids.length) return this.hud.toast('g.pickFirst', 'info');
    const n = this.groups.assign(slot, ids, add);
    this.hud.toast('g.groupSet', 'good', { slot, n });
    this.haptic(14);
  }

  recallGroup(slot: number): void {
    if (!this.accepting) return;
    const units = this.groups
      .members(slot, (id) => this.world.isUnitAlive(this.world.getUnit(id)))
      .map((id) => this.world.getUnit(id)!)
      .filter((u) => !u.garrisonedIn);
    if (!units.length) return this.hud.toast('g.groupEmpty', 'info', { slot });
    const again = this.groups.noteRecall(slot, performance.now());
    this.selectUnits(units.map((u) => u.id));
    if (again) this.lookAt(units);
    this.haptic(8);
  }

  focusOnTownCenter(): void {
    const hall = this.world.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter' && b.destroyedAt < 0);
    if (!hall) return;
    this.cameraRig.focusTile(hall.x, hall.z);
    this.selectBuilding(hall);
  }

  // ───────────────────────── orders from the panel ─────────────────────────

  setMode(mode: CommandMode): void {
    if (!this.accepting) return;
    const next = this.mode === mode ? 'none' : mode;
    this.cancelModes();
    if ((next === 'attackMove' || next === 'garrison') && !this.selection.units.size) return this.hud.toast('g.pickFirst', 'info');
    this.mode = next;
    this.audio.play('click');
    if (next !== 'none') this.hud.toast(next === 'attackMove' ? 'g.attackMove' : next === 'garrison' ? 'g.garrison' : next === 'rally' ? 'g.rally' : 'g.box', 'info');
  }

  toggleAttackMove(): void {
    this.setMode('attackMove');
  }

  stopSelected(): void {
    const ids = this.ids();
    if (!ids.length) return;
    this.world.orderStop(ids);
    this.audio.play('ack', { volume: 0.35 });
    this.haptic(8);
  }

  setStance(stance: Stance): void {
    this.world.setStance(this.ids(false), stance);
    this.audio.play('ack', { volume: 0.3 });
  }

  cancelModes(): void {
    this.mode = 'none';
    this.cancelPlacement();
  }

  private refuse(key: string, args?: Record<string, string | number>): void {
    this.hud.toast(key, 'warn', args);
    this.audio.play('placeError', { volume: 0.5 });
    this.haptic(30);
  }

  train(kind: UnitKind): void {
    const building = this.selectedBuilding();
    if (!building) return;
    const check = this.world.canTrain(building.id, kind);
    if (!check.ok) return this.refuse(check.reason!, { age: `$age.${UNIT_DEFS[kind].ageUnlock}` });
    this.world.queueUnit(building.id, kind);
    this.audio.play('ack', { volume: 0.45 });
    this.haptic(8);
  }

  research(tech: TechId): void {
    const building = this.selectedBuilding();
    if (!building) return;
    if (!this.world.researchTech(building.id, tech)) return this.refuse(building.research ? 'no.queue' : 'no.resources');
    this.haptic(8);
  }

  advanceAge(): void {
    const building = this.selectedBuilding();
    if (!building) return;
    // The world explains by itself what is missing.
    if (this.world.researchAge(building.id)) this.audio.play('horn', { volume: 0.5 });
    else this.audio.play('placeError', { volume: 0.5 });
    this.drain();
  }

  cancelQueue(index: number): void {
    const building = this.selectedBuilding();
    if (building) this.world.cancelQueue(building.id, index);
    this.audio.play('click');
  }

  trade(resource: 'food' | 'wood' | 'stone', buy: boolean): void {
    if (!this.world.trade(0, resource, buy)) this.refuse('no.resources');
    this.drain();
  }

  release(): void {
    const building = this.selectedBuilding();
    if (building) this.world.ungarrison(building.id);
    this.audio.play('ack');
  }

  demolish(): void {
    const building = this.selectedBuilding();
    if (building) this.world.demolish(building.id);
  }

  // ───────────────────────── placing buildings ─────────────────────────

  startPlacement(kind: BuildingKind): void {
    if (!this.accepting) return;
    const def = BUILDING_DEFS[kind];
    if (this.world.getBank(0).age < def.ageUnlock) return this.refuse('h.needAge', { age: `$age.${def.ageUnlock}` });
    if (!this.ids(true).length) return this.refuse('g.needVillager');
    if (kind === 'monument' && this.world.countBuildings(0, kind) > 0) return this.refuse('no.monument');
    if (!this.world.canAfford(0, this.world.getBuildCost(kind))) return this.refuse('no.resources');
    this.cancelModes();
    // Start from the middle of the picture, on the nearest place where it fits.
    const { x, z } = this.cameraRig.clearCentre;
    const spot = this.world.findBuildSpot(0, kind, x, z, 10) ?? { tx: Math.floor(x), tz: Math.floor(z) };
    this.placement = { kind, tiles: [spot], valid: true, traced: false };
    this.refreshPlacement();
    this.cameraRig.reveal(spot.tx + def.size / 2, spot.tz + def.size / 2);
    this.hud.toast(kind === 'wall' ? 'g.placeWall' : 'g.place', 'info');
    this.audio.play('click');
  }

  private refreshPlacement(): void {
    const { placement } = this;
    if (!placement) return;
    const ghosts = placement.tiles.map(({ tx, tz }) => ({ kind: placement.kind, tx, tz, valid: this.world.canPlace(0, placement.kind, tx, tz) }));
    placement.valid = ghosts.some((ghost) => ghost.valid);
    this.view.setPlacement(ghosts);
  }

  cancelPlacement(): void {
    this.placement = null;
    this.grab = null;
    this.wallFrom = null;
    this.view?.hidePlacement();
  }

  private tileFor(kind: BuildingKind, x: number, z: number): { tx: number; tz: number } {
    const { size } = BUILDING_DEFS[kind];
    return { tx: clamp(Math.round(x - size / 2), 1, this.world.size - size - 1), tz: clamp(Math.round(z - size / 2), 1, this.world.size - size - 1) };
  }

  grabPlacement(x: number, y: number): boolean {
    const { placement } = this;
    if (!placement) return false;
    const at = this.cameraRig.screenToGround(x, y);
    if (placement.kind === 'wall') {
      // A finger on the stakes starts or extends the line; elsewhere it moves the view.
      const near = placement.tiles.find((tile) => distance(tile.tx + 0.5, tile.tz + 0.5, at.x, at.z) < 1.7);
      if (!near) return false;
      const first = placement.tiles[0]!;
      const last = placement.tiles.at(-1)!;
      const nearFirst = distance(first.tx, first.tz, near.tx, near.tz) < distance(last.tx, last.tz, near.tx, near.tz);
      this.wallFrom = placement.traced ? (nearFirst ? last : first) : near;
      return true;
    }
    const { size } = BUILDING_DEFS[placement.kind];
    const tile = placement.tiles[0]!;
    const cx = tile.tx + size / 2;
    const cz = tile.tz + size / 2;
    if (Math.max(Math.abs(at.x - cx), Math.abs(at.z - cz)) > size / 2 + 1.1) return false;
    this.grab = { dx: cx - at.x, dz: cz - at.z };
    return true;
  }

  dragPlacement(x: number, y: number): void {
    const { placement } = this;
    if (!placement) return;
    const at = this.cameraRig.screenToGround(x, y);
    const key = JSON.stringify(placement.tiles);
    if (placement.kind === 'wall') {
      if (!this.wallFrom) return;
      const to = this.tileFor('wall', at.x, at.z);
      placement.tiles = World.wallLine(this.wallFrom.tx, this.wallFrom.tz, to.tx, to.tz);
      placement.traced = placement.tiles.length > 1;
    } else placement.tiles = [this.tileFor(placement.kind, at.x + (this.grab?.dx ?? 0), at.z + (this.grab?.dz ?? 0))];
    if (JSON.stringify(placement.tiles) === key) return;
    this.refreshPlacement();
    this.haptic(4);
  }

  confirmPlacement(): void {
    const { placement } = this;
    if (!placement) return;
    const builders = this.ids(true);
    if (!builders.length) {
      this.cancelPlacement();
      return this.refuse('g.needVillager');
    }
    const { kind, tiles } = placement;
    const spot = tiles[0]!;
    this.refreshPlacement();
    if (!placement.valid) return this.refuse('g.blocked');
    const laid = kind === 'wall' ? this.world.placeWall(0, tiles, builders) : this.world.placeBuilding(0, kind, spot.tx, spot.tz, builders) ? 1 : 0;
    if (!laid) return this.refuse('no.resources');
    this.haptic([12, 25, 16]);
    this.cancelPlacement();
    this.drain();
  }

  // ───────────────────────── taps on the field ─────────────────────────

  /** `order`: right click, which never selects. */
  tapAt(x: number, y: number, order: boolean): void {
    if (!this.accepting) return;
    const ground = this.cameraRig.screenToGround(x, y);
    if (this.placement) {
      if (order) return this.cancelPlacement();
      // Tapping elsewhere brings the building there.
      this.placement.tiles = [this.tileFor(this.placement.kind, ground.x, ground.z)];
      this.placement.traced = false;
      return this.refreshPlacement();
    }
    const pick = this.pick(x, y, ground);
    const all = this.ids();
    const site = this.world.sites.findIndex((s) => distance(s.x, s.z, ground.x, ground.z) < 1.4);
    if (site >= 0 && this.mode === 'none' && !all.length && !pick.unit) {
      this.clearSelection();
      this.inspected = { type: 'site', id: site };
      return;
    }
    if (this.mode === 'attackMove') {
      this.mode = 'none';
      if (pick.unit?.owner || pick.building?.owner) this.attack(all, pick);
      else this.move(all, ground, true);
      return;
    }
    if (this.mode === 'garrison') {
      const target = pick.building;
      if (!target || target.owner !== 0 || !target.complete || !GARRISON[target.kind]) return this.hud.toast('g.garrison', 'info');
      this.mode = 'none';
      if (this.world.orderGarrison(all, target.id)) this.acknowledge(target, false);
      else this.refuse('g.garrisonFull');
      return;
    }
    if (this.mode === 'rally') {
      this.mode = 'none';
      return this.setRally(ground);
    }
    if (this.mode === 'power') {
      if (order) return this.cancelModes();
      if (!this.world.isTileExplored(ground.x, ground.z)) return this.refuse('g.powerUnseen');
      this.mode = 'none';
      this.world.usePower(0, ground.x, ground.z);
      return this.drain();
    }
    if (this.mode === 'box') this.mode = 'none';

    if (all.length && (pick.unit?.owner || pick.building?.owner)) return this.attack(all, pick);
    const villagers = this.ids(true);
    if (villagers.length && pick.node && !(pick.unit && !order)) {
      this.world.orderGather(villagers, pick.node.id);
      const others = this.ids(false);
      if (others.length) this.world.orderMove(others, pick.node.x, pick.node.z);
      return this.acknowledge(pick.node, false);
    }
    if (pick.unit?.owner === 0 && !order) return this.tapUnit(pick.unit);
    if (pick.building?.owner === 0) {
      const { building } = pick;
      if (villagers.length) {
        const field = building.kind === 'farm' && building.complete ? this.world.nodes.get(-building.id) : undefined;
        if (building.complete && building.hp >= building.maxHp && field) {
          this.world.orderGather(villagers, field.id);
          return this.acknowledge(building, false);
        }
        if (!building.complete || building.hp < building.maxHp) {
          this.world.orderBuild(villagers, building.id);
          return this.acknowledge(building, false);
        }
      }
      if (!order) return this.selectBuilding(building);
    }
    if (all.length) return this.move(all, ground, false);
    const chosen = this.selectedBuilding();
    if (chosen && order) return this.setRally(ground);
    this.clearSelection();
    if (pick.unit) this.inspected = { type: 'unit', id: pick.unit.id };
    else if (pick.building) this.inspected = { type: 'building', id: pick.building.id };
    else if (pick.node) this.inspected = { type: 'node', id: pick.node.id };
  }

  private acknowledge(at: Vec2, attack: boolean): void {
    this.view.showMoveMarker(at.x, at.z, attack);
    this.audio.play('ack', { volume: 0.4 });
    this.haptic(attack ? 12 : 8);
  }

  private attack(ids: number[], pick: { unit: Unit | null; building: Building | null }): void {
    if (pick.unit?.owner) {
      this.world.orderAttack(ids, 'unit', pick.unit.id);
      this.acknowledge(pick.unit, true);
    } else if (pick.building) {
      this.world.orderAttack(ids, 'building', pick.building.id);
      this.acknowledge(pick.building, true);
    }
  }

  private move(ids: number[], to: Vec2, fighting: boolean): void {
    if (!ids.length) return;
    const x = clamp(to.x, 0.5, this.world.size - 0.5);
    const z = clamp(to.z, 0.5, this.world.size - 0.5);
    this.world.orderMove(ids, x, z, fighting);
    this.acknowledge({ x, z }, fighting);
  }

  private setRally(to: Vec2): void {
    const building = this.selectedBuilding();
    if (!building || !BUILDING_DEFS[building.kind].trains.length) return;
    this.world.setRally(building.id, to.x, to.z);
    this.acknowledge(to, false);
    this.hud.toast('g.rallySet', 'good');
  }

  private tapUnit(unit: Unit): void {
    const now = performance.now();
    const twice = this.tapped.unit === unit.id && now - this.tapped.at < 380;
    this.tapped = { unit: twice ? 0 : unit.id, at: now };
    if (!twice) return this.selectUnits([unit.id]);
    this.selectUnits(this.world.getUnits(0).filter((u) => u.kind === unit.kind && !u.garrisonedIn && this.onScreen(u)).map((u) => u.id));
    this.haptic(12);
  }

  /** What is under a finger: people first, then the thing whose body or footprint is touched. */
  private pick(x: number, y: number, ground: Vec2): { unit: Unit | null; building: Building | null; node: ResourceNode | null } {
    const { cameraRig: rig, world } = this;
    const reach = clamp(rig.scale * 0.95, 20, 34);
    let unit: Unit | null = null;
    let best = reach;
    for (const other of world.units) {
      if (other.phase === 'dead' || other.garrisonedIn || (other.owner !== 0 && !world.isTileVisible(other.x, other.z))) continue;
      const p = rig.tileToScreen(other.x, other.z, other.kind === 'scout' ? 1.3 : 0.9);
      if (!p.visible) continue;
      const wide = other.kind === 'scout' || other.kind === 'ram' ? 0.75 : 1;
      const d = Math.hypot(p.x - x, p.y - y) * wide * (this.selection.units.has(other.id) ? 1.2 : 1);
      if (d < best) [best, unit] = [d, other];
    }
    const known = (b: Building | undefined): b is Building => !!b && b.destroyedAt < 0 && (b.owner === 0 || world.isTileExplored(b.x, b.z));
    let building: Building | null = null;
    // The ray may meet the walls or the roof before the ground behind them.
    for (const lift of [0, 1.2, 2.4, 3.6]) {
      const at = lift ? rig.screenToGround(x, y + lift * rig.scale * 0.72) : ground;
      const found = world.buildingAtTile(Math.floor(at.x), Math.floor(at.z));
      if (known(found) && (lift === 0 || (found.kind !== 'farm' && found.kind !== 'wall'))) {
        building = found;
        break;
      }
    }
    let node: ResourceNode | null = null;
    let nearest = 1;
    for (const other of world.nodes.values()) {
      if (other.depleted || other.id < 0 || !world.isTileExplored(other.x, other.z)) continue;
      const tree = other.resource === 'wood';
      const foot = distance(ground.x, ground.z, other.x, other.z);
      const p = rig.tileToScreen(other.x, other.z, tree ? 2 : 0.5);
      const d = Math.min(foot, Math.hypot(p.x - x, (p.y - y) * (tree ? 0.6 : 1)) / (rig.scale * 1.6));
      if (d < nearest) [nearest, node] = [d, other];
    }
    if (building && node && building.kind !== 'farm') node = null;
    return { unit, building, node };
  }

  marqueeSelect(left: number, top: number, right: number, bottom: number): void {
    if (!this.accepting) return;
    this.mode = 'none';
    const inside = this.world.getUnits(0).filter((unit) => {
      if (unit.garrisonedIn) return false;
      const p = this.cameraRig.tileToScreen(unit.x, unit.z, 0.8);
      return p.visible && p.x >= left && p.x <= right && p.y >= top && p.y <= bottom;
    });
    // Soldiers and villagers together: the soldiers are meant.
    const soldiers = inside.filter((u) => u.kind !== 'villager');
    const chosen = soldiers.length ? soldiers : inside;
    if (!chosen.length) return this.hud.toast('g.noneInBox', 'info');
    this.selectUnits(chosen.map((u) => u.id));
    this.haptic(10);
  }
}

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! || 1;
}

/** A small village at work, shown behind the menus. */
function demoWorld(pathing: PathClient): World {
  const world = new World(41, pathing, { mapType: 'river', wealth: 4 });
  world.weather = 'clear';
  world.silenceAi();
  world.setStartingAge(0, 2);
  const { x, z } = world.getStart(0);
  for (const kind of ['house', 'house', 'mill', 'lumbercamp', 'barracks', 'farm', 'farm'] as const) world.placeStartingBuilding(0, kind);
  for (let i = 0; i < 9; i++) world.placeStartingUnit(0, 'villager', x + 4 - (i % 3), z + 3 + Math.floor(i / 3));
  for (const kind of ['militia', 'militia', 'spearman', 'spearman', 'archer', 'archer'] as const) world.placeStartingUnit(0, kind, x + 5.5, z - 2);
  const workers = world.getVillagers(0);
  const farms = world.getCompletedBuildings(0, 'farm');
  workers.forEach((unit, i) => {
    const farm = farms[i];
    const node = farm ? world.nodes.get(-farm.id) : world.findNearestResource(0, (['wood', 'food', 'wood', 'gold'] as const)[i % 4]!, x, z, 24);
    if (node) world.orderGather([unit.id], node.id);
  });
  const spot = world.findBuildSpot(0, 'stable', x + 5, z + 5, 8);
  if (spot) world.placeBuilding(0, 'stable', spot.tx, spot.tz, workers.slice(-3).map((u) => u.id));
  return world;
}
