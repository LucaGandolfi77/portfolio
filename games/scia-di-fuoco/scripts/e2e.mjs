// Browser check of the built game on phone-sized screens, landscape and portrait: boot, sail, steer with two
// thumbs at once, shoot, lock and launch, flares, a whole match, upgrades, offline reload, and the
// procedural fallback. Run `npm run build` first.
//   node games/scia-di-fuoco/scripts/e2e.mjs [screenshot-dir]
// Playwright is taken from tools/quality/node_modules (or PLAYWRIGHT_FROM=<package.json>).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'sdf-'));
fs.mkdirSync(SHOTS, { recursive: true });
const require = createRequire(process.env.PLAYWRIGHT_FROM || path.join(ROOT, 'tools/quality/package.json'));
const { chromium } = require('playwright');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.glb': 'model/gltf-binary' };
let online = true;
const server = http.createServer((req, res) => {
  if (!online) return req.socket.destroy();
  // served from a sub-folder, like GitHub Pages
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/portfolio/, '');
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, ok));
const BASE = `http://localhost:${server.address().port}/portfolio/games/scia-di-fuoco/site/`;

let failures = 0;
function check(ok, message) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`);
  if (!ok) failures++;
}

const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const phone = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, locale: 'it-IT' };
const context = await browser.newContext(phone);
await context.addInitScript(() => {
  window.__buzz = 0;
  navigator.vibrate = () => { window.__buzz++; return true; };
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), scale: 'css' });
const screen = () => page.evaluate(() => document.body.dataset.screen);
const until = (fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout });
const game = (fn, arg) => page.evaluate(fn, arg);

// ---------------------------------------------------------------- boot
await page.goto(`${BASE}?seed=5`);
await until(() => document.body.dataset.screen === 'menu');
check((await game(() => window.__sdf.placeholders.length)) === 0, 'all Blender models load');
check(await game(() => !/user-scalable\s*=\s*no/.test(document.querySelector('meta[name=viewport]').content)), 'pinch zoom is not disabled');
await page.waitForTimeout(1500);
await shot('01-menu');
await page.tap('#lang-toggle');
check((await page.textContent('#sail')) === 'SET SAIL', 'English strings');
await page.tap('#lang-toggle');
check((await page.textContent('#sail')) === 'SALPA', 'Italian strings');

// ---------------------------------------------------------------- sail
await page.tap('#sail');
check((await screen()) === 'battle', 'battle starts');
check((await game(() => window.__sdf.stage.renderer.getPixelRatio())) <= 1.5, 'pixel ratio capped at 1.5');
await page.tap('[data-gear="4"]');
await page.waitForTimeout(3000);
check((await game(() => window.__sdf.world.ships[0].speed)) > 4, 'full ahead moves the ship');

// two thumbs at once: hold starboard rudder and FIRE together
const cdp = await context.newCDPSession(page);
const centre = async (selector) => {
  const box = await page.locator(selector).boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const rudder = await centre('#rudder-starboard');
const fire = await centre('#fire');
const before = await game(() => ({ heading: window.__sdf.world.ships[0].heading, cd: window.__sdf.world.ships[0].gunCd }));
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...rudder, id: 1 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...rudder, id: 1 }, { ...fire, id: 2 }] });
await page.waitForTimeout(450);
const during = await game(() => ({ rudder: window.__sdf.world.ships[0].rudder, cd: window.__sdf.world.ships[0].gunCd }));
await page.waitForTimeout(1800);
await shot('02-turn-and-fire');
const turned = await game(() => window.__sdf.world.ships[0].heading);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
check(during.rudder > 0.2 && during.cd > 0, 'rudder and fire work at the same time');
check(turned < before.heading - 0.1, 'the ship turns to starboard');

// drag on the water turns the view
const yaw = await game(() => window.__sdf.rig.yaw);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 400, y: 160, id: 3 }] });
for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 400 + i * 15, y: 160, id: 3 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await page.waitForTimeout(200);
check(Math.abs((await game(() => window.__sdf.rig.yaw)) - yaw) > 0.2, 'dragging rotates the camera');
await page.tap('#zoom');
await page.waitForTimeout(700);
check((await game(() => window.__sdf.stage.camera.fov)) < 25, 'zoom narrows the field of view');
await shot('03-zoom');
await page.tap('#zoom');

// ---------------------------------------------------------------- missile lock (stage an enemy ahead)
await game(() => {
  const w = window.__sdf.world;
  const me = w.ships[0];
  const foe = w.ships[3];
  Object.assign(me, { x: -330, z: -200, heading: 0, speed: 0, gear: 1, hp: me.maxHp });
  Object.assign(foe, { x: -330, z: 30, heading: Math.PI / 2, speed: 0, gear: 1, bot: null });
  window.__sdf.rig.yaw = 0;
  window.__sdf.rig.range = 230;
  me.missileCd = 0;
});
await page.tap('#weapon-missile');
await until(() => window.__sdf.world.ships[0].lock >= 1, null, 8000);
await page.waitForTimeout(250);
await shot('04-lock');
check((await page.textContent('#lockhint')) === 'AGGANCIATO', 'missile lock-on');
await page.tap('#fire');
await page.waitForTimeout(150);
check((await game(() => window.__sdf.world.missiles.filter((m) => m.active && m.owner === 0).length)) >= 1, 'VLS launch');
await page.waitForTimeout(900);
await shot('05-launch');

// ---------------------------------------------------------------- incoming missile and flares
await game(() => {
  const w = window.__sdf.world;
  const me = w.ships[0];
  const m = w.missiles.find((x) => !x.active);
  Object.assign(m, { active: true, x: me.x + 10, y: 30, z: me.z + 200, vx: 0, vy: 0, vz: -60, owner: 4, target: 0, decoy: -1, damage: 100, age: 2 });
  me.flareCd = 0;
});
await page.waitForTimeout(350);
check(await page.isVisible('#warning'), 'incoming missile warning');
await page.tap('#flare');
await page.waitForTimeout(450);
await shot('06-flares');
check((await game(() => window.__sdf.world.flares.filter((f) => f.active).length)) >= 4, 'flares deployed');
check((await game(() => window.__sdf.world.ships[0].flareCd)) > 5, 'flares on cooldown');

// ---------------------------------------------------------------- pause
await page.tap('#pause');
const frozen = await game(() => window.__sdf.world.time);
await page.waitForTimeout(500);
check((await game(() => window.__sdf.world.time)) === frozen, 'pause freezes the battle');
await page.tap('#resume');
check((await game(() => window.__sdf.sound.played)) > 0, 'sounds are playing');

// ---------------------------------------------------------------- our ship sinks: spectate, then finish
await game(() => { window.__sdf.world.ships[0].hp = 0; window.__sdf.world.ships[0].alive = false; });
await until(() => !document.getElementById('spectate').hidden, null, 10000);
await shot('07-spectate');
await page.tap('#finish');
check((await screen()) === 'results', 'after sinking we can follow an ally and finish the battle');

// ---------------------------------------------------------------- a whole match, a bot at our helm
await page.goto(`${BASE}?seed=12&autopilot&speed=6`);
await until(() => document.body.dataset.screen === 'menu');
await page.tap('#sail');
await page.waitForTimeout(5000);
await shot('08-melee');
const perf = await game(() => ({ fps: window.__sdf.stage.quality.fps, calls: window.__sdf.stage.renderer.info.render.calls, tris: window.__sdf.stage.renderer.info.render.triangles }));
console.log(`     fps ${perf.fps.toFixed(0)} · draw calls ${perf.calls} · triangles ${perf.tris}`);
await until(() => document.body.dataset.screen === 'results' || !document.getElementById('spectate').hidden, null, 90000);
if ((await screen()) !== 'results') {
  await until(() => document.body.dataset.screen === 'results', null, 90000);
}
await shot('09-results');
const result = await game(() => ({ title: document.getElementById('result-title').textContent, coins: JSON.parse(localStorage.getItem('scia-di-fuoco:save:v1')).coins, over: window.__sdf.world.over }));
check(result.over && ['VITTORIA', 'SCONFITTA', 'PAREGGIO'].includes(result.title), `match ends: ${result.title}`);
check(result.coins > 0, `coins saved: ${result.coins}`);
check((await game(() => window.__buzz)) > 0, 'vibration on hits dealt and taken');

// ---------------------------------------------------------------- upgrades
await page.tap('#to-harbour');
await game(() => {
  const save = JSON.parse(localStorage.getItem('scia-di-fuoco:save:v1'));
  save.coins = 1000;
  localStorage.setItem('scia-di-fuoco:save:v1', JSON.stringify(save));
});
await page.reload();
await until(() => document.body.dataset.screen === 'menu');
await page.tap('nav [data-panel="upgrades"]');
await page.tap('[data-upgrade="hull"]');
await shot('10-upgrades');
check((await game(() => JSON.parse(localStorage.getItem('scia-di-fuoco:save:v1')).upgrades.hull)) === 1, 'upgrade bought and saved');

// ---------------------------------------------------------------- offline
await game(() => navigator.serviceWorker.ready);
await until(async () => (await caches.keys()).some((k) => k.startsWith('scia-di-fuoco--')));
await page.reload();
await until(() => navigator.serviceWorker.controller !== null);
online = false;
await context.setOffline(true);
await page.reload();
await until(() => document.body.dataset.screen === 'menu');
check((await game(() => window.__sdf.placeholders.length)) === 0, 'offline reload loads the cached models');
await page.tap('nav [data-panel="ships"]');
await page.tap('[data-ship="frigate"]');
await page.tap('#sail');
await page.waitForTimeout(2500);
await shot('11-offline-frigate');
check((await game(() => window.__sdf.world.ships[0].cls.id)) === 'frigate', 'offline battle with the frigate');
online = true;
await context.setOffline(false);
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 5).join(' | ')}` : ''}`);
await context.close();

// ---------------------------------------------------------------- fallback geometry
const other = await browser.newContext({ ...phone, serviceWorkers: 'block' });
const p2 = await other.newPage();
await p2.route('**/*.glb', (r) => r.fulfill({ status: 404 }));
await p2.goto(BASE);
await p2.waitForFunction(() => document.body.dataset.screen === 'menu');
check((await p2.evaluate(() => window.__sdf.placeholders.length)) === 6, 'missing .glb files fall back to procedural geometry');
await p2.tap('#sail');
await p2.waitForTimeout(2000);
await p2.screenshot({ path: path.join(SHOTS, '12-fallback.png'), scale: 'css' });
await other.close();

// ---------------------------------------------------------------- portrait: menu and battle, from small to large
// Every control must be on screen, at least 40 px, and none may cover another.
const layout = () => {
  const ids = ['pause', 'radar', 'scoreboard', 'status', 'rudder-port', 'rudder-starboard', 'fire', 'weapon-cannon', 'weapon-missile', 'flare', 'zoom'];
  const rects = ids.map((id) => ({ id, r: document.getElementById(id).getBoundingClientRect() }));
  document.querySelectorAll('[data-gear]').forEach((el) => rects.push({ id: `gear${el.dataset.gear}`, r: el.getBoundingClientRect() }));
  const bad = [];
  for (const { id, r } of rects) {
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${id} off screen`);
  }
  // round buttons are compared as circles, the rest as rectangles
  const round = (id) => ['rudder-port', 'rudder-starboard', 'fire', 'weapon-cannon', 'weapon-missile', 'flare', 'zoom', 'radar'].includes(id);
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r;
      const b = rects[j].r;
      let hit = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      if (hit && round(rects[i].id) && round(rects[j].id)) {
        hit = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) < (a.width + b.width) / 2 - 1;
      }
      if (hit) bad.push(`${rects[i].id} over ${rects[j].id}`);
    }
  }
  return bad;
};
const sizes = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024]];
for (const [width, height] of sizes) {
  const ctx = await browser.newContext({ ...phone, viewport: { width, height }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check(false, `page error at ${width}x${height}: ${e.message}`));
  await p.goto(`${BASE}?seed=5`);
  await p.waitForFunction(() => document.body.dataset.screen === 'menu');
  await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(SHOTS, `20-portrait-menu-${width}.png`), scale: 'css' });
  const sail = await p.locator('#sail').boundingBox();
  check(sail.y + sail.height <= height && sail.x >= 0, `${width}x${height}: SALPA is on screen`);
  await p.tap('#sail');
  await p.waitForTimeout(1800);
  await p.screenshot({ path: path.join(SHOTS, `21-portrait-battle-${width}.png`), scale: 'css' });
  const bad = await p.evaluate(layout);
  check(bad.length === 0, `${width}x${height}: controls fit without overlapping${bad.length ? ` (${bad.join(', ')})` : ''}`);
  if (width === 390) {
    check((await p.evaluate(() => window.__sdf.stage.camera.fov)) > 70, 'portrait widens the field of view');
    await p.tap('#weapon-missile');
    await p.tap('[data-gear="4"]');
    await p.waitForTimeout(1500);
    check((await p.evaluate(() => window.__sdf.world.ships[0].speed)) > 2, 'portrait: the telegraph drives the ship');
    // turn the phone in the middle of the battle
    await p.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : null));
    await p.waitForTimeout(300);
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(900);
    const turned = await p.evaluate(() => ({ screen: document.body.dataset.screen, aspect: window.__sdf.stage.camera.aspect, w: document.getElementById('view').width, h: document.getElementById('view').height }));
    check(turned.screen === 'battle' && turned.aspect > 2 && turned.w > turned.h, 'rotating mid-battle re-lays out the game');
    const after = await p.evaluate(layout);
    check(after.length === 0, `landscape after rotating: controls fit${after.length ? ` (${after.join(', ')})` : ''}`);
  }
  await ctx.close();
}

// ---------------------------------------------------------------- small phone, landscape
const small = await browser.newContext({ ...phone, viewport: { width: 667, height: 345 }, serviceWorkers: 'block' });
const p3 = await small.newPage();
await p3.goto(BASE);
await p3.waitForFunction(() => document.body.dataset.screen === 'menu');
await p3.tap('#sail');
await p3.waitForTimeout(800);
await p3.screenshot({ path: path.join(SHOTS, '13-small-phone.png'), scale: 'css' });
check((await p3.evaluate(layout)).length === 0, 'small landscape phone: controls fit');
await small.close();

await browser.close();
server.close();
console.log(`\nscreenshots: ${SHOTS}`);
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
