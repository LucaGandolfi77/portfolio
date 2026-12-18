/**
 * Scarlius e2e smoke test. Serves the game folder, drives Phaser in headless
 * Chrome over CDP on a 390x844 mobile viewport (Phaser uses the Canvas renderer
 * in headless) and checks:
 *   intro dialogue + tap-to-reveal, IT -> EN switch (metadata + transcript),
 *   the new Duomo plaque hotspot, wrong/right answers through all 5 riddles of
 *   L'Enigma del Duomo, reward item + badge + save, replay + close, Thomas
 *   dialogue, persistence after reload, touch/accessibility contract and zero
 *   console errors. Screenshots go to screenshots/qa-*.png.
 *
 * Usage: node games/scarlius/scripts/smoke-e2e.mjs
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
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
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
const profile = path.join(os.tmpdir(), 'scarlius-e2e-' + Math.random().toString(36).slice(2, 8));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
  '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--mute-audio', `--user-data-dir=${profile}`,
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion', '--remote-debugging-port=0', 'about:blank',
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
  const r = await send('Runtime.evaluate', { expression: `(() => { const SC = window.SCARLIUS; return (${expression}); })()`, returnByValue: true, awaitPromise: true });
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
const tap = async (gx, gy, ms = 180) => {
  const pt = await evaluate(`(() => { const c = document.querySelector('#game canvas'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + (${gx} / 720) * r.width, y: r.top + (${gy} / 1280) * r.height }; })()`);
  if (!pt) return false;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  await sleep(45);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  await sleep(ms);
  return true;
};
const finishDialogue = async (maxSteps = 5) => {
  for (let step = 0; step < maxSteps; step++) {
    if (!(await evaluate(`!!SC.game && SC.game.scene.isActive('Dialogue')`))) return true;
    // Tap the dimmer to reveal the typewriter text instantly, then pick the last option.
    await tap(360, 180, 180);
    await waitFor(`!SC.game.scene.isActive('Dialogue') || SC.game.scene.keys.Dialogue.choicesShown === true`, 2500);
    if (!(await evaluate(`SC.game.scene.isActive('Dialogue')`))) return true;
    const opt = await evaluate(`(() => { const d = SC.game.scene.keys.Dialogue; const list = d.panel.list.filter(o => o.type === 'Container' && o.input); const c = list[list.length - 1]; return c ? { x: c.x + 310, y: c.y + 32 } : null; })()`);
    if (!opt) return false;
    await tap(opt.x, opt.y, 120);
    if (await waitFor(`!SC.game.scene.isActive('Dialogue')`, 1500)) return true;
  }
  return !(await evaluate(`SC.game.scene.isActive('Dialogue')`));
};

await send('Runtime.enable');
await send('Page.enable');
// Headless Chrome renders Phaser's WebGL very slowly with SwiftShader: force Canvas 2D.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const orig = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...args) { if (/webgl/i.test(String(type))) return null; return orig.call(this, type, ...args); }; })();` });
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch { /* older Chrome */ }
try { await send('Page.bringToFront'); } catch { /* noop */ }
await send('Page.navigate', { url: URL_BASE });
check('Phaser boots into the Room', await waitFor(`!!window.SCARLIUS && !!SC.game && SC.assetsReady === true`, 30000));
await sleep(300);
check('canvas fits the phone viewport without overflow', await evaluate(`(() => { const r = document.querySelector('#game canvas').getBoundingClientRect(); return r.width <= innerWidth + 1 && r.height <= innerHeight + 1 && r.left >= -1 && r.top >= -1 && document.documentElement.scrollWidth <= innerWidth + 1; })()`));
check('page starts in Italian with accessible hooks', await evaluate(`document.documentElement.lang === 'it' && document.title.includes('La Notte di Fidenza') && document.querySelector('h1.sr-only').textContent.includes('La Notte di Fidenza') && document.getElementById('scarlius-transcript').getAttribute('aria-live') === 'polite'`));

