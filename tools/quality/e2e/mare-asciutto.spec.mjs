import { expect, test } from '@playwright/test';

/* MARE ASCIUTTO: a shot fired with two real fingers, the whole campaign through the real interface, layouts, daily mission, and no network. */
const APP = '/games/mare-asciutto/';
const URL_ = `${APP}?prova&q=bassa&seme=5&fermo`, KIT = process.env.MARE_BROWSER === 'webkit';
test.setTimeout(240_000);
test.use({ video: 'off', trace: 'off', viewport: { width: 844, height: 390 }, hasTouch: true, locale: 'it-IT', ...(KIT ? { browserName: 'webkit', permissions: [], launchOptions: { args: [] } } : {}) });

let errors;
test.beforeEach(async ({ page }) => { errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); });
test.afterEach(() => expect(errors).toEqual([]));
const open = async (page, url = URL_) => { await page.goto(url); await page.waitForFunction(() => globalThis.mare && globalThis.ready && document.querySelector('#load').classList.contains('off'), null, { timeout: 120_000 }); };
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
/* A 3D world may be drawn without a GPU here. The page is stepped by hand: same rules, same interface, few pictures. */
const drive = (page) => page.evaluate(async () => {
  const g = globalThis.mare, { Bot } = await import('/games/mare-asciutto/test/_bot.mjs'); g.manual = true; g.upright = true; g.opt.cam = false; const draw = g.engine.render.bind(g.engine); let n = 0, own = null, bot; g.engine.render = (dt, look) => { if (n % 700 === 0) draw(dt, look); else g.engine.cam.updateProjectionMatrix(); };
  g.input.read = () => { if (own !== g.S) { own = g.S; own.pick = globalThis.pick; bot = new Bot(g.S, { seed: 2, err: .12 }); } return bot.input(); };
  globalThis.run = async (max = 60_000) => { let last = performance.now(); for (let k = 0; k < max && g.state === 'play'; k++) { n++; g.frame(1 / 60); if (performance.now() - last > 200) { await new Promise((ok) => setTimeout(ok)); last = performance.now(); } } return { state: g.state, over: g.S.over, t: g.S.t }; };
});

test('two fingers: drag to aim, hold to breathe, release to fire, slide away to think again', async ({ page }) => {
  test.skip(KIT, 'raw touches need the Chromium protocol'); await open(page); const cdp = await page.context().newCDPSession(page), F = {}, send = (type, L) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: L }), all = () => Object.values(F);
  const down = (id, x, y) => { F[id] = { id, x, y }; return send('touchStart', all()); }, move = (id, x, y) => { F[id] = { id, x, y }; return send('touchMove', all()); }, up = (id) => { const q = F[id]; delete F[id]; return send('touchEnd', [q]); }, mid = async (s) => { const r = await page.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await page.evaluate(() => { mare.opt.cam = false; mare.manual = true; const f = mare.engine.render.bind(mare.engine); let n = 0; mare.engine.render = (a, b) => (n++ % 60 === 0 ? f(a, b) : mare.engine.cam.updateProjectionMatrix()); globalThis.go = (s) => { for (let i = 0; i < s * 60 && mare.state === 'play'; i++) mare.frame(1 / 60); }; });
  await click(page, '#menu [data-k=go]'); await expect(page.locator('#sheet')).toBeVisible(); await click(page, '#body [data-k=go]'); await page.waitForFunction(() => mare.state === 'play' && document.querySelector('#load').classList.contains('off'), null, { timeout: 90_000 }); await page.evaluate(() => go(.5));
  await down(1, ...await mid('#scope')); await up(1); await page.evaluate(() => go(.8)); expect(await page.evaluate(() => mare.S.gun.mode)).toBe('scope');
  const err = () => page.evaluate(() => { go(.12); const b = mare.S.V.bott.find((q) => !q.gone), a = mare.view.project(b.x, b.y + .36, b.z, {}), k = /translate\(([-\d.]+)px, ?([-\d.]+)px\)/.exec(document.querySelector('#mark').style.transform); return { x: a.x - k[1], y: a.y - k[2], good: document.querySelector('#mark').className, shots: mare.S.stats.shots, left: mare.S.V.bott.filter((q) => !q.gone).length }; });
  let X = 330, Y = 200; await down(1, X, Y); const steer = async (n = 60) => { let e; for (let i = 0; i < n; i++) { e = await err(); if (e.good === 'good' && Math.hypot(e.x, e.y) < 9) return e; X += Math.max(-50, Math.min(50, e.x * .45)); Y += Math.max(-50, Math.min(50, e.y * .45)); if (X < 40 || X > 560 || Y < 30 || Y > 360) { await up(1); X = 330; Y = 200; await down(1, X, Y); } else await move(1, X, Y); } return e; };
  expect((await steer()).good).toBe('good'); const [fx, fy] = await mid('#fire'); await down(2, fx, fy); await page.evaluate(() => go(.3)); await expect(page.locator('#cancel')).toBeVisible(); const [cx, cy] = await mid('#cancel'); await move(2, cx, cy); await up(2); await page.evaluate(() => go(.3)); expect((await err()).shots).toBe(0);
  await steer(); await down(2, fx, fy); await steer(); await up(2); await page.evaluate(() => go(1.2)); const e = await err(); expect(e.shots).toBe(1); expect(e.left).toBe(2); await up(1);
});

