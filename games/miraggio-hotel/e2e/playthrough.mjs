// Miraggio Hotel — partita end-to-end nel browser (Playwright). Non è un test di `scripts/run-tests.mjs`:
//   node games/miraggio-hotel/e2e/playthrough.mjs [--out DIR]
// Verifica su telefono e desktop: nuova partita fino al finale, migrazione 0.1.0, ogni stanza di giorno e di notte,
// pannelli, minigiochi, codici stanza, ricarica offline; nessun errore in console. Salva screenshot in --out.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, '..');
const REPO = path.resolve(GAME, '../..');
const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? process.argv[outArg + 1] : fs.mkdtempSync(path.join(os.tmpdir(), 'miraggio-e2e-'));
fs.mkdirSync(OUT, { recursive: true });
let pw;
for (const p of [path.join(REPO, 'tools/quality/node_modules/playwright/index.mjs'), path.resolve(REPO, '../../../tools/quality/node_modules/playwright/index.mjs')]) if (fs.existsSync(p)) { pw = await import(p); break; }
if (!pw) pw = await import('playwright');
const ENGINE = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
const engine = pw[ENGINE];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, res) => {
  let f = path.join(GAME, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(GAME) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';
const ROOMS = ['atrio', 'bar', 'cucina', 'sala_giochi', 'discoteca', 'terrazza', 'piscina', 'giardino', 'piazzale', 'spiaggia', 'faro', 'camera', 'registro'];
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log((ok ? '  ok  ' : '  FAIL ') + msg); };

async function page(browser, vp, name) {
  const ctx = await browser.newContext(vp);
  const p = await ctx.newPage();
  p.errors = [];
  p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  p.on('pageerror', (e) => p.errors.push('pageerror ' + e.message));
  p.on('response', (r) => { if (r.status() >= 400) p.errors.push('HTTP ' + r.status() + ' ' + r.url()); });
  p.shot = (n) => p.screenshot({ path: path.join(OUT, name + '-' + n + '.png') });
  p.ctx = ctx;
  return p;
}
const idle = (p) => p.waitForFunction(() => window.__MH && !window.__MH.busy(), null, { timeout: 15000 });
async function closeDialogs(p, max = 200) {
  for (let i = 0; i < max; i++) {
    const st = await p.evaluate(() => ({ sheet: document.querySelector('#sheet').classList.contains('on'), panel: document.querySelector('#panel').classList.contains('on'), choices: document.querySelectorAll('#dlgChoices .choice').length }));
    if (!st.sheet && !st.panel) return;
    if (st.panel) { await p.evaluate(() => document.querySelector('#panelClose').click()); continue; }
    if (st.choices) await p.evaluate(() => document.querySelector('#dlgChoices .choice').click());
    else await p.evaluate(() => document.querySelector('#sheet').click());
    await p.waitForTimeout(20);
  }
}

async function run(vpName, vp) {
  if (ENGINE === 'webkit') delete vp.isMobile;
  vpName = ENGINE + '-' + vpName;
  console.log('\n== ' + vpName);
  const browser = await engine.launch();
  // 1. nuova partita: benvenuto, introduzione, il desiderio di Pino con i tocchi veri
  let p = await page(browser, vp, vpName);
  await p.goto(BASE + 'index.html?dev');
  await p.waitForSelector('#panelBody input', { timeout: 15000 });
  await p.fill('#panelBody input', 'Àurora <b>');
  await p.click('.wide.primary');
  await closeDialogs(p);
  await p.shot('01-start');
  const nick = await p.evaluate(() => window.__MH.S.nick);
  check(nick === 'Àurora b', vpName + ': il nome è ripulito (' + nick + ')');
  // parla con Pino toccandolo
  const pino = await p.evaluate(() => { const a = window.__MH.guests.get('pino'); const v = window.__MH.view; const m = v.cur.meta; const s = v.cam.z / 2; const x = (a.c - a.r) * 56 + m.ox, y = (a.c + a.r) * 28 + m.oy - 60; return [v.cam.x + x * s, v.cam.y + y * s]; });
  await p.mouse.click(pino[0], pino[1]);
  await p.waitForTimeout(2500);
  await closeDialogs(p);
  check(await p.evaluate(() => !!window.__MH.S.wishes.pino_lampada), vpName + ': toccando Pino parte il suo desiderio');
  await p.shot('02-pino');
  // 2. il resto della storia con il giocatore automatico (stesse azioni del gioco), poi i dialoghi in coda
  const r = await p.evaluate(() => window.__MH.autoplay({ post: true }));
  await closeDialogs(p, 400);
  check(r.ending === 'stay', vpName + ': finale raggiunto (' + r.ending + ', ' + r.days + ' giorni)');
  check(await p.evaluate(() => window.__MH.G.flicker() === 0), vpName + ': dopo il finale l\'hotel non sfarfalla più');
  // 3. ogni stanza di giorno e di notte
  for (const room of ROOMS) {
    await p.evaluate((id) => { window.__MH.G.enterRoom(id); return window.__MH.showRoom(id, null); }, room);
    await p.evaluate(() => window.__MH.setPhase(0));
    await p.waitForTimeout(450);
    await p.shot('room-' + room + '-day');
    await p.evaluate(() => window.__MH.setPhase(3));
    await p.waitForTimeout(450);
    await p.shot('room-' + room + '-night');
  }
  // 3b. la telecamera segue il protagonista: tocchi veri sulla spiaggia, trascinamento, uscita a terra
  const at = (c, r) => p.evaluate(([c, r]) => { const v = window.__MH.view, m = v.cur.meta, s = v.cam.z / 2; return [v.cam.x + ((c - r) * 56 + m.ox) * s, v.cam.y + ((c + r) * 28 + m.oy) * s]; }, [c, r]);
  const where = () => p.evaluate(() => { const M = window.__MH, v = M.view, m = v.cur.meta, s = v.cam.z / 2, a = M.player; return { c: a.c, r: a.r, x: v.cam.x + ((a.c - a.r) * 56 + m.ox) * s, y: v.cam.y + ((a.c + a.r) * 28 + m.oy) * s, cx: v.cam.x, room: M.S.room, walking: a.path.length > 0, swim: !!a.swim }; });
  const stop = () => p.waitForFunction(() => !window.__MH.player.path.length && !window.__MH.busy(), null, { timeout: 20000 });
  const { width: VW, height: VH } = vp.viewport;
  await p.evaluate(() => { const M = window.__MH; M.setPhase(0); M.G.enterRoom('spiaggia'); return M.showRoom('spiaggia', null); });
  await p.waitForTimeout(400);
  const a0 = await where();
  let seen = true;
  for (let k = 0; k < 5; k++) {
    // tocca sempre verso destra: il protagonista attraversa la spiaggia
    await p.mouse.click(VW * 0.8, VH * 0.6);
    for (let i = 0; i < 6; i++) { await p.waitForTimeout(150); const w = await where(); if (w.x < 20 || w.x > VW - 20 || w.y < 60 || w.y > VH - 40) seen = false; }
    await stop();
  }
  const a1 = await where();
  check(a1.c - a0.c > 5 && Math.abs(a1.cx - a0.cx) > 100, vpName + ': attraversando la spiaggia la telecamera si sposta (casella ' + a0.c + ' → ' + a1.c + ', camera ' + Math.round(a1.cx - a0.cx) + ' px)');
  check(seen, vpName + ': il protagonista resta sempre in vista');
  await p.shot('camera-spiaggia');
  const tile0 = await where();
  await p.mouse.move(VW / 2, VH / 2); await p.mouse.down(); await p.mouse.move(VW / 2 + 130, VH / 2, { steps: 6 }); await p.mouse.up();
  const peek = await where();
  check(peek.c === tile0.c && !peek.walking && Math.abs(peek.cx - tile0.cx) > 60, vpName + ': trascinando si guarda in giro senza camminare');
  await p.evaluate(() => { const M = window.__MH; M.S.pos = { room: 'spiaggia', c: 12, r: 9 }; return M.showRoom('spiaggia', null); });
  await p.waitForTimeout(300);
  await p.mouse.click(...await at(12.5, 12.5));
  await stop();
  check((await where()).swim, vpName + ': si nuota in mare');
  await p.evaluate(() => { const M = window.__MH; M.S.pos = { room: 'piazzale', c: 10, r: 11 }; M.G.enterRoom('piazzale'); return M.showRoom('piazzale', null); });
  await p.waitForTimeout(300);
  await p.mouse.click(...await at(10.5, 14.5));
  await p.waitForFunction(() => window.__MH.S.room === 'spiaggia', null, { timeout: 10000 }).catch(() => {});
  check((await where()).room === 'spiaggia', vpName + ': il varco a terra porta dal Piazzale alla Spiaggia');
  await p.waitForTimeout(500);
  // un salvataggio con una posizione che non esiste più (o sopra un mobile) riparte da una casella libera
  for (const pos of [{ room: 'atrio', c: 40, r: 3 }, { room: 'atrio', c: 7, r: 4 }]) {
    await p.evaluate((q) => { const M = window.__MH; M.S.pos = q; M.G.enterRoom('atrio'); return M.showRoom('atrio', null); }, pos);
    const w = await where();
    check(w.c < 14 && !(w.c === 7.5 && w.r === 4.5), vpName + ': posizione salvata non valida → casella libera (' + w.c + ', ' + w.r + ')');
  }
  // 4. pannelli e acquisti
  await p.evaluate(() => { window.__MH.S.coins += 500; });
  for (const what of ['diario', 'mappa', 'armadio', 'borsa', 'menu']) {
    await p.evaluate((w) => window.__MH.panels.open(w), what);
    await p.waitForTimeout(150);
    await p.shot('panel-' + what);
    await closeDialogs(p);
  }
  const before = await p.evaluate(() => window.__MH.S.coins);
  await p.evaluate(() => window.__MH.panels.open('borsa'));
  await p.locator('#panelBody button.mini', { hasText: 'Compra' }).first().click();
  const afterBuy = await p.evaluate(() => window.__MH.S.coins);
  check(afterBuy < before, vpName + ': «Compra» nella borsa toglie monete (' + before + ' → ' + afterBuy + ')');
  await closeDialogs(p);
  const bought = await p.evaluate(() => { const G = window.__MH.G; return [G.buy('furniture', 'pianta').ok, G.buy('acc', 'glasses').ok, G.buy('hair', 'long').ok, G.buy('gift', 'caffe').ok]; });
  check(bought.every(Boolean), vpName + ': acquisti di mobile, accessorio, taglio e regalo');
  await p.evaluate(() => { const M = window.__MH; M.G.enterRoom('camera'); return M.showRoom('camera', null); });
  check(await p.evaluate(() => window.__MH.G.placeAuto('pianta')), vpName + ': la pianta va in camera');
  // 5. codici stanza: esporta, reimporta, apri un codice 0.1.0 e uno ostile
  const codes = JSON.parse(fs.readFileSync(path.join(GAME, 'test/fixtures/sharecodes-0.1.0.json'), 'utf8'));
  for (const [k, code] of Object.entries({ legacy: codes.normal, hostile: codes.hostile })) {
    await p.evaluate((c) => window.__MH.panels.menu(), null);
    await p.fill('#panelBody textarea:not([readonly])', code);
    await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].find((b) => b.textContent === 'Apri').click());
    await p.waitForTimeout(700);
    await p.shot('friend-' + k);
    check(!(await p.evaluate(() => !!document.querySelector('#panelBody img, #hud img'))), vpName + ': il codice ' + k + ' non inserisce HTML');
  }
  // dopo una visita: si esce, si salva, si ricarica e la propria camera è intatta
  const mine = await p.evaluate(() => JSON.stringify(window.__MH.S.camera || window.__MH.S.room_items || null));
  await p.evaluate(() => { window.__MH.save(); });
  await p.reload();
  await p.waitForFunction(() => window.__MH, null, { timeout: 15000 });
  await closeDialogs(p);
  const back = await p.evaluate(() => ({ cam: JSON.stringify(window.__MH.S.camera || window.__MH.S.room_items || null), name: document.querySelector('#roomName').textContent, ending: window.__MH.S.story.ending }));
  check(back.cam === mine && back.ending === 'stay' && !/img|Pino/.test(back.name), vpName + ': dopo la visita e una ricarica la partita e la camera sono intatte (' + back.name + ')');
  // 6. minigiochi: si aprono, si giocano un attimo e restituiscono monete
  for (const game of ['memoria', 'gabbiani', 'ritmo']) {
    await p.evaluate((g) => { window.__MH.playGame(g); }, game);
    await p.click('#game .wide.primary');
    await p.waitForTimeout(game === 'memoria' ? 200 : 1500);
    if (game === 'memoria') {
      const c0 = await p.evaluate(() => window.__MH.S.coins);
      const val = async (i) => { await p.click('.mcard >> nth=' + i); return p.locator('.mcard').nth(i).textContent(); };
      // prima giro le carte a coppie e mi segno i simboli, poi chiudo le coppie rimaste
      const at = [], done = new Set();
      for (let i = 0; i < 16; i += 2) {
        at[i] = await val(i); at[i + 1] = await val(i + 1);
        if (at[i] === at[i + 1]) { done.add(i); done.add(i + 1); } else await p.waitForTimeout(800);
      }
      for (let i = 0; i < 16; i++) {
        if (done.has(i)) continue;
        const j = at.findIndex((v, k) => k !== i && v === at[i] && !done.has(k));
        await val(i); await val(j); done.add(i); done.add(j);
        await p.waitForTimeout(60);
      }
      await p.click('#game .wide.primary', { timeout: 5000 });
      await idle(p);
      const c1 = await p.evaluate(() => window.__MH.S.coins);
      check(c1 > c0, vpName + ': Memoria completata dà monete (' + c0 + ' → ' + c1 + ')');
      await p.shot('game-memoria');
      continue;
    }
    if (game === 'gabbiani') await p.mouse.click(vp.viewport.width / 2, vp.viewport.height / 3);
    if (game === 'ritmo') await p.click('.pad1');
    await p.shot('game-' + game);
    await p.click('.gquit');
    await idle(p);
  }
  check(p.errors.length === 0, vpName + ': nessun errore in console' + (p.errors.length ? ' — ' + p.errors.slice(0, 3).join(' | ') : ''));
  const save = await p.evaluate(() => { window.__MH.save(); return localStorage.getItem('miraggio_save_v2'); });
  check(!!save && JSON.parse(save).story.ending === 'stay', vpName + ': il salvataggio v2 contiene il finale');
  await p.ctx.close();

  // 7. migrazione 0.1.0 nel browser
  for (const fx of ['mid-ch3', 'ending']) {
    p = await page(browser, vp, vpName);
    const data = JSON.parse(fs.readFileSync(path.join(GAME, 'test/fixtures/save-0.1.0-' + fx + '.json'), 'utf8'));
    await p.addInitScript((d) => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, data);
    await p.goto(BASE + 'index.html?dev');
    await p.waitForFunction(() => window.__MH, null, { timeout: 15000 });
    await closeDialogs(p);
    const st = await p.evaluate(() => ({ ch: window.__MH.S.story.chapter, ending: window.__MH.S.story.ending, v1: localStorage.getItem('miraggio_save_v1') }));
    check(st.v1 === data.miraggio_save_v1, vpName + ': ' + fx + ' — la chiave 0.1.0 resta intatta');
    check(fx === 'ending' ? st.ending === 'open' : st.ch === 3, vpName + ': ' + fx + ' — capitolo/finale portati (' + st.ch + ', ' + st.ending + ')');
    await p.shot('migrated-' + fx);
    check(p.errors.length === 0, vpName + ': ' + fx + ' senza errori' + (p.errors.length ? ' — ' + p.errors[0] : ''));
    await p.ctx.close();
  }

  // 8. offline: senza ?dev il service worker mette in cache, poi la pagina si ricarica senza rete
  p = await page(browser, vp, vpName);
  await p.goto(BASE + 'index.html');
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  await p.reload();
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await p.ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector('#loading.off', { timeout: 15000 }).catch(() => {});
  const offOk = await p.evaluate(() => document.querySelector('#loading').classList.contains('off'));
  check(offOk, vpName + ': si ricarica offline');
  await p.shot('offline');
  await p.ctx.close();
  await browser.close();
}

await run('phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await run('desktop', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
server.close();
console.log('\nScreenshot in ' + OUT);
console.log(failures.length ? failures.length + ' controlli falliti' : 'Tutti i controlli superati');
process.exit(failures.length ? 1 : 0);
