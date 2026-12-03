/* Loads the Blender models (GLB). Every loader here can fail: the world falls back to the procedural court / Bean,
   so the game is playable with the models missing, blocked or slow. */
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';

export const COURTS = {
  hard: { id: 'hard', label: 'Rooftop Hard Court', url: new URL('../models/court-hard.glb', import.meta.url).href },
  clay: { id: 'clay', label: 'Clay Piazza', url: new URL('../models/court-clay.glb', import.meta.url).href }
};
export const BEAN_URL = new URL('../models/bean.glb', import.meta.url).href;

const loader = new GLTFLoader();
const cache = new Map();
/** Loads (and caches) a GLB. Rejects after `timeoutMs` so a hanging connection never blocks the match. */
export function loadGLB(url, timeoutMs = 12000) {
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('model timeout: ' + url)), timeoutMs);
    loader.load(url, (g) => { clearTimeout(t); resolve(g); }, undefined, (e) => { clearTimeout(t); reject(e instanceof Error ? e : new Error('model failed: ' + url)); });
  });
  cache.set(url, p);
  p.catch(() => cache.delete(url));          // a failure may be retried later
  return p;
}
