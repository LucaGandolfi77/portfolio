import type { Vec2 } from '../core/types';

export interface FlowFieldData {
  size: number;
  directions: Uint8Array;
  distance: Uint16Array;
}

export interface PathingService {
  findPath(sx: number, sz: number, gx: number, gz: number): Promise<Vec2[]>;
  computeFlow(tx: number, tz: number): Promise<FlowFieldData | null>;
  syncGrid(blocked: Uint8Array): void;
}
