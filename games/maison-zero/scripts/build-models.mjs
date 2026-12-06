#!/usr/bin/env node
/* Builds the drop-in mannequin, garments and fabric textures with headless Blender, checks the
 * phone budgets and writes assets/manifest.json.
 *   node games/maison-zero/scripts/build-models.mjs
 * Set BLENDER to the executable if `blender` is not on the PATH. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JOINTS, BODY, DEPTH, ANCHOR_POSITIONS } from '../src/render/body.js';
import { GARMENT } from '../src/logic/data.js';
import { check, MANIFEST } from './budgets.mjs';

const dir = fileURLToPath(new URL('../', import.meta.url));
const assets = path.join(dir, 'assets');
const models = path.join(assets, 'models');
const blender = process.env.BLENDER || 'blender';
const data = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'maison-zero-')), 'data.json');
const shapes = Object.fromEntries(Object.entries(GARMENT).filter(([, g]) => g.shape).map(([id, g]) => [id, g.shape]));
fs.writeFileSync(data, JSON.stringify({ joints: JOINTS, body: BODY, depth: DEPTH, anchors: ANCHOR_POSITIONS, shapes }));

for (const [script, target] of [['build_mannequins.py', models], ['build_garments.py', models], ['build_textures.py', assets]]) {
  execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', script), '--', data, target],
    { stdio: ['ignore', 'ignore', 'inherit'] });
}
fs.writeFileSync(path.join(assets, 'manifest.json'), `${JSON.stringify(MANIFEST, null, 2)}\n`);
const { problems, report } = check(assets);
console.log(report.join('\n'));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
