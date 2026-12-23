/// <reference lib="webworker" />

import { findPath } from './pathfinder';
import type { FromPathWorker, ToPathWorker } from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

let grid: Uint8Array = new Uint8Array(0);
let size = 0;

ctx.onmessage = (event: MessageEvent<ToPathWorker>) => {
  const message = event.data;
  if (message.type === 'grid') {
    grid = message.grid;
    size = message.size;
    return;
  }
  const results = message.requests.map(({ id, sx, sz, gx, gz, owner }) => ({
    id,
    path: size ? findPath(grid, size, sx, sz, gx, gz, { owner, partial: true }) : [],
  }));
  ctx.postMessage({ type: 'paths', results } satisfies FromPathWorker);
};

ctx.postMessage({ type: 'ready' } satisfies FromPathWorker);
