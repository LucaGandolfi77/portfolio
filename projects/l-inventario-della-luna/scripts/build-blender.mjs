/**
 * Rebuilds every GLB asset with Blender in background mode.
 *
 * Usage: npm run blender
 * Override the executable with the BLENDER_PATH environment variable.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'assets', 'models');

const candidates = [
  process.env.BLENDER_PATH,
  'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
  'C:/Program Files/Blender Foundation/Blender 5.3/blender-launcher.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  '/usr/bin/blender',
  '/usr/local/bin/blender',
  'blender',
].filter(Boolean);

const blender = candidates.find((candidate) => {
  if (candidate === 'blender') return true;
  return existsSync(candidate);
});

if (!blender) {
  console.error('Blender non trovato. Imposta BLENDER_PATH con il percorso di blender.exe.');
  process.exit(1);
}

const scripts = [
  'blender/build_characters.py',
  'blender/build_props.py',
  'blender/build_environments.py',
];

for (const script of scripts) {
  console.log(`\n▶ ${script}`);
  const result = spawnSync(
    blender,
    ['-b', '--factory-startup', '--python', path.join(root, script), '--', outDir],
    { cwd: root, stdio: 'inherit' },
  );
  if (result.status !== 0) {
    console.error(`Errore durante ${script} (exit ${result.status})`);
    process.exit(result.status ?? 1);
  }
}

await import('./compress-models.mjs');
console.log('\nAsset Blender rigenerati in public/assets/models.');
