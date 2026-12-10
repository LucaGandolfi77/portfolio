import { AudioSystem } from '../audio/AudioSystem';
import { ENEMY_BY_ID, enemyForStage, type AIProfile } from '../data/enemies';
import { FIGHTERS, FIGHTER_BY_ID } from '../data/fighters';
import { STAGE_BY_ID, STAGES, type StageDef } from '../data/stages';
import { STORY_ENDINGS } from '../data/story/dialogue';
import { Assist } from '../entities/Assist';
import { Fighter } from '../entities/Fighter';
import { Projectile } from '../entities/Projectile';
import { StageItem } from '../entities/StageItem';
import { FIGHTER_H, VIEW_W } from './constants';
import { emptyInput } from './types';
import { InputManager } from '../input/InputManager';
import { assetLoader, type ItemSpriteKind } from '../render/AssetLoader';
import { Renderer } from '../render/Renderer';
import { AISystem } from '../systems/AISystem';
import { CombatSystem } from '../systems/CombatSystem';
import { DialogueSystem } from '../systems/DialogueSystem';
import { Progression } from '../systems/Progression';
import { RoundSystem } from '../systems/RoundSystem';
import { StorySystem } from '../systems/StorySystem';
import { DialogueUI } from '../ui/DialogueUI';
import { TouchControls } from '../ui/TouchControls';
import { UI } from '../ui/UI';

export class Game {
  readonly progression = new Progression();
  readonly input = new InputManager();
  readonly renderer: Renderer;
  readonly audio = new AudioSystem();
  readonly combat = new CombatSystem();
  readonly round = new RoundSystem();
  readonly ai = new AISystem({ difficulty: 1 });
  readonly story: StorySystem;
  readonly dialogue = new DialogueSystem();
  readonly ui: UI;
  readonly dialogueUI: DialogueUI;
  readonly touch: TouchControls;

  player: Fighter | null = null;
  enemy: Fighter | null = null;
  projectiles: Projectile[] = [];
  assists: Assist[] = [];
  items: StageItem[] = [];
  private itemTimer = 5;
  private smashBallTimer = 11;
  private itemSeq = 0;
  mode: 'menu' | 'fight' | 'result' | 'dialogue' | 'ending' = 'menu';
  paused = false;
  arcadeSeed = 0;
  arcadeMode = true;
  storyActive = false;
  currentStage: StageDef = STAGES[0];
  currentEnemy: AIProfile = ENEMY_BY_ID.grunt;
  private teamMain = 'rubber';
  private teamAssists: [string, string] = ['blade', 'storm'];
  private time = 0;
  private accumulator = 0;
  private lastTime = performance.now();

  constructor(app: HTMLElement, canvas: HTMLCanvasElement) {
    this.progression.load();
    assetLoader.preloadAll(FIGHTERS.map((f) => f.id), STAGES.map((s) => s.id));
    this.story = new StorySystem(this.progression);
    this.story.syncFromSave();
    this.renderer = new Renderer(canvas);
    this.audio.setVolumes(this.progression.data.musicVolume, this.progression.data.sfxVolume, false);

    this.ui = new UI(app, {
      onStory: () => this.startStory(),
      onArcade: () => { this.arcadeMode = true; this.arcadeSeed = 0; this.storyActive = false; this.ui.select(this.progression); },
      onQuick: () => { this.arcadeMode = false; this.storyActive = false; this.ui.select(this.progression); },
      onTeam: (main, assists) => { this.teamMain = main; this.teamAssists = assists; this.prepareFight(); },
      onFight: () => this.startFight(),
      onNext: () => this.nextBattle(),
      onResume: () => this.resume(),
      onMenu: () => this.toMenu(),
      onSetting: (key, value) => this.setting(key, value)
    });
    this.dialogueUI = new DialogueUI(app, {
      onChoice: (i) => this.onDialogueChoice(i),
      onAdvance: () => this.audio.play('menu')
    });
    this.ui.bindSettings(this.progression);
    this.touch = new TouchControls(app, this.input);
    this.touch.onPause = () => this.togglePause();
    this.input.onPause = () => this.togglePause();

    this.ui.main(this.progression);
    requestAnimationFrame(() => this.loop());
  }

