/** Chooses the clip and the frame of every character from what it is doing in the simulation. */
import { RIG_OF, UNIT_SCALE } from '../core/actions';
import { TICK_DT, TILE_SIZE } from '../core/config';
import type { Unit, UnitKind } from '../core/types';
import type { World } from '../sim/World';
import type { ClipMeta, UnitHeader } from './gl/pack';

/** Pieces of the models that can be switched on, in the order used by blender/ck/people.py. */
export enum Part {
  VarA = 1, VarB, Axe, Pick, Hammer, Sickle, Basket, Logs, SackGold, SackStone, SeedBag, Tier1, Tier2, Tier3, Weapon, Shield, HelmA, HelmB, Club,
}
const bit = (part: Part) => 1 << (part - 1);
/** Weapons and armour of the three Ages. */
const SOLDIER = [0, bit(Part.Tier1) | bit(Part.Weapon) | bit(Part.HelmA), bit(Part.Tier2) | bit(Part.Weapon) | bit(Part.HelmA), bit(Part.Tier3) | bit(Part.Weapon) | bit(Part.HelmB)];
const TOOL: Record<string, Part> = { chop: Part.Axe, mine: Part.Pick, hammer: Part.Hammer, hammer_low: Part.Hammer, reap: Part.Sickle, gather: Part.Basket, sow: Part.SeedBag, club: Part.Club };

const PREFIX: Partial<Record<UnitKind, string>> = { militia: 'm_', spearman: 's_', archer: 'a_' };

export interface Pose {
  frame: number;
  previous: number;
  blend: number;
  mask: number;
}

interface State {
  clip: string;
  frame: number;
  previous: number;
  /** Seconds left of the cross-fade and its full length. */
  fade: number;
  length: number;
  since: number;
  /** Smoothed ground speed (tiles/s). */
  pace: number;
  gait: string;
  seen: number;
  tool: number;
}

export class UnitAnimator {
  private readonly states = new Map<number, State>();
  private readonly pose: Pose = { frame: 0, previous: 0, blend: 0, mask: 0 };

  constructor(private readonly rigs: UnitHeader['rigs']) {}

  reset(): void {
    this.states.clear();
  }

  sweep(now: number): void {
    for (const [id, state] of this.states) if (now - state.seen > 3) this.states.delete(id);
  }

  /** `rt`: the moment being drawn, a little behind the simulation; `clock`: seconds for idle movement. */
  evaluate(unit: Unit, world: World, rt: number, alpha: number, clock: number, dt: number): Pose {
    const rig = RIG_OF[unit.kind];
    const clips = this.rigs[rig]!.clips;
    let state = this.states.get(unit.id);
    if (!state) {
      state = { clip: '', frame: 0, previous: 0, fade: 0, length: 1, since: clock, pace: unit.speed, gait: '', seen: clock, tool: 0 };
      this.states.set(unit.id, state);
    }
    const jumped = clock - state.seen > 0.5;
    state.seen = clock;
    const { clip, t, fade } = this.choose(unit, world, rt, alpha, clock, dt, state, clips);
    const meta = clips[clip] ?? clips.idle!;
    const share = meta.loop ? t - Math.floor(t) : Math.min(1, Math.max(0, t));
    const frame = meta.start + Math.min(share * meta.n, meta.n - 0.001);
    if (clip !== state.clip) {
      // Carry on from the pose on screen, even in the middle of another change.
      state.previous = state.frame || frame;
      state.fade = state.length = state.clip && !jumped ? fade : 0;
      state.clip = clip;
      state.since = clock;
    }
    state.frame = frame;
    state.fade = Math.max(0, state.fade - dt);
    const k = state.length > 0 ? state.fade / state.length : 0;
    this.pose.frame = frame;
    this.pose.previous = state.previous;
    this.pose.blend = k * k * (3 - 2 * k);
    this.pose.mask = this.mask(unit, world, state);
    return this.pose;
  }