for (const [lang, pick, end] of [['it-IT', 'mare', 'mare'], ['en-GB', 'fonti', 'fonti']]) test.describe(lang, () => {
  test.use({ locale: lang });
  test(`the whole campaign, from the title to the ending (${end})`, async ({ page }) => {
    await open(page); await drive(page); await page.evaluate((p) => { globalThis.pick = p; }, pick); await click(page, '#menu [data-k=go]'); const seen = [];
    for (let i = 0; i < 8; i++) { await expect(page.locator('#body [data-k=go]')).toBeVisible(); let r; for (let k = 0; k < 4; k++) { await click(page, k ? '#body [data-k=again]' : '#body [data-k=go]'); await page.waitForFunction(() => mare.state === 'play' && document.querySelector('#load').classList.contains('off'), null, { timeout: 90_000 }); r = await page.evaluate(() => run()); expect(r.state).toBe('result'); if (r.over.how === 'win') break; } expect(r.over.how).toBe('win'); seen.push(await page.evaluate(() => mare.m.id)); if (i < 7) await click(page, '#body [data-k=next]'); }
    expect(seen).toEqual(['faro', 'convoglio', 'carovana', 'pilota', 'cieca', 'notte', 'gazza', 'lunga']); await expect(page.locator('.end p').first()).toBeVisible(); const s = await page.evaluate(() => JSON.parse(localStorage.getItem('mare-asciutto.save'))); expect(s.ends).toEqual([end]); expect(Object.keys(s.done)).toHaveLength(8); await click(page, '#body .main'); await page.waitForFunction(() => mare.state === 'title');
  });
});

test('the daily mission: locked at first, then the same all day, and its score is kept', async ({ page }) => {
  await open(page, URL_.replace('prova', 'prova&x')); await click(page, '#menu [data-k=daily]'); await expect(page.locator('#body .today')).toBeDisabled(); await page.evaluate(() => { mare.save.done = { faro: { score: 1, lamps: 1, time: 9 }, convoglio: { score: 1, lamps: 1, time: 9 } }; mare.shut(); }); await drive(page); await click(page, '#menu [data-k=daily]'); await expect(page.locator('#body [data-k]')).toHaveCount(7);
  await page.evaluate(async () => { const { bulletin } = await import('/games/mare-asciutto/src/data/daily.js'); mare.brief(null, bulletin('2027-01-19')); }); await click(page, '#body [data-k=go]'); await page.waitForFunction(() => mare.state === 'play' && document.querySelector('#load').classList.contains('off'), null, { timeout: 90_000 }); const r = await page.evaluate(() => run()); expect(r.over.how).toBe('win'); await expect(page.locator('#body [data-k=share]')).toBeVisible(); expect(await page.evaluate(() => mare.save.days['2027-01-19'])).toBeGreaterThan(1000);
});

