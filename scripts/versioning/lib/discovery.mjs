import fs from 'node:fs';
import path from 'node:path';
import { loadCatalog } from '../../lib/catalog.mjs';
import { readJson } from './json.mjs';

export const STATUSES = [
  'prototype',
  'alpha',
  'beta',
  'release-candidate',
  'stable',
  'maintenance',
  'archived',
  'rough-cut',
  'final-cut',
];

const WEBSITE_ID = 'website';
const DEFAULT_RELEASE_DATE = '2026-12-03';

function exists(root, rel) {
  return fs.existsSync(path.join(root, rel));
}

function firstExisting(root, dir, candidates) {
  for (const name of candidates) {
    const rel = `${dir}/${name}`;
    if (exists(root, rel)) return rel;
  }
  return null;
}

function isLegacyHref(href) {
  return /\/legacy-|watermelon\.html$/.test(href);
}

function normalizeUrl(href) {
  return String(href || '').replace(/^\.?\//, '').split('?')[0].split('#')[0];
}

/**
 * Map a catalog href to the directory that owns the source code.
 * Returns { kind: 'site' | 'alias' | 'dir', dir?, aliasOf? }.
 */
export function sourceDirFor(href) {
  if (!href) return null;
  if (href.startsWith('pages/')) return { kind: 'website' };
  if (href === 'games/watermelon.html') return { kind: 'alias', aliasOf: 'watermelon-merge' };
  if (href.startsWith('verso-il-17/')) return { kind: 'dir', dir: 'projects/verso-il-17' };
  const m = /^(games|projects)\/([^/]+)/.exec(href);
  if (!m) return null;
  return { kind: 'dir', dir: `${m[1]}/${m[2]}` };
}

function loadOverrides(root) {
  const file = path.join(root, 'data', 'item-overrides.json');
  if (!fs.existsSync(file)) return {};
  return readJson(file);
}

function selectCatalogEntry(entries, dir, section) {
  const nonLegacy = entries.filter((entry) => !isLegacyHref(entry.href));
  const preferredType = section === 'games' ? 'game' : 'project';
  const canonicalHref = (entry) => entry.href.endsWith('/') || /\/index\.html$/.test(entry.href);
  const ranked = (list) => list.slice().sort((a, b) => {
    const score = (entry) => (
      (entry.type === preferredType ? 8 : 0) +
      (canonicalHref(entry) ? 4 : 0) +
      (entry.archived ? 0 : 2) +
      (entry.id === path.basename(dir) ? 1 : 0)
    );
    return score(b) - score(a) || a.id.localeCompare(b.id);
  });
  return ranked(nonLegacy)[0] || ranked(entries)[0];
}

export function discoverItems(root = process.cwd()) {
  const overrides = loadOverrides(root);
  const { projects, games } = loadCatalog(root);
  const entries = [...projects, ...games];
  const errors = [];
  const warnings = [];
  const aliases = { ...(overrides.aliases || {}) };
  const seenIds = new Map();

  const groups = new Map();
  for (const entry of entries) {
    if (!entry.id) {
      errors.push(`Catalog entry without id: ${entry.title || entry.href}`);
      continue;
    }
    const source = sourceDirFor(entry.href);
    if (!source) {
      warnings.push(`Unclassified catalog entry: ${entry.id} -> ${entry.href}`);
      continue;
    }
    if (source.kind === 'website') {
      aliases[entry.id] = WEBSITE_ID;
      continue;
    }
    if (source.kind === 'alias') {
      aliases[entry.id] = source.aliasOf;
      continue;
    }
    if (!groups.has(source.dir)) groups.set(source.dir, []);
    groups.get(source.dir).push(entry);
  }

  const items = [];
  for (const [dir, group] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const section = dir.split('/')[0];
    if (dir === 'projects/quizzes' || overrides.excludeDirs?.includes(dir)) {
      for (const entry of group) aliases[entry.id] = overrides.quizzesHub || 'quiz-lab';
      continue;
    }
    const selected = selectCatalogEntry(group, dir, section);
    if (!selected) continue;
    const id = overrides.canonicalIds?.[dir] || selected.id;
    if (!id) {
      errors.push(`Cannot determine an id for ${dir}`);
      continue;
    }
    if (seenIds.has(id)) {
      errors.push(`Duplicate item id "${id}" in ${dir} and ${seenIds.get(id)}`);
      continue;
    }
    seenIds.set(id, dir);

    for (const entry of group) {
      if (entry.id !== id) aliases[entry.id] = id;
    }

    const packageJson = exists(root, `${dir}/package.json`) ? `${dir}/package.json` : null;
    const versionJson = `${dir}/version.json`;
    const source = packageJson || versionJson;
    const type = overrides.films?.includes(dir)
      ? 'film'
      : section === 'games' ? 'game' : 'project';
    let status = overrides.status?.[dir] || (selected.archived ? 'archived' : 'alpha');
    if (type === 'film') status = overrides.status?.[dir] || 'rough-cut';
    if (fs.existsSync(path.join(root, source))) {
      try {
        const sourceData = readJson(path.join(root, source));
        const sourceStatus = sourceData.versioning?.status || sourceData.status;
        if (STATUSES.includes(sourceStatus)) status = sourceStatus;
      } catch {
        // The generator reports invalid JSON with a clearer error.
      }
    }
    if (!STATUSES.includes(status)) {
      errors.push(`Invalid status "${status}" for ${dir}`);
      status = 'alpha';
    }

    const manifest = firstExisting(root, dir, [
      'manifest.webmanifest', 'manifest.json',
      'public/manifest.webmanifest', 'public/manifest.json',
      'site/manifest.webmanifest', 'site/manifest.json',
    ]);
    const serviceWorker = firstExisting(root, dir, [
      'sw.js', 'service-worker.js',
      'public/sw.js', 'public/service-worker.js',
      'site/sw.js', 'site/service-worker.js',
    ]);

    items.push({
      id,
      type,
      title: selected.title || id,
      name: selected.title || id,
      dir,
      url: overrides.urls?.[dir] || normalizeUrl(selected.href),
      source,
      packageJson,
      versionJson: packageJson ? null : versionJson,
      readme: `${dir}/README.md`,
      changelog: `${dir}/CHANGELOG.md`,
      metadata: type === 'film' ? `${dir}/metadata.json` : null,
      manifest,
      serviceWorker,
      pwa: Boolean(manifest && serviceWorker),
      status,
      releaseDate: overrides.releaseDate?.[dir] || DEFAULT_RELEASE_DATE,
      archived: Boolean(selected.archived),
      catalogEntry: selected,
    });
  }

  for (const item of items) {
    if (aliases[item.id]) {
      errors.push(`Canonical id "${item.id}" is also listed as an alias of "${aliases[item.id]}"`);
    }
  }
  for (const [alias, target] of Object.entries(aliases)) {
    if (alias === target) errors.push(`Alias "${alias}" points to itself`);
  }

  const websiteOverrides = overrides.website || {};
  const websiteFile = path.join(root, 'data', 'website.json');
  const websiteData = fs.existsSync(websiteFile) ? readJson(websiteFile) : {};
  const rootPkg = readJson(path.join(root, 'package.json'));
  const website = {
    id: WEBSITE_ID,
    type: 'website',
    name: websiteOverrides.name || websiteData.name || 'Luca Gandolfi — Portfolio',
    version: rootPkg.version || '0.1.0',
    status: websiteOverrides.status || websiteData.status || 'alpha',
    updated: websiteOverrides.updated || websiteData.updated || DEFAULT_RELEASE_DATE,
    source: 'package.json',
    url: '',
    readme: 'README.md',
    changelog: 'CHANGELOG.md',
  };
  if (!STATUSES.includes(website.status)) {
    errors.push(`Invalid website status "${website.status}"`);
  }

  const canonicalDirs = new Set(items.map((item) => item.dir));
  const unclassified = [];
  for (const section of ['games', 'projects']) {
    const dir = path.join(root, section);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
      const rel = `${section}/${entry.name}`;
      if (canonicalDirs.has(rel)) continue;
      const hasPage = ['index.html', 'public/index.html', 'site/index.html']
        .some((name) => exists(root, `${rel}/${name}`));
      unclassified.push({ dir: rel, hasPage, reason: hasPage ? 'not in catalog' : 'source only' });
    }
  }

  return {
    website,
    items,
    aliases,
    unclassified,
    errors,
    warnings,
    overrides,
  };
}

export function loadCatalogItems(root = process.cwd()) {
  const discovery = discoverItems(root);
  if (discovery.errors.length) {
    throw new Error(`Catalog discovery failed:\n${discovery.errors.join('\n')}`);
  }
  return discovery;
}