// First-run intro dialogue (two nodes): open, tap-to-reveal, pick option, finish
check('intro dialogue opens on first boot', await waitFor(`SC.game.scene.isActive('Dialogue')`, 12000));
await sleep(200);
await tap(360, 180, 200);
check('tap-to-reveal finishes the typewriter and shows options', await waitFor(`SC.game.scene.keys.Dialogue.choicesShown === true`, 2500));
const introOpt = await evaluate(`(() => { const d = SC.game.scene.keys.Dialogue; const c = d.panel.list.find(o => o.type === 'Container' && o.input); return c ? { x: c.x + 310, y: c.y + 32 } : null; })()`);
check('intro dialogue exposes an option button', !!introOpt, JSON.stringify(introOpt));
check('intro dialogue chain closes and Room resumes', await finishDialogue(4) && await waitFor(`!SC.game.scene.isActive('Dialogue') && SC.game.scene.isActive('Room') && !SC.game.scene.isPaused('Room')`, 3000));
check('first flags are stored and Room announces the objective', await evaluate(`SC.S.first === false && SC.S.room === 'sala' && /Sala Principale|Raccogli 5 bicchieri/.test(document.getElementById('scarlius-transcript').textContent)`));

// Language toggle (canvas button at 52,92)
await tap(52, 92, 300);
check('language button switches the game to English', await evaluate(`SC.lang === 'en' && document.documentElement.lang === 'en' && JSON.parse(localStorage.getItem('scarlius_freebeer_v2')).lang === 'en'`));
check('metadata, title and transcript follow the language', await evaluate(`document.title.includes('Night of Fidenza') && document.querySelector('h1.sr-only').textContent.includes('Night of Fidenza') && /point-and-click/i.test(document.querySelector('meta[name=description]').content) && /Main Room|Collect 5 glasses|Explore/.test(document.getElementById('scarlius-transcript').textContent)`));
check('canvas keeps a localized aria-label', await evaluate(`(document.querySelector('#game canvas').getAttribute('aria-label') || '').includes('point-and-click')`));

// Open L'Enigma del Duomo from the Sala plaque (566,252)
await tap(566, 252, 550);
check('Duomo plaque opens the Riddles scene and pauses Room', await waitFor(`SC.game.scene.isActive('Riddles') && SC.game.scene.isPaused('Room')`, 4000));
check('Riddles starts at riddle 1 of 5 with English text', await evaluate(`(() => { const r = SC.game.scene.keys.Riddles; return !!r && r.idx === 0 && r.total === 5 && SC.RIDDLES.length === 5 && /Duomo Riddle/i.test(r.title.text) && /Riddle 1/.test(r.progress.text) && /Fidenza/.test(document.getElementById('scarlius-transcript').textContent); })()`));
await sleep(250);
await shot('qa-riddles-en.png');

// Wrong answer on riddle 1 gives a hint without locking
const wrongIdx = await evaluate(`(SC.RIDDLES[0].correct + 1) % 3`);
await tap(360, 664 + wrongIdx * 114, 260);
check('wrong answer shows a hint and keeps the riddle open', await evaluate(`(() => { const r = SC.game.scene.keys.Riddles; return r.locked === false && r.idx === 0 && /Try again/.test(r.feedback.text) && /Try again/.test(document.getElementById('scarlius-transcript').textContent); })()`));
await sleep(420);

