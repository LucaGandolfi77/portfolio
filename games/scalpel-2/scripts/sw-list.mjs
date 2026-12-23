/* Rewrites the ASSETS list in sw.js from the files actually shipped. Run after adding or removing a file. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function shipped() {
  const out = ['./', './index.html', './manifest.webmanifest'];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) if (!e.name.startsWith('.')) e.isDirectory() ? walk(`${d}/${e.name}`) : out.push(`./${d}/${e.name}`); };
  ['css', 'js', 'vendor', 'assets'].forEach(walk);
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = path.join(root, 'sw.js'), s = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, s.replace(/\/\/ list:start[\s\S]*?\/\/ list:end/, `// list:start\n${shipped().map((p) => `  '${p}',`).join('\n')}\n  // list:end`));
  console.log(shipped().length, 'files');
}
