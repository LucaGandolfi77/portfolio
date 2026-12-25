/** blender/sockets/*.json -> src/data/sockets.js: where every removable part is while each clip plays. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../blender/sockets/', import.meta.url), out = {};
for (const f of readdirSync(dir).sort()) if (f.endsWith('.json')) out[f.slice(0, -5)] = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
writeFileSync(new URL('../src/data/sockets.js', import.meta.url), `/** Written by scripts/sockets.mjs from the Blender rigs. Do not edit. */\nexport const SOCKETS = JSON.parse(${JSON.stringify(JSON.stringify(out))});\n`);
console.log('sockets', Object.keys(out).join(' '));
