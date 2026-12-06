#!/usr/bin/env node
/* Builds the characters, animations and effect props with Blender (headless), then checks the budgets.
 *   node games/battlelands-royale/scripts/build-models.mjs
 * Set BLENDER to the executable if `blender` is not on the PATH. */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './budgets.mjs';

const root = new URL('../', import.meta.url);
const dir = fileURLToPath(root);
const blender = process.env.BLENDER || 'blender';
execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', 'build_characters.py'),
  '--', path.join(dir, 'models')], { stdio: ['ignore', 'ignore', 'inherit'] });
const { problems, report } = check(new URL('models/', root));
console.log(report.join('\n'));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
