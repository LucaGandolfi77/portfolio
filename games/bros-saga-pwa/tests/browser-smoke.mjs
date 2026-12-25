/**
 * Headless Chrome CDP smoke test with touch emulation.
 * Run: node tests/browser-smoke.mjs [url]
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

const profile = await mkdtemp(join(tmpdir(), 'bros-chrome-'));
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
const errors = [];
let failed = 0;
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
  }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    const t = m.params.args.map((a) => a.value || a.description).join(' ');
    if (!t.includes('[vite]')) errors.push(t);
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
const check = (label, ok) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};
async function waitFor(expr, timeout = 12000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(150); }
  return false;
}
const finishCues = () => evaluate(`(() => {
  const g = window.__BROS_GAME__; const b = g.battle; let guard = 0;
  while (b && b.phase === 'timing' && guard++ < 10) {
    const cue = b.view.cue;
    if (cue.kind === 'hold') {
      b.cursor = Math.max(0.01, b.windowStart - 0.05); b.pressButton(cue.button);
      b.cursor = 0.5; b.releaseButton(cue.button);
    } else { b.cursor = 0.5; b.pressButton(cue.button); }
  }
  if (b) g.ui.updateBattle(b.view);
})()`);

await send('Runtime.enable');
await send('Page.enable');
// The game follows the browser language; these checks read the English text.
await waitFor(`location.protocol.startsWith('http')`, 20000);
await evaluate(`localStorage.setItem('bros-saga:settings', JSON.stringify({ language: 'en' }))`);
await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 520, deviceScaleFactor: 1, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.reload', { ignoreCache: true });

console.log('1. Main menu');
if (!await waitFor(`!!document.querySelector('[data-a="new"]')`)) {
  console.error('Menu did not render:', await evaluate(`document.body.innerText.slice(0,300)`));
  ws.close(); chrome.kill(); process.exit(1);
}
check('Twinspark title rendered', await waitFor(`document.body.innerText.includes('TWINSPARK SAGA') && document.body.innerText.includes('Nib and Tock')`, 5000));
await shot('01-menu');

console.log('1b. Settings, timing assist and sound room');
await evaluate(`document.querySelector('[data-a="settings"]').click()`);
await waitFor(`document.querySelectorAll('[data-track]').length >= 18`);
check('sound room lists every track', await evaluate(`document.querySelectorAll('[data-track]').length >= 18`));
check('timing assist toggle exists', await evaluate(`!!document.querySelector('[data-set="timing"]')`));
check('music and SFX volume sliders exist', await evaluate(`!!document.querySelector('[data-vol="music"]') && !!document.querySelector('[data-vol="sfx"]')`));
await evaluate(`(() => { const el = document.querySelector('[data-vol="music"]'); el.value = '0.35'; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(100);
check('music volume setting persists', await evaluate(`window.__BROS_GAME__.settings.musicVolume === 0.35 && JSON.parse(localStorage.getItem('bros-saga:settings')).musicVolume === 0.35 && window.__BROS_GAME__.audio.musicVolume === 0.35`));
await evaluate(`(() => { const el = document.querySelector('[data-set="timing"]'); el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(120);
check('timing assist setting persists', await evaluate(`window.__BROS_GAME__.settings.timingAssist === true && JSON.parse(localStorage.getItem('bros-saga:settings')).timingAssist === true`));
await evaluate(`document.querySelector('[data-track="frost"]').click()`);
await sleep(200);
check('sound room previews a theme', await evaluate(`window.__BROS_GAME__.audio.themeName === 'frost' && window.__BROS_GAME__.audio.musicOn`));
await shot('01b-soundroom');
await evaluate(`document.querySelector('[data-a="back"]').click()`);
await waitFor(`!!document.querySelector('[data-a="new"]')`);

console.log('2. New game, challenge mode and overworld');
check('long-term menu entries', await evaluate(`!!document.querySelector('[data-a="endless"]') && !!document.querySelector('[data-a="daily"]') && !!document.querySelector('[data-a="collections"]') && !!document.querySelector('[data-a="bestiary"]')`));
await evaluate(`document.querySelector('[data-a="new"]').click()`);
await waitFor(`document.querySelectorAll('[data-ch]').length === 4`);
check('four challenge modes', await evaluate(`document.querySelectorAll('[data-ch]').length === 4`));
await evaluate(`document.querySelector('[data-ch="normal"]').click()`);
await waitFor(`!!document.querySelector('[data-a="go"]')`);
await shot('02-intro');
await evaluate(`document.querySelector('[data-a="go"]').click()`);
await waitFor(`!document.querySelector('.hud').classList.contains('hidden')`);
check('overworld HUD visible', await evaluate(`!document.querySelector('.hud').classList.contains('hidden')`));
check('Nib and Tock in state', await evaluate(`window.__BROS_GAME__.bros.map((b) => b.id).join(',') === 'nib,tock'`));
check('HUD names updated', await evaluate(`document.querySelector('.hud').innerText.includes('NIB') && document.querySelector('.hud').innerText.includes('TOCK')`));
check('touch controls present', await evaluate(`!!document.querySelector('.dpad') && !!document.querySelector('[data-a="a"]')`));
await shot('02-overworld');

console.log('2t. Guided first-battle tutorial');
await evaluate(`window.__BROS_GAME__.startBattle('grubbo', false)`);
await waitFor(`document.querySelectorAll('[data-cmd]').length >= 4`);
await sleep(320);
check('tutorial tip shown on the stage', await evaluate(`!document.querySelector('#ui-tutorial').classList.contains('hidden') && document.querySelector('#ui-tutorial').textContent.includes('SPRING KICK')`));
check('tutorial gates commands to SPRING KICK', await evaluate(`[...document.querySelectorAll('[data-cmd]')].filter(b => !b.disabled).map(b => b.dataset.cmd).join(',') === 'kick'`));
check('tutorial enemy has boosted HP', await evaluate(`window.__BROS_GAME__.battle.view.enemies[0].maxHp > 60`));
await shot('02c-tutorial');
await evaluate(`document.querySelector('[data-cmd="kick"]').click()`);
await waitFor(`window.__BROS_GAME__.battle.phase === 'timing'`);
await sleep(150);
check('tutorial moves on to the A timing cue', await evaluate(`document.querySelector('#ui-tutorial').textContent.includes('Press A')`));
await evaluate(`(() => { const b = window.__BROS_GAME__.battle; b.cursor = 0.5; b.pressButton('a'); b.cursor = 0.5; b.pressButton('a'); })()`);
check('tutorial switches to the defence step', await waitFor(`document.querySelector('#ui-tutorial').textContent.includes('right')`, 4000));
check('enemy attacks after the jump', await waitFor(`window.__BROS_GAME__.battle.phase === 'defend'`, 6000));
await sleep(340);
check('defending hero braces during the enemy callout', await evaluate(`window.__BROS_GAME__.battle.view.defendResult === 'none'`));
await shot('02d-tutorial-defend');
await evaluate(`(() => { const b = window.__BROS_GAME__.battle; b.cursor = 0.5; b.pressButton(b.view.cue.button); })()`);
await sleep(140);
check('successful defence plays the dodge/parry resolve animation', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; return v.phase === 'resolve' && (v.defendResult === 'dodge' || v.defendResult === 'parry') && v.resolveProgress > 0; })()`));
check('tutorial reaches the MAGNET PULL step', await waitFor(`window.__BROS_GAME__.battle.phase === 'command' && document.querySelector('#ui-tutorial').textContent.includes('MAGNET PULL')`, 6000));
await sleep(200);
check('tutorial gates commands to MAGNET PULL', await evaluate(`[...document.querySelectorAll('[data-cmd]')].filter(b => !b.disabled).map(b => b.dataset.cmd).join(',') === 'pull'`));
await evaluate(`document.querySelector('[data-cmd="pull"]').click()`);
await waitFor(`window.__BROS_GAME__.battle.phase === 'timing'`);
await sleep(230);
await shot('02e-tutorial-hammer');
await evaluate(`(() => { const b = window.__BROS_GAME__.battle; b.cursor = 0.5; b.pressButton('b'); })()`);
check('tutorial completion stored', await waitFor(`localStorage.getItem('bros-saga:tutorial') === 'done'`, 4000));
check('tutorial tip announces completion', await evaluate(`document.querySelector('#ui-tutorial').textContent.includes('COMPLETE')`));
if (!await waitFor(`window.__BROS_GAME__.battle.phase === 'victory'`, 3000)) {
  await evaluate(`(() => { const g = window.__BROS_GAME__; const b = g.battle; g.debugWinBattle(); b.enemyQueue = []; b.phase = 'resolve'; b.timer = 0.02; b.resolveNext = 'enemyStart'; b.update(0.1); })()`);
  await waitFor(`window.__BROS_GAME__.battle.phase === 'victory'`, 2000);
}
await evaluate(`document.querySelector('[data-continue]').click()`);
await sleep(300);
check('back in overworld after the tutorial battle', await evaluate(`window.__BROS_GAME__.mode === 'world'`));
check('post-battle grace window is active', await evaluate(`window.__BROS_GAME__.world.encounterGrace > 0.5`));

console.log('2a. Spark cache smashed with the hammer');
const coinsBeforeCache = await evaluate(`window.__BROS_GAME__.coins`);
await evaluate(`(() => { const g = window.__BROS_GAME__; const c = g.world.data.caches.find((x) => !x.opened); g.world.x = c.x * 16 + 8; g.world.y = c.y * 16 + 8; g.input.setTouch('b', true); })()`);
await sleep(160);
await evaluate(`window.__BROS_GAME__.input.setTouch('b', false)`);
await sleep(160);
check('hammer breaks a spark cache for coins', await evaluate(`window.__BROS_GAME__.coins > ${coinsBeforeCache} && window.__BROS_GAME__.world.data.caches.some((c) => c.opened)`));

console.log('2b. Minigame and reward');
await evaluate(`window.__BROS_GAME__.mode='menu'; window.__BROS_GAME__.ui.minigames()`);
await waitFor(`document.querySelectorAll('[data-mg]').length === 5`);
check('five minigames listed', await evaluate(`document.querySelectorAll('[data-mg]').length === 5`));
await evaluate(`document.querySelector('[data-mg="coinrush"]').click()`);
await sleep(300);
check('minigame HUD visible', await evaluate(`!document.querySelector('#mini-score').closest('.battle-hud').classList.contains('hidden')`));
await shot('02b-minigame');
const coinsBefore = await evaluate(`window.__BROS_GAME__.coins`);
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.minigame.cursor=g.minigame.zone;g.minigame.press(true);g.minigame.time=0.01;g.minigame.update(0.05);})()`);
await sleep(200);
check('minigame awards coins', await evaluate(`window.__BROS_GAME__.coins > ${coinsBefore}`));
await sleep(2600);
check('returns to overworld after minigame', await evaluate(`window.__BROS_GAME__.mode === 'world'`));

console.log('3. Multi-enemy battle, cue engine and Twin Arts');
await evaluate(`window.__BROS_GAME__.debugStartBattle('grubbo', ['flitta', 'snapper'])`);
await sleep(400);
check('battle UI visible', await evaluate(`!document.querySelector('.battle-hud').classList.contains('hidden')`));
check('command grid populated', await waitFor(`document.querySelectorAll('[data-cmd]').length >= 4`, 6000));
check('three enemies rendered', await evaluate(`document.querySelectorAll('[data-enemy]').length === 3 && window.__BROS_GAME__.battle.view.enemies.length === 3`));
check('spark meter and target/swap controls present', await evaluate(`!!document.querySelector('#ui-spark-fill') && !!document.querySelector('#ui-target-btn') && !!document.querySelector('#ui-swap-btn')`));
await shot('03-battle');
await evaluate(`document.querySelector('[data-enemy="1"]').click()`);
await sleep(100);
check('clicking an enemy card targets it', await evaluate(`window.__BROS_GAME__.battle.targetIndex === 1`));
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle.setTarget(0);if(g.battle.view.activeBro!=='nib')g.battle.swapActive();g.battle.select('kick');})()`);
// cancel the queued jump and restore command mode, then raise Grubbo's HP for the status test
await evaluate(`(()=>{const g=window.__BROS_GAME__;const b=g.battle;b.phase='command';b.cues=[];b.holding=false;b.targetIndex=0;b.enemies[0].hp=150;b.enemies[0].maxHp=150;g.ui.updateBattle(b.view);})()`);
await sleep(100);
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.bros[0].level=5;g.syncPowers();g.battle.powers=g.world.powers;g.ui.updateBattle(g.battle.view);})()`);
await sleep(200);
check('power move unlocked at level 5', await evaluate(`[...document.querySelectorAll('[data-cmd]')].some(b=>b.dataset.cmd==='forge_rush')`));
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle.setTarget(0);g.battle.select('forge_rush');})()`);
await finishCues();
await sleep(200);
check('power attack applies burn status', await evaluate(`window.__BROS_GAME__.battle.status && window.__BROS_GAME__.battle.status.kind === 'burn'`));
await shot('03b-power');
await evaluate(`(()=>{const g=window.__BROS_GAME__;const b=g.battle;b.phase='command';b.cues=[];b.message='Choose an action.';g.ui.updateBattle(b.view);})()`);
await sleep(150);
// MAGNET PULL is Tock's verb: hand the turn to Tock first
await evaluate(`(()=>{const g=window.__BROS_GAME__;const b=g.battle;if(b.view.activeBro!=='tock'){b.swapActive();g.ui.updateBattle(b.view);}})()`);
await sleep(100);
const hpBefore = await evaluate(`window.__BROS_GAME__.battle.view.enemies[window.__BROS_GAME__.battle.targetIndex].hp`);
await evaluate(`document.querySelector('[data-cmd="pull"]').click()`);
await waitFor(`!document.querySelector('#ui-timing-bar').classList.contains('hidden')`);
await sleep(240);
check('protagonist hammer animation advances left-to-right', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; return v.moveId === 'pull' && v.moveProgress > 0.15 && v.moveProgress <= 1; })()`));
check('B hammer cue button is active', await evaluate(`document.querySelector('#ui-press-b').classList.contains('active') && !document.querySelector('#ui-press-b').classList.contains('hidden')`));
await shot('03c-hammer-cue');
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.cursor=0.5;document.querySelector('#ui-press-b').click();})()`);
await sleep(120);
check('hammer resolves with follow-through animation', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; return v.phase === 'resolve' && v.moveId === 'pull' && v.moveProgress === 1 && v.resolveProgress > 0; })()`));
check('perfect hammer hit is graded perfect', await evaluate(`window.__BROS_GAME__.battle.view.hitGrade === 'perfect'`));
await sleep(130);
check('timed hammer damages the target', await evaluate(`window.__BROS_GAME__.battle.view.enemies[window.__BROS_GAME__.battle.targetIndex].hp < ${hpBefore} || window.__BROS_GAME__.battle.view.enemies.some((e) => !e.alive)`));
await shot('04-action');

console.log('3b. Enemy signature attack travels from the right');
check('enemy turn starts', await waitFor(`window.__BROS_GAME__.battle.phase === 'enemy'`, 8000));
check('acting enemy winds up its own named attack', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; const e = v.enemies[v.enemyActing]; return v.enemyActing >= 0 && !!v.attackName && !!v.attackKind && !!e && e.attackName === v.attackName && e.attackKind === v.attackKind; })()`));
check('enemy card exposes the attack name', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; const chip = document.querySelector('[data-enemy="' + v.enemyActing + '"]'); return !!chip && chip.title.includes(v.attackName); })()`));
check('defend phase opens with a matching cue', await waitFor(`window.__BROS_GAME__.battle.phase === 'defend'`, 6000));
await sleep(330);
check('enemy attack travels toward the protagonists', await evaluate(`window.__BROS_GAME__.battle.view.attackProgress > 0.2 && window.__BROS_GAME__.battle.view.attackProgress <= 1`));
check('defence cue follows the attack callout', await evaluate(`(() => { const v = window.__BROS_GAME__.battle.view; return !!v.cue && v.cue.button === v.attackButton && v.cue.label.length > 0; })()`));
await shot('04b-enemy-attack');
await evaluate(`(() => { const b = window.__BROS_GAME__.battle; b.cursor = 0.5; b.pressButton(b.view.cue.button); })()`);
await sleep(150);

console.log('4. Victory and save');
await evaluate(`(()=>{const g=window.__BROS_GAME__;const b=g.battle;g.debugWinBattle();b.enemyQueue=[];b.phase='resolve';b.timer=0.05;b.resolveNext='enemyStart';b.update(0.1);})()`);
await sleep(300);
check('victory reached', await evaluate(`window.__BROS_GAME__.battle.phase === 'victory'`));
check('victory celebration animation is running', await evaluate(`window.__BROS_GAME__.renderer.victoryTime > 0.05`));
await shot('05-victory');
await evaluate(`document.querySelector('[data-continue]').click()`);
await sleep(300);
check('back in overworld', await evaluate(`window.__BROS_GAME__.mode === 'world'`));
check('save written (v5)', await evaluate(`JSON.parse(localStorage.getItem('bros-saga:save')).version === 5 && JSON.parse(localStorage.getItem('bros-saga:save')).bros.map(b=>b.id).join(',') === 'nib,tock'`));

console.log('4b. Badges');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.coins=50;g.mode='menu';g.ui.badges(g.badges,g.coins);})()`);
await waitFor(`document.querySelectorAll('[data-badge]').length >= 14`);
check('fourteen badges listed', await evaluate(`document.querySelectorAll('[data-badge]').length >= 14`));
check('Twin Heart badge renamed', await evaluate(`document.body.innerText.includes('TWIN HEART')`));
check('WIND-UP CORE badge listed', await evaluate(`document.body.innerText.includes('WIND-UP CORE')`));
await evaluate(`document.querySelector('[data-badge="power_badge"]').click()`);
await sleep(200);
check('badge purchased and equipped', await evaluate(`window.__BROS_GAME__.badges.owned.includes('power_badge') && window.__BROS_GAME__.badges.equipped.includes('power_badge')`));
await shot('05b-badges');

console.log('4c. Long-term systems and boss escort formation');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.meta.registerWin('grubbo');g.meta.bump('bosses',1);g.checkAchievements();g.ui.achievements(g.meta);})()`);
await sleep(250);
check('achievements screen populated', await evaluate(`document.querySelectorAll('.settings-row').length >= 10`));
await shot('05c-achievements');
await evaluate(`window.__BROS_GAME__.ui.collections(window.__BROS_GAME__.meta)`);
await sleep(200);
check('collection completion shown', await evaluate(`document.body.innerText.includes('COMPLETION')`));
await evaluate(`window.__BROS_GAME__.ui.questLog(window.__BROS_GAME__.meta)`);
await sleep(200);
check('quest log populated', await evaluate(`document.body.innerText.includes('Quest Log')`));
await evaluate(`window.__BROS_GAME__.ui.bestiary(window.__BROS_GAME__.meta)`);
await sleep(220);
check('bestiary lists encountered enemies with weaknesses', await evaluate(`document.body.innerText.includes('Bestiary') && document.body.innerText.includes('WEAK') && document.body.innerText.includes('BOLTBUG') && document.body.innerText.includes('???')`));
await shot('05c-bestiary');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.ui.hideScreen();g.mode='world';g.startBattle('vapor', false);})()`);
await sleep(350);
check('boss enters with its escort (multi-enemy)', await evaluate(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.view.enemies.length === 2`));
check('boss intro quote shown', await evaluate(`!document.querySelector('#ui-tutorial').classList.contains('hidden') && document.querySelector('#ui-tutorial').textContent.includes('VAPOR KING') && document.querySelector('#ui-tutorial').textContent.includes('cloud with a grudge')`));
await shot('05d-boss-escort');
await waitFor(`window.__BROS_GAME__.battle.phase === 'command'`, 4000);
await evaluate(`(() => { const b = window.__BROS_GAME__.battle; b.enemies[0].hp = Math.ceil(b.enemies[0].maxHp * 0.5) + 1; if(b.view.activeBro!=='nib')b.swapActive();b.select('kick'); b.cursor = 0.5; b.pressButton('a'); b.cursor = 0.5; b.pressButton('a'); })()`);
await sleep(220);
check('boss enrages below half HP', await evaluate(`window.__BROS_GAME__.battle.view.enemies[0].enraged === true && window.__BROS_GAME__.battle.message.includes('ENRAGED')`));
check('enraged boss card is highlighted', await evaluate(`document.querySelector('[data-enemy="0"]').classList.contains('enraged')`));
check('enraged boss quote shown', await evaluate(`!document.querySelector('#ui-tutorial').classList.contains('hidden') && document.querySelector('#ui-tutorial').textContent.includes('storm answers to me')`));
check('bestiary unlocked the Vapor King on encounter', await evaluate(`window.__BROS_GAME__.meta.data.collected.enemies.includes('vapor')`));
await shot('05d-boss-enraged');
check('boss area exit stays sealed until the boss falls', await evaluate(`(() => { const g = window.__BROS_GAME__; const prev = g.areaId; g.world.load('cavern'); const ex = g.world.data.exits.find(e => e.dir === 'right'); const sealed = g.world.exitLocked(ex) && g.world.enemies.some(e => e.kind === 'copper'); g.world.load(prev); return sealed; })()`));
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.ui.hideBattle();g.battle=null;g.mode='world';g.ui.showWorld();})()`);
await evaluate(`window.__BROS_GAME__.startRun('endless')`);
await sleep(300);
check('endless dungeon starts a battle', await evaluate(`window.__BROS_GAME__.runKind === 'endless' && window.__BROS_GAME__.mode === 'battle'`));
await shot('05e-endless');

console.log('4d. Winding Key, traits, dual cues, Twin ranks, shop, cogs and twin lock');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.runKind='none';g.ui.hideBattle();g.ui.hideMinigame();g.battle=null;g.mode='world';g.areaId='town';g.coins=60;g.world.load('town');g.ui.hideScreen();g.ui.showWorld();g.touch.show();g.world.x=g.world.shop.x-16;g.world.y=g.world.shop.y;})()`);
await sleep(220);
check('town has a shop stall and cog collectibles', await evaluate(`!!window.__BROS_GAME__.world.shop && window.__BROS_GAME__.world.data.collectibles.length === 3`));
await shot('06-town-shop');
const windingBefore = await evaluate(`window.__BROS_GAME__.items.winding ?? 0`);
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.world.x=g.world.shop.x;g.world.y=g.world.shop.y;g.input.setTouch('a',true);})()`);
await sleep(130);
await evaluate(`window.__BROS_GAME__.input.setTouch('a',false)`);
check('shop screen opens from the town stall', await waitFor(`!!document.querySelector('[data-buy="winding"]')`, 3000));
check('shop lists four items with prices', await evaluate(`document.querySelectorAll('[data-buy]').length === 4 && document.body.innerText.includes('EMBER BUN') && document.body.innerText.includes('WINDING KEY') && document.body.innerText.includes('12 COINS')`));
await shot('06b-shop');
await evaluate(`document.querySelector('[data-buy="winding"]').click()`);
await sleep(180);
check('buying a Winding Key spends coins and adds the item', await evaluate(`window.__BROS_GAME__.coins === 48 && (window.__BROS_GAME__.items.winding ?? 0) === ${windingBefore} + 1 && document.querySelector('.shop-msg') && document.querySelector('.shop-msg').textContent.includes('WINDING KEY')`));
await shot('06c-shop-bought');
await evaluate(`document.querySelector('[data-a="back"]').click()`);
await sleep(180);
check('leaving the shop returns to the overworld', await evaluate(`window.__BROS_GAME__.mode === 'world' && window.__BROS_GAME__.ui.current === 'none'`));

await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle=null;g.mode='world';g.debugStartBattle('pebble',[]);})()`);
check('pebble battle starts with command menu', await waitFor(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.phase === 'command' && document.querySelectorAll('[data-cmd]').length >= 4`, 5000));
await sleep(220);
check('non-boss battle opens with a banter tip', await evaluate(`!document.querySelector('#ui-tutorial').classList.contains('hidden') && document.querySelector('#ui-tutorial').classList.contains('banter') && /Nib:|Tock:/.test(document.querySelector('#ui-tutorial').textContent)`));
check('enemy chip shows SHIELD and SHIELDED trait', await evaluate(`(()=>{const c=document.querySelector('[data-enemy="0"]');const v=window.__BROS_GAME__.battle.view.enemies[0];return v.traits.includes('shielded') && v.shield > 0 && c.title.includes('SHIELDED') && c.title.includes('SHIELD') && c.innerText.includes('SHIELD');})()`));
check('Winding Key appears in battle menu', await evaluate(`[...document.querySelectorAll('[data-cmd]')].some(b=>b.dataset.cmd==='item_winding' && b.innerText.includes('WINDING KEY'))`));
await shot('07-pebble-traits');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle.bp=3;g.ui.updateBattle(g.battle.view);})()`);
await evaluate(`document.querySelector('[data-cmd="item_winding"]').click()`);
await waitFor(`window.__BROS_GAME__.battle.phase === 'resolve'`);
await sleep(130);
check('using Winding Key restores BP and plays its item animation', await evaluate(`(()=>{const g=window.__BROS_GAME__;const v=g.battle.view;return v.moveId==='item_winding' && g.battle.bp >= 6 && v.message.includes('WINDING KEY');})()`));
await shot('07b-winding-key');

await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle=null;g.mode='world';g.ui.hideBattle();g.debugStartBattle('emberling',[]);})()`);
check('emberling dual attack battle starts', await waitFor(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.phase === 'command'`, 5000));
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.enemies[0].hp=120;b.enemies[0].maxHp=120;if(b.view.activeBro!=='nib')b.swapActive();b.select('kick');b.cursor=0.5;b.pressButton('a');b.cursor=0.5;b.pressButton('a');})()`);
check('dual attack defend phase opens', await waitFor(`window.__BROS_GAME__.battle.phase === 'defend'`, 6000));
await sleep(180);
check('dual attack shows the active cue first', await evaluate(`window.__BROS_GAME__.battle.view.cue && window.__BROS_GAME__.battle.view.cue.target === 'active' && window.__BROS_GAME__.battle.view.attackPartnerButton === 'b'`));
const dualHpBefore = await evaluate(`window.__BROS_GAME__.battle.view.bros.map((b) => b.hp)`);
await shot('08-dual-cue');
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.cursor=0.5;b.pressButton('a');})()`);
await sleep(140);
check('partner cue asks Tock for the B parry', await evaluate(`(()=>{const v=window.__BROS_GAME__.battle.view;return v.phase==='defend' && v.cue.target==='partner' && v.cue.button==='b' && v.message.includes('TOCK') && document.querySelector('#ui-press-b').innerText.includes('TOCK');})()`));
await shot('08b-dual-partner-cue');
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.cursor=0.5;b.pressButton('b');})()`);
await sleep(170);
check('both cogmice resolve their own defence outcomes', await evaluate(`(()=>{const v=window.__BROS_GAME__.battle.view;const hpBefore=${JSON.stringify(dualHpBefore)};return v.phase==='resolve' && v.defendResult==='dodge' && v.defendPartnerResult==='parry' && v.defendPerfect && v.defendPartnerPerfect && v.bros.every((b,i)=>b.hp===hpBefore[i]) && v.hitGrade==='perfect' && v.message.includes('TOCK: PERFECT GUARD!');})()`));
await shot('08c-dual-resolve');

await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle=null;g.mode='world';g.ui.hideBattle();g.twinUses={cog_combo:2};g.debugStartBattle('grubbo',[]);})()`);
check('Twin rank battle starts', await waitFor(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.phase === 'command' && !!document.querySelector('[data-cmd="cog_combo"]')`, 5000));
await sleep(180);
check('RANK II label and 4 LINK cost shown in menu', await evaluate(`(()=>{const btn=document.querySelector('[data-cmd="cog_combo"]');return btn.innerText.includes('RANK II') && btn.innerText.includes('4 LINK') && btn.disabled;})()`));
await shot('09-twin-rank-menu');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.battle.bp=6;g.ui.updateBattle(g.battle.view);})()`);
await sleep(120);
check('unaffordable Twin Art unlocks when BP reaches its cost', await evaluate(`!document.querySelector('[data-cmd="cog_combo"]').disabled`));
await evaluate(`document.querySelector('[data-cmd="cog_combo"]').click()`);
await waitFor(`window.__BROS_GAME__.battle.phase === 'timing'`);
await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;b.enemies[0].hp=200;b.enemies[0].maxHp=200;})()`);
check('RANK II Twin Art uses its 3-cue chain and costs 4 BP', await evaluate(`(()=>{const b=window.__BROS_GAME__.battle;return b.view.cue && b.view.cue.count===3 && b.bp===2;})()`));
await finishCues();
await sleep(180);
check('perfect Twin Art use updates grade, emote and banter', await evaluate(`(()=>{const g=window.__BROS_GAME__;return g.battle.view.hitGrade==='perfect' && g.twinUses.cog_combo===3 && /Nib:|Tock:/.test(g.banterText) && typeof g.renderer.emoteBro==='function' && typeof g.renderer.emoteEnemy==='function';})()`));
await shot('09b-twin-rank-perfect');
await evaluate(`(()=>{const g=window.__BROS_GAME__;const b=g.battle;g.debugWinBattle();b.enemyQueue=[];b.phase='resolve';b.timer=0.02;b.resolveNext='enemyStart';b.update(0.1);})()`);
await waitFor(`window.__BROS_GAME__.battle && window.__BROS_GAME__.battle.phase === 'victory' && !!document.querySelector('[data-continue]')`, 3000);
await evaluate(`document.querySelector('[data-continue]').click()`);
await sleep(280);
check('Twin rank progress persists in the save', await evaluate(`(()=>{const g=window.__BROS_GAME__;const s=JSON.parse(localStorage.getItem('bros-saga:save'));return g.mode==='world' && s.twinUses && s.twinUses.cog_combo===3;})()`));

await evaluate(`(()=>{const g=window.__BROS_GAME__;g.areaId='plains';g.world.load('plains');g.ui.hideScreen();g.ui.showWorld();g.ui.hideBattle();g.mode='world';g.runKind='none';g.coins=20;g.world.enemies=[];const c=g.world.data.collectibles.find(x=>!x.collected);g.world.x=c.x*16+8-14;g.world.y=c.y*16+8;})()`);
await sleep(180);
await shot('10-cog-world');
const cogCoins = await evaluate(`window.__BROS_GAME__.coins`);
const cogIndex = await evaluate(`window.__BROS_GAME__.world.data.collectibles.findIndex(x=>!x.collected)`);
await evaluate(`window.__BROS_GAME__.input.setTouch('right', true)`);
await sleep(280);
await evaluate(`window.__BROS_GAME__.input.setTouch('right', false)`);
await sleep(180);
check('walking over a Clockstar cog collects it for coins', await evaluate(`(()=>{const g=window.__BROS_GAME__;const s=JSON.parse(localStorage.getItem('bros-saga:save'));return g.coins > ${cogCoins} && g.world.data.collectibles[${cogIndex}].collected && g.meta.data.collected.cogs.includes('plains:${cogIndex}') && s.cogs && (s.cogs.plains||[]).length >= 1;})()`));
await shot('10b-cog-collected');
await evaluate(`window.__BROS_GAME__.ui.collections(window.__BROS_GAME__.meta)`);
await sleep(180);
check('Collections lists Clockstar Cogs out of 39', await evaluate(`document.body.innerText.includes('CLOCKSTAR COGS') && document.body.innerText.includes('/39') && !document.body.innerText.includes('CLOCKSTAR COGS\\n0/39')`));
await shot('10c-collections-cogs');

await evaluate(`(()=>{const g=window.__BROS_GAME__;g.ui.hideScreen();g.mode='world';g.ui.showWorld();g.world.load('plains');g.world.enemies=[];g.coins=20;const l=g.world.data.coopLock;g.world.x=l.x*16+8;g.world.y=l.y*16+8;})()`);
await sleep(180);
await shot('11-twin-lock');
await evaluate(`window.__BROS_GAME__.input.setTouch('a', true)`);
await sleep(120);
await evaluate(`window.__BROS_GAME__.input.setTouch('a', false)`);
await sleep(150);
check('spring socket A primes the twin lock', await evaluate(`window.__BROS_GAME__.world.coopPrimed && window.__BROS_GAME__.world.coopTimer > 3 && !window.__BROS_GAME__.world.data.coopLock.unlocked`));
await shot('11b-twin-lock-primed');
await evaluate(`window.__BROS_GAME__.input.setTouch('b', true)`);
await sleep(120);
await evaluate(`window.__BROS_GAME__.input.setTouch('b', false)`);
await sleep(180);
check('hammer socket B releases the twin lock for 15 coins', await evaluate(`(()=>{const g=window.__BROS_GAME__;const s=JSON.parse(localStorage.getItem('bros-saga:save'));const l=g.world.data.coopLock;return l.unlocked && g.coins===35 && g.ui.dialogueBox.innerText.includes('Twin Lock released! +15 coins') && s.coopLocks && (s.coopLocks.plains||[]).includes(l.x+','+l.y);})()`));
await shot('11c-twin-lock-open');

await evaluate(`window.__BROS_GAME__.ui.bestiary(window.__BROS_GAME__.meta)`);
await sleep(220);
check('bestiary shows trait tags, trait notes and dual partner cues', await evaluate(`(()=>{const t=document.body.innerText;return t.includes('TRAITS:') && t.includes('SHIELDED') && t.includes('DUAL') && t.includes('EMBERLING');})()`));
await shot('12-bestiary-traits');

console.log('4z. Story ending');
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.ui.hideScreen();g.mode='world';g.ui.showWorld();g.areaId='keep';g.world.load('keep');g.debugStartBattle('starling');})()`);
await sleep(1500);
await evaluate(`(() => { const g = window.__BROS_GAME__; const b = g.battle; g.debugWinBattle(); b.enemyQueue = []; b.phase = 'resolve'; b.timer = 0.02; b.resolveNext = 'enemyStart'; b.update(0.1); })()`);
await waitFor(`!!document.querySelector('[data-continue]')`, 4000);
await evaluate(`document.querySelector('[data-continue]').click()`);
await sleep(400);
check('a mid-campaign boss does not end the story', await evaluate(`window.__BROS_GAME__.ui.current !== 'ending' && window.__BROS_GAME__.mode === 'world'`));
await evaluate(`(()=>{const g=window.__BROS_GAME__;g.areaId='nightgate';g.world.load('nightgate');g.debugStartBattle('nightemperor');})()`);
await sleep(1500);
await evaluate(`(() => { const g = window.__BROS_GAME__; const b = g.battle; g.debugWinBattle(); b.enemyQueue = []; b.phase = 'resolve'; b.timer = 0.02; b.resolveNext = 'enemyStart'; b.update(0.1); })()`);
await waitFor(`!!document.querySelector('[data-continue]')`, 4000);
await evaluate(`document.querySelector('[data-continue]').click()`);
check('beating the NIGHT EMPEROR shows the illustrated ending with stats', await waitFor(`window.__BROS_GAME__.ui.current === 'ending' && !!document.querySelector('.ending-art') && document.querySelectorAll('.ending-stats div').length === 6 && window.__BROS_GAME__.audio.currentTheme === 'ending'`, 4000));
await shot('13-ending');
await evaluate(`document.querySelector('[data-a="menu"]').click()`);
await waitFor(`!!document.querySelector('[data-a="new"]')`);

console.log('5. Offline PWA');
// Wait until the service worker has precached the shell and controls the page (slow machines need longer than a fixed sleep).
await waitFor(`!!navigator.serviceWorker && !!navigator.serviceWorker.controller`, 20000);
await sleep(400);
await send('Network.enable');
await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await send('Page.reload');
check('menu loads offline', await waitFor(`!!document.querySelector('[data-a="new"]')`, 8000));
await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

console.log('6. Runtime errors');
check('no uncaught exceptions', errors.length === 0);
if (errors.length) console.log(errors.slice(0, 6).join('\n'));

ws.close();
chrome.kill();
process.exit(errors.length || failed ? 1 : 0);
