/* Files over a phone's network: a silent line is dropped and asked again, and someone is told how far we are. */
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), PAUSE = [0, 500, 1500, 3500], SILENCE = 9000;
/** One file, whole. `tell(part)` hears 0…1. Gives up only after four tries. */
export async function bytes(url, tell) {
  let why;
  for (let k = 0; k < PAUSE.length; k++) {
    await wait(PAUSE[k]); const stop = new AbortController(); let t; const alive = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), SILENCE); };
    try {
      alive(); const r = await fetch(url, { signal: stop.signal, cache: k ? 'reload' : 'default' }); if (!r.ok) throw new Error(`${r.status} ${url}`); const all = +r.headers.get('content-length') || 0, parts = []; let n = 0; if (!r.body?.getReader) return await r.arrayBuffer();
      for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; alive(); parts.push(value); n += value.length; if (all) tell?.(Math.min(1, n / all)); }
      const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } tell?.(1); return out.buffer;
    } catch (e) { why = e; } finally { clearTimeout(t); }
  }
  throw why;
}
/** A piece of the program. A failed import may be remembered by the browser, so another try needs another address. */
export async function bring(url) { let why; for (let k = 0; k < PAUSE.length; k++) { await wait(PAUSE[k]); try { return await import(k ? `${url}?${k}` : url); } catch (e) { why = e; } } throw why; }
