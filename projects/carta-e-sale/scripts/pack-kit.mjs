/** Comprime blender/kit.raw.glb (meshopt) in public/models/kit-punta-sale.glb. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
const bin = fileURLToPath(new URL('../node_modules/.bin/gltfpack', import.meta.url));
mkdirSync(`${dir}public/models`, { recursive: true });
execFileSync(bin, ['-i', 'blender/kit.raw.glb', '-o', 'public/models/kit-punta-sale.glb', '-cc', '-kn', '-kv', '-vtf'], { cwd: dir, stdio: 'inherit' });
console.log(`public/models/kit-punta-sale.glb: ${(statSync(`${dir}public/models/kit-punta-sale.glb`).size / 1024).toFixed(0)} kB`);
