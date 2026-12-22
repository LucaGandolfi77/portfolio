import { ITEM_BY_ID } from '../data/items';
import { MOVE_BY_ID, RANK_LABEL, moveAtRank, powerMovesForLevel, twinRankForUses, unlockedBros } from '../data/moves';
import { POWER_BY_ID } from '../data/powers';
import type {
  EnemyDef, EnemyAttackKind, EnemyTrait, BattlePhase, BroId, BroState, Element, BadgeEffects, StatusKind,
  CueSpec, CueButton, BattleMove, BroDef, DefendResult, CueGrade, HitGrade, MoveKind
} from '../game/types';
import { BROS, BRO_BY_ID } from '../data/bros';
import {
  BP_MAX, DEFEND_WINDOW, MAX_LEVEL, PERFECT_WINDOW, TIMING_CYCLE, TIMING_WINDOW, XP_PER_LEVEL
} from '../game/constants';

export interface BattleCallbacks {
  onSound: (name: string) => void;
  onEnd: (result: { won: boolean; xp: number; levelUps: number; enemyIds: string[] }) => void;
  onHit?: (enemyIndex: number, damage: number, kind: 'hit' | 'heavy' | 'counter' | 'status') => void;
  /** Called when a boss crosses 50% HP and enters phase 2. */
  onEnrage?: (enemyIndex: number, name: string) => void;
  /** Called when an enemy attack lands on a cogmouse. */
  onHeroHit?: (broId: BroId, damage: number) => void;
  /** Called when a healer trait mends an ally: target slot, HP healed, healer slot. */
  onHeal?: (targetIndex: number, amount: number, healerIndex: number) => void;
  /** Called when a bomber trait explodes: bomber slot and the other enemies it damaged. */
  onBoom?: (enemyIndex: number, hits: { index: number; damage: number }[]) => void;
  /** Called when a thief trait lands a hit and steals coins. */
  onSteal?: (amount: number) => void;
  /** Called when a defeated thief's stolen coins are recovered. */
  onRecover?: (amount: number) => void;
  /** Called when a twin cashes in the other twin's mark (LINK!). */
  onLink?: (enemyIndex: number, by: BroId) => void;
  /** Called after a successful Twin Art use, with the new total and unlocked rank. */
  onTwinUse?: (moveId: string, uses: number, rank: 1 | 2 | 3) => void;
}

interface BattleEnemy {
  def: EnemyDef;
  hp: number;
  maxHp: number;
  defense: number;
  status: { kind: StatusKind; turns: number } | null;
  /** Bosses switch to phase 2 (enraged) at 50% HP or below. */
  phase: 1 | 2;
  /** Extra shield points for the `shielded` trait. */
  shield: number;
  /** Coins stolen by the `thief` trait during this battle. */
  stolen: number;
  /** Bomber trait already detonated. */
  exploded: boolean;
  /** Twin Link mark: left by one twin, cashed in by the other for a LINK hit. */
  mark: LinkMark | null;
}

export type LinkMark = 'staggered' | 'charged';
export type Difficulty = 'relaxed' | 'normal' | 'hard';
/** Timing-window and enemy-damage multipliers per difficulty. */
export const DIFFICULTY: Record<Difficulty, { window: number; enemyDamage: number }> = {
  relaxed: { window: 1.35, enemyDamage: 0.7 },
  normal: { window: 1, enemyDamage: 1 },
  hard: { window: 0.8, enemyDamage: 1.25 }
};
/** Damage multiplier and Link meter gain of a LINK hit. */
export const LINK_MULT = 1.5;
export const LINK_GAIN = 2;
/** Which mark each twin leaves behind. */
export const MARK_BY: Record<BroId, LinkMark> = { nib: 'staggered', tock: 'charged' };

export interface BattleEnemyView {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  colors: EnemyDef['colors'];
  weak: EnemyDef['weak'];
  resist: EnemyDef['resist'];
  status: string;
  boss: boolean;
  telegraph: string;
  attackName: string;
  attackKind: EnemyAttackKind;
  /** True for bosses in phase 2 (below 50% HP). */
  enraged: boolean;
  target: boolean;
  alive: boolean;
  traits: EnemyTrait[];
  shield: number;
  stolen: number;
  mark: LinkMark | null;
}

export interface BattleCueView {
  button: CueButton;
  label: string;
  kind: 'tap' | 'hold';
  holding: boolean;
  index: number;
  count: number;
  /** Which cogmouse answers this defence cue. */
  target: 'active' | 'partner';
}

export interface BattleView {
  phase: BattlePhase;
  message: string;
  areaId: string;
  enemies: BattleEnemyView[];
  enemyName: string;
  enemyId: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyColors: EnemyDef['colors'];
  enemyIsBoss: boolean;
  bros: BroState[];
  activeBro: BroId;
  cursor: number;
  windowStart: number;
  windowEnd: number;
  perfectStart: number;
  perfectEnd: number;
  hits: number;
  neededHits: number;
  menu: { id: string; label: string; detail: string; rank?: number; disabled?: boolean }[];
  bp: number;
  spark: number;
  items: Record<string, number>;
  pendingLevel: boolean;
  telegraph: string;
  status: string;
  shield: number;
  cue: BattleCueView | null;
  targetIndex: number;
  canSwap: boolean;
  timingAssist: boolean;
  moveName: string;
  /** Current player move id while timing or resolving (e.g. `jump`, `hammer`, `item_bun`). */
  moveId: string;
  /** 0..1 progress of the protagonists' left-to-right attack animation. */
  moveProgress: number;
  /** 0..1 progress of the post-move resolve window (0 outside resolve). */
  resolveProgress: number;
  /** Index of the enemy currently winding up or executing an attack (-1 otherwise). */
  enemyActing: number;
  attackName: string;
  attackKind: EnemyAttackKind | '';
  attackButton: CueButton | '';
  /** First partner-only cue button for dual-target enemy attacks ('' when single-target). */
  attackPartnerButton: CueButton | '';
  /** 0..1 travel progress of the enemy attack from right to left. */
  attackProgress: number;
  /** Outcome of the last defence (kept through the following resolve window). */
  defendResult: DefendResult;
  defendButton: CueButton | '';
  defendPerfect: boolean;
  /** Outcome for the partner cogmouse on dual-target attacks. */
  defendPartnerResult: DefendResult;
  defendPartnerButton: CueButton | '';
  defendPartnerPerfect: boolean;
  /** Why the last cue press failed, for EARLY!/LATE!/WRONG! feedback ('' when not a miss). */
  missKind: MissKind | '';
  /** Accuracy of the move or counter being resolved ('' outside resolve). */
  hitGrade: HitGrade | '';
}

type MoveSource = BattleMove;

export type MissKind = 'early' | 'late' | 'wrong' | 'slow' | 'miss';

const DEFAULT_DEFENSE_CUES: Record<EnemyDef['telegraph'], CueSpec[]> = {
  kick: [{ button: 'a', label: 'HOP!', kind: 'tap' }],
  pull: [{ button: 'b', label: 'PARRY!', kind: 'tap' }],
  blast: [{ button: 'a', label: 'DODGE!', kind: 'tap', window: 0.84 }]
};

/** Seconds the enemy spends telegraphing before its attack launches. */
export const ENEMY_WINDUP = 0.95;
/** Seconds the attack takes to cross the stage from right to left. */
export const ATTACK_TRAVEL = 0.5;

const ENEMY_ORDER: BroId[] = ['nib', 'tock'];

