/* Builds the best stage the device can run: 3D with Blender models, the procedural rooster while they load
   (or if they fail), and the Canvas2D stage when WebGL is missing. */
import { Stage3D } from '../view/stage3d.js';
import { Stage2D } from '../view/stage2d.js';
import { loadRooster, loadArena } from '../view/rooster-glb.js';
import { byId } from '../content/roosters.js';
import { VENUES } from '../content/story.js';

export const status = { webgl: null, modelErrors: 0, lastStage: null };

export function webglAvailable() {
  if (status.webgl != null) return status.webgl;
  try { const c = document.createElement('canvas'); status.webgl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { status.webgl = false; }
  return status.webgl;
}

export function makeStageFactory({ a, b, venue = 'barn', settings = {}, force2d = false }) {
  return (canvas) => {
    const reduced = settings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (force2d || !webglAvailable()) { const s = new Stage2D(canvas); status.lastStage = '2d'; return s; }
    let s;
    try { s = new Stage3D(canvas, { quality: settings.quality === 'auto' ? 'auto' : settings.quality, reducedMotion: reduced }); }
    catch (e) { status.webgl = false; const s2 = new Stage2D(canvas); status.lastStage = '2d'; return s2; }
    status.lastStage = '3d-proc';
    s.setTheme(VENUES[venue]?.theme || {});
    s.setFighter(0, s.procFighter(byId(a)));
    s.setFighter(1, s.procFighter(byId(b)));
    let loaded = 0;
    [a, b].forEach((id, i) => loadRooster(byId(id))
      .then((v) => { s.setFighter(i, v); if (++loaded === 2) status.lastStage = '3d-glb'; })
      .catch((e) => { status.modelErrors++; console.warn('rooster model unavailable, using the procedural one', e?.message || e); }));
    loadArena(venue).then((o) => s.setArena(o, VENUES[venue]?.theme)).catch((e) => { status.modelErrors++; console.warn('arena model unavailable', e?.message || e); });
    if (settings.quality && settings.quality !== 'auto') s.setQuality(settings.quality);
    return s;
  };
}

/** Auto quality: called with the measured fps once a second. */
export function autoQuality(stage, settings) {
  let low = 0;
  return (fps) => {
    if (!stage || settings.quality !== 'auto' || !stage.setQuality) return;
    if (fps < 45) low++; else low = Math.max(0, low - 1);
    if (low >= 3) { stage.setQuality(stage.quality === 'medium' ? 'low' : 'medium'); low = 0; }
  };
}
