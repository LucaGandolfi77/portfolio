#!/usr/bin/env node
/**
 * Comprime i modelli GLB con glTF-Transform: weld + quantize + EXT_meshopt_compression.
 * Uso:
 *   node scripts/optimize-models.mjs            # ottimizza public/assets/models/*.glb
 *   node scripts/optimize-models.mjs --dir=DIR  # ottimizza una cartella specifica
 * Richiede le dipendenze dev @gltf-transform/* e meshoptimizer (npm install).
 */
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirArg = process.argv.find((arg) => arg.startsWith('--dir='));
const modelsDir = dirArg ? path.resolve(dirArg.slice('--dir='.length)) : path.join(root, 'public/assets/models');

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  .setLogger(new Logger(Logger.Verbosity.ERROR));

const files = readdirSync(modelsDir).filter((f) => f.endsWith('.glb')).sort();
let before = 0;
let after = 0;
for (const file of files) {
  const full = path.join(modelsDir, file);
  const sizeBefore = statSync(full).size;
  const document = await io.read(full);
  await document.transform(
    dedup(),
    weld(),
    prune(),
    quantize({ quantizePosition: 14, quantizeNormal: 10 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const out = await io.writeBinary(document);
  writeFileSync(full, out);
  before += sizeBefore;
  after += out.byteLength;
  console.log(
    `${file.padEnd(26)} ${(sizeBefore / 1024).toFixed(0).padStart(6)} KB -> ${(out.byteLength / 1024).toFixed(0).padStart(6)} KB`,
  );
}
console.log(
  `Totale: ${(before / 1048576).toFixed(2)} MB -> ${(after / 1048576).toFixed(2)} MB (-${Math.round((1 - after / before) * 100)}%)`,
);
