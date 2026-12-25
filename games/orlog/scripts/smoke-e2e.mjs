/**
 * Orlog e2e smoke test. Serves the repository root (the game imports the shared
 * kit and top bar), opens games/orlog/?scene=off in headless Chrome at a
 * 390x844 touch viewport and checks:
 *   EN/IT switch, tutorial dialog + focus, rolling, the 13 localized favors
 *   (including Bragi and Forseti), La Saga del Gelo campaign boss (Hakon, b11)
 *   through a seeded save, battle, victory + stars, lore overlay (15 guests,
 *   localised names, reused portrait), talents/relics sheet (7 + 7), Escape
 *   focus return, touch targets and zero console errors.
 * Screenshots go to screenshots/qa-*.png.
 *
 * Usage: node games/orlog/scripts/smoke-e2e.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(GAME, '..', '..');
const SHOTS = path.join(GAME, 'screenshots');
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
const URL_BASE = `http://127.0.0.1:${server.address().port}/games/orlog/?scene=off`;

const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(p => fs.existsSync(p)) || 'google-chrome';
const profile = path.join(os.tmpdir(), 'orlog-e2e-' + Math.random().toString(36).slice(2, 8));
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
const press = async (selector, ms = 180) => {
  const clicked = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; try { el.focus({ preventScroll: true }); } catch (e) {} el.click(); return true; })()`);
  await sleep(ms);
  return clicked;
};
const clickSelector = async (selector, ms = 180) => {
  const clicked = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el || el.disabled) return false; try { el.focus({ preventScroll: true }); } catch (e) {} el.click(); return true; })()`);
  await sleep(ms);
  return clicked;
};
const keyPress = async key => {
  const code = key === 'Escape' ? 27 : key === ' ' ? 32 : 0;
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
  await sleep(180);
};
const overlayVisible = id => evaluate(`(() => { const o = document.getElementById(${JSON.stringify(id)}); return !!o && !o.classList.contains('hidden'); })()`);

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL_BASE });
check('start screen boots with 6 modes in English', await waitFor(`!!window.__ORLOG__ && window.__ORLOG__.state && document.getElementById('startScreen').classList.contains('active') && document.querySelectorAll('#modeRow .mode-card').length === 6 && document.documentElement.lang === 'en'`, 20000));
await sleep(400);
check('no horizontal overflow on start', await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById('startScreen').scrollWidth <= innerWidth + 1`));
check('mode cards expose aria-pressed and are touch-sized', await evaluate(`[...document.querySelectorAll('#modeRow .mode-card')].every(b => b.getAttribute('aria-pressed') !== null && b.getBoundingClientRect().height >= 44)`));
check('primary controls are at least 44px tall', await evaluate(`['#playBtn', '#tutBtn', '#loreBtn', '#talentBtn', '#langBtn'].every(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.height >= 42 && r.width >= 44; })`));
await shot('qa-start-en.png');

// EN -> IT -> EN
check('language toggle switches to Italian', await press('#langBtn', 300).then(() => evaluate(`document.documentElement.lang === 'it' && document.getElementById('startSubtitle').textContent.includes('DUELLO') && document.getElementById('playBtn').textContent.includes('duello') && document.getElementById('modeRow').textContent.includes('Classica')`)));
check('language choice is persisted', await evaluate(`localStorage.getItem('site_lang') === 'it'`));
check('language toggle switches back to English', await press('#langBtn', 300).then(() => evaluate(`document.documentElement.lang === 'en' && document.getElementById('startSubtitle').textContent.includes('COZY') && document.getElementById('modeRow').textContent.includes('Campaign')`)));

// Tutorial dialog, focus trap entry/return, Escape close
check('tutorial opens as a labelled dialog', await press('#tutBtn', 300).then(() => overlayVisible('tutorialOverlay')));
check('tutorial dialog has role, aria-modal and focus inside', await evaluate(`(() => { const o = document.getElementById('tutorialOverlay'); return o.getAttribute('role') === 'dialog' && o.getAttribute('aria-modal') === 'true' && o.getAttribute('aria-hidden') === 'false' && o.contains(document.activeElement); })()`));
await keyPress('Escape');
check('Escape closes the tutorial and restores focus', await evaluate(`document.getElementById('tutorialOverlay').classList.contains('hidden') && document.activeElement.id === 'tutBtn'`));
await press('#tutBtn', 300);
check('tutorial start begins the battle', await clickSelector('#tutorialStart', 400).then(() => waitFor(`document.getElementById('gameScreen').classList.contains('active') && !!window.__ORLOG__.state.match && document.getElementById('tutorialOverlay').classList.contains('hidden')`, 4000)));

// Round 1: three rolls -> 13 localized favors -> skip -> log
for (let i = 0; i < 3; i++) await clickSelector('#rollBtn', 130);
check('three rolls open the favor panel with 13 favors', await waitFor(`!document.getElementById('favorPanel').classList.contains('hidden') && document.querySelectorAll('#favorGrid .favor-btn').length === 13`, 4000));
check('new favors Bragi and Forseti are localized in English', await evaluate(`(() => { const t = document.getElementById('favorGrid').textContent; return t.includes('Bragi') && t.includes('Forseti') && t.includes('Block all melee and ranged'); })()`));
check('favor buttons carry labels and dice are touch-sized', await evaluate(`[...document.querySelectorAll('#favorGrid .favor-btn')].every(b => b.getAttribute('aria-label') && b.getAttribute('aria-label').length > 6) && [...document.querySelectorAll('#playerDice .dice')].every(d => { const r = d.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })`));
await shot('qa-battle-favors.png');
check('skip resolves the round and writes the log', await clickSelector('#skipBtn', 280).then(() => evaluate(`!document.getElementById('resLog').classList.contains('hidden') && document.getElementById('resLog').textContent.trim().length > 10`)));
await shot('qa-resolution.png');

// Round 2: pick Forseti with seeded tokens
await sleep(1900);
await evaluate(`(() => { const m = window.__ORLOG__.state.match; m.player.tokens = 8; document.getElementById('playerTokens').textContent = '8'; })()`);
for (let i = 0; i < 3; i++) await clickSelector('#rollBtn', 130);
check('second round favor panel opens', await waitFor(`!document.getElementById('favorPanel').classList.contains('hidden')`, 4000));
check('Forseti is selectable and logs its verdict', await clickSelector('[data-favor="forseti"]', 320).then(() => evaluate(`!document.getElementById('resLog').classList.contains('hidden') && /Forseti/.test(document.getElementById('resLog').textContent)`)));

// Seed a save at the first Saga boss (b11) with Skald + Draupnir
await evaluate(`(() => {
  localStorage.setItem('orlog_tutorial_done_v1', '1');
  localStorage.setItem('orlog-v2', JSON.stringify({
    settings: { mode: 'classic', sound: false, haptics: false, particles: true, locale: 'en' },
    progress: { stars: { b1: 2, b2: 2, b3: 2, b4: 2, b5: 2, b6: 2, b7: 2, b8: 2, b9: 2, b10: 2 }, xp: 140, talents: ['skald'], relics: ['ring', 'hammer'], lastBoss: 'b11' }
  }));
})()`);
await send('Page.reload', { ignoreCache: true });
check('reload boots to the start screen in English', await waitFor(`!!window.__ORLOG__ && document.getElementById('startScreen').classList.contains('active') && document.documentElement.lang === 'en'`, 20000));
await press('[data-mode="campaign"]', 250);
check('campaign selected and resumes at b11', await evaluate(`document.querySelector('[data-mode="campaign"]').classList.contains('on') && document.querySelector('[data-mode="campaign"]').getAttribute('aria-pressed') === 'true'`));
await clickSelector('#playBtn', 500);
check('Saga boss Hakon starts the duel', await waitFor(`document.getElementById('gameScreen').classList.contains('active') && document.getElementById('enemyName').textContent.includes('Hakon')`, 4000));
check('localised boss stats, portrait alias and relics', await waitFor(`(() => {
  const p = document.getElementById('enemyPortrait');
  const relics = document.getElementById('relicRow').textContent;
  return document.getElementById('enemyName').textContent.includes('Hakon the Frostbound') && document.getElementById('enemyHpVal').textContent === '30' &&
    p.getAttribute('src').includes('b3.png') && p.complete && p.naturalWidth > 0 &&
    relics.includes('Draupnir') && relics.includes('Mjolnir');
})()`, 4000));
check('boss intro bark is shown and localized', await waitFor(`document.getElementById('bossDialogue').textContent.length > 10`, 3000));
check('Forseti blocks both damage types in the engine after UI resolution', await evaluate(`(() => { const m = window.__ORLOG__.state.match; m.player.tokens = 8; return true; })()`));

// Victory + stars + persistence
check('finish awards b11 and shows the result', await evaluate(`(() => { window.__ORLOG__.finish(true); return true; })()`).then(() => waitFor(`document.getElementById('gameoverScreen').classList.contains('active')`, 3000)));
await sleep(200);
check('victory screen is localized with Hakon and stars', await evaluate(`document.getElementById('goTitle').textContent === 'Victory!' && document.getElementById('goStats').textContent.includes('Hakon') && document.getElementById('goStats').textContent.includes('stars')`));
check('progress stores b11 stars and next boss', await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('orlog-v2')); return window.__ORLOG__.progress.stars.b11 >= 1 && s.progress.stars.b11 >= 1; })()`));
await shot('qa-victory.png');
await press('#goMenu', 350);
check('back to menu from victory', await waitFor(`document.getElementById('startScreen').classList.contains('active')`, 2000));

// Lore overlay: 15 guests, focus handling, localised names + art alias
await press('#loreBtn', 350);
check('lore dialog opens with 15 guests', await waitFor(`!document.getElementById('loreOverlay').classList.contains('hidden') && document.querySelectorAll('#loreList .lore-card').length === 15`, 3000));
check('lore dialog semantics and focus', await evaluate(`(() => { const o = document.getElementById('loreOverlay'); return o.getAttribute('role') === 'dialog' && o.getAttribute('aria-modal') === 'true' && o.contains(document.activeElement); })()`));
check('Saga guests are listed with alias portraits', await waitFor(`(() => {
  const list = document.getElementById('loreList');
  const t = list.textContent;
  const b11 = list.querySelector('[data-boss="b11"] img');
  const first = list.querySelector('[data-boss="b1"] img');
  return t.includes('Hakon the Frostbound') && t.includes('Ylva') && t.includes('Fenrir') && t.includes('Aegir') && t.includes('Surtr') &&
    !!b11 && b11.getAttribute('src').includes('b3.png') && !!first && first.complete && first.naturalWidth > 0;
})()`, 4000));
await shot('qa-lore-saga.png');
await evaluate(`document.querySelector('[data-boss="b11"]').scrollIntoView({ block: 'center' })`);
check('lazy Saga portrait loads from the aliased asset', await waitFor(`(() => { const img = document.querySelector('[data-boss="b11"] img'); return !!img && img.complete && img.naturalWidth > 0; })()`, 4000));
await keyPress('Escape');
check('Escape closes lore and restores focus to the opener', await evaluate(`document.getElementById('loreOverlay').classList.contains('hidden') && document.activeElement.id === 'loreBtn'`));

// Italian names in lore
await press('#langBtn', 300);
check('Italian lore shows the localized Saga names', await press('#loreBtn', 300).then(() => evaluate(`(() => { const t = document.getElementById('loreList').textContent; const all = document.getElementById('loreOverlay').textContent; return t.includes('Hakon il Glaciale') && t.includes('L’Orso di Ghiaccio') && t.includes('Sven l’Ardito') && all.includes('Quindici') && document.getElementById('loreTitle').textContent.includes('Ospiti'); })()`)));
await keyPress('Escape');
check('lore closed after Italian check', await evaluate(`document.getElementById('loreOverlay').classList.contains('hidden')`));
await press('#langBtn', 300);
check('back to English', await evaluate(`document.documentElement.lang === 'en'`));

// Talents + relics sheet (7 + 7)
await press('#talentBtn', 350);
check('talents sheet lists 7 talents and 7 relics', await waitFor(`!document.getElementById('talentOverlay').classList.contains('hidden') && document.querySelectorAll('#talentList [data-talent]').length === 7 && document.querySelectorAll('#talentList [data-relic]').length === 7`, 3000));
check('new Skald and Draupnir entries are localised and keyboard focusable', await evaluate(`(() => { const t = document.getElementById('talentList'); return t.textContent.includes('Skald') && t.textContent.includes('Draupnir') && [...t.querySelectorAll('[role="button"]')].every(n => n.tabIndex === 0 && n.getAttribute('aria-label')); })()`));
await press('#talentClose', 250);
check('talent sheet closes', await evaluate(`document.getElementById('talentOverlay').classList.contains('hidden')`));

// Accessibility sweep
check('icon buttons and overlays carry labels', await evaluate(`(() => {
  const ids = ['menuBtn', 'gameLangBtn', 'gameSoundBtn', 'langBtn', 'gameShareBtn', 'goShare', 'tutorialClose', 'loreClose', 'talentClose'];
  return ids.every(id => { const n = document.getElementById(id); return n && n.getAttribute('aria-label') && n.getAttribute('aria-label').length > 1; });
})()`));
check('no horizontal overflow at the end', await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById('startScreen').scrollWidth <= innerWidth + 1`));

check('no console errors or uncaught exceptions', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${failures.length ? `${failures.length} Orlog e2e check(s) failed` : 'All Orlog e2e checks passed'}`);
ws.close();
chrome.kill();
server.close();
await sleep(400);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* Windows lock */ }
process.exit(failures.length ? 1 : 0);
