/**
 * Mythos Pocket e2e smoke. Serves the compiled site/, boots it in headless
 * Chrome (mobile viewport, touch emulation), checks the 92-card Binder,
 * lazy per-pantheon relief cards, keyword glossary, 24-stage Pantheon Road
 * (Act II), daily missions, turn feedback + announcer, EN/IT switching,
 * accessible labels and zero console errors.
 *
 * Usage: npm run build && node scripts/smoke-e2e.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
if (!fs.existsSync(path.join(SITE, 'index.html'))) throw new Error('Run npm run build first (site/ missing)');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(SITE, rel);
  if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL_BASE = `http://127.0.0.1:${server.address().port}/`;
const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(p => fs.existsSync(p)) || 'google-chrome';
const profile = path.join(os.tmpdir(), 'mythos-e2e-' + Math.random().toString(36).slice(2, 8));
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
let port = 0;
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Chrome did not start')), 15000);
  const onData = b => { const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(String(b)); if (m) { port = Number(m[1]); clearTimeout(timer); resolve(); } };
  chrome.stderr.on('data', onData); chrome.stdout.on('data', onData);
});
let target;
for (let i = 0; i < 50 && !target; i++) { try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* starting */ } if (!target) await sleep(100); }
if (!target) throw new Error('No page target');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const waitFor = async (expr, timeout = 12000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(150); } return false; };
const fails = [];
const check = (label, ok, detail = '') => { console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}${ok || !detail ? '' : ` — ${detail}`}`); if (!ok) fails.push(label); };
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const shot = async name => {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.data, 'base64'));
  console.log('  screenshot:', name);
};

await send('Runtime.enable'); await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('mythos_pocket_lang', 'en'); } catch (e) {}" });
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL_BASE });
check('compiled app boots to the shell', await waitFor(`!!document.querySelector('.topbar') && !!document.querySelector('#screenBody')`, 20000));
await sleep(800);
if (await evaluate(`!!document.querySelector('#keeperSkip')`)) {
  await evaluate(`document.getElementById('keeperSkip').click()`);
  await waitFor(`!document.querySelector('.keeper-modal')`, 2000);
}
check('Keeper tutorial can be skipped with an accessible dialog', await evaluate(`!document.querySelector('.keeper-modal')`));
check('no horizontal overflow on a portrait phone', await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`));
check('five bottom tabs and labelled icon controls', await evaluate(`document.querySelectorAll('.bottom-nav .nav-btn').length === 5 && [...document.querySelectorAll('.icon-btn')].every(b => b.getAttribute('aria-label')) && [...document.querySelectorAll('.icon-btn')].every(b => b.getBoundingClientRect().width >= 40 && b.getBoundingClientRect().height >= 40)`));

await evaluate(`document.querySelector('[data-tab="binder"]').click()`);
check('Binder opens', await waitFor(`document.querySelectorAll('.card-tile').length >= 92`, 8000));
await sleep(300);
check('Binder lists all 92 cards including Lost Folios, Moonlit Archive and Amber Reliquary', await evaluate(`document.querySelectorAll('.card-tile').length === 92 && !!document.querySelector('[data-card="jad_mengpo"]') && !!document.querySelector('[data-card="oly_demeter"]') && !!document.querySelector('[data-card="oly_hebe"]') && !!document.querySelector('[data-card="oly_hestia"]') && !!document.querySelector('[data-card="asg_frigg"]') && !!document.querySelector('[data-card="dua_hathor"]') && !!document.querySelector('[data-card="jad_nuwa"]') && !!document.querySelector('[data-card="jad_susanoo"]') && document.getElementById('screenBody').innerText.includes('92')`));
check('all four pantheon filters are present', await evaluate(`document.querySelectorAll('[data-pf]').length === 5`));
check('card relief models are configured to load lazily per pantheon', await evaluate(`document.documentElement.dataset.cardsModel === 'on-demand'`));

