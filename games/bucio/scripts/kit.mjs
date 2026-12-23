#!/usr/bin/env node
/**
 * Pipeline del kit di Blender, in un solo comando (npm run kit):
 *   1. scripts/kit-manifest.mjs → blender/manifest.json
 *   2. Blender headless → blender/kit-<tema>.raw.glb (+ kit-powers.raw.glb)
 *   3. scripts/pack-kit.mjs → public/models/kit-<tema>.glb (gltfpack/meshopt)
 *
 * Funziona su Windows, macOS e Linux: Blender si cerca in $BLENDER, poi nel
 * PATH, poi nelle cartelle di installazione standard. KIT_THEMES limita i temi.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, args) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
  if (result.error) {
    console.error(`[kit] impossibile eseguire ${cmd}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const probe = spawnSync('blender', ['--version'], { stdio: 'ignore' });
  if (!probe.error && probe.status === 0) return 'blender';
  const roots = [
    'C:/Program Files/Blender Foundation',
    '/Applications/Blender.app/Contents/MacOS',
    '/usr/bin',
    '/usr/local/bin',
  ];
  for (const base of roots) {
    if (!existsSync(base)) continue;
    let entries = [];
    try {
      entries = readdirSync(base).sort().reverse();
    } catch {
      continue;
    }
    for (const entry of entries) {
      const candidate = base.startsWith('C:')
        ? path.join(base, entry, 'blender.exe')
        : path.join(base, entry.startsWith('Blender') && base.includes('Applications') ? entry : '', 'blender');
      if (entry.startsWith('Blender') && existsSync(candidate)) return candidate;
    }
    if (base === '/Applications/Blender.app/Contents/MacOS' && existsSync(path.join(base, 'Blender'))) {
      return path.join(base, 'Blender');
    }
  }
  return 'blender';
}

const blender = findBlender();
console.log(`[kit] Blender: ${blender}`);
run(process.execPath, ['scripts/kit-manifest.mjs']);
run(blender, ['-b', '--factory-startup', '--python', 'blender/build_kit.py']);
run(process.execPath, ['scripts/pack-kit.mjs']);
console.log('[kit] fatto.');
