/* Main-thread side of the cut-out worker. One photo at a time; the worker is recycled to give memory back. */
import { keepRuntime, loadModels } from './models.js';
import { samInputDimensions } from '../../../peel/js/sam.js';

const RECYCLE = 25;
let worker = null, seq = 0, ready = null, served = 0;
const wait = new Map();

function start() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { const p = wait.get(data.id); wait.delete(data.id); if (p) data.error ? p.no(new Error(data.error)) : p.ok(data.ok); };
  worker.onerror = (e) => { for (const p of wait.values()) p.no(new Error(e.message || 'worker')); wait.clear(); stop(); };
}
export function stop() { worker?.terminate(); worker = null; ready = null; served = 0; for (const p of wait.values()) p.no(new Error('stopped')); wait.clear(); }
const call = (type, data = {}, move = []) => new Promise((ok, no) => { const id = ++seq; wait.set(id, { ok, no }); worker.postMessage({ type, id, ...data }, move); });

export function prepare(onProgress) {
  if (!ready) {
    ready = (async () => { const [vision, decoder] = await loadModels(onProgress); if (!worker) start(); await call('init', { vision, decoder }, [vision, decoder]); keepRuntime(); })();
    ready.catch(() => { ready = null; });
  }
  return ready;
}

export function shrink(source, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; c.width = c.height = 0; return d;
}
export function gridOf(w, h) { const { width: rw, height: rh } = samInputDimensions(w, h); return { rw, rh, gw: Math.max(1, Math.round(rw / 4)), gh: Math.max(1, Math.round(rh / 4)) }; }

/** `source` is a canvas or bitmap already turned the right way up. */
export async function auto(source, key, debug) {
  if (served >= RECYCLE) stop();
  await prepare(); served++;
  const g = gridOf(source.width, source.height), rgba = shrink(source, g.rw, g.rh), grid = shrink(source, g.gw, g.gh);
  return { ...g, ...(await call('auto', { key, ...g, rgba: rgba.buffer, grid: grid.buffer, debug }, [rgba.buffer, grid.buffer])) };
}
export async function tap(source, key, points) {
  await prepare(); const g = gridOf(source.width, source.height);
  let r = await call('tap', { key, ...g, points });
  if (r.stale) { const rgba = shrink(source, g.rw, g.rh); await call('embed', { key, ...g, rgba: rgba.buffer }, [rgba.buffer]); r = await call('tap', { key, ...g, points }); }
  return { ...g, ...r };
}
