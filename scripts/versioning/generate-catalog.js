#!/usr/bin/env node
/**
 * generate-catalog.js — builds data/catalog.json from the authoritative
 * version sources (package.json / version.json / metadata.json).
 *
 * Usage:
 *   node scripts/versioning/generate-catalog.js
 *   node scripts/versioning/generate-catalog.js --check
 *   node scripts/versioning/generate-catalog.js --dry-run
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoot } from './lib/root.mjs';
import { fileURLToPath } from 'node:url';
import { buildCatalog, CATALOG_FILE } from './lib/catalog-build.mjs';
import { readJson, stringifyJson } from './lib/json.mjs';

const ROOT = resolveRoot(import.meta.url);
const CHECK = process.argv.includes('--check');
const DRY = process.argv.includes('--dry-run');
const CATALOG_PATH = path.join(ROOT, CATALOG_FILE);

function describeDifference(previous, next) {
  if (!previous) return `${CATALOG_FILE} is missing`;
  const lines = [];
  const prevIds = new Set(previous.items?.map((item) => item.id));
  const nextIds = new Set(next.items.map((item) => item.id));
  for (const id of nextIds) if (!prevIds.has(id)) lines.push(`+ item ${id}`);
  for (const id of prevIds) if (!nextIds.has(id)) lines.push(`- item ${id}`);
  const prevMap = new Map(previous.items?.map((item) => [item.id, item]));
  for (const item of next.items) {
    const old = prevMap.get(item.id);
    if (!old) continue;
    for (const key of ['version', 'status', 'url', 'source', 'changelog', 'updated']) {
      if (JSON.stringify(old[key]) !== JSON.stringify(item[key])) {
        lines.push(`~ ${item.id}.${key}: ${JSON.stringify(old[key])} -> ${JSON.stringify(item[key])}`);
      }
    }
  }
  if (JSON.stringify(previous.aliases) !== JSON.stringify(next.aliases)) lines.push('~ aliases changed');
  if (JSON.stringify(previous.website) !== JSON.stringify(next.website)) lines.push('~ website changed');
  return lines.slice(0, 40).join('\n') || 'catalog differs';
}

let next;
try {
  next = buildCatalog(ROOT);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const nextText = stringifyJson(next, 2);

if (CHECK) {
  const previous = fs.existsSync(CATALOG_PATH) ? readJson(CATALOG_PATH) : null;
  if (!previous || stringifyJson(previous, 2) !== nextText) {
    console.error(`ERROR ${CATALOG_FILE} is not up to date with the version sources.`);
    console.error(describeDifference(previous, next));
    console.error('\nSuggested command:\nnpm run versions:generate');
    process.exit(1);
  }
  console.log(`catalog ok: ${next.items.length} items, ${Object.keys(next.aliases).length} aliases`);
  process.exit(0);
}

const previousText = fs.existsSync(CATALOG_PATH) ? fs.readFileSync(CATALOG_PATH, 'utf8') : '';
if (previousText === nextText) {
  console.log(`catalog unchanged: ${next.items.length} items, ${Object.keys(next.aliases).length} aliases`);
  process.exit(0);
}
if (DRY) {
  console.log(`would write ${CATALOG_FILE}: ${next.items.length} items, ${Object.keys(next.aliases).length} aliases`);
  process.exit(0);
}
fs.mkdirSync(path.dirname(CATALOG_PATH), { recursive: true });
fs.writeFileSync(CATALOG_PATH, nextText, 'utf8');
console.log(`wrote ${CATALOG_FILE}: ${next.items.length} items, ${Object.keys(next.aliases).length} aliases`);
