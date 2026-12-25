#!/usr/bin/env node
/* Builds the game's data from content/: every translatable string is written there once, in both
 * languages, as { en, it }. Output: data/world.json (structure and numbers, no text) and
 * data/text/<lang>.json (the same shape, text only), merged again at load by src/sim/text.js.
 *   node games/duat/scripts/build-data.mjs [--check] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LANGS = ['en', 'it'];
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
export const isText = o => isObj(o) && Object.keys(o).length === 2 && typeof o.en === 'string' && typeof o.it === 'string';

/* later files win; arrays marked { $append: [...] } or { $prepend: [...] } extend the earlier one */
export function merge(a, b) {
  if (isObj(b) && b.$append) return [...(a || []), ...b.$append];
  if (isObj(b) && b.$prepend) return [...b.$prepend, ...(a || [])];
  if (!isObj(a) || !isObj(b) || isText(a) || isText(b)) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = merge(a[k], v);
  return out;
}

/* one kind of apostrophe everywhere */
const curly = v => (typeof v === 'string' ? v.replace(/(\p{L})'(?=[\p{L}\s,.;:!?)»]|$)/gu, '$1’') : Array.isArray(v) ? v.map(curly) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, curly(q)])) : v);

export function split(node, lang) {
  if (isText(node)) return { world: undefined, text: curly(node[lang]) };
  if (typeof node !== 'object' || node === null) return { world: node, text: undefined };
  const world = Array.isArray(node) ? [] : {}, text = {};
  for (const [k, v] of Object.entries(node)) {
    const r = split(v, lang);
    if (r.world !== undefined) world[k] = r.world; else if (Array.isArray(node)) world[k] = null;
    if (r.text !== undefined) text[k] = r.text;
  }
  return { world, text: Object.keys(text).length ? text : undefined };
}

export async function build() {
  const dir = path.join(ROOT, 'content');
  let all = {};
  for (const f of fs.readdirSync(dir).filter(f => /\.(json|mjs)$/.test(f)).sort((a, b) => (a === 'souls.json' ? -1 : b === 'souls.json' ? 1 : a.localeCompare(b)))) {
    const file = path.join(dir, f);
    all = merge(all, f.endsWith('.json') ? JSON.parse(fs.readFileSync(file, 'utf8')) : (await import(pathToFileURL(file))).default);
  }
  const out = { 'data/world.json': JSON.stringify(split(all, 'en').world) + '\n' };
  for (const l of LANGS) out[`data/text/${l}.json`] = JSON.stringify(split(all, l).text) + '\n';
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await build();
  let stale = 0;
  for (const [f, body] of Object.entries(out)) {
    const abs = path.join(ROOT, f);
    if (process.argv.includes('--check')) { if (!fs.existsSync(abs) || fs.readFileSync(abs, 'utf8') !== body) { console.error(`${f} is out of date: run build-data.mjs`); stale++; } } else {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, body);
      console.log(`${f}: ${(body.length / 1024).toFixed(0)} KB`);
    }
  }
  process.exit(stale ? 1 : 0);
}
