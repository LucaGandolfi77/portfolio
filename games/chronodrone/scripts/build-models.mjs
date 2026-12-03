#!/usr/bin/env node
/* Builds every model with Blender, then checks the budgets.
 *   node games/chronodrone/scripts/build-models.mjs
 * Set BLENDER to the executable if `blender` is not on the PATH. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../src/worlds/index.js';
import { DRONES } from '../src/worlds/drones.js';
import { check } from './budgets.mjs';

const root = new URL('../', import.meta.url);
const dir = fileURLToPath(root);
const blender = process.env.BLENDER || 'blender';
const data = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chronodrone-')), 'data.json');
fs.writeFileSync(data, JSON.stringify({ level: LEVELS.hangar, worlds: Object.values(LEVELS).filter(l => l.outdoor), drones: DRONES }));   // one source of truth for sizes

for (const script of ['build_drones.py', 'build_props.py', 'build_era_hangar.py', 'build_era_worlds.py']) {
  execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', script),
    '--', data, path.join(dir, 'models')], { stdio: ['ignore', 'ignore', 'inherit'] });
}
const { problems, report } = check(new URL('models/', root));
console.log(report.join('\n'));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
