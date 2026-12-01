#!/usr/bin/env node
/**
 * Packs the two exports of blender/build_city.py with gltfpack: meshopt
 * compression, named nodes and their extras kept (tiles and the poi_* places),
 * positions as floats so the 4 cm steps between streets, parks and water survive.
 *   blender/fidenza.raw.glb            → models/fidenza.glb (centre and places)
 *   blender/fidenza-periferia.raw.glb  → models/fidenza-periferia.glb
 *
 *   node projects/fidenza-3d/scripts/pack.mjs
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['fidenza', 'fidenza-periferia']) {
  execFileSync('npx', ['--yes', 'gltfpack@0.25.0', '-i', `blender/${name}.raw.glb`, '-o', `models/${name}.glb`, '-cc', '-kn', '-ke', '-vpf'], { cwd: dir, stdio: 'inherit' });
  console.log(`models/${name}.glb: ${(statSync(`${dir}models/${name}.glb`).size / 1024).toFixed(0)} kB`);
}