  private setting(key: string, value: string | number | boolean) {
    if (key === 'music') {
      this.progression.data.musicVolume = Number(value);
      this.audio.setVolumes(Number(value), this.progression.data.sfxVolume, false);
    } else if (key === 'sfx') {
      this.progression.data.sfxVolume = Number(value);
      this.audio.setVolumes(this.progression.data.musicVolume, Number(value), false);
    } else if (key === 'quality') {
      this.progression.data.quality = value as 'low' | 'medium' | 'high';
    }
    this.progression.save();
  }

  private opponentFor(seed: number) {
    const pool = FIGHTERS.filter((f) => this.progression.isUnlocked(f.id) && f.id !== this.teamMain);
    const list = pool.length ? pool : FIGHTERS.filter((f) => this.progression.isUnlocked(f.id));
    return list[seed % list.length] ?? FIGHTERS[0];
  }

  private startStory() {
    this.story.syncFromSave();
    if (this.story.finished) this.story.newGame();
    this.storyActive = true;
    this.arcadeMode = false;
    this.showDialogue(this.story.introNode());
  }

  private showDialogue(id: string) {
    if (!this.dialogue.start(id)) { this.toMenu(); return; }
    this.dialogueUI.show(this.dialogue.node!);
    this.mode = 'dialogue';
    this.paused = false;
    this.touch.hide();
    this.ui.hide();
    this.ui.hideHud();
    this.audio.stopMusic();
  }

  private onDialogueChoice(index: number) {
    const choice = this.dialogue.choice(index);
    if (!choice) return;
    this.audio.play('select');
    const effects = choice.effects ?? {};
    const result = this.story.apply(effects);
    this.progression.save();

    if (result.ending) { this.dialogueUI.hide(); this.showEnding(result.ending); return; }
    if (effects.startBattle || effects.retry) {
      this.dialogueUI.hide();
      this.storyActive = true;
      this.startFight();
      return;
    }
    if (result.nextChapter) { this.showDialogue(this.story.introNode()); return; }
    if (choice.next) { this.showDialogue(choice.next); return; }
    this.dialogueUI.hide();
    this.toMenu();
  }

  private showEnding(id: string) {
    this.progression.recordEnding(id);
    const e = STORY_ENDINGS[id] ?? STORY_ENDINGS.legend;
    this.dialogueUI.show({
      speaker: 'THE END', portrait: 'gold',
      text: `${e.title}\n\n${e.text}`,
      choices: [{ text: 'RETURN TO MENU' }]
    });
    this.mode = 'ending';
    this.ui.main(this.progression);
    this.rootHidden();
  }

  private rootHidden() {
    // keep the dialogue above the menu while the ending is displayed
    this.dialogueUI.root.style.zIndex = '40';
  }

  private prepareFight() {
    this.audio.ensure();
    if (this.arcadeMode) {
      const foe = this.opponentFor(this.arcadeSeed);
      const stage = STAGES[this.arcadeSeed % STAGES.length];
      this.ui.arcade(this.arcadeSeed, this.progression, foe.name, stage.name);
    } else this.startFight();
  }

