// Rewrites the file lists inside sw.js: node scripts/sw-list.mjs [--check]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), walk = (d) => fs.readdirSync(path.join(R, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`])).sort();
const all = ['src', 'styles', 'vendor', 'models', 'icons'].flatMap(walk).filter((f) => !/\.DS_Store|cover\.webp|\.svg$/.test(f)), late = (f) => /^models\/(?!gente|mondo)/.test(f) || /icon-(512|maskable)/.test(f);
const list = (n, a) => `const ${n} = [\n${a.map((f) => `  './${f}'`).join(',\n')}\n];`;
export const block = `// list:start\n${list('CORE', ['', 'index.html', 'manifest.webmanifest', ...all.filter((f) => !late(f))])}\n${list('REST', all.filter(late))}\n// list:end`;
const f = path.join(R, 'sw.js'), old = fs.readFileSync(f, 'utf8'), now = old.replace(/\/\/ list:start[\s\S]*\/\/ list:end/, () => block);
if (process.argv.includes('--check')) { if (old !== now) { console.error('sw.js: list out of date'); process.exit(1); } } else fs.writeFileSync(f, now);
