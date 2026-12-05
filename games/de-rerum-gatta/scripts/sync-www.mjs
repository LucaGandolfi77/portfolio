#!/usr/bin/env node
/* Copies the browser app into www/ for Capacitor.
 * Run after changing index.html, CSS, JS, icons, vendor or models:
 *   node games/de-rerum-gatta/scripts/sync-www.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(ROOT, 'www');
const FILES = ['index.html', 'style.css', 'manifest.webmanifest', 'sw.js', 'monetization.js'];
const DIRS = ['js', 'icons', 'models', 'vendor'];

fs.mkdirSync(WWW, { recursive: true });
for (const file of FILES) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) continue;
  fs.copyFileSync(src, path.join(WWW, file));
}
// Capacitor serves www/ as the document root, so the shared kit path becomes local.
const destIndex = path.join(WWW, 'index.html');
if (fs.existsSync(destIndex)) {
  const html = fs.readFileSync(destIndex, 'utf8').replace('../_kit/monetization.js', 'monetization.js');
  fs.writeFileSync(destIndex, html);
}
for (const dir of DIRS) {
  const src = path.join(ROOT, dir);
  const dest = path.join(WWW, dir);
  if (!fs.existsSync(src)) continue;
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true });
}
// Keep the tiny monetization bridge in sync with the shared kit.
const kit = path.join(ROOT, '..', '_kit', 'monetization.js');
if (fs.existsSync(kit)) fs.copyFileSync(kit, path.join(WWW, 'monetization.js'));
console.log('www/ synced from', path.relative(process.cwd(), ROOT));
