#!/usr/bin/env node
/* The game in a real browser at phone size, driven by fingers: first start, walking, striking, talking,
 * resting, changing hour, reload and continue, no network, small and sideways screens, and the move
 * from 0.1.0.
 *   PLAYWRIGHT=/path/to/tools/quality node games/duat/test/browser/phone.mjs [chromium|webkit] [old-0.1.0-folder] */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), Q = process.env.PLAYWRIGHT || path.resolve(ROOT, '../../tools/quality');
const pw = createRequire(path.join(Q, 'package.json'))('playwright'), engine = process.argv[2] || 'chromium', OLD = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
let root = ROOT, up = true, sent = 0;
const server = http.createServer((q, r) => {
  if (!up) { r.destroy(); return; }
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  const b = fs.readFileSync(f); sent += b.length; r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(b);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const URL0 = `http://127.0.0.1:${server.address().port}/`, B = await pw[engine].launch(engine === 'chromium' ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] } : {});
let failed = 0; const t0 = Date.now();
const check = (name, ok, note = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${note !== '' ? ` (${note})` : ''}`); if (!ok) failed++; };
const phone = (o = {}) => B.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'it-IT', ...o });
const errs = [], watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|network/i.test(m.text())) errs.push(m.text()); }); return p; };
const ready = p => p.waitForFunction(() => window.duat && !document.getElementById('boot') && !document.getElementById('title').hidden, null, { timeout: 15000 });
/* fingers: real touch events on what is under the point */
const finger = (p, type, x, y, id = 1) => p.evaluate(({ type, x, y, id }) => { const at = type === 'pointerdown' ? document.elementFromPoint(x, y) : globalThis[`__f${id}`] || document.elementFromPoint(x, y); if (type === 'pointerdown') globalThis[`__f${id}`] = at; at.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: type === 'pointermove' ? -1 : 0 })); return at.id || at.className || at.tagName; }, { type, x, y, id });
const S = p => p.evaluate(() => { const J = duat.J; return J && { x: J.p.x, z: J.p.z, zone: J.zone.id, st: J.p.state, ui: J.ui?.kind, hp: J.p.hp, mode: J.mode, flask: J.p.flasks }; });
const quiet = async p => { for (let i = 0; i < 60; i++) { const s = await S(p); if (!s?.ui) return; const b = p.locator('#dlg-choices button, #sheet button.close, #sheet [data-close]').first(); if (await b.isVisible().catch(() => false)) await b.tap({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(60); } };
try {
  const C = await phone(), p = watch(await C.newPage());
  let t = Date.now(); await p.goto(`${URL0}?dev`); await ready(p); check('starts', true, `${Date.now() - t} ms, ${(sent / 1048576).toFixed(1)} MB sent`);
  check('Italian by default here', /Nuov|Inizia|Notte/i.test(await p.locator('#title-menu').innerText()), (await p.locator('#title-menu').innerText()).split('\n')[0]);
  check('zoom allowed', !/user-scalable|maximum-scale/.test(await p.locator('meta[name=viewport]').getAttribute('content')));
  await p.locator('#title-menu button').first().tap(); await p.waitForTimeout(500);
  if (!(await S(p)) || (await p.evaluate(() => !document.getElementById('sheet').hidden))) await p.locator('#sheet button').nth(1).tap().catch(() => {});
  await p.waitForFunction(() => duat.J && duat.J.zone.id === 'shore' && !duat.dev.busy, null, { timeout: 20000 }); await p.waitForTimeout(900); await quiet(p);
  const raw = []; await p.evaluate(() => { duat.J.ui = null; }); await finger(p, 'pointerdown', (await p.locator('.pause').boundingBox()).x + 15, (await p.locator('.pause').boundingBox()).y + 15, 4); await p.waitForTimeout(250); for (const i of [2, 3, 4]) { await p.locator('#sheet button').nth(i).tap().catch(() => {}); await p.waitForTimeout(150); raw.push(...((await p.locator('#sheet').innerText()).match(/\b(ui|set|btn|title|codex|act|diff|tier)\.\w+/g) || [])); await p.evaluate(() => document.querySelector('#sheet button')?.click()); await p.waitForTimeout(120); } await p.evaluate(() => duat.resume()); await p.waitForTimeout(200); check('no raw keys in the menus', raw.length === 0, raw.join());
  const a = await S(p); await finger(p, 'pointerdown', 90, 640); await finger(p, 'pointermove', 90, 570); await p.waitForTimeout(1500); await finger(p, 'pointerup', 90, 570); const b = await S(p);
  check('the left thumb walks', Math.hypot(b.x - a.x, b.z - a.z) > 2, Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) + ' m');
  await quiet(p); const y0 = await p.evaluate(() => duat.dev.view.s.yaw); await finger(p, 'pointerdown', 300, 330, 2); for (let i = 1; i < 8; i++) await finger(p, 'pointermove', 300 - i * 12, 330, 2); await finger(p, 'pointerup', 216, 330, 2); await p.waitForTimeout(150); check('the right thumb turns the view', Math.abs(await p.evaluate(() => duat.dev.view.s.yaw) - y0) > 0.15);
  const press = async sel => { const r = await p.locator(sel).boundingBox(); await finger(p, 'pointerdown', r.x + r.width / 2, r.y + r.height / 2, 3); await p.waitForTimeout(60); const st = await p.evaluate(async () => { for (let i = 0; i < 12; i++) { if (duat.J.p.state !== 'idle') return duat.J.p.state; await new Promise(r => setTimeout(r, 16)); } return duat.J.p.state; }); await finger(p, 'pointerup', r.x + r.width / 2, r.y + r.height / 2, 3); await p.waitForTimeout(750); const late = await S(p); return st === 'idle' ? late.st : st; };
  const pad = await p.$$eval('#pad button', l => l.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.act, Math.round(Math.min(r.width, r.height)), r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0]; }));
  check('buttons are thumb-sized and on screen', pad.every(q => q[1] >= 44 && q[2]), pad.map(q => q.slice(0, 2).join(' ')).join(', '));
  const did = {}; for (const act of ['attack', 'dodge', 'guard', 'flask']) { await quiet(p); did[act] = await press(`#pad [data-act=${act}]`); } check('each button acts', !Object.entries(did).some(([, v]) => v === 'idle'), JSON.stringify(did));
  await quiet(p); await p.evaluate(() => { const J = duat.J, b = J.zone.braziers[0]; const c = J.npcs.find(n => n.id === 'behemoth') || { x: b.x, z: b.z - 1 }, d = Math.hypot(c.x - b.x, c.z - b.z) || 1; J.p.x = b.x - (c.x - b.x) / d * 1.7; J.p.z = b.z - (c.z - b.z) / d * 1.7; }); await p.waitForTimeout(400); await p.locator('#prompt').tap(); await p.waitForTimeout(700); check('the prompt opens the brazier', (await S(p)).ui === 'brazier', (await S(p)).ui);
  const fit = await p.evaluate(() => { const r = document.getElementById('sheet').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }); check('the sheet fits the screen', fit);
  await p.evaluate(async () => { duat.J.ui = null; duat.ui(); const e = duat.J.zone.exits[0]; duat.J.state.flags.lit_b1 = true; for (const g of duat.J.zone.gates || []) duat.J.world.boxes.filter(b => b.id === `gate:${g.id}`).forEach(b => { b.off = true; }); duat.J.p.x = (e.minX + e.maxX) / 2; duat.J.p.z = e.minZ - 0.6; }); await quiet(p); await p.evaluate(() => { duat.dev.view.s.yaw = 0; }); await finger(p, 'pointerdown', 90, 640); await finger(p, 'pointermove', 90, 560);
  await p.waitForFunction(() => duat.J.zone.id === 'isfet', null, { timeout: 15000 }).catch(() => {}); await finger(p, 'pointerup', 90, 560); check('walking through the exit opens the next hour', (await S(p)).zone === 'isfet', (await S(p)).zone);
  await p.waitForTimeout(500); await p.evaluate(() => { duat.J.ui = null; duat.J.persist(); duat.J.state.ka = 77; duat.J.persist(); }); 
  await p.evaluate(() => navigator.serviceWorker.ready.then(r => { return new Promise(ok => { navigator.serviceWorker.addEventListener('message', e => ok(e.data)); r.active.postMessage('fill'); setTimeout(ok, 15000); }); })).then(m => check('the whole night is stored', m?.offline === true, JSON.stringify(m)));
  await p.reload(); await ready(p); await p.locator('#title-menu button').first().tap(); await p.waitForFunction(() => duat.J && !duat.dev.busy && duat.J.mode === 'play', null, { timeout: 15000 }); check('reload and continue', (await p.evaluate(() => duat.J.state.ka)) === 77);
  up = false; server.closeAllConnections?.(); await p.reload(); await ready(p).then(() => check('starts with no network', true), e => check('starts with no network', false, e.message.slice(0, 80)));
  await p.locator('#title-menu button').first().tap(); await p.waitForFunction(() => duat.J && !duat.dev.busy, null, { timeout: 15000 }); const far = await p.evaluate(async () => { const out = []; for (const z of ['thoth', 'scales']) { duat.J.ui = null; await duat.go(() => duat.J.load(z), z); out.push(duat.J.zone.id); } return out.join(); }); check('distant hours open with no network', far === 'thoth,scales', far); up = true;
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); const land = await p.evaluate(() => { duat.J.ui = null; duat.ui(); const l = [...document.querySelectorAll('#pad button, #bars, .pause')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); return l.every(r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight); }); check('sideways, everything stays on screen', land);
  await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(400); const small = await p.evaluate(() => { const l = [...document.querySelectorAll('#pad button, #bars, .pause')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); return l.every(r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight); }); check('a very small phone too', small);
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { duat.settings.left = true; duat.applySettings(); }); await p.waitForTimeout(200); const left = await p.locator('#pad [data-act=attack]').boundingBox(); check('left-handed: the sword moves to the left', left.x + left.width / 2 < 195, Math.round(left.x));
  await C.close();
  if (OLD) { root = path.resolve(OLD); const D = await phone(), o = await D.newPage(); await o.goto(URL0); await o.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 }).catch(() => {}); await o.evaluate(() => localStorage.setItem('duat.save.v1', JSON.stringify({ v: 1, zone: 'isfet', brazier: 'b2', stats: { vitality: 4, endurance: 3, strength: 5, maat: 1 }, ka: 310, heart: 2, deeds: {}, flags: { lit_b1: true, lit_b2: true }, items: [], amulets: [], weapons: ['khopesh'], altars: [] }))); const names = await o.evaluate(() => caches.keys()); root = ROOT; watch(o); await o.goto(`${URL0}?dev`); await ready(o).then(() => check('0.1.0 gives way to the new version', true, names.join()), e => check('0.1.0 gives way to the new version', false, e.message.slice(0, 90)));
    const left = await o.evaluate(() => caches.keys()); check('its cache is gone', left.length === 1 && !left.some(n => n.includes('0.1.0')), left.join()); await o.locator('#title-menu button').first().tap(); await o.waitForFunction(() => duat.J && !duat.dev.busy, null, { timeout: 15000 }).catch(() => {}); const s = await o.evaluate(() => duat.J && { z: duat.J.zone.id, v: duat.J.state.stats.strength }); check('its save goes on', s?.z === 'isfet' && s.v === 5, JSON.stringify(s)); await D.close(); }
  check('no errors in the page', errs.length === 0, [...new Set(errs)].slice(0, 3).join(' | ').slice(0, 400));
} catch (e) { check('the run reached its end', false, e.message.slice(0, 400)); } finally { await B.close(); server.close(); }
console.log(`${engine}: ${failed ? `${failed} failed` : 'all passed'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(failed ? 1 : 0);
