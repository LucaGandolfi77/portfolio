#!/usr/bin/env node
// Looks up every number and proper name used in our clues and curiosities in
// the text of the matching articles (either language) and lists what is absent,
// for a person to check. Run by hand: node tools/check-facts.mjs
import fs from 'node:fs';
import { ATLAS } from '../data/atlas.js';
import { TEXTS } from '../data/clues.js';
const FILE = process.env.FACTS_CACHE || new URL('../../../.facts-cache.json', import.meta.url).pathname;
const text = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const lang of ['it', 'en']) for (let i = 0; i < ATLAS.length; i += 12) {
  const part = ATLAS.slice(i, i + 12).filter((a) => !text[lang + a.id]);
  if (!part.length || process.argv.includes('--from-cache')) continue;
  let cont = {};
  while (cont) {
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: part.map((a) => a[lang].article).join('|'), ...cont }), { headers: { 'User-Agent': 'encyclopedia-game-data-builder/1.0' } });
    if (!r.ok) { const w = (Number(r.headers.get('retry-after')) || 10) + 2; console.error('wait', w); await sleep(w * 1000); continue; }
    const d = await r.json();
    for (const p of d.query.pages) { const a = part.find((x) => x[lang].article === p.title); const c = p.revisions?.[0]?.slots?.main?.content; if (a && c) text[lang + a.id] = c; }
    cont = d.continue || null; fs.writeFileSync(FILE, JSON.stringify(text)); await sleep(2500);
  }
}
const flat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&nbsp;|\{\{(?:formatnum|M|val|cvt|convert)[:|]/gi, ' ').replace(/(\d)[.,\s'](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2').toLowerCase();
let missing = 0;
for (const a of ATLAS) {
  const all = flat((text['it' + a.id] || '') + ' ' + (text['en' + a.id] || ''));
  if (all.length < 500) { console.log(a.id, 'NO TEXT'); continue; }
  for (const l of ['it', 'en']) for (const s of [...TEXTS[a.id][l].clues, TEXTS[a.id][l].fact]) {
    const nums = flat(s).match(/\d+(\.\d+)?/g) || [];
    const caps = [...s.matchAll(/(?<=[\p{Ll},;:’'(]\s?)(?<![.!?“”]\s)\p{Lu}[\p{L}’'-]+/gu)].map((m) => flat(m[0]).replace(/^(l|d|un|dell|all|nell|sull)['’]/, '').replace(/['’]s?$/, ''));
    const no = [...nums, ...caps].filter((x) => x.length > 1 && !all.includes(x));
    if (no.length) { missing++; console.log(`${a.id} ${l} [${no.join(', ')}] ${s}`); }
  }
}
console.log('to check by hand:', missing);
