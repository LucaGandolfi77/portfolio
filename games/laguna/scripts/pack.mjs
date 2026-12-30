#!/usr/bin/env node
/**
 * Packs Blender exports with gltfpack (meshopt compression, names kept).
 *
 *   node scripts/pack.mjs <raw dir> [ids...]
 *
 * GLTFPACK may point at an installed gltfpack cli.js; otherwise npx looks for 0.25.0 (and downloads it if missing).
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [raw, ...ids] = process.argv.slice(2);
const out = fileURLToPath(new URL('../models/', import.meta.url));
const cli = process.env.GLTFPACK;
const run = (args) => cli
  ? execFileSync(process.execPath, [cli, ...args], { stdio: 'inherit' })
  : execFileSync('npx', ['--yes', 'gltfpack@0.25.0', ...args], { stdio: 'inherit' });
let total = 0;
for (const f of readdirSync(raw).filter((x) => x.endsWith('.raw.glb')).sort()) {
  const id = f.replace('.raw.glb', '');
  if (ids.length && !ids.includes(id)) continue;
  // still models: 14 bit positions, made floats again on load; animated ones keep floats
  const still = ['mondo', 'oggetti', 'stanza', 'paese'].includes(id);
  run(['-i', `${raw}/${f}`, '-o', `${out}${id}.glb`, '-cc', '-kn', '-km', ...(still ? ['-vp', '14'] : ['-vpf']), '-af', '30']);
  const kb = statSync(`${out}${id}.glb`).size / 1024;
  total += kb;
  console.log(`${id.padEnd(16)} ${kb.toFixed(0)} kB`);
}
console.log(`total ${total.toFixed(0)} kB`);
