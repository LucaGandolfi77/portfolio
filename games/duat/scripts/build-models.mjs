#!/usr/bin/env node
/* Models, clips and props: Blender (headless) writes raw GLB, gltfpack quantises and compresses
 * them, then the budgets are checked.
 *   GLTFPACK=/path/to/gltfpack RAW=/some/folder node games/duat/scripts/build-models.mjs [names... | --pack]
 * --pack skips Blender and only packs what is already in RAW. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check } from './budgets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = process.env.RAW || fs.mkdtempSync(path.join(os.tmpdir(), 'duat-models-'));
const OUT = path.join(ROOT, 'assets/models'), names = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!process.argv.includes('--pack')) execFileSync(process.env.BLENDER || 'blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(ROOT, 'blender/build.py'), '--', RAW, ...names], { stdio: ['ignore', 'ignore', 'inherit'] });
fs.mkdirSync(OUT, { recursive: true });
const pack = process.env.GLTFPACK || 'gltfpack';
for (const f of fs.readdirSync(RAW).filter(f => /^([ac]_.*|props)\.glb$/.test(f))) {
  const clip = f.startsWith('a_');
  execFileSync(pack, ['-i', path.join(RAW, f), '-o', path.join(OUT, f), '-cc', '-kv', '-kn', '-km', '-vpf', ...(clip ? ['-af', '30', '-at', '14', '-ar', '11'] : [])], { stdio: ['ignore', 'ignore', 'inherit'] });
}
const { problems, report } = check();
console.log(report.join('\n'));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
