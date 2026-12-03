#!/usr/bin/env node
/**
 * release-notes.js — prints the release notes and the qualified tag command
 * for one item. It never creates tags or releases.
 *
 * Usage:
 *   node scripts/versioning/release-notes.js --id shhh-reader
 *   node scripts/versioning/release-notes.js --id shhh-reader --version 0.2.0
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { readJson } from './lib/json.mjs';
import { statusLabel } from './lib/readme.mjs';

const ROOT = resolveRoot(import.meta.url);
const args = process.argv.slice(2);
const id = args[args.indexOf('--id') + 1];
const requested = args.includes('--version') ? args[args.indexOf('--version') + 1] : null;
if (!id || id === '--version') {
  console.error('Usage: npm run versions:release-notes -- --id <item-id> [--version <semver>]');
  process.exit(2);
}

const catalog = readJson(path.join(ROOT, 'data', 'catalog.json'));
const canonical = catalog.aliases[id] || id;
if (canonical === 'website') {
  const item = { ...catalog.website, id: 'website', title: catalog.website.name };
  print(item);
} else {
  const item = catalog.items.find((entry) => entry.id === canonical);
  if (!item) {
    console.error(`Unknown item id: ${id}`);
    process.exit(1);
  }
  print(item);
}

function print(item) {
  const version = requested || item.version;
  const changelogFile = path.join(ROOT, item.changelog);
  console.log(`# ${item.title || item.name}`);
  console.log(`Version: ${version}`);
  console.log(`Status:  ${statusLabel(item.status)}`);
  console.log(`Source:  ${item.source}`);
  console.log('');
  if (!fs.existsSync(changelogFile)) {
    console.log(`No changelog found at ${item.changelog}`);
  } else {
    const text = fs.readFileSync(changelogFile, 'utf8');
    const start = text.search(new RegExp(`^## \\[${escapeRe(version)}\\]`, 'm'));
    const unreleased = text.search(/^## \[Unreleased\]/m);
    const from = start >= 0 ? start : unreleased;
    if (from >= 0) {
      const rest = text.slice(from);
      const next = rest.slice(1).search(/^## \[/m);
      console.log(next >= 0 ? rest.slice(0, next + 1).trimEnd() : rest.trimEnd());
    } else {
      console.log(text.trim());
    }
  }
  console.log('\nSuggested Git commands:');
  console.log(`git tag -a "${item.id}/v${version}" -m "${(item.title || item.name).replace(/"/g, '\\"')} ${version}"`);
  console.log(`git push origin "${item.id}/v${version}"`);
}

function escapeRe(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
