/**
 * Headless mobile/PWA smoke test.
 * Covers the landscape game layout, touch movement, multi-enemy battle layout,
 * A/B timing buttons, hold cues, the battle pause button, the Sound Room and
 * a portrait settings layout.
 *
 * Run: node tests/mobile-smoke.mjs [url]
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGET = process.argv[2] || 'http://localhost:5175/';
const PORT = 9900 + Math.floor(Math.random() * 300);
const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].find((p) => existsSync(p)) || 'google-chrome';
const OUT = fileURLToPath(new URL('./screenshots/', import.meta.url));
await mkdir(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
const check = (label, ok) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failures++;
};

const profile = await mkdtemp(join(tmpdir(), 'bros-mobile-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--lang=en-US', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=900,520', TARGET
], { stdio: 'ignore' });
// Never leave a headless Chrome behind, even when a step throws.
process.on('exit', () => { try { chrome.kill(); } catch { /* already gone */ } });

let target;
for (let i = 0; i < 150 && !target; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    target = list.find((t) => t.type === 'page' && !t.url.startsWith('devtools'));
  } catch { /* starting */ }
}
if (!target) { console.error('Chrome did not start'); chrome.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
async function waitFor(expr, timeout = 12000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(150); }
  return false;
}
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const data = Buffer.from(r.data, 'base64');
  for (let attempt = 0; attempt < 4; attempt++) {
    try { await writeFile(OUT + name + '.png', data); break; } catch (err) {
      if (attempt === 3) throw err;
      await sleep(160);
    }
  }
  console.log('  screenshot:', name + '.png');
};
const layout = () => evaluate(`(()=>{
  const r=(s)=>{const e=document.querySelector(s);if(!e)return null;const x=e.getBoundingClientRect();return {x:Math.round(x.x),y:Math.round(x.y),w:Math.round(x.width),h:Math.round(x.height)}};
  return {vw:innerWidth,vh:innerHeight,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,canvas:r('#game'),dpad:r('.dpad'),actions:r('.touch-actions'),battlePanel:r('.battle-panel'),enemyPanel:r('.enemy-panel'),tip:r('#ui-tutorial')};
})()`);

async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.reload', { ignoreCache: true });
  await waitFor(`!!document.querySelector('[data-a="new"]')`);
  await sleep(600);
}

await send('Runtime.enable');
await send('Page.enable');
// The game follows the browser language; these checks read the English text.
await waitFor(`location.protocol.startsWith('http')`, 20000);
await evaluate(`localStorage.setItem('bros-saga:settings', JSON.stringify({ language: 'en' }))`);

console.log('1. Manifest and initial payload');
await setViewport(844, 390);
const manifest = await send('Page.getAppManifest');
check('web manifest is valid', !manifest.errors?.length && !!manifest.data);
check('manifest uses Twinspark branding', await evaluate(`document.querySelector('meta[name="application-name"]')?.content === 'TWINSPARK SAGA'`));
const perf = await evaluate(`(()=>{const n=performance.getEntriesByType('navigation')[0];const r=performance.getEntriesByType('resource');return {dcl:Math.round(n.domContentLoadedEventEnd),transfer:r.reduce((a,e)=>a+(e.transferSize||0),0),art:r.filter(e=>e.name.includes('/art/')).map(e=>e.name.split('/').pop())};})()`);
console.log('  performance:', JSON.stringify(perf));
check('initial payload under 700 KB', perf.transfer < 700000);
check('area backdrops load lazily', !perf.art.includes('forest.webp'));
check('landscape has no horizontal overflow', await evaluate(`document.documentElement.scrollWidth <= innerWidth`));
await shot('mobile-00-menu');

console.log('2. Sound Room and timing settings on a landscape phone');
await evaluate(`document.querySelector('[data-a="settings"]').click()`);
await waitFor(`document.querySelectorAll('[data-track]').length >= 18`);
check('sound room lists 18 tracks', await evaluate(`document.querySelectorAll('[data-track]').length >= 18`));
check('timing assist toggle present on mobile', await evaluate(`!!document.querySelector('[data-set="timing"]')`));
await shot('mobile-01-settings');
await evaluate(`document.querySelector('[data-track="frost"]').click()`);
await sleep(250);
check('sound room preview switches theme', await evaluate(`window.__BROS_GAME__.audio.themeName === 'frost' && window.__BROS_GAME__.audio.musicOn`));
await evaluate(`document.querySelector('[data-a="back"]').click()`);
await waitFor(`!!document.querySelector('[data-a="new"]')`);

