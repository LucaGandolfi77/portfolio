/* Writes blender/roster.json from js/content/roosters.js so the Blender scripts use the same cast data. */
import fs from 'node:fs';
import { ROOSTERS } from '../js/content/roosters.js';
const out = ROOSTERS.map((r) => ({ id: r.id, name: r.name, colors: r.colors, gear: r.gear, size: r.size, special: r.special, boss: !!r.boss }));
fs.writeFileSync(new URL('../blender/roster.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log('roster.json:', out.length, 'roosters');
