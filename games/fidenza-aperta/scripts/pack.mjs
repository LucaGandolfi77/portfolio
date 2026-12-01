#!/usr/bin/env node
/**
 * Packs the three exports of blender/build_assets.py with gltfpack: meshopt
 * compression, node names, extras and material names kept (the game finds
 * wheels, seats, colliders and tintable materials by name).
 *
 *   node games/fidenza-aperta/scripts/pack.mjs
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['personaggi', 'veicoli', 'interni']) {
  execFileSync('npx', ['--yes', 'gltfpack@0.25.0', '-i', `blender/${name}.raw.glb`, '-o', `models/${name}.glb`,
    '-cc', '-kn', '-ke', '-km', '-vpf'], { cwd: dir, stdio: 'inherit' });
  console.log(`models/${name}.glb: ${(statSync(`${dir}models/${name}.glb`).size / 1024).toFixed(0)} kB`);
}
