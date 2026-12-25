/* Raw bakes and surfaces -> src/assets. node scripts/pack.mjs <bake dir> <texture dir> */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
const [bake, tex] = process.argv.slice(2), out = fileURLToPath(new URL('../src/assets/', import.meta.url)); fs.mkdirSync(out, { recursive: true });
const own = (d, e) => fs.readdirSync(d).filter((f) => f.endsWith(e) && f[0] !== '.');
for (const f of own(bake, '.lm')) { const b = fs.readFileSync(path.join(bake, f)), n = Math.sqrt(b.length); await sharp(b, { raw: { width: n, height: n, channels: 1 } }).webp({ quality: 74, effort: 5 }).toFile(path.join(out, f.replace('.lm', '.webp'))); }
for (const f of own(bake, '.adk')) fs.copyFileSync(path.join(bake, f), path.join(out, f));
if (tex) {   // surfaces: one column of 512 px tiles, colour and height, in layer order
  const src = fs.readFileSync(new URL('../blender/textures.py', import.meta.url), 'utf8'); const L = [...src.match(/LAYERS = \[([\s\S]*?)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  for (const [e, c, q] of [['rgb', 3, 72], ['h', 1, 66]]) { const b = Buffer.concat(L.map((n) => fs.readFileSync(path.join(tex, `${n}.${e}`)))); await sharp(b, { raw: { width: 512, height: 512 * L.length, channels: c } }).webp({ quality: q, effort: 5 }).toFile(path.join(out, `surface-${e}.webp`)); }
}
let t = 0; for (const f of fs.readdirSync(out)) { const s = fs.statSync(path.join(out, f)).size; t += s; if (s > 9e4) console.log(f, (s / 1024).toFixed(0), 'kB'); } console.log('total', (t / 1048576).toFixed(2), 'MB');
