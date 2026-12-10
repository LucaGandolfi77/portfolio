/// <reference lib="webworker" />

import { computeFlowField, findPath } from './pathfinder';
import type { FromPathWorker, PathRequest, ToPathWorker } from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

let grid: Uint8Array = new Uint8Array(0);
let gridSize = 64;
let receivedGrid = false;

ctx.onmessage = (event: MessageEvent<ToPathWorker>) => {
  const message = event.data;
  if (message.type === 'grid') {
    grid = message.grid;
    gridSize = message.size;
    receivedGrid = true;
    return;
  }

  if (!receivedGrid || grid.length !== gridSize * gridSize) {
    if (message.type === 'paths') {
      ctx.postMessage({
        type: 'paths',
        results: message.requests.map((request) => ({ id: request.id, path: [] })),
      } satisfies FromPathWorker);
    } else {
      ctx.postMessage({
        type: 'flow',
        id: message.request.id,
        directions: new Uint8Array(gridSize * gridSize),
        distance: new Uint16Array(gridSize * gridSize).fill(65535),
        size: gridSize,
      } satisfies FromPathWorker);
    }
    return;
  }

  if (message.type === 'paths') {
    const results: Array<{ id: number; path: ReturnType<typeof findPath> }> = [];
    for (const request of message.requests as PathRequest[]) {
      const path = findPath(grid, gridSize, request.sx, request.sz, request.gx, request.gz, {
        maxNodes: gridSize * gridSize * 2,
      });
      results.push({ id: request.id, path });
    }
    ctx.postMessage({ type: 'paths', results } satisfies FromPathWorker);
  } else if (message.type === 'flow') {
    const field = computeFlowField(grid, gridSize, message.request.tx, message.request.tz);
    ctx.postMessage(
      {
        type: 'flow',
        id: message.request.id,
        directions: field.directions,
        distance: field.distance,
        size: field.size,
      } satisfies FromPathWorker,
      [field.directions.buffer, field.distance.buffer],
    );
  }
};

ctx.postMessage({ type: 'ready' } satisfies FromPathWorker);
