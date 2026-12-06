#!/usr/bin/env node
/* Rigenera l'atlante sprite della modalità Pharma con Blender (headless).
 *   node games/tower-defense/scripts/build-sprites.mjs
 * Imposta BLENDER se l'eseguibile non è nel PATH. Scrive assets/pharma-atlas.png e .json. */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
const blender = process.env.BLENDER || 'blender';
execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', 'build_pharma.py'),
  '--', dir], { stdio: ['ignore', 'inherit', 'inherit'] });
console.log('atlante rigenerato in', path.join(dir, 'assets'));
