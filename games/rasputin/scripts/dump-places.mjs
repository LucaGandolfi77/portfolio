/** The layout of the places, for Blender: one description, no second copy to keep in step. */
import { writeFileSync } from 'node:fs'; import { PLACES } from '../src/data/places.js';
writeFileSync(new URL('../blender/places.json', import.meta.url), JSON.stringify(PLACES));