  private choose(
    unit: Unit, world: World, rt: number, alpha: number, clock: number, dt: number, state: State, clips: Record<string, ClipMeta>,
  ): { clip: string; t: number; fade: number } {
    const prefix = PREFIX[unit.kind] ?? '';
    const has = (name: string) => name in clips;
    const human = RIG_OF[unit.kind] === 'human';
    if (unit.phase === 'dead') {
      const clip = human ? (unit.id % 5 < 3 ? 'death_back' : 'death_front') : 'death';
      return { clip, t: (rt - unit.diedAt) / clips[clip]!.dur, fade: 0.12 };
    }
    if (unit.act && has(unit.act) && !(world.gameOver && rt > unit.actEnd)) {
      return { clip: unit.act, t: Math.min(0.9999, Math.max(0, (rt - unit.actAt) / (unit.actEnd - unit.actAt))), fade: 0.16 };
    }
    state.pace += (unit.speed - state.pace) * Math.min(1, dt * 12);
    if (!world.gameOver && (unit.speed > 0.05 || (state.pace > 0.35 && unit.phase === 'move'))) {
      const metres = (unit.travel - unit.speed * TICK_DT * (1 - alpha)) * TILE_SIZE;
      const pace = (state.pace * TILE_SIZE) / UNIT_SCALE;
      let clip: string;
      if (!human) {
        if (unit.kind === 'ram') clip = 'walk';
        else {
          const up = state.gait === 'gallop' || state.gait === 'charge';
          clip = pace > (up ? 4.3 : 4.9) ? (unit.autoTargetId ? 'charge' : 'gallop') : pace > (state.gait === 'walk' ? 2.2 : 1.8) ? 'trot' : 'walk';
        }
      } else if (unit.kind === 'villager' && unit.carryAmount > 0.5 && unit.phase !== 'gather') {
        clip = unit.carrying === 'wood' ? 'carry_logs' : unit.carrying === 'food' ? 'carry_basket' : 'carry_sack';
      } else clip = prefix + (pace > (state.gait === 'run' ? 2.45 : 2.75) ? 'run' : 'walk');
      state.gait = clip.endsWith('run') ? 'run' : clip;
      const stride = (clips[clip]!.stride ?? 1.5) * UNIT_SCALE;
      return { clip, t: metres / stride, fade: 0.2 };
    }
    state.gait = '';
    // Between one blow and the next the worker keeps the tool in hand.
    if (!world.gameOver && (unit.phase === 'gather' || unit.phase === 'build') && clock - state.since < 6 && state.clip && TOOL[state.clip]) {
      return { clip: state.clip, t: (state.frame - clips[state.clip]!.start) / clips[state.clip]!.n, fade: 0.15 };
    }
    if (rt - unit.lastDamageAt < 0.42 && has('hurt') && unit.lastDamageAt > 0) return { clip: 'hurt', t: (rt - unit.lastDamageAt) / 0.42, fade: 0.08 };
    const beat = clock + unit.id * 1.37;
    const loop = (clip: string, fade = 0.25) => ({ clip, t: beat / clips[clip]!.dur, fade });
    if (world.gameOver && world.winner === unit.owner) return loop(human && unit.id % 2 ? 'cheer_free' : has('cheer') ? 'cheer' : 'idle');
    if (unit.phase === 'attack' && human && unit.kind !== 'villager') return loop(unit.kind === 'spearman' ? 's_guard' : unit.kind === 'militia' ? 'm_idle' : 'a_idle', 0.18);
    if (unit.kind === 'spearman' && unit.stance === 'standground') return loop('s_brace');
    if (unit.kind === 'villager') {
      // Now and then someone wipes the brow or stretches, never all together.
      const slot = Math.floor(beat / 5);
      const mood = (slot * 7919 + unit.id * 104729) % 9;
      if (mood === 0 || mood === 1) {
        const clip = mood ? 'idle_stretch' : 'idle_wipe';
        return { clip, t: Math.min(0.999, (beat - slot * 5) / clips[clip]!.dur), fade: 0.3 };
      }
    }
    return loop(has(`${prefix}idle`) ? `${prefix}idle` : 'idle');
  }

  private mask(unit: Unit, world: World, state: State): number {
    if (unit.kind === 'ram') return -1 >>> 8;
    if (unit.kind !== 'villager') {
      const age = world.economies[unit.owner].age;
      return SOLDIER[age]!;
    }
    let mask = unit.id % 2 ? bit(Part.VarA) : bit(Part.VarB);
    const loaded = unit.carryAmount > 0.5 && !(unit.act && TOOL[unit.act]) && unit.phase !== 'gather' && !(unit.actKind === 'drop' && unit.actDone);
    if (loaded || (unit.actKind === 'drop' && !unit.actDone)) {
      state.tool = 0;
      return mask | bit(unit.carrying === 'wood' ? Part.Logs : unit.carrying === 'food' ? Part.Basket : unit.carrying === 'gold' ? Part.SackGold : Part.SackStone);
    }
    if (unit.phase === 'dead') return mask;
    const act = TOOL[unit.act];
    if (act) state.tool = act;
    else if (unit.task?.type === 'gather') {
      const node = world.nodes.get(unit.task.nodeId);
      if (node && unit.phase !== 'gather') state.tool = node.id < 0 ? Part.Sickle : node.resource === 'wood' ? Part.Axe : node.resource === 'food' ? Part.Basket : Part.Pick;
    } else if (unit.task?.type === 'build') state.tool = Part.Hammer;
    else if (unit.phase === 'attack' || unit.task?.type === 'attack') state.tool = Part.Club;
    else state.tool = 0;
    if (state.tool) mask |= bit(state.tool);
    return mask;
  }
}
