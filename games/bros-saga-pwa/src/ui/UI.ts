import { BRO_BY_ID } from '../data/bros';
import { AREAS, AREA_BY_ID } from '../data/areas';
import { ENEMIES, TRAIT_INFO } from '../data/enemies';
import { ITEM_BY_ID, SHOP_ITEMS } from '../data/items';
import type { BattleView } from '../systems/BattleSystem';
import type { Overworld } from '../systems/Overworld';
import type { BroState, CueButton } from '../game/types';
import { MINIGAMES } from '../data/minigames';
import { BADGES, BADGE_BY_ID } from '../data/badges';
import type { BadgeSystem } from '../systems/BadgeSystem';
import type { MinigameView } from '../game/types';
import { CHALLENGE_MODES } from '../data/challenges';
import { QUESTS } from '../data/quests';
import { ACHIEVEMENTS } from '../data/achievements';
import type { MetaSystem } from '../systems/MetaSystem';
import { COLLECTIONS } from '../data/collections';
import { titleArt } from '../render/Art';
import { broSprite } from '../render/Sprites';

const COLLECTION_LABELS = COLLECTIONS.map((c) => ({ id: c.id, name: c.name, total: c.entries.length }));

const MUSIC_TRACKS = [
  { id: 'menu', label: 'Twinspark Saga Title', group: 'TITLE' },
  ...AREAS.map((a) => ({ id: a.id, label: a.name, group: 'AREA' })),
  { id: 'battle', label: 'Battle', group: 'BATTLE' },
  { id: 'boss', label: 'Boss', group: 'BATTLE' },
  { id: 'final', label: 'Final Boss', group: 'BATTLE' },
  { id: 'minigame', label: 'Minigame', group: 'ARCADE' },
  { id: 'ending', label: 'Ending', group: 'STORY' }
];

export interface EndingStats { level: number; wins: number; bosses: number; links: number; cogs: number; difficulty: 'relaxed' | 'normal' | 'hard' }

export interface UISettings {
  difficulty: 'relaxed' | 'normal' | 'hard';
  timingAssist: boolean;
  haptics: boolean;
  musicVolume: number;
  sfxVolume: number;
  language: 'it' | 'en';
  buttonScale: number;
  leftHanded: boolean;
  quality: 'auto' | 'high' | 'low';
  reducedMotion: boolean;
}

export interface UICallbacks {
  onNew: () => void;
  onContinue: () => void;
  onChallenge: (id: string) => void;
  onNgPlus: () => void;
  onEndless: () => void;
  onBossRush: () => void;
  onDaily: () => void;
  onCollections: () => void;
  onBestiary: () => void;
  onAchievements: () => void;
  onQuestLog: () => void;
  onIntroDone: () => void;
  onCommand: (id: string) => void;
  onPress: (button: CueButton) => void;
  onRelease: (button: CueButton) => void;
  onTarget: () => void;
  onTargetSelect: (index: number) => void;
  onSwapActive: () => void;
  onHaptics: (on: boolean) => void;
  onTimingAssist: (on: boolean) => void;
  getSettings: () => UISettings;
  onSetting: (key: keyof UISettings, value: string | number | boolean) => void;
  onLevelStat: (stat: 'power' | 'defense' | 'speed') => void;
  onMinigame: (id: string) => void;
  onMinigamePress: (useA: boolean) => void;
  onBadges: () => void;
  onBadgeToggle: (id: string) => void;
  onBuyBadge: (id: string) => void;
  onBuyItem: (id: string) => void;
  onShopBack: () => void;
  onBattleContinue: () => void;
  onPause: () => void;
  onResume: () => void;
  onMenu: () => void;
  onVolume: (kind: 'music' | 'sfx', v: number) => void;
  onSoundPreview: (theme: string) => void;
  onSettingsBack: (fromPause: boolean) => void;
}

/** DOM writes only when the value changed: avoids style/layout work every frame. */
const lastValues = new WeakMap<object, string>();
function setText(el: Element, v: string) { if (lastValues.get(el) !== v) { lastValues.set(el, v); el.textContent = v; } }
function setHtml(el: Element, v: string): boolean {
  if (lastValues.get(el) === '<' + v) return false;
  lastValues.set(el, '<' + v); el.innerHTML = v; return true;
}
function setWidth(el: HTMLElement, v: string) { if (lastValues.get(el) !== v) { lastValues.set(el, v); el.style.width = v; } }

export class UI {
  readonly root: HTMLElement;
  readonly hud: HTMLElement;
  readonly dialogueBox: HTMLElement;
  readonly battle: HTMLElement;
  current = 'none';
  private cmdSignature = '';
  private enemyName!: HTMLElement;
  private enemyList!: HTMLElement;
  private broPanels!: HTMLElement;
  private battleMsg!: HTMLElement;
  private battleLine!: HTMLElement;
  private tutorialTip!: HTMLElement;
  /** When set, only this command stays enabled (guided tutorial). */
  tutorialGate: string | null = null;
  private cmdGrid!: HTMLElement;
  private pressHint!: HTMLElement;
  private pressB!: HTMLElement;
  private timingBar!: HTMLElement;
  private timingWindow!: HTMLElement;
  private timingPerfect!: HTMLElement;
  private timingCursor!: HTMLElement;
  private bpLine!: HTMLElement;
  private sparkLine!: HTMLElement;
  private sparkFill!: HTMLElement;
  private targetBtn!: HTMLButtonElement;
  private swapBtn!: HTMLButtonElement;
  private areaName!: HTMLElement;
  private leaderName!: HTMLElement;
  private hpNib!: HTMLElement;
  private hpTock!: HTMLElement;
  private itemsLine!: HTMLElement;
  private dialogueTimer = 0;
  readonly miniHud: HTMLElement;
  private miniScore!: HTMLElement;
  private miniTime!: HTMLElement;
  private miniMsg!: HTMLElement;
  private portrait!: HTMLCanvasElement;

