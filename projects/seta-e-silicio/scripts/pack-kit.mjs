/** Comprime blender/kit.raw.glb (meshopt) in public/models/kit-suzhou.glb. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
const bin = fileURLToPath(new URL('../node_modules/.bin/gltfpack', import.meta.url));
mkdirSync(`${dir}public/models`, { recursive: true });
// Le texture PBR (PNG piccoli, ~370 kB in tutto) restano dentro il GLB:
// il gltfpack di npm non include la compressione texture (WebP/KTX2).
execFileSync(bin, ['-i', 'blender/kit.raw.glb', '-o', 'public/models/kit-suzhou.glb', '-cc', '-kn', '-kv', '-vtf'], { cwd: dir, stdio: 'inherit' });
console.log(`public/models/kit-suzhou.glb: ${(statSync(`${dir}public/models/kit-suzhou.glb`).size / 1024).toFixed(0)} kB`);
