/** Hands the machine table to Blender, so that wind-ups are animated with the simulation's own timings. */
import { writeFileSync } from 'node:fs';
import { MACHINES } from '../src/data/machines.js';
writeFileSync(new URL('../blender/machines.json', import.meta.url), JSON.stringify(MACHINES, null, 1) + '\n');