await evaluate(`document.querySelector('[data-card="jad_mengpo"]').click()`);
check('Lost Folios card inspector opens with its Codex', await waitFor(`!!document.querySelector('.card-modal')`, 5000));
check('on-demand Jade GLB upgrades the inspector to the Blender relief model', await waitFor(`document.querySelector('.card-modal')?.dataset.cardSource === 'blender'`, 12000));
await sleep(400);
check('Meng Po inspector shows English title, domain and codex', await evaluate(`(() => { const m = document.querySelector('.card-modal'); if (!m) return false; const txt = m.innerText; return m.getAttribute('role') === 'dialog' && m.getAttribute('aria-modal') === 'true' && txt.includes('Meng Po') && txt.includes('Keeper of Forgetting') && txt.includes('Memory & Mercy') && txt.includes('Meng Po ladles'); })()`));
await shot('qa-card-bronze.png');
await evaluate(`document.querySelector('#cardGlossary summary')?.click()`);
await sleep(150);
check('card inspector opens its keyword glossary', await evaluate(`(() => { const g = document.querySelector('#cardGlossary'); if (!g || !g.open) return false; const txt = g.innerText; return txt.includes('Trigger') && txt.includes('On Reveal') && txt.includes('Ambrosia') && txt.includes('Surge Orb'); })()`));
await evaluate(`document.getElementById('closeModalBtn').click()`);
await waitFor(`!document.querySelector('.card-modal')`, 4000);
await sleep(200);

await evaluate(`document.querySelector('[data-card="jad_nuwa"]').click()`);
check('Moonlit Archive card inspector opens (Nüwa)', await waitFor(`!!document.querySelector('.card-modal')`, 5000));
check('Nüwa gold card uses the cached Jade relief model', await waitFor(`document.querySelector('.card-modal')?.dataset.cardSource === 'blender'`, 5000));
await sleep(400);
check('Nüwa gold card shows its Moonlit Archive codex', await evaluate(`(() => { const m = document.querySelector('.card-modal'); if (!m) return false; const txt = m.innerText; return txt.includes('Nüwa') && txt.includes('Mender of Heaven') && txt.includes('Creation & Repair') && txt.includes('five-coloured stones'); })()`));
await shot('qa-card-gold.png');
await evaluate(`document.getElementById('closeModalBtn').click()`);
await waitFor(`!document.querySelector('.card-modal')`, 4000);
await sleep(200);

await evaluate(`document.querySelector('[data-card="jad_susanoo"]').click()`);
check('Amber Reliquary card inspector opens (Susanoo)', await waitFor(`!!document.querySelector('.card-modal')`, 5000));
check('Susanoo gold card uses the cached Jade relief model', await waitFor(`document.querySelector('.card-modal')?.dataset.cardSource === 'blender'`, 5000));
await sleep(400);
check('Susanoo gold card shows its Amber Reliquary codex', await evaluate(`(() => { const m = document.querySelector('.card-modal'); if (!m) return false; const txt = m.innerText; return txt.includes('Susanoo') && txt.includes('Storm-Blade') && txt.includes('Storms & Sea') && txt.includes('climbs out of the sea'); })()`));
await shot('qa-card-amber.png');
await evaluate(`document.getElementById('closeModalBtn').click()`);
await waitFor(`!document.querySelector('.card-modal')`, 4000);
await sleep(200);

await evaluate(`document.querySelector('[data-card="oly_zeus"]').click()`);
check('Mythic card inspector opens with its Blender portal frame model', await waitFor(`!!document.querySelector('.card-modal') && document.querySelector('.card-modal').dataset.cardSource === 'blender'`, 12000));
await sleep(400);
check('Zeus mythic inspector keeps its codex and dialog semantics', await evaluate(`(() => { const m = document.querySelector('.card-modal'); if (!m) return false; const txt = m.innerText; return m.getAttribute('role') === 'dialog' && txt.includes('Zeus') && txt.includes('Olympus'); })()`));
await shot('qa-card-mythic.png');
await evaluate(`document.getElementById('closeModalBtn').click()`);
await waitFor(`!document.querySelector('.card-modal')`, 4000);
await sleep(200);

