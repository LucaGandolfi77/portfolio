// Runs the asset generator in headless Blender.
//   npm run assets:blender                 every group
//   npm run assets:blender -- pine rider   only these groups
// Blender is taken from $BLENDER, then PATH, then the usual install folders.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), 'generate_alpine_assets.py');

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  if (!spawnSync('blender', ['--version'], { stdio: 'ignore' }).error) return 'blender';
  const root = join(process.env.ProgramFiles ?? 'C:/Program Files', 'Blender Foundation');
  const installed = existsSync(root)
    ? readdirSync(root)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
        .map((dir) => join(root, dir, 'blender.exe'))
    : [];
  return [...installed, '/Applications/Blender.app/Contents/MacOS/Blender'].find((path) => existsSync(path));
}

const blender = findBlender();
if (!blender) {
  console.error('Blender not found: install it or set BLENDER to its executable.');
  process.exit(1);
}
const run = spawnSync(
  blender,
  ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script, '--', ...process.argv.slice(2)],
  { stdio: 'inherit' }
);
process.exit(run.status ?? 1);