console.log('3. Touch overworld and multi-enemy battle layout');
await evaluate(`document.querySelector('[data-a="new"]').click()`);
await waitFor(`document.querySelectorAll('[data-ch]').length === 4`);
await evaluate(`document.querySelector('[data-ch="normal"]').click()`);
await waitFor(`!!document.querySelector('[data-a="go"]')`);
await evaluate(`document.querySelector('[data-a="go"]').click()`);
await waitFor(`!document.querySelector('.hud').classList.contains('hidden')`);
const beforeX = await evaluate(`window.__BROS_GAME__.world.x`);
// One-zone D-pad: press near its right edge.
await evaluate(`(()=>{const d=document.querySelector('.dpad');const r=d.getBoundingClientRect();d.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:1,clientX:r.right-10,clientY:r.top+r.height/2}));})()`);
await sleep(450);
await evaluate(`document.querySelector('.dpad').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:1}))`);
const afterX = await evaluate(`window.__BROS_GAME__.world.x`);
check('touch d-pad moves the leader', afterX > beforeX);

console.log('3a. Guided tutorial overlay on a landscape phone');
await evaluate(`window.__BROS_GAME__.startBattle('grubbo', false)`);
await waitFor(`!document.querySelector('#ui-tutorial').classList.contains('hidden')`);
await waitFor(`document.querySelectorAll('[data-cmd]').length >= 4`);
await sleep(250);
check('tutorial tip visible on mobile', await evaluate(`document.querySelector('#ui-tutorial').textContent.includes('SPRING KICK')`));
check('tutorial locks other commands on mobile', await evaluate(`[...document.querySelectorAll('[data-cmd]')].filter(b => !b.disabled).length === 1`));
const tutLayout = await layout();
const tip = tutLayout.tip;
check('tutorial tip stays inside the canvas', !!tip && tip.x >= tutLayout.canvas.x && tip.x + tip.w <= tutLayout.canvas.x + tutLayout.canvas.w && tip.y >= tutLayout.canvas.y && tip.y + tip.h <= tutLayout.canvas.y + tutLayout.canvas.h);
check('tutorial battle panel still clears the stage', (tutLayout.battlePanel.y - tutLayout.canvas.y) / (tutLayout.canvas.w / 480) > 150);
await shot('mobile-02b-tutorial');
await evaluate(`(() => { const g = window.__BROS_GAME__; const b = g.battle; g.debugWinBattle(); b.enemyQueue = []; b.phase = 'resolve'; b.timer = 0.02; b.resolveNext = 'enemyStart'; b.update(0.1); })()`);
await waitFor(`window.__BROS_GAME__.battle.phase === 'victory' && !!document.querySelector('[data-continue]')`);
await evaluate(`document.querySelector('[data-continue]').click()`);
await sleep(300);
check('tutorial battle returns to the overworld', await evaluate(`window.__BROS_GAME__.mode === 'world'`));

