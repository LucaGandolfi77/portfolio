#!/usr/bin/env node
/* Quantizes and meshopt-compresses the raw GLB files made by the Blender scripts.
   node tools/pack-models.mjs <raw folder> <gltfpack cli.js> [name filter]
   gltfpack (MIT, `npm i gltfpack`) is a build tool only: the game ships just the small decoder in vendor/. */
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const [src, cli, only = ''] = process.argv.slice(2);
if (!src || !cli) { console.error('usage: node tools/pack-models.mjs <raw folder> <gltfpack cli.js> [filter]'); process.exit(2); }
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'models'); let a = 0, b = 0;
for (const f of fs.readdirSync(src).filter((n) => n.endsWith('.glb') && n.includes(only)).sort()) {
  const i = path.join(src, f), o = path.join(out, f), set = f.startsWith('set_');
  const args = ['-i', i, '-o', o, '-c', '-kn', '-km', '-ke', '-vp', set ? '15' : '13', '-vn', '8', ...(set ? ['-kv', '-vtf'] : ['-vt', '12']), '-vc', '8', '-at', '12', '-ar', '10', '-af', '15'];
  const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  if (r.status) { console.error(f, r.stdout, r.stderr); process.exit(1); }
  const w = (r.stdout + r.stderr).trim(); if (w) console.log(w);
  a += fs.statSync(i).size; b += fs.statSync(o).size; console.log(`${f}: ${fs.statSync(i).size} -> ${fs.statSync(o).size}`);
}
console.log(`total ${a} -> ${b}`);
