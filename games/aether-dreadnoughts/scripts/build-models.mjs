#!/usr/bin/env node
/* Builds every glb with headless Blender, then checks budgets and hardpoints.
 *   node games/aether-dreadnoughts/scripts/build-models.mjs     (set BLENDER if it is not on the PATH) */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './budgets.mjs';

const dir = fileURLToPath(new URL('../', import.meta.url));
const blender = process.env.BLENDER || 'blender';
if (!process.argv.includes('--check')) {
  for (const script of ['build_ships.py', 'build_turrets.py', 'build_islands.py', 'build_naval.py']) {
    execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', script), '--', path.join(dir, 'assets/models')], { stdio: ['ignore', 'ignore', 'inherit'] });
  }
}
const { problems, report } = check(new URL('../assets/models/', import.meta.url));
console.log(report.join('\n'));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
