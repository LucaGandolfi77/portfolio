#!/usr/bin/env node
/* Comprime i modelli esportati da Blender (quantizzazione + EXT_meshopt_compression).
   Uso: node tools/pack-models.mjs <cartella GLB grezzi> <cli.js di gltfpack>
   gltfpack (MIT) si installa con `npm i gltfpack`: serve solo qui, non nel gioco.
   I GLB grezzi si ottengono con gli script in blender/, esportando in una cartella temporanea. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [src, cli] = process.argv.slice(2);
if (!src || !cli) { console.error('Uso: node tools/pack-models.mjs <cartella GLB grezzi> <cli.js di gltfpack>'); process.exit(2); }
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models');
if (path.resolve(src) === out) { console.error('La cartella dei GLB grezzi deve essere diversa da assets/models.'); process.exit(2); }
let before = 0, after = 0;
for (const f of fs.readdirSync(src).filter((n) => n.endsWith('.glb')).sort()) {
  const a = path.join(src, f), b = path.join(out, f);
  // le scene sono larghe 140 m: 16 bit tengono l'errore attorno ai 2 mm
  const bits = f.startsWith('scene_') ? '16' : '14';
  // -kn/-km: il gioco cerca nodi e materiali per nome
  const r = spawnSync(process.execPath, [cli, '-i', a, '-o', b, '-c', '-kn', '-km', '-vp', bits, '-vn', '8'], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(f, r.stdout, r.stderr); process.exit(1); }
  if (/warning/i.test(r.stdout + r.stderr)) console.warn(f, (r.stdout + r.stderr).trim());
  before += fs.statSync(a).size; after += fs.statSync(b).size;
  console.log(`${f}: ${fs.statSync(a).size} -> ${fs.statSync(b).size}`);
}
console.log(`totale: ${before} -> ${after}`);
