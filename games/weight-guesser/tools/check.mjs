#!/usr/bin/env node
/*
 * Peso Massimo — controllo locale senza dipendenze.
 * Usage: node tools/check.mjs [--fast]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAST = process.argv.includes('--fast');
const errors = [];
const ok = [];
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function checkJs() {
  const dirs = ['js', 'test'];
  let count = 0;
  for (const dir of dirs) {
    if (!exists(dir)) continue;
    for (const file of fs.readdirSync(path.join(ROOT, dir))) {
      if (!/\.(mjs|js)$/.test(file)) continue;
      const rel = `${dir}/${file}`;
      const result = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
      if (result.status !== 0) errors.push(`${rel}: ${(result.stderr || '').trim().split('\n').slice(0, 2).join(' ')}`);
      count += 1;
    }
  }
  ok.push(`${count} file JS validi`);
}

function checkAssets() {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  for (const icon of manifest.icons || []) {
    if (!exists(icon.src)) errors.push(`icona mancante: ${icon.src}`);
  }
  for (const shot of manifest.screenshots || []) {
    if (!exists(shot.src)) errors.push(`screenshot mancante: ${shot.src}`);
  }
  const sw = read('sw.js');
  const shell = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
  if (!shell) {
    errors.push('sw.js: APP_SHELL non trovato');
    return;
  }
  let count = 0;
  for (const match of shell[1].matchAll(/'\.\/([^']+)'/g)) {
    if (match[1] && !exists(match[1])) errors.push(`file in cache mancante: ${match[1]}`);
    count += 1;
  }
  ok.push(`${count} file nella shell offline`);
  const sprites = fs.existsSync(path.join(ROOT, 'art', 'sprites'))
    ? fs.readdirSync(path.join(ROOT, 'art', 'sprites')).filter((file) => file.endsWith('.webp')).length
    : 0;
  if (sprites < 29) errors.push(`sprite mancanti: ${sprites}/29`);
  else ok.push(`${sprites} sprite WebP`);
}

function checkHtml() {
  const html = read('index.html');
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) errors.push('index.html: viewport mancante');
  if (!/<html[^>]+lang=/i.test(html)) errors.push('index.html: lang mancante');
  if (!/<link[^>]+rel=["']manifest["']/i.test(html)) errors.push('index.html: manifest mancante');
  if (!/serviceWorker/.test(html) && !/registerServiceWorker/.test(read('js/app.js'))) errors.push('service worker non registrato');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
  for (const ref of refs) {
    if (/^(?:https?:|data:|#|mailto:)/.test(ref)) continue;
    const clean = ref.split('?')[0].split('#')[0];
    if (clean && !exists(clean)) errors.push(`index.html: riferimento mancante ${clean}`);
  }
  ok.push('HTML e riferimenti locali coerenti');
}

function checkPwa() {
  const sw = read('sw.js');
  if (!sw.includes('__BUILD_ID__')) errors.push('sw.js: manca __BUILD_ID__');
  if (!sw.includes('weight-guesser')) errors.push('sw.js: APP_ID inatteso');
  if (!sw.includes('1.0.0')) errors.push('sw.js: versione non aggiornata');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  if (!String(manifest.start_url).startsWith('.')) errors.push('manifest: start_url non relativo');
  if (!String(manifest.scope).startsWith('.')) errors.push('manifest: scope non relativo');
  ok.push('service worker e manifest versionati');
}

checkJs();
checkAssets();
checkHtml();
checkPwa();

if (!FAST) {
  const tests = spawnSync(process.execPath, ['--test'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  if (tests.status !== 0) {
    errors.push(`test falliti:\n${(tests.stdout || '').split('\n').slice(-15).join('\n')}`);
  } else {
    const line = (tests.stdout || '').match(/^# pass \d+$/m);
    ok.push(`test: ${line ? line[0].replace('# ', '') : 'ok'}`);
  }
}

for (const line of ok) console.log(`ok   ${line}`);
for (const line of errors) console.error(`FAIL ${line}`);
console.log(errors.length ? `\n${errors.length} errore/i` : '\nPeso Massimo: tutto in ordine.');
process.exit(errors.length ? 1 : 0);
