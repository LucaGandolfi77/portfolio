#!/usr/bin/env node
/**
 * Ambito della suite Playwright (e2e) per i file cambiati. Lo usa `npm run verify`.
 *
 * Regole:
 *  - --all (o file cambiati non leggibili): suite completa;
 *  - modifiche a harness (`tools/quality/` diverso dalle spec) o a file
 *    condivisi del sito (assets, pagine root, ecc.): suite completa;
 *  - catalogo (cambia a ogni pubblicazione): le spec globali del portale;
 *  - modifiche a una spec e2e o a una sua app: solo quella spec e, se l'app ha
 *    una build Vite, solo la sua build;
 *  - modifiche a file non eseguiti dagli e2e (README, docs, script di build…):
 *    nessun e2e.
 *
 * Scrive coppie `chiave=valore`:
 *   e2e=true|false  full=true|false  apps=<dir> …  specs=e2e/<file>.spec.mjs …
 *   shards=["1/8",…]  le parti in cui si può dividere la suite
 *
 * Uso locale:
 *   node scripts/ci-e2e-scope.mjs --files games/bucio/src/main.js
 *   node scripts/ci-e2e-scope.mjs --all
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const E2E_DIR = path.join(ROOT, 'tools/quality/e2e');
const argv = process.argv.slice(2);

const add = (map, key, value) => {
  let set = map.get(key);
  if (!set) map.set(key, (set = new Set()));
  set.add(value);
  return set;
};

// Le spec del portale: home, elenchi e catalogo.
const PORTAL = new Set(['e2e/arcade-catalog.spec.mjs', 'e2e/games-smoke.spec.mjs', 'e2e/home-styles.spec.mjs']);

/** Legge le spec e capisce a quale app (con build o statica) appartengono. */
function discoverSpecs() {
  const specs = new Map(); // 'e2e/x.spec.mjs' -> { app, built }
  for (const file of readdirSync(E2E_DIR).filter((f) => f.endsWith('.spec.mjs')).sort()) {
    const rel = `e2e/${file}`;
    const text = readFileSync(path.join(E2E_DIR, file), 'utf8');
    const dist = text.match(/const DIST = join\(ROOT, ([^)]+)\)/);
    if (dist) {
      const parts = [...dist[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
      const app = parts.slice(0, 2).join('/');
      if (app && existsSync(path.join(ROOT, app))) {
        specs.set(rel, { app, built: true });
        continue;
      }
    }
    const appMatch = text.match(/const APP = '([^']+)'/);
    if (appMatch) {
      const app = appMatch[1].replace(/^\/+|\/+$/g, '').split('/').slice(0, 2).join('/');
      if (app && !/dist$/.test(app) && existsSync(path.join(ROOT, app))) {
        specs.set(rel, { app, built: false });
        continue;
      }
    }
    // senza APP: vale per tutte le cartelle che cita; quelle del portale non appartengono a un'app
    const apps = PORTAL.has(rel) ? [] : [...new Set([...text.matchAll(/\b(?:games|projects)\/[\w-]+(?=\/)/g)].map((m) => m[0]))]
      .filter((app) => existsSync(path.join(ROOT, app)));
    specs.set(rel, { app: null, apps, built: false });
  }
  return specs;
}

function gitLines(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function readChangedFiles() {
  const filesIdx = argv.indexOf('--files');
  if (filesIdx >= 0) return argv.slice(filesIdx + 1);
  if (process.env.CHANGED_FILES) {
    return process.env.CHANGED_FILES.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
  }
  const base = process.env.BASE_SHA;
  const head = process.env.HEAD_SHA;
  if (!base || !head) return null;
  const attempts = [
    ['diff', '--name-only', `${base}...${head}`],
    ['diff', '--name-only', base, head],
  ];
  for (const args of attempts) {
    try {
      return gitLines(args);
    } catch {
      // riprova con l'altra forma
    }
  }
  return null; // il chiamante sceglie la suite completa (fail-safe)
}

const CATALOG_FILES = new Set([
  'assets/js/catalog-data.js', 'assets/js/projects-data.js', 'assets/js/catalog-meta.js', 'data/catalog.json',
]);

/** File che non vengono serviti dagli e2e: non devono far partire la suite. */
function isNonRuntime(file) {
  return (
    /\.md$/i.test(file) ||
    /^\.gitignore$/i.test(file) ||
    /^LICENSE/i.test(file) ||
    /^package(-lock)?\.json$/.test(file) ||
    /^docs\//.test(file) ||
    /^data\/(?!catalog\.json$)/.test(file) || // il sito pubblica solo catalog.json
    /^scripts\//.test(file) ||
    /^tools\/(?!quality\/)/.test(file) ||
    /^\.github\//.test(file) ||
    /^reports\//.test(file) ||
    /^\.vscode\//.test(file)
  );
}

function scope(files, specs) {
  const all = (full) => ({
    e2e: 'true',
    full: full ? 'true' : 'false',
    apps: [...new Set([...specs.values()].filter((s) => s.built).map((s) => s.app))].sort().join(' '),
    specs: '',
  });

  if (argv.includes('--all') || files === null) return all(true);
  if (process.env.EVENT_NAME && process.env.EVENT_NAME !== 'pull_request') return all(true);

  const picked = new Set();
  const apps = new Set();
  let full = false;

  for (const file of files) {
    const f = file.replace(/^\.\//, '');
    // una spec modificata: si esegue solo quella (o tutta la suite se è globale)
    if (f.startsWith('tools/quality/e2e/') && f.endsWith('.spec.mjs')) {
      const rel = f.slice('tools/quality/'.length);
      const info = specs.get(rel);
      if (!info || (!info.app && !info.apps?.length)) {
        full = true;
        break;
      }
      picked.add(rel);
      if (info.built) apps.add(info.app);
      continue;
    }
    if (isNonRuntime(f)) continue;
    // catalogo e dati generati: cambiano a ogni pubblicazione, riguardano il portale
    if (CATALOG_FILES.has(f)) {
      for (const rel of PORTAL) picked.add(rel);
      continue;
    }
    // harness e2e: suite completa
    if (f.startsWith('tools/quality/')) {
      full = true;
      break;
    }
    // app del portfolio: si scelgono le spec che la testano
    const appMatch = f.match(/^(games|projects)\/([^/]+)\//);
    if (appMatch) {
      const app = `${appMatch[1]}/${appMatch[2]}`;
      for (const [rel, info] of specs) {
        if (info.app !== app && !info.apps?.includes(app)) continue;
        picked.add(rel);
        if (info.built) apps.add(app);
      }
      continue;
    }
    // qualunque altro file del sito (assets, data, pagine root…) riguarda tutti
    full = true;
    break;
  }

  if (full) return all(true);
  return {
    e2e: picked.size > 0 ? 'true' : 'false',
    full: 'false',
    apps: [...apps].sort().join(' '),
    specs: [...picked].sort().map((rel) => `e2e/${rel.replace(/^e2e\//, '')}`).join(' '),
  };
}

const specs = discoverSpecs();
const result = scope(readChangedFiles(), specs);
// Quante parti: 8 per la suite completa, una ogni 4 spec per quella mirata.
const count = result.full === 'true' ? 8 : Math.min(8, Math.max(1, Math.ceil(result.specs.split(' ').length / 4)));
result.shards = JSON.stringify(Array.from({ length: count }, (_, i) => `${i + 1}/${count}`));
for (const [key, value] of Object.entries(result)) console.log(`${key}=${value}`);
