import type { Vec2 } from '../core/types';

export interface PathRequest {
  id: number;
  sx: number;
  sz: number;
  gx: number;
  gz: number;
  owner: number;
}

export type ToPathWorker = { type: 'grid'; grid: Uint8Array; size: number } | { type: 'paths'; requests: PathRequest[] };

export type FromPathWorker = { type: 'paths'; results: Array<{ id: number; path: Vec2[] }> } | { type: 'ready' };
