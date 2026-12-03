#!/usr/bin/env node
/**
 * set-version.js — changes one item's version from its authoritative source
 * and regenerates all derived metadata. It never creates tags or pushes.
 *
 * Usage:
 *   node scripts/versioning/set-version.js --id space-runner --version 0.5.2
 *   node scripts/versioning/set-version.js --id space-runner --version 0.5.2 --dry-run
 *   node scripts/versioning/set-version.js --id space-runner --version 0.5.1 --allow-downgrade
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { discoverItems } from './lib/discovery.mjs';
import { detectIndent, readJson, stringifyJson } from './lib/json.mjs';
import { compare, isValid } from './lib/semver.mjs';
import { ensureChangelogVersion, statusLabel, upsertReadmeBlock } from './lib/readme.mjs';
import { serviceWorkerCandidates, isGeneratedServiceWorker, transformServiceWorker } from './lib/pwa.mjs';
import { displayVersionFile, replaceDisplayVersion } from './lib/display-version.mjs';
import { buildCatalog, CATALOG_FILE } from './lib/catalog-build.mjs';

const ROOT = resolveRoot(import.meta.url);
const DRY = process.argv.includes('--dry-run');
const ALLOW_DOWNGRADE = process.argv.includes('--allow-downgrade');
const FORCE = process.argv.includes('--force');
const args = process.argv.slice(2);

function arg(name) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : null;
}

const id = arg('id');
const requested = arg('version');
const date = arg('date') || new Date().toISOString().slice(0, 10);

if (!id || !requested) {
  console.error('Usage: npm run versions:set -- --id <item-id> --version <semver> [--dry-run] [--force] [--allow-downgrade]');
  process.exit(2);
}
if (!/^[a-z0-9][a-z0-9._-]*$/.test(id)) {
  console.error(`Invalid id: ${id}`);
  process.exit(2);
}
if (!isValid(requested)) {
  console.error(`Invalid SemVer: ${requested}`);
  process.exit(2);
}

const discovery = discoverItems(ROOT);
if (discovery.errors.length) {
  console.error(discovery.errors.join('\n'));
  process.exit(1);
}
if (discovery.aliases[id]) {
  console.error(`"${id}" is an alias of "${discovery.aliases[id]}". Set the version on the canonical item.`);
  process.exit(1);
}
const item = id === 'website'
  ? { ...discovery.website, dir: '', source: 'package.json', versionJson: null, packageJson: 'package.json' }
  : discovery.items.find((entry) => entry.id === id);
if (!item) {
  const close = discovery.items.filter((entry) => entry.id.includes(id) || id.includes(entry.id)).slice(0, 5);
  console.error(`Unknown item id: ${id}`);
  if (close.length) console.error(`Did you mean: ${close.map((entry) => entry.id).join(', ')}?`);
  process.exit(1);
}

const sourceFile = path.join(ROOT, item.source);
const source = readJson(sourceFile);
const current = source.version;
if (!isValid(current)) {
  console.error(`Current version is not valid SemVer: ${JSON.stringify(current)}`);
  process.exit(1);
}
const difference = compare(requested, current);
if (difference === 0 && !FORCE) {
  console.error(`Version is already ${current}. Use --force to rewrite metadata.`);
  process.exit(1);
}
if (difference < 0 && !ALLOW_DOWNGRADE) {
  console.error(`Refusing downgrade ${current} -> ${requested}. Use --allow-downgrade.`);
  process.exit(1);
}

const changes = [];
function write(file, content) {
  const absolute = path.join(ROOT, file);
  const previous = fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : null;
  if (previous === content) return;
  changes.push({ file, created: previous === null });
  if (!DRY) {
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, content, 'utf8');
  }
}
function writeJson(file, value) {
  const absolute = path.join(ROOT, file);
  const previous = fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : '';
  write(file, stringifyJson(value, detectIndent(previous, 2)));
}

const status = source.versioning?.status || source.status || item.status || 'alpha';
const releaseDate = date;
const nextItem = { ...item, version: requested, status, releaseDate };
nextItem.title = item.title || item.name || item.name || item.id;

if (id === 'website') {
  source.version = requested;
  writeJson('package.json', source);
  const websiteMetaFile = path.join(ROOT, 'data', 'website.json');
  const websiteMeta = fs.existsSync(websiteMetaFile) ? readJson(websiteMetaFile) : {};
  websiteMeta.updated = releaseDate;
  writeJson('data/website.json', websiteMeta);
  nextItem.readme = 'README.md';
  nextItem.changelog = 'CHANGELOG.md';
} else if (item.packageJson) {
  source.version = requested;
  source.versioning = {
    ...(source.versioning || {}),
    id: item.id,
    type: item.type,
    status,
    releaseDate,
  };
  writeJson(item.packageJson, source);
} else {
  source.version = requested;
  source.releaseDate = releaseDate;
  writeJson(item.versionJson, source);
}

if (item.type === 'film' && item.metadata) {
  const metadataFile = path.join(ROOT, item.metadata);
  const metadata = fs.existsSync(metadataFile) ? readJson(metadataFile) : {};
  metadata.version = requested;
  metadata.status = status;
  metadata.releaseDate = releaseDate;
  writeJson(item.metadata, metadata);
}

const configFile = displayVersionFile(ROOT, item);
if (configFile) {
  const configSource = fs.readFileSync(configFile, 'utf8');
  const next = replaceDisplayVersion(configSource, requested);
  if (next !== null && next !== configSource) write(path.relative(ROOT, configFile), next);
}

for (const file of serviceWorkerCandidates(ROOT, item)) {
  const swSource = fs.readFileSync(file, 'utf8');
  if (isGeneratedServiceWorker(swSource)) continue;
  const result = transformServiceWorker(swSource, { id: item.id, version: requested });
  if (result.errors.length) {
    console.error(`ERROR ${path.relative(ROOT, file)}: ${result.errors.join('; ')}`);
    process.exit(1);
  }
  if (result.changed) write(path.relative(ROOT, file), result.output);
}
if (id === 'website') {
  const rootSw = path.join(ROOT, 'sw.js');
  const result = transformServiceWorker(fs.readFileSync(rootSw, 'utf8'), { id: 'website', version: requested });
  if (result.changed) write('sw.js', result.output);
}

const readmeFile = path.join(ROOT, nextItem.readme);
const readme = fs.existsSync(readmeFile) ? fs.readFileSync(readmeFile, 'utf8') : `# ${nextItem.title}\n\n`;
write(nextItem.readme, upsertReadmeBlock(readme, nextItem));

const changelogFile = path.join(ROOT, nextItem.changelog);
if (!fs.existsSync(changelogFile)) {
  write(nextItem.changelog, `# Changelog\n\n## [${requested}] - ${releaseDate}\n\n### Added\n\n### Changed\n\n### Fixed\n`);
} else {
  const changelog = fs.readFileSync(changelogFile, 'utf8');
  if (!changelog.includes(`## [${requested}]`)) {
    const updated = ensureChangelogVersion(changelogFile, requested, releaseDate);
    if (typeof updated === 'string') write(nextItem.changelog, updated);
  }
}

if (!DRY) {
  const catalog = buildCatalog(ROOT);
  writeJson(CATALOG_FILE, catalog);
}

const tag = `${id}/v${requested}`;
console.log(`${DRY ? 'would set' : 'set'} ${id}: ${current} -> ${requested} (${statusLabel(status)}, ${releaseDate})`);
for (const change of changes) console.log(`${change.created ? '+' : '~'} ${change.file}`);
console.log('\nSuggested Git commands:');
console.log(`git tag -a "${tag}" -m "${nextItem.title.replace(/"/g, '\\"')} ${requested}"`);
console.log(`git push origin "${tag}"`);
if (DRY) console.log('\nDry run: nothing written.');