test('leaving and coming back many times leaves nothing behind in memory', async ({ page }) => {
  await open(page); await drive(page); const seen = await page.evaluate(async () => { const { mission } = await import('/games/mare-asciutto/src/data/missions.js'), out = [], count = () => { const m = mare.engine.r.info.memory; return [m.geometries, m.textures]; }; for (let k = 0; k < 3; k++) { for (const id of ['convoglio', 'notte']) { await mare.play(mission(id)); for (let i = 0; i < 90; i++) mare.frame(1 / 30); } await mare.title(); out.push(count()); } return out; }); expect(seen[2][0] - seen[1][0]).toBeLessThan(6); expect(seen[2][1] - seen[1][1]).toBeLessThan(3);
});

for (const [w, h] of [[667, 375], [844, 390], [932, 430], [390, 844], [1280, 800]]) for (const lang of ['it', 'en']) test(`nothing overlaps or falls out, ${w}×${h} ${lang}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await open(page); const bad = await page.evaluate(async (lang) => {
    const { mission } = await import('/games/mare-asciutto/src/data/missions.js'), out = [], $ = (s) => document.querySelector(s); mare.manual = true; mare.engine.render = () => mare.engine.cam.updateProjectionMatrix(); mare.opt.lang = lang; mare.applyLang(); mare.hud.words(); mare.upright = true; const box = (e) => e.getBoundingClientRect(), shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box(e).width > 0;
    const inside = (name, list) => { for (const e of list) if (shown(e)) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${name}: ${e.id || e.dataset.act || e.dataset.k || e.className} outside ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); } }, apart = (name, list) => { const L = list.filter(shown); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = box(L[i]), b = box(L[j]), x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 3 && y > 3 && !L[i].contains(L[j]) && !L[j].contains(L[i])) out.push(`${name}: ${L[i].id || L[i].dataset.act} over ${L[j].id || L[j].dataset.act}`); } };
    await mare.title(); const h = $('#title h1'); if (h.scrollWidth > innerWidth - box(h).left) out.push('title cut'); inside('title', [...document.querySelectorAll('#title h1, #title button, #title a')]); apart('title', [...document.querySelectorAll('#title h1, #menu button, #title a')]);
    for (const lefty of [false, true]) { mare.opt.lefty = lefty; mare.applyOpt(); await mare.play(mission('convoglio')); for (const mode of ['hip', 'scope', 'glass']) { mare.input.read = () => ({ mode }); for (let i = 0; i < 25; i++) mare.frame(1 / 30); const L = [...document.querySelectorAll('#hud button, #goals, #alert')]; inside(`${mode}${lefty ? ' lefty' : ''}`, L); apart(`${mode}${lefty ? ' lefty' : ''}`, L); for (const b of document.querySelectorAll('#hud button')) if (shown(b) && Math.min(box(b).width, box(b).height) < 38) out.push(`${mode} small ${b.id || b.dataset.act}`); } }
    for (const open of [() => mare.chart(), () => mare.options(() => {}), () => mare.brief('lunga'), () => mare.daily()]) { await open(); const p = $('.panel'), r = box(p); if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || $('#body').scrollWidth > $('#body').clientWidth + 1) out.push(`sheet ${$('#sheett').textContent}`); for (const e of $('#body').querySelectorAll('button')) if (e.scrollWidth > e.clientWidth + 2) out.push(`cut: ${e.textContent.slice(0, 30)}`); } return out;
  }, lang); expect(bad).toEqual([]);
});

test('after the first visit it plays without a network, and leaves other games alone', async ({ page, context }) => {
  test.skip(KIT, 'Playwright serves no worker to WebKit when offline'); await page.goto(`${APP}?q=bassa`); await page.evaluate(() => caches.open('rasputin--9.9.9--x')); await page.waitForFunction(() => document.querySelector('#load').classList.contains('off'), null, { timeout: 120_000 }); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await expect.poll(() => page.evaluate(async () => (await caches.keys()).some((k) => k.startsWith('mare-asciutto--')))).toBe(true); expect(await page.evaluate(() => caches.keys())).toContain('rasputin--9.9.9--x');
  const missing = await page.evaluate(async () => { const src = await (await fetch('sw.js')).text(), files = [...src.matchAll(/'([^'\n]+\.(?:js|glb|webp|png|json|css|html|webmanifest))'/g)].map((m) => m[1]), name = (await caches.keys()).find((k) => k.startsWith('mare-asciutto--')), c = await caches.open(name), out = []; for (const f of files) if (!await c.match(new URL(f, location.href), { ignoreSearch: true })) out.push(f); return { n: files.length, out }; }); expect(missing.n).toBeGreaterThan(80); expect(missing.out).toEqual([]);
  await context.setOffline(true); await page.reload(); await page.waitForFunction(() => document.querySelector('#load').classList.contains('off') && !document.querySelector('#title').hidden, null, { timeout: 120_000 }); await click(page, '#menu [data-k=go]'); await click(page, '#body [data-k=go]'); await expect(page.locator('#hud')).toBeVisible({ timeout: 90_000 }); await context.setOffline(false);
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  test('a real mouse and a real keyboard', async ({ page }) => {
    test.skip(KIT, 'the pointer is not captured in a headless WebKit'); await open(page, `${URL_}&tutto`); await page.evaluate(async () => { const { mission } = await import('/games/mare-asciutto/src/data/missions.js'); mare.opt.cam = false; await mare.play(mission('convoglio')); mare.manual = true; mare.engine.render = () => mare.engine.cam.updateProjectionMatrix(); globalThis.go = (s) => { for (let i = 0; i < s * 60; i++) mare.frame(1 / 60); }; });
    const go = (s) => page.evaluate((n) => go(n), s), gun = () => page.evaluate(() => ({ mode: mare.S.gun.mode, yaw: mare.S.gun.yaw, ammo: mare.S.gun.ammo, shots: mare.S.stats.shots, zoom: mare.S.gun.zoom, air: mare.S.gun.air, moving: mare.S.gun.moving, state: mare.state, kind: document.body.dataset.input }));
    await page.mouse.move(640, 330); await page.mouse.click(640, 330); await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id === 'stage' || mare.input.free === true)).toBe(true); await go(.2); expect((await gun()).shots).toBe(0);
    await page.mouse.click(640, 330, { button: 'right' }); await go(.8); const a = await gun(); expect(a.mode).toBe('scope'); expect(a.kind).toBe('keys'); await page.mouse.move(700, 340, { steps: 6 }); await go(.2); expect((await gun()).yaw).not.toBeCloseTo(a.yaw, 5);
    await page.mouse.wheel(0, -120); await go(.2); expect((await gun()).zoom).toBe(a.zoom + 1); await page.keyboard.down('ShiftLeft'); await go(.6); expect((await gun()).air).toBeLessThan(1); await page.mouse.down(); await page.mouse.up(); await go(.2); await page.keyboard.up('ShiftLeft'); expect((await gun()).shots).toBe(1); await go(2.5);
    await page.keyboard.press('Digit2'); await go(.8); expect((await gun()).ammo).toBe('punta'); await page.keyboard.press('KeyF'); await go(.2); expect((await gun()).shots).toBe(2); await page.keyboard.press('Space'); await go(.6); expect((await gun()).mode).toBe('hip'); await page.keyboard.press('KeyQ'); await go(.1); expect((await gun()).moving).toBeGreaterThan(0); await go(4); await page.keyboard.press('KeyP'); await go(.1); expect((await gun()).state).toBe('pause'); await expect(page.locator('#sheet')).toBeVisible();
  });
});
