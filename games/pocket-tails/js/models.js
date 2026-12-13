/* Pocket Tails: model factory. Uses the Blender models (models/dog.glb, cat.glb; later props/room/items) when they load and falls back to the
   procedural stand-ins otherwise, so the game always runs (before the files exist, offline without them, or after a decode error). */
import { ProcPet } from './procpet.js';
import { GlbPet } from './glbpet.js';
import { loadGLB } from './loaders.js';
import { THREE, toon } from './gfx.js';
import { setGlbProps } from './props.js';
import { setGlbWear } from './wear.js';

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
  try { installItems(await loadGLB('./models/items.glb')); } catch (e) { assets.errors.push('items: ' + (e && e.message)); }     // hats and props; missing file = procedural ones stay
  assets.glb = !!(assets.pets.dog || assets.pets.cat);
  assets.status = assets.glb ? 'blender' : 'procedural';
  return assets;
}

/** models/items.glb: nodes `wear_<id>` and `prop_<id>`; flat Blender colours are re-skinned with the game's toon shader. */
function installItems(gltf) {
  const wear = new Map(), props = new Map();
  for (const n of gltf.scene.children) {
    const o = n.clone(true);
    o.traverse((m) => { if (m.isMesh) { const c = m.material.color ? '#' + m.material.color.getHexString() : '#ffffff'; m.material = toon(c); } });
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
    if (n.name.startsWith('wear_')) wear.set(n.name.slice(5), o); else if (n.name.startsWith('prop_')) props.set(n.name.slice(5), o);
  }
  assets.items = { wear: wear.size, props: props.size };
  setGlbWear(wear); setGlbProps(props);
}
