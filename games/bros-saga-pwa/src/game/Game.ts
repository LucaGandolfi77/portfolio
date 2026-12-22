import { AREAS, AREA_BY_ID, isFinalVictory } from '../data/areas';
import { initialBro, normalizeBros } from '../data/bros';
import { ENEMY_BY_ID } from '../data/enemies';
import { ITEM_BY_ID, SHOP_PRICE } from '../data/items';
import { MOVE_BY_ID, RANK_LABEL, twinRankForUses } from '../data/moves';
import { InputManager } from '../input/InputManager';
import { TouchControls } from '../input/TouchControls';
import { Renderer } from '../render/Renderer';
import { areaBackdrop, warmUpArt } from '../render/Art';
import { enemyPositions, heroPositions } from '../render/battleLayout';
import { AudioSystem } from '../systems/AudioSystem';
import { MetaSystem, type MetaData } from '../systems/MetaSystem';
import { QUESTS, QUEST_BY_ID } from '../data/quests';
import { ENEMIES } from '../data/enemies';
import { CHALLENGE_BY_ID } from '../data/challenges';
import { ACHIEVEMENTS } from '../data/achievements';
import { BadgeSystem } from '../systems/BadgeSystem';
import { MinigameSystem, type MinigameReward } from '../systems/MinigameSystem';
import { BADGE_BY_ID } from '../data/badges';
import { MINIGAME_BY_ID } from '../data/minigames';
import { powersForLevel } from '../data/powers';
import type { MinigameId } from './types';
import { BattleSystem } from '../systems/BattleSystem';
import { COG_AREA_BONUS, COG_COIN_REWARD, COOP_LOCK_REWARD, Overworld } from '../systems/Overworld';
import { UI, type UISettings } from '../ui/UI';
import type { BroState, EnemyDef } from './types';
import { TutorialDirector } from './Tutorial';
import { SAVE_VERSION, migrateSave } from './save';
import { detectLanguage, setLanguage } from '../i18n';
import { FixedStepper, QualityGovernor } from './FixedStep';

const SAVE_KEY = 'bros-saga:save';
const SETTINGS_KEY = 'bros-saga:settings';
const TUTORIAL_KEY = 'bros-saga:tutorial';

const BANTER = {
  start: [
    'Nib: "Fresh gears, Tock!" · Tock: "Do try to time it."',
    'Tock: "Observe the enemy pattern." · Nib: "Observe my kick!"',
    'Nib: "Bet I get the first PERFECT!" · Tock: "Bet you miss the second cue."'
  ],
  perfect: [
    'Nib: "Now THAT was timing!" · Tock: "Acceptable."',
    'Tock: "Textbook cadence." · Nib: "Did you see that?!"',
    'Nib: "Clockwork precision!" · Tock: "I taught him that."'
  ],
  lowhp: [
    'Nib: "Still ticking!" · Tock: "Mostly ticking."',
    'Tock: "Guard up — I mean it." · Nib: "I am guarding!"',
    'Nib: "We can fix this with a bun!" · Tock: "Or six."'
  ]
} as const;

interface SaveData {
  version: number;
  bros: BroState[];
  items: Record<string, number>;
  areaId: string;
  defeated: string[];
  coins?: number;
  badges?: string[];
  equipped?: string[];
  meta?: Partial<MetaData>;
  ngPlus?: boolean;
  challenge?: string;
  openedChests?: Record<string, string[]>;
  openedCaches?: Record<string, string[]>;
  twinUses?: Record<string, number>;
  cogs?: Record<string, string[]>;
  coopLocks?: Record<string, string[]>;
}

type GameSettings = UISettings;

type Mode = 'menu' | 'world' | 'battle' | 'minigame' | 'paused';
type RunKind = 'none' | 'endless' | 'bossrush' | 'daily';

export class Game {
  mode: Mode = 'menu';
  bros: BroState[] = [initialBro('nib'), initialBro('tock')];
  items: Record<string, number> = { bun: 2, root: 1, rewind: 1, winding: 1 };
  settings: GameSettings = {
    difficulty: 'normal', timingAssist: false, haptics: true, musicVolume: 0.7, sfxVolume: 0.8,
    language: detectLanguage(), buttonScale: 1, leftHanded: false, quality: 'auto',
    reducedMotion: typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  };
  private openedChests: Record<string, string[]> = {};
  private openedCaches: Record<string, string[]> = {};
  private collectedCogs: Record<string, string[]> = {};
  private coopLocks: Record<string, string[]> = {};
  twinUses: Record<string, number> = {};
  banterText = '';
  banterTimer = 0;
  private banterSeq = 0;
  private perfectBanterCount = 0;
  private lowHpBanterShown = false;
  private shopMessage = '';
  private bossQuote = '';
  private bossQuoteTimer = 0;
  private encounterCount = 0;
  private lastEnemyIds: string[] = [];
  bp = 3;
  coins = 0;
  badges = new BadgeSystem();
  minigame: MinigameSystem;
  defeated: string[] = [];
  meta = new MetaSystem();
  challenge = 'normal';
  ngPlus = false;
  runKind: RunKind = 'none';
  runFloor = 0;
  runScore = 0;
  runTimer = 0;
  areaId = 'plains';
  readonly input = new InputManager();
  readonly renderer: Renderer;
  readonly audio = new AudioSystem();
  readonly ui: UI;
  readonly touch: TouchControls;
  readonly tutorial = new TutorialDirector();
  private tutorialDone = false;
  private tutorialTimer = 0;
  world: Overworld;
  battle: BattleSystem | null = null;
  private last = performance.now();
  private time = 0;
  private prevA = false;
  private prevB = false;
  private miniResultTimer = 0;
  private battleWon = false;

