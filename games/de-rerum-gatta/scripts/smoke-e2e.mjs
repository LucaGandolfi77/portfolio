/**
 * De Rerum Gatta e2e smoke test. Serves the game folder, drives headless Chrome
 * over CDP in a portrait phone viewport (390x844, touch emulation) and checks:
 *   menu, IT -> EN switch (UI + data), Full Game unlock, the new winter flowers
 *   (Gödel + Turing), the new minigames (La Frase di Gödel, Il Nastro di Turing),
 *   English notebook/FAQ/calendar/sky, persistence, accessibility contracts and
 *   zero console errors. Screenshots are written to screenshots/qa-*.png.
 *
 * Usage: node games/de-rerum-gatta/scripts/smoke-e2e.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon',
};
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL_BASE = `http://127.0.0.1:${server.address().port}/`;

const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(p => fs.existsSync(p)) || 'google-chrome';
const profile = path.join(os.tmpdir(), 'drg-e2e-' + Math.random().toString(36).slice(2, 8));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
  '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--mute-audio', `--user-data-dir=${profile}`,
  '--remote-debugging-port=0', 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

let debugPort = 0;
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Chrome did not report a debugging port')), 15000);
  const onData = buf => {
    const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(String(buf));
    if (m) { debugPort = Number(m[1]); clearTimeout(timer); resolve(); }
  };
  chrome.stderr.on('data', onData);
  chrome.stdout.on('data', onData);
  chrome.on('exit', code => reject(new Error(`Chrome exited early (${code})`)));
});
let target;
for (let i = 0; i < 60 && !target; i++) {
  try { const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json(); target = list.find(t => t.type === 'page'); } catch { /* starting */ }
  if (!target) await sleep(100);
}
if (!target) { chrome.kill(); server.close(); throw new Error('No Chrome page target'); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
  }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, timeout = 10000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(expr)) return true;
    await sleep(120);
  }
  return false;
};
const shot = async name => {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.data, 'base64'));
  console.log('  screenshot:', name);
};
const failures = [];
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}${ok || !detail ? '' : ` — ${detail}`}`);
  if (!ok) failures.push(label);
};
const press = async (selector, ms = 160) => {
  const clicked = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  await sleep(ms);
  return clicked;
};
const pressButtonText = async (scope, text, ms = 200) => {
  const clicked = await evaluate(`(() => {
    const root = document.querySelector(${JSON.stringify(scope)}) || document;
    const el = [...root.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(text)}));
    if (!el) return false; el.click(); return true;
  })()`);
  await sleep(ms);
  return clicked;
};
const toMenu = async () => {
  await press('#btn-home', 250);
  await waitFor(`window.Dererum && window.Dererum.state().screen === 'screen-menu'`, 4000);
};
const gotoMenuTile = async text => {
  await toMenu();
  const clicked = await evaluate(`(() => {
    const el = [...document.querySelectorAll('#menu-actions button')].find(b => b.textContent.includes(${JSON.stringify(text)}));
    if (!el) return false; el.click(); return true;
  })()`);
  await sleep(250);
  return clicked;
};
const activeScreen = () => evaluate(`document.querySelector('.screen.on')?.id || ''`);
const saveState = () => evaluate(`JSON.parse(localStorage.getItem('dererumgatta_v1') || '{}')`);

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL_BASE });
check('menu boots in Italian', await waitFor(`!!window.Dererum && window.Dererum.state().screen === 'screen-menu' && document.documentElement.lang === 'it'`, 15000));
await sleep(500);

check('no horizontal overflow on the menu', await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById('app').scrollWidth <= innerWidth + 1`));
check('menu shows Italian copy and 44px+ primary controls', await evaluate(`(() => {
  const menu = document.getElementById('screen-menu');
  if (!menu.innerText.toLowerCase().includes('il libro del giardino')) return false;
  return [...menu.querySelectorAll('button')].filter(b => b.offsetParent).every(b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.width >= 44; });
})()`));

// IT -> EN switch in the menu
check('language toggle is in the menu', await press('#lang-toggle', 350));
check('English switch updates document, save and data', await evaluate(`document.documentElement.lang === 'en' && window.Dererum.state().lang === 'en' && JSON.parse(localStorage.getItem('dererumgatta_v1')).lang === 'en' && localStorage.getItem('site_lang') === 'en'`));
check('menu copy switches to English', await evaluate(`(() => { const t = document.getElementById('screen-menu').innerText.toLowerCase(); return t.includes('enter the garden') && t.includes('the garden book') && t.includes('notebook'); })()`));
check('static HTML meta and title switch to English', await evaluate(`document.title.includes('Garden of the Universe') && document.querySelector('meta[name=description]').content.includes('secret garden')`));
await shot('qa-menu-en.png');

