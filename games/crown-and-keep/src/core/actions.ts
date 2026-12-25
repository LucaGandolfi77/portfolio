/** Clip lengths and impact moments, exported by the Blender build so that rules and pictures share one clock. */
import data from './clipTimes.json';
import type { BuildingKind, ResourceType, UnitKind } from './types';

export interface ClipTime {
  dur: number;
  /** Share of the clip at which the tool, blade or arrow lands. */
  hit?: number;
  /** Metres covered by one cycle of a walking clip. */
  stride?: number;
}

export type RigName = 'human' | 'mounted' | 'animal' | 'ram';
const times = data as Record<RigName, Record<string, ClipTime>>;

export const RIG_OF: Record<UnitKind, RigName> = {
  villager: 'human',
  militia: 'human',
  spearman: 'human',
  archer: 'human',
  scout: 'mounted',
  ram: 'ram',
};

/** Size of the characters compared with the models: small people read better a little larger than the houses. */
export const UNIT_SCALE = 1.12;

export function clipTime(rig: RigName, clip: string): ClipTime {
  return times[rig][clip] ?? { dur: 1 };
}

export const GATHER_CLIP: Record<ResourceType, string> = { wood: 'chop', food: 'gather', gold: 'mine', stone: 'mine' };
export const DROP_CLIP: Record<ResourceType, string> = { wood: 'drop_logs', food: 'drop_basket', gold: 'drop_sack', stone: 'drop_sack' };

/** How far from the centre of a deposit a worker stands so that the tool really touches it (tiles). */
export const WORK_DISTANCE: Record<ResourceType, number> = { wood: 0.66, food: 0.56, gold: 0.82, stone: 0.82 };

export const ATTACK_CLIPS: Record<UnitKind, readonly string[]> = {
  villager: ['club'],
  militia: ['m_slash', 'm_thrust'],
  spearman: ['s_thrust'],
  archer: ['a_shoot'],
  scout: ['strike'],
  ram: ['strike'],
};

/** Height from which a building shoots (metres). */
export const SHOT_HEIGHT: Partial<Record<BuildingKind, number>> = { towncenter: 4.6, tower: 4.0 };
