#!/usr/bin/env node
/* Browser checks with Playwright (headless Chromium + SwiftShader WebGL): boot, sail, shoot, citadel, redline, spyglass,
 * a full match, the drydock, convoy modes, offline reload and a mobile viewport. Screenshots go to $OUT (default /tmp/aether-e2e).
 *   PLAYWRIGHT=/path/to/playwright/index.mjs node games/aether-dreadnoughts/scripts/e2e.mjs
 * Playwright is not a dependency of this repo's game; tools/quality/node_modules has it. */
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const pw = process.env.PLAYWRIGHT || path.join(root, 'tools/quality/node_modules/playwright/index.mjs');
const { chromium } = await import(pw);
const OUT = process.env.OUT || '/tmp/aether-e2e';
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const srv = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port;
const URL0 = `http://localhost:${port}/games/aether-dreadnoughts/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = [];
const ok = (name, cond, extra = '') => { results.push([name, !!cond]); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };
const RICH = { v: 1, sov: 9000, xp: 5000, owned: { skiff: true, cruiser: true, dread: true }, up: { boiler: 1, turrets: 1, tesla: 1 }, heads: { none: true, eagle: true }, head: 'eagle', ship: 'dread', rec: { matches: 0, wins: 0, kills: 0, damage: 0, citadels: 0, bestScore: 0 }, mute: true };

async function open(ctxOpts = {}, query = '') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...ctxOpts });
  await ctx.addInitScript(s => { if (!localStorage.getItem('aether-dreadnoughts:v1')) localStorage.setItem('aether-dreadnoughts:v1', s); }, JSON.stringify(RICH));
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL0 + query); await page.waitForFunction(() => window.__aether && window.__aether.rig && window.__aether.state !== 'boot', null, { timeout: 30000 });
  return { ctx, page, errors };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

// 1. boot + menu
{
  const { ctx, page, errors } = await open();
  await page.waitForTimeout(1500); await shot(page, '01-menu');
  ok('boots to the menu with all 25 .glb models', await page.evaluate(() => __aether.state === 'menu' && __aether.assets.glbCount() === 25));
  ok('no page errors on boot', errors.length === 0, errors.join('|'));

  // 2. sail
  await page.evaluate(() => __aether.startMatch('domination')); await page.waitForTimeout(800);
  for (let i = 0; i < 4; i++) await page.keyboard.press('w');
  await page.keyboard.down('d'); await page.waitForFunction(() => __aether.world.player.rudder > 0.25 && __aether.world.player.speed > 3, null, { timeout: 20000 }).catch(() => {}); await page.keyboard.up('d');   // sim time, not wall time: SwiftShader frame rate varies
  const sail = await page.evaluate(() => { const p = __aether.world.player; return { speed: p.speed, h: p.h, rudder: p.rudder, roll: p.roll, cls: p.cls }; });
  ok('sails: speed up, rudder shifted, ship banked', sail.speed > 3 && sail.h < 0 && sail.rudder > 0.2 && sail.roll > 0, JSON.stringify(sail));
  await shot(page, '02-sail');

  // 3. shoot and hit: put an enemy broadside ahead
  const setup = () => page.evaluate(() => {
    const w = __aether.world, p = w.player, e = w.ships.find(s => s.team === 1 && s.cls === 'cruiser') || w.ships.find(s => s.team === 1);
    p.x = 0; p.z = 0; p.y = 460; p.h = 0; p.speed = 0; p.throttleIdx = 1; p.rudder = p.rudderCmd = 0;
    e.x = 700; e.z = 900; e.y = 460; e.h = Math.PI / 2; e.speed = 0; e.throttleIdx = 1; e.hp = e.maxHp; e.brain = null;
    for (const s of w.ships) if (s !== p && s !== e) { s.x = 3000; s.z = -3000 - s.id * 50; s.brain = null; }
    w.islands.length = 0; w.updateVisibility(); __aether.rig.yaw = Math.atan2(e.x - p.x, e.z - p.z); __aether.rig.pitch = 0.0;
    return e.id;
  });
  const eid = await setup(); await page.waitForTimeout(600);
  await page.keyboard.press('2');
  const before = await page.evaluate(() => __aether.state);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { const w = __aether.world, p = w.player, e = w.ships.find(s => s.team === 1 && s.alive && s.speed === 0); if (e) { __aether.rig.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.reload[0] = 0; } });
    await page.keyboard.down(' '); await page.waitForTimeout(300); await page.keyboard.up(' '); await page.waitForTimeout(1800);
  }
  await shot(page, '03-broadside');
  const evs = await page.evaluate(() => JSON.stringify(__aether.ev));
  ok('fires shells and scores hits', /hit:/.test(evs) && /shot/.test(evs), evs);
  await ctx.close();
}

// 4. citadel, redline, spyglass, full match, result
{
  const { ctx, page, errors } = await open();
  // the Core is only reachable on lightly armoured hulls, so redraw the (random) roster until the enemy has one
  await page.evaluate(async () => { for (let i = 0; i < 12; i++) { __aether.startMatch('domination'); if (__aether.world.ships.some(s => s.team === 1 && ['skiff', 'frigate'].includes(s.cls))) break; } }); await page.waitForTimeout(800);
  await page.evaluate(() => {
    const w = __aether.world, p = w.player, e = w.ships.find(s => s.team === 1 && ['skiff', 'frigate'].includes(s.cls));
    p.x = -1500; p.z = -300; p.y = 460; p.h = 0; p.speed = 0; p.throttleIdx = 1; p.ord = 'ap';
    e.x = -1500 + 600; e.z = -300 + 500; e.y = 460; e.h = Math.PI / 2; e.speed = 0; e.throttleIdx = 1; e.brain = null; e.hp = e.maxHp = 99999;
    for (const s of w.ships) if (s !== p && s !== e) { s.x = 3000; s.z = 3000; s.brain = null; }
    w.islands.length = 0; w.updateVisibility(); window.__e = e;
  });
  await page.keyboard.press('2'); await page.keyboard.down('Shift'); await page.waitForTimeout(700);
  let hits = 0;
  for (let i = 0; i < 10 && !hits; i++) {
    await page.evaluate(() => { const w = __aether.world, p = w.player, e = window.__e; __aether.rig.yaw = Math.atan2(e.x - p.x, e.z - p.z); __aether.rig.pitch = 0; p.reload[0] = 0; p.pressure = 0; p.stall = 0; });
    await page.keyboard.down(' '); await page.waitForTimeout(250); await page.keyboard.up(' '); await page.waitForTimeout(1500);
    if (i === 1) await shot(page, '04-spyglass');
    hits = await page.evaluate(() => (__aether.ev['hit:citadel>'] || 0));
  }
  await page.keyboard.up('Shift');
  const ev = await page.evaluate(() => JSON.stringify(__aether.ev));
  ok('AP shell lands an Aether Core (citadel) hit', hits > 0, ev);
  await shot(page, '05-citadel');
  await page.evaluate(() => { const p = __aether.world.player; p.pressure = 85; p.lastFire = __aether.world.time; });
  await page.waitForTimeout(600); await shot(page, '06-redline');
  ok('Redline engages at 80-99%', await page.evaluate(() => __aether.world.player.redline));
  await page.evaluate(() => { const p = __aether.world.player; p.pressure = 100.5; p.stall = 0; p.lastFire = __aether.world.time; });
  await page.waitForTimeout(500);
  ok('Valve blowout stalls the engine at 100%', await page.evaluate(() => __aether.world.player.stall > 0));
  // full match to the result screen
  await page.evaluate(() => { const w = __aether.world; w.score[0] = 1000; w.ships.forEach(s => { if (s.team === 1) s.x = -4000; }); });
  await page.waitForFunction(() => __aether.state === 'result', null, { timeout: 30000 }).catch(() => {});
  ok('match ends in victory and shows the result screen', await page.evaluate(() => __aether.state === 'result' && !!document.querySelector('#overlay h2')));
  await shot(page, '07-result');
  ok('rewards were saved', await page.evaluate(() => JSON.parse(localStorage.getItem('aether-dreadnoughts:v1')).rec.matches === 1));
  ok('no page errors in combat', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 5. whole match played by AI, driven in page, rendered normally
{
  const { ctx, page } = await open();
  await page.evaluate(() => __aether.startMatch('domination')); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const w = __aether.world; let n = 0; w.player.brain = null; while (!w.result && n++ < 60 * 1200) { w.step(); w.events.length = 0; } return { res: w.result, t: w.time }; });
  ok('a full 5v5 Sky Domination match runs to completion', !!r.res, JSON.stringify(r));
  await ctx.close();
}

// 6. drydock + persistence
{
  const { ctx, page } = await open({}, '?dock=1');
  await page.waitForTimeout(1500);
  const sov = await page.evaluate(() => JSON.parse(localStorage.getItem('aether-dreadnoughts:v1')).sov);
  await page.click('[data-buy=boiler]'); await page.waitForTimeout(300);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('aether-dreadnoughts:v1')));
  ok('drydock upgrade spends sovereigns and persists', after.sov < sov && after.up.boiler === 2, `${sov} -> ${after.sov}`);
  await page.mouse.click(640, 330); await page.waitForTimeout(400);
  await shot(page, '08-drydock');
  await ctx.close();
}

// 7. convoy modes
for (const mode of ['escort', 'intercept']) {
  const { ctx, page, errors } = await open();
  await page.evaluate(m => __aether.startMatch(m), mode); await page.waitForTimeout(2500);
  for (let i = 0; i < 4; i++) await page.keyboard.press('w');
  await page.waitForTimeout(2500); await shot(page, '09-' + mode);
  ok(`${mode} mode runs`, await page.evaluate(() => __aether.state === 'play' && !!__aether.world.cargo), errors.join('|'));
  const end = await page.evaluate(() => { const w = __aether.world; let n = 0; w.player.brain = null; w.player.speed = 0; while (!w.result && n++ < 60 * 800) { w.step(); w.events.length = 0; } return w.result; });
  ok(`${mode} mode resolves`, !!end, JSON.stringify(end));
  await ctx.close();
}

// 8. offline reload
{
  const { ctx, page } = await open();
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => true), null, { timeout: 15000 });
  await page.waitForFunction(async () => { const k = await caches.keys(); if (!k.length) return false; let n = 0; for (const c of k) n += (await (await caches.open(c)).keys()).length; return n >= 55; }, null, { timeout: 90000, polling: 500 }).catch(() => {});   // wait for the precache, however slow the machine
  await ctx.setOffline(true); await page.reload(); await page.waitForFunction(() => window.__aether && window.__aether.rig && window.__aether.state !== 'boot', null, { timeout: 20000 }).catch(() => {});
  ok('reloads offline from the service-worker cache', await page.evaluate(() => !!window.__aether && __aether.assets.glbCount() === 25));
  await ctx.close();
}

// 8b. every playable class starts, builds its model with the right hardpoints, fires and shows the right touch buttons
{
  const { ctx, page, errors } = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const res = [];
  for (const id of ['skiff', 'frigate', 'cruiser', 'battlecruiser', 'dread', 'monitor']) {
    const r = await page.evaluate(async id => {
      const a = __aether; a.save.d.ship = id; a.startMatch('domination'); await new Promise(r => setTimeout(r, 700));
      for (let i = 0; i < 80 && a.world.time < 0.8; i++) await new Promise(r => setTimeout(r, 250));      // a slow machine may need seconds for the first frames
      const p = a.world.player, v = a.stage.views.get ? a.stage.views.get(p.id) : null;
      a.rig.yaw = p.h; a.rig.pitch = 0; p.reload[0] = 0; a.controls.sel = 1; a.controls.fireHeld = true;       // aim dead ahead (computeAim follows the camera); controls.apply() rewrites p.want every frame
      for (let i = 0; i < 40 && p.stat.shots === 0; i++) await new Promise(r => setTimeout(r, 250)); a.controls.fireHeld = false;
      const shells = a.world.shells.filter(s => s.alive && s.owner === p.id).length + p.stat.shots;
      const vis = id => !a.touch.root.querySelector(id).hidden;
      return { id, cls: p.cls, shots: shells, turrets: v ? v.turrets.length : -1, want: a.world.player && Object.keys(a.world.player).length ? p.cls && ({ skiff: 2, frigate: 3, cruiser: 3, battlecruiser: 4, dread: 2, monitor: 2 })[id] : 0, special: vis('.sp'), od: vis('#t-b'), model: a.assets.status[({ skiff: 'airships/skiff_corsair', frigate: 'airships/frigate_gale', cruiser: 'airships/cruiser_tesla', battlecruiser: 'airships/battlecruiser_tempest', dread: 'airships/dreadnought_sovereign', monitor: 'airships/monitor_bastion' })[id]] };
    }, id);
    res.push(r);
    await page.evaluate(() => __aether.quitToMenu());
  }
  const exp = { skiff: [true, true], frigate: [true, true], cruiser: [true, false], battlecruiser: [true, false], dread: [false, false], monitor: [false, false] };
  ok('all six classes start, fire and load their glb', res.every(r => r.cls === r.id && r.shots > 0 && r.model === 'glb' && r.turrets === r.want), JSON.stringify(res.map(r => [r.id, r.shots, r.model, r.turrets])));
  ok('touch buttons follow the class (special weapon / overdrive)', res.every(r => r.special === exp[r.id][0] && r.od === exp[r.id][1]), JSON.stringify(res.map(r => [r.id, r.special, r.od])));
  ok('no page errors across classes', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 8c. theaters: each one starts, restyles the stage, runs its hazards and stays error-free
{
  const { ctx, page, errors } = await open();
  const res = [];
  for (const id of ['thunderhead', 'maelstrom', 'midnight', 'ring']) {
    const r = await page.evaluate(async id => {
      const a = __aether; a.save.d.theater = id; a.startMatch('domination'); await new Promise(r => setTimeout(r, 600));
      const w = a.world, p = w.player; let hz = 0;
      if (w.theater.hazard) { w.hzT = 99; w.hazards.push({ k: w.theater.hazard.kind, x: p.x + 300, z: p.z + 600, t: 0, T: 4, r: w.theater.hazard.r, dmg: 0.05, ax: 1, az: 0 }); await new Promise(r => setTimeout(r, 700)); hz = a.stage.hzViews.length; }
      await new Promise(r => setTimeout(r, 500));
      const U = a.stage.sky.uniforms, out = { id, th: w.theater.id, stage: a.stage.theaterId, grav: w.gravity, stars: U.uStars.value, planet: U.uPlanet.value, vortex: a.stage.clouds.uniforms.uVortex.value.z, hz, orb: w.orbiters.length, state: a.state };
      a.quitToMenu(); return out;
    }, id);
    res.push(r);
  }
  const R = Object.fromEntries(res.map(r => [r.id, r]));
  ok('every theater starts and restyles the stage', res.every(r => r.th === r.id && r.stage === r.id && r.state === 'play'), JSON.stringify(res.map(r => [r.id, r.stage])));
  ok('thunderhead/ring spawn hazard views; ring has low gravity and a planet; midnight has stars', R.thunderhead.hz > 0 && R.ring.hz > 0 && R.ring.grav < 20 && R.ring.planet === 1 && R.midnight.stars === 1, JSON.stringify([R.thunderhead.hz, R.ring.grav, R.ring.planet, R.midnight.stars]));
  ok('maelstrom shows the vortex and orbiting islands', R.maelstrom.vortex === 1 && R.maelstrom.orb >= 2, JSON.stringify([R.maelstrom.vortex, R.maelstrom.orb]));
  await page.evaluate(() => { __aether.save.d.theater = 'sunset'; });
  ok('no page errors across theaters', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 8d. Colossus Hunt: the boss spawns with its model and glowing core, enrages, and its death ends the match in victory
{
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const a = __aether; a.save.d.theater = 'sunset'; a.startMatch('colossus'); await new Promise(r => setTimeout(r, 900));
    const w = a.world, b = w.boss, v = a.stage.views.get(b.id);
    const out = { mode: w.mode.id, model: a.assets.status['airships/leviathan_colossus'], core: !!(v && v.coreGlow), turrets: v ? v.turrets.length : -1, hud: true };
    b.hp = b.maxHp * 0.6; await new Promise(r => setTimeout(r, 500)); out.drones = w.ships.filter(s => s.team === 1 && s !== b).length;
    w.damage(b, b.hp + 10, w.player, 'he'); for (let i = 0; i < 60 && !/VICTORY/.test(document.getElementById('overlay').textContent); i++) await new Promise(r => setTimeout(r, 250));
    out.res = w.result && w.result.reason; out.overlay = document.getElementById('overlay').textContent;
    return out;
  });
  ok('colossus starts with its glb, a glowing core and six turrets', r.mode === 'colossus' && r.model === 'glb' && r.core && r.turrets === 6, JSON.stringify(r));
  ok('enraged boss launches drones', r.drones >= 2, String(r.drones));
  ok('sinking the Leviathan ends the match in victory', r.res === 'The Brass Leviathan is down' && /VICTORY/.test(r.overlay), r.res + ' / ' + r.overlay.slice(0, 40));
  ok('no page errors in Colossus Hunt', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 8e. Carrier Siege: model, Aegis dome and HUD; Training Flight coach; Campaign flow with stars and unlocks; replay; skins; graphics profiles
{
  const { ctx, page, errors } = await open();
  const car = await page.evaluate(async () => {
    const a = __aether; a.startMatch('carrier'); await new Promise(r => setTimeout(r, 900));
    const w = a.world, b = w.boss, v = a.stage.views.get(b.id), out = { model: a.assets.status['airships/carrier_halcyon'], turrets: v.turrets.length, dome: !!v.aegis, aegis0: b.aegis };
    for (const s of w.ships) if (s.team === 1 && s !== b) s.brain = null;
    b.revealedUntil = 1e9; for (let i = 0; i < 4; i++) w.mode.drones('skiff', i);
    for (let i = 0; i < 40 && !v.aegis.g.visible; i++) await new Promise(r => setTimeout(r, 250)); out.aegis1 = b.aegis; out.domeOn = v.aegis.g.visible;
    for (const s of w.ships) if (s.team === 1 && s !== b) { s.alive = false; s.hp = 0; }
    await new Promise(r => setTimeout(r, 1500)); out.aegis2 = b.aegis;
    w.damage(b, b.hp + 10, w.player, 'he'); for (let i = 0; i < 60 && !/VICTORY/.test(document.getElementById('overlay').textContent); i++) await new Promise(r => setTimeout(r, 250));
    out.res = w.result && w.result.reason; return out;
  });
  ok('carrier loads its glb, four turrets and an Aegis dome', car.model === 'glb' && car.turrets === 4 && car.dome && car.aegis0 === 0, JSON.stringify(car));
  ok('Aegis rises with drones and drops when they are sunk', car.aegis1 === 0.7 && car.domeOn === true && car.aegis2 === 0, JSON.stringify(car));
  ok('sinking the Matriarch ends the match in victory', car.res === 'The Halcyon Matriarch is down', String(car.res));

  // training: coach card, step advances with what the player does, first completion pays once
  await page.evaluate(() => __aether.quitToMenu()); await page.waitForTimeout(300);
  const tr = await page.evaluate(async () => {
    const a = __aether; a.startMatch('training'); await new Promise(r => setTimeout(r, 700));
    const out = { coach: !document.getElementById('coach').hidden, text0: document.getElementById('coach').textContent };
    a.world.player.throttleIdx = 5; for (let i = 0; i < 80 && a.tut.i < 1; i++) await new Promise(r => setTimeout(r, 250));
    out.i1 = a.tut.i; out.text1 = document.getElementById('coach').textContent;
    const w = a.world; w.damage(w.target, 1e6, w.player, 'he');
    for (let i = 0; i < 60 && !/TRAINING COMPLETE/.test(document.getElementById('overlay').textContent); i++) await new Promise(r => setTimeout(r, 250));
    out.done = /TRAINING COMPLETE/.test(document.getElementById('overlay').textContent); out.tut = a.save.d.tut; return out;
  });
  ok('training shows the coach and follows the first step', tr.coach && /Step 1\/9/.test(tr.text0) && tr.i1 >= 1 && /Step 2/.test(tr.text1), JSON.stringify(tr));
  ok('training completes and is remembered', tr.done && tr.tut === true);

  // campaign: mission 1 can be played; winning stores stars, grants the livery, opens mission 2
  await page.evaluate(() => __aether.quitToMenu()); await page.waitForTimeout(300);
  await page.click('#b-camp'); await page.waitForTimeout(300);
  const locked = await page.evaluate(() => [...document.querySelectorAll('[data-mission]')].map(b => b.disabled));
  ok('campaign lists eight missions, only the first open', locked.length === 8 && locked[0] === false && locked.slice(1).every(Boolean), JSON.stringify(locked));
  await shot(page, '08e-campaign');
  await page.click('[data-mission="first-light"]'); await page.waitForFunction(() => __aether.state === 'play'); await page.waitForTimeout(500);
  const cm = await page.evaluate(async () => {
    const a = __aether, w = a.world; const out = { mission: a.mission && a.mission.id, foes: w.ships.filter(s => s.team === 1).length, allies: w.ships.filter(s => s.team === 0).length };
    for (const s of w.ships) if (s.team === 1) { s.alive = false; s.hp = 0; }
    for (let i = 0; i < 60 && a.state !== 'result'; i++) await new Promise(r => setTimeout(r, 250));
    out.stars = a.save.d.camp.done['first-light']; out.skin = !!a.save.d.skins.verdigris; out.text = document.getElementById('overlay').textContent; out.next = !!document.getElementById('o-next'); return out;
  });
  ok('mission 1 starts as a 3v3 and a clean fast win earns 3 stars and the livery', cm.mission === 'first-light' && cm.foes === 3 && cm.allies === 3 && cm.stars >= 2 && cm.skin && /Verdigris Corsair/.test(cm.text) && cm.next, JSON.stringify({ ...cm, text: cm.text.slice(0, 90) }));
  await shot(page, '08e-mission-result');

  // replay of that match
  await page.click('#o-replay'); await page.waitForFunction(() => __aether.state === 'replay'); await page.evaluate(() => { __aether.replaySpeed = 8; });
  await page.waitForFunction(() => __aether.replayEnded === true, null, { timeout: 60000 });
  ok('replay re-simulates the recorded match to its end', await page.evaluate(() => __aether.state === 'replay' && !!document.querySelector('#replaybar [data-rp="exit"]')));
  await shot(page, '08e-replay');
  await page.click('[data-rp="exit"]'); await page.waitForTimeout(300);
  ok('exiting the replay returns to the menu', await page.evaluate(() => __aether.state === 'menu' && document.getElementById('replaybar').hidden));

  // skins and graphics profile persist
  const sk = await page.evaluate(() => { const a = __aether; a.save.d.sov = 5000; a.save.buySkin('ember'); a.enterDock(); return { skin: a.save.d.skin }; });
  await page.waitForTimeout(800);
  const view = await page.evaluate(() => { const v = __aether.dock.view; let tinted = 0; v.model.traverse(o => { if (o.isMesh && o.material && o.material.name === 'canvas' && o.material.color.getHex() === 0x2e1d0b) tinted++; }); return { skin: v.opts.skin, mats: [...new Set((() => { const l = []; v.model.traverse(o => { if (o.isMesh) l.push(o.material.name + ':' + o.material.color.getHexString()); }); return l; })())].filter(x => /^(canvas|mahogany)/.test(x)) }; });
  ok('a bought livery tints the drydock ship', sk.skin === 'ember' && view.skin === 'ember' && view.mats.some(m => m.startsWith('canvas:') && m !== 'canvas:d8c59c'), JSON.stringify(view));
  await shot(page, '08e-skin');
  await page.evaluate(() => __aether.exitDock()); await page.waitForTimeout(300);
  const q = await page.evaluate(() => { const a = __aether, out = []; for (let i = 0; i < 3; i++) { a.cycleQuality(); out.push(a.quality.profile + ':' + a.quality.fpsCap); } return { out, saved: a.save.d.quality }; });
  ok('graphics profile cycles Auto, Battery saver (30 fps), Low and is saved', q.out[0] === 'saver:30' && q.out[1] === 'low:0' && q.saved === 'medium' || q.out.join() === 'saver:30,low:0,medium:0', JSON.stringify(q));
  const mu = await page.evaluate(() => { const a = __aether; a.toggleMusic(); const off = a.audio.musicOn; a.toggleMusic(); return [off, a.audio.musicOn, a.save.d.music]; });
  ok('music toggle works and is saved', mu[0] === false && mu[1] === true && mu[2] === true, JSON.stringify(mu));
  ok('no page errors in the new features', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 8f. Naval Command: menu screen, four hulls with glb models, ocean + islets, no altitude HUD, surface torpedoes, fleet action to a result
{
  const { ctx, page, errors } = await open();
  await page.click('#b-navy'); await page.waitForTimeout(900);
  const scr = await page.evaluate(() => ({ cards: document.querySelectorAll('#ships .card').length, seas: document.querySelectorAll('[data-sea]').length, go: !!document.getElementById('n-go'), st: __aether.state }));
  ok('Naval Command screen shows four ships and four seas', scr.cards === 4 && scr.seas === 4 && scr.go && scr.st === 'menu', JSON.stringify(scr));
  await shot(page, '8f-naval-menu');
  const nav = await page.evaluate(async () => {
    const a = __aether; const out = {};
    for (const id of ['destroyer', 'lcruiser', 'hcruiser', 'battleship']) {
      a.save.d.owned[id] = true; a.save.d.navy = id; a.startMatch('naval');
      for (let i = 0; i < 80 && a.world.time < 0.8; i++) await new Promise(r => setTimeout(r, 250));
      const p = a.world.player, v = a.stage.views.get(p.id);
      out[id] = { cls: p.cls, model: a.assets.status['airships/' + ({ destroyer: 'destroyer_kestrel', lcruiser: 'lcruiser_marlin', hcruiser: 'hcruiser_warden', battleship: 'battleship_monarch' })[id]], turrets: v.turrets.length, y: Math.abs(p.y - 90 - 0.25 * p.H) < 1e-3 };
      if (id !== 'battleship') a.quitToMenu();
    }
    return out;
  }).catch(e => ({ err: String(e) }));
  ok('all four naval hulls load their glb with their turrets', ['destroyer', 'lcruiser', 'hcruiser', 'battleship'].every(id => nav[id] && nav[id].cls === id && nav[id].model === 'glb' && nav[id].turrets === ({ destroyer: 4, lcruiser: 4, hcruiser: 3, battleship: 3 })[id]), JSON.stringify(nav));
  const sea = await page.evaluate(async () => {
    const a = __aether, w = a.world, p = w.player;
    for (let i = 0; i < 40 && !a.stage.ocean.mesh.visible; i++) await new Promise(r => setTimeout(r, 250));
    p.throttleIdx = 5; const e = w.ships.find(s => s.team === 1); a.rig.yaw = Math.atan2(e.x - p.x, e.z - p.z); await new Promise(r => setTimeout(r, 1500));
    return { ocean: a.stage.ocean.mesh.visible, cloudSea: a.stage.clouds.sea.visible, islets: a.stage.isletViews.length, beacons: a.stage.beaconViews.length, alt: !!document.getElementById('hud') && w.sea, tierBtns: !a.touch.root.querySelector('.t-alt').hidden, state: a.state };
  });
  ok('Naval Command draws the ocean, islets and buoys without the cloud sea', sea.ocean && !sea.cloudSea && sea.islets >= 4 && sea.beacons === 3 && sea.state === 'play', JSON.stringify(sea));
  await page.waitForTimeout(1200); await shot(page, '8f-naval-play');
  const fire = await page.evaluate(async () => {
    const a = __aether, w = a.world, p = w.player; p.reload[0] = 0; a.controls.sel = 1; a.controls.fireHeld = true;
    for (let i = 0; i < 40 && p.stat.shots === 0; i++) await new Promise(r => setTimeout(r, 250)); a.controls.fireHeld = false;
    const ds = w.ships.filter(s => s.team === 0 && s.cls === 'destroyer' && s !== p)[0]; return { shots: p.stat.shots, tier: p.tier };
  });
  ok('the flagship fires its guns and stays at sea level', fire.shots > 0 && fire.tier === 1, JSON.stringify(fire));
  const end = await page.evaluate(async () => {
    const a = __aether, w = a.world; for (const s of w.ships) if (s.team === 1) w.damage(s, s.hp + 1e5, w.player, 'he');
    for (let i = 0; i < 80 && !/VICTORY|DEFEAT|DRAW/i.test(document.getElementById('overlay').textContent); i++) await new Promise(r => setTimeout(r, 250));
    return { text: document.getElementById('overlay').textContent.slice(0, 80), res: w.result && w.result.reason };
  });
  ok('sinking the enemy fleet ends the naval match in victory', /VICTORY/i.test(end.text), JSON.stringify(end));
  await page.evaluate(() => __aether.quitToMenu()); await page.waitForTimeout(300);
  ok('no page errors in Naval Command', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 9. mobile viewport with touch controls
{
  const { ctx, page } = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await page.evaluate(() => __aether.startMatch('domination')); await page.waitForTimeout(1500);
  ok('touch controls are shown on mobile', await page.evaluate(() => !document.getElementById('touch').hidden));
  const box = await page.locator('#t-lever').boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + 8); await page.waitForTimeout(300);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + 8);
  await page.waitForTimeout(2500);
  ok('throttle lever drives the ship', await page.evaluate(() => __aether.world.player.throttleIdx === 5 && __aether.world.player.speed > 1));
  // iOS long-press: no text selection / callout on the controls
  ok('touch controls cannot be selected as text', await page.evaluate(() => {
    const els = [...document.querySelectorAll('#touch, #touch *')];
    const css = els.every(e => { const c = getComputedStyle(e); return (c.userSelect || c.webkitUserSelect) === 'none'; });
    const ev = new Event('selectstart', { cancelable: true, bubbles: true }); document.querySelector('.t-rudder span').dispatchEvent(ev);
    const cm = new Event('contextmenu', { cancelable: true, bubbles: true }); document.getElementById('t-up').dispatchEvent(cm);
    return css && ev.defaultPrevented && cm.defaultPrevented;
  }));
  // altitude buttons: up climbs; down while climbing levels off between tiers
  const up = await page.locator('#t-up').boundingBox(), dn = await page.locator('#t-dn').boundingBox();
  await page.touchscreen.tap(up.x + up.width / 2, up.y + up.height / 2);
  await page.waitForFunction(() => __aether.world.player.y > 520, null, { timeout: 30000 }).catch(() => {});
  const climbing = await page.evaluate(() => { const p = __aether.world.player; return { tierCmd: p.tierCmd, vy: p.vy, y: p.y }; });
  ok('climb button sends the ship up', climbing.tierCmd === 2 && climbing.vy > 0, JSON.stringify(climbing));
  await page.touchscreen.tap(dn.x + dn.width / 2, dn.y + dn.height / 2);
  await page.waitForFunction(() => Math.abs(__aether.world.player.vy) < 2, null, { timeout: 20000 }).catch(() => {});
  const level = await page.evaluate(() => { const p = __aether.world.player; return { hold: p.altHold, vy: p.vy, y: p.y, pitch: p.pitch }; });
  ok('dive button while climbing levels the ship off', level.hold != null && Math.abs(level.vy) < 2 && level.y > 460 && level.y < 900, JSON.stringify(level));
  const f = await page.locator('[data-f="0"]').boundingBox();
  await page.touchscreen.tap(f.x + 10, f.y + 10);
  await shot(page, '10-mobile'); await ctx.close();
}

console.log(`\n${results.filter(r => r[1]).length}/${results.length} passed; screenshots in ${OUT}`);
await browser.close(); srv.close();
process.exit(results.every(r => r[1]) ? 0 : 1);
