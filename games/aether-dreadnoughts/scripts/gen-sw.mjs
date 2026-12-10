#!/usr/bin/env node
/* Rewrites the ASSETS list in sw.js from the files on disk (js modules, glb models, icons, vendor). Run after adding a file. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../', import.meta.url));
const walk = (d, ext) => fs.readdirSync(path.join(dir, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), ext) : ext.some(x => e.name.endsWith(x)) ? ['./' + path.join(d, e.name)] : []);
const list = ['./', './index.html', './styles.css', './manifest.webmanifest', './vendor/three.js', ...walk('src', ['.js']), ...walk('assets/models', ['.glb']), ...walk('icons', ['.png'])].sort();
const file = path.join(dir, 'sw.js');
let s = fs.readFileSync(file, 'utf8');
s = s.replace(/const ASSETS = \[[\s\S]*?\];/, `const ASSETS = [\n${list.map(x => `  '${x}'`).join(',\n')}\n];`);
fs.writeFileSync(file, s);
console.log(`sw.js: ${list.length} assets`);