console.log('3b. Cobble Town shop on a landscape phone');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.coins=60;g.areaId='town';g.world.load('town');g.ui.hideScreen();g.ui.showWorld();g.mode='world';g.world.x=g.world.shop.x;g.world.y=g.world.shop.y;g.input.setTouch('a',true);})()`);
await sleep(150);
await evaluate(`window.__BROS_GAME__.input.setTouch('a',false)`);
check('cog shop opens on mobile', await waitFor(`!!document.querySelector('[data-buy="winding"]')`, 3000));
const shopLayout = await evaluate(`(()=>{const panel=document.querySelector('.panel').getBoundingClientRect();const items=[...document.querySelectorAll('.shop-item')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});return {vw:innerWidth,scrollW:document.documentElement.scrollWidth,panel:{x:panel.x,y:panel.y,w:panel.width,h:panel.height},items};})()`);
check('shop fits the mobile viewport with four items', shopLayout.items.length === 4 && shopLayout.vw >= shopLayout.scrollW && shopLayout.items.every((it) => it.x >= shopLayout.panel.x - 1 && it.x + it.w <= shopLayout.panel.x + shopLayout.panel.w + 1));
await shot('mobile-02c-shop');
await evaluate(`document.querySelector('[data-a="back"]').click()`);
await sleep(180);
check('shop closes back to the overworld on mobile', await evaluate(`window.__BROS_GAME__.mode === 'world' && window.__BROS_GAME__.ui.current === 'none'`));

await evaluate(`window.__BROS_GAME__.debugStartBattle('grubbo', ['flitta'])`);
await waitFor(`document.querySelectorAll('[data-cmd]').length >= 4`);
await sleep(200);
check('non-boss banter tip visible on mobile', await evaluate(`!document.querySelector('#ui-tutorial').classList.contains('hidden') && document.querySelector('#ui-tutorial').classList.contains('banter') && /Nib:|Tock:/.test(document.querySelector('#ui-tutorial').textContent)`));
check('thief trait shown on mobile enemy chip', await evaluate(`window.__BROS_GAME__.battle.view.enemies[1].traits.includes('thief') && document.querySelector('[data-enemy="1"]').title.includes('THIEF') && document.querySelector('[data-enemy="1"]').innerText.includes('THIEF')`));
const battleLayout = await layout();
const { canvas, battlePanel, enemyPanel } = battleLayout;
check('battle panel stays inside the canvas', battlePanel.x >= canvas.x && battlePanel.x + battlePanel.w <= canvas.x + canvas.w);
check('battle panel leaves the cogmice visible', battlePanel.w < canvas.w * 0.62 && battlePanel.x > canvas.x + canvas.w * 0.38);
check('battle panel fits vertically', battlePanel.y >= canvas.y - 2 && battlePanel.y + battlePanel.h <= canvas.y + canvas.h + 2);
check('compact battle panel leaves the upper right open for enemies', (battlePanel.y - canvas.y) / (canvas.w / 480) > 110);
check('two enemy cards visible', await evaluate(`document.querySelectorAll('[data-enemy]').length === 2 && ${enemyPanel?.y ?? 0} >= ${canvas.y - 2}`));
await shot('mobile-02-battle');

console.log('4. Touch A/B cues, pause and resume');
await evaluate(`document.querySelector('[data-cmd="kick"]').click()`);
await waitFor(`!document.querySelector('#ui-press').classList.contains('hidden')`);
check('timing bar is visible', await evaluate(`!document.querySelector('#ui-timing-bar').classList.contains('hidden')`));
check('A and B cue buttons are visible', await evaluate(`!document.querySelector('#ui-press').classList.contains('hidden') && !document.querySelector('#ui-press-b').classList.contains('hidden')`));
check('A cue is active for jump', await evaluate(`document.querySelector('#ui-press').classList.contains('active')`));
await sleep(240);
check('Nib jumps toward the enemies during the cue', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; return v.moveId === 'kick' && v.moveProgress > 0.15; })()`));
await shot('mobile-03-timing');
const hpBefore = await evaluate(`window.__BROS_GAME__.battle.enemyHp`);
await evaluate(`(() => { const b = window.__BROS_GAME__.battle; b.cursor = 0.5; document.querySelector('#ui-press').click(); b.cursor = 0.5; document.querySelector('#ui-press').click(); })()`);
await sleep(450);
const hpAfter = await evaluate(`window.__BROS_GAME__.battle.view.enemies.reduce((s, e) => s + e.hp, 0)`);
const hpTotalBefore = await evaluate(`window.__BROS_GAME__.battle.view.enemies.reduce((s, e) => s + e.maxHp, 0)`);
check('tapping A cues damages an enemy', hpAfter < hpTotalBefore || hpAfter < hpBefore);

