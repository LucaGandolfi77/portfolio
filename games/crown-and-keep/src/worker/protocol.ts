import type { Vec2 } from '../core/types';

export interface PathRequest {
  id: number;
  sx: number;
  sz: number;
  gx: number;
  gz: number;
}

export interface FlowRequest {
  id: number;
  tx: number;
  tz: number;
}

export type ToPathWorker =
  | { type: 'grid'; grid: Uint8Array; size: number }
  | { type: 'paths'; requests: PathRequest[] }
  | { type: 'flow'; request: FlowRequest };

export type FromPathWorker =
  | { type: 'paths'; results: Array<{ id: number; path: Vec2[] }> }
  | { type: 'flow'; id: number; directions: Uint8Array; distance: Uint16Array; size: number }
  | { type: 'ready' };
