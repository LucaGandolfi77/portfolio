#!/usr/bin/env node
// Rebuilds every model and baked texture from the Python scripts in blender/.
//   npm run models                     all of them
//   npm run models -- castle tiles     only some: characters castle scenery tiles
// Blender is looked up in $BLENDER, then on the PATH, then in the usual install folders.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SETS = ['characters', 'castle', 'scenery', 'tiles'];

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  if (spawnSync('blender', ['--version'], { stdio: 'ignore' }).status === 0) return 'blender';
  const win = join(process.env.ProgramFiles || 'C:\\Program Files', 'Blender Foundation');
  const found = [
    ...(existsSync(win) ? readdirSync(win).sort().reverse().map((dir) => join(win, dir, 'blender.exe')) : []),
    '/Applications/Blender.app/Contents/MacOS/Blender'
  ].find((path) => existsSync(path));
  if (!found) throw new Error('Blender not found: set the BLENDER environment variable to its executable.');
  return found;
}

const blender = findBlender();
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !SETS.includes(name));
if (unknown.length) throw new Error(`Unknown set: ${unknown.join(', ')}. Use ${SETS.join(', ')}.`);

// one at a time: each of them already uses several cores while baking
for (const name of asked.length ? asked : SETS) {
  const out = join(root, name === 'tiles' ? 'textures' : 'models');
  const started = Date.now();
  const code = await new Promise((done) => {
    const job = spawn(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', join(root, 'blender', `build_${name}.py`), '--', out]);
    let log = '';
    const take = (chunk) => {
      log += chunk;
    };
    job.stdout.on('data', take);
    job.stderr.on('data', take);
    job.on('close', (status) => {
      if (status) process.stderr.write(log);
      else for (const line of log.split(/\r?\n/)) if (/^KS .* KB/.test(line)) console.log(line.slice(3));
      done(status);
    });
  });
  if (code) {
    console.error(`${name}: Blender stopped with code ${code}`);
    process.exit(1);
  }
  console.log(`${name}: done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
