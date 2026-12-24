#!/usr/bin/env node
/**
 * Builds vendor/three.js (three.js r186, MIT) with only what the ride uses.
 * Nothing is downloaded: it bundles a copy of three and esbuild already installed.
 *   MODULES=/path/to/node_modules node projects/sottovoce-fidenza/scripts/vendor.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, statSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mods = process.env.MODULES; if (!mods) throw new Error('Set MODULES to a node_modules folder with three@0.186.1 and esbuild');
const out = fileURLToPath(new URL('../vendor/three.js', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'sottovoce-'));
try {
  symlinkSync(mods, join(tmp, 'node_modules'));
  writeFileSync(join(tmp, 'entry.js'), `export { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Color, Vector2, Vector3, Vector4, Matrix3, Matrix4, Quaternion, Euler, Sphere, Box3, Frustum,
  BufferGeometry, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, InstancedMesh, Points, Group, Object3D, DirectionalLight, ShaderMaterial, MeshBasicMaterial,
  DataTexture, DataArrayTexture, CanvasTexture, Texture, WebGLRenderTarget, PlaneGeometry, SphereGeometry, CylinderGeometry, BoxGeometry,
  RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RGBAFormat, RedFormat, RGFormat, UnsignedByteType, DepthTexture, UnsignedIntType, DepthFormat, NoColorSpace, SRGBColorSpace, LinearSRGBColorSpace,
  DoubleSide, FrontSide, BackSide, AdditiveBlending, NormalBlending, NoToneMapping, GLSL3, DynamicDrawUsage, LessEqualCompare } from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
`);
  execFileSync(join(mods, '.bin', 'esbuild'), [join(tmp, 'entry.js'), '--bundle', '--format=esm', '--minify', '--legal-comments=inline', '--target=es2021', '--preserve-symlinks', `--outfile=${out}`], { cwd: tmp, stdio: 'inherit' });
  console.log(`vendor/three.js: ${(statSync(out).size / 1024).toFixed(0)} kB`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
