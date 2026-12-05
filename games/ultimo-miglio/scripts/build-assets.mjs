#!/usr/bin/env node
/* Builds every model, portrait and icon with headless Blender, then packs the models.
 *   node games/ultimo-miglio/scripts/build-assets.mjs
 * Set BLENDER to the executable if `blender` is not on the PATH. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from './pack-glb.mjs';

const dir = fileURLToPath(new URL('../', import.meta.url));
const blender = process.env.BLENDER || 'blender';
const run = (script, out) => execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P',
  path.join(dir, 'blender', script), '--', out], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });

run('build_city.py', path.join(dir, 'models'));
run('build_actors.py', path.join(dir, 'models'));
run('render_art.py', dir);
for (const f of fs.readdirSync(path.join(dir, 'models')).filter((n) => n.endsWith('.glb'))) {
  const file = path.join(dir, 'models', f);
  pack(file);
  console.log(f.padEnd(16), Math.round(fs.statSync(file).size / 1024), 'KB');
}
fs.rmSync(path.join(dir, 'blender', '__pycache__'), { recursive: true, force: true });
