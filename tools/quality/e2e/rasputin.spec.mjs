import { expect, test } from '@playwright/test';

/* RASPUTIN: the lesson with real touches, the whole story through the real interface, reload, layouts, sound, and no network. */
const APP = '/games/rasputin/';
const URL_ = `${APP}?prova&q=bassa&seme=5`;
test.setTimeout(240_000);
test.use({ video: 'off', trace: 'off', viewport: { width: 844, height: 390 }, hasTouch: true, locale: 'it-IT' });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));
const open = async (page, url = URL_) => { await page.goto(url); await page.waitForFunction(() => globalThis.ras && globalThis.ready && document.querySelector('#load').classList.contains('off'), null, { timeout: 120_000 }); };
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
/* A 3D world may be drawn without a GPU here. The page is stepped by hand: same rules, same interface, few pictures. */
const drive = (page) => page.evaluate(async () => {
  const g = globalThis.ras, { Bot } = await import('/games/rasputin/test/_bot.mjs'); g.manual = true; g.opt.hints = false; const draw = g.view.frame.bind(g.view); let n = 0, bot = null, own = null;
  g.view.frame = (S, dt) => { g.view.stop = 0; if (n % 900 === 0) draw(S, dt); }; g.input.read = () => { if (own !== g.S) { own = g.S; bot = new Bot(g.S, { seed: 3 }); } return bot.input(); };
  globalThis.run = async (until, max = 200_000) => { const seen = new Set(), $ = (s) => document.querySelector(s); let deaths = 0; for (let k = 0; k < max; k++) {
    if (until()) break; n++; if (g.state === 'fight') g.frame(1 / 60); else { await new Promise((ok) => setTimeout(ok, 4)); if (g.state === 'talk' && !$('#talk').hidden) { const c = $('#choices button'); if (c) { const want = [...document.querySelectorAll('#choices button')].find((b) => (globalThis.picks || []).includes(b.dataset.v)) || c; seen.add(`choice:${want.dataset.v}`); want.click(); } else { seen.add($('#line').textContent); g.finish?.(); g.tapTalk?.(); } } else if (g.state === 'hub') { seen.add(`hub:${g.save.run.place}`); $('#body [data-b]:not([disabled])')?.click(); $('#body .row:last-child .main').click(); } else if (g.state === 'sheet' && g.S.over) { deaths++; $('#body .main').click(); } } if (n % 240 === 0) await new Promise((ok) => setTimeout(ok)); } return { seen: [...seen], deaths, state: g.state, place: g.save.run?.place, zone: g.save.run?.zone, stage: g.save.run?.stage, title: $('#sheettitle').textContent, ends: g.save.ends }; };
});

for (const [lang, picks, ending, title] of [['it-IT', ['carica', 'copia', 'libera', 'suona', 'no'], 'no', 'Il paese che non dormiva'], ['en-GB', ['tieni', 'ferma', 'trono'], 'trono', 'His Majesty Rasputin'], ['en-US', ['tieni', 'segreto', 'libera', 'ferma', 'si'], 'si', 'A death on time']]) {
  test.describe(lang, () => {
    test.use({ locale: lang });
    test(`the whole story, from the title to the ending (${ending})`, async ({ page }) => {
      await open(page); await drive(page); await click(page, '#menu [data-k=fresh]'); await page.evaluate((p) => { globalThis.picks = p; document.querySelector('#body [data-d=facile]').click(); }, picks);
      const r = await page.evaluate(() => globalThis.run(() => ras.state === 'sheet' && !ras.S.over && !!document.querySelector('.ending')));
      expect(r.title).toBe(title); expect(r.ends).toEqual([ending]); expect(r.seen.filter((s) => s.startsWith('hub:'))).toHaveLength(4); for (const p of picks) expect(r.seen).toContain(`choice:${p}`);
      expect(r.seen.filter((s) => s.length > 14).length).toBeGreaterThan(50); expect(await page.evaluate(() => document.querySelector('.ending').textContent)).toMatch(lang === 'it-IT' ? /pura invenzione/ : /entirely made up/);
      await click(page, '#body .main'); await page.waitForFunction(() => ras.state === 'title'); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rasputin.save')))).toMatchObject({ run: null, ends: [ending] }); expect(await page.evaluate(() => ras.save.album.length)).toBe(13);
    });
  });
}

