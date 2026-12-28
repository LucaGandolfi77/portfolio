#!/usr/bin/env node
/**
 * verify.mjs — tutti i controlli prima di pubblicare, in locale.
 *
 * GitHub fa solo la build del sito e la pubblica (deploy.yml): nessun test gira
 * là. Questo comando va quindi lanciato, e deve passare, prima di ogni push su
 * main. Guarda che cosa è cambiato rispetto a origin/main e prova solo quello:
 *
 *   1. in parallelo: sintassi, test di logica, audit di progetti e pagine,
 *      catalogo e versioni, cache delle PWA, test degli strumenti di versioning
 *   2. test delle app con build (Vite/TS) toccate
 *   3. Playwright: le spec delle app toccate; se cambia il catalogo anche quelle
 *      del portale; se cambia un file condiviso, la suite completa
 *
 * Uso:
 *   npm run verify                # solo ciò che è cambiato
 *   npm run verify -- --all       # tutto, suite Playwright completa
 *   npm run verify -- --no-e2e    # senza browser
 *   npm run verify -- --install   # consente `npm ci` nelle app senza node_modules
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const flags = new Set(process.argv.slice(2));
const known = new Set(['--all', '--no-e2e', '--install']);
for (const f of flags) if (!known.has(f)) { console.error(`Opzione sconosciuta: ${f}`); process.exit(2); }
const ALL = flags.has('--all');

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const lines = (text) => text.split('\n').filter(Boolean);

function changedFiles() {
  const base = git('merge-base', 'origin/main', 'HEAD').trim();
  return [...new Set([
    ...lines(git('diff', '--name-only', '--no-renames', base)), // commit del ramo e modifiche non salvate
    ...lines(git('ls-files', '--others', '--exclude-standard')),
  ])];
}

const results = [];
function run(name, cmd, args, { cwd = ROOT, live = false, env = {} } = {}) {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout?.on('data', (d) => { out += d; });
    child.stderr?.on('data', (d) => { out += d; });
    const done = (ok, extra = '') => {
      const s = ((Date.now() - t0) / 1000).toFixed(0);
      results.push({ name, ok });
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${s} s)`);
      if (!ok) {
        const all = `${out}${extra}`.trim().split('\n');
        const bad = all.filter((l) => /^(FAIL|not ok|✗|✖|❌)/.test(l.trim()));
        console.log([...new Set([...bad.slice(0, 20), ...all.slice(-20)])].join('\n').replace(/^/gm, '      '));
      }
      resolve(ok);
    };
    child.on('error', (e) => done(false, String(e)));
    child.on('close', (code) => done(code === 0));
  });
}
function fail(name, why) {
  results.push({ name, ok: false });
  console.log(`FAIL ${name}\n      ${why}`);
}

const portFree = (port) => new Promise((resolve) => {
  const s = net.connect({ port, host: '127.0.0.1' });
  s.once('connect', () => { s.destroy(); resolve(false); });
  s.once('error', () => resolve(true));
});

function builtApps() {
  const out = [];
  for (const section of ['games', 'projects']) {
    for (const e of readdirSync(path.join(ROOT, section), { withFileTypes: true })) {
      const file = path.join(ROOT, section, e.name, 'package.json');
      if (!e.isDirectory() || !existsSync(file)) continue;
      const cfg = JSON.parse(readFileSync(file, 'utf8')).portfolio;
      if (cfg?.build) out.push({ dir: `${section}/${e.name}`, ...cfg });
    }
  }
  return out;
}

const files = ALL ? [] : changedFiles();
console.log(ALL ? 'Controllo completo' : `File cambiati rispetto a origin/main: ${files.length}`);
if (!ALL && !files.length) { console.log('Niente da controllare.'); process.exit(0); }

// 1) controlli statici e di logica, indipendenti tra loro
const node = process.execPath;
await Promise.all([
  run('sintassi', node, ['scripts/check-syntax.mjs']),
  run('test di logica', node, ['scripts/run-tests.mjs']),
  run('audit dei progetti', node, ['scripts/audit-projects.mjs', '--baseline=tools/quality/audit-baseline.json']),
  run('audit delle pagine', node, ['scripts/audit-pages.mjs']),
  run('catalogo e versioni', 'npm', ['run', '--silent', 'versions:check']),
]);

// 2) che cosa provare nel browser e quali app compilare
const scopeOut = execFileSync(node, ['scripts/ci-e2e-scope.mjs', ...(ALL ? ['--all'] : ['--files', ...files])], { cwd: ROOT, encoding: 'utf8' });
const scope = Object.fromEntries(lines(scopeOut).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const e2e = scope.e2e === 'true' && !flags.has('--no-e2e');
const e2eApps = new Set(e2e ? scope.apps.split(' ').filter(Boolean) : []);

let buildsOk = true;
for (const app of builtApps()) {
  const touched = ALL || files.some((f) => f.startsWith(`${app.dir}/`));
  if (!touched && !e2eApps.has(app.dir)) continue;
  const cwd = path.join(ROOT, app.dir);
  if (!existsSync(path.join(cwd, 'node_modules'))) {
    if (!flags.has('--install')) {
      fail(`${app.dir}: dipendenze`, 'Manca node_modules: rilancia con --install (scarica i pacchetti da npm).');
      buildsOk = false;
      continue;
    }
    if (!(await run(`${app.dir}: npm ci`, 'npm', ['ci', '--no-audit', '--no-fund'], { cwd }))) { buildsOk = false; continue; }
  }
  if (touched && app.test) await run(`${app.dir}: test`, 'npm', ['run', app.test], { cwd });
  if (!(await run(`${app.dir}: build`, 'npm', ['run', app.build], { cwd }))) buildsOk = false;
}

// 3) Playwright
if (e2e) {
  const quality = path.join(ROOT, 'tools/quality');
  const modules = path.join(quality, 'node_modules');
  if (!existsSync(modules)) {
    // In un worktree si usa la copia già installata nella cartella principale.
    const main = path.join(path.dirname(path.resolve(ROOT, git('rev-parse', '--git-common-dir').trim())), 'tools/quality/node_modules');
    if (main !== modules && existsSync(main)) symlinkSync(main, modules);
  }
  if (!existsSync(modules)) fail('Playwright', 'Manca tools/quality/node_modules: esegui npm ci in tools/quality.');
  else if (!buildsOk) fail('Playwright', 'Non eseguito: una app da provare non è compilata.');
  // Un server già acceso potrebbe servire un'altra copia del repository.
  else if (!(await portFree(4173))) fail('Playwright', 'La porta 4173 è occupata, forse dai test di un\'altra sessione: riprova quando è libera.');
  else {
    const specs = scope.full === 'true' ? [] : scope.specs.split(' ').filter(Boolean);
    console.log(`Playwright: ${specs.length ? specs.join(' ') : 'suite completa'}`);
    const ok = await run('Playwright', 'npm', ['test', '--', ...specs], { cwd: quality, live: true });
    if (!ok) {
      // Con il Mac carico un gioco 3D può superare i tempi: i test falliti si
      // ripetono uno alla volta. Chi fallisce anche da solo resta rosso.
      results.pop();
      console.log('Ripeto da soli i test falliti');
      await run('Playwright, falliti ripetuti da soli', 'npm', ['test', '--', ...specs, '--last-failed', '--workers=1'], { cwd: quality, live: true });
    }
  }
} else {
  console.log(flags.has('--no-e2e') ? 'Playwright: saltato con --no-e2e' : 'Playwright: nessuna spec per questi file');
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} controlli passati`);
if (failed.length) console.log(`Da sistemare: ${failed.map((r) => r.name).join(', ')}`);
process.exit(failed.length ? 1 : 0);
