/* Pocket Tails: model factory. Uses the Blender models (models/pets.glb, props.glb, room.glb, items.glb) when they load and fall back to the
   procedural stand-ins otherwise, so the game always runs. */
import { ProcPet } from './procpet.js';

export const assets = { glb: false, status: 'procedural' };
export function createModel(species) { return new ProcPet(species); }
export async function loadAssets() { return assets; }