/* Nothing stepped by hand here: the real loop keeps drawing while places are swapped underneath it. */
test('travelling through the places with the loop running leaves nothing behind', async ({ page }) => {
  await open(page); const mem = () => page.evaluate(() => { const m = ras.engine.r.info.memory; return [ras.S.place.id, m.geometries, m.textures]; }), seen = []; await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'); ras.save.run = Object.assign(newRun('normale'), { stage: 'hub', learned: true }); ras.hub(); });
  for (const id of ['canali', 'treno', 'torre', 'caldaia']) { await click(page, '#body .row:last-child .main'); await page.waitForFunction((p) => ras.S.place.id === p && ras.state === 'talk', id, { timeout: 60_000 }); await page.locator('#skip').click(); await page.waitForFunction(() => ras.state === 'fight' && ras.S.t > .3, null, { timeout: 60_000 }); seen.push(await mem()); await page.evaluate(() => { if (ras.save.run.place < 4) { ras.save.run.stage = 'hub'; ras.hub(); } }); }
  await page.evaluate(() => { ras.save.run.choice.fine = 'si'; ras.ending('si'); }); await click(page, '#body .main'); await page.waitForFunction(() => ras.state === 'title' && ras.S.place.id === 'palazzo', null, { timeout: 60_000 }); await page.waitForTimeout(500); seen.push(await mem());
  await click(page, '#menu [data-k=fresh]'); await click(page, '#body [data-d=facile]'); await page.waitForFunction(() => ras.state === 'talk', null, { timeout: 60_000 }); await page.waitForTimeout(500); seen.push(await mem()); console.log(JSON.stringify(seen)); const [a, b] = [seen.at(-2), seen.at(-1)]; expect(b[1] - a[1]).toBeLessThan(12); expect(b[2] - a[2]).toBeLessThan(4); expect(Math.max(...seen.map((s) => s[2]))).toBeLessThan(90);
});

for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) test(`the boss stands in the picture while it speaks, ${size.width} wide`, async ({ page }) => {
  { await page.setViewportSize(size); await open(page);
    for (const place of [0, 2, 4]) { const at = await page.evaluate(async (place) => { const { newRun } = await import('/games/rasputin/src/app/run.js'); ras.save.run = Object.assign(newRun('normale'), { stage: 'fight', learned: true, place }); ras.manual = true; await ras.scene(place, 3); ras.play(); for (let i = 0; i < 40; i++) ras.frame(1 / 30); const b = ras.S.boss, v = ras.engine.cam.position.clone().set(b.x, 1.7, b.z).project(ras.engine.cam); return [ras.state, Math.abs(v.x), v.y, v.z]; }, place); expect(at[0]).toBe('talk'); expect(at[1]).toBeLessThan(.6); expect(at[2]).toBeGreaterThan(-.4); expect(at[2]).toBeLessThan(.9); expect(at[3]).toBeLessThan(1); } }
});

for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) test(`every guest stands beside Rasputin, clear of the words, and leaves before the fight, ${size.width} wide`, async ({ page }) => {
  await page.setViewportSize(size); await open(page);
  const got = await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'), { GUESTS } = await import('/games/rasputin/src/data/story.js'), { PLACES } = await import('/games/rasputin/src/data/places.js'), out = []; ras.manual = true;
    for (const [key, who] of Object.entries(GUESTS)) { const [id, when] = key.split('.'), place = PLACES.findIndex((p) => p.id === id); ras.save.run = Object.assign(newRun('normale'), { place, learned: true, choice: {} }); await ras.scene(place, when === 'end' ? 3 : 0); let done = false; ras.talk(key, () => { done = true; }); for (let n = 0; n < 60 && !ras.view.guest; n++) { const c = document.querySelector('#choices button'); if (c) c.click(); else { ras.finish?.(); ras.tapTalk?.(); } }
      const g = ras.view.guest; for (let i = 0; i < 3; i++) ras.frame(1 / 30); const box = document.querySelector('#talk .box').getBoundingClientRect(), at = (o) => { const v = ras.engine.cam.position.clone().set(o.x, 1.7, o.z).project(ras.engine.cam); return [v.x, (1 - v.y) / 2 * innerHeight]; }, a = at(g), b = at(ras.S.p), foes = ras.S.foes.length; for (let n = 0; n < 6 && !done; n++) (document.querySelector('#choices button') || document.querySelector('#skip')).click(); out.push({ key, who: g.name === who, x: Math.max(Math.abs(a[0]), Math.abs(b[0])), apart: Math.abs(a[0] - b[0]), clear: box.top - a[1], top: a[1], done, left: !ras.view.guest, foes }); } return out; });
  expect(got).toHaveLength(7); for (const g of got) { expect(g, g.key).toMatchObject({ who: true, done: true, left: true }); expect(g.x, g.key).toBeLessThan(.9); expect(g.apart, g.key).toBeGreaterThan(.25); expect(g.clear, g.key).toBeGreaterThan(40); expect(g.top, g.key).toBeGreaterThan(20); }
});