export class BattleSystem {
  phase: BattlePhase = 'intro';
  message = '';
  enemies: BattleEnemy[];
  bros: BroState[];
  active: BroId = 'nib';
  bp = 3;
  spark = 0;
  items: Record<string, number>;
  timer = 0;
  cursor = 1;
  cursorDir = 1;
  hitCount = 0;
  neededHits = 1;
  perfectHits = 0;
  windowStart = 0.5 - TIMING_WINDOW / 2;
  windowEnd = 0.5 + TIMING_WINDOW / 2;
  perfectStart = 0.5 - PERFECT_WINDOW / 2;
  perfectEnd = 0.5 + PERFECT_WINDOW / 2;
  telegraph = '';
  pendingLevel = false;
  shield = 0;
  targetIndex = 0;
  cues: CueSpec[] = [];
  cueIndex = 0;
  holding = false;
  timingAssist: boolean;
  difficulty: Difficulty = 'normal';
  /** Number of LINK hits this battle (for achievements and tests). */
  links = 0;
  /** Which cogmouse missed the current defence cue chain ('' when none). */
  missTarget: 'active' | 'partner' | '' = '';
  readonly areaId: string;
  private bonus: BadgeEffects;
  private move: MoveSource | null = null;
  private levelUps = 0;
  private boost = 0;
  private powers: string[];
  private cueTimer = 0;
  private attackClock = 0;
  private moveId = '';
  private cueAnim = 0;
  private lastMoveProgress = 0;
  private resolveTotal = 0;
  private resolveNext: 'enemyStart' | 'nextEnemy' = 'enemyStart';
  private enemyQueue: number[] = [];
  private enemyActing = -1;
  private defendResult: DefendResult = 'none';
  private defendButton: CueButton | '' = '';
  private defendPerfect = false;
  private defendPartnerResult: DefendResult = 'none';
  private defendPartnerButton: CueButton | '' = '';
  private defendPartnerPerfect = false;
  private missKind: MissKind | '' = '';
  private okHits = 0;
  private hitGrade: HitGrade | '' = '';
  private twinUses: Record<string, number>;
  private activeHits = 0;
  private activePerfect = 0;
  private activeOk = 0;
  private partnerHits = 0;
  private partnerPerfect = 0;
  private partnerOk = 0;
  private missedActive = false;
  private missedPartner = false;
  private defendActiveNeed = 0;
  private defendPartnerNeed = 0;

