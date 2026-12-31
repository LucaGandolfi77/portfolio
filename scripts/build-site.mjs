#!/usr/bin/env node
/**
 * build-site.mjs — costruisce _site/, l'unico artefatto pubblicato su GitHub Pages.
 *
 * Prima il deploy caricava l'intero repository (`path: '.'`): libri, script
 * Python, progetti nativi Capacitor, keystore. Qui invece si parte da ciò che
 * è tracciato in git (mai file locali come chiavi API o node_modules) e si
 * copia solo il sito:
 *
 *   radice      index.html, games.html, projects.html, manifest.json, sw.js,
 *               robots.txt, top_buttons.js, .nojekyll
 *   cartelle    assets/, i18n/, pages/, projects/, games/
 *   archivio    labs/books/old_books.csv
 *   esclusi     gli altri file di labs/, docs/, scripts/, tools/, config/, .github/, ...
 *
 * Dentro projects/ e games/ vengono scartati sorgenti e tooling che non
 * servono al browser (package.json, config TS/Vite/Capacitor, test, progetti
 * android/ios, copie www/, keystore, script shell/Python).
 *
 * App con build (Vite/TS): dichiarano nel proprio package.json
 *   "portfolio": { "build": "build", "test": "test", "out": "dist",
 *                  "publishAt": "verso-il-17", "basePath": true }
 * Lo script esegue `npm ci` (o `npm install` se manca il lockfile), i test, la build e copia `out/` in
 * `_site/<publishAt>/`. Il sorgente dell'app non viene pubblicato.
 *
 * Service worker: in ogni sw.js `__BUILD_ID__` diventa lo SHA del commit;
 * i SW senza segnaposto ricevono un commento con lo SHA, così il browser
 * vede un worker nuovo a ogni deploy.
 *
 * Uso:
 *   node scripts/build-site.mjs                # build completa
 *   node scripts/build-site.mjs --skip-tests   # compila le app senza i loro test (GitHub)
 *   node scripts/build-site.mjs --skip-builds  # salta le app Vite (più veloce)
 *   BUILD_ID=abc123 node scripts/build-site.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generateSitemap } from './lib/sitemap.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '_site');
const SKIP_BUILDS = process.argv.includes('--skip-builds');
const SKIP_TESTS = process.argv.includes('--skip-tests');
const BUILD_ID = (process.env.BUILD_ID || process.env.GITHUB_SHA || gitSha()).slice(0, 12);
const REPO = (process.env.GITHUB_REPOSITORY || '/portfolio').split('/').pop();

const ROOT_FILES = new Set(['labs/books/old_books.csv', 'index.html', 'games.html', 'projects.html', 'manifest.json', 'sw.js', 'robots.txt', 'top_buttons.js', '.nojekyll']);
const ROOT_DIRS = ['assets/', 'i18n/', 'pages/', 'projects/', 'games/', 'data/'];

// Percorsi dentro projects/ e games/ che non servono al browser.
const EXCLUDE = [
  /(^|\/)(node_modules|android|ios|www|tests?|\.github|\.vscode)\//,
  /(^|\/)(package(-lock)?\.json|tsconfig[\w.-]*\.json|vite\.config\.\w+|vitest\.config\.\w+|capacitor\.config\.\w+|bubblewrap\.json|vercel\.json|twa-manifest\.json)$/,
  /(^|\/)(version|metadata)\.json$/,
  /(^|\/)\.(gitignore|gitattributes|env[\w.-]*|nvmrc|DS_Store)$/,
  /\.(keystore|jks|pem|key|p12|sh|py|pyc|ts|tsx|map)$/i,
  /(^|\/)(build|preview)\.mjs$/,
  /(^|\/)smoke\.mjs$/,
  /^(projects|games)\/[^/]+\/(tools|scripts|docs)\//,
  /\.md$/i
];

function gitSha() {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); }
  catch { return 'local'; }
}

function log(msg) { console.log(`[build-site] ${msg}`); }

function trackedFiles() {
  return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\0').filter(Boolean)
    .filter((f) => fs.existsSync(path.join(ROOT, f)));
}

function buildApps() {
  const apps = [];
  for (const section of ['projects', 'games']) {
    for (const e of fs.readdirSync(path.join(ROOT, section), { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const pkgPath = path.join(ROOT, section, e.name, 'package.json');
      if (!fs.existsSync(pkgPath)) continue;
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg.portfolio && pkg.portfolio.build) apps.push({ dir: `${section}/${e.name}`, cfg: pkg.portfolio });
    }
  }
  return apps;
}

function copyFile(rel, destRel = rel) {
  const dest = path.join(OUT, destRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(ROOT, rel), dest);
}

function npm(dir, args, env = {}) {
  log(`  ${dir}: npm ${args.join(' ')}`);
  const r = spawnSync('npm', args, { cwd: path.join(ROOT, dir), stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`npm ${args.join(' ')} failed in ${dir}`);
}

function stampServiceWorkers(dir) {
  let stamped = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/(^|[-_])sw\.js$|^service-worker\.js$/.test(e.name)) continue;
      const src = fs.readFileSync(p, 'utf8');
      const out = src.includes('__BUILD_ID__')
        ? src.replaceAll('__BUILD_ID__', BUILD_ID)
        : `// build: ${BUILD_ID}\n${src}`;
      fs.writeFileSync(p, out);
      stamped++;
    }
  };
  walk(dir);
  return stamped;
}

function dirSize(dir) {
  let bytes = 0; let files = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else { bytes += fs.statSync(p).size; files++; }
    }
  };
  walk(dir);
  return { bytes, files };
}

const VERSION_SYMBOLS = {
  prototype: '◇', alpha: '◐', beta: '◆', 'release-candidate': '◈', stable: '●',
  maintenance: '▣', archived: '▤', 'rough-cut': '✂', 'final-cut': '★',
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function outputPathForUrl(url) {
  let rel = String(url || '').replace(/^\/+/, '');
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  else if (!/\.[a-z0-9]+$/i.test(rel)) rel += '/index.html';
  return path.join(OUT, rel);
}

function versionBanner(meta) {
  if (!meta) return '';
  const symbol = VERSION_SYMBOLS[meta.status] || '◈';
  const changelog = meta.changelogUrl
    ? `<a class="item-version-changelog" href="${escapeHtml(meta.changelogUrl)}" target="_blank" rel="noopener noreferrer">Changelog ↗</a>`
    : '';
  return `<!-- versioning:banner -->
<aside class="item-version-banner" aria-label="Version">
  <span class="version-badge">v${escapeHtml(meta.version)}</span>
  <span class="status-badge status-${escapeHtml(meta.status)}"><span aria-hidden="true">${symbol}</span> ${escapeHtml(meta.statusLabel || meta.status)}</span>
  ${meta.preRelease ? '<span class="pre1-badge">Pre-1.0</span>' : ''}
  <span class="item-version-date">Updated ${escapeHtml(meta.updated)}</span>
  ${changelog}
</aside>`;
}

function injectVersionBanners() {
  const catalogFile = path.join(ROOT, 'data', 'catalog.json');
  if (!fs.existsSync(catalogFile)) throw new Error('data/catalog.json is missing: run npm run versions:generate');
  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  const targets = new Map();
  for (const item of catalog.items) targets.set(outputPathForUrl(item.url), item);
  targets.set(path.join(OUT, 'index.html'), catalog.website);
  let injected = 0;
  const missing = [];
  for (const [target, meta] of targets) {
    if (!fs.existsSync(target)) {
      const built = apps.some((app) => app.cfg.publishAt && (meta.url === app.cfg.publishAt || meta.url === `${app.cfg.publishAt}/` || meta.url?.startsWith(`${app.cfg.publishAt}/`)));
      if (SKIP_BUILDS && built) continue;
      missing.push(`${meta.id} -> ${path.relative(OUT, target)}`);
      continue;
    }
    if (!/\.html$/i.test(target)) continue;
    let html = fs.readFileSync(target, 'utf8');
    if (html.includes('<!-- versioning:banner -->')) continue;
    const depth = path.relative(OUT, path.dirname(target)).split(path.sep).filter(Boolean).length;
    const prefix = depth ? '../'.repeat(depth) : '';
    if (!html.includes('version-badges.css')) {
      const link = `  <link rel="stylesheet" href="${prefix}assets/css/version-badges.css">\n`;
      html = html.includes('</head>') ? html.replace('</head>', `${link}</head>`) : `${link}${html}`;
    }
    const banner = versionBanner(meta);
    html = html.includes('</body>') ? html.replace('</body>', `${banner}\n</body>`) : `${html}\n${banner}\n`;
    fs.writeFileSync(target, html);
    injected++;
  }
  if (missing.length) {
    // Un catalogo può citare pagine non ancora pubblicate (o rimosse): non
    // blocchiamo l'intero deploy per quelle voci. `audit-pages.mjs` resta il
    // controllo che fallisce esplicitamente sui path mancanti.
    log(`warning: ${missing.length} pagine del catalogo senza target per il banner: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? ', …' : ''}`);
  }
  log(`${injected} pagine con banner versione`);
}

// ---------------------------------------------------------------- main
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
log(`build ${BUILD_ID} · repo /${REPO}/`);

const apps = buildApps();
const appDirs = apps.map((a) => `${a.dir}/`);

// 1) file statici tracciati
let copied = 0;
for (const f of trackedFiles()) {
  if (!(ROOT_FILES.has(f) || ROOT_DIRS.some((d) => f.startsWith(d)))) continue;
  if (f.startsWith('data/') && f !== 'data/catalog.json') continue;
  if (appDirs.some((d) => f.startsWith(d))) continue; // pubblicate dalla loro build
  if ((f.startsWith('projects/') || f.startsWith('games/')) && EXCLUDE.some((re) => re.test(f))) continue;
  copyFile(f);
  copied++;
}
if (!fs.existsSync(path.join(OUT, '.nojekyll'))) fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// Nuovi asset non ancora tracciati in locale: in CI sono già in
// git, ma la build locale deve funzionare anche prima del commit.
for (const rel of ['assets/books-it.json', 'assets/css/books.css', 'assets/js/books.js', 'assets/images/books/stack.webp',
                   'data/catalog.json', 'assets/js/catalog-meta.js', 'assets/css/version-badges.css']) {
  if (fs.existsSync(path.join(ROOT, rel)) && !fs.existsSync(path.join(OUT, rel))) {
    copyFile(rel);
    copied++;
  }
}
log(`${copied} file statici copiati`);

// 2) app con build
for (const { dir, cfg } of apps) {
  if (SKIP_BUILDS) { log(`skip build: ${dir}`); continue; }
  log(`build app: ${dir}`);
  // Le app nuove possono non avere ancora un lockfile: `npm ci` fallirebbe
  // prima ancora di provare a costruirle. In quel caso si usa `npm install`.
  const hasLock = ['package-lock.json', 'npm-shrinkwrap.json']
    .some((name) => fs.existsSync(path.join(ROOT, dir, name)));
  npm(dir, [hasLock ? 'ci' : 'install', '--no-audit', '--no-fund']);
  const env = cfg.basePath ? { BASE_PATH: `/${REPO}/${cfg.publishAt}/` } : {};
  if (cfg.test && !SKIP_TESTS) npm(dir, ['run', cfg.test], env);
  npm(dir, ['run', cfg.build], env);
  const from = path.join(ROOT, dir, cfg.out);
  const to = path.join(OUT, cfg.publishAt);
  fs.cpSync(from, to, { recursive: true });
  // L'URL della cartella dell'app deve portare alla build pubblicata, anche
  // quando la copia statica ha già copiato l'entry di sviluppo nella cartella.
  const appRoot = path.join(OUT, dir);
  if (cfg.publishAt.startsWith(`${dir}/`)) {
    const rel = path.relative(appRoot, to).split(path.sep).join('/');
    fs.mkdirSync(appRoot, { recursive: true });
    fs.writeFileSync(path.join(appRoot, 'index.html'),
      `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./${rel}/">` +
      `<link rel="canonical" href="./${rel}/"><title>Redirect</title><a href="./${rel}/">Open app</a>\n`);
  }
}

// 3) service worker versionati
injectVersionBanners();
log(`${stampServiceWorkers(OUT)} service worker versionati`);

// 4) sitemap completa dal catalogo
const urls = generateSitemap({ root: ROOT, out: path.join(OUT, 'sitemap.xml') });
log(`sitemap.xml: ${urls} URL`);

const { bytes, files } = dirSize(OUT);
log(`_site/: ${files} file, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