  constructor(app: HTMLElement, canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.minigame = new MinigameSystem((r) => this.onMinigameReward(r));
    this.ui = new UI(app, {
      onNew: () => this.ui.challenges(),
      onContinue: () => this.loadGame(),
      onChallenge: (id) => this.newGame(id),
      onNgPlus: () => this.startNgPlus(),
      onEndless: () => this.startRun('endless'),
      onBossRush: () => this.startRun('bossrush'),
      onDaily: () => this.startDaily(),
      onCollections: () => this.ui.collections(this.meta),
      onBestiary: () => this.ui.bestiary(this.meta),
      onAchievements: () => this.ui.achievements(this.meta),
      onQuestLog: () => this.ui.questLog(this.meta),
      onIntroDone: () => { this.mode = 'world'; this.touch.show(); this.audio.setTheme(this.areaId); this.audio.music(true); },
      onCommand: (id) => this.command(id),
      onPress: (button) => this.battle?.pressButton(button),
      onRelease: (button) => this.battle?.releaseButton(button),
      onTarget: () => this.battle?.cycleTarget(1),
      onTargetSelect: (index) => this.battle?.setTarget(index),
      onSwapActive: () => this.battle?.swapActive(),
      onLevelStat: (stat) => this.battle?.chooseLevelStat(stat),
      onHaptics: (on) => this.updateSettings({ haptics: on }),
      onTimingAssist: (on) => this.updateSettings({ timingAssist: on }),
      onSetting: (key, value) => this.updateSettings({ [key]: value } as Partial<GameSettings>),
      onMinigame: (id) => this.startMinigame(id as MinigameId),
      onMinigamePress: (useA) => this.minigame.press(useA),
      onBadges: () => this.ui.badges(this.badges, this.coins),
      onBadgeToggle: (id) => { this.badges.toggle(id); this.ui.badges(this.badges, this.coins); this.save(); },
      onBuyBadge: (id) => this.buyBadge(id),
      onBuyItem: (id) => this.buyItem(id),
      onShopBack: () => this.closeShop(),
      onBattleContinue: () => this.afterBattle(),
      onPause: () => this.togglePause(),
      onResume: () => this.resume(),
      onMenu: () => this.toMenu(),
      onVolume: (kind, v) => this.updateVolume(kind, v),
      onSoundPreview: (theme) => {
        this.audio.ensure();
        if (!theme) { this.audio.music(false); return; }
        this.audio.setTheme(theme);
        this.audio.music(true);
      },
      onSettingsBack: (fromPause) => {
        if (fromPause) this.audio.music(false);
        else { this.audio.setTheme('menu'); this.audio.music(true); }
      },
      getSettings: () => ({ ...this.settings })
    });
    this.touch = new TouchControls(app, this.input, () => this.togglePause());
    this.world = new Overworld({
      onEncounter: (kind, preemptive, preemptiveKind) => this.startBattle(kind, preemptive, undefined, preemptiveKind),
      onExit: (to, dir) => this.changeArea(to, dir),
      onChest: (item, key) => {
        this.items[item] = (this.items[item] ?? 0) + 1;
        this.markOpened('chests', this.areaId, key);
        this.save();
      },
      onCache: (coins, key) => {
        this.coins += coins;
        this.markOpened('caches', this.areaId, key);
        this.audio.play('coin');
        this.ui.dialogue(`Spark cache smashed! +${coins} coins`, 3);
        this.save();
      },
      onCog: (index, key, count, total) => {
        const reward = COG_COIN_REWARD + (count === total ? COG_AREA_BONUS : 0);
        this.coins += reward;
        this.markOpened('cogs', this.areaId, key);
        this.meta.unlock('cogs', `${this.areaId}:${index}`);
        this.audio.play('coin');
        this.renderer.emoteBro(this.world.leader, '★');
        const areaName = AREA_BY_ID[this.areaId]?.name ?? this.areaId;
        this.ui.dialogue(
          count === total
            ? `Clockstar Cog ${count}/${total}! ${areaName} complete — bonus +${reward} coins!`
            : `Clockstar Cog ${count}/${total}! +${reward} coins`,
          4
        );
        this.checkAchievements();
        this.save();
      },
      onCoop: (key) => {
        this.coins += COOP_LOCK_REWARD;
        this.markOpened('coopLocks', this.areaId, key);
        this.audio.play('coin');
        this.renderer.emoteBro(this.world.leader, '★');
        this.ui.dialogue(`Twin Lock released! +${COOP_LOCK_REWARD} coins`, 4);
        this.save();
      },
      onShop: () => this.openShop(),
      onSound: (n) => this.audio.play(n),
      onDialogue: (t) => this.ui.dialogue(t),
      onNpc: (questId) => this.talkNpc(questId),
      isBossDefeated: (bossId) => this.defeated.includes(bossId),
      getProgress: (areaId) => ({
        chests: this.openedChests[areaId] ?? [],
        caches: this.openedCaches[areaId] ?? [],
        cogs: this.collectedCogs[areaId] ?? [],
        coopLocks: this.coopLocks[areaId] ?? []
      })
    });
    this.loadSettings();
    this.applySettings();
    try { this.tutorialDone = localStorage.getItem(TUTORIAL_KEY) === 'done'; } catch { /* storage unavailable */ }
    this.input.onMenu = () => this.togglePause();
    window.addEventListener('keydown', (e) => this.onKey(e));
    document.addEventListener('visibilitychange', () => this.onVisibility());
    window.addEventListener('pagehide', () => { this.save(); this.audio.suspend(); });
    this.ui.main(this.hasSave());
    const startMenuTheme = () => {
      window.removeEventListener('pointerdown', startMenuTheme);
      window.removeEventListener('keydown', startMenuTheme);
      window.removeEventListener('click', startMenuTheme);
      this.audio.ensure();
      if (this.mode === 'menu') {
        this.audio.setTheme('menu');
        this.audio.music(true);
      }
    };
    window.addEventListener('pointerdown', startMenuTheme);
    window.addEventListener('keydown', startMenuTheme);
    window.addEventListener('click', startMenuTheme);
    this.audio.installUnlock();
    requestAnimationFrame(() => this.loop());
  }