  constructor(
    enemyInput: EnemyDef | EnemyDef[],
    bros: BroState[],
    items: Record<string, number>,
    private cb: BattleCallbacks,
    options: {
      badgeBonus?: BadgeEffects;
      powers?: string[];
      areaId?: string;
      timingAssist?: boolean;
      difficulty?: Difficulty;
      preemptive?: 'none' | 'kick' | 'pull';
      twinUses?: Record<string, number>;
    } = {}
  ) {
    const defs = Array.isArray(enemyInput) ? enemyInput : [enemyInput];
    this.areaId = options.areaId ?? 'plains';
    this.enemies = defs.map((def) => {
      const traits = def.traits ?? [];
      return {
        def,
        hp: def.hp,
        maxHp: def.hp,
        defense: def.defense,
        status: null,
        phase: 1 as const,
        shield: traits.includes('shielded') ? Math.round(def.hp * 0.3) : 0,
        stolen: 0,
        exploded: false,
        mark: null
      };
    });
    this.bonus = options.badgeBonus ?? {};
    this.bp = Math.min(BP_MAX, 3 + (this.bonus.bpStart ?? 0));
    this.twinUses = { ...(options.twinUses ?? {}) };
    this.powers = options.powers ?? [];
    this.timingAssist = options.timingAssist ?? false;
    this.difficulty = options.difficulty ?? 'normal';
    this.bros = bros.map((b) => ({
      ...b,
      maxHp: b.maxHp + (this.bonus.maxHp ?? 0),
      hp: Math.min(b.maxHp + (this.bonus.maxHp ?? 0), b.hp + (this.bonus.maxHp ?? 0)),
      power: b.power + (this.bonus.power ?? 0),
      defense: b.defense + (this.bonus.defense ?? 0),
      speed: b.speed + (this.bonus.speed ?? 0)
    }));
    this.items = { ...items };
    if (options.preemptive === 'pull') {
      for (const e of this.enemies) e.defense = Math.max(0, e.defense - 3);
    }
    this.active = this.bros.find((b) => !b.fainted && b.hp > 0)?.id ?? 'nib';
    const names = this.enemies.map((e) => e.def.name);
    this.message = names.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} block the way!`
      : `${names[0]} blocks the way!`;
    if (options.preemptive === 'pull') this.message += ' Hammer opening: armour cracked!';
  }

  /* ------------------------------------------------------------ compatibility helpers */

  private get target(): BattleEnemy | undefined {
    const current = this.enemies[this.targetIndex];
    if (current && current.hp > 0) return current;
    return this.enemies.find((e) => e.hp > 0) ?? this.enemies[0];
  }

  get enemyHp(): number { return this.target?.hp ?? 0; }
  set enemyHp(v: number) {
    for (const e of this.enemies) e.hp = v <= 0 ? 0 : e.hp;
    if (this.target && v > 0) this.target.hp = v;
  }
  get enemyMaxHp(): number { return this.target?.maxHp ?? 0; }
  get enemyDefense(): number { return this.target?.defense ?? 0; }
  set enemyDefense(v: number) { if (this.target) this.target.defense = v; }
  get status(): { kind: StatusKind; turns: number } | null { return this.target?.status ?? null; }
  get activeBro(): BroState { return this.bros.find((b) => b.id === this.active) ?? this.bros[0]; }

  private broDef(id: BroId): BroDef { return BRO_BY_ID[id] ?? BROS[0]; }
  private get partnerBro(): BroState {
    return this.bros.find((b) => b.id !== this.active) ?? this.bros[0];
  }

  private enemyStatusLabel(enemy: BattleEnemy): string {
    return enemy.status ? `${enemy.status.kind.toUpperCase()} (${enemy.status.turns})` : '';
  }

  get view(): BattleView {
    const target = this.target;
    const cue = this.currentCue();
    const attackActive = (this.phase === 'enemy' || this.phase === 'defend') && this.enemyActing >= 0;
    const acting = attackActive ? this.enemies[this.enemyActing] : undefined;
    const actingAttack = acting?.def.attackMove;
    const attackProgress = attackActive
      ? Math.min(1, Math.max(0, (this.attackClock - ENEMY_WINDUP) / ATTACK_TRAVEL))
      : 0;
    let moveProgress = 0;
    if (this.phase === 'timing') moveProgress = Math.min(1, (this.hitCount + this.cueAnim) / Math.max(1, this.neededHits));
    else if (this.phase === 'resolve') moveProgress = this.lastMoveProgress;
    const resolveProgress = this.phase === 'resolve' && this.resolveTotal > 0
      ? Math.min(1, Math.max(0, 1 - this.timer / this.resolveTotal))
      : 0;
    return {
      phase: this.phase,
      message: this.message,
      areaId: this.areaId,
      enemies: this.enemies.map((e, i) => ({
        id: e.def.id,
        name: e.def.name,
        hp: Math.max(0, e.hp),
        maxHp: e.maxHp,
        colors: e.def.colors,
        weak: e.def.weak,
        resist: e.def.resist,
        status: this.enemyStatusLabel(e),
        boss: e.def.boss,
        telegraph: e.def.telegraph.toUpperCase(),
        attackName: e.def.attackMove?.name ?? '',
        attackKind: e.def.attackMove?.kind ?? 'bounce',
        enraged: e.phase === 2,
        target: i === this.targetIndex && e.hp > 0,
        alive: e.hp > 0,
        traits: [...(e.def.traits ?? [])],
        shield: e.shield,
        stolen: e.stolen,
        mark: e.hp > 0 ? e.mark : null
      })),
      enemyName: target?.def.name ?? '',
      enemyId: target?.def.id ?? '',
      enemyHp: Math.max(0, target?.hp ?? 0),
      enemyMaxHp: target?.maxHp ?? 0,
      enemyColors: target?.def.colors ?? { body: '#888', accent: '#ccc', eye: '#111' },
      enemyIsBoss: Boolean(target?.def.boss),
      bros: this.bros,
      activeBro: this.active,
      cursor: this.cursor,
      windowStart: this.windowStart,
      windowEnd: this.windowEnd,
      perfectStart: this.perfectStart,
      perfectEnd: this.perfectEnd,
      hits: this.hitCount,
      neededHits: this.neededHits,
      menu: this.menu(),
      bp: this.bp,
      spark: this.spark,
      items: { ...this.items },
      pendingLevel: this.pendingLevel,
      telegraph: this.telegraph,
      status: target ? this.enemyStatusLabel(target) : '',
      shield: this.shield,
      cue: cue ? {
        button: cue.button,
        label: this.holding ? 'RELEASE!' : cue.label,
        kind: cue.kind,
        holding: this.holding,
        index: this.cueIndex + 1,
        count: this.cues.length,
        target: cue.target ?? 'active'
      } : null,
      targetIndex: this.targetIndex,
      canSwap: this.phase === 'command' && this.bros.some((b) => b.id !== this.active && !b.fainted && b.hp > 0),
      timingAssist: this.timingAssist,
      moveName: this.phase === 'timing' && this.move ? this.move.name : '',
      moveId: this.moveId,
      moveProgress,
      resolveProgress,
      enemyActing: attackActive ? this.enemyActing : -1,
      attackName: actingAttack?.name ?? '',
      attackKind: actingAttack?.kind ?? '',
      attackButton: attackActive && acting ? this.defenseCuesFor(acting.def, acting.phase === 2)[0]?.button ?? '' : '',
      attackPartnerButton: attackActive && acting
        ? this.defenseCuesFor(acting.def, acting.phase === 2).find((c) => c.target === 'partner')?.button ?? ''
        : '',
      attackProgress,
      defendResult: this.defendResult,
      defendButton: this.defendButton,
      defendPerfect: this.defendPerfect,
      defendPartnerResult: this.defendPartnerResult,
      defendPartnerButton: this.defendPartnerButton,
      defendPartnerPerfect: this.defendPartnerPerfect,
      missKind: this.missKind,
      hitGrade: this.hitGrade
    };
  }

  private twinRank(moveId: string): 1 | 2 | 3 {
    return twinRankForUses(this.twinUses[moveId] ?? 0);
  }

  private menu(): { id: string; label: string; detail: string; rank?: number; disabled?: boolean }[] {
    const bro = this.activeBro;
    // Each twin has a verb of their own: Nib kicks, Tock pulls. Hitting a target
    // the other twin marked triggers a LINK.
    const basic = bro.id === 'nib' ? 'kick' : 'pull';
    const hand = bro.id === 'nib' ? 'ember_kick' : 'static_pull';
    const list: { id: string; label: string; detail: string; rank?: number; disabled?: boolean }[] = [
      { id: basic, label: MOVE_BY_ID[basic].name, detail: MOVE_BY_ID[basic].description },
      { id: hand, label: MOVE_BY_ID[hand].name, detail: MOVE_BY_ID[hand].description }
    ];
    const level = Math.max(
      this.bros[0].level,
      this.bros[1].level,
      ...this.powers.map((p) => POWER_BY_ID[p]?.unlockLevel ?? 0)
    );
    const powerMoves = powerMovesForLevel(level).filter((m) =>
      this.powers.length === 0 || this.powers.some((p) => POWER_BY_ID[p]?.moveId === m.id));
    for (const m of [...unlockedBros(level), ...powerMoves]) {
      const rank = m.kind === 'twin' ? this.twinRank(m.id) : 1;
      const eff = m.kind === 'twin' ? moveAtRank(m, rank) : m;
      const cost = eff.bp ?? 0;
      const affordable = this.bp >= cost;
      // Twin Arts are always listed (greyed when unaffordable) so their rank/cost stays visible.
      if (m.kind === 'twin' || affordable) {
        const rankText = rank > 1 ? ` · RANK ${RANK_LABEL[rank]}` : '';
        const detail = rank > 1
          ? `${cost} LINK · RANK ${RANK_LABEL[rank]} — ${eff.description}`
          : `${cost} LINK — ${eff.description}`;
        list.push({
          id: m.id,
          label: `${eff.name}${rankText}`,
          detail,
          rank,
          ...(m.kind === 'twin' && !affordable ? { disabled: true } : {})
        });
      }
    }
    if (this.spark >= 100) {
      list.push({ id: 'spark_burst', label: 'SPARK BURST', detail: 'SPARK 100 — all-out timed blast' });
    }
    for (const [id, count] of Object.entries(this.items)) {
      if (count > 0 && ITEM_BY_ID[id]) list.push({ id: `item_${id}`, label: ITEM_BY_ID[id].name, detail: `${count} left — ${ITEM_BY_ID[id].description}` });
    }
    return list;
  }

  private currentCue(): CueSpec | null {
    return this.cues[this.cueIndex] ?? null;
  }

  private configureCueWindow() {
    const cue = this.currentCue();
    if (!cue) return;
    const assist = (this.timingAssist ? 1.35 : 1) * DIFFICULTY[this.difficulty].window;
    const baseWindow = this.phase === 'defend' ? DEFEND_WINDOW : TIMING_WINDOW;
    const cueWindow = cue.window ?? 1;
    const goodHalf = Math.min(0.48, (baseWindow * cueWindow * assist + (this.bonus.timing ?? 0)) / 2);
    const perfectBase = this.phase === 'defend' ? PERFECT_WINDOW * 1.15 : PERFECT_WINDOW;
    const perfectHalf = Math.min(goodHalf, (perfectBase * cueWindow * (this.timingAssist ? 1.3 : 1)) / 2);
    this.windowStart = 0.5 - goodHalf;
    this.windowEnd = 0.5 + goodHalf;
    this.perfectStart = 0.5 - perfectHalf;
    this.perfectEnd = 0.5 + perfectHalf;
  }

  private startCues(cues: CueSpec[]) {
    const fallback: CueSpec[] = [{ button: 'a', label: 'GO!', kind: 'tap' }];
    this.cues = (cues.length ? cues : fallback).map((c) => ({ ...c, target: c.target ?? 'active' }));
    this.cueIndex = 0;
    this.hitCount = 0;
    this.neededHits = this.cues.length;
    this.perfectHits = 0;
    this.okHits = 0;
    this.activeHits = 0;
    this.activePerfect = 0;
    this.activeOk = 0;
    this.partnerHits = 0;
    this.partnerPerfect = 0;
    this.partnerOk = 0;
    this.missedActive = false;
    this.missedPartner = false;
    this.missTarget = '';
    this.hitGrade = '';
    this.holding = false;
    this.cursor = 0;
    this.cursorDir = 1;
    this.cueTimer = 0;
    this.cueAnim = 0;
    this.missKind = '';
    this.configureCueWindow();
  }

  private defenseCuesFor(def: EnemyDef, enraged = false): CueSpec[] {
    const attack = def.attackMove;
    let base: CueSpec[];
    if (enraged) {
      if (attack?.enragedCues?.length) base = attack.enragedCues;
      else if (attack?.cues?.length) {
        base = attack.cues.map((c) => ({ ...c, speed: (c.speed ?? 1) * 0.88, window: (c.window ?? 1) * 0.92 }));
      } else base = DEFAULT_DEFENSE_CUES[def.telegraph] ?? DEFAULT_DEFENSE_CUES.kick;
    } else if (attack?.cues?.length) {
      base = attack.cues;
    } else {
      base = DEFAULT_DEFENSE_CUES[def.telegraph] ?? DEFAULT_DEFENSE_CUES.kick;
    }
    const cues = base.map((c) => ({ ...c, target: c.target ?? 'active' as const }));
    if (attack?.partnerCues?.length) {
      for (const c of attack.partnerCues) cues.push({ ...c, target: 'partner' as const });
    }
    return cues;
  }

  private selectTarget(index: number) {
    const enemy = this.enemies[index];
    if (!enemy || enemy.hp <= 0) return false;
    this.targetIndex = index;
    return true;
  }

  setTarget(index: number): boolean {
    if (this.phase !== 'command') return false;
    if (this.selectTarget(index)) {
      this.cb.onSound('select');
      return true;
    }
    return false;
  }

  cycleTarget(dir = 1): boolean {
    if (this.phase !== 'command') return false;
    const n = this.enemies.length;
    if (n <= 1) return false;
    for (let k = 1; k <= n; k++) {
      const idx = ((this.targetIndex + dir * k) % n + n) % n;
      if (this.enemies[idx].hp > 0) {
        this.targetIndex = idx;
        this.cb.onSound('select');
        return true;
      }
    }
    return false;
  }

  swapActive(): boolean {
    if (this.phase !== 'command') return false;
    const other = this.bros.find((b) => b.id !== this.active && !b.fainted && b.hp > 0);
    if (!other) return false;
    this.active = other.id;
    this.cb.onSound('select');
    this.message = `${this.broDef(this.active).name}'s turn. Choose an action.`;
    return true;
  }

  select(id: string): boolean {
    if (this.phase !== 'command') return false;
    const entry = this.menu().find((m) => m.id === id);
    if (!entry || entry.disabled) return false;
    this.cb.onSound('select');

    if (id.startsWith('item_')) {
      const itemId = id.slice(5);
      if (!this.items[itemId]) return false;
      const item = ITEM_BY_ID[itemId];
      const target = this.activeBro;
      if (item.kind === 'revive' && !this.bros.some((b) => b.fainted)) return false;
      this.items[itemId]--;
      if (item.kind === 'heal') target.hp = Math.min(target.maxHp, target.hp + item.value);
      else if (item.kind === 'boost') this.boost += item.value;
      else if (item.kind === 'bp') this.bp = Math.min(BP_MAX, this.bp + item.value);
      else {
        const down = this.bros.find((b) => b.fainted);
        if (down) {
          down.fainted = false;
          down.hp = Math.max(1, Math.floor(down.maxHp * (item.value / 100)));
          this.active = down.id;
        }
      }
      this.message = item.kind === 'bp' ? `${item.name} used! +${item.value} LINK` : `${item.name} used!`;
      this.moveId = id;
      this.move = null;
      this.cueAnim = 0;
      this.lastMoveProgress = 1;
      this.hitGrade = '';
      this.resolveTotal = 0.7;
      this.phase = 'resolve';
      this.timer = 0.7;
      this.resolveNext = 'enemyStart';
      return true;
    }

    const baseDef = MOVE_BY_ID[id];
    if (!baseDef) return false;
    const def = baseDef.kind === 'twin' ? moveAtRank(baseDef, this.twinRank(baseDef.id)) : baseDef;
    if (def.kind === 'spark') {
      if (this.spark < (def.sparkCost ?? 100)) return false;
      this.spark -= def.sparkCost ?? 100;
    } else if (def.kind === 'twin' || def.kind === 'power') {
      if (this.bp < (def.bp ?? 0)) return false;
      this.bp -= def.bp ?? 0;
    }
    this.move = def;
    this.moveId = def.id;
    this.cueAnim = 0;
    this.lastMoveProgress = 0;
    this.missKind = '';
    this.holding = false;
    const fallbackCue: CueSpec = { button: 'a', label: `${def.name}!`, kind: 'tap' };
    this.startCues(def.cues?.length ? def.cues : [fallbackCue]);
    const cue = this.currentCue()!;
    this.phase = 'timing';
    this.telegraph = '';
    this.message = `${def.name}! ${cue.label} — ${cue.kind === 'hold' ? 'hold & release ' : 'press '}${cue.button.toUpperCase()}`;
    return true;
  }

  press(button: CueButton = 'a'): boolean {
    return this.pressButton(button);
  }

  release(button: CueButton = 'a'): boolean {
    return this.releaseButton(button);
  }

  pressButton(button: CueButton): boolean {
    if (this.phase !== 'timing' && this.phase !== 'defend') return false;
    const cue = this.currentCue();
    if (!cue || this.holding) return false;
    if (button !== cue.button) {
      this.handleMiss(`Wrong button! Press ${cue.button.toUpperCase()}.`, 'wrong');
      return false;
    }
    if (cue.kind === 'hold') {
      if (this.cursor > this.windowEnd + 0.05) {
        this.handleMiss('Too late!', 'late');
        return false;
      }
      this.holding = true;
      this.cueTimer = 0;
      this.message = `Hold ${cue.button.toUpperCase()}… release in the window!`;
      this.cb.onSound('select');
      return false;
    }
    const judge = this.judgeCursor();
    if (judge.grade !== 'miss') {
      this.onGoodCue(judge.grade);
      return true;
    }
    const early = this.cursor < this.windowStart;
    this.handleMiss(early ? 'Too early!' : 'Too late!', early ? 'early' : 'late');
    return false;
  }

  releaseButton(button: CueButton): boolean {
    if (this.phase !== 'timing' && this.phase !== 'defend') return false;
    const cue = this.currentCue();
    if (!cue || cue.kind !== 'hold' || !this.holding) return false;
    if (button !== cue.button) return false;
    this.holding = false;
    const judge = this.judgeCursor();
    if (judge.grade !== 'miss') {
      this.onGoodCue(judge.grade);
      return true;
    }
    const early = this.cursor < this.windowStart;
    this.handleMiss(early ? 'Too early!' : 'Too late!', early ? 'early' : 'late');
    return false;
  }

  /** Grades a press: white core = perfect, inner window = good, outer rim = ok. */
  private judgeCursor(): { grade: 'miss' | CueGrade } {
    if (this.cursor < this.windowStart || this.cursor > this.windowEnd) return { grade: 'miss' };
    if (this.cursor >= this.perfectStart && this.cursor <= this.perfectEnd) return { grade: 'perfect' };
    const goodHalf = (this.windowEnd - this.windowStart) / 2;
    const dist = Math.abs(this.cursor - 0.5);
    return { grade: dist <= goodHalf * 0.62 ? 'good' : 'ok' };
  }

  private onGoodCue(grade: CueGrade) {
    const perfect = grade === 'perfect';
    const cueTarget = this.phase === 'defend' && this.currentCue()?.target === 'partner' ? 'partner' : 'active';
    this.hitCount += 1;
    if (perfect) this.perfectHits += 1;
    else if (grade === 'ok') this.okHits += 1;
    if (cueTarget === 'partner') {
      this.partnerHits += 1;
      if (perfect) this.partnerPerfect += 1;
      else if (grade === 'ok') this.partnerOk += 1;
    } else {
      this.activeHits += 1;
      if (perfect) this.activePerfect += 1;
      else if (grade === 'ok') this.activeOk += 1;
    }
    this.holding = false;
    this.missKind = '';
    this.missTarget = '';
    this.spark = Math.min(100, this.spark + (perfect ? 7 : grade === 'good' ? 3 : 1));
    this.cb.onSound(perfect ? 'timing' : grade === 'good' ? 'good' : 'ok');
    this.message = perfect ? 'PERFECT!' : grade === 'good' ? 'GOOD!' : 'OK!';
    if (this.cueIndex + 1 < this.cues.length) {
      this.cueIndex += 1;
      this.cursor = 0;
      this.cursorDir = 1;
      this.cueTimer = 0;
      this.cueAnim = 0;
      this.missKind = '';
      this.configureCueWindow();
      const next = this.currentCue()!;
      const prefix = this.phase === 'defend' && next.target === 'partner' ? `${this.broDef(this.partnerBro.id).name}: ` : '';
      this.message = `${prefix}${next.label}! ${next.kind === 'hold' ? 'Hold & release' : 'Press'} ${next.button.toUpperCase()}`;
      return;
    }
    if (this.phase === 'timing') this.resolveAttack();
    else this.resolveDefend();
  }

  private handleMiss(reason: string, kind: MissKind = 'miss') {
    this.holding = false;
    this.missKind = kind;
    this.message = reason;
    this.spark = Math.max(0, this.spark - 2);
    this.cb.onSound('miss');
    if (this.phase === 'timing') {
      this.missTarget = '';
      this.resolveAttack();
      return;
    }
    const failedTarget: 'active' | 'partner' = this.currentCue()?.target === 'partner' ? 'partner' : 'active';
    this.missTarget = failedTarget;
    if (failedTarget === 'partner') this.missedPartner = true;
    else this.missedActive = true;
    // Dual-target attacks: a missed cogmouse can still watch the partner answer their cues.
    const nextIdx = this.nextCueForOtherTarget(failedTarget);
    if (nextIdx >= 0) {
      this.cueIndex = nextIdx;
      this.cursor = 0;
      this.cursorDir = 1;
      this.holding = false;
      this.cueTimer = 0;
      this.cueAnim = 0;
      this.configureCueWindow();
      const next = this.currentCue()!;
      const prefix = next.target === 'partner' ? `${this.broDef(this.partnerBro.id).name}: ` : '';
      this.message = `${reason} ${prefix}${next.label}! ${next.kind === 'hold' ? 'Hold & release' : 'Press'} ${next.button.toUpperCase()}`;
      return;
    }
    this.resolveDefend();
  }

  private nextCueForOtherTarget(failed: 'active' | 'partner'): number {
    for (let i = this.cueIndex + 1; i < this.cues.length; i++) {
      const target: 'active' | 'partner' = this.cues[i].target === 'partner' ? 'partner' : 'active';
      if (target === failed) continue;
      if (target === 'active' && this.missedActive) continue;
      if (target === 'partner' && this.missedPartner) continue;
      return i;
    }
    return -1;
  }

  private allEnemiesDown(): boolean {
    return this.enemies.every((e) => e.hp <= 0);
  }

  private allBrosDown(): boolean {
    return this.bros.every((b) => b.fainted || b.hp <= 0);
  }

  private advanceActive() {
    const cur = ENEMY_ORDER.indexOf(this.active);
    for (let k = 1; k <= 2; k++) {
      const id = ENEMY_ORDER[(cur + k) % 2];
      const b = this.bros.find((x) => x.id === id);
      if (b && !b.fainted && b.hp > 0) {
        this.active = id;
        return;
      }
    }
  }

  private pickTarget() {
    const cur = this.enemies[this.targetIndex];
    if (cur && cur.hp > 0) return;
    const idx = this.enemies.findIndex((e) => e.hp > 0);
    if (idx >= 0) this.targetIndex = idx;
  }

  private startPlayerCommand() {
    this.pickTarget();
    this.phase = 'command';
    this.timer = 0;
    this.enemyActing = -1;
    this.attackClock = 0;
    this.defendResult = 'none';
    this.defendButton = '';
    this.defendPerfect = false;
    this.defendPartnerResult = 'none';
    this.defendPartnerButton = '';
    this.defendPartnerPerfect = false;
    this.missKind = '';
    this.missTarget = '';
    this.hitGrade = '';
    this.moveId = '';
    this.cueAnim = 0;
    this.lastMoveProgress = 0;
    this.resolveTotal = 0;
    this.cues = [];
    this.cueIndex = 0;
    this.holding = false;
    this.telegraph = '';
    this.move = null;
    this.message = `${this.broDef(this.active).name}'s turn. Choose an action.`;
    this.cb.onSound('select');
  }

  /** Applies damage through a shielded enemy's extra shield; hammers strip shield twice as fast. */
  private damageEnemy(enemy: BattleEnemy, raw: number, kind: MoveKind | 'counter'): { hpLoss: number; absorbed: number } {
    let dmg = raw;
    let absorbed = 0;
    if (enemy.shield > 0) {
      const factor = kind === 'pull' ? 2 : 1;
      const shieldDmg = dmg * factor;
      if (shieldDmg <= enemy.shield) {
        enemy.shield -= shieldDmg;
        absorbed = dmg;
        dmg = 0;
      } else {
        const leftoverEffective = shieldDmg - enemy.shield;
        absorbed = Math.ceil(enemy.shield / factor);
        enemy.shield = 0;
        dmg = Math.max(0, Math.floor(leftoverEffective / factor));
      }
    }
    const hpLoss = Math.min(enemy.hp, dmg);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    return { hpLoss, absorbed };
  }

  /** Handles thief coin recovery and bomber chain explosions for every defeated enemy. */
  private resolveEnemyDeaths(notes: string[]): void {
    for (let guard = 0; guard < 12; guard++) {
      let changed = false;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp > 0) continue;
        if (e.def.traits?.includes('thief') && e.stolen > 0) {
          const amount = e.stolen;
          e.stolen = 0;
          this.cb.onRecover?.(amount);
          notes.push(`Recovered ${amount} coins!`);
          changed = true;
        }
        if (e.def.traits?.includes('bomber') && !e.exploded) {
          e.exploded = true;
          const dmg = Math.max(1, Math.round(e.maxHp * 0.25));
          const hits: { index: number; damage: number }[] = [];
          for (let j = 0; j < this.enemies.length; j++) {
            if (j === i) continue;
            const other = this.enemies[j];
            if (other.hp <= 0) continue;
            const before = other.hp;
            other.hp = Math.max(0, other.hp - dmg);
            hits.push({ index: j, damage: before - other.hp });
          }
          this.cb.onBoom?.(i, hits);
          notes.push(hits.length
            ? `${e.def.name} explodes! BOOM! (${hits.map((h) => `${this.enemies[h.index].def.name} -${h.damage}`).join(', ')})`
            : `${e.def.name} explodes! BOOM!`);
          changed = true;
        }
      }
      if (!changed) break;
    }
  }

  /** Promotes bosses that drop to 50% HP or below into phase 2 (enraged). */
  private checkEnrage(): string[] {
    const fresh: string[] = [];
    this.enemies.forEach((e, idx) => {
      if (e.def.boss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
        e.phase = 2;
        fresh.push(e.def.name);
        this.cb.onEnrage?.(idx, e.def.name);
      }
    });
    return fresh;
  }

  private resolveAttack() {
    const def = this.move;
    this.holding = false;
    this.missKind = '';
    this.lastMoveProgress = Math.min(1, (this.hitCount + this.cueAnim) / Math.max(1, this.neededHits));
    if (!def) {
      this.moveId = '';
      this.lastMoveProgress = 0;
      this.resolveTotal = 0.6;
      this.phase = 'resolve';
      this.timer = 0.6;
      this.resolveNext = 'enemyStart';
      return;
    }
    if (def.kind === 'power' && def.id === 'link_guard') {
      if (this.hitCount > 0) {
        const allPerfect = this.perfectHits === this.neededHits;
        this.hitGrade = allPerfect ? 'perfect' : this.okHits > 0 && !allPerfect ? 'ok' : 'good';
        this.shield = Math.min(2, this.shield + 1);
        this.spark = Math.min(100, this.spark + (allPerfect ? 10 : 5));
        this.message = allPerfect
          ? 'PERFECT LINK GUARD! Next enemy attack will be countered.'
          : 'LINK GUARD ready! Next enemy attack will be countered.';
        this.cb.onSound('counter');
        this.lastMoveProgress = 1;
      } else {
        this.hitGrade = 'miss';
        this.message = 'Link Guard slipped!';
        this.cb.onSound('miss');
      }
      this.resolveTotal = 0.75;
      this.phase = 'resolve';
      this.timer = 0.75;
      this.resolveNext = 'enemyStart';
      return;
    }
    const bro = this.activeBro;
    const total = Math.max(1, this.neededHits);
    const good = this.hitCount;
    const perfect = this.perfectHits;
    const ok = this.okHits;
    const quality = (perfect * 3 + (total - perfect - ok) * 2 + ok) / total;
    const grade: HitGrade = good <= 0 ? 'miss' : good < total ? 'ok' : perfect === total ? 'perfect' : quality >= 2 ? 'good' : 'ok';
    this.hitGrade = grade;
    let mult: number;
    if (good <= 0) mult = 0.6;
    else if (good < total) mult = 0.55 + 0.45 * (good / total);
    else if (total === 1) mult = grade === 'perfect' ? 1.5 + (this.bonus.perfect ?? 0) : grade === 'good' ? 1.15 : 1;
    else {
      mult = 1 + 0.18 * perfect;
      if (grade === 'perfect') mult += 0.12 + (this.bonus.perfect ?? 0);
      else if (grade === 'good') mult += 0.06;
    }

    const targets: number[] = [];
    if (def.targets === 'all') {
      this.enemies.forEach((e, i) => { if (e.hp > 0) targets.push(i); });
    } else {
      this.pickTarget();
      if (this.enemies[this.targetIndex]?.hp > 0) targets.push(this.targetIndex);
    }
    const element: Element | undefined = def.owner === 'nib' ? 'fire' : def.owner === 'tock' ? 'thunder' : undefined;
    const results: { idx: number; dmg: number; hpLoss: number; absorbed: number; weak: boolean; killed: boolean; spiky: boolean }[] = [];
    let statusApplied: StatusKind | null = null;
    let anySpiky = false;
    let linked = 0;
    // Solo moves (not Twin Arts or Spark Burst) leave or cash in a Link mark.
    const solo = def.kind !== 'twin' && def.kind !== 'spark';
    for (const idx of targets) {
      const enemy = this.enemies[idx];
      const base = def.power + bro.power * 1.2 + this.boost - enemy.defense * 0.6;
      let m = mult;
      if (solo && good > 0 && enemy.mark && enemy.mark !== MARK_BY[bro.id]) {
        m *= LINK_MULT;
        enemy.mark = null;
        linked++;
        this.cb.onLink?.(idx, bro.id);
      } else if (solo && good > 0) {
        enemy.mark = MARK_BY[bro.id];
      }
      const weak = Boolean(enemy.def.weak && (def.kind === enemy.def.weak || element === enemy.def.weak));
      const resist = Boolean(enemy.def.resist && (def.kind === enemy.def.resist || element === enemy.def.resist));
      if (weak) m *= 1.6;
      if (resist) m *= 0.5;
      const spiky = Boolean(enemy.def.traits?.includes('spiky') && (def.kind === 'kick' || def.id === 'spring_storm'));
      if (spiky) { m *= 0.25; anySpiky = true; }
      const dmg = Math.max(1, Math.round(base * m));
      const { hpLoss, absorbed } = this.damageEnemy(enemy, dmg, def.kind);
      if (good > 0 && def.status) {
        statusApplied = def.status;
        enemy.status = { kind: def.status, turns: def.status === 'stun' ? 1 : 2 };
        if (def.status === 'burn' || def.status === 'shock') {
          const tick = 4;
          enemy.hp = Math.max(0, enemy.hp - tick);
          this.cb.onHit?.(idx, tick, 'status');
        } else if (def.status === 'defdown') {
          enemy.defense = Math.max(0, enemy.defense - 4);
        }
      }
      results.push({ idx, dmg, hpLoss, absorbed, weak, killed: enemy.hp <= 0, spiky });
      this.cb.onHit?.(idx, hpLoss > 0 ? hpLoss : dmg, def.kind === 'pull' || def.kind === 'twin' || def.kind === 'spark' ? 'heavy' : 'hit');
    }
    const deathNotes: string[] = [];
    this.resolveEnemyDeaths(deathNotes);
    const enragedNow = this.checkEnrage();

    if (results.length === 0) {
      this.message = 'No target!';
    } else if (results.length === 1) {
      const r = results[0];
      const enemy = this.enemies[r.idx];
      if (r.absorbed > 0 && r.hpLoss <= 0) {
        this.message = `${def.name} struck ${enemy.def.name}'s shield for ${r.absorbed}!`;
      } else {
        this.message = `${def.name} dealt ${r.absorbed > 0 ? r.hpLoss : r.dmg} damage to ${enemy.def.name}!`;
        if (r.absorbed > 0) this.message += ` (${r.absorbed} absorbed by shield)`;
      }
      if (r.spiky) this.message += ' SPIKY!';
      if (r.weak) this.message += ' WEAK!';
      if (r.killed) this.message += ' Down!';
      if (statusApplied) this.message += ` ${statusApplied.toUpperCase()}!`;
    } else {
      const totalDmg = results.reduce((s, r) => s + (r.absorbed > 0 ? r.hpLoss : r.dmg), 0);
      this.message = `${def.name} hit all enemies for ${totalDmg} total!`;
      if (anySpiky) this.message += ' SPIKY!';
      if (this.enemies.some((e) => e.hp <= 0)) this.message += ' Some are down!';
      if (statusApplied) this.message += ` ${statusApplied.toUpperCase()}!`;
    }
    if (linked > 0) {
      this.links += linked;
      this.message = `LINK! ${this.message}`;
      this.spark = Math.min(100, this.spark + 8);
    }
    if (deathNotes.length) this.message += ` ${deathNotes.join(' ')}`;
    if (enragedNow.length) this.message += ` ${enragedNow.join(' and ')} ENRAGED!`;
    if (good > 0 && perfect === total) this.spark = Math.min(100, this.spark + 5);
    if (def.kind === 'twin' && good > 0) {
      const uses = (this.twinUses[def.id] ?? 0) + 1;
      this.twinUses[def.id] = uses;
      this.cb.onTwinUse?.(def.id, uses, twinRankForUses(uses));
    }
    this.cb.onSound(def.kind === 'pull' || def.kind === 'twin' || def.kind === 'spark' ? 'heavy' : 'hit');
    this.bp = Math.min(BP_MAX, this.bp + (grade === 'perfect' ? 2 : 1) + (linked > 0 ? LINK_GAIN : 0));
    this.resolveTotal = 0.85;
    this.phase = 'resolve';
    this.timer = 0.85;
    this.resolveNext = 'enemyStart';
  }

  private cueButtonFor(target: 'active' | 'partner'): CueButton | '' {
    let found: CueButton | '' = '';
    for (const c of this.cues) {
      const t: 'active' | 'partner' = c.target === 'partner' ? 'partner' : 'active';
      if (t === target) found = c.button;
    }
    return found;
  }

  private resolveDefend() {
    const enemy = this.enemies[this.enemyActing];
    const activeBro = this.activeBro;
    const partnerBro = this.partnerBro;
    const hasDistinctPartner = partnerBro.id !== activeBro.id;
    this.holding = false;
    this.missKind = '';
    this.resolveTotal = 0.75;
    const activeButton: CueButton = this.cueButtonFor('active') || 'a';
    const partnerButton: CueButton | '' = hasDistinctPartner ? this.cueButtonFor('partner') : '';
    this.defendButton = activeButton;
    this.defendPartnerButton = partnerButton;
    if (!enemy) {
      this.defendResult = 'none';
      this.defendPerfect = false;
      this.defendPartnerResult = 'none';
      this.defendPartnerPerfect = false;
      this.phase = 'resolve';
      this.timer = 0.4;
      this.resolveNext = 'nextEnemy';
      return;
    }
    const activeNeed = this.defendActiveNeed || this.cues.filter((c) => c.target !== 'partner').length;
    const partnerNeed = hasDistinctPartner
      ? (this.defendPartnerNeed || this.cues.filter((c) => c.target === 'partner').length)
      : 0;
    const activeSuccess = activeNeed > 0 && !this.missedActive && this.activeHits >= activeNeed;
    const activeAllPerfect = activeSuccess && this.activePerfect === activeNeed;
    const partnerSuccess = partnerNeed > 0 && !this.missedPartner && this.partnerHits >= partnerNeed;
    const partnerAllPerfect = partnerSuccess && this.partnerPerfect === partnerNeed;
    const activeFailed = activeNeed > 0 && !activeSuccess;
    const partnerFailed = partnerNeed > 0 && !partnerSuccess;
    const anyFail = activeFailed || partnerFailed;
    this.hitGrade = anyFail
      ? 'miss'
      : activeAllPerfect && (partnerNeed === 0 || partnerAllPerfect)
        ? 'perfect'
        : 'good';

    let activeCounter = 0;
    let partnerCounter = 0;
    if (activeSuccess) {
      activeCounter = Math.max(1, Math.round((7 + activeBro.power * 0.8 + this.boost) * (1 + 0.25 * this.activePerfect)));
      this.damageEnemy(enemy, activeCounter, 'counter');
      this.cb.onHit?.(this.enemyActing, activeCounter, 'counter');
      this.spark = Math.min(100, this.spark + (activeAllPerfect ? 14 : 8));
    }
    if (partnerSuccess) {
      partnerCounter = Math.max(1, Math.round((7 + partnerBro.power * 0.8 + this.boost) * (1 + 0.25 * this.partnerPerfect)));
      this.damageEnemy(enemy, partnerCounter, 'counter');
      this.cb.onHit?.(this.enemyActing, partnerCounter, 'counter');
      this.spark = Math.min(100, this.spark + (partnerAllPerfect ? 14 : 8));
    }
    this.defendResult = activeNeed > 0 ? (activeSuccess ? (activeButton === 'b' ? 'parry' : 'dodge') : 'hit') : 'none';
    this.defendPerfect = activeSuccess && activeAllPerfect;
    this.defendPartnerResult = partnerNeed > 0 ? (partnerSuccess ? (partnerButton === 'b' ? 'parry' : 'dodge') : 'hit') : 'none';
    this.defendPartnerPerfect = partnerSuccess && partnerAllPerfect;

    const stunFactor = enemy.status?.kind === 'stun' ? 0.6 : 1;
    const rageFactor = enemy.phase === 2 ? 1.2 : 1;
    const diffFactor = DIFFICULTY[this.difficulty].enemyDamage;
    const hitDamage = (bro: BroState) => Math.max(1, Math.round((enemy.def.attack - bro.defense * 0.45) * stunFactor * rageFactor * diffFactor));
    let activeDmg = 0;
    let partnerDmg = 0;
    if (activeFailed) {
      activeDmg = hitDamage(activeBro);
      activeBro.hp = Math.max(0, activeBro.hp - activeDmg);
      if (activeBro.hp <= 0) { activeBro.fainted = true; activeBro.hp = 0; }
      this.cb.onHeroHit?.(activeBro.id, activeDmg);
    }
    if (partnerFailed) {
      partnerDmg = hitDamage(partnerBro);
      partnerBro.hp = Math.max(0, partnerBro.hp - partnerDmg);
      if (partnerBro.hp <= 0) { partnerBro.fainted = true; partnerBro.hp = 0; }
      this.cb.onHeroHit?.(partnerBro.id, partnerDmg);
    }
    let activeSteal = 0;
    let partnerSteal = 0;
    if (enemy.hp > 0 && enemy.def.traits?.includes('thief')) {
      // Thieves only keep coins if they survive the counterattack.
      if (activeFailed) { activeSteal = 6; enemy.stolen += 6; this.cb.onSteal?.(6); }
      if (partnerFailed) { partnerSteal = 6; enemy.stolen += 6; this.cb.onSteal?.(6); }
    }

    const notes: string[] = [];
    this.resolveEnemyDeaths(notes);
    const enragedNow = this.checkEnrage();
    const enemyDown = enemy.hp <= 0;
    const downSuffix = enemyDown ? ' Down!' : '';
    if (partnerNeed <= 0) {
      if (activeSuccess) {
        this.message = `${activeAllPerfect ? 'PERFECT GUARD! ' : 'DODGE! '}Countered ${enemy.def.name} for ${activeCounter}!${downSuffix}`;
      } else {
        this.message = `${enemy.def.name}${enemy.phase === 2 ? ' (ENRAGED)' : ''} hit ${this.broDef(activeBro.id).name}! -${activeDmg} HP`;
        if (activeSteal > 0) this.message += ` Stole ${activeSteal} coins!`;
      }
    } else {
      const segs: string[] = [];
      const activeName = this.broDef(activeBro.id).name;
      const partnerName = this.broDef(partnerBro.id).name;
      if (activeNeed > 0) {
        if (activeSuccess) {
          segs.push(`${activeAllPerfect ? 'PERFECT GUARD! ' : 'DODGE! '}${activeName} countered ${enemy.def.name} for ${activeCounter}!`);
        } else {
          segs.push(`${enemy.def.name}${enemy.phase === 2 ? ' (ENRAGED)' : ''} hit ${activeName}! -${activeDmg} HP${activeSteal > 0 ? ` Stole ${activeSteal} coins!` : ''}`);
        }
      }
      if (partnerNeed > 0) {
        if (partnerSuccess) {
          segs.push(`${partnerName}: ${partnerAllPerfect ? 'PERFECT GUARD!' : partnerButton === 'b' ? 'PARRY!' : 'DODGE!'} Countered ${enemy.def.name} for ${partnerCounter}!`);
        } else {
          segs.push(`${partnerName}: ${enemy.def.name}${enemy.phase === 2 ? ' (ENRAGED)' : ''} hit ${partnerName}! -${partnerDmg} HP${partnerSteal > 0 ? ` Stole ${partnerSteal} coins!` : ''}`);
        }
      }
      this.message = segs.join(' · ') + downSuffix;
    }
    if (notes.length) this.message += ` ${notes.join(' ')}`;
    if (enragedNow.length) this.message += ` ${enragedNow.join(' and ')} ENRAGED!`;

    if (activeSuccess || partnerSuccess) this.cb.onSound('counter');
    if (activeFailed || partnerFailed) this.cb.onSound('hurt');
    this.phase = 'resolve';
    this.timer = 0.75;
    this.resolveNext = 'nextEnemy';
  }

  private beginNextEnemy() {
    while (this.enemyQueue.length) {
      const idx = this.enemyQueue.shift()!;
      const enemy = this.enemies[idx];
      if (!enemy || enemy.hp <= 0) continue;
      this.enemyActing = -1;
      if (enemy.status) {
        const kind = enemy.status.kind;
        if (kind === 'burn' || kind === 'shock') {
          const tick = 3;
          enemy.hp = Math.max(0, enemy.hp - tick);
          this.cb.onHit?.(idx, tick, 'status');
          enemy.status.turns -= 1;
          if (enemy.status.turns <= 0) enemy.status = null;
          if (enemy.hp <= 0) {
            const notes: string[] = [];
            this.resolveEnemyDeaths(notes);
            this.message = `${enemy.def.name} is overcome by ${kind}!${notes.length ? ' ' + notes.join(' ') : ''}`;
            this.cb.onSound('hit');
            continue;
          }
          const enragedByTick = this.checkEnrage();
          if (enragedByTick.length) this.message = `${enragedByTick.join(' and ')} ENRAGED!`;
        } else if (kind === 'stun') {
          enemy.status.turns -= 1;
          if (enemy.status.turns <= 0) enemy.status = null;
          this.message = `${enemy.def.name} is stunned and loses its turn!`;
          this.cb.onSound('miss');
          this.resolveTotal = 0.65;
          this.phase = 'resolve';
          this.timer = 0.65;
          this.resolveNext = 'nextEnemy';
          return;
        } else {
          enemy.status.turns -= 1;
          if (enemy.status.turns <= 0) enemy.status = null;
        }
      }
      if (enemy.def.traits?.includes('healer')) {
        const wounded = this.enemies
          .map((e, i) => ({ e, i }))
          .filter(({ e }) => e.hp > 0 && e.hp < e.maxHp * 0.7)
          .sort((a, b) => (a.e.hp / a.e.maxHp) - (b.e.hp / b.e.maxHp) || a.i - b.i);
        if (wounded.length) {
          const target = wounded[0];
          const heal = Math.min(target.e.maxHp - target.e.hp, Math.max(1, Math.round(target.e.maxHp * 0.18)));
          target.e.hp += heal;
          this.cb.onHeal?.(target.i, heal, idx);
          this.message = `${enemy.def.name} mends ${target.e.def.name} for +${heal} HP!`;
          this.cb.onSound('heal');
          this.resolveTotal = 0.75;
          this.phase = 'resolve';
          this.timer = 0.75;
          this.resolveNext = 'nextEnemy';
          return;
        }
      }
      if (this.shield > 0) {
        this.shield -= 1;
        this.hitGrade = 'perfect';
        const dmg = Math.round(10 + this.activeBro.power * 0.7);
        this.damageEnemy(enemy, dmg, 'counter');
        this.cb.onHit?.(idx, dmg, 'counter');
        const notes: string[] = [];
        this.resolveEnemyDeaths(notes);
        this.message = `LINK GUARD! Countered ${enemy.def.name} for ${dmg}!${enemy.hp <= 0 ? ' Down!' : ''}`;
        if (notes.length) this.message += ` ${notes.join(' ')}`;
        const enragedNow = this.checkEnrage();
        if (enragedNow.length) this.message += ` ${enragedNow.join(' and ')} ENRAGED!`;
        this.cb.onSound('counter');
        this.spark = Math.min(100, this.spark + 6);
        if (this.allEnemiesDown()) { this.victory(); return; }
        this.phase = 'resolve';
        this.timer = 0.75;
        this.resolveNext = 'nextEnemy';
        return;
      }
      const enraged = enemy.phase === 2;
      const attack = enemy.def.attackMove;
      const cues = this.defenseCuesFor(enemy.def, enraged);
      const hintPartner = this.broDef(this.partnerBro.id).name;
      const hint = cues.map((c) => `${c.target === 'partner' ? `${hintPartner}: ` : ''}${c.button.toUpperCase()} ${c.label}`).join(' → ');
      this.attackClock = 0;
      this.enemyActing = idx;
      this.defendResult = 'none';
      this.defendButton = '';
      this.defendPerfect = false;
      this.defendPartnerResult = 'none';
      this.defendPartnerButton = '';
      this.defendPartnerPerfect = false;
      this.hitGrade = '';
      this.missKind = '';
      this.missTarget = '';
      this.moveId = '';
      this.lastMoveProgress = 0;
      this.telegraph = enemy.def.telegraph.toUpperCase();
      this.phase = 'enemy';
      this.timer = 0;
      this.cues = [];
      this.cueIndex = 0;
      this.holding = false;
      this.message = `${enemy.def.name}${enraged ? ' [ENRAGED]' : ''} uses ${attack?.name ?? 'ATTACK'}! ${hint}`;
      this.cb.onSound('warn');
      return;
    }
    if (this.allEnemiesDown()) { this.victory(); return; }
    if (this.allBrosDown()) { this.defeat(); return; }
    this.advanceActive();
    this.startPlayerCommand();
  }

  update(dt: number) {
    if (this.phase === 'intro') {
      this.timer += dt;
      if (this.timer > 1.1) {
        this.phase = 'command';
        this.timer = 0;
        this.message = `${this.broDef(this.active).name}'s turn. Choose an action.`;
      }
      return;
    }
    if (this.phase === 'timing' || this.phase === 'defend') {
      if (this.phase === 'defend') this.attackClock += dt;
      const cue = this.currentCue();
      if (!cue) return;
      const speed = cue.speed ?? 1;
      this.cursor += this.cursorDir * dt / (TIMING_CYCLE * speed);
      if (this.cursor >= 1) { this.cursor = 1; this.cursorDir = -1; }
      if (this.cursor <= 0) { this.cursor = 0; this.cursorDir = 1; }
      if (this.phase === 'timing') this.cueAnim = Math.max(this.cueAnim, Math.min(1, this.cursor / 0.5));
      if (cue.kind === 'hold') {
        if (this.holding && this.cursor > this.windowEnd + 0.16) {
          this.handleMiss('Released too late!', 'late');
          return;
        }
        if (!this.holding && this.cursor > this.windowEnd + 0.04) {
          this.handleMiss('Too late!', 'late');
          return;
        }
      } else {
        this.cueTimer += dt;
        if (this.cueTimer > 3.4) {
          this.handleMiss('Too slow!', 'slow');
          return;
        }
      }
      return;
    }
    if (this.phase === 'resolve') {
      this.timer -= dt;
      if (this.timer > 0) return;
      if (this.resolveNext === 'enemyStart') {
        if (this.allEnemiesDown()) { this.victory(); return; }
        if (this.allBrosDown()) { this.defeat(); return; }
        this.enemyQueue = this.enemies.map((_, i) => i).filter((i) => this.enemies[i].hp > 0);
        this.phase = 'enemy';
        this.timer = 0;
        this.beginNextEnemy();
        return;
      }
      if (this.resolveNext === 'nextEnemy') {
        if (this.allEnemiesDown()) { this.victory(); return; }
        if (this.allBrosDown()) { this.defeat(); return; }
        this.beginNextEnemy();
        return;
      }
      return;
    }
    if (this.phase === 'enemy') {
      this.timer += dt;
      this.attackClock += dt;
      if (this.timer > ENEMY_WINDUP) {
        const enemy = this.enemies[this.enemyActing];
        if (!enemy || enemy.hp <= 0) {
          this.phase = 'resolve';
          this.timer = 0.1;
          this.resolveNext = 'nextEnemy';
          return;
        }
        const enraged = enemy.phase === 2;
        let cues = this.defenseCuesFor(enemy.def, enraged);
        const partner = this.partnerBro;
        if (partner.id === this.active || partner.fainted || partner.hp <= 0) {
          cues = cues.filter((c) => c.target !== 'partner');
        }
        this.defendActiveNeed = cues.filter((c) => c.target !== 'partner').length;
        this.defendPartnerNeed = cues.filter((c) => c.target === 'partner').length;
        this.phase = 'defend';
        this.startCues(cues);
        this.cursor = 0;
        this.defendPartnerResult = 'none';
        this.defendPartnerButton = '';
        this.defendPartnerPerfect = false;
        const cue = this.currentCue()!;
        const partnerPrefix = cue.target === 'partner' ? `${this.broDef(this.partnerBro.id).name}: ` : '';
        this.message = `${enemy.def.name}${enraged ? ' [ENRAGED]' : ''}: ${enemy.def.attackMove?.name ?? 'ATTACK'}! ${partnerPrefix}${cue.label} — ${cue.kind === 'hold' ? 'hold & release ' : 'press '}${cue.button.toUpperCase()}`;
      }
      return;
    }
  }

  private victory() {
    this.phase = 'victory';
    this.enemyActing = -1;
    this.moveId = '';
    this.resolveTotal = 0;
    this.defendResult = 'none';
    this.defendPartnerResult = 'none';
    this.hitGrade = '';
    for (const e of this.enemies) e.hp = 0;
    const enemyIds = this.enemies.map((e) => e.def.id);
    const totalXp = this.enemies.reduce((s, e) => s + e.def.xp, 0);
    const names = this.enemies.map((e) => e.def.name).join(', ');
    this.message = `${names} defeated! +${totalXp} XP`;
    this.cb.onSound('victory');
    for (const b of this.bros) {
      if (b.fainted) continue;
      b.xp += totalXp;
      while (b.level < MAX_LEVEL && b.xp >= b.level * XP_PER_LEVEL) {
        b.xp -= b.level * XP_PER_LEVEL;
        b.level++;
        b.maxHp += 6;
        b.hp = b.maxHp;
        this.levelUps++;
        this.pendingLevel = true;
      }
    }
    this.cb.onEnd({ won: true, xp: totalXp, levelUps: this.levelUps, enemyIds });
  }

  private defeat() {
    this.phase = 'defeat';
    this.enemyActing = -1;
    this.moveId = '';
    this.resolveTotal = 0;
    this.defendResult = 'none';
    this.defendPartnerResult = 'none';
    this.hitGrade = '';
    for (const b of this.bros) { b.hp = 0; b.fainted = true; }
    this.message = 'The Cogmice are down...';
    this.cb.onEnd({ won: false, xp: 0, levelUps: this.levelUps, enemyIds: this.enemies.map((e) => e.def.id) });
  }

  chooseLevelStat(stat: 'power' | 'defense' | 'speed') {
    if (!this.pendingLevel) return;
    const b = this.activeBro;
    if (stat === 'power') b.power += 2;
    if (stat === 'defense') b.defense += 2;
    if (stat === 'speed') b.speed += 2;
    this.pendingLevel = false;
    this.message = `LEVEL UP! ${this.broDef(this.active).name}'s ${stat.toUpperCase()} increased.`;
  }
}
