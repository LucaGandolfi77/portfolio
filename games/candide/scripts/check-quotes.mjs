// Compares every quotation with its chapter on French Wikisource, word for word: node scripts/check-quotes.mjs
// Reads the pages online and keeps nothing but the revision numbers, printed (or written with --write to docs/quotes-checked.json).
import fs from 'node:fs';
import { QUOTES } from '../src/data/quotes.js';
const api = (n) => 'https://fr.wikisource.org/w/api.php?action=parse&format=json&formatversion=2&prop=text|revid&page=' + encodeURIComponent(`Candide, ou l’Optimisme/Garnier 1877/Chapitre ${n}`);
const plain = (html) => html
  .replace(/<style[\s\S]*?<\/style>/g, '').replace(/<sup[^>]*class="[^"]*reference[^"]*"[\s\S]*?<\/sup>/g, '')
  .replace(/<span[^>]*class="[^"]*pagenum[^"]*"[^>]*>[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(d)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[\u200b\u200c\u2060]/g, '');
const norm = (s) => s.replace(/[\s\u00a0\u202f]+/g, ' ').replace(/[’']/g, '’').trim();
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
let bad = 0; const seen = {};
for (const ch of [...new Set(QUOTES.map((q) => q.ch))]) {
  let r = await fetch(api(ch), { headers: { 'User-Agent': 'quote-check/1.0' } });
  if (r.status === 429) { await wait(90); r = await fetch(api(ch), { headers: { 'User-Agent': 'quote-check/1.0' } }); }
  if (!r.ok) throw new Error(`chapter ${ch}: HTTP ${r.status}, try again later`);
  const j = await r.json();
  const text = norm(plain(j.parse.text)); seen[ch] = { revision: j.parse.revid, quotes: [] };
  if (process.env.SHOW) console.log(ch, text.length, (text.match(/\bM(?:lle|me)? Cun/g) || []).slice(0, 2));
  for (const q of QUOTES.filter((x) => x.ch === ch)) {
    const ok = q.fr.split('[…]').every((part) => text.includes(norm(part)));
    if (ok) seen[ch].quotes.push(q.id); else { bad++; console.log(`NOT FOUND ch.${ch} ${q.id}: ${q.fr}`); }
  }
  await wait(8); // the site asks readers to go slowly
}
console.log(`${QUOTES.length - bad}/${QUOTES.length} quotations found word for word`);
if (process.argv.includes('--write') && !bad) fs.writeFileSync(new URL('../docs/quotes-checked.json', import.meta.url), JSON.stringify({ edition: 'Garnier, Œuvres complètes de Voltaire, vol. 21 (1877-79), fr.wikisource.org', checked: new Date().toISOString().slice(0, 10), chapters: seen }, null, 1) + '\n');
process.exit(bad ? 1 : 0);
