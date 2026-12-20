#!/usr/bin/env node
/**
 * check-pwa-caches.js — verifies that every published service worker uses a
 * versioned cache name, cleans only its own caches, and gets a build id.
 *
 * Usage: node scripts/versioning/check-pwa-caches.js [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { discoverItems } from './lib/discovery.mjs';
import { readJson } from './lib/json.mjs';
import {
  isGeneratedServiceWorker,
  serviceWorkerCandidates,
  validateServiceWorker,
} from './lib/pwa.mjs';

const ROOT = resolveRoot(import.meta.url);
const JSON_OUT = process.argv.includes('--json');
const catalog = readJson(path.join(ROOT, 'data', 'catalog.json'));
const items = [...catalog.items];

// The website's own service worker is not in catalog.items.
const website = {
  id: 'website',
  type: 'website',
  version: catalog.website.version,
  dir: '',
  serviceWorker: 'sw.js',
};
items.unshift(website);

const errors = [];
const warnings = [];
const prefixes = new Map();
const checked = [];

function addError(id, file, message) {
  errors.push({ id, file, message });
}

for (const item of items) {
  const files = item.id === 'website'
    ? [path.join(ROOT, 'sw.js')]
    : serviceWorkerCandidates(ROOT, item);
  if (!files.length) continue;
  for (const absolute of files) {
    if (!fs.existsSync(absolute)) {
      addError(item.id, path.relative(ROOT, absolute), 'service worker missing');
      continue;
    }
    const file = path.relative(ROOT, absolute);
    const source = fs.readFileSync(absolute, 'utf8');
    if (isGeneratedServiceWorker(source)) {
      // A Workbox worker built by vite-plugin-pwa cannot carry the versioned
      // block, but its cache namespace can still be checked: vite.config sets
      // workbox.cacheId to `${id}-${APP_VERSION}` (enforced below), and the
      // committed build must match the current version, or it is stale.
      const expected = `${item.id}-${item.version}`;
      const m = /setCacheNameDetails\(\{\s*prefix:\s*["'`]([^"'`]+)["'`]/.exec(source);
      if (!m) {
        addError(item.id, file, `generated service worker has no Workbox cache prefix; expected ${JSON.stringify(expected)} (set workbox.cacheId and rebuild)`);
      } else if (m[1] !== expected) {
        addError(item.id, file, `generated service worker is stale: cache prefix ${JSON.stringify(m[1])}, expected ${JSON.stringify(expected)} (rebuild the app)`);
      }
      checked.push({ id: item.id, file, generated: true });
      continue;
    }
    const swErrors = validateServiceWorker(source, { id: item.id, version: item.version });
    for (const message of swErrors) addError(item.id, file, message);
    if (!source.includes('__BUILD_ID__')) {
      addError(item.id, file, 'missing __BUILD_ID__ placeholder: the browser would reuse the same cache across deploys');
    }
    const m = /const __VERSIONED_LEGACY_PREFIXES = (\[[^\]]*\]);/.exec(source);
    if (m) {
      try {
        for (const prefix of JSON.parse(m[1])) {
          if (prefix.length < 3) {
            addError(item.id, file, `legacy cache prefix too short: ${JSON.stringify(prefix)}`);
            continue;
          }
          if (!prefixes.has(prefix)) prefixes.set(prefix, []);
          prefixes.get(prefix).push(item.id);
        }
      } catch (e) {
        addError(item.id, file, `invalid legacy prefix list: ${e.message}`);
      }
    }
    checked.push({ id: item.id, file, generated: false });
  }
}

const ids = new Set(items.map((item) => item.id));
for (const [prefix, owners] of prefixes) {
  const unique = [...new Set(owners)];
  for (const owner of unique) {
    for (const other of ids) {
      if (other !== owner && other.startsWith(prefix)) {
        addError(owner, 'sw.js', `legacy prefix ${JSON.stringify(prefix)} also matches app id ${other}`);
      }
    }
  }
  if (unique.length > 1) {
    addError(unique.join(','), 'sw.js', `legacy prefix ${JSON.stringify(prefix)} is shared by multiple apps`);
  }
}

// Generated Workbox service workers (vite-plugin-pwa) cannot be edited as
// static files. Their namespace must therefore include the package version.
for (const section of ['games', 'projects']) {
  if (!fs.existsSync(path.join(ROOT, section))) continue;
  for (const entry of fs.readdirSync(path.join(ROOT, section), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(ROOT, section, entry.name);
    for (const file of fs.readdirSync(dir)) {
      if (!/^vite\.config\./.test(file)) continue;
      const rel = path.join(section, entry.name, file).split(path.sep).join('/');
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      if (!source.includes('VitePWA')) continue;
      if (!/cacheId:\s*`[^`]*\$\{APP_VERSION\}/.test(source)) {
        addError(entry.name, rel, 'generated Workbox PWA must set workbox.cacheId including ${APP_VERSION}');
      }
      checked.push({ id: entry.name, file: rel, generated: true });
    }
  }
}

if (JSON_OUT) {
  console.log(JSON.stringify({ checked, errors, warnings }, null, 2));
} else {
  for (const item of errors) console.error(`ERROR ${item.id}:\n${item.file}: ${item.message}\n`);
  for (const message of warnings.slice(0, 20)) console.warn(`WARN ${message}`);
  if (warnings.length > 20) console.warn(`WARN ... and ${warnings.length - 20} more warnings`);
  console.log(`${checked.length} PWA source(s) checked, ${errors.length} error(s), ${warnings.length} warning(s)`);
}
process.exit(errors.length ? 1 : 0);
