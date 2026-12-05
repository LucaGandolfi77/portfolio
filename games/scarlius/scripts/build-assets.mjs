#!/usr/bin/env node
/* Rebuilds Scarlius Blender assets and validates the 2.5D asset pack.
 *
 *   node scripts/build-assets.mjs          # render + manifest + check
 *   node scripts/build-assets.mjs --check  # check only
 *
 * Requires Blender 5.3 on PATH (override with BLENDER=/path/to/blender).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
const BLENDER = process.env.BLENDER || 'blender';

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (entry.name.endsWith('.webp')) out.push(p);
  }
  return out;
}

function check() {
  const required = [
    'assets/rooms/sala_bg.webp', 'assets/rooms/sala_fg.webp',
    'assets/rooms/bancone_bg.webp', 'assets/rooms/bancone_fg.webp',
    'assets/rooms/bagno_bg.webp', 'assets/rooms/bagno_fg.webp',
    'assets/rooms/playa_bg.webp', 'assets/rooms/playa_fg.webp',
    'assets/props/glass.webp', 'assets/props/key.webp', 'assets/props/inferno.webp',
    'assets/props/keg.webp', 'assets/props/ball.webp', 'assets/props/bottle.webp',
    'assets/props/deck.webp'
  ];
  for (const char of ['thomas', 'luca', 'davide', 'ercole']) {
    for (const clip of ['idle', 'talk', 'react', 'signature']) {
      for (let i = 0; i < 4; i++) required.push(`assets/chars/${char}/${clip}_${i}.webp`);
    }
    for (const mood of ['neutral', 'happy', 'annoyed', 'shock']) {
      required.push(`assets/portraits/${char}_${mood}.webp`);
    }
  }
  const missing = required.filter((p) => !fs.existsSync(path.join(ROOT, p)));
  const files = walk(ASSETS);
  const total = files.reduce((sum, p) => sum + fs.statSync(p).size, 0);
  const problems = [];
  if (missing.length) problems.push(`missing ${missing.length} asset(s): ${missing.slice(0, 5).join(', ')}`);
  if (total > 12 * 1024 * 1024) problems.push(`assets total ${Math.round(total / 1024)} KB exceeds 12 MB`);
  const manifestPath = path.join(ASSETS, 'manifest.json');
  if (!fs.existsSync(manifestPath)) problems.push('assets/manifest.json is missing');
  else {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const stale = required.filter((p) => !manifest.includes('./' + p));
    if (stale.length) problems.push(`manifest missing ${stale.length} asset(s)`);
  }
  return { missing, total, files, problems };
}

function run(script) {
  console.log(`[blender] ${script}`);
  execFileSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(ROOT, 'blender', script)], {
    stdio: ['ignore', 'ignore', 'inherit']
  });
}

function writeManifest() {
  const files = walk(ASSETS).map((p) => './' + path.relative(ROOT, p).replace(/\\/g, '/')).sort();
  fs.writeFileSync(path.join(ASSETS, 'manifest.json'), JSON.stringify(files, null, 2) + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check');
  if (!checkOnly) {
    run('build_rooms.py');
    run('build_characters.py');
    run('build_props.py');
    writeManifest();
  }
  const result = check();
  console.log(`Assets: ${result.files.length} files, ${Math.round(result.total / 1024)} KB`);
  if (result.problems.length) {
    console.error('Asset check failed:\n  - ' + result.problems.join('\n  - '));
    process.exit(1);
  }
  console.log(`All Scarlius Blender assets verified (${checkOnly ? 'check only' : 'built'}).`);
}