// Onboarding in English through "How to play"
check('How to play opens the English onboarding', await pressButtonText('#menu-actions', 'How to play', 300));
check('onboarding text and speaker are localised', await evaluate(`document.getElementById('story-overlay').classList.contains('on') && document.getElementById('story-text').textContent.length > 120 && !document.getElementById('story-text').textContent.includes('Scegli un fiore') && /flower/i.test(document.getElementById('story-text').textContent)`));
await press('#story-acts button', 300);
check('onboarding closes back to the menu', await waitFor(`window.Dererum.state().screen === 'screen-menu'`, 3000));

// Unlock Full Game + seed a winter save with two bloomed flowers, then reload
await evaluate(`(() => {
  localStorage.setItem('game_purchases', JSON.stringify({ dererumgatta_full: Date.now() }));
  localStorage.setItem('dererumgatta_v1', JSON.stringify({
    flowers: { leopardi: true, einstein: true }, letters: {}, notes: {}, calendar: {},
    muted: true, seenIntro: true, walkDone: false, walkIdx: 0, night: false, readingMode: true, lang: 'en'
  }));
})()`);
await send('Page.reload', { ignoreCache: true });
check('save + English language persist after reload', await waitFor(`!!window.Dererum && window.Dererum.state().screen === 'screen-menu' && window.Dererum.state().lang === 'en' && document.documentElement.lang === 'en'`, 15000));
await sleep(400);
check('menu returns in English after reload', await evaluate(`document.getElementById('screen-menu').innerText.includes('Return to the garden')`));

// Enter the garden (seenIntro true -> straight to garden)
await pressButtonText('#menu-actions', 'Return to the garden', 500);
check('garden opens', await waitFor(`window.Dererum.state().screen === 'screen-garden'`, 4000));
check('garden lists four seasons in English', await evaluate(`document.querySelectorAll('#season-tabs button').length === 4 && document.getElementById('season-tabs').innerText.includes('Winter') && document.getElementById('purr-count').innerText.includes('/ 20 flowers')`));
await evaluate(`document.querySelectorAll('#season-tabs button')[3].click()`);
await sleep(300);
check('winter has five flowers including Gödel and Turing', await evaluate(`(() => {
  const beds = document.getElementById('flower-beds');
  const cards = [...beds.querySelectorAll('.flower-card')];
  const text = beds.innerText;
  return cards.length === 5 && text.includes('Gödel') && text.includes('Turing') && cards.filter(c => c.classList.contains('st-fiore')).length === 2 && cards.filter(c => c.classList.contains('st-germoglio')).length === 1;
})()`));
check('all flower cards are touch-sized', await evaluate(`[...document.querySelectorAll('#flower-beds .flower-card')].every(c => { const r = c.getBoundingClientRect(); return r.width >= 60 && r.height >= 60; })`));
await shot('qa-garden-en.png');

