#!/usr/bin/env node
/**
 * Packs blender/fidenza.raw.glb (written by blender/build_city.py) into
 * models/fidenza.glb with gltfpack: meshopt compression, named nodes kept
 * (tiles and the poi_* places), positions as floats so the 4 cm steps between
 * streets, parks and water survive.
 *
 *   node projects/fidenza-3d/scripts/pack.mjs
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
execFileSync('npx', ['--yes', 'gltfpack@0.25.0', '-i', 'blender/fidenza.raw.glb', '-o', 'models/fidenza.glb', '-cc', '-kn', '-ke', '-vpf'], { cwd: dir, stdio: 'inherit' });
console.log(`models/fidenza.glb: ${(statSync(`${dir}models/fidenza.glb`).size / 1024).toFixed(0)} kB`);
