/* Pocket Tails: model factory. Uses the Blender models (models/dog.glb, cat.glb; later props/room/items) when they load and falls back to the
   procedural stand-ins otherwise, so the game always runs (before the files exist, offline without them, or after a decode error). */
import { ProcPet } from './procpet.js';
import { GlbPet } from './glbpet.js';
import { loadGLB } from './loaders.js';

export const assets = { glb: false, status: 'procedural', pets: {}, errors: [] };
export function createModel(species) {
  const g = assets.pets[species];
  if (g) { try { return new GlbPet(species, g); } catch (e) { console.warn('glb pet failed, using the procedural one', e); assets.pets[species] = null; } }
  return new ProcPet(species);
}
export async function loadAssets() {
  const q = new URLSearchParams(location.search);
  if (q.has('proc')) return assets;                               // ?proc forces the stand-ins (handy to compare)
  await Promise.all(['dog', 'cat'].map(async (sp) => {
    try { assets.pets[sp] = await loadGLB(`./models/${sp}.glb`); } catch (e) { assets.errors.push(sp + ': ' + (e && e.message)); }
  }));
  assets.glb = !!(assets.pets.dog || assets.pets.cat);
  assets.status = assets.glb ? 'blender' : 'procedural';
  return assets;
}
