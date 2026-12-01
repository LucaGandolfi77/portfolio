#!/usr/bin/env node
/**
 * Builds vendor/three.js: three.js r186 with GLTFLoader, SkeletonUtils and the
 * meshopt decoder in one minified ES module. three.js is MIT licensed
 * (© three.js authors).
 *
 *   node games/fidenza-aperta/scripts/vendor.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../vendor/three.js', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'aperta-vendor-'));
try {
  execFileSync('npm', ['install', '--no-save', '--no-audit', '--no-fund', '--prefix', tmp, 'three@0.186.1', 'esbuild@0.25.0'], { stdio: 'inherit' });
  writeFileSync(join(tmp, 'entry.js'), `
export * from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
`);
  execFileSync(join(tmp, 'node_modules', '.bin', 'esbuild'), [join(tmp, 'entry.js'), '--bundle', '--format=esm', '--minify',
    '--legal-comments=inline', '--target=es2020', `--outfile=${out}`], { cwd: tmp, stdio: 'inherit' });
  console.log(`vendor/three.js: ${(statSync(out).size / 1024).toFixed(0)} kB`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
