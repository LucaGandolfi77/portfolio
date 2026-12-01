#!/usr/bin/env node
/**
 * Packs the exports of blender/build_people.py (people and animations) and
 * blender/build_assets.py (vehicles, props, interiors) with gltfpack:
 * meshopt compression, node names, extras and material names kept (the game
 * finds bones, wheels, seats, colliders, palettes and tintable materials by
 * name).
 *
 *   node games/fidenza-aperta/scripts/pack.mjs
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['personaggi-uomini', 'personaggi-donne', 'animazioni', 'veicoli', 'interni']) {
  // people: float texture coordinates, the game swaps in its own palette
  // texture and would lose the transform of quantized ones
  const uv = name.startsWith('personaggi') ? ['-vtf'] : [];
  execFileSync('npx', ['--yes', 'gltfpack@0.25.0', '-i', `blender/${name}.raw.glb`, '-o', `models/${name}.glb`,
    '-cc', '-kn', '-ke', '-km', '-vpf', ...uv], { cwd: dir, stdio: 'inherit' });
  console.log(`models/${name}.glb: ${(statSync(`${dir}models/${name}.glb`).size / 1024).toFixed(0)} kB`);
}