  constructor(container: HTMLElement, private cb: UICallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'screen hidden';
    container.appendChild(this.root);

    this.hud = document.createElement('div');
    this.hud.className = 'hud hidden';
    this.hud.innerHTML = `
      <div class="hud-top">
        <div><b id="ui-area">SUNFIELD PLAINS</b><span id="ui-leader">Leader: NIB</span><br><span id="ui-items">Items: 0</span></div>
        <div class="side"><span id="ui-hp-nib">NIB 44/44</span><div class="hp-mini"><i id="ui-fill-nib"></i></div>
        <span id="ui-hp-tock">TOCK 38/38</span><div class="hp-mini tock"><i id="ui-fill-tock"></i></div></div>
      </div>`;
    container.appendChild(this.hud);
    this.areaName = this.hud.querySelector('#ui-area')!;
    this.leaderName = this.hud.querySelector('#ui-leader')!;
    this.itemsLine = this.hud.querySelector('#ui-items')!;
    this.hpNib = this.hud.querySelector('#ui-hp-nib')!;
    this.hpTock = this.hud.querySelector('#ui-hp-tock')!;

    this.dialogueBox = document.createElement('div');
    this.dialogueBox.className = 'dialogue-box hidden';
    this.dialogueBox.innerHTML = '<b>TWINSPARK</b><span id="ui-dialogue-text"></span>';
    container.appendChild(this.dialogueBox);

    this.battle = document.createElement('div');
    this.battle.className = 'battle-hud hidden';
    this.battle.innerHTML = `
      <canvas class="battle-portrait" id="ui-portrait" width="20" height="28"></canvas>
      <button class="battle-menu" data-battle="menu">MENU</button>
      <div class="enemy-panel"><b id="ui-enemy-name">ENEMY</b>
        <div class="enemy-list" id="ui-enemy-list"></div></div>
      <div class="bro-panels" id="ui-bro-panels"></div>
      <div class="battle-msg" id="ui-battle-msg"></div>
      <div class="tutorial-tip hidden" id="ui-tutorial"></div>
      <div class="battle-panel">
        <div class="battle-topline">
          <div class="msg" id="ui-battle-line"></div>
          <button class="mini-btn" id="ui-target-btn" type="button">TARGET</button>
          <button class="mini-btn" id="ui-swap-btn" type="button">SWAP</button>
        </div>
        <div class="cmd-grid" id="ui-cmds"></div>
        <div class="timing-bar hidden" id="ui-timing-bar">
          <div class="timing-window" id="ui-timing-window"></div>
          <div class="timing-perfect" id="ui-timing-perfect"></div>
          <div class="timing-cursor" id="ui-timing-cursor"></div>
        </div>
        <div class="cue-row">
          <button class="press-hint hidden" id="ui-press" type="button">A</button>
          <button class="press-hint press-hint--b hidden" id="ui-press-b" type="button">B</button>
        </div>
        <div class="bp-line"><span id="ui-bp">LINK 3/10</span><span id="ui-spark">SPARK 0/100</span></div>
        <div class="spark-track"><i id="ui-spark-fill"></i></div>
      </div>`;
    container.appendChild(this.battle);
    this.enemyName = this.battle.querySelector('#ui-enemy-name')!;
    this.enemyList = this.battle.querySelector('#ui-enemy-list')!;
    this.broPanels = this.battle.querySelector('#ui-bro-panels')!;
    this.battleMsg = this.battle.querySelector('#ui-battle-msg')!;
    this.battleLine = this.battle.querySelector('#ui-battle-line')!;
    this.tutorialTip = this.battle.querySelector('#ui-tutorial')!;
    this.cmdGrid = this.battle.querySelector('#ui-cmds')!;
    this.pressHint = this.battle.querySelector('#ui-press')!;
    this.pressB = this.battle.querySelector('#ui-press-b')!;
    this.timingBar = this.battle.querySelector('#ui-timing-bar')!;
    this.timingWindow = this.battle.querySelector('#ui-timing-window')!;
    this.timingPerfect = this.battle.querySelector('#ui-timing-perfect')!;
    this.timingCursor = this.battle.querySelector('#ui-timing-cursor')!;
    this.bpLine = this.battle.querySelector('#ui-bp')!;
    this.sparkLine = this.battle.querySelector('#ui-spark')!;
    this.sparkFill = this.battle.querySelector('#ui-spark-fill')!;
    this.targetBtn = this.battle.querySelector('#ui-target-btn')!;
    this.swapBtn = this.battle.querySelector('#ui-swap-btn')!;
    this.portrait = this.battle.querySelector('#ui-portrait')!;
    this.bindCueButton(this.pressHint, 'a');
    this.bindCueButton(this.pressB, 'b');
    this.targetBtn.addEventListener('click', () => this.cb.onTarget());
    this.swapBtn.addEventListener('click', () => this.cb.onSwapActive());
    this.battle.querySelector<HTMLElement>('[data-battle="menu"]')!.addEventListener('click', () => this.cb.onPause());

    this.miniHud = document.createElement('div');
    this.miniHud.className = 'battle-hud hidden';
    this.miniHud.innerHTML = `
      <div class="enemy-panel"><b id="mini-title">MINI-GAME</b>
        <div class="enemy-track"><i id="mini-progress"></i></div></div>
      <div class="battle-msg" id="mini-msg"></div>
      <div class="battle-panel"><div class="msg">SCORE <span id="mini-score">0</span> · TIME <span id="mini-time">0</span></div>
        <div class="cmd-grid"><button class="cmd" data-mini="a">PRESS A</button><button class="cmd" data-mini="b">PRESS B</button></div></div>`;
    container.appendChild(this.miniHud);
    this.miniScore = this.miniHud.querySelector('#mini-score')!;
    this.miniTime = this.miniHud.querySelector('#mini-time')!;
    this.miniMsg = this.miniHud.querySelector('#mini-msg')!;
    this.miniHud.querySelectorAll<HTMLElement>('[data-mini]').forEach((el) => {
      el.addEventListener('click', () => this.cb.onMinigamePress(el.dataset.mini === 'a'));
    });
  }

