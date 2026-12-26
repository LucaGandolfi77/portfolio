// Live text from Wikipedia. Only for articles already in the atlas (a reviewed
// list), so no random or trending page can appear. Few, batched, cached
// requests; every failure is quiet and the game goes on with its own content.
const KEY = 'wikipedia-game:live:v1';
const TTL = 7 * 864e5;
export const BATCH = 20; // the API returns at most 20 extracts per answer

let blockedUntil = 0;
export function apiUrl(lang, params) {
  return `https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params });
}
function readCache() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function writeCache(c) {
  const keep = Object.entries(c).sort((a, b) => b[1].t - a[1].t).slice(0, 80);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep))); } catch { /* full: skip the cache */ }
}

/**
 * Lead text for up to 20 atlas articles. Follows `continue`, honours
 * Retry-After. Returns Map(title -> { text, rev, t }); missing ones are absent.
 */
export async function fetchExtracts(lang, titles, { timeout = 6000, now = Date.now, doFetch = globalThis.fetch } = {}) {
  const cache = readCache(), out = new Map(), want = [];
  for (const title of titles.slice(0, BATCH)) {
    const hit = cache[lang + ':' + title];
    if (hit && now() - hit.t < TTL) out.set(title, hit); else want.push(title);
  }
  if (!want.length || now() < blockedUntil || globalThis.navigator?.onLine === false) return out;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    let cont = {};
    for (let page = 0; cont && page < 4; page++) {
      const res = await doFetch(apiUrl(lang, { prop: 'extracts|info', exintro: '1', explaintext: '1', exlimit: 'max', titles: want.join('|'), ...cont }), { signal: stop.signal });
      if (res.status === 429 || res.status >= 500) {
        blockedUntil = now() + Math.max(30, Number(res.headers.get('retry-after')) || 0) * 1000;
        break;
      }
      if (!res.ok) break;
      const data = await res.json();
      if (data.error) { blockedUntil = now() + 60000; break; }
      for (const p of data.query?.pages || []) {
        if (!p.extract || p.missing) continue;
        const row = { text: p.extract.trim(), rev: p.lastrevid || 0, t: now() };
        out.set(p.title, row); cache[lang + ':' + p.title] = row;
      }
      cont = data.continue || null;
    }
    writeCache(cache);
  } catch { blockedUntil = now() + 15000; } finally { clearTimeout(timer); }
  return out;
}
export function resetLive() { blockedUntil = 0; }
export function articleUrl(lang, title) { return `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`; }
