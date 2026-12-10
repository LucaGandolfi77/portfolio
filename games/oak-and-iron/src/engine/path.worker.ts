/**
 * Pathfinding worker: owns the blocked grid and answers A* requests.
 * Main thread only posts messages, so long searches never drop a frame.
 */
import { findPath, type GridPoint } from './pathfinding';

let blocked: Uint8Array | null = null;
let size = 64;
const cache = new Map<string, GridPoint[] | null>();

interface GridMessage { type: 'grid'; blocked: ArrayBuffer | Uint8Array; size: number; }
interface PathMessage { type: 'path'; id: number; sx: number; sz: number; tx: number; tz: number; }

self.onmessage = (ev: MessageEvent<GridMessage | PathMessage>) => {
  const data = ev.data;
  if (!data) return;
  if (data.type === 'grid') {
    blocked = data.blocked instanceof Uint8Array ? data.blocked : new Uint8Array(data.blocked);
    size = data.size;
    cache.clear();
    return;
  }
  if (data.type === 'path') {
    if (!blocked) {
      self.postMessage({ id: data.id, path: null });
      return;
    }
    const key = `${Math.floor(data.sx)},${Math.floor(data.sz)},${Math.floor(data.tx)},${Math.floor(data.tz)}`;
    let path = cache.get(key);
    if (path === undefined) {
      path = findPath(blocked, size, Math.floor(data.sx), Math.floor(data.sz), Math.floor(data.tx), Math.floor(data.tz));
      cache.set(key, path);
      if (cache.size > 1500) cache.clear();
    }
    self.postMessage({ id: data.id, path });
  }
};