console.log('4b. Enemy signature attack on mobile');
check('enemy turn starts on mobile', await waitFor(`window.__BROS_GAME__.battle.phase === 'enemy'`, 6000));
check('enemy winds up a named signature attack', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; return v.enemyActing >= 0 && !!v.attackName && !!v.attackKind && v.enemies[v.enemyActing].attackKind === v.attackKind; })()`));
check('defend phase on mobile', await waitFor(`window.__BROS_GAME__.battle.phase === 'defend'`, 6000));
await sleep(350);
check('enemy attack is travelling toward Nib', await evaluate(`window.__BROS_GAME__.battle.view.attackProgress > 0.2`));
await shot('mobile-03b-enemy-attack');
await evaluate(`document.querySelector('[data-battle="menu"]').click()`);
await waitFor(`!!document.querySelector('[data-a="resume"]')`);
check('battle menu button opens pause', await evaluate(`!!document.querySelector('[data-a="resume"]')`));
await evaluate(`document.querySelector('[data-a="resume"]').click()`);
await sleep(250);
check('resume restores the battle', await evaluate(`!document.querySelector('.battle-hud').classList.contains('hidden')`));

console.log('4c. Dual-target cue and Twin rank on mobile');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.ui.hideBattle();g.battle=null;g.mode='world';g.ui.showWorld();g.debugStartBattle('emberling',[]);})()`);
check('dual-target battle starts on mobile', await waitFor(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.phase === 'command'`, 5000));
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.enemies[0].hp=120;b.enemies[0].maxHp=120;if(b.view.activeBro!=='nib')b.swapActive();b.select('kick');b.cursor=0.5;b.pressButton('a');b.cursor=0.5;b.pressButton('a');})()`);
check('dual-target defend opens on mobile', await waitFor(`window.__BROS_GAME__.battle.phase === 'defend'`, 6000));
await sleep(160);
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.cursor=0.5;b.pressButton('a');})()`);
check('partner cue highlights Tock on mobile', await waitFor(`(()=>{const v=window.__BROS_GAME__.battle.view;return v.cue && v.cue.target==='partner' && v.cue.button==='b' && document.querySelector('#ui-press-b').innerText.includes('TOCK') && document.querySelector('#ui-press-b').classList.contains('active');})()`, 2500));
const dualLayout = await layout();
check('mobile battle panel stays inside the canvas during partner cues', dualLayout.battlePanel.x >= dualLayout.canvas.x && dualLayout.battlePanel.x + dualLayout.battlePanel.w <= dualLayout.canvas.x + dualLayout.canvas.w && dualLayout.battlePanel.y + dualLayout.battlePanel.h <= dualLayout.canvas.y + dualLayout.canvas.h + 2);
await shot('mobile-03c-dual-partner-cue');
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.cursor=0.5;document.querySelector('#ui-press-b').click();})()`);
await sleep(160);
check('partner cue resolves both mobile defenders', await evaluate(`(()=>{const v=window.__BROS_GAME__.battle.view;return v.phase==='resolve' && v.defendResult==='dodge' && v.defendPartnerResult==='parry';})()`));

await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle=null;g.mode='world';g.ui.hideBattle();g.twinUses={cog_combo:2};g.debugStartBattle('grubbo',[]);})()`);
check('Twin rank battle starts on mobile', await waitFor(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.phase === 'command' && !!document.querySelector('[data-cmd="cog_combo"]')`, 5000));
await sleep(160);
check('RANK II Twin Art label fits mobile menu', await evaluate(`(()=>{const btn=document.querySelector('[data-cmd="cog_combo"]');const r=btn.getBoundingClientRect();const p=document.querySelector('.battle-panel').getBoundingClientRect();return btn.innerText.includes('RANK II') && r.x >= p.x - 1 && r.right <= p.right + 1;})()`));
await shot('mobile-03d-twin-rank');

console.log('5. Portrait settings');
await setViewport(390, 844);
check('portrait has no horizontal overflow', await evaluate(`document.documentElement.scrollWidth <= innerWidth`));
await shot('mobile-04-portrait-menu');
await evaluate(`document.querySelector('[data-a="settings"]').click()`);
await waitFor(`document.querySelectorAll('[data-track]').length >= 18`);
check('portrait sound room lists 18 tracks', await evaluate(`document.querySelectorAll('[data-track]').length >= 18`));
check('portrait settings has a back button', await evaluate(`!!document.querySelector('[data-a="back"]')`));
check('portrait timing toggles exist', await evaluate(`!!document.querySelector('[data-set="timing"]') && !!document.querySelector('[data-set="haptics"]')`));
check('portrait volume sliders exist', await evaluate(`!!document.querySelector('[data-vol="music"]') && !!document.querySelector('[data-vol="sfx"]')`));
await shot('mobile-05-portrait-settings');

ws.close();
chrome.kill();
if (failures) {
  console.error(`\n${failures} mobile check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('\nAll mobile checks passed');
}
