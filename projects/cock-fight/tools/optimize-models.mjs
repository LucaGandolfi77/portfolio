/* Compresses the raw Blender exports into models/: dedup, prune, resample animations, quantize, meshopt.
   node tools/optimize-models.mjs [rawDir]   (default /Volumes/PortableSSD/portfolio-cockpit-arena-tmp/raw)
   Uses the glTF-Transform and meshoptimizer packages already installed in the main checkout (no download). */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire('/Users/lgandolfi/Desktop/AI/Github/portfolio/games/aetherstorm-dominion/package.json');
const { NodeIO, Logger } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { dedup, prune, resample, quantize, meshopt, weld } = require('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = require('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const raw = process.argv[2] || '/Volumes/PortableSSD/portfolio-cockpit-arena-tmp/raw';
const out = new URL('../models/', import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setLogger(new Logger(Logger.Verbosity.ERROR));
let a = 0, b = 0;
for (const f of fs.readdirSync(raw).filter((x) => x.endsWith('.glb')).sort()) {
  const src = path.join(raw, f); const doc = await io.read(src);
  await doc.transform(dedup(), weld(), resample({ tolerance: 0.0005 }), prune(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const dst = path.join(out, f); await io.write(dst, doc);
  const s0 = fs.statSync(src).size, s1 = fs.statSync(dst).size; a += s0; b += s1;
  console.log(f.padEnd(22), (s0 / 1024).toFixed(0).padStart(6), 'KB ->', (s1 / 1024).toFixed(0).padStart(5), 'KB');
}
console.log('total', (a / 1024).toFixed(0), 'KB ->', (b / 1024).toFixed(0), 'KB');