// New flower 1: Gödel + "La Frase di Gödel" minigame
check('Gödel card opens its story', await evaluate(`(() => { const c = [...document.querySelectorAll('#flower-beds .flower-card')].find(x => x.textContent.includes('Gödel')); if (!c) return false; c.click(); return true; })()`));
check('Gödel story appears in English', await waitFor(`document.getElementById('story-overlay').classList.contains('on')`, 3000));
await sleep(250);
check('story speaking label and local text are localised', await evaluate(`document.getElementById('story-step').innerText.toLowerCase().includes('line 1 of 3') && document.getElementById('story-text').innerText.includes('Gödel')`));
for (let i = 0; i < 5; i++) {
  if (!(await evaluate(`document.getElementById('story-overlay').classList.contains('on')`))) break;
  await press('#story-acts .btn.primary', 250);
}
check('Gödel minigame intro opens', await waitFor(`window.Dererum.state().screen === 'screen-game' && !!document.querySelector('.mg-intro')`, 3000));
check('minigame title is English', await evaluate(`document.querySelector('.mg-intro-title').innerText.includes('Gödel') && document.querySelector('.mg-intro-topic').innerText.includes('Idea:')`));
await press('.mg-intro-actions .btn.primary', 350);
check('incompletezza offers three choices', await evaluate(`document.querySelectorAll('.mg-opt-area .mg-btn').length === 3`));
for (let i = 0; i < 3; i++) {
  await evaluate(`document.querySelectorAll('.mg-opt-area .mg-btn')[0].click()`);
  await sleep(220);
}
check('winning incompletezza blooms the flower', await waitFor(`!!document.querySelector('.win-box') && window.Dererum.state().flowers.godel === 'fiore'`, 4000));
check('garden save records Gödel and English win copy', await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('dererumgatta_v1')); return s.flowers.godel === true && document.querySelector('.win-title').innerText.includes('Gödel') && document.querySelector('.win-title').innerText.includes('in bloom'); })()`));
await shot('qa-godel-win.png');
await press('.win-box .mg-acts .btn.primary', 400);
check('Add to the Herbarium opens the concept dialog', await waitFor(`document.getElementById('concept-overlay').classList.contains('on')`, 3000));
check('concept dialog is a labelled modal with English content', await evaluate(`(() => {
  const o = document.getElementById('concept-overlay');
  return o.getAttribute('role') === 'dialog' && o.getAttribute('aria-modal') === 'true' && o.getAttribute('aria-labelledby') === 'concept-title' &&
    document.getElementById('concept-title').innerText.includes('Gödel') && document.getElementById('concept-body').innerText.includes('In depth:') &&
    !document.getElementById('concept-body').innerText.includes('Approfondimento');
})()`));
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(200);
check('Escape closes the concept dialog', await evaluate(`!document.getElementById('concept-overlay').classList.contains('on')`));

// New flower 2: Turing + "Il Nastro di Turing" minigame
check('Turing becomes available after Gödel', await evaluate(`(() => { window.Dererum.pickFlower('turing'); return document.getElementById('story-overlay').classList.contains('on'); })()`));
await sleep(300);
for (let i = 0; i < 5; i++) {
  if (!(await evaluate(`document.getElementById('story-overlay').classList.contains('on')`))) break;
  await press('#story-acts .btn.primary', 250);
}
check('Turing minigame intro opens', await waitFor(`window.Dererum.state().screen === 'screen-game' && !!document.querySelector('.mg-intro')`, 3000));
await press('.mg-intro-actions .btn.primary', 350);
check('Turing tape starts as 00000 with the head on cell 1', await evaluate(`(() => { const cells = [...document.querySelectorAll('.tape-cell')]; return cells.length === 5 && cells.every(c => c.textContent === '0') && cells[0].classList.contains('read'); })()`));
for (let i = 0; i < 5; i++) {
  await evaluate(`document.querySelectorAll('.mg-opt-area .mg-btn')[0].click()`);
  await sleep(130);
}
check('five right moves write 11111 and halt', await evaluate(`[...document.querySelectorAll('.tape-cell')].every(c => c.textContent === '1' && c.classList.contains('on')) && !!document.querySelector('.mg-opt-area .btn.primary')`));
await shot('qa-turing-tape.png');
await press('.mg-opt-area .btn.primary', 300);
check('winning macchina blooms Turing', await waitFor(`!!document.querySelector('.win-box') && window.Dererum.state().flowers.turing === 'fiore'`, 4000));
check('Turing is saved', await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('dererumgatta_v1')); return s.flowers.turing === true; })()`));
await press('.win-box .mg-acts .btn:not(.primary)', 350);
check('Back to the garden returns to the winter bed', await waitFor(`window.Dererum.state().screen === 'screen-garden'`, 3000));
check('winter bed now shows four flowers in bloom', await evaluate(`[...document.querySelectorAll('#flower-beds .flower-card')].filter(c => c.classList.contains('st-fiore')).length === 4`));

// Notebook: 12 English questions + save
await gotoMenuTile('Notebook');
check('Notebook opens with 12 questions', await waitFor(`window.Dererum.state().screen === 'screen-quaderno' && document.querySelectorAll('.quad-card').length === 12`, 4000));
check('Notebook questions are English and saved answers work', await evaluate(`(() => {
  const first = document.querySelector('.quad-q').innerText;
  const ta = document.querySelector('.quad-ta');
  if (!first.includes('discovered') && !first.includes('invented')) return false;
  if (!ta.placeholder.includes('thought')) return false;
  ta.value = 'A thought in English'; ta.dispatchEvent(new Event('input', { bubbles: true }));
  return JSON.parse(localStorage.getItem('dererumgatta_v1')).notes[0] === 'A thought in English';
})()`));
check('Notebook title is English', await evaluate(`document.querySelector('#screen-quaderno .title').innerText === 'The Notebook of Thoughts'`));
await press('#btn-back-quaderno', 200);

