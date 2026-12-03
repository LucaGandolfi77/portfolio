#!/usr/bin/env node
/**
 * migrate.js — one-shot, idempotent bootstrap of the versioning system.
 *
 * It creates/updates version sources, film metadata, README and CHANGELOG
 * blocks, and the versioned service-worker block. It never deletes content
 * and it never creates tags, commits or releases.
 *
 * Usage:
 *   node scripts/versioning/migrate.js --dry-run
 *   node scripts/versioning/migrate.js
 *   node scripts/versioning/migrate.js --skip-pwa
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { discoverItems } from './lib/discovery.mjs';
import { detectIndent, readJson, stringifyJson, writeText } from './lib/json.mjs';
import { ensureChangelog, ensureReadme } from './lib/readme.mjs';
import { changelogTemplate, ensureChangelogVersion, upsertReadmeBlock } from './lib/readme.mjs';
import { serviceWorkerCandidates, transformServiceWorker } from './lib/pwa.mjs';
import { displayVersionFile, replaceDisplayVersion } from './lib/display-version.mjs';

const ROOT = resolveRoot(import.meta.url);
const DRY = process.argv.includes('--dry-run');
const SKIP_PWA = process.argv.includes('--skip-pwa');
const FORCE = process.argv.includes('--force');
const idIndex = process.argv.indexOf('--id');
const ONLY = idIndex >= 0 ? process.argv[idIndex + 1] : null;
const BASELINE = '0.1.0';
const RELEASE_DATE = '2026-12-03';
const changes = [];

function emit(file, content) {
  const absolute = path.isAbsolute(file) ? file : path.join(ROOT, file);
  const previous = fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : null;
  if (previous === content) return false;
  changes.push({ file: path.relative(ROOT, absolute), created: previous === null });
  if (!DRY) {
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, content, 'utf8');
  }
  return true;
}

function emitJson(file, value) {
  const absolute = path.join(ROOT, file);
  const previous = fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : '';
  const indent = detectIndent(previous, 2);
  return emit(file, stringifyJson(value, indent));
}

function migratePackage(item) {
  const file = item.packageJson;
  const absolute = path.join(ROOT, file);
  const data = readJson(absolute);
  data.version = BASELINE;
  data.versioning = {
    ...(data.versioning || {}),
    id: item.id,
    type: item.type,
    status: item.status,
    releaseDate: item.releaseDate,
  };
  emitJson(file, data);
}

function migrateVersionJson(item) {
  const absolute = path.join(ROOT, item.versionJson);
  const previous = fs.existsSync(absolute) ? readJson(absolute) : {};
  emitJson(item.versionJson, {
    ...previous,
    id: item.id,
    name: item.name,
    type: item.type,
    version: BASELINE,
    status: item.status,
    releaseDate: item.releaseDate,
  });
}

function migrateFilmMetadata(item) {  if (!item.metadata) return;
  const absolute = path.join(ROOT, item.metadata);
  const previous = fs.existsSync(absolute) ? readJson(absolute) : {};
  emitJson(item.metadata, {
    ...previous,
    id: item.id,
    title: item.title,
    type: 'film',
    version: BASELINE,
    status: item.status,
    releaseDate: item.releaseDate,
    durationSeconds: previous.durationSeconds ?? null,
    language: previous.language || 'it',
    subtitles: previous.subtitles || [],
    aiDisclosure: previous.aiDisclosure || {
      generatedVisuals: null,
      generatedVoice: null,
      generatedMusic: null,
      notes: 'TODO: verificare e documentare l’uso di strumenti AI.',
    },
  });
}

function migrateDisplayVersion(item) {
  const file = displayVersionFile(ROOT, item);
  if (!file) return;
  const source = fs.readFileSync(file, 'utf8');
  const next = replaceDisplayVersion(source, BASELINE);
  if (next !== null && next !== source) emit(path.relative(ROOT, file), next);
}

function migrateServiceWorkers(item) {
  if (SKIP_PWA) return;
  for (const file of serviceWorkerCandidates(ROOT, item)) {
    const source = fs.readFileSync(file, 'utf8');
    const result = transformServiceWorker(source, { id: item.id, version: BASELINE });
    if (result.errors.length) {
      console.warn(`WARN ${path.relative(ROOT, file)}: ${result.errors.join('; ')}`);
    }
    if (result.changed) emit(path.relative(ROOT, file), result.output);
  }
}

function migrateRoot() {
  const pkgFile = path.join(ROOT, 'package.json');
  const pkg = readJson(pkgFile);
  pkg.version = BASELINE;
  emitJson('package.json', pkg);
  const websiteMetaFile = path.join(ROOT, 'data', 'website.json');
  const websiteMeta = readJson(websiteMetaFile);
  websiteMeta.updated = RELEASE_DATE;
  if (!websiteMeta.status) websiteMeta.status = 'alpha';
  emitJson('data/website.json', websiteMeta);
  const website = {
    id: 'website',
    title: 'Luca Gandolfi — Portfolio',
    name: 'Luca Gandolfi — Portfolio',
    type: 'website',
    version: BASELINE,
    status: websiteMeta.status,
    releaseDate: RELEASE_DATE,
    readme: 'README.md',
    changelog: 'CHANGELOG.md',
  };
  ensureReadmeWithEmitter(website);
  ensureChangelogWithEmitter(website);
  if (!SKIP_PWA) {
    const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const result = transformServiceWorker(source, { id: 'website', version: BASELINE });
    if (result.changed) emit('sw.js', result.output);
  }
}

function ensureReadmeWithEmitter(item) {
  const file = path.join(ROOT, item.readme);
  const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : `# ${item.title || item.name || item.id}\n\n`;
  emit(item.readme, upsertReadmeBlock(before, item));
}

function ensureChangelogWithEmitter(item) {
  const file = path.join(ROOT, item.changelog);
  if (!fs.existsSync(file)) {
    emit(item.changelog, changelogTemplate(item));
    return;
  }
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes(`## [${item.version}]`)) return;
  const next = ensureChangelogVersion(file, item.version, item.releaseDate);
  if (typeof next === 'string') emit(item.changelog, next);
}

const discovery = discoverItems(ROOT);
if (discovery.errors.length) {
  console.error(discovery.errors.join('\n'));
  process.exit(1);
}

// Safety: migrate is a one-shot bootstrap. Once a catalog exists, a version
// different from the baseline means the project has been released and must be
// changed with versions:set, never reset by a migration.
const catalogFile = path.join(ROOT, 'data', 'catalog.json');
if (fs.existsSync(catalogFile) && !FORCE) {
  const catalog = readJson(catalogFile);
  const released = (catalog.items || []).filter((item) => item.version !== BASELINE);
  if (released.length) {
    console.error(`Migration blocked: ${released.length} item(s) already have a released version (${released.slice(0, 5).map((item) => `${item.id}@${item.version}`).join(', ')}).`);
    console.error('Use npm run versions:set for changes, or pass --force to re-run the bootstrap intentionally.');
    process.exit(1);
  }
}

if (ONLY) {
  const target = discovery.items.find((item) => item.id === ONLY);
  if (!target) {
    console.error(`Unknown item id: ${ONLY}`);
    process.exit(1);
  }
  migrateItem(target);
} else {
  migrateRoot();
  for (const item of discovery.items) migrateItem(item);
}

function migrateItem(item) {
  const prepared = { ...item, version: BASELINE, releaseDate: item.releaseDate || RELEASE_DATE };
  if (item.packageJson) migratePackage(prepared);
  else migrateVersionJson(prepared);
  migrateDisplayVersion(prepared);
  if (item.type === 'film') migrateFilmMetadata(prepared);
  ensureReadmeWithEmitter(prepared);
  ensureChangelogWithEmitter(prepared);
  migrateServiceWorkers(prepared);
}

const created = changes.filter((change) => change.created).length;
console.log(`${DRY ? 'would change' : 'changed'} ${changes.length} files (${created} new)`);
for (const change of changes.slice(0, 60)) console.log(`${change.created ? '+' : '~'} ${change.file}`);
if (changes.length > 60) console.log(`... and ${changes.length - 60} more`);
if (DRY) console.log('\nDry run: nothing written. Re-run without --dry-run to apply.');
