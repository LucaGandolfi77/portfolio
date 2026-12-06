#!/usr/bin/env node
/* Rigenera i fondali di Cabriolo, 5:00 con Blender (headless) e li converte in WebP.
 *   node projects/cabriolo-5am/blender/build-scene.mjs [--quick] [--skip-render]
 * BLENDER e CWEBP possono indicare gli eseguibili se non sono nel PATH.
 * I PNG intermedi restano in una cartella temporanea; nel progetto finiscono solo i .webp
 * e scene-meta.json (orizzonte e posizione del sole, che il gioco usa per il cielo). */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../assets/scene');
const args = process.argv.slice(2);
const tmp = process.env.CABRIOLO_RENDER_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'cabriolo-render-'));
const blender = process.env.BLENDER || 'blender';
const cwebp = process.env.CWEBP || 'cwebp';

if (!args.includes('--skip-render')) {
  execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'build_backdrops.py'),
    '--', tmp, ...(args.includes('--quick') ? ['--quick'] : [])], { stdio: ['ignore', 'ignore', 'inherit'] });
}

fs.mkdirSync(out, { recursive: true });
let total = 0;
for (const f of fs.readdirSync(tmp).filter((n) => n.endsWith('.png') && /^(summer|autumn|winter)-/.test(n)).sort()) {
  const dst = path.join(out, f.replace(/\.png$/, '.webp'));
  // la pianura è già sfocata: si può comprimere di più
  const q = f.includes('-far-') ? 70 : 80;
  execFileSync(cwebp, ['-quiet', '-q', String(q), '-alpha_q', '85', '-m', '6', '-sharp_yuv', path.join(tmp, f), '-o', dst]);
  const kb = fs.statSync(dst).size / 1024;
  total += kb;
  console.log(`${path.basename(dst).padEnd(30)} ${kb.toFixed(0).padStart(5)} KB`);
}
fs.copyFileSync(path.join(tmp, 'scene-meta.json'), path.join(out, 'scene-meta.json'));
console.log(`totale ${total.toFixed(0)} KB → ${path.relative(process.cwd(), out)}`);