// Solve all five riddles
let allSolved = true;
for (let idx = 0; idx < 5; idx++) {
  await waitFor(`!!SC.game.scene.keys.Riddles && SC.game.scene.keys.Riddles.idx === ${idx}`, 2500);
  const correct = await evaluate(`SC.RIDDLES[${idx}].correct`);
  await tap(360, 664 + correct * 114, 340);
  const state = await evaluate(`(() => { const r = SC.game.scene.keys.Riddles; const s = JSON.parse(localStorage.getItem('scarlius_freebeer_v2') || '{}'); return { locked: r.locked, next: !!r.nextBtn, saved: s.riddles, done: s.riddlesDone === true, fb: r.feedback.text }; })()`);
  const ok = state.locked && state.next && state.saved === idx + 1 && state.fb.length > 10 && (idx < 4 || state.done);
  if (!ok) allSolved = false;
  if (idx === 0) await shot('qa-riddle-correct.png');
  await tap(360, 1018, 360);
}
check('all five riddles accept the right answers and save progress', allSolved);
check('finishing returns to Room, unlocks Duomo Badge and announces it', await waitFor(`!SC.game.scene.isActive('Riddles') && SC.game.scene.isActive('Room') && !SC.game.scene.isPaused('Room')`, 5000));
await sleep(250);
check('reward state, inventory badge and transcript', await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('scarlius_freebeer_v2')); const r = SC.game.scene.keys.Room; const items = r.invItems().map(i => i.key); return s.riddlesDone === true && s.riddles === 5 && items.includes('duomo') && r.invBadge.text === '2' && /Riddle solved/i.test(document.getElementById('scarlius-transcript').textContent); })()`));

// Inventory sheet with the reward
await tap(360, 1220, 300);
check('inventory opens and lists the Duomo Badge', await evaluate(`SC.game.scene.keys.Room.invOpen === true`));
await shot('qa-inventory-en.png');
await tap(360, 1220, 250);
check('inventory closes', await evaluate(`SC.game.scene.keys.Room.invOpen === false`));
await shot('qa-room-en.png');

// Replay and close via the corner close button
await tap(566, 252, 500);
check('plaque replays the riddle from riddle 1', await waitFor(`SC.game.scene.isActive('Riddles') && SC.game.scene.keys.Riddles.idx === 0`, 3500));
await tap(54, 62, 450);
check('close button leaves the riddle and resumes Room', await waitFor(`!SC.game.scene.isActive('Riddles') && SC.game.scene.isActive('Room') && !SC.game.scene.isPaused('Room')`, 3500));

// Thomas dialogue (tap zone 540,880)
check('Room stays in the Sala after closing the Riddles', await evaluate(`SC.S.room === 'sala'`));
await tap(540, 880, 300);
check('Thomas opens a dialogue', await waitFor(`SC.game.scene.isActive('Dialogue')`, 3000));
await sleep(200);
await tap(360, 180, 220);
check('tap-to-reveal shows Thomas options', await waitFor(`SC.game.scene.keys.Dialogue.choicesShown === true`, 3000));
check('dialogue transcript includes English options label', await evaluate(`/Options:/.test(document.getElementById('scarlius-transcript').textContent) && /Thomas/.test(document.getElementById('scarlius-transcript').textContent)`));
check('closing Thomas dialogue resumes Room', await finishDialogue(5) && await waitFor(`!SC.game.scene.isActive('Dialogue') && SC.game.scene.isActive('Room') && !SC.game.scene.isPaused('Room')`, 4000));

// Reload: save language + riddle state, no intro dialog, solved plaque label
await send('Page.reload', { ignoreCache: true });
check('reload boots into Room with persisted English save', await waitFor(`!!window.SCARLIUS && SC.assetsReady === true && SC.game.scene.isActive('Room') && !SC.game.scene.isPaused('Room') && SC.S.riddlesDone === true && SC.lang === 'en' && SC.S.first === false`, 30000));
await sleep(900);
check('saved state persists after reload without the intro', await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('scarlius_freebeer_v2')); const r = SC.game.scene.keys.Room; return s.riddlesDone === true && s.riddles === 5 && s.lang === 'en' && !SC.game.scene.isActive('Dialogue') && /solved/i.test(r.plaqueSub.text); })()`));
check('no horizontal overflow and canvas still fits', await evaluate(`(() => { const r = document.querySelector('#game canvas').getBoundingClientRect(); return r.width <= innerWidth + 1 && r.height <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1; })()`));

// Back to Italian
await tap(52, 92, 300);
check('language button switches back to Italian', await evaluate(`SC.lang === 'it' && document.documentElement.lang === 'it' && document.title.includes('La Notte di Fidenza') && JSON.parse(localStorage.getItem('scarlius_freebeer_v2')).lang === 'it'`));

check('no console errors or uncaught exceptions', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${failures.length ? `${failures.length} Scarlius e2e check(s) failed` : 'All Scarlius e2e checks passed'}`);
ws.close();
chrome.kill();
server.close();
await sleep(480);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* Windows lock */ }
process.exit(failures.length ? 1 : 0);
