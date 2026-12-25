#!/usr/bin/env node
// Builds data/measured.js: for each atlas article and language, checks that the
// article exists (and is the same Wikidata item in both languages), measures how
// often it is read (median of 12 full months) and which atlas articles it links to.
// Few, batched, sequential requests; run by hand, never by the game.
//   node games/wikipedia/tools/measure.mjs [--titles-only]
import fs from 'node:fs';
import { ATLAS } from '../data/atlas.js';
import { HUBS } from '../data/hubs.js';
const ALL = [...ATLAS, ...HUBS];

const HEAD = { 'User-Agent': 'encyclopedia-game-data-builder/1.0' };
const START = '2025120100', END = '2026113000', PERIOD = '2025-12/2026-11';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CACHE = process.env.MEASURE_CACHE || new URL('../../../.measure-cache.json', import.meta.url).pathname;
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const save = () => fs.writeFileSync(CACHE, JSON.stringify(cache));
let gate = Promise.resolve();
const GAP = Number(process.env.GAP_MS || 4000);
/** One request at a time, well spaced, resumable: every answer goes to the cache. */
function get(url) {
  if (url in cache) return Promise.resolve(cache[url]);
  if (process.argv.includes('--from-cache')) return Promise.resolve(null); // rebuild without the network
  const job = gate.then(async () => {
    for (let i = 0; i < 30; i++) {
      const r = await fetch(url, { headers: HEAD }).catch(() => null);
      if (r?.ok || r?.status === 404) { cache[url] = r.ok ? await r.json() : null; save(); await sleep(GAP); return cache[url]; }
      const wait = (Number(r?.headers.get('retry-after')) || 10) + 3;
      console.error(new Date().toISOString().slice(11, 19), r?.status, 'wait', wait);
      await sleep(wait * 1000);
    }
    throw new Error('failed ' + url);
  });
  gate = job.catch(() => {});
  return job;
}
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const out = {}, problems = [];
for (const a of ALL) out[a.id] = { q: {}, it: {}, en: {} };

async function language(lang) {
  const api = `https://${lang}.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&redirects=1&`;
  const canon = new Map(); // canonical title -> id
  for (const part of [...chunk(ATLAS, 50), ...chunk(HUBS, 50)]) {
    const d = await get(api + new URLSearchParams({ prop: 'pageprops', ppprop: 'wikibase_item|disambiguation', titles: part.map((a) => a[lang].article).join('|') }));
    const map = new Map();
    for (const k of ['normalized', 'redirects']) for (const m of d.query[k] || []) map.set(m.from, m.to);
    const pages = new Map(d.query.pages.map((p) => [p.title, p]));
    for (const a of part) {
      let t = a[lang].article;
      for (let i = 0; i < 3 && map.has(t); i++) t = map.get(t);
      const p = pages.get(t);
      if (!p || p.missing) { problems.push(`${lang} ${a.id}: missing "${a[lang].article}"`); continue; }
      if (p.pageprops && 'disambiguation' in p.pageprops) problems.push(`${lang} ${a.id}: disambiguation "${t}"`);
      if (t !== a[lang].article) problems.push(`${lang} ${a.id}: redirect "${a[lang].article}" -> "${t}"`);
      out[a.id].q[lang] = p.pageprops?.wikibase_item;
      out[a.id][lang].t = t;
      canon.set(t, a.id);
    }
  }
  if (process.argv.includes('--titles-only')) return;
  // links between atlas articles
  const hub = new Set(HUBS.map((x) => x.id)), titles = [...canon.keys()];
  const parts = [...chunk(titles.filter((x) => !hub.has(canon.get(x))), 50), ...chunk(titles.filter((x) => hub.has(canon.get(x))), 50)];
  for (const from of parts) for (const to of parts) {
    let cont = {};
    do {
      const d = await get(`https://${lang}.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&` + new URLSearchParams({ prop: 'links', pllimit: 'max', titles: from.join('|'), pltitles: to.join('|'), ...cont }));
      for (const p of d?.query?.pages || []) for (const l of p.links || []) {
        const id = canon.get(p.title), tgt = canon.get(l.title);
        if (id && tgt && id !== tgt) (out[id][lang].l ||= new Set()).add(tgt);
      }
      cont = d?.continue || null;
    } while (cont);
  }
  for (const [t, id] of canon) {
    if (hub.has(id)) continue; // junctions are never compared by reads
    const v = ((await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, '_'))}/monthly/${START}/${END}`))?.items || []).map((x) => x.views).sort((x, y) => x - y);
    if (v.length < 12) problems.push(`${lang} ${id}: only ${v.length} months`);
    if (v.length < 9) continue;
    out[id][lang].v = Math.round(v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  }
}
await Promise.all([language('it'), language('en')]);
for (const a of ALL) if (out[a.id].q.it !== out[a.id].q.en) problems.push(`item differs ${a.id}: ${JSON.stringify(out[a.id].q)}`);
console.log(problems.join('\n') || 'no problems');
if (!process.argv.includes('--titles-only')) {
  const rows = ALL.map((a) => { const o = out[a.id]; const f = (x) => `[${JSON.stringify(x.t)},${x.v ?? null},${JSON.stringify([...(x.l || [])].join(' '))}]`; return `${JSON.stringify(a.id)}:[${JSON.stringify(o.q.en || o.q.it || '')},${f(o.it)},${f(o.en)}]`; });
  fs.writeFileSync(new URL('../data/measured.js', import.meta.url), `// Generated by tools/measure.mjs. id: [Wikidata item, it, en]; language = [article, median monthly views, linked atlas ids]\nexport const PERIOD = '${PERIOD}';\nexport const MEASURED = {\n${rows.join(',\n')}\n};\n`);
}