for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) test(`the rooms with a task say what to do, show it, and end when it is done, ${size.width} wide`, async ({ page }) => {
  await page.setViewportSize(size); await open(page);
  const got = await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'), { PLACES } = await import('/games/rasputin/src/data/places.js'), { Bot } = await import('/games/rasputin/test/_bot.mjs'), out = [], $ = (s) => document.querySelector(s), box = (s) => { const r = $(s).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }; ras.manual = true; const draw = ras.view.frame.bind(ras.view); let n = 0; ras.view.frame = (S, dt) => { ras.view.stop = 0; if (n++ % 150 === 0) draw(S, dt); };
    for (const [place, P] of PLACES.entries()) { const zone = P.zones.findIndex((z) => z.goal), kind = P.zones[zone].goal.kind; ras.save.run = Object.assign(newRun('facile'), { place, zone, learned: true, stage: 'fight' }); await ras.scene(place, zone); ras.play(); const S = ras.S, bot = new Bot(S, { seed: 3 }); ras.input.read = () => bot.input(); for (let i = 0; i < 30; i++) ras.frame(1 / 60); draw(S, 1 / 60);
      const o = { kind, tip: $('#tip').classList.contains('on') && $('#tip').textContent, name: $('#goalname').textContent, shown: !$('#goal').hidden, goal: box('#goal'), tipbox: box('#tip'), vitals: box('#hp'), pause: box('#pause'), pieces: ras.view.goals.m.size, of: S.goal.total }; for (let i = 0; i < 60 * 150 && !S.done && !S.over; i++) { ras.frame(1 / 60); if (i % 600 === 0) await new Promise((ok) => setTimeout(ok)); } for (let i = 0; i < 5; i++) ras.frame(1 / 60); out.push({ ...o, done: S.done, open: S.open, hidden: $('#goal').hidden, toast: $('#toast').textContent, saved: ras.save.run.zone === zone + 1, tipOff: !$('#tip').classList.contains('on') }); } return out; });
  expect(got.map((g) => g.kind)).toEqual(['carillon', 'argani', 'portali', 'leve', 'valvole']); const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
  for (const g of got) { expect(g, g.kind).toMatchObject({ shown: true, done: true, open: true, hidden: true, saved: true, tipOff: true }); expect(g.tip.length, g.kind).toBeGreaterThan(30); expect(g.pieces, g.kind).toBe(g.of); expect(g.toast, g.kind).toMatch(/^(Fine della musica|Il cancello si apre|Galleria!|La torre tace|Pressione domata)$/); for (const o of [g.vitals, g.pause, g.tipbox]) expect(apart(g.goal, o), `${g.kind} ${JSON.stringify([g.goal, o])}`).toBe(true); expect(g.goal.l).toBeGreaterThanOrEqual(0); expect(g.goal.r).toBeLessThanOrEqual(size.width); }
});

