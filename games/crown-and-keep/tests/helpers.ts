import { TICK_DT } from '../src/core/config';
import type { Vec2 } from '../src/core/types';
import type { FlowFieldData, PathingService } from '../src/sim/pathing';
import { World } from '../src/sim/World';
import { computeFlowField, findPath } from '../src/worker/pathfinder';

/** Synchronous-but-Promise-shaped pathing used instead of the Web Worker client. */
export class TestPathing implements PathingService {
  private grid = new Uint8Array(64 * 64);
  async findPath(sx: number, sz: number, gx: number, gz: number): Promise<Vec2[]> {
    return findPath(this.grid, 64, sx, sz, gx, gz, { maxNodes: 64 * 64 * 2 });
  }
  async computeFlow(tx: number, tz: number): Promise<FlowFieldData | null> {
    return computeFlowField(this.grid, 64, tx, tz);
  }
  syncGrid(blocked: Uint8Array): void {
    this.grid = blocked.slice();
  }
}

export function makeWorld(seed = 7): World {
  return new World(seed, new TestPathing());
}

/** Advance the world, flushing microtasks every tick so path promises resolve. */
export async function run(world: World, seconds: number): Promise<void> {
  const steps = Math.round(seconds / TICK_DT);
  for (let i = 0; i < steps; i++) {
    world.update(TICK_DT);
    await Promise.resolve();
    await Promise.resolve();
  }
}
