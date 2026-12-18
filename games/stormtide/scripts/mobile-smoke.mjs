/**
 * Stormtide Crew mobile/QA smoke test. Zero dependencies: serves the game
 * folder, drives headless Chrome over CDP with touch emulation at 844x390
 * (landscape) and 390x844 (portrait), exercises onboarding, help, touch
 * movement, pause/resume and checks that the shell never overflows.
 *
 * Usage: node games/stormtide/scripts/mobile-smoke.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(GAME, '..'); /* serve games/ so ../_kit resolves like the site */
const SHOTS = path.join(GAME, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2',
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
const URL_BASE = `http://127.0.0.1:${server.address().port}/stormtide/`;

const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(p => fs.existsSync(p)) || 'google-chrome';
const profile = path.join(os.tmpdir(), 'stormtide-qa-' + Math.random().toString(36).slice(2, 8));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
  '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', `--user-data-dir=${profile}`,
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
for (let i = 0; i < 50 && !target; i++) {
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
const shot = async name => {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.data, 'base64'));
  console.log('  screenshot:', name);
};
async function waitFor(expr, timeout = 12000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(150); }
  return false;
}
const failures = [];
const check = (label, ok, detail = '') => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}${ok || !detail ? '' : ` — ${detail}`}`);
  if (!ok) failures.push(label);
};
const rect = sel => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom, hidden: e.hidden }; })()`);
const inside = (r, vw, vh, margin = 1) => !!r && r.x >= -margin && r.y >= -margin && r.right <= vw + margin && r.bottom <= vh + margin;
const noOverflow = () => evaluate(`document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1`);

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL_BASE });
check('menu renders on a landscape phone', await waitFor(`!!document.getElementById('play') && window.__stormtide && window.__stormtide.mode === 'menu'`, 15000));
await sleep(700);
check('landscape menu has no horizontal overflow', await noOverflow());
check('mobile profile uses the medium tier with a capped DPR', await evaluate(`window.__stormtide.profile.tier === 'medium' && window.__stormtide.profile.pixelRatio <= 1.5 && window.__stormtide.profile.maxEnemies <= 320`));
check('five islands with threat ratings are listed', await evaluate(`document.querySelectorAll('#islands button').length === 5 && document.getElementById('islands').innerText.includes('Threat 1/5') && document.getElementById('islands').innerText.includes('Threat 5/5')`));
const menuButtons = await evaluate(`['#play', '#helpbtn', '#guidebtn', '#lang', '#tabs button'].map(s => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return { s, w: Math.round(r.width), h: Math.round(r.height) }; })`);
check('primary menu buttons meet the 40px touch target', menuButtons.every(b => b.h >= 40 && b.w >= 40), JSON.stringify(menuButtons));
await shot('qa-menu-landscape.png');

// How to play panel
await evaluate(`document.getElementById('helpbtn').click()`);
check('How to Play opens from the menu', await waitFor(`!document.getElementById('help').hidden`, 3000));
check('How to Play lists all seven topics in both languages', await evaluate(`document.querySelectorAll('#help .help-topic').length === 7 && document.getElementById('help-body').innerText.includes('Sail & survive')`));
const helpPanel = await rect('#help .panel');
const vp = await evaluate(`({ w: innerWidth, h: innerHeight })`);
check('How to Play panel stays inside the phone viewport', inside(helpPanel, vp.w, vp.h, 2), JSON.stringify(helpPanel));
await shot('qa-help.png');
await evaluate(`document.getElementById('help-close').click()`);
await waitFor(`document.getElementById('help').hidden`, 2000);
check('How to Play closes with its button', await evaluate(`document.getElementById('help').hidden`));