await evaluate(`document.querySelector('[data-tab="pantheon"]').click()`);
check('Pantheon Road lists all 24 stages including Act II', await waitFor(`document.querySelectorAll('[data-stage]').length === 24`, 5000));
await sleep(200);
check('Act II banner and Amber Reliquary boss are present', await evaluate(`(() => { const banner = document.querySelector('[data-act="2"]'); const boss = document.querySelector('[data-stage="stage_24"]')?.closest('.stage-row')?.innerText || ''; return !!banner && banner.innerText.includes('Act II') && banner.innerText.includes('Amber Reliquary') && boss.includes('Susanoo'); })()`));

await evaluate(`document.querySelector('[data-tab="battle"]').click()`);
check('Battle hub lists three daily missions', await waitFor(`document.querySelectorAll('#dailyMissions [data-mission]').length === 3`, 5000));
check('daily missions show localized titles, progress and rewards', await evaluate(`(() => { const box = document.getElementById('dailyMissions'); if (!box) return false; const txt = box.innerText; return txt.includes('Daily Missions') && txt.includes('Twofold Triumph') && txt.includes('Stardust'); })()`));
await evaluate(`document.getElementById('startQuickBtn').click()`);
check('Quick Duel starts from the hub', await waitFor(`!!document.getElementById('endTurnBtn') && !!document.querySelector('.battle-lanes')`, 6000));
await sleep(250);
const stagedQuickCard = await evaluate(`(() => { const btn = [...document.querySelectorAll('.hand-card')].find(b => b.innerText.includes('1⚡')); if (!btn) return false; btn.click(); return true; })()`);
if (stagedQuickCard) {
  await sleep(150);
  await evaluate(`document.querySelector('.lane-col[data-lane="0"]')?.click()`);
  await sleep(200);
}
await evaluate(`document.getElementById('endTurnBtn').click()`);
await shot('qa-battle-feedback.png');
check('turn resolution records feedback and an accessible announcer', await waitFor(`document.querySelector('.battle-lanes')?.dataset.lastTurnFeedback === '1' && !!document.getElementById('battleAnnouncer')`, 5000));
check('battle feedback announces the turn politely', await evaluate(`(() => { const ann = document.getElementById('battleAnnouncer'); return !!ann && ann.getAttribute('role') === 'status' && ann.getAttribute('aria-live') === 'polite' && ann.textContent.includes('Turn 1 resolved'); })()`));

await evaluate(`document.querySelector('[data-tab="binder"]').click()`);
await waitFor(`document.querySelectorAll('.card-tile').length === 92`, 5000);
await sleep(250);
await evaluate(`document.getElementById('langToggleBtn').click()`);
await waitFor(`document.documentElement.lang === 'it'`, 3000);
await sleep(300);
check('language toggle switches the document to Italian', await evaluate(`document.documentElement.lang === 'it' && document.body.innerText.includes('Olimpo') && document.body.innerText.includes("Album")`));
await evaluate(`document.querySelector('[data-card="jad_susanoo"]')?.click()`);
check('Italian inspector loads the cached Jade relief model', await waitFor(`!!document.querySelector('.card-modal') && document.querySelector('.card-modal').dataset.cardSource === 'blender'`, 5000));
await sleep(200);
await evaluate(`document.querySelector('#cardGlossary summary')?.click()`);
await sleep(150);
check('Italian codex and glossary render in the reopened inspector', await evaluate(`(() => { const m = document.querySelector('.card-modal'); if (!m) return false; const txt = m.innerText; const g = m.querySelector('#cardGlossary'); const gtxt = g?.innerText || ''; return txt.includes('Lama della Tempesta') && txt.includes('Tempeste e Mare') && gtxt.includes('Rivela') && gtxt.includes('Glossario'); })()`));
check('no console errors or uncaught exceptions', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${fails.length ? `${fails.length} Mythos Pocket e2e check(s) failed` : 'All Mythos Pocket e2e checks passed'}`);
ws.close(); chrome.kill(); server.close(); await sleep(400);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* Windows lock */ }
process.exit(fails.length ? 1 : 0);