  private startFight() {
    this.audio.ensure();
    const chapter = this.storyActive ? this.story.chapter : null;
    const foe = chapter ? FIGHTER_BY_ID[chapter.fighterId] ?? FIGHTERS[0] : this.opponentFor(this.arcadeSeed);
    const profile = chapter ? ENEMY_BY_ID[chapter.enemyType] ?? ENEMY_BY_ID.grunt : enemyForStage(this.arcadeSeed);
    const baseStage = chapter ? STAGE_BY_ID[chapter.stageId] ?? STAGES[0] : STAGES[this.arcadeSeed % STAGES.length];
    // Clone platforms & animate the highest platform gently (Smash Brawl style!)
    const dynamicPlatforms = baseStage.platforms.map((pl, idx) => ({
      ...pl,
      baseX: pl.x,
      moveAmp: idx === baseStage.platforms.length - 1 ? 26 : 0,
      moveSpeed: 0.95,
      dx: 0
    }));
    const stage: StageDef = { ...baseStage, platforms: dynamicPlatforms };
    this.currentStage = stage;
    this.currentEnemy = profile;

    const foeAssists = FIGHTERS.filter((f) => f.id !== foe.id && this.progression.isUnlocked(f.id)).slice(0, 2).map((f) => f.id) as [string, string];
    this.player = new Fighter(FIGHTER_BY_ID[this.teamMain], 'player', 'player', 130, 1, this.teamAssists, stage.platforms);
    this.enemy = new Fighter(foe, 'enemy', 'enemy', 350, -1, foeAssists, stage.platforms);
    this.enemy.damageScale = profile.damageScale;
    this.enemy.defenseBonus = profile.defenseBonus;
    this.enemy.knockbackResist = profile.knockbackResist;
    this.enemy.speedScale = profile.speedScale;
    this.enemy.isBoss = !!profile.boss;

    this.projectiles = [];
    this.assists = [];
    this.items = [];
    this.renderer.vfx.reset();
    this.itemTimer = 5;
    this.smashBallTimer = 11;
    this.round.reset();
    this.combat.reset();
    this.ai.reset();
    this.ai.configure(profile);
    this.input.clear();
    this.ui.hide();
    this.ui.showHudNames(this.player, this.enemy, `${foe.name} · ${profile.name}`);
    this.ui.showVsSplash(this.player, this.enemy, stage.name);
    this.touch.show();
    this.audio.startMusic();
    this.mode = 'fight';
    this.paused = false;
    this.ui.banner(`ROUND 1`);
  }

  private nextBattle() {
    this.arcadeSeed++;
    if (this.arcadeSeed >= 8) { this.ui.clear(this.progression); this.mode = 'menu'; return; }
    this.prepareFight();
  }

  private finishMatch(won: boolean) {
    this.touch.hide();
    this.ui.hideHud();
    this.audio.stopMusic();
    this.audio.play(won ? 'win' : 'lose');
    if (this.storyActive) {
      this.showDialogue(won ? this.story.winNode() : this.story.loseNode());
      return;
    }
    this.mode = 'result';
    if (this.arcadeMode) this.progression.recordMatch(won, this.arcadeSeed);
    this.ui.result(won, this.arcadeSeed, this.arcadeSeed >= 7 && won);
  }

  private toMenu() {
    this.mode = 'menu';
    this.paused = false;
    this.storyActive = false;
    this.player = this.enemy = null;
    this.projectiles = [];
    this.assists = [];
    this.items = [];
    this.audio.stopMusic();
    this.touch.hide();
    this.dialogueUI.hide();
    this.dialogueUI.root.style.zIndex = '';
    this.ui.hideHud();
    this.ui.main(this.progression);
  }

  private togglePause() {
    if (this.mode !== 'fight') return;
    this.paused = !this.paused;
    if (this.paused) { this.touch.hide(); this.audio.stopMusic(); this.ui.pause('none'); }
    else this.resume();
  }

  private resume() {
    this.paused = false;
    this.ui.hide();
    this.touch.show();
    this.audio.startMusic();
  }

  private spawnAssist(f: Fighter, slot: number) {
    const id = f.assists[slot];
    const def = FIGHTER_BY_ID[id];
    if (!def) return;
    const x = f.centerX - f.facing * 48;
    this.assists.push(new Assist(def, f.team, x, 190, f.facing, 8 + def.stats.power));
    this.renderer.vfx.addPortal(x, 190, def.colors.accent);
    this.renderer.burst(x, 190, def.colors.accent, 10);
    this.audio.play('assist');
  }