test('a piece of the task hidden by the buttons is pointed at from beside them', async ({ page }) => {
  await open(page); const r = await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'); ras.save.run = Object.assign(newRun('facile'), { place: 3, zone: 2, learned: true, stage: 'fight' }); ras.manual = true; await ras.scene(3, 2); ras.play(); const S = ras.S; S.send = () => {}; const q = S.goal.things.find((o) => o.n === 1), b = document.querySelector('#fire').getBoundingClientRect(), v = ras.engine.cam.position.clone(); ras.frame(1 / 60); S.hold = true; let best = 1e9, at = null;
    for (let x = -9; x <= 9; x += .5) for (let z = -44; z <= -30; z += .5) { v.set(x, 1, z).project(ras.engine.cam); const X = (v.x + 1) / 2 * innerWidth, Y = (1 - v.y) / 2 * innerHeight, d = Math.hypot(X - (b.left + b.right) / 2, Y - (b.top + b.bottom) / 2); if (d < best) { best = d; at = [x, z]; } } [q.x, q.z] = at; S.hold = false; ras.hud.edges(S, ras.engine.cam, v); const i = document.querySelector('#edges i.goal'), e = i && !i.hidden && i.getBoundingClientRect(), all = [...document.querySelectorAll('#fire,#dodge,#sp0,#sp1,#sp2')].map((o) => o.getBoundingClientRect().left); return { near: best, shown: !!e, x: e && (e.left + e.right) / 2, pad: Math.min(...all) }; });
  expect(r.near).toBeLessThan(60); expect(r.shown).toBe(true); expect(r.x).toBeLessThan(r.pad); expect(r.x).toBeGreaterThan(0);
});

test('the album opens from the title, the pause and the workshop, and goes back where it was', async ({ page }) => {
  await open(page); await page.evaluate(() => { ras.find('intro'); ras.find('palazzo.end'); }); await page.locator('#menu [data-k=album]').click(); await expect(page.locator('details.photo')).toHaveCount(3); await expect(page.locator('.photo.no')).toHaveCount(10); await expect(page.locator('details.photo em')).toHaveCount(3);
  await page.locator('[data-c=anastasia] summary').click(); await expect(page.locator('[data-c=anastasia] .gioco')).toBeVisible(); await expect(page.locator('[data-c=anastasia]')).toContainText('granduchessa'); await page.locator('#close').click(); await expect(page.locator('#sheet')).toBeHidden();
  await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'); ras.save.run = Object.assign(newRun('normale'), { learned: true, stage: 'fight' }); await ras.scene(0, 0); ras.play(); }); await page.locator('#pause').click(); const t = await page.locator('#sheettitle').textContent(); await page.getByRole('button', { name: 'Album', exact: true }).click(); await expect(page.locator('.album')).toBeVisible(); await page.locator('#close').click(); await expect(page.locator('#sheettitle')).toHaveText(t);
  await page.evaluate(() => { ras.save.run.stage = 'hub'; ras.hub(); }); await page.locator('#body').getByRole('button', { name: 'Album', exact: true }).click(); await expect(page.locator('.album')).toBeVisible(); await page.locator('#close').click(); await expect.poll(() => page.evaluate(() => ras.state)).toBe('hub'); await expect(page.locator('#body [data-b]').first()).toBeAttached();
});

test('in the workshop and on the last page every button can be scrolled to, however short the window', async ({ page }) => {
  await open(page); await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'); ras.save.run = Object.assign(newRun('normale'), { learned: true, stage: 'hub' }); });
  for (const [width, height] of [[844, 390], [667, 375], [375, 667], [390, 844]]) { await page.setViewportSize({ width, height }); expect(await page.evaluate(() => ['weapons', 'ending'].map((w) => { if (w === 'ending') { ras.save.run.choice.fine = 'no'; ras.ending('no'); } else { ras.save.run.stage = 'hub'; ras.hub(); } const b = document.querySelector('#body'); b.scrollTop = 1e6; return [...b.querySelectorAll('.btn')].at(-1).getBoundingClientRect().bottom <= innerHeight; })), `${width}x${height}`).toEqual([true, true]); }
});

