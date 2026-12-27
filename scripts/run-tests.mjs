#!/usr/bin/env node
/**
 * run-tests.mjs — scopre ed esegue i test di ogni app in projects/ e games/.
 *
 * Convenzione (nessuna lista da mantenere a mano in CI):
 *   <app>/test(s)/*.test.{mjs,js,cjs}   -> eseguiti con `node --test`
 *   <app>/test(s)/*test*.{mjs,cjs,js}   -> script autonomi, eseguiti con `node`
 *                                          (es. logic-test.mjs, run-tests.cjs)
 * File che iniziano con "." o "_" sono helper e vengono ignorati.
 * Le app con package.json e script "test" che richiede dipendenze (Vite/TS)
 * sono testate da scripts/build-site.mjs, non qui.
 *
 * I test girano con TZ=UTC come in CI (alcuni dipendono dal fuso orario).
 *
 * Uso:
 *   node scripts/run-tests.mjs              # tutte le app
 *   node scripts/run-tests.mjs games/snake  # solo alcune app
 *   node scripts/run-tests.mjs --list       # elenca cosa verrebbe eseguito
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const LIST = argv.includes('--list');
const only = argv.filter((a) => !a.startsWith('--')).map((a) => a.replace(/\/$/, ''));

function appDirs() {
  const out = [];
  for (const section of ['projects', 'games']) {
    for (const e of fs.readdirSync(path.join(ROOT, section), { withFileTypes: true })) {
      if (e.isDirectory()) out.push(`${section}/${e.name}`);
    }
  }
  return out.filter((d) => !only.length || only.includes(d));
}

function discover(app) {
  const unit = [];
  const scripts = [];
  for (const dirName of ['test', 'tests']) {
    const dir = path.join(ROOT, app, dirName);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).sort()) {
      if (/^[._]/.test(f) || !/\.(mjs|cjs|js)$/.test(f)) continue;
      const rel = path.join(app, dirName, f);
      if (!fs.statSync(path.join(ROOT, rel)).isFile()) continue;
      if (/\.test\.(mjs|cjs|js)$/.test(f)) unit.push(rel);
      else if (/test|spec/i.test(f)) scripts.push(rel);
    }
  }
  return { unit, scripts };
}

const queue = [];
for (const app of appDirs()) {
  const { unit, scripts } = discover(app);
  if (!unit.length && !scripts.length) continue;
  if (LIST) {
    console.log(app, [...unit, ...scripts].map((f) => path.basename(f)).join(' '));
    continue;
  }
  if (unit.length) queue.push({ app, args: ['--test', ...unit] });
  for (const f of scripts) queue.push({ app, args: [f] });
}

const results = [];
function runOne({ app, args }) {
  const t0 = Date.now();
  return new Promise((resolve) => {
    execFile(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 180_000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, TZ: 'UTC' } }, (error, stdout, stderr) => {
      const ok = !error;
      const ms = Date.now() - t0;
      results.push({ app, cmd: args.join(' '), ok, ms });
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${app} :: ${args.filter((a) => a !== '--test').map((a) => path.basename(a)).join(', ')} (${ms} ms)`);
      if (!ok) {
        const tail = `${stdout || ''}\n${stderr || ''}`.trim().split('\n').slice(-25).join('\n');
        console.log(tail.replace(/^/gm, '      '));
      }
      resolve();
    });
  });
}

// Le app sono indipendenti: più insieme, ma mai più di metà dei core, così i
// test non si rubano la CPU a vicenda.
const JOBS = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 2)));
await Promise.all(Array.from({ length: JOBS }, async () => {
  while (queue.length) await runOne(queue.shift());
}));

if (!LIST) {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} test run passed`);
  process.exit(failed.length ? 1 : 0);
}
