export const ENVIRONMENTS = [
  'valley',
  'ascent',
  'archive',
  'shore',
  'sea',
  'carnival',
  'dawn',
] as const;

export type EnvironmentKind = (typeof ENVIRONMENTS)[number];

export const ACTIONS = [
  'idle',
  'stand',
  'sit',
  'float',
  'hover',
  'kneel',
  'sleep',
  'row',
  'sing',
  'dance',
  'write',
  'cower',
  'walk',
  'run',
  'fly',
  'dash',
  'drift',
  'show',
  'hide',
  'look',
  'point',
  'point_up',
  'raise_arms',
  'open_arms',
  'present',
  'cry',
  'laugh',
  'shock',
  'sniff',
  'pour',
  'spin',
  'stumble',
  'shiver',
  'tremble',
  'sigh',
  'face',
  'turn_camera',
  'faint',
  'wipe_tear',
] as const;

export type ActionName = (typeof ACTIONS)[number];

export const SPEAKERS = [
  'ASTOLFO',
  'GIOVANNI',
  'INDICE',
  'ORLANDO',
  'PASTORE',
  'CORO',
  'DIMENTICATORE',
] as const;

export type SpeakerId = (typeof SPEAKERS)[number];

export const SFX_NAMES = [
  'thunder',
  'letter_whoosh',
  'letter_burst',
  'crash',
  'impact',
  'whoosh',
  'footstep',
  'comet_ignite',
  'chariot_roll',
  'wind_gust',
  'paper_flutter',
  'chime',
  'bell',
  'bottle_clink',
  'quill',
  'stamp',
  'sea_surf',
  'whale_song',
  'whale_groan',
  'splash',
  'row',
  'lantern_light',
  'sparkle',
  'magic_gliss',
  'crowd_cheer',
  'carnival_horn',
  'confetti_pop',
  'laugh_small',
  'sniff',
  'pour',
  'heartbeat',
  'thud',
  'applause',
  'swallow_flock',
  'gate_rumble',
  'glass_ting',
  'bottle_open',
  'deep_drone',
  'tear_drop',
  'crackle',
] as const;

export type SfxName = (typeof SFX_NAMES)[number];

export const AMBIENCES = [
  'valleyStorm',
  'nightSky',
  'chariotFire',
  'lunarArchive',
  'lunarWind',
  'oblivionShore',
  'oblivionSea',
  'carnivalNight',
  'dawnCalm',
  'silence',
] as const;

export type AmbienceId = (typeof AMBIENCES)[number];

export interface DialogueLineData {
  speaker: SpeakerId;
  text: string;
  duration?: number;
  pauseAfter?: number;
}

export interface ActionData {
  at?: number;
  character: string;
  action: ActionName;
  from?: string;
  to?: string;
  mark?: string;
  duration?: number;
  face?: string;
}

export interface SfxData {
  at: number;
  name: SfxName;
  gain?: number;
}

export interface CutData {
  /** Cut just before this dialogue line (0-based) starts. */
  line?: number;
  /** Or cut at this many seconds into the beat. */
  at?: number;
  camera: string;
}

export interface BeatData {
  id: string;
  scene?: EnvironmentKind;
  camera: string;
  /** Additional cuts inside the beat (shot/reverse-shot, inserts). */
  cuts?: CutData[];
  duration?: number;
  tail?: number;
  dialogueDelay?: number;
  dialogue?: DialogueLineData[];
  actions?: ActionData[];
  sfx?: SfxData[];
  ambience?: AmbienceId;
}

export interface ActData {
  id: string;
  number: string;
  title: string;
  subtitle?: string;
  scene: EnvironmentKind;
  beats: BeatData[];
}

export interface ScreenplayData {
  title: string;
  subtitle: string;
  acts: ActData[];
}

export type Vec3Tuple = [number, number, number];
export type EaseName = 'linear' | 'smooth' | 'in' | 'out' | 'inOut';

export type VecSpec =
  | Vec3Tuple
  | string
  | { character: string; offset?: Vec3Tuple };

export interface CameraShotData {
  environment: EnvironmentKind;
  position: VecSpec;
  target: VecSpec;
  positionTo?: VecSpec;
  targetTo?: VecSpec;
  fov?: number;
  ease?: EaseName;
  shake?: number;
  /** Handheld drift amplitude in metres. 0/undefined = locked-off camera. */
  handheld?: number;
  /** Camera-side soft key on faces (0 = off). Defaults per shot size. */
  faceLight?: number;
  /** Shot size for the shot list: EWS, WS, MS, MCU, CU, ECU, OTS, POV, INSERT. */
  size?: string;
  /** Why the shot exists and why it moves (or not). */
  note?: string;
}

export interface CameraCuesData {
  shots: Record<string, CameraShotData>;
}

export interface CompiledDialogue {
  id: string;
  start: number;
  end: number;
  speaker: SpeakerId;
  text: string;
  actId: string;
  beatId: string;
  stageId: string;
  scene: EnvironmentKind;
  duration: number;
  pauseAfter: number;
}

export interface CompiledAction {
  character: string;
  action: ActionName;
  start: number;
  duration: number;
  end: number;
  stageId: string;
  actId: string;
  beatId: string;
  from?: string;
  to?: string;
  mark?: string;
  face?: string;
}

export interface CompiledSfx {
  time: number;
  name: SfxName;
  gain: number;
  stageId: string;
  actId: string;
}

export interface CompiledShot {
  camera: string;
  start: number;
  end: number;
}

export interface CompiledBeat {
  id: string;
  actId: string;
  stageId: string;
  scene: EnvironmentKind;
  camera: string;
  start: number;
  duration: number;
  end: number;
  /** Camera segments covering the whole beat, in order. */
  shots: CompiledShot[];
}

export interface CompiledAct {
  id: string;
  number: string;
  title: string;
  scene: EnvironmentKind;
  start: number;
  duration: number;
  end: number;
}

export interface CompiledStage {
  id: string;
  kind: EnvironmentKind;
  actId: string;
  start: number;
  end: number;
  beats: CompiledBeat[];
}

export interface AmbienceEvent {
  time: number;
  ambience: AmbienceId;
  stageId: string;
  actId: string;
}

export interface TitleCardEvent {
  actId: string;
  number: string;
  title: string;
  start: number;
  end: number;
}

export interface Caption {
  start: number;
  end: number;
  speaker: SpeakerId;
  text: string;
  scene: EnvironmentKind;
  actId: string;
  beatId: string;
}

export interface CompiledFilm {
  title: string;
  subtitle: string;
  duration: number;
  acts: CompiledAct[];
  stages: CompiledStage[];
  beats: CompiledBeat[];
  dialogue: CompiledDialogue[];
  actions: CompiledAction[];
  sfx: CompiledSfx[];
  ambiences: AmbienceEvent[];
  captions: Caption[];
  titleCards: TitleCardEvent[];
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  message: string;
}
