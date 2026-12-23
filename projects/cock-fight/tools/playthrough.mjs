/* Automated playthrough: tutorial, a full championship to the credits, exhibition, daily, options, offline reload.
   node tools/playthrough.mjs [--lang=it|en] [--device=phone|desktop] [--shots=DIR] [--speed=8] [--diff=normal] [--2d]
   Uses the Playwright copy in tools/quality/node_modules of the main checkout (PLAYWRIGHT_FROM to override).
   Exits 1 on any console error, page error, failed request or a flow that does not reach its end. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : process.argv.includes(`--${k}`) ? true : d; };
const LANG = arg('lang', 'it'), DEVICE = arg('device', 'phone'), SHOTS = arg('shots', null), SPEED = Number(arg('speed', 8)), DIFF = arg('diff', 'normal');
const require = createRequire(process.env.PLAYWRIGHT_FROM || '/Users/lgandolfi/Desktop/AI/Github/portfolio/tools/quality/package.json');
const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '../../..');   // repository root (the page loads ../_shared and ../../games/_vendor)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
let offline = false;
const srv = http.createServer((q, r) => {
  if (offline) { r.writeHead(503); r.end(); return; }
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
await new Promise((ok) => srv.listen(0, ok));
const base = `http://localhost:${srv.address().port}/projects/cock-fight/index.html`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(DEVICE === 'phone' ? { ...devices['iPhone 13'], deviceScaleFactor: Number(arg('dpr', 1)) } : { viewport: { width: 1366, height: 820 } });
await ctx.addInitScript((lang) => { try { localStorage.setItem('pf.lang', lang); } catch {} }, LANG);
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => { if (!offline) problems.push('requestfailed: ' + r.url()); });
page.on('response', (r) => { if (r.status() >= 400 && !offline) problems.push(`http ${r.status()}: ${r.url()}`); });

let shot = 0;
const snap = async (name) => { if (SHOTS) { await page.waitForTimeout(450); fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ timeout: 90000, path: path.join(SHOTS, `${String(shot++).padStart(2, '0')}-${LANG}-${DEVICE}-${name}.png`) }); } };
const click = async (testid, timeout = 20000) => { const el = page.locator(`[data-testid="${testid}"]`).first(); await el.waitFor({ state: 'visible', timeout }); await el.click(); };
const screen = () => page.evaluate(() => window.__arena?.screen);
const waitScreen = async (name, timeout = 120000) => { await page.waitForFunction((n) => window.__arena?.screen === n && !document.querySelector('.mg') && !document.querySelector('.fight'), name, { timeout }); };
const log = (...a) => console.log(`[${LANG}/${DEVICE}]`, ...a);

const dump = () => page.evaluate(() => { const a = window.__arena; const f = a?.fight; return { screen: a?.screen, mg: !!document.querySelector('.mg'), fightEl: !!document.querySelector('.fight'), text: document.querySelector('#app')?.innerText.slice(0, 300),
  fight: f && { phase: f.phase, tick: f.tick, round: f.round, hp: f.fighters.map((x) => Math.round(x.hp)), st: f.fighters.map((x) => x.state), winner: f.winner } }; }).catch((e) => e.message);
const onFail = async (e) => { console.error('FAILED:', e.message.split('\n')[0]); console.error('state', JSON.stringify(await dump())); console.error(problems.slice(0, 20).join('\n')); await snap('error').catch(() => {}); process.exit(1); };
process.on('unhandledRejection', onFail); process.on('uncaughtException', onFail);
const t0 = Date.now();
const flags = SPEED ? `?autoplay&speed=${SPEED}${arg('2d') ? '&2d' : ''}` : '';
const pending = new Set(); page.on('request', (r) => pending.add(r.url())); page.on('requestfinished', (r) => pending.delete(r.url())); page.on('requestfailed', (r) => pending.delete(r.url()));
await page.goto(base + flags, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__arena?.screen === 'title', null, { timeout: 60000 }).catch(async (e) => { console.error('boot failed; pending:', [...pending], problems); throw e; });
await waitScreen('title');
await snap('title');

// 1. championship (first launch goes through the tutorial)
await click('newcup');
await page.waitForSelector('.fight', { timeout: 15000 });
await page.waitForTimeout(800); await snap('tutorial');
await page.waitForFunction(() => window.__arena.store.data.tutorialDone, null, { timeout: 120000 });
log('tutorial done');
await click(`diff-${DIFF}`);
await snap('pick'); await click('pick-pepe'); await click('confirm');
await waitScreen('hub', 30000); await snap('hub');
let fights = 0, losses = 0;
async function playBout() {
  const hist = await page.evaluate(() => window.__arena.store.data.career.history.length);
  await click('go-fight');
  await page.waitForSelector('.fight', { timeout: 10000 });
  if (fights === 0 || fights === 4) { await page.waitForTimeout(2500); await snap(`fight-${fights}`); }
  // autoplay clicks through the result screen by itself, so watch the career history instead of the screen
  await page.waitForFunction((h) => window.__arena.store.data.career.history.length > h, hist, { timeout: 240000 });
  fights++;
  const last = await page.evaluate(() => window.__arena.store.data.career.history.at(-1));
  if (!last.won) losses++;
  log(`fight ${fights}: ${last.rival} ${last.won ? 'won' : 'lost'}${last.ko ? ' (KO)' : ''} at ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (fights === 1) { await page.waitForSelector('.fight', { state: 'detached', timeout: 10000 }); await snap('result'); }
  await page.waitForFunction(() => !document.querySelector('.fight') && window.__arena.screen !== 'careerResult', null, { timeout: 15000 });
}
for (let guard = 0; guard < 40; guard++) {
  const s = await screen();
  if (s === 'credits') break;
  if (s === 'hub') {
    const left = await page.evaluate(() => window.__arena.store.data.career.trainingLeft);
    if (left > 0) {
      const stat = ['power', 'speed', 'guard', 'stamina', 'spirit'][(fights + left) % 5];
      await click(`train-${stat}`);
      if (fights === 0 && left === 0) await snap('minigame');
      await page.waitForSelector('.mg', { timeout: 5000 }).catch(() => {});
      if (shot < 8) { await page.waitForTimeout(1500); await snap(`minigame-${stat}`); }
      await waitScreen('hub', 60000);
      continue;
    }
    await click('to-fight'); await waitScreen('prefight', 10000); if (fights === 0) await snap('prefight');
    await playBout();
    continue;
  }
  if (s === 'scene') { await page.waitForTimeout(200); continue; }
  if (s === 'prefight') { await playBout(); continue; }
  await page.waitForTimeout(300);
}
const ended = await page.evaluate(() => !!window.__arena.ended);
await snap('credits');
log(`championship: ${fights} fights, ${losses} lost, ended=${ended}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (!ended) problems.push('championship did not reach the credits');
const stageKind = await page.evaluate(() => window.__arena.stage.lastStage);
log('stage', stageKind, 'model errors', await page.evaluate(() => window.__arena.stage.modelErrors));

// 2. exhibition, CPU vs CPU
await click('home'); await waitScreen('title');
await click('exhibition'); await click('pick-kiki'); await click('pick-corona');
await click('ex-watch');
await page.waitForSelector('.fight'); await page.waitForTimeout(2000); await snap('exhibition');
const info = await page.evaluate(() => window.__arena.fightCtl?.stage?.info?.());
log('render info', JSON.stringify(info));
if (info && (info.calls > 60 || info.triangles > 60000)) problems.push(`render budget: ${info.calls} calls, ${info.triangles} triangles (max 60 / 60000)`);
await page.locator('[data-testid="home"]').waitFor({ timeout: 180000 });
log('exhibition', JSON.stringify(await page.evaluate(() => window.__arena.lastExhibition)));
await click('home');

// 3. daily challenge
await click('daily'); await snap('daily'); await click('daily-go');
await page.locator('[data-testid="home"]').waitFor({ timeout: 180000 });
log('daily', JSON.stringify(await page.evaluate(() => window.__arena.lastDaily)));
await snap('daily-result'); await click('home');

// 4. options: toggle left-handed and stakes, then back
await click('options'); await snap('options');
await page.locator('[data-tog="left"]').click(); await page.locator('[data-tog="stakes"]').click();
const st = await page.evaluate(() => window.__arena.store.data.settings);
if (!st.left || !st.stakes) problems.push('options did not toggle');

// 5. offline: let the service worker install, cut the server, reload
const swReady = await page.evaluate(async () => { if (!navigator.serviceWorker) return false; const r = await navigator.serviceWorker.ready; return !!r.active; }).catch(() => false);
if (swReady) {
  await page.waitForTimeout(1500);
  offline = true; await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const booted = await page.waitForFunction(() => window.__arena?.screen === 'title', null, { timeout: 30000 }).then(() => true, () => false);
  if (!booted) problems.push('offline reload failed');
  else {
    const imgs = await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
    if (!imgs) problems.push('offline: images missing');
    // still offline: a 3D exhibition must start with the Blender models, the meshopt decoder and three.js from the cache
    await click('exhibition'); await click('pick-ovidio'); await click('pick-nebbia'); await click('ex-watch');
    await page.waitForSelector('.fight', { timeout: 15000 });
    const ok3d = await page.waitForFunction(() => window.__arena.stage.lastStage === '3d-glb', null, { timeout: 30000 }).then(() => true, () => false);
    const st = await page.evaluate(() => ({ stage: window.__arena.stage.lastStage, modelErrors: window.__arena.stage.modelErrors }));
    if (!ok3d || st.modelErrors) problems.push('offline fight: ' + JSON.stringify(st));
    await page.waitForTimeout(1500); await snap('offline-fight');
    log('offline: reload and 3D fight OK', JSON.stringify(st));
  }
  offline = false; await ctx.setOffline(false);
} else log('service worker not available in this context');

await browser.close(); srv.close();
const uniq = [...new Set(problems)].filter((p) => !/GPU stall|GL Driver/.test(p));
if (uniq.length) { console.error('PROBLEMS:\n' + uniq.slice(0, 30).join('\n')); process.exit(1); }
log('OK in', ((Date.now() - t0) / 1000).toFixed(0), 's');
