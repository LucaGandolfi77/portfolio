#!/usr/bin/env node
/**
 * discover-items.js — prints the canonical inventory used by the versioning
 * system. Read-only: it never writes files.
 *
 * Usage:
 *   node scripts/versioning/discover-items.js
 *   node scripts/versioning/discover-items.js --json
 */
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { discoverItems } from './lib/discovery.mjs';

const ROOT = resolveRoot(import.meta.url);
const JSON_OUT = process.argv.includes('--json');
const discovery = discoverItems(ROOT);

const report = {
  website: discovery.website,
  items: discovery.items.map((item) => ({
    id: item.id,
    type: item.type,
    dir: item.dir,
    status: item.status,
    source: item.source,
    url: item.url,
    pwa: item.pwa,
  })),
  aliases: discovery.aliases,
  unclassified: discovery.unclassified,
  errors: discovery.errors,
  warnings: discovery.warnings,
};

if (JSON_OUT) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log('Repository type: GitHub Pages monorepo');
  console.log(`Detected website: ${discovery.website.name}`);
  console.log(`Detected items: ${discovery.items.length}`);
  console.log(`  projects: ${discovery.items.filter((i) => i.type === 'project').length}`);
  console.log(`  games:    ${discovery.items.filter((i) => i.type === 'game').length}`);
  console.log(`  films:    ${discovery.items.filter((i) => i.type === 'film').length}`);
  console.log(`  PWAs:     ${discovery.items.filter((i) => i.pwa).length}`);
  console.log(`Detected aliases: ${Object.keys(discovery.aliases).length}`);
  console.log(`Unclassified: ${discovery.unclassified.length}`);
  for (const item of discovery.unclassified) console.log(`  - ${item.dir}: ${item.reason}`);
  if (discovery.errors.length) {
    console.error('\nErrors:');
    for (const message of discovery.errors) console.error(`  - ${message}`);
  }
  if (discovery.warnings.length) {
    console.warn('\nWarnings:');
    for (const message of discovery.warnings) console.warn(`  - ${message}`);
  }
}
process.exit(discovery.errors.length ? 1 : 0);
