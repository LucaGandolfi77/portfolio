/** Comprime blender/people/<id>.glb (meshopt) in public/models/people/<id>.glb. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
const bin = `${dir}node_modules/.bin/gltfpack`;
const only = process.argv.slice(2);
mkdirSync(`${dir}public/models/people`, { recursive: true });
let total = 0;
for (const file of readdirSync(`${dir}blender/people`).filter((f) => f.endsWith('.glb'))) {
  if (only.length && !only.includes(file.replace('.glb', ''))) continue;
  const out = `public/models/people/${file}`;
  // -kn: servono i nomi delle ossa, usate per nome da src/world/poses.ts.
  execFileSync(process.execPath, [bin, '-i', `blender/people/${file}`, '-o', out, '-cc', '-kn', '-km', '-vp', '15', '-vn', '10'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  const kb = statSync(`${dir}${out}`).size / 1024;
  total += kb;
  console.log(`${out}: ${kb.toFixed(0)} kB`);
}
console.log(`totale persone: ${total.toFixed(0)} kB`);