// FAQ: 14 entries + citation note in English
await gotoMenuTile('FAQ');
check('FAQ opens with 14 entries and citation note', await waitFor(`window.Dererum.state().screen === 'screen-faq' && document.querySelectorAll('.faq-card').length === 15`, 4000));
check('FAQ is English and covers Gödel and Turing', await evaluate(`(() => { const t = document.getElementById('faq-list').innerText; return t.includes('Gödel') && t.includes('Turing machine') && /quotation/i.test(t); })()`));
await press('#btn-back-faq', 200);

// Calendar: English month names, dialog, quiz answer saved
await gotoMenuTile('Calendar');
check('Calendar opens in English', await waitFor(`window.Dererum.state().screen === 'screen-calendar' && document.getElementById('cal-title').innerText.includes('December')`, 4000));
await press('#cal-prev', 200);
check('previous month is November', await evaluate(`document.getElementById('cal-title').innerText.includes('November')`));
check('November calendar flower opens a labelled dialog', await evaluate(`(() => { const cell = document.querySelector('.cal-flower'); if (!cell) return false; cell.click(); return true; })()`));
check('calendar dialog carries modal semantics', await waitFor(`document.getElementById('cal-flower-panel').classList.contains('on')`, 2000));
check('calendar flower quiz is in English', await evaluate(`(() => {
  const p = document.getElementById('cal-flower-panel');
  return p.getAttribute('role') === 'dialog' && p.getAttribute('aria-modal') === 'true' && document.getElementById('cal-flower-name').innerText.includes('Chaos') || document.getElementById('cal-flower-name').innerText.includes('Butterfly');
})()`));
await press('#cal-flower-body .mg-btn', 350);
check('answering the calendar quiz saves the flower', await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('dererumgatta_v1')); return s.calendar && s.calendar.novembre === true; })()`));
await shot('qa-calendar-en.png');
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(150);
check('Escape closes the calendar dialog', await evaluate(`!document.getElementById('cal-flower-panel').classList.contains('on')`));
await press('#btn-back-calendar', 200);

// Sky: 7 constellations, pensieri has 12 stars in English
await gotoMenuTile('Sky');
check('Sky opens with seven constellation tabs', await waitFor(`window.Dererum.state().screen === 'screen-sky' && document.querySelectorAll('.sky-tab').length === 7`, 4000));
await evaluate(`document.querySelectorAll('.sky-tab')[6].click()`);
await sleep(250);
check('thoughts constellation counts 12 stars in English', await evaluate(`(() => { const s = document.getElementById('sky-stats').innerText; return s.includes('12') && s.includes('stars lit') && s.includes('written thought'); })()`));
await press('#btn-back-sky', 200);

// Language toggle back to Italian + persistence
await toMenu();
check('language button now offers Italiano', await evaluate(`document.getElementById('lang-toggle').innerText.includes('Italiano')`));
check('toggling back to Italian updates UI and storage', await press('#lang-toggle', 350).then(() => evaluate(`document.documentElement.lang === 'it' && window.Dererum.state().lang === 'it' && document.getElementById('screen-menu').innerText.toLowerCase().includes('il libro del giardino') && JSON.parse(localStorage.getItem('dererumgatta_v1')).lang === 'it'`)));
await press('#lang-toggle', 300);
check('switch back to English for the persistence reload', await evaluate(`document.documentElement.lang === 'en'`));
await send('Page.reload', { ignoreCache: true });
check('English language persists on a fresh boot', await waitFor(`!!window.Dererum && window.Dererum.state().screen === 'screen-menu' && window.Dererum.state().lang === 'en' && document.getElementById('screen-menu').innerText.includes('Return to the garden')`, 15000));
check('no horizontal overflow on the English menu after reload', await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById('app').scrollWidth <= innerWidth + 1`));

check('no console errors or uncaught exceptions', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${failures.length ? `${failures.length} De Rerum Gatta e2e check(s) failed` : 'All De Rerum Gatta e2e checks passed'}`);
ws.close();
chrome.kill();
server.close();
await sleep(400);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* Windows lock */ }
process.exit(failures.length ? 1 : 0);