test('the lesson, with two real thumbs', async ({ page }) => {
  await open(page); await click(page, '#menu [data-k=fresh]'); await click(page, '#body [data-d=normale]'); await page.waitForFunction(() => ras.state === 'talk', null, { timeout: 60_000 }); await page.locator('#skip').click(); await page.waitForFunction(() => ras.state === 'fight' && ras.tutor);
  const c = await page.context().newCDPSession(page), P = new Map(), send = (type) => c.send('Input.dispatchTouchEvent', { type, touchPoints: [...P].map(([id, [x, y]]) => ({ id, x, y })) }), down = (id, x, y) => { P.set(id, [x, y]); return send('touchStart'); }, move = (id, x, y) => { P.set(id, [x, y]); return send('touchMove'); }, up = (id) => { P.delete(id); return send('touchEnd'); };
  const at = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel), step = () => page.evaluate(() => (ras.tutor?.done ? 99 : ras.tutor?.i ?? 99));
  const start = await page.evaluate(() => [ras.S.p.x, ras.S.p.z]); await down(1, 160, 270); for (let k = 0; k < 40 && await step() < 1; k++) { await move(1, 160 + (k % 8 < 4 ? 55 : -55), 270); await page.waitForTimeout(350); } expect(await step()).toBeGreaterThanOrEqual(1); await up(1);
  expect(await page.evaluate(() => [ras.S.p.x, ras.S.p.z])).not.toEqual(start); for (let k = 0; k < 20 && await step() < 2; k++) { await down(2, ...(await at('#dodge'))); await up(2); await page.waitForTimeout(500); } expect(await step()).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => { ras.S.p.safe = 1e9; }); await down(1, 160, 270); await down(3, ...(await at('#fire'))); await expect.poll(step, { timeout: 60_000 }).toBeGreaterThanOrEqual(3); await up(3); await up(1); await page.evaluate(() => { ras.S.p.press = 85; ras.S.p.since = 0; ras.S.p.castGap = 0; }); for (let k = 0; k < 20 && await step() < 4; k++) { await down(4, ...(await at('#sp0'))); await up(4); await page.waitForTimeout(600); } expect(await step()).toBeGreaterThanOrEqual(4);
  await page.locator('#pause').click(); await expect(page.locator('#sheet')).toBeVisible(); const t = await page.evaluate(() => ras.S.t); await page.waitForTimeout(400); expect(await page.evaluate(() => ras.S.t)).toBe(t); await page.locator('#close').click(); await page.waitForFunction((t0) => ras.S.t > t0, t);
});

test('the game resumes from the room it was left in, with its workshop', async ({ page }) => {
  await open(page); await page.evaluate(() => localStorage.setItem('rasputin.save', JSON.stringify({ v: 1, opt: { lang: 'en' }, run: { diff: 'normale', place: 2, zone: 1, arms: ['obelisco', 'olga'], spells: ['gelo', 'cuore', 'fulmine'], up: { olga: 2 }, gold: 33, stage: 'fight', learned: true, choice: { chiave: 'tieni' } }, ends: ['si'] }))); await page.reload(); await page.waitForFunction(() => globalThis.ras && globalThis.ready && document.querySelector('#load').classList.contains('off'), null, { timeout: 120_000 });
  await expect(page.locator('#menu [data-k=go]')).toHaveText('Continue'); await click(page, '#menu [data-k=go]'); await page.waitForFunction(() => ras.state === 'fight', null, { timeout: 60_000 }); expect(await page.evaluate(() => [ras.S.place.id, ras.S.zi, ras.S.arms.join(), ras.save.run.gold])).toEqual(['treno', 1, 'obelisco,olga', 33]); await expect(page.locator('#gold')).toHaveText('33');
});

