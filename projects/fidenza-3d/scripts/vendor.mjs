#!/usr/bin/env node
/**
 * Builds vendor/three.js: three.js r186 with GLTFLoader, MapControls and the
 * meshopt decoder, minified into one ES module with only what app.js uses.
 * three.js is MIT licensed (© three.js authors).
 *
 *   node projects/fidenza-3d/scripts/vendor.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../vendor/three.js', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'fidenza-vendor-'));
try {
  execFileSync('npm', ['install', '--no-save', '--no-audit', '--no-fund', '--prefix', tmp, 'three@0.186.1', 'esbuild@0.25.0'], { stdio: 'inherit' });
  writeFileSync(join(tmp, 'entry.js'), `
export {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, AmbientLight,
  MeshLambertMaterial, MeshBasicMaterial, Mesh, PlaneGeometry, CircleGeometry, Vector2, Vector3, Box3, Raycaster,
  MathUtils, SRGBColorSpace, NeutralToneMapping, PCFSoftShadowMap, Timer, MOUSE, TOUCH
} from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { MapControls } from 'three/addons/controls/MapControls.js';
export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
`);
  execFileSync(join(tmp, 'node_modules', '.bin', 'esbuild'), [join(tmp, 'entry.js'), '--bundle', '--format=esm', '--minify',
    '--legal-comments=inline', '--target=es2020', `--outfile=${out}`], { cwd: tmp, stdio: 'inherit' });
  console.log(`vendor/three.js: ${(statSync(out).size / 1024).toFixed(0)} kB`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