  private step(dt: number) {
    if (this.mode !== 'fight' || this.paused || !this.player || !this.enemy) return;
    const p = this.player, e = this.enemy;
    const pin = this.round.fighting ? this.input.frame() : emptyInput();
    const ein = this.round.fighting ? this.ai.decide(dt, e, p) : emptyInput();

    // Animate moving platforms smoothly
    for (const pl of this.currentStage.platforms) {
      if (pl.moveAmp && pl.baseX !== undefined) {
        const nextX = pl.baseX + Math.sin(this.time * (pl.moveSpeed ?? 0.9)) * pl.moveAmp;
        pl.dx = nextX - pl.x;
        pl.x = nextX;
      } else {
        pl.dx = 0;
      }
    }

    if (!this.combat.frozen) {
      p.update(dt, pin);
      e.update(dt, ein);
    }
    for (const f of [p, e]) {
      if (f.justLanded) {
        f.justLanded = false;
        this.renderer.dustPuff(f.centerX, f.y + FIGHTER_H, 6, this.currentStage.accent);
      }
      if (f.justDoubleJumped) {
        f.justDoubleJumped = false;
        this.renderer.ringPuff(f.centerX, f.y + FIGHTER_H);
        this.renderer.vfx.addAfterimage(f.def.id, f.centerX, f.centerY, f.facing, 'jump', 0, '#7fe4ff', undefined, false);
        this.audio.play('menu');
      }
      if (f.hitbox && f.attack && !f.justSlashed) {
        f.justSlashed = true;
        this.renderer.vfx.addSlash(f.centerX, f.centerY - 2, f.facing, f.attack.kind, f.def);
      }
      // Afterimages during dodge or Final Smash aura!
      f.afterimageTimer -= dt;
      if ((f.state === 'dodge' || f.hasFinalSmash || f.finalSmashTimer > 0) && f.afterimageTimer <= 0 && f.state !== 'ko') {
        f.afterimageTimer = f.state === 'dodge' ? 0.045 : 0.09;
        const tint = f.hasFinalSmash ? '#ffe066' : f.def.colors.accent;
        this.renderer.vfx.addAfterimage(f.def.id, f.centerX, f.y + FIGHTER_H - 20, f.facing, f.state, Math.floor(f.walkPhase) % 4, tint, f.attack?.kind, f.onGround);
      }
      if (f.pendingFinalSmash) {
        f.pendingFinalSmash = false;
        this.ui.showFinalSmashCutIn(f);
        this.renderer.vfx.triggerFinalSmash(f.def, f.centerX, f.centerY, f.facing);
        this.audio.play('special');
        this.renderer.addShake(13);
        this.renderer.burst(f.centerX, f.centerY, f.def.colors.accent, 30);
      }
      if (f.justKO) {
        f.justKO = false;
        this.renderer.vfx.triggerKO(f.centerX, f.centerY, f.def.colors.accent, f.def.id, f.starKO);
        this.renderer.addShake(12);
        this.renderer.burst(f.centerX, f.centerY, '#ffe066', 28);
      }
    }
    // Winner celebrates with animated Blender Victory pose during K.O. phase!
    if (this.round.phase === 'ko' && this.round.lastWinner) {
      const champ = this.round.lastWinner === 'player' ? p : e;
      if (champ.alive && champ.onGround && !champ.attack) champ.state = 'victory';
    }
    if (p.pendingAssist !== null) { this.spawnAssist(p, p.pendingAssist); p.pendingAssist = null; }
    if (e.pendingAssist !== null) { this.spawnAssist(e, e.pendingAssist); e.pendingAssist = null; }

    // Smash Brawl Item & Smash Ball spawning
    this.itemTimer -= dt;
    this.smashBallTimer -= dt;
    if (this.smashBallTimer <= 0) {
      this.smashBallTimer = 16;
      const ballActive = this.items.some((i) => i.kind === 'smash_ball');
      if (!ballActive && !p.hasFinalSmash && !e.hasFinalSmash) {
        this.items.push(new StageItem(`sb-${++this.itemSeq}`, 'smash_ball', VIEW_W / 2, 92));
      }
    }
    if (this.itemTimer <= 0) {
      this.itemTimer = 8.5;
      if (this.items.length < 3) {
        const pool: ItemSpriteKind[] = ['crate', 'crate', 'bomb', 'heart', 'energy'];
        const kind = pool[this.itemSeq % pool.length];
        const ix = 70 + Math.random() * (VIEW_W - 140);
        this.items.push(new StageItem(`it-${++this.itemSeq}`, kind, ix, 40));
      }
    }

    if (e.isBoss && !e.phase2 && e.hp > 0 && e.hp <= 50) {
      e.phase2 = true;
      e.damageScale *= 1.3;
      e.speedScale *= 1.2;
      e.defenseBonus += 1;
      this.ui.banner('BOSS · PHASE 2');
      this.audio.play('special');
      this.renderer.addShake(8);
    }

    this.combat.spawnProjectiles([p, e], this.projectiles);
    const combatCb = {
      onSound: (n: string) => this.audio.play(n),
      onShake: (a: number) => this.renderer.addShake(a),
      onHit: (ev: { target: string; damage: number; x: number; y: number; heavy: boolean; blocked?: boolean; shieldBreak?: boolean }) => {
        this.renderer.burst(ev.x, ev.y, ev.blocked ? '#7fe4ff' : ev.heavy ? '#f4c542' : '#ffffff', ev.heavy ? 14 : 7);
        this.renderer.vfx.addDamagePopup(ev.x, ev.y, ev.damage, ev.heavy, ev.blocked);
        this.ui.triggerHudHit(ev.target === 'player' ? 'player' : 'enemy');
        if (ev.shieldBreak) {
          this.ui.banner('SHIELD BREAK!');
          this.renderer.vfx.addTextPopup(ev.x, ev.y - 10, 'SHIELD BREAK!', '#ff5c7a');
          this.renderer.vfx.triggerCritical(ev.x, ev.y, '#ff5c7a', 0.25);
          this.renderer.burst(ev.x, ev.y, '#7fe4ff', 22);
        } else if (ev.heavy && !ev.blocked) {
          this.renderer.vfx.triggerCritical(ev.x, ev.y, '#ffe066', 0.14);
        }
      },
      onBanner: (t: string) => this.ui.banner(t),
      onBurst: (x: number, y: number, c: string, n?: number) => this.renderer.burst(x, y, c, n)
    };
    this.combat.update(dt, [p, e], this.projectiles, this.assists, combatCb);
    this.combat.resolveItems(dt, this.items, [p, e], this.currentStage.platforms, combatCb);
    this.projectiles = this.projectiles.filter((x) => !x.dead);
    this.assists = this.assists.filter((x) => !x.dead);
    this.items = this.items.filter((x) => !x.dead);

    const ev = this.round.update(dt, p, e);
    if (ev?.banner) this.ui.banner(ev.banner);
    if (ev?.sound && ev.type !== 'fight') this.audio.play(ev.sound);
    if (ev?.type === 'roundEnd') {
      p.reset(130, 1);
      e.reset(350, -1);
      this.projectiles = [];
      this.assists = [];
      this.items = [];
      this.renderer.vfx.reset();
      this.combat.reset();
      this.ai.reset();
      this.input.clear();
    }
    if (ev?.type === 'matchEnd') this.finishMatch(ev.winner === 'player');
    this.audio.update(dt);
  }

  private loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.time += dt;
    this.accumulator += dt;
    while (this.accumulator >= 1 / 60) {
      this.step(1 / 60);
      this.accumulator -= 1 / 60;
    }
    if (this.mode === 'dialogue' || this.mode === 'ending') this.dialogueUI.update(dt);
    this.renderer.update(dt);
    this.renderer.render({
      stage: this.currentStage,
      fighters: this.player && this.enemy ? [this.player, this.enemy] : [],
      assists: this.assists,
      projectiles: this.projectiles,
      items: this.items,
      time: this.time
    });
    if (this.mode === 'fight' && !this.paused && this.player && this.enemy) this.ui.updateHud(this.player, this.enemy, this.round, dt);
  }

  /** Debug helpers used by the automated browser smoke test. */
  debugForceKO(team: 'player' | 'enemy') {
    const target = team === 'player' ? this.player : this.enemy;
    if (target) { target.hp = 0; target.state = 'ko'; }
  }
}
