// A whole season through the real interface, at phone size.
// node tools/season-e2e.mjs <playwright package.json> <chromium|webkit> <it|en> <offline 0|1> <seasons>
// It serves the repository itself; "offline" stops that server after the first load.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [pkg, engine = 'chromium', lang = 'it', off = '0', years = '1'] = process.argv.slice(2), pw = createRequire(pkg)('playwright'), ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', glb: 'model/gltf-binary', webmanifest: 'application/manifest+json', json: 'application/json' };
let bytes = 0; const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } const b = fs.readFileSync(f); bytes += b.length; r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${server.address().port}/projects/seriea-simulator/`, errors = [], b = await pw[engine].launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: lang === 'it' ? 'it-IT' : 'en-GB' }), p = await c.newPage();
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); const t0 = Date.now();
await p.goto(url); await p.waitForFunction('document.documentElement.dataset.ready'); await p.evaluate('navigator.serviceWorker.ready.then(() => 1)');
if (off === '1') { await p.waitForFunction('navigator.serviceWorker.controller || navigator.serviceWorker.getRegistration().then((r) => r.active)'); server.closeAllConnections(); await new Promise((ok) => server.close(ok)); await p.goto(url); await p.waitForFunction('document.documentElement.dataset.ready'); }
const tap = async (s) => { await p.locator(s).first().click(); await p.waitForTimeout(90); }, has = (s) => p.locator(s).count(); let live = 0, stories = 0, weeks = 0;
async function sheets() { let quiet = 0; for (let k = 0; k < 20; k++) { await p.waitForTimeout(260); if (await has('.busy')) { await p.waitForFunction("!document.querySelector('.busy')"); continue; } if (!(await has('dialog[open]'))) { if (++quiet > 2) return; continue; } quiet = 0; const ch = p.locator('dialog[open] .choices .btn'); if (await ch.count()) { stories++; await ch.nth(stories % (await ch.count())).click(); } else await p.locator('dialog[open] footer .main').last().click(); } }
process.on('uncaughtException', async (e) => { console.log(`FERMO alla settimana ${weeks}: ${e.message.slice(0, 900)}`); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT }).catch(() => {}); process.exit(1); });
await tap('[data-go=create]'); await tap('[data-act=start]');
for (let y = 0; y < +years; y++) {
  while (!(await has('.finale'))) {
    if (weeks % 6 === 1) { await tap('.tabs [data-go=team]'); await tap(`[data-train=${['tecnica', 'fisico', 'testa'][weeks % 3]}]`); await tap('.tabs [data-go=league]'); await tap('.tabs [data-go=market]'); await tap('.tabs [data-go=hub]'); }
    if (await has('[data-act=rest]')) { await tap('[data-act=rest]'); await sheets(); }
    else if (weeks % 7 === 2) { // on the pitch, then the assistant finishes
      await tap('[data-act=play]'); if (await has('dialog[open] .choices')) { await sheets(); } await p.waitForSelector('.hud[data-phase=flow]', { timeout: 60000 }); await p.waitForTimeout(700); await p.locator('.dock [data-do=pause]').click(); await p.locator('dialog[open] [data-a=assist]').click(); await sheets(); live++; }
    else { await tap('[data-act=assist]'); await sheets(); }
    if (++weeks > 18 * +years + 2) throw new Error('the season does not end');
  }
  const h = await p.locator('.finale h1').innerText(); console.log(`${engine} ${lang} ${off === '1' ? 'offline' : 'online'}: stagione ${y + 1} finita, «${h}»`); if (y + 1 < +years) { await tap('[data-act=nextSeason]'); await sheets(); }
}
await p.reload(); await p.waitForFunction('document.documentElement.dataset.ready'); const kept = await has('[data-go=end]'), wide = await p.evaluate('document.documentElement.scrollWidth'); console.log(`settimane ${weeks}, partite aperte in campo ${live}, storie ${stories}, salvataggio ritrovato ${kept ? 'sì' : 'NO'}, larghezza ${wide}, ${((Date.now() - t0) / 1000).toFixed(0)} s, serviti ${(bytes / 1e6).toFixed(2)} MB`); console.log(errors.length ? 'ERRORI ' + [...new Set(errors)].join(' | ') : 'nessun errore'); await b.close(); server.close?.(); process.exit(errors.length || !kept || wide > 390 ? 1 : 0);