  private loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<GameSettings> & { volume?: number };
      const clamp = (v: unknown, fallback: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
      };
      const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? v as T : fallback);
      const scale = Number(data.buttonScale);
      this.settings = {
        difficulty: pick(data.difficulty, ['relaxed', 'normal', 'hard'] as const, 'normal'),
        timingAssist: data.timingAssist === true,
        haptics: data.haptics !== false,
        musicVolume: clamp(data.musicVolume ?? data.volume, 0.7),
        sfxVolume: clamp(data.sfxVolume ?? data.volume, 0.8),
        language: pick(data.language, ['it', 'en'] as const, this.settings.language),
        buttonScale: Number.isFinite(scale) ? Math.max(0.8, Math.min(1.4, scale)) : 1,
        leftHanded: data.leftHanded === true,
        quality: pick(data.quality, ['auto', 'high', 'low'] as const, 'auto'),
        reducedMotion: typeof data.reducedMotion === 'boolean' ? data.reducedMotion : this.settings.reducedMotion
      };
    } catch { /* defaults */ }
  }

  private updateVolume(kind: 'music' | 'sfx', v: number) {
    const value = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
    if (kind === 'music') {
      this.settings.musicVolume = value;
      this.audio.setMusicVolume(value);
    } else {
      this.settings.sfxVolume = value;
      this.audio.setSfxVolume(value);
    }
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* storage unavailable */ }
  }

  private updateSettings(patch: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...patch };
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* storage unavailable */ }
    this.applySettings();
    if (this.battle) this.battle.difficulty = this.settings.difficulty;
    this.ui.settings(this.mode === 'paused', this.settings);
  }

  /** Pushes settings into audio, renderer, touch layout and language. */
  private applySettings() {
    this.audio.setMusicVolume(this.settings.musicVolume);
    this.audio.setSfxVolume(this.settings.sfxVolume);
    this.quality.mode = this.settings.quality;
    if (this.settings.quality !== 'auto') this.renderer.setScale(this.settings.quality === 'high' ? 2 : 1);
    this.renderer.reducedMotion = this.settings.reducedMotion;
    this.touch.configure(this.settings.buttonScale, this.settings.leftHanded);
    setLanguage(this.settings.language);
  }

  private markOpened(kind: 'chests' | 'caches' | 'cogs' | 'coopLocks', areaId: string, key: string) {
    const map = kind === 'chests' ? this.openedChests
      : kind === 'caches' ? this.openedCaches
        : kind === 'cogs' ? this.collectedCogs
          : this.coopLocks;
    const list = map[areaId] ?? (map[areaId] = []);
    if (!list.includes(key)) list.push(key);
  }

  private hasSave(): boolean {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }

  private markTutorialDone() {
    if (this.tutorialDone) return;
    this.tutorialDone = true;
    try { localStorage.setItem(TUTORIAL_KEY, 'done'); } catch { /* storage unavailable */ }
  }

  private clearTutorial() {
    if (this.tutorial.step === 'done') this.markTutorialDone();
    this.tutorial.dismiss();
    this.tutorialTimer = 0;
    this.bossQuote = '';
    this.bossQuoteTimer = 0;
    this.banterText = '';
    this.banterTimer = 0;
    this.ui.tutorialGate = null;
    this.ui.setTutorialTip(null);
  }

  private syncTutorial(dt: number) {
    if (!this.battle) return;
    if (this.tutorial.active) {
      this.tutorial.sync(this.battle.view);
      if (this.tutorial.step === 'done') {
        this.markTutorialDone();
        this.tutorialTimer += dt;
        if (this.tutorialTimer > 3.5) {
          this.tutorial.dismiss();
          this.tutorialTimer = 0;
        }
      }
    }
    this.ui.tutorialGate = this.tutorial.gate;
  }

  /** Shows a Nib/Tock banter quip on the floating battle banner. */
  showBanter(kind: 'start' | 'perfect' | 'lowhp', text?: string) {
    const pool = BANTER[kind];
    this.banterText = text ?? pool[this.banterSeq % pool.length];
    this.banterSeq++;
    this.banterTimer = kind === 'start' ? 3.6 : 2.8;
  }

  /** Shows low-HP banter once when a living cogmouse is at 30% HP or less during the command phase. */
  /** Adaptive score: calmer while choosing a command, full layers during action; heartbeat when both mice are low. */
  private adaptMusic() {
    const view = this.battle?.view;
    if (!view) return;
    const boss = this.audio.currentTheme !== 'battle';
    this.audio.setLayer(view.phase === 'command' && !boss ? 1 : 2);
    const alive = view.bros.filter((b) => !b.fainted && b.hp > 0);
    this.audio.setDanger(alive.length > 0 && alive.every((b) => b.hp / b.maxHp <= 0.3));
  }

  private maybeLowHpBanter() {
    if (!this.battle || this.lowHpBanterShown || this.tutorial.active) return;
    const view = this.battle.view;
    if (view.phase !== 'command') return;
    const low = view.bros.some((b) => !b.fainted && b.hp > 0 && b.hp / b.maxHp <= 0.3);
    if (low) {
      this.lowHpBanterShown = true;
      this.showBanter('lowhp');
    }
  }

  /** Shows the tutorial tip, a boss quote or banter on the floating battle banner, in that priority. */
  private updateBattleTip(dt: number) {
    this.bossQuoteTimer = Math.max(0, this.bossQuoteTimer - dt);
    this.banterTimer = Math.max(0, this.banterTimer - dt);
    if (this.tutorial.active) {
      this.ui.setTutorialTip(this.tutorial.tipText, 'tutorial');
    } else if (this.bossQuoteTimer > 0 && this.bossQuote) {
      this.ui.setTutorialTip(this.bossQuote, 'quote');
    } else if (this.banterTimer > 0 && this.banterText) {
      this.ui.setTutorialTip(this.banterText, 'banter');
    } else {
      this.ui.setTutorialTip(null);
    }
  }

  /** Battle command entry point: respects the guided tutorial gate and plays move-specific SFX. */
  private command(id: string) {
    if (!this.battle) return;
    if (this.tutorial.gate && id !== this.tutorial.gate) return;
    if (!this.battle.select(id)) return;
    this.tutorial.onCommand(id);
    const sfx = this.moveSfx(id);
    if (sfx) this.audio.play(sfx);
  }

  private moveSfx(id: string): string | null {
    if (id === 'kick' || id === 'spring_storm') return 'kick';
    if (id === 'pull' || id === 'anvil_drop' || id === 'cog_combo') return 'pull';
    if (id === 'ember_kick' || id === 'forge_rush') return 'fire';
    if (id === 'static_pull' || id === 'arc_tether') return 'thunder';
    if (id === 'gearstorm') return 'cogs';
    if (id === 'clockstar_rush' || id === 'spark_burst') return 'spark';
    if (id === 'link_guard') return 'shield';
    if (id.startsWith('item_')) return 'heal';
    return null;
  }

  private newGame(challengeId = 'normal') {
    this.audio.ensure();
    this.challenge = challengeId;
    this.ngPlus = false;
    this.meta.reset();
    this.runKind = 'none';
    this.bros = [initialBro('nib'), initialBro('tock')];
    this.items = { bun: 2, root: 1, rewind: 1, winding: 1 };
    this.bp = 3;
    this.coins = 0;
    this.badges = new BadgeSystem();
    this.defeated = [];
    this.openedChests = {};
    this.openedCaches = {};
    this.collectedCogs = {};
    this.coopLocks = {};
    this.twinUses = {};
    this.areaId = 'plains';
    this.battle = null;
    this.encounterCount = 0;
    this.syncPowers();
    this.world.load('plains');
    this.warmAround('plains');
    areaBackdrop('plains');
    this.input.clear();
    this.ui.intro();
    this.touch.show();
    this.audio.setTheme('plains');
    this.audio.music(true);
    this.runTimer = CHALLENGE_BY_ID[challengeId]?.timer ?? 0;
    this.save();
  }

  private loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = migrateSave<SaveData>(JSON.parse(raw));
      if (!data) return;
      this.bros = normalizeBros(data.bros);
      this.items = { winding: 0, ...data.items };
      this.defeated = data.defeated ?? [];
      this.openedChests = data.openedChests ?? {};
      this.openedCaches = data.openedCaches ?? {};
      this.collectedCogs = data.cogs ?? {};
      this.coopLocks = data.coopLocks ?? {};
      this.twinUses = data.twinUses ?? {};
      this.areaId = data.areaId;
      this.coins = data.coins ?? 0;
      this.badges = new BadgeSystem(data.badges ?? [], data.equipped ?? []);
      this.meta.restore(data.meta);
      this.challenge = data.challenge ?? 'normal';
      this.ngPlus = data.ngPlus ?? false;
      this.runTimer = CHALLENGE_BY_ID[this.challenge]?.timer ?? 0;
      this.runKind = 'none';
      this.battle = null;
      this.encounterCount = 0;
      this.world.load(this.areaId);
      this.warmAround(this.areaId);
      areaBackdrop(this.areaId);
      this.syncPowers();
      this.mode = 'world';
      this.ui.hideScreen();
      this.ui.showWorld();
      this.touch.show();
      this.audio.ensure();
      this.audio.setTheme(this.areaId);
      this.audio.music(true);
      this.save();
    } catch { /* corrupted save ignored */ }
  }

  private syncPowers() {
    const level = Math.max(this.bros[0].level, this.bros[1].level);
    this.world.powers = powersForLevel(level);
  }

  private startNgPlus() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    try {
      const data = migrateSave<SaveData>(JSON.parse(raw));
      if (!data) return;
      this.bros = normalizeBros(data.bros).map((b) => ({ ...b, hp: b.maxHp, fainted: false }));
      this.items = { ...(data.items ?? {}) };
      this.twinUses = { ...(data.twinUses ?? {}) };
      this.coins = data.coins ?? 0;
      this.badges = new BadgeSystem(data.badges ?? [], data.equipped ?? []);
      this.meta.restore(data.meta);
      this.meta.bump('ngplus');
      this.ngPlus = true;
      this.defeated = [];
      this.openedChests = {};
      this.openedCaches = {};
      this.collectedCogs = { ...(data.cogs ?? {}) };
      this.coopLocks = { ...(data.coopLocks ?? {}) };
      this.areaId = 'plains';
      this.runKind = 'none';
      this.battle = null;
      this.clearTutorial();
      this.world.load('plains');
      this.warmAround('plains');
      areaBackdrop('plains');
      this.syncPowers();
      this.mode = 'world';
      this.ui.hideScreen();
      this.ui.showWorld();
      this.ui.dialogue('NEW GAME+ — the kingdom has remembered you. Everything is stronger now.', 6);
      this.touch.show();
      this.audio.setTheme('plains');
      this.audio.music(true);
      this.checkAchievements();
      this.save();
    } catch { /* invalid save */ }
  }

  private startRun(kind: 'endless' | 'bossrush') {
    this.audio.ensure();
    this.runKind = kind;
    this.runFloor = 0;
    this.runScore = 0;
    this.mode = 'world';
    this.ui.hideScreen();
    this.ui.showWorld();
    this.touch.show();
    this.nextRunBattle();
  }

  private nextRunBattle() {
    const bosses = ENEMIES.filter((e) => e.boss);
    if (this.runKind === 'bossrush') {
      if (this.runFloor >= bosses.length) { this.finishRun(true); return; }
      this.startBattle(bosses[this.runFloor].id, false, bosses[this.runFloor].id);
    } else {
      const pool = ENEMIES.filter((e) => !e.boss);
      const id = pool[(this.runFloor * 3 + 1) % pool.length].id;
      this.startBattle(id, false, id);
    }
  }

  private finishRun(won: boolean) {
    const score = this.runScore + this.runFloor * 100;
    if (this.runKind === 'endless') this.meta.submitScore('endless', score);
    if (this.runKind === 'bossrush') this.meta.submitScore('bossRush', score);
    this.checkAchievements();
    this.runKind = 'none';
    this.mode = 'world';
    this.battle = null;
    this.audio.setEnraged(false);
    this.world.startGrace(1.6);
    this.ui.hideBattle();
    this.ui.showWorld();
    this.ui.dialogue(`${won ? 'RUN CLEAR!' : 'RUN OVER'} · score ${score}`, 5);
    this.touch.show();
    this.audio.setTheme(this.areaId);
    this.audio.music(true);
    this.save();
  }

  private startDaily() {
    const { seed } = this.meta.daily();
    this.audio.ensure();
    this.audio.setTheme('minigame');
    this.audio.music(true);
    this.runKind = 'daily';
    this.runScore = 0;
    this.mode = 'minigame';
    this.input.clear();
    this.touch.show();
    this.minigame.start('coinrush', seed);
    this.miniResultTimer = 0;
    this.ui.showMinigame('DAILY CHALLENGE');
    this.ui.dialogue(`Daily seed ${seed} · best ${this.meta.data.leaderboard.daily[this.meta.data.dailyDate] ?? 0}`, 5);
  }

  private openShop() {
    if (this.mode !== 'world') return;
    this.pausedFrom = 'world';
    this.mode = 'paused';
    this.shopMessage = '';
    this.touch.hide();
    this.audio.play('select');
    this.ui.shop(this.coins, this.items, this.shopMessage);
  }

  private closeShop() {
    this.mode = 'world';
    this.ui.hideScreen();
    this.ui.showWorld();
    this.touch.show();
    this.audio.setTheme(this.areaId);
    this.audio.music(true);
    this.shopMessage = '';
    this.save();
  }

  private buyItem(itemId: string) {
    const price = SHOP_PRICE[itemId];
    const item = ITEM_BY_ID[itemId];
    if (price === undefined || !item) return;
    if (this.coins < price) {
      this.shopMessage = 'Not enough coins!';
      this.audio.play('miss');
      this.ui.shop(this.coins, this.items, this.shopMessage);
      return;
    }
    this.coins -= price;
    this.items[itemId] = (this.items[itemId] ?? 0) + 1;
    this.shopMessage = `Bought ${item.name}!`;
    this.audio.play('coin');
    this.ui.shop(this.coins, this.items, this.shopMessage);
    this.save();
  }

  private talkNpc(questId: string) {
    const q = QUEST_BY_ID[questId];
    if (!q) return;
    if (this.meta.data.questsDone.includes(questId)) {
      this.ui.dialogue(`${q.npc}: "You already helped me. Thank you!"`, 4);
      return;
    }
    this.ui.dialogue(`${q.npc}: "${q.intro}"`, 6);
  }

  private checkAchievements() {
    this.meta.data.stats.badges = this.badges.owned.length;
    const fresh = this.meta.evaluateAchievements();
    if (fresh.length) {
      const names = fresh.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id).join(', ');
      this.ui.dialogue(`ACHIEVEMENT UNLOCKED · ${names}`, 5);
      this.audio.play('victory');
    }
  }

  private startMinigame(id: MinigameId) {
    const def = MINIGAME_BY_ID[id];
    if (!def) return;
    this.audio.ensure();
    this.audio.setTheme('minigame');
    this.audio.music(true);
    this.mode = 'minigame';
    this.input.clear();
    this.touch.show();
    this.minigame.start(id);
    this.miniResultTimer = 0;
    this.ui.showMinigame(def.name);
  }

  private onMinigameReward(r: MinigameReward) {
    this.coins += r.coins;
    this.bp = Math.min(10, this.bp + r.bp);
    if (r.badge) this.badges.add(r.badge);
    if (r.item) this.items[r.item] = (this.items[r.item] ?? 0) + 1;
    this.meta.bump('minigames');
    if (this.runKind === 'daily') {
      const score = Math.round((this.minigame.view.score * 100 + r.coins * 10) * CHALLENGE_BY_ID[this.challenge].scoreMultiplier);
      this.meta.bump('dailies');
      this.meta.submitScore('daily', score, this.meta.data.dailyDate);
      this.runKind = 'none';
      this.ui.dialogue(`DAILY COMPLETE · score ${score}`, 5);
    } else this.ui.dialogue(r.won ? `Minigame cleared! +${r.coins} coins, +${r.bp} LINK` : `Practice round: +${r.coins} coins`, 4);
    this.checkAchievements();
    this.save();
  }

  private buyBadge(id: string) {
    const def = BADGE_BY_ID[id];
    if (!def || this.coins < def.cost) return;
    this.coins -= def.cost;
    this.badges.add(id);
    this.badges.toggle(id);
    this.ui.badges(this.badges, this.coins);
    this.audio.play('coin');
    this.save();
  }

  private save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        version: SAVE_VERSION, bros: this.bros, items: this.items, areaId: this.areaId,
        defeated: this.defeated, coins: this.coins, badges: this.badges.owned,
        equipped: this.badges.equipped, meta: this.meta.data, ngPlus: this.ngPlus,
        challenge: this.challenge, openedChests: this.openedChests, openedCaches: this.openedCaches,
        twinUses: this.twinUses, cogs: this.collectedCogs, coopLocks: this.coopLocks
      } satisfies SaveData));
    } catch { /* storage unavailable */ }
  }

  private onKey(e: KeyboardEvent) {
    if (this.mode !== 'battle' || !this.battle) return;
    if (/^Digit[1-9]$/.test(e.code)) {
      const idx = Number(e.code.slice(-1)) - 1;
      const entry = this.battle.view.menu[idx];
      if (entry) this.command(entry.id);
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      this.battle.swapActive();
      return;
    }
    if (e.code === 'KeyQ') {
      this.battle.cycleTarget(1);
    }
  }

  /** Decode the next area's backdrop in idle time so walking into it never hitches. */
  private warmAround(id: string) {
    const next = AREAS[AREAS.findIndex((a) => a.id === id) + 1];
    if (next) void warmUpArt([next.id]);
  }

  private changeArea(to: string, dir: 'left' | 'right') {
    if (!AREA_BY_ID[to]) return;
    this.areaId = to;
    this.world.load(to, dir);
    areaBackdrop(to);
    this.warmAround(to);
    this.audio.setTheme(to);
    this.ui.dialogue(`${AREA_BY_ID[to].name} — ${AREA_BY_ID[to].subtitle}`, 4);
    this.audio.play('select');
    this.save();
  }

  private startBattle(
    kind: string,
    preemptive: boolean,
    forcedKind?: string,
    preemptiveKind: 'none' | 'kick' | 'pull' = preemptive ? 'kick' : 'none',
    groupOverride?: string[]
  ) {
    if (this.mode !== 'world' && !forcedKind) return;
    const base = ENEMY_BY_ID[forcedKind ?? kind];
    if (!base) return;
    let groupKinds: string[];
    if (groupOverride?.length) {
      groupKinds = groupOverride.filter((id) => ENEMY_BY_ID[id]).slice(0, 3);
    } else if (forcedKind) {
      groupKinds = [base.id];
    } else if (base.boss) {
      groupKinds = [base.id, ...(base.escort ?? [])].slice(0, 3);
    } else {
      groupKinds = [base.id];
      const area = AREA_BY_ID[this.areaId];
      const pool = (area?.enemies ?? []).filter((id) => id !== base.id && ENEMY_BY_ID[id]);
      const extra = pool.length ? (this.encounterCount + base.id.length) % 3 : 0;
      for (let i = 0; i < extra && groupKinds.length < 3; i++) {
        groupKinds.push(pool[(this.encounterCount + i) % pool.length]);
      }
    }
    if (!groupKinds.length) groupKinds = [base.id];
    for (const id of groupKinds) this.meta.unlock('enemies', id);
    const tutorialEligible = !forcedKind && !groupOverride && this.runKind === 'none'
      && this.challenge === 'normal' && !this.ngPlus && !this.tutorialDone && !base.boss;
    this.encounterCount++;
    this.lastEnemyIds = groupKinds.slice();
    const challengeMode = CHALLENGE_BY_ID[this.challenge];
    const ng = this.ngPlus ? 1.35 : 1;
    const floor = this.runKind === 'endless' ? 1 + this.runFloor * 0.12 : 1;
    const hpScale = challengeMode.enemyHp * ng * floor * (preemptive ? 0.7 : 1);
    const atkScale = challengeMode.enemyAttack * ng * floor;
    const enemyDefs: EnemyDef[] = groupKinds.map((id, i) => {
      const src = ENEMY_BY_ID[id] ?? base;
      const tutorialBoost = tutorialEligible && i === 0 ? 3.4 : 1;
      return {
        ...src,
        hp: Math.max(1, Math.round(src.hp * (i === 0 ? hpScale : hpScale * 0.85) * tutorialBoost)),
        attack: Math.max(1, Math.round(src.attack * (i === 0 ? atkScale : atkScale * 0.85))),
        xp: Math.round(src.xp * (1 + this.runFloor * 0.1))
      };
    });
    const leadEnemy = enemyDefs[0];
    this.mode = 'battle';
    this.input.clear();
    this.touch.hide();
    this.audio.play('warn');
    this.audio.setTheme(base.boss ? (base.id === 'nightemperor' ? 'final' : 'boss') : 'battle');
    this.audio.setEnraged(false);
    this.audio.music(true);
    const currentArea = AREA_BY_ID[this.areaId];
    const battleArea = currentArea && (currentArea.boss === leadEnemy.id || currentArea.enemies.includes(leadEnemy.id))
      ? this.areaId
      : AREAS.find((a) => a.boss === leadEnemy.id || a.enemies.includes(leadEnemy.id))?.id ?? this.areaId;
    areaBackdrop(battleArea);
    this.banterText = '';
    this.banterTimer = 0;
    this.perfectBanterCount = 0;
    this.lowHpBanterShown = false;
    this.battle = new BattleSystem(enemyDefs, this.bros, challengeMode.noItems ? {} : this.items, {
      onSound: (n) => {
        this.audio.play(n);
        if (this.settings.haptics && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          if (n === 'timing' || n === 'good') navigator.vibrate(14);
          else if (n === 'miss' || n === 'hurt') navigator.vibrate([18, 24, 18]);
        }
        const view = this.battle?.view;
        if (!view) return;
        const enemyPoint = (index: number) => {
          const slots = enemyPositions(view.enemies.length);
          return slots[Math.max(0, Math.min(slots.length - 1, index))];
        };
        const heroPoint = (broId?: string) => {
          const slots = heroPositions();
          const targetId = broId ?? view.activeBro;
          const idx = Math.max(0, view.bros.findIndex((b) => b.id === targetId));
          return slots[Math.max(0, Math.min(slots.length - 1, idx))];
        };
        if (n === 'hit' || n === 'heavy') {
          const grade = view.hitGrade || 'ok';
          this.renderer.kick(grade === 'perfect' ? 9 : grade === 'good' ? 5 : grade === 'ok' ? 3 : 2);
        }
        if (n === 'counter') {
          const perfect = view.phase === 'defend' ? view.defendPerfect : view.hitGrade === 'perfect';
          this.renderer.kick(perfect ? 8 : 4);
          if (view.phase === 'defend' && perfect) {
            const hp = heroPoint();
            this.renderer.flash('#7fd8f0', 0.18, 0.22);
            this.renderer.ring(hp.x, hp.y - 6, '#7fd8f0', 30, 0.42, 2.5);
          }
        }
        if (n === 'hurt') {
          this.renderer.kick(5);
          this.renderer.flash('#ff5a5a', 0.16, 0.16);
          const hp = heroPoint();
          this.renderer.burst(hp.x, hp.y - 4, '#ff7a7a', 10);
        }
        if (n === 'timing' || n === 'good' || n === 'ok' || n === 'miss') {
          const cueTargetBro = view.phase === 'defend' && view.cue?.target === 'partner'
            ? (view.activeBro === 'nib' ? 'tock' : 'nib')
            : view.activeBro;
          const hp = view.phase === 'defend' ? heroPoint(cueTargetBro) : null;
          const pt = hp ? { x: hp.x + 36, y: hp.y - 30 } : { x: 212, y: 104 };
          const cuePt = hp ? { x: hp.x, y: hp.y - 6 } : enemyPoint(view.targetIndex);
          if (n === 'timing') {
            this.renderer.popup('PERFECT!', pt.x, pt.y, '#f4c542', true);
            this.renderer.sparkBurst(cuePt.x, cuePt.y, '#fff2b0', 8);
            this.renderer.ring(cuePt.x, cuePt.y, '#f4c542', 26, 0.38, 2);
          }
          if (n === 'good') {
            this.renderer.popup('GOOD!', pt.x, pt.y, '#7fd8f0');
            this.renderer.ring(cuePt.x, cuePt.y, '#7fd8f0', 20, 0.32, 1.8);
          }
          if (n === 'ok') this.renderer.popup('OK!', pt.x, pt.y, '#ffe08a');
          if (n === 'miss' && view.missKind) {
            const kind = view.missKind;
            const label = kind === 'early' ? 'EARLY!' : kind === 'late' ? 'LATE!' : kind === 'wrong' ? 'WRONG!' : kind === 'slow' ? 'TOO SLOW' : 'MISS';
            const color = kind === 'early' ? '#ffd479' : kind === 'late' ? '#ff9a6a' : '#ff7a7a';
            this.renderer.popup(label, pt.x, pt.y, color);
          }
        }
        if (n === 'counter' && view.phase === 'defend' && (view.defendResult === 'parry' || view.defendResult === 'dodge')) {
          this.audio.play(view.defendResult);
        }
      },
      onHit: (enemyIndex, damage, hitKind) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = enemyPositions(view.enemies.length);
        const slot = slots[Math.max(0, Math.min(slots.length - 1, enemyIndex))];
        if (hitKind === 'status') {
          this.renderer.flashEnemy(enemyIndex, 0.16);
          this.renderer.burst(slot.x, slot.y, '#b0f0a0', 6);
          this.renderer.popup(`-${damage}`, slot.x, slot.y - 20, '#b0f0a0');
          return;
        }
        const grade = view.hitGrade || (hitKind === 'counter' ? 'good' : 'ok');
        const color = grade === 'perfect' ? '#fff2b0' : hitKind === 'counter' ? '#7fd8f0' : grade === 'good' ? '#7fd8f0' : grade === 'miss' ? '#b8c0cc' : '#ffb45a';
        const count = grade === 'perfect' ? 26 : grade === 'good' ? 16 : grade === 'miss' ? 5 : 10;
        this.renderer.flashEnemy(enemyIndex, grade === 'perfect' ? 0.5 : grade === 'good' ? 0.32 : 0.24);
        this.renderer.burst(slot.x, slot.y, color, count);
        if (grade === 'perfect') {
          this.renderer.sparkBurst(slot.x, slot.y, '#fff2b0', 8);
          this.renderer.ring(slot.x, slot.y, '#fff2b0', 46, 0.5, 3);
          this.renderer.ring(slot.x, slot.y, '#f4c542', 30, 0.42, 2);
          this.renderer.flash('#fff2b0', 0.22, 0.32);
          this.renderer.popup('PERFECT HIT!', slot.x, slot.y - 36, '#fff2b0', true);
          this.renderer.emoteBro(view.activeBro, '★');
          this.renderer.emoteEnemy(enemyIndex, '>_<');
          this.perfectBanterCount += 1;
          if (this.perfectBanterCount === 1 || this.perfectBanterCount % 3 === 0) this.showBanter('perfect');
        } else if (grade === 'good') {
          this.renderer.ring(slot.x, slot.y, '#7fd8f0', 30, 0.4, 2.2);
          this.renderer.flash('#7fd8f0', 0.16, 0.16);
          this.renderer.popup('GOOD HIT!', slot.x, slot.y - 34, '#7fd8f0', true);
        } else if (grade === 'ok') {
          this.renderer.popup('OK HIT!', slot.x, slot.y - 32, '#ffe08a');
        }
        this.renderer.popup(`-${damage}`, slot.x, slot.y - 16, color, grade === 'perfect');
      },
      onEnrage: (enemyIndex, _name) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = enemyPositions(view.enemies.length);
        const slot = slots[Math.max(0, Math.min(slots.length - 1, enemyIndex))];
        this.renderer.kick(6);
        this.renderer.burst(slot.x, slot.y, '#ff7a5a', 18);
        this.renderer.popup('ENRAGED!', slot.x, slot.y - 32, '#ff8a6a');
        this.renderer.emoteEnemy(enemyIndex, '!!');
        this.audio.play('enrage');
        this.audio.setEnraged(true);
        const def = this.battle?.enemies[enemyIndex]?.def;
        if (def?.enragedLine) {
          this.bossQuote = `${def.name}: "${def.enragedLine}"`;
          this.bossQuoteTimer = 3.6;
        }
      },
      onHeroHit: (broId, damage) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = heroPositions();
        const idx = Math.max(0, view.bros.findIndex((b) => b.id === broId));
        const slot = slots[Math.max(0, Math.min(slots.length - 1, idx))];
        this.renderer.emoteBro(broId, '>_<');
        this.renderer.popup(`-${damage}`, slot.x, slot.y - 26, '#ff8a6a');
        const bro = view.bros.find((b) => b.id === broId);
        if (bro && !this.lowHpBanterShown && !bro.fainted && bro.hp > 0 && bro.hp / bro.maxHp <= 0.3) {
          this.lowHpBanterShown = true;
          this.showBanter('lowhp');
        }
      },
      onHeal: (targetIndex, amount, healerIndex) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = enemyPositions(view.enemies.length);
        const slot = slots[Math.max(0, Math.min(slots.length - 1, targetIndex))];
        this.renderer.burst(slot.x, slot.y, '#8ff0a0', 10);
        this.renderer.ring(slot.x, slot.y, '#8ff0a0', 26, 0.36, 2);
        this.renderer.popup(`+${amount}`, slot.x, slot.y - 24, '#8ff0a0', true);
        this.renderer.emoteEnemy(healerIndex, '★');
      },
      onBoom: (enemyIndex, hits) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = enemyPositions(view.enemies.length);
        const slot = slots[Math.max(0, Math.min(slots.length - 1, enemyIndex))];
        this.renderer.kick(7);
        this.renderer.flash('#ffb45a', 0.18, 0.2);
        this.renderer.burst(slot.x, slot.y, '#ff9a4a', 22);
        this.renderer.ring(slot.x, slot.y, '#ffb45a', 44, 0.48, 3);
        this.renderer.popup('BOOM!', slot.x, slot.y - 34, '#ffb45a', true);
        for (const hit of hits) {
          const hSlot = slots[Math.max(0, Math.min(slots.length - 1, hit.index))];
          this.renderer.flashEnemy(hit.index, 0.3);
          this.renderer.popup(`-${hit.damage}`, hSlot.x, hSlot.y - 16, '#ffb45a');
        }
      },
      onSteal: (amount) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = heroPositions();
        const idx = Math.max(0, view.bros.findIndex((b) => b.id === view.activeBro));
        const slot = slots[Math.max(0, Math.min(slots.length - 1, idx))];
        this.coins = Math.max(0, this.coins - amount);
        this.renderer.popup(`-${amount} coins`, slot.x, slot.y - 34, '#ffb45a');
        this.renderer.emoteBro(view.activeBro, '>_<');
      },
      onRecover: (amount) => {
        const view = this.battle?.view;
        this.coins += amount;
        if (!view) return;
        const slots = heroPositions();
        const idx = Math.max(0, view.bros.findIndex((b) => b.id === view.activeBro));
        const slot = slots[Math.max(0, Math.min(slots.length - 1, idx))];
        this.renderer.popup(`+${amount} coins`, slot.x, slot.y - 30, '#f4c542', true);
      },
      onLink: (enemyIndex, by) => {
        const view = this.battle?.view;
        if (!view) return;
        const slots = enemyPositions(view.enemies.length);
        const slot = slots[Math.max(0, Math.min(slots.length - 1, enemyIndex))];
        const heroes = heroPositions();
        this.renderer.linkFx(heroes.map((h) => [h.x, h.y - 6] as [number, number]), slot.x, slot.y);
        this.renderer.emoteBro(by, '★');
        this.audio.play('link');
        this.meta.bump('links');
      },
      onTwinUse: (moveId, uses, _rank) => {
        const prevUses = this.twinUses[moveId] ?? 0;
        const prevRank = twinRankForUses(prevUses);
        const total = Math.max(prevUses, uses);
        this.twinUses[moveId] = total;
        const newRank = twinRankForUses(total);
        if (newRank > prevRank) {
          const moveName = MOVE_BY_ID[moveId]?.name ?? moveId;
          this.showBanter('perfect', `${moveName} reached RANK ${RANK_LABEL[newRank]}!`);
          const view = this.battle?.view;
          if (view) {
            const slots = heroPositions();
            const idx = Math.max(0, view.bros.findIndex((b) => b.id === view.activeBro));
            const slot = slots[Math.max(0, Math.min(slots.length - 1, idx))];
            this.renderer.popup(`RANK ${RANK_LABEL[newRank]}!`, slot.x, slot.y - 30, '#f4c542', true);
            this.renderer.sparkBurst(slot.x, slot.y - 6, '#fff2b0', 10);
          }
          this.audio.play('select');
        }
      },
      onEnd: (res) => {
        this.battleWon = res.won;
        this.lastEnemyIds = res.enemyIds;
        if (res.won) this.audio.music(false);
        this.bros = this.battle!.bros.map((b) => ({ ...b }));
        this.items = { ...this.battle!.items };
        this.bp = this.battle!.bp;
        if (res.won) {
          let coins = 0;
          for (const enemyId of res.enemyIds) {
            const def = ENEMY_BY_ID[enemyId];
            if (!def) continue;
            if (!this.defeated.includes(enemyId)) this.defeated.push(enemyId);
            coins += Math.max(1, Math.round(def.xp / 12));
            this.meta.registerWin(enemyId);
            for (const q of QUESTS) {
              if (q.targetKind === 'enemy' && q.target === enemyId && this.meta.questProgress(q.id)) {
                coins += q.reward.coins;
                if (q.reward.badge) this.badges.add(q.reward.badge);
                if (q.reward.item) this.items[q.reward.item] = (this.items[q.reward.item] ?? 0) + 1;
                this.ui.dialogue(`QUEST COMPLETE - ${q.title}`, 5);
              }
            }
          }
          this.coins += coins + (this.badges.bonus().loot ?? 0);
          this.runScore += 100 + res.xp;
          this.syncPowers();
          this.checkAchievements();
        }
        this.save();
      }
    }, {
      badgeBonus: this.badges.bonus(),
      powers: this.world.powers,
      areaId: battleArea,
      timingAssist: this.settings.timingAssist,
      difficulty: this.settings.difficulty,
      preemptive: preemptiveKind,
      twinUses: this.twinUses
    });
    this.tutorial.dismiss();
    this.tutorialTimer = 0;
    if (tutorialEligible) this.tutorial.start();
    this.bossQuote = '';
    this.bossQuoteTimer = 0;
    if (base.boss && base.dialogue) {
      this.bossQuote = `${base.name}: "${base.dialogue}"`;
      this.bossQuoteTimer = 4.2;
      this.renderer.emoteEnemy(0, '!!');
      this.renderer.emoteBro(this.battle.active, '!');
    } else {
      this.showBanter('start');
      this.renderer.emoteBro(this.battle.active, '!');
      const partnerId = this.battle.active === 'nib' ? 'tock' : 'nib';
      this.renderer.emoteBro(partnerId, '?');
    }
    this.ui.tutorialGate = this.tutorial.gate;
    this.ui.setTutorialTip(null);
    this.ui.showBattle();
    this.ui.updateBattle(this.battle.view);
  }

  private afterBattle() {
    if (!this.battle) return;
    this.clearTutorial();
    this.audio.setEnraged(false);
    if (this.runKind !== 'none') {
      if (this.battleWon) {
        this.runFloor++;
        if (this.runKind === 'endless') this.meta.bump('endless', 1);
        this.checkAchievements();
        this.battle = null;
        this.nextRunBattle();
      } else {
        this.battle = null;
        this.finishRun(false);
      }
      return;
    }
    const areaBoss = AREA_BY_ID[this.areaId]?.boss;
    const brokeSeal = this.battleWon && !!areaBoss && this.lastEnemyIds.includes(areaBoss);
    if (brokeSeal && areaBoss) this.world.enemies = this.world.enemies.filter((e) => e.kind !== areaBoss);
    if (this.battleWon && isFinalVictory(this.lastEnemyIds)) {
      const stats = this.meta.data.stats;
      const ending = {
        level: Math.max(...this.bros.map((b) => b.level)),
        wins: stats.wins ?? 0,
        bosses: stats.bosses ?? 0,
        links: stats.links ?? 0,
        cogs: this.meta.data.collected.cogs?.length ?? 0,
        difficulty: this.settings.difficulty
      };
      this.battle = null;
      this.mode = 'menu';
      this.ui.showEnding(ending);
      this.touch.hide();
      this.audio.setTheme('ending');
      this.audio.music(true);
      return;
    }
    if (!this.battleWon) {
      this.bros.forEach((b) => { b.hp = b.fainted ? Math.max(1, Math.floor(b.maxHp / 2)) : b.maxHp; b.fainted = false; });
      this.world.load(this.areaId);
      this.warmAround(this.areaId);
      this.world.startGrace(1.2);
    } else {
      this.world.clearDefeatedEnemy();
      this.world.startGrace(1.6);
    }
    this.battle = null;
    this.mode = 'world';
    this.ui.hideBattle();
    this.ui.showWorld();
    this.touch.show();
    this.audio.setTheme(this.areaId);
    this.audio.music(true);
    if (brokeSeal) {
      this.audio.play('victory');
      this.ui.dialogue('The seal on the way ahead is broken!', 4);
    }
    this.save();
  }

  private togglePause() {
    if (this.mode === 'world' || this.mode === 'battle' || this.mode === 'minigame') {
      this.pausedFrom = this.mode;
      this.mode = 'paused';
      this.touch.hide();
      this.ui.pause();
      this.audio.music(false);
    } else if (this.mode === 'paused') this.resume();
  }

  private pausedFrom: Mode = 'world';
  private sceneTheme(): string {
    if (this.mode === 'battle' && this.battle) {
      const enemy = ENEMY_BY_ID[this.battle.view.enemyId];
      return enemy?.boss ? (enemy.id === 'nightemperor' ? 'final' : 'boss') : 'battle';
    }
    if (this.mode === 'minigame') return 'minigame';
    return this.areaId;
  }

  private resume() {
    this.mode = this.pausedFrom;
    this.ui.hideScreen();
    if (this.mode === 'world') { this.ui.showWorld(); this.touch.show(); }
    else if (this.mode === 'battle' && this.battle) { this.ui.showBattle(); }
    else if (this.mode === 'minigame') { this.ui.showMinigame(MINIGAME_BY_ID[this.minigame.def?.id ?? 'coinrush'].name); }
    this.audio.setTheme(this.sceneTheme());
    this.audio.music(true);
  }

  private toMenu() {
    this.save();
    this.clearTutorial();
    this.mode = 'menu';
    this.battle = null;
    this.touch.hide();
    this.audio.setTheme('menu');
    this.audio.music(true);
    this.ui.hideBattle();
    this.ui.hideMinigame();
    this.ui.hideWorld();
    this.ui.main(this.hasSave());
  }

  readonly stepper = new FixedStepper(1 / 60);
  readonly quality = new QualityGovernor('auto');
  /** Interpolation factor between the last two simulation states. */
  alpha = 1;
  private frameInput = this.input.frame();

  private loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const frameMs = now - this.last;
    this.last = now;
    if (this.quality.sample(frameMs, frameMs / 1000)) this.renderer.setScale(this.quality.level);
    this.frameInput = this.input.frame(this.frameInput);
    this.alpha = this.stepper.advance(frameMs / 1000, (dt, first) => this.step(dt, first));
    this.render(frameMs / 1000);
  }

  /** One fixed simulation step. Button edges are only read on the first step of a frame. */
  step(dt: number, first = true) {
    const input = this.frameInput;
    this.time += dt;
    if (this.runTimer > 0 && this.mode !== 'menu' && this.mode !== 'paused') {
      this.runTimer = Math.max(0, this.runTimer - dt);
      if (this.runTimer <= 0) { this.ui.dialogue('TIME UP!', 4); this.finishRun(false); }
    }

    if (this.mode === 'world') {
      this.world.snapshot();
      this.world.update(dt, input);
    } else if (this.mode === 'battle' && this.battle) {
      if (first) {
        if (input.a && !this.prevA) this.battle.pressButton('a');
        if (!input.a && this.prevA) this.battle.releaseButton('a');
        if (input.b && !this.prevB) this.battle.pressButton('b');
        if (!input.b && this.prevB) this.battle.releaseButton('b');
      }
      this.battle.update(dt);
      this.syncTutorial(dt);
      this.maybeLowHpBanter();
      this.updateBattleTip(dt);
      if (first) this.adaptMusic();
    } else if (this.mode === 'minigame') {
      if (this.ui.tutorialGate !== null || this.tutorial.active) this.clearTutorial();
      if (first) {
        if (input.a && !this.prevA) this.minigame.press(true);
        else if (input.b && !this.prevB) this.minigame.press(false);
      }
      this.minigame.update(dt);
      if (this.minigame.phase === 'result') {
        this.miniResultTimer += dt;
        if (this.miniResultTimer > 2.4) {
          this.miniResultTimer = 0;
          this.minigame.cancel();
          this.mode = 'world';
          this.ui.hideMinigame();
          this.ui.showWorld();
          this.audio.setTheme(this.areaId);
        }
      }
    }
    if (first) { this.prevA = input.a; this.prevB = input.b; }
    this.ui.update(dt);
    this.renderer.update(dt);
  }

  private render(frameDt: number) {
    this.audio.update(frameDt);
    if (this.mode === 'world') {
      this.ui.setCoins(this.coins);
      this.ui.updateWorld(this.world, this.bros, this.items, this.runTimer);
      const restore = this.world.interpolate(this.alpha);
      this.renderer.renderWorld(this.world, this.time);
      restore();
    } else if (this.mode === 'battle' && this.battle) {
      this.ui.updateBattle(this.battle.view);
      this.renderer.renderBattle(this.battle.view, this.time);
    } else if (this.mode === 'minigame') {
      this.ui.updateMinigame(this.minigame.view);
      this.renderer.renderMinigame(this.minigame.view, this.time);
    } else this.renderer.renderWorld(this.world, this.time);
  }

  /** Pause and silence everything when the app goes to the background. */
  private onVisibility() {
    if (document.hidden) {
      if (this.mode === 'world' || this.mode === 'battle' || this.mode === 'minigame') this.togglePause();
      this.input.clear();
      this.audio.suspend();
    } else {
      this.last = performance.now();
      this.stepper.reset();
      this.audio.resumeContext();
    }
  }

  /** Debug helpers for the automated smoke test. */
  debugStartBattle(kind = 'grubbo', extras: string[] = []) {
    this.startBattle(kind, false, undefined, 'none', [kind, ...extras]);
  }
  debugWinBattle() {
    if (!this.battle) return;
    for (const e of this.battle.enemies) e.hp = 0;
  }
}
