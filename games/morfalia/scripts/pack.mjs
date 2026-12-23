#!/usr/bin/env node
/**
 * Packs the exports of blender/build_mimo.py and blender/build_cast.py with
 * gltfpack: meshopt compression, node and material names kept (the game finds
 * `rig_<id>`, `char_<id>` and the material `nucleo`).
 *
 *   node games/morfalia/scripts/pack.mjs
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['mimo', 'orsola', 'custodi']) {
  execFileSync('npx', ['--yes', 'gltfpack@0.25.0', '-i', `blender/${name}.raw.glb`, '-o', `models/${name}.glb`,
    '-cc', '-kn', '-km', '-vpf'], { cwd: dir, stdio: 'inherit' });
  console.log(`models/${name}.glb: ${(statSync(`${dir}models/${name}.glb`).size / 1024).toFixed(0)} kB`);
}
