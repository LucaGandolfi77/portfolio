import type { Vec2 } from '../core/types';

export interface PathingService {
  /** Path for a unit of `owner`; if the goal is walled off it ends at the closest reachable point. */
  findPath(sx: number, sz: number, gx: number, gz: number, owner: number): Promise<Vec2[]>;
  syncGrid(blocked: Uint8Array): void;
}
