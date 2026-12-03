import fs from 'node:fs';
import path from 'node:path';
import { discoverItems } from './discovery.mjs';
import { readJson } from './json.mjs';
import { isValid } from './semver.mjs';
import { statusLabel } from './readme.mjs';

export const REPOSITORY = 'https://github.com/LucaGandolfi77/portfolio';
export const CATALOG_FILE = 'data/catalog.json';

function relativeUrl(url) {
  return String(url || '').replace(/^\.?\//, '').replace(/^\/+/, '');
}

function sourceVersion(root, item) {
  const file = path.join(root, item.source);
  if (!fs.existsSync(file)) {
    throw new Error(`ERROR ${item.id}:\nsource missing: ${item.source}\n\nSuggested command:\nnpm run versions:migrate`);
  }
  const data = readJson(file);
  const version = data.version;
  if (!isValid(version)) {
    throw new Error(`ERROR ${item.id}:\n${item.source} version is not valid SemVer: ${JSON.stringify(version)}\n\nSuggested command:\nnpm run versions:set -- --id ${item.id} --version 0.1.0`);
  }
  const versioning = data.versioning || {
    id: data.id,
    status: data.status,
    releaseDate: data.releaseDate,
  };
  return {
    version,
    status: versioning.status || item.status,
    releaseDate: versioning.releaseDate || item.releaseDate,
    data,
  };
}

export function buildCatalog(root) {
  const discovery = discoverItems(root);
  if (discovery.errors.length) {
    throw new Error(`Catalog discovery failed:\n${discovery.errors.join('\n')}`);
  }
  const websitePkg = readJson(path.join(root, 'package.json'));
  const websiteMeta = fs.existsSync(path.join(root, 'data', 'website.json'))
    ? readJson(path.join(root, 'data', 'website.json'))
    : {};
  const website = {
    id: discovery.website.id,
    name: websiteMeta.name || discovery.website.name,
    version: websitePkg.version,
    status: discovery.website.status,
    updated: discovery.website.updated,
    url: '',
    source: 'package.json',
    readme: 'README.md',
    changelog: 'CHANGELOG.md',
    changelogUrl: `${REPOSITORY}/blob/main/CHANGELOG.md`,
    preRelease: /^0\./.test(websitePkg.version),
    statusLabel: statusLabel(discovery.website.status),
  };
  if (!isValid(website.version)) throw new Error(`Root package.json version is not valid SemVer: ${website.version}`);

  const items = discovery.items.map((item) => {
    const { version, status, releaseDate } = sourceVersion(root, item);
    const ordered = {
      id: item.id,
      type: item.type,
      title: item.title,
      version,
      status,
      statusLabel: statusLabel(status),
      updated: releaseDate,
      url: relativeUrl(item.url),
      dir: item.dir,
      source: item.source,
      readme: item.readme,
      changelog: item.changelog,
      changelogUrl: item.changelog ? `${REPOSITORY}/blob/main/${item.changelog}` : null,
      preRelease: /^0\./.test(version),
      pwa: item.manifest || item.serviceWorker
        ? { manifest: item.manifest, serviceWorker: item.serviceWorker }
        : null,
    };
    if (item.metadata) ordered.metadata = item.metadata;
    return ordered;
  }).sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id));

  return {
    schemaVersion: 1,
    generatedBy: 'scripts/versioning/generate-catalog.js',
    repository: REPOSITORY,
    website,
    aliases: Object.fromEntries(Object.entries(discovery.aliases).sort(([a], [b]) => a.localeCompare(b))),
    items,
  };
}