  private bindCueButton(el: HTMLElement, button: CueButton) {
    let pointerActive = false;
    let handledByPointer = false;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pointerActive = true;
      handledByPointer = true;
      this.cb.onPress(button);
    });
    const up = (e: Event) => {
      if (!pointerActive) return;
      e.preventDefault();
      pointerActive = false;
      this.cb.onRelease(button);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', (e) => {
      if (handledByPointer) {
        handledByPointer = false;
        return;
      }
      e.preventDefault();
      this.cb.onPress(button);
      this.cb.onRelease(button);
    });
  }

  hideScreen() { this.current = 'none'; this.root.classList.add('hidden'); }
  private show(name: string, html: string) {
    this.current = name;
    this.root.innerHTML = `<div class="panel">${html}</div>`;
    this.root.classList.remove('hidden');
  }
  private wire(map: Record<string, () => void>) {
    this.root.querySelectorAll<HTMLElement>('[data-a]').forEach((el) => el.addEventListener('click', () => map[el.dataset.a!]?.()));
  }

  main(hasSave: boolean) {
    this.hud.classList.add('hidden');
    this.hideBattle();
    this.show('main', `
      <div class="main-grid">
        <div class="main-hero">
          <div class="hero-heading">
            <div class="subtitle">THE CLOCKSTAR LETTER · A TIMED ACTION RPG</div>
            <h1 class="title">TWINSPARK SAGA</h1>
          </div>
          <div class="key-art" style="background-image:url('${titleArt()}')"></div>
          <p class="lead">Nib and Tock, two cogmice of the Clockwork Wards, set out when the Clockstar goes dark. Kick, pull and chain timed LINK hits and Twin Arts together — one leads, the other follows, and every press counts.</p>
        </div>
        <div class="menu-actions">
          <button class="btn primary" data-a="new">New Adventure <span>CHOOSE MODE</span></button>
          ${hasSave ? '<button class="btn" data-a="continue">Continue <span>LAST SAVE</span></button>' : ''}
          ${hasSave ? '<button class="btn" data-a="ngplus">New Game+ <span>REPLAY, STRONGER</span></button>' : ''}
          <button class="btn" data-a="endless">Endless Dungeon <span>SURVIVE</span></button>
          <button class="btn" data-a="bossrush">Boss Rush <span>10 FIGHTS</span></button>
          <button class="btn" data-a="daily">Daily Challenge <span>SEEDED RUN</span></button>
          <button class="btn" data-a="minigames">Minigames <span>5 CHALLENGES</span></button>
          <button class="btn" data-a="badges">Badges <span>EQUIP 2</span></button>
          <button class="btn" data-a="collections">Collections <span>COMPLETION</span></button>
          <button class="btn" data-a="bestiary">Bestiary <span>ENEMY GUIDE</span></button>
          <button class="btn" data-a="achievements">Achievements <span>TROPHIES</span></button>
          <button class="btn" data-a="quests">Quest Log <span>SIDE STORIES</span></button>
          <button class="btn" data-a="howto">How to Play <span>CONTROLS</span></button>
          <button class="btn" data-a="settings">Settings <span>VOLUME · TIMING</span></button>
        </div>
      </div>
      <div class="footer-note">Mobile: D-pad to move, A for Nib (spring), B for Tock (magnet), SWAP to change leader.<br>
      In battle: choose a move, then press A or B as the cue asks. Hold and release for charged cues — up to three enemies can share the field.</div>`);
    this.wire({
      new: () => this.cb.onNew(),
      continue: () => this.cb.onContinue(),
      ngplus: () => this.cb.onNgPlus(),
      endless: () => this.cb.onEndless(),
      bossrush: () => this.cb.onBossRush(),
      daily: () => this.cb.onDaily(),
      collections: () => this.cb.onCollections(),
      bestiary: () => this.cb.onBestiary(),
      achievements: () => this.cb.onAchievements(),
      quests: () => this.cb.onQuestLog(),
      minigames: () => this.minigames(),
      badges: () => this.cb.onBadges(),
      howto: () => this.howto(),
      settings: () => this.settings(false)
    });
  }

  private howto() {
    this.show('howto', `
      <div class="subtitle">FIELD GUIDE</div><h2>How to Play</h2>
      <div class="lead"><b>Overworld</b> — move with the D-pad; the other mouse follows. SWAP changes the leader.
      A makes Nib spring, open chests and start a fight with a kick opening; B fires Tock's magnet to strike enemies first or crack spark caches.<br><br>
      <b>Battle</b> — Nib and Tock take turns, each with a verb of their own. Nib's SPRING KICK (A, A) leaves the target STAGGERED; Tock's MAGNET PULL (B) leaves it CHARGED. When the other twin hits a marked enemy it is a <b>LINK</b>: ×1.5 damage and +2 LINK. Spend LINK on Twin Arts and fill the <b>Spark</b> meter with perfect cues; at 100% unleash SPARK BURST.<br><br>
      <b>Cues</b> — A and B buttons (or J/Space and K/X) flash on the timing bar. Press when the cursor hits the yellow window; hit the white core for a PERFECT. Charged cues ask you to <b>hold</b> the button and <b>release</b> it inside the window. Wrong button or a miss weakens the move.<br><br>
      <b>Defence &amp; targeting</b> — every enemy has its own signature attack and callout, fired from the right toward the cogmice on the left. Watch the callout and answer its cue: A to hop or duck, B to parry. With up to three enemies, use TARGET (Q) or tap an enemy bar to pick a target, and SWAP (Tab) to choose which mouse acts next.<br><br>
      <b>Bosses &amp; seals</b> — each boss guards the road ahead: the exit stays sealed (🔒) until you defeat it. Below half HP a boss turns <b>ENRAGED</b>: its attack hits harder and its cue chain gets longer and faster.<br><br>
      <b>Traits &amp; dual attacks</b> — watch enemy tags: SPIKY bounces kicks, HEALER mends allies, BOMBER explodes on defeat, SHIELDED starts with a shield that Magnet Pull tears twice as fast, and THIEF steals coins you recover on defeat. Dual-target attacks chain an extra cue for the partner cogmouse after the main cue.<br><br>
      <b>Twin Arts ranks, shop &amp; secrets</b> — repeated Twin Art uses unlock RANK II and RANK III with longer, stronger cues. In Cobble Town the cog shop sells Winding Keys (restore 3 LINK) and supplies. Walk over three hidden Clockstar cogs per area, and release each area's twin lock with A at the spring socket then B at the magnet socket within 5 seconds.<br><br>
      Ember Buns heal, Spark Roots boost power, Second Wind revives, Winding Keys restore LINK. Timing Assist in Settings widens every cue window.</div>
      <div class="btn-row"><button class="btn primary" data-a="back">Back</button></div>`);
    this.wire({ back: () => this.main(true) });
  }

  settings(fromPause = false, current = this.cb.getSettings()) {
    this.show('settings', `
      <div class="subtitle">SETTINGS</div><h2>Options</h2>
      <div class="settings-row"><label>Language</label><select data-opt="language"><option value="it" ${current.language === 'it' ? 'selected' : ''}>Italiano</option><option value="en" ${current.language === 'en' ? 'selected' : ''}>English</option></select></div>
      <div class="settings-row"><label>Difficulty<small class="setting-note">Relaxed: wider windows, softer hits · Hard: tighter windows, harder hits</small></label><select data-opt="difficulty"><option value="relaxed" ${current.difficulty === 'relaxed' ? 'selected' : ''}>Relaxed</option><option value="normal" ${current.difficulty === 'normal' ? 'selected' : ''}>Normal</option><option value="hard" ${current.difficulty === 'hard' ? 'selected' : ''}>Hard</option></select></div>
      <div class="settings-row"><label>Music</label><input type="range" min="0" max="1" step="0.05" value="${current.musicVolume}" data-vol="music"></div>
      <div class="settings-row"><label>Sound effects</label><input type="range" min="0" max="1" step="0.05" value="${current.sfxVolume}" data-vol="sfx"></div>
      <div class="settings-row"><label>Timing Assist<small class="setting-note">Wider windows for every cue</small></label><input type="checkbox" data-set="timing" ${current.timingAssist ? 'checked' : ''}></div>
      <div class="settings-row"><label>Haptics<small class="setting-note">Vibration on cues (if supported)</small></label><input type="checkbox" data-set="haptics" ${current.haptics ? 'checked' : ''}></div>
      <div class="settings-row"><label>Button size</label><input type="range" min="0.8" max="1.4" step="0.05" value="${current.buttonScale}" data-num="buttonScale"></div>
      <div class="settings-row"><label>Left-handed<small class="setting-note">A/B on the left, D-pad on the right</small></label><input type="checkbox" data-flag="leftHanded" ${current.leftHanded ? 'checked' : ''}></div>
      <div class="settings-row"><label>Graphics<small class="setting-note">Auto lowers resolution if the phone slows down</small></label><select data-opt="quality"><option value="auto" ${current.quality === 'auto' ? 'selected' : ''}>Auto</option><option value="high" ${current.quality === 'high' ? 'selected' : ''}>High</option><option value="low" ${current.quality === 'low' ? 'selected' : ''}>Low</option></select></div>
      <div class="settings-row"><label>Reduced motion<small class="setting-note">No screen shake, flashes or drifting particles</small></label><input type="checkbox" data-flag="reducedMotion" ${current.reducedMotion ? 'checked' : ''}></div>
      <div class="subtitle sound-room-title">SOUND ROOM</div>
      <p class="small muted sound-room-help">Preview the score. The menu theme resumes when you go back.</p>
      <div class="sound-room">
        ${MUSIC_TRACKS.map((t) => `<button class="btn sound-track" data-track="${t.id}">${t.label}<span>${t.group}</span></button>`).join('')}
      </div>
      <div class="btn-row">
        <button class="btn" data-a="stop">Stop music</button>
        <button class="btn primary" data-a="back">Back</button>
      </div>`);
    this.root.querySelectorAll<HTMLInputElement>('[data-vol]').forEach((el) => {
      el.addEventListener('input', () => this.cb.onVolume(el.dataset.vol as 'music' | 'sfx', Number(el.value)));
    });
    this.root.querySelector<HTMLInputElement>('[data-set="timing"]')!.addEventListener('change', (e) => {
      this.cb.onTimingAssist((e.target as HTMLInputElement).checked);
    });
    this.root.querySelector<HTMLInputElement>('[data-set="haptics"]')!.addEventListener('change', (e) => {
      this.cb.onHaptics((e.target as HTMLInputElement).checked);
    });
    this.root.querySelectorAll<HTMLSelectElement>('[data-opt]').forEach((el) => {
      el.addEventListener('change', () => this.cb.onSetting(el.dataset.opt as keyof UISettings, el.value));
    });
    this.root.querySelectorAll<HTMLInputElement>('[data-num]').forEach((el) => {
      el.addEventListener('change', () => this.cb.onSetting(el.dataset.num as keyof UISettings, Number(el.value)));
    });
    this.root.querySelectorAll<HTMLInputElement>('[data-flag]').forEach((el) => {
      el.addEventListener('change', () => this.cb.onSetting(el.dataset.flag as keyof UISettings, el.checked));
    });
    this.root.querySelectorAll<HTMLElement>('[data-track]').forEach((el) => {
      el.addEventListener('click', () => {
        this.root.querySelectorAll('.sound-track').forEach((b) => b.classList.remove('active'));
        el.classList.add('active');
        this.cb.onSoundPreview(el.dataset.track!);
      });
    });
    this.wire({
      stop: () => {
        this.cb.onSoundPreview('');
        this.root.querySelectorAll('.sound-track').forEach((b) => b.classList.remove('active'));
      },
      back: () => {
        this.cb.onSettingsBack(fromPause);
        if (fromPause) this.pause();
        else this.main(true);
      }
    });
  }

  intro() {
    this.show('intro', `
      <div class="subtitle">THE CLOCKWORK WARDS</div><h2>A letter for two cogmice</h2>
      <p class="lead">Nib and Tock were rewinding the great workshop clock when a letter tumbled out of the gearbox, addressed to both of them in handwriting neither mouse knew.<br><br>
      <em>"The Clockstar at the heart of the kingdom has gone dark. Send two quick paws, one bold and one careful. Bring perfect timing."</em><br><br>
      So they packed an Ember Bun, wound up each other's tails for luck, and set off across the Wards.</p>
      <div class="btn-row"><button class="btn primary" data-a="go">Let's go!</button></div>`);
    this.wire({ go: () => { this.hideScreen(); this.showWorld(); this.cb.onIntroDone(); } });
  }

  showWorld() { this.hud.classList.remove('hidden'); this.dialogueBox.classList.add('hidden'); this.hideBattle(); }
  hideWorld() { this.hud.classList.add('hidden'); this.dialogueBox.classList.add('hidden'); }

  updateWorld(world: Overworld, bros: BroState[], items: Record<string, number>, timer = 0) {
    setText(this.areaName, AREA_BY_ID[world.areaId]?.name ?? world.areaId);
    setText(this.leaderName, `Leader: ${BRO_BY_ID[world.leader].name}`);
    let count = 0;
    for (const k in items) count += items[k];
    setText(this.itemsLine, timer > 0
      ? `Items: ${count} · Time ${Math.floor(timer / 60)}:${String(Math.floor(timer % 60)).padStart(2, '0')}`
      : `Items: ${count} · Coins: ${this.coinCount ?? 0}`);
    const nib = bros.find((b) => b.id === 'nib')!;
    const tock = bros.find((b) => b.id === 'tock')!;
    setText(this.hpNib, `NIB ${nib.hp}/${nib.maxHp}`);
    setText(this.hpTock, `TOCK ${tock.hp}/${tock.maxHp}`);
    this.fillNib ??= this.hud.querySelector('#ui-fill-nib') as HTMLElement;
    this.fillTock ??= this.hud.querySelector('#ui-fill-tock') as HTMLElement;
    setWidth(this.fillNib, `${(nib.hp / nib.maxHp) * 100}%`);
    setWidth(this.fillTock, `${(tock.hp / tock.maxHp) * 100}%`);
  }

  private coinCount: number | null = null;
  private fillNib: HTMLElement | null = null;
  private fillTock: HTMLElement | null = null;
  private portraitBro = '';
  private enemyListBound = false;
  setCoins(n: number) { this.coinCount = n; }

  dialogue(text: string, seconds = 4) {
    this.dialogueBox.querySelector('#ui-dialogue-text')!.textContent = text;
    this.dialogueBox.classList.remove('hidden');
    this.dialogueTimer = seconds;
  }

  update(dt: number) {
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.dialogueBox.classList.add('hidden');
    }
  }

  showBattle() { this.hud.classList.add('hidden'); this.dialogueBox.classList.add('hidden'); this.battle.classList.remove('hidden'); this.cmdSignature = ''; }
  hideBattle() { this.battle.classList.add('hidden'); this.setTutorialTip(null); }

  setTutorialTip(text: string | null, kind: 'tutorial' | 'quote' | 'banter' = 'tutorial') {
    this.tutorialTip.classList.toggle('quote', kind === 'quote');
    this.tutorialTip.classList.toggle('banter', kind === 'banter');
    if (text) {
      if (this.tutorialTip.dataset.text !== text) {
        this.tutorialTip.textContent = text;
        this.tutorialTip.dataset.text = text;
      }
      this.tutorialTip.classList.remove('hidden');
    } else {
      this.tutorialTip.classList.add('hidden');
    }
  }

  updateBattle(view: BattleView) {
    const portraitKey = `${view.activeBro}:${broSprite(BRO_BY_ID[view.activeBro], 0, true).width}`;
    if (this.portraitBro !== portraitKey) {
      this.portraitBro = portraitKey;
      const spr = broSprite(BRO_BY_ID[view.activeBro], 0, true);
      if (this.portrait.width !== spr.width) { this.portrait.width = spr.width; this.portrait.height = spr.height; }
      const ctx = this.portrait.getContext('2d')!;
      ctx.clearRect(0, 0, this.portrait.width, this.portrait.height);
      ctx.imageSmoothingEnabled = spr.width > 20;
      ctx.drawImage(spr, 0, 0);
    }
    const aliveCount = view.enemies.filter((e) => e.alive).length;
    const targetEnemy = view.enemies.find((e) => e.target) ?? view.enemies.find((e) => e.alive) ?? view.enemies[0];
    setText(this.enemyName, view.enemies.length > 1
      ? `${view.enemies.length} ENEMIES · ${aliveCount} LEFT`
      : `${targetEnemy?.name ?? view.enemyName} ${targetEnemy?.hp ?? 0}/${targetEnemy?.maxHp ?? 0}`);
    setHtml(this.enemyList, view.enemies.map((e, i) => {
      const wr = [e.weak ? `WK ${e.weak === 'twin' ? 'TWIN' : e.weak.toUpperCase()}` : '', e.resist ? `RS ${e.resist === 'twin' ? 'TWIN' : e.resist.toUpperCase()}` : ''].filter(Boolean).join(' · ');
      const traitNames = e.traits.map((t) => TRAIT_INFO[t].name).join(', ');
      const title = `${e.name}: ${e.attackName}${e.enraged ? ' (ENRAGED)' : ''}${traitNames ? ` · ${traitNames}` : ''}${e.shield > 0 ? ` · SHIELD ${e.shield}` : ''}${wr ? ` — ${wr}` : ''}`;
      const traitsTag = e.alive && e.traits.length ? `<small class="enemy-chip__traits">${e.traits.map((t) => TRAIT_INFO[t].name).join(' · ')}</small>` : '';
      const shieldTag = e.alive && e.shield > 0 ? `<small class="enemy-chip__shield">SHIELD ${e.shield}</small>` : '';
      return `
      <button class="enemy-chip ${e.target ? 'target' : ''} ${e.alive ? '' : 'down'} ${e.enraged ? 'enraged' : ''}" data-enemy="${i}" title="${title}" ${e.alive && view.phase === 'command' ? '' : 'disabled'} type="button">
        <span class="enemy-chip__name">${e.target ? '▶ ' : ''}${e.name}</span>
        <span class="enemy-chip__hp">${e.hp}/${e.maxHp}</span>
        <span class="enemy-track"><i style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></i></span>
        ${shieldTag}
        ${traitsTag}
        ${e.alive && wr ? `<small class="enemy-chip__wr">${wr}</small>` : ''}
        ${e.status ? `<small class="enemy-chip__status">${e.status}</small>` : ''}
      </button>`;
    }).join(''));
    if (!this.enemyListBound) {
      this.enemyListBound = true;
      // One delegated listener: cards can be re-rendered without losing a tap.
      this.enemyList.addEventListener('click', (ev) => {
        const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-enemy]');
        if (el && !(el as HTMLButtonElement).disabled) this.cb.onTargetSelect(Number(el.dataset.enemy));
      });
    }
    setHtml(this.broPanels, view.bros.map((b) => `
      <div class="bro-panel ${b.fainted ? 'faint' : ''} ${b.id === view.activeBro ? 'active' : ''}"><b>${BRO_BY_ID[b.id].name}</b> Lv${b.level} ${b.hp}/${b.maxHp} HP</div>`).join(''));
    setText(this.battleMsg, view.message || view.telegraph);
    setText(this.battleLine, view.message || view.telegraph);
    setText(this.bpLine, `LINK ${view.bp}/10`);
    setText(this.sparkLine, `SPARK ${view.spark}/100`);
    setWidth(this.sparkFill, `${Math.min(100, Math.max(0, view.spark))}%`);
    setText(this.targetBtn, `TARGET: ${targetEnemy?.name ?? '-'}`);
    this.targetBtn.disabled = view.phase !== 'command' || aliveCount <= 1;
    this.swapBtn.disabled = !view.canSwap;

    const canCommand = view.phase === 'command';
    const sig = `${view.activeBro}:${view.phase}:${view.menu.map((m) => `${m.id}:${m.label}:${m.disabled ? 'x' : 'o'}`).join(',')}:${targetEnemy?.id ?? ''}:${this.tutorialGate ?? ''}`;
    if (sig !== this.cmdSignature) {
      this.cmdSignature = sig;
      this.cmdGrid.innerHTML = canCommand
        ? view.menu.map((m) => {
          const locked = (!!this.tutorialGate && m.id !== this.tutorialGate) || !!m.disabled;
          return `<button class="cmd${locked ? ' locked' : ''}" data-cmd="${m.id}" ${locked ? 'disabled' : ''}>${m.label}<small>${m.detail}</small></button>`;
        }).join('')
        : '';
      this.cmdGrid.querySelectorAll<HTMLElement>('[data-cmd]').forEach((el) => el.addEventListener('click', () => this.cb.onCommand(el.dataset.cmd!)));
    }
    const timing = view.phase === 'timing' || view.phase === 'defend';
    this.timingBar.classList.toggle('hidden', !timing);
    this.timingBar.classList.toggle('defend', view.phase === 'defend');
    this.pressHint.classList.toggle('hidden', !timing);
    this.pressB.classList.toggle('hidden', !timing);
    if (timing && view.cue) {
      this.timingWindow.style.left = `${view.windowStart * 100}%`;
      this.timingWindow.style.width = `${Math.max(0.01, view.windowEnd - view.windowStart) * 100}%`;
      this.timingPerfect.style.left = `${view.perfectStart * 100}%`;
      this.timingPerfect.style.width = `${Math.max(0.01, view.perfectEnd - view.perfectStart) * 100}%`;
      this.timingCursor.style.left = `${view.cursor * 100}%`;
      const activeA = view.cue.button === 'a';
      this.pressHint.classList.toggle('active', activeA);
      this.pressB.classList.toggle('active', !activeA);
      this.pressHint.classList.toggle('hold', activeA && view.cue.kind === 'hold');
      this.pressB.classList.toggle('hold', !activeA && view.cue.kind === 'hold');
      const partnerId = view.activeBro === 'nib' ? 'tock' : 'nib';
      const cueOnPartner = view.cue.target === 'partner';
      this.pressHint.classList.toggle('partner', cueOnPartner);
      this.pressB.classList.toggle('partner', cueOnPartner);
      const cueLabel = cueOnPartner ? `${BRO_BY_ID[partnerId].name}: ${view.cue.label}` : view.cue.label;
      const htmlA = `A<span>${activeA ? cueLabel : (view.phase === 'defend' ? 'HOP' : 'KICK')}</span><small>${view.cue.index}/${view.cue.count}</small>`;
      const htmlB = `B<span>${!activeA ? cueLabel : 'PULL'}</span><small>${view.phase === 'defend' ? 'PARRY' : 'SMASH'}</small>`;
      if (this.pressHint.dataset.html !== htmlA) { this.pressHint.innerHTML = htmlA; this.pressHint.dataset.html = htmlA; }
      if (this.pressB.dataset.html !== htmlB) { this.pressB.innerHTML = htmlB; this.pressB.dataset.html = htmlB; }
      this.pressHint.setAttribute('aria-label', `A: ${activeA ? view.cue.label : 'hop or kick'}`);
      this.pressB.setAttribute('aria-label', `B: ${!activeA ? view.cue.label : 'pull'}`);
    }

    if (view.pendingLevel && view.phase !== 'victory' && view.phase !== 'defeat') {
      this.battleMsg.textContent = 'LEVEL UP! Choose a stat:';
      this.battleLine.textContent = 'LEVEL UP! Choose a stat:';
      if (this.cmdSignature !== 'levelup') {
        this.cmdGrid.innerHTML = `
          <button class="cmd" data-stat="power">POWER<small>+2 attack</small></button>
          <button class="cmd" data-stat="defense">DEFENSE<small>+2 armour</small></button>
          <button class="cmd" data-stat="speed">SPEED<small>+2 agility</small></button>`;
        this.cmdGrid.querySelectorAll<HTMLElement>('[data-stat]').forEach((el) => el.addEventListener('click', () => this.cb.onLevelStat(el.dataset.stat as 'power' | 'defense' | 'speed')));
        this.cmdSignature = 'levelup';
      }
    }
    if (view.phase === 'victory' || view.phase === 'defeat') {
      this.battleMsg.textContent = view.message;
      this.battleLine.textContent = view.message;
      if (this.cmdSignature !== view.phase) {
        this.cmdGrid.innerHTML = `<button class="cmd primary" data-continue>${view.phase === 'victory' ? 'CONTINUE' : 'RETRY'}</button>`;
        this.cmdGrid.querySelector('[data-continue]')!.addEventListener('click', () => this.cb.onBattleContinue());
        this.cmdSignature = view.phase;
      }
    }
  }

  challenges() {
    this.show('challenges', `
      <div class="subtitle">CHOOSE YOUR RUN</div><h2>Game mode</h2>
      <p class="lead">Modifiers change enemy strength and the score multiplier. Iron Man removes items entirely.</p>
      <div class="menu-actions">${CHALLENGE_MODES.map((m) => `<button class="btn" data-ch="${m.id}">${m.name}<span>${m.description} · ×${m.scoreMultiplier}</span></button>`).join('')}</div>
      <div class="btn-row"><button class="btn" data-a="back">Back</button></div>`);
    this.root.querySelectorAll<HTMLElement>('[data-ch]').forEach((el) => el.addEventListener('click', () => this.cb.onChallenge(el.dataset.ch!)));
    this.wire({ back: () => this.main(true) });
  }

  bestiary(meta: MetaSystem) {
    const seen = meta.data.collected.enemies ?? [];
    const foundCount = ENEMIES.filter((e) => seen.includes(e.id)).length;
    const wr = (v: string | null) => (v ? (v === 'twin' ? 'TWIN ARTS' : v.toUpperCase()) : '');
    const rows = ENEMIES.map((e) => {
      const found = seen.includes(e.id);
      const weakResist = [e.weak ? `WEAK ${wr(e.weak)}` : '', e.resist ? `RESIST ${wr(e.resist)}` : ''].filter(Boolean).join(' · ');
      const fmt = (cues: { button: string; label: string }[]) => cues.map((c) => `${c.button.toUpperCase()} ${c.label}`).join(' → ');
      const rage = e.attackMove.enragedCues?.length ? ` · ENRAGED ${fmt(e.attackMove.enragedCues)}` : '';
      const partner = e.attackMove.partnerCues?.length ? ` · DUAL ${fmt(e.attackMove.partnerCues)}` : '';
      const traitTags = (e.traits ?? []).map((t) => `<span class="bestiary-tag trait">${TRAIT_INFO[t].name}</span>`).join('');
      const traitDetail = (e.traits ?? []).length
        ? `<br><b>TRAITS:</b> ${(e.traits ?? []).map((t) => `${TRAIT_INFO[t].name} — ${TRAIT_INFO[t].description}`).join(' ')}`
        : '';
      return `<div class="bestiary-row ${found ? '' : 'unknown'} ${e.boss ? 'boss' : ''}">
        <div class="bestiary-head"><b>${found ? e.name : '???'}</b>${e.boss ? '<span class="bestiary-tag">BOSS</span>' : ''}${found ? traitTags : ''}<span class="bestiary-meta">${found ? weakResist : 'NOT ENCOUNTERED YET'}</span></div>
        ${found ? `<small class="bestiary-detail"><b>${e.attackMove.name}</b> — ${fmt(e.attackMove.cues)}${partner}${rage}${traitDetail}<br>“${e.dialogue}”</small>` : ''}
      </div>`;
    }).join('');
    this.show('bestiary', `
      <div class="subtitle">FIELD ENCYCLOPEDIA ${foundCount}/${ENEMIES.length}</div><h2>Bestiary</h2>
      <p class="lead">Enemies you have met are recorded with their weaknesses, signature attacks, defence cues and notes.</p>
      <div class="bestiary-list">${rows}</div>
      <div class="btn-row"><button class="btn primary" data-a="back">Back</button></div>`);
    this.wire({ back: () => this.main(true) });
  }

  collections(meta: MetaSystem) {
    const groups = COLLECTION_LABELS.map((label) => {
      const found = meta.data.collected[label.id]?.length ?? 0;
      return `<div class="settings-row"><span>${label.name}</span><b class="gold">${found}/${label.total}</b></div>`;
    }).join('');
    this.show('collections', `
      <div class="subtitle">COMPLETION ${meta.completion()}%</div><h2>Collections</h2>
      ${groups}
      <div class="lead" style="margin-top:14px">Bosses defeated: ${meta.data.stats.bosses ?? 0} · Wins: ${meta.data.stats.wins ?? 0}</div>
      <div class="btn-row"><button class="btn" data-a="back">Back</button></div>`);
    this.wire({ back: () => this.main(true) });
  }

  achievements(meta: MetaSystem) {
    const rows = ACHIEVEMENTS.map((a) => {
      const done = meta.data.achievements.includes(a.id);
      return `<div class="settings-row"><span>${done ? '✓' : '○'} ${a.name}<small style="display:block;color:var(--muted)">${a.description}</small></span><b>${meta.data.stats[a.key] ?? 0}/${a.goal}</b></div>`;
    }).join('');
    this.show('achievements', `
      <div class="subtitle">TROPHY ROOM</div><h2>Achievements</h2>${rows}
      <div class="btn-row"><button class="btn" data-a="back">Back</button></div>`);
    this.wire({ back: () => this.main(true) });
  }

  questLog(meta: MetaSystem) {
    const rows = QUESTS.map((q) => {
      const done = meta.data.questsDone.includes(q.id);
      const progress = meta.data.quests[q.id] ?? 0;
      return `<div class="settings-row"><span>${done ? '✓' : '○'} ${q.title}<small style="display:block;color:var(--muted)">${q.objective}</small></span><b>${done ? 'DONE' : `${progress}/${q.needed}`}</b></div>`;
    }).join('');
    this.show('questlog', `
      <div class="subtitle">SIDE STORIES</div><h2>Quest Log</h2>${rows}
      <div class="btn-row"><button class="btn" data-a="back">Back</button></div>`);
    this.wire({ back: () => this.main(true) });
  }

  minigames() {
    this.show('minigames', `
      <div class="subtitle">FIVE CHALLENGES</div><h2>Minigames</h2>
      <p class="lead">Win a challenge to earn coins, LINK, items or a badge. The timing bar works just like in battle.</p>
      <div class="menu-actions">${MINIGAMES.map((m) => `<button class="btn" data-mg="${m.id}">${m.name}<span>${m.description}</span></button>`).join('')}</div>
      <div class="btn-row"><button class="btn" data-a="back">Back</button></div>`);
    this.root.querySelectorAll<HTMLElement>('[data-mg]').forEach((el) => el.addEventListener('click', () => this.cb.onMinigame(el.dataset.mg!)));
    this.wire({ back: () => this.main(true) });
  }

  badges(badges: BadgeSystem, coins: number) {
    this.show('badges', `
      <div class="subtitle">EQUIP UP TO TWO</div><h2>Badges</h2>
      <p class="lead">Coins: <b class="gold">${coins}</b> · equipped: ${badges.equipped.length}/2</p>
      <div class="menu-actions">${BADGES.map((b) => {
        const owned = badges.owned.includes(b.id);
        const on = badges.equipped.includes(b.id);
        const affordable = coins >= b.cost;
        return `<button class="btn" data-badge="${b.id}" ${owned || affordable ? '' : 'disabled'}>
          <span>${b.name}${on ? ' ✓' : ''}<small style="display:block;color:var(--muted)">${b.description}</small></span>
          <span class="k">${owned ? (on ? 'EQUIPPED' : 'EQUIP') : `${b.cost} COINS`}</span></button>`;
      }).join('')}</div>
      <div class="btn-row"><button class="btn" data-a="back">Back</button></div>`);
    this.root.querySelectorAll<HTMLElement>('[data-badge]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.badge!;
        if (badges.owned.includes(id)) this.cb.onBadgeToggle(id);
        else if (coins >= BADGE_BY_ID[id].cost) this.cb.onBuyBadge(id);
      });
    });
    this.wire({ back: () => this.main(true) });
  }

  shop(coins: number, items: Record<string, number>, message = '') {
    this.show('shop', `
      <div class="subtitle">COBBLE TOWN · COG SHOP</div><h2>Supply Stall</h2>
      <p class="lead">Coins: <b class="gold" data-shop-coins>${coins}</b> · Stock up before the road ahead.${message ? ` <span class="shop-msg">${message}</span>` : ''}</p>
      <div class="shop-list">${SHOP_ITEMS.map((s) => {
        const item = ITEM_BY_ID[s.id];
        const owned = items[s.id] ?? 0;
        const affordable = coins >= s.price;
        return `<div class="shop-item">
          <div class="shop-info"><b>${item.name}</b><small>${item.description} · owned: ${owned}</small></div>
          <button class="btn ${affordable ? 'primary' : ''}" data-buy="${s.id}" ${affordable ? '' : 'disabled'}><span>BUY</span><span class="k">${s.price} COINS</span></button>
        </div>`;
      }).join('')}</div>
      <div class="btn-row"><button class="btn" data-a="back">Leave</button></div>`);
    this.root.querySelectorAll<HTMLElement>('[data-buy]').forEach((el) => {
      el.addEventListener('click', () => this.cb.onBuyItem(el.dataset.buy!));
    });
    this.wire({ back: () => this.cb.onShopBack() });
  }

  showMinigame(title: string) {
    this.hud.classList.add('hidden');
    this.battle.classList.add('hidden');
    this.hideScreen();
    this.miniHud.classList.remove('hidden');
    this.miniHud.querySelector('#mini-title')!.textContent = title;
  }

  hideMinigame() { this.miniHud.classList.add('hidden'); }

  updateMinigame(view: MinigameView) {
    this.miniScore.textContent = `${view.score}/${view.target}`;
    this.miniTime.textContent = Math.ceil(view.time).toString();
    this.miniMsg.textContent = view.message;
    (this.miniHud.querySelector('#mini-progress') as HTMLElement).style.width = `${Math.max(0, Math.min(100, (view.score / view.target) * 100))}%`;
  }

  showEnding(stats: EndingStats = { level: 1, wins: 0, bosses: 0, links: 0, cogs: 0, difficulty: 'normal' }) {
    this.hud.classList.add('hidden');
    this.hideBattle();
    const diff = stats.difficulty === 'relaxed' ? 'Relaxed' : stats.difficulty === 'hard' ? 'Hard' : 'Normal';
    this.show('ending', `
      <div class="subtitle">THE END</div>
      <h1 class="title">CLOCKSTAR RESTORED</h1>
      <canvas class="ending-art" width="480" height="200" aria-label="Nib and Tock under the Clockstar"></canvas>
      <p class="lead">Nib and Tock stood side by side on the last gear, timing their final kick-and-pull LINK as one. The Clockstar above the Wards flared back to life, and every cog in the kingdom began to turn again.</p>
      <p class="lead">The Night Emperor was only a lonely old clock that had forgotten how to chime. The twins wound it up, and it rang midnight for the first time in a hundred years.</p>
      <p class="lead">Back at the workshop, Tock filed the letter under "solved". Nib had already found another one in the gearbox.</p>
      <div class="ending-stats">
        <div><b>${stats.level}</b><span>Level</span></div>
        <div><b>${stats.wins}</b><span>Battles won</span></div>
        <div><b>${stats.bosses}</b><span>Bosses</span></div>
        <div><b>${stats.links}</b><span>LINK hits</span></div>
        <div><b>${stats.cogs}/39</b><span>Clockstar cogs</span></div>
        <div><b>${diff}</b><span>Difficulty</span></div>
      </div>
      <div class="ending-credits small muted">TWINSPARK SAGA · design, code, Blender models and original score made for this game · thank you for playing</div>
      <div class="btn-row"><button class="btn primary" data-a="ngplus">New Game+</button><button class="btn" data-a="menu">Main menu</button></div>`);
    this.drawEndingArt(this.root.querySelector<HTMLCanvasElement>('.ending-art'));
    this.wire({ menu: () => this.cb.onMenu(), ngplus: () => this.cb.onNgPlus() });
  }

  /** Small illustrated epilogue: the twins cheering on a gear under the relit Clockstar. */
  private drawEndingArt(c: HTMLCanvasElement | null) {
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const sky = g.createLinearGradient(0, 0, 0, 200);
    sky.addColorStop(0, '#141a3a'); sky.addColorStop(1, '#3a2c52');
    g.fillStyle = sky; g.fillRect(0, 0, 480, 200);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + (i % 5) * 0.12})`; g.fillRect((i * 97) % 480, (i * 53) % 120, 1.5, 1.5); }
    const glow = g.createRadialGradient(240, 58, 4, 240, 58, 90);
    glow.addColorStop(0, 'rgba(255,233,160,.95)'); glow.addColorStop(0.25, 'rgba(244,197,66,.5)'); glow.addColorStop(1, 'rgba(244,197,66,0)');
    g.fillStyle = glow; g.fillRect(140, 0, 200, 160);
    g.save(); g.translate(240, 58); g.fillStyle = '#ffe9a0';
    for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0, -30); g.lineTo(5, -10); g.lineTo(-5, -10); g.fill(); }
    g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill(); g.restore();
    // the last gear
    g.save(); g.translate(240, 230); g.fillStyle = '#6a5a3a'; g.strokeStyle = '#2a2014'; g.lineWidth = 3;
    g.beginPath();
    const teeth = 14;
    for (let k = 0; k < teeth; k++) {
      const a = (k / teeth) * Math.PI * 2; const t = Math.PI / teeth;
      for (const [da, r] of [[-t, 90], [-t * 0.55, 104], [t * 0.55, 104], [t, 90]] as const) g.lineTo(Math.cos(a + da) * r, Math.sin(a + da) * r);
    }
    g.closePath(); g.fill(); g.stroke(); g.restore();
    g.imageSmoothingEnabled = true;
    const draw = (id: 'nib' | 'tock', x: number) => {
      const spr = broSprite(BRO_BY_ID[id], 0, false, 'cheer');
      const h = 78; const w = (spr.width / spr.height) * h;
      g.drawImage(spr, x - w / 2, 136 - h, w, h);
    };
    draw('nib', 200); draw('tock', 282);
  }

  pause() {
    this.show('pause', `
      <div class="subtitle">PAUSED</div><h2>Take a breath</h2>
      <div class="menu-actions">
        <button class="btn primary" data-a="resume">Resume</button>
        <button class="btn" data-a="settings">Settings</button>
        <button class="btn danger" data-a="menu">Main menu</button>
      </div>`);
    this.wire({ resume: () => this.cb.onResume(), settings: () => this.settings(true), menu: () => this.cb.onMenu() });
  }
}
