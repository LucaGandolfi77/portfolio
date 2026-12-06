#!/usr/bin/env node
/* Rebuilds the Blender models headless, then checks the budgets.
 *   node games/sole-vault/scripts/build-models.mjs [SKU ... | all]
 * Set BLENDER to the executable if `blender` is not on the PATH. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './budgets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const blender = process.env.BLENDER || 'blender';
const skus = process.argv.slice(2);
const base = ['-b', '--factory-startup', '--python-exit-code', '1'];
for (const [script, extra] of [['build_shoes.py', skus], ['build_crates.py', []]]) {
  execFileSync(blender, [...base, '-P', path.join(root, 'blender', script), '--', path.join(root, 'data'), path.join(root, 'assets'), ...extra], { stdio: ['ignore', 'inherit', 'inherit'] });
}
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'data/sneakers.json'), 'utf8'));
const problems = check(new URL('../assets/', import.meta.url), catalog);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('models ok');
