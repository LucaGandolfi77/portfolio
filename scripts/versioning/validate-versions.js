#!/usr/bin/env node
/**
 * validate-versions.js — fails when the catalog, version sources, README,
 * CHANGELOG, film metadata or PWA caches disagree.
 *
 * Usage: node scripts/versioning/validate-versions.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { buildCatalog, CATALOG_FILE } from './lib/catalog-build.mjs';
import { discoverItems, STATUSES } from './lib/discovery.mjs';
import { readJson, stringifyJson } from './lib/json.mjs';
import { isValid } from './lib/semver.mjs';
import { readReadmeVersion } from './lib/readme.mjs';
import {
  isGeneratedServiceWorker,
  serviceWorkerCandidates,
  validateServiceWorker,
} from './lib/pwa.mjs';
import { displayVersionFile, displayVersionValue } from './lib/display-version.mjs';

const ROOT = resolveRoot(import.meta.url);
const errors = [];
const warnings = [];
const info = [];

function error(id, message, command) {
  errors.push({ id, message, command });
}

function normalizeUrl(url) {
  return String(url || '')
    .replace(/^\.?\//, '')
    .replace(/\/index\.html$/, '/')
    .replace(/\/+$/, '/');
}

function readVersioning(item) {
  const file = path.join(ROOT, item.source);
  if (!fs.existsSync(file)) return { error: `source missing: ${item.source}` };
  let data;
  try {
    data = readJson(file);
  } catch (e) {
    return { error: e.message };
  }
  return { data, version: data.version, versioning: data.versioning || {
    id: data.id,
    status: data.status,
    releaseDate: data.releaseDate,
  } };
}

function validateServiceWorkers(item) {
  for (const file of serviceWorkerCandidates(ROOT, item)) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    if (isGeneratedServiceWorker(source)) {
      info.push(`${item.id}: generated service worker skipped (${rel})`);
      continue;
    }
    const swErrors = validateServiceWorker(source, { id: item.id, version: item.version });
    for (const message of swErrors) {
      error(item.id, `${rel}: ${message}`, `npm run versions:migrate -- --skip-pwa=false`);
    }
  }
}

const discovery = discoverItems(ROOT);
if (discovery.errors.length) {
  for (const message of discovery.errors) error('catalog', message, 'npm run versions:discover');
}

const catalogPath = path.join(ROOT, CATALOG_FILE);
if (!fs.existsSync(catalogPath)) {
  error('catalog', `${CATALOG_FILE} is missing`, 'npm run versions:generate');
} else {
  const catalog = readJson(catalogPath);
  let rebuilt;
  try {
    rebuilt = buildCatalog(ROOT);
  } catch (e) {
    error('catalog', e.message, 'npm run versions:generate');
  }
  if (rebuilt && stringifyJson(catalog, 2) !== stringifyJson(rebuilt, 2)) {
    error('catalog', `${CATALOG_FILE} is not up to date with the version sources`, 'npm run versions:generate');
  }

  const ids = new Set(['website']);
  const urls = new Map();
  const tags = new Map();
  for (const item of catalog.items || []) {
    if (!item.id) {
      error('catalog', 'item without id', 'npm run versions:generate');
      continue;
    }
    if (ids.has(item.id)) error(item.id, 'duplicate item id', 'npm run versions:discover');
    ids.add(item.id);
    if (!isValid(item.version)) {
      error(item.id, `catalog version is not valid SemVer: ${JSON.stringify(item.version)}`, `npm run versions:set -- --id ${item.id} --version 0.1.0`);
    }
    if (!STATUSES.includes(item.status)) {
      error(item.id, `unknown status: ${JSON.stringify(item.status)}`, 'npm run versions:generate');
    }
    const url = normalizeUrl(item.url);
    if (urls.has(url) && urls.get(url) !== item.id) {
      error(item.id, `duplicate canonical URL ${url} (also used by ${urls.get(url)})`, 'npm run versions:discover');
    }
    urls.set(url, item.id);
    const tag = `${item.id}/v${item.version}`;
    if (tags.has(tag)) error(item.id, `duplicate tag ${tag}`, 'npm run versions:validate');
    tags.set(tag, item.id);

    const sourcePath = path.join(ROOT, item.source);
    if (!sourcePath.startsWith(ROOT)) error(item.id, 'source escapes the repository', 'npm run versions:generate');
    if (!fs.existsSync(sourcePath)) {
      error(item.id, `source missing: ${item.source}`, `npm run versions:migrate -- --id ${item.id}`);
      continue;
    }
    const source = readVersioning(item);
    if (source.error) {
      error(item.id, source.error, 'npm run versions:generate');
    } else {
      if (source.version !== item.version) {
        error(item.id, `source version ${source.version} != catalog ${item.version}`, 'npm run versions:generate');
      }
      if (item.id !== 'website') {
        if (source.versioning.id !== item.id) {
          error(item.id, `source versioning.id ${JSON.stringify(source.versioning.id)} != ${item.id}`, 'npm run versions:migrate');
        }
        if (source.versioning.status && source.versioning.status !== item.status) {
          error(item.id, `source status ${source.versioning.status} != catalog ${item.status}`, 'npm run versions:generate');
        }
        if (source.versioning.releaseDate && source.versioning.releaseDate !== item.updated) {
          error(item.id, `source releaseDate ${source.versioning.releaseDate} != catalog updated ${item.updated}`, 'npm run versions:generate');
        }
      }
    }

    const configFile = displayVersionFile(ROOT, item);
    if (configFile) {
      const configVersion = displayVersionValue(fs.readFileSync(configFile, 'utf8'));
      if (configVersion && configVersion !== item.version) {
        error(item.id, `src/config.js VERSION ${configVersion} != catalog ${item.version}`, `npm run versions:set -- --id ${item.id} --version ${item.version} --force`);
      }
    }

    if (!fs.existsSync(path.join(ROOT, item.readme))) {
      error(item.id, `README missing: ${item.readme}`, `npm run versions:migrate -- --id ${item.id}`);
    } else {
      const readmeVersion = readReadmeVersion(ROOT, item);
      if (!readmeVersion) error(item.id, `README has no version block: ${item.readme}`, `npm run versions:migrate -- --id ${item.id}`);
      else if (readmeVersion !== item.version) {
        error(item.id, `README version ${readmeVersion} != catalog ${item.version}`, `npm run versions:migrate -- --id ${item.id}`);
      }
    }

    if (!fs.existsSync(path.join(ROOT, item.changelog))) {
      error(item.id, `CHANGELOG missing: ${item.changelog}`, `npm run versions:migrate -- --id ${item.id}`);
    } else {
      const changelog = fs.readFileSync(path.join(ROOT, item.changelog), 'utf8');
      if (!changelog.includes(`## [${item.version}]`)) {
        error(item.id, `CHANGELOG has no [${item.version}] section`, `npm run versions:set -- --id ${item.id} --version ${item.version} --force`);
      }
    }

    if (item.type === 'film') {
      if (!item.metadata || !fs.existsSync(path.join(ROOT, item.metadata))) {
        error(item.id, `film metadata missing: ${item.metadata || 'metadata.json'}`, `npm run versions:migrate -- --id ${item.id}`);
      } else {
        const metadata = readJson(path.join(ROOT, item.metadata));
        if (metadata.type !== 'film') error(item.id, 'metadata.type is not "film"', `npm run versions:migrate -- --id ${item.id}`);
        if (metadata.version !== item.version) {
          error(item.id, `metadata.version ${metadata.version} != catalog ${item.version}`, `npm run versions:set -- --id ${item.id} --version ${item.version}`);
        }
        if (metadata.status !== item.status) {
          error(item.id, `metadata.status ${metadata.status} != catalog ${item.status}`, `npm run versions:migrate -- --id ${item.id}`);
        }
      }
    }

    if (item.pwa) {
      for (const key of ['manifest', 'serviceWorker']) {
        const rel = item.pwa[key];
        if (rel && !fs.existsSync(path.join(ROOT, rel))) {
          error(item.id, `PWA ${key} missing: ${rel}`, `npm run versions:check-caches`);
        }
      }
    }
    validateServiceWorkers(item);
  }

  for (const [alias, target] of Object.entries(catalog.aliases || {})) {
    if (!ids.has(target)) error(alias, `alias points to missing item ${target}`, 'npm run versions:discover');
    if (ids.has(alias)) error(alias, 'alias id collides with a canonical item id', 'npm run versions:discover');
  }

  if (catalog.website) {
    const rootPkg = readJson(path.join(ROOT, 'package.json'));
    if (catalog.website.version !== rootPkg.version) {
      error('website', `package.json ${rootPkg.version} != catalog ${catalog.website.version}`, 'npm run versions:generate');
    }
    if (!STATUSES.includes(catalog.website.status)) {
      error('website', `unknown status: ${catalog.website.status}`, 'npm run versions:generate');
    }
    const websiteReadme = readReadmeVersion(ROOT, {
      readme: 'README.md',
      version: catalog.website.version,
    });
    if (websiteReadme !== catalog.website.version) {
      error('website', `README version ${websiteReadme} != ${catalog.website.version}`, 'npm run versions:migrate');
    }
    const websiteChangelog = path.join(ROOT, 'CHANGELOG.md');
    if (!fs.existsSync(websiteChangelog) || !fs.readFileSync(websiteChangelog, 'utf8').includes(`## [${catalog.website.version}]`)) {
      error('website', `CHANGELOG has no [${catalog.website.version}] section`, 'npm run versions:set -- --id website --version 0.1.0 --force');
    }
  } else {
    error('website', 'catalog.website is missing', 'npm run versions:generate');
  }

  for (const entry of discovery.unclassified) {
    if (entry.hasPage) warnings.push(`unclassified page: ${entry.dir} (${entry.reason})`);
    else info.push(`unpublished source directory: ${entry.dir}`);
  }
}

for (const item of errors) {
  console.error(`ERROR ${item.id}:\n${item.message}`);
  if (item.command) console.error(`\nSuggested command:\n${item.command}\n`);
}
for (const message of warnings) console.warn(`WARN ${message}`);
if (process.env.VERSIONS_VERBOSE) for (const message of info) console.log(`INFO ${message}`);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