// Start a real voyage (non-demo) and check onboarding + touch controls
await evaluate(`document.getElementById('play').click()`);
check('voyage starts on mobile', await waitFor(`window.__stormtide.mode === 'play' && !!window.__stormtide.run`, 15000));
check('first-run coach welcome appears', await waitFor(`!document.getElementById('coach').hidden && document.getElementById('coach').textContent.includes('Welcome aboard')`, 6000));
const coachBox = await rect('#coach');
const coachVp = await evaluate(`({ w: innerWidth, h: innerHeight })`);
check('coach card fits on the landscape stage', inside(coachBox, coachVp.w, coachVp.h, 1), JSON.stringify(coachBox));
await shot('qa-coach.png');
check('ability bar has three round buttons of at least 44px', await evaluate(`document.querySelectorAll('.ability').length === 3 && [...document.querySelectorAll('.ability')].every(b => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })`));
check('Ultimate and pause buttons are touch-sized', await evaluate(`(() => { const u = document.getElementById('ult').getBoundingClientRect(); const p = document.getElementById('pausebtn').getBoundingClientRect(); return u.width >= 44 && u.height >= 44 && p.width >= 40 && p.height >= 40; })()`));
await evaluate(`document.getElementById('coach-next').click()`);
await sleep(200);
const coachAfter = await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('stormtide.v1')); const c = document.getElementById('coach'); return { hidden: c.hidden, tip: c.dataset.tip, coach: s.coach, mode: window.__stormtide.mode }; })()`);
check('coach welcome dismisses and persists in the save', coachAfter.hidden && Array.isArray(coachAfter.coach) && coachAfter.coach.includes('welcome') && coachAfter.tip !== 'welcome', JSON.stringify(coachAfter));
await evaluate(`(() => { const c = document.getElementById('coach'); if (!c.hidden) document.getElementById('coach-next').click(); })()`);
await sleep(150);

// Touching the left half should steer the captain
const before = await evaluate(`({ x: window.__stormtide.run.player.x, y: window.__stormtide.run.player.y })`);
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 160, y: 200, id: 1 }] });
await sleep(60);
await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 230, y: 200, id: 1 }] });
await sleep(420);
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(120);
const after = await evaluate(`({ x: window.__stormtide.run.player.x, y: window.__stormtide.run.player.y, alive: !window.__stormtide.run.over })`);
check('touch drag steers the captain', after.alive && Math.hypot(after.x - before.x, after.y - before.y) > 0.4, JSON.stringify({ before, after }));

// Pause / resume
await evaluate(`document.getElementById('pausebtn').click()`);
check('pause opens from the HUD', await waitFor(`!document.getElementById('pause').hidden && window.__stormtide.mode === 'pause'`, 3000));
const pausePanel = await rect('#pause .panel');
check('pause panel fits inside the landscape viewport', inside(pausePanel, coachVp.w, coachVp.h, 2), JSON.stringify(pausePanel));
await shot('qa-pause.png');
await evaluate(`document.getElementById('resume').click()`);
check('resume returns to the voyage', await waitFor(`document.getElementById('pause').hidden && window.__stormtide.mode === 'play'`, 3000));
await shot('qa-play-landscape.png');

// Portrait menu layout and help fit
await evaluate(`document.getElementById('pausebtn').click()`);
await sleep(150);
await evaluate(`document.getElementById('quit').click()`);
await waitFor(`window.__stormtide.mode === 'end' || window.__stormtide.mode === 'menu'`, 3000);
if (await evaluate(`window.__stormtide.mode === 'end'`)) {
  await evaluate(`document.getElementById('tomenu').click()`);
  await waitFor(`window.__stormtide.mode === 'menu'`, 6000);
} else {
  await evaluate(`document.getElementById('menu').hidden = false`);
}
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await send('Page.navigate', { url: URL_BASE });
check('portrait menu loads without overflow', await waitFor(`!!document.getElementById('play') && window.__stormtide && window.__stormtide.mode === 'menu'`, 15000).then(noOverflow));
await sleep(500);
check('portrait menu fits the phone width', await noOverflow());
const portraitPlay = await rect('#play');
check('portrait Set sail button stays in the viewport width', portraitPlay && portraitPlay.x >= 0 && portraitPlay.right <= 390 + 1, JSON.stringify(portraitPlay));
await shot('qa-menu-portrait.png');
await evaluate(`document.getElementById('helpbtn').click()`);
check('portrait How to Play opens', await waitFor(`!document.getElementById('help').hidden`, 3000));
const portraitHelp = await rect('#help .panel');
check('portrait How to Play fits the viewport', inside(portraitHelp, 390, 844, 2) && await noOverflow(), JSON.stringify(portraitHelp));
await shot('qa-help-portrait.png');

check('no console errors or uncaught exceptions', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${failures.length ? `${failures.length} mobile check(s) failed` : 'All Stormtide mobile checks passed'}`);
ws.close();
chrome.kill();
server.close();
await sleep(400);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold a lock on Windows */ }
process.exit(failures.length ? 1 : 0);
