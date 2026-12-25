export type Lang = 'it' | 'en';
export type T2 = readonly [it: string, en: string];
export type ZoneId = 'house' | 'street' | 'orsi' | 'woods' | 'exchange';
export type Mode = 'story' | 'normal' | 'hard';
export type Hold = 'down' | 'torch' | 'ear' | 'speaker';
export type ShadeKind = 'waiting' | 'receiver' | 'spill' | 'extension';
export type Voice = 'sophie' | 'mum' | 'daniel' | 'operator' | 'child' | 'false' | 'orsi' | 'emma';

export interface LightDef { id: string; p: [number, number, number]; rgb: number[]; power: number; r: number; kind: string; switch?: string }
export interface DoorDef { id: string; p: [number, number]; axis: 'x' | 'z'; w: number; model: string; swing: number }
export interface ZoneDef {
  id: ZoneId; env: { outdoor: boolean; fog: number; fogc: number[]; amb: number[]; verb: string; bed: string; signal: number; path?: number[][] };
  boxes: number[][]; circles: number[][]; doors: DoorDef[]; lights: LightDef[]; chunks: { name: string; groups: string[] }[];
  spots: Record<string, number[]>; rooms: { id: string; b: number[]; step: string; verb: string }[]; spawns: Record<string, number[]>;
  signal: number[][]; hides: { id: string; p: number[]; yaw: number }[]; windows: number[][];
}
/** what the thumbs ask for during one step */
export interface Input { mx: number; my: number; yaw: number; pitch: number; run: boolean; crouch: boolean; breathe: boolean }
export const NO_INPUT: Input = { mx: 0, my: 0, yaw: 0, pitch: 0, run: false, crouch: false, breathe: false };