test('thumbs reach everything, upright and sideways, left-handed too', async ({ page }) => {
  await open(page); await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'); ras.save.run = Object.assign(newRun('normale'), { learned: true, stage: 'fight' }); await ras.scene(0, 0); ras.play(); });
  for (const [w, h] of [[844, 390], [667, 375], [390, 844], [375, 667], [820, 1180]]) for (const lefty of [false, true]) {
    await page.setViewportSize({ width: w, height: h }); await page.evaluate((l) => { ras.opt.lefty = l; ras.words(); }, lefty); await page.waitForTimeout(120);
    const bad = await page.evaluate(() => { const l = ['#fire', '#dodge', '#swap', '#sp0', '#sp1', '#sp2', '#pause'].map((s) => [s, document.querySelector(s).getBoundingClientRect()]), out = []; for (const [s, r] of l) { if (r.width < 44 || r.height < 44) out.push(`${s} small ${r.width}x${r.height}`); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${s} outside`); } for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const [a, p] = l[i], [b, q] = l[j], d = Math.hypot(p.left + p.width / 2 - q.left - q.width / 2, p.top + p.height / 2 - q.top - q.height / 2); if (d < (p.width + q.width) / 2 - 3) out.push(`${a} over ${b}`); } return out; }); expect(bad, `${w}x${h} ${lefty}`).toEqual([]);
    expect(await page.evaluate(() => document.querySelector('#fire').getBoundingClientRect().left > innerWidth / 2)).toBe(!lefty);
  }
});

test('the music and the loudest moments never clip, and are never silent', async ({ page }) => {
  await open(page); const r = await page.evaluate(async () => {
    const { Sound } = await import('/games/rasputin/src/audio/sound.js'), { SONGS, beat } = await import('/games/rasputin/src/audio/music.js'), out = {}; const measure = async (fill, sec = 8) => { const c = new OfflineAudioContext(2, 22050 * sec, 22050), s = new Sound({ music: 1, sound: 1 }, c); fill(s); const b = await c.startRendering(); let peak = 0, sum = 0; for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (!Number.isFinite(a)) return [NaN, NaN]; peak = Math.max(peak, a); sum += a * a; } } return [peak, Math.sqrt(sum / (22050 * sec * 2))]; };
    for (const id of Object.keys(SONGS)) out[id] = await measure((s) => { const g = SONGS[id], B = 60 / g.bpm; for (let k = 0; k * B < 7; k++) beat(g, k, 3, (n, m, t, d, v) => s.play(n, m, t, d, v, .05 + k * B)); });
    const S = { p: { x: 0 } }; out.fight = await measure((s) => { for (const e of [{ type: 'shot', arm: 'samovar', red: true }, { type: 'cannon' }, { type: 'blast' }, { type: 'cast', spell: 'fulmine', prodigy: true }, { type: 'refuse' }, { type: 'bossdown' }]) s.on(e, S); }, 4); return out;
  });
  for (const [k, [peak, rms]] of Object.entries(r)) { expect(peak, `${k} peak`).toBeLessThan(1); expect(rms, `${k} loudness`).toBeGreaterThan(.01); expect(rms, `${k} loudness`).toBeLessThan(.4); } test.info().annotations.push({ type: 'levels', description: JSON.stringify(r) }); console.log(JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map((x) => +x.toFixed(3))]))));
});

test('the music changes with the place, and every note is ready before the fight', async ({ page }) => {
  await open(page); await page.evaluate(() => ras.sound.unlock()); const songs = await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'), { SONGS } = await import('/games/rasputin/src/audio/music.js'), { PLACES } = await import('/games/rasputin/src/data/places.js'), out = []; ras.manual = true; const note = (missing) => out.push([ras.sound.id, missing]);
    for (let i = 0; i < PLACES.length; i++) { ras.save.run = Object.assign(newRun('normale'), { place: i, learned: true, stage: 'fight' }); await ras.scene(i, 0); ras.play(); note(ras.sound.list(SONGS[PLACES[i].id]).filter((q) => !ras.sound.bank.has(q)).length); } ras.save.run.place = 0; ras.save.run.stage = 'hub'; ras.hub(); note(0); return out; });
  expect(songs).toEqual([['palazzo', 0], ['canali', 0], ['treno', 0], ['torre', 0], ['caldaia', 0], ['bottega', 0]]);
});

test('after the first visit it works without a network, last place included', async ({ page, context }) => {
  await open(page, `${URL_}&sw`); await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 120_000 }); await context.setOffline(true); await page.reload(); await page.waitForFunction(() => globalThis.ras && globalThis.ready && document.querySelector('#load').classList.contains('off'), null, { timeout: 120_000 });
  expect(await page.evaluate(async () => { const { newRun } = await import('/games/rasputin/src/app/run.js'), { PLACES } = await import('/games/rasputin/src/data/places.js'); ras.manual = true; const ok = []; for (let i = 0; i < PLACES.length; i++) { ras.save.run = Object.assign(newRun('normale'), { place: i, learned: true, stage: 'fight' }); await ras.scene(i, 3); ras.view.frame(ras.S, .016); ok.push(ras.S.place.id); } return ok; })).toEqual(['palazzo', 'canali', 'treno', 'torre', 'caldaia']); await context.setOffline(false);
});
