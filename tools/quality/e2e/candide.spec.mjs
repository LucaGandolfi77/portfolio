import { expect, test } from '@playwright/test';
import { player } from '../../../games/candide/test/_player.mjs';

/* NOTRE JARDIN: every task done with a real finger, the whole book in two languages, reload, layouts, sound, and no network. */
const APP = '/games/candide/';
const URL_ = `${APP}?prova&nosw&seme=7`;
test.setTimeout(240_000);
test.use({ video: 'off', trace: 'off', viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'it-IT' });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));
const open = async (page, url = URL_) => { await page.goto(url); await page.waitForFunction(() => globalThis.ready, null, { timeout: 120_000 }); };
/* A 3D world may be drawn without a GPU here: same loop, same rules, one picture in thirty. The full pictures are checked by test/play.mjs. */
const thin = (page) => page.evaluate(() => { const r = can.stage.r, draw = r.render.bind(r); let n = 0; r.render = (...a) => { if (n++ % 30 === 0) draw(...a); }; });
const drive = async (page, read) => { await thin(page); await page.evaluate(player, read); await page.evaluate(async () => { globalThis.LL = await import('/games/candide/src/logic.js'); }); };
const ready = async (page, read = 'misto') => { await open(page); await drive(page, read); };
/* Runs the player inside the page until it says one of `stops`; returns everything it did. */
const run = (page, stops, max = 200_000) => page.evaluate(async ({ stops, max }) => { const seen = [], t = Date.now(); let idle = 0; while (Date.now() - t < max) { const r = globalThis.stepOnce(); if (r) { idle = 0; if (r !== 'hand' || stops.includes('hand')) seen.push(r); if (stops.some((s) => r.startsWith(s))) return seen; } else if (++idle > 3000) throw new Error('stuck after ' + seen.at(-1) + ' ' + can.mode + ' ' + document.querySelector('#dock').textContent.slice(0, 160)); await new Promise((ok) => setTimeout(ok, 10)); } throw new Error('too slow, last ' + seen.at(-1)); }, { stops, max });

for (const [locale, read, words] of [['it-IT', 'candide', 'Qui finisce il libro di Voltaire. L’orto no.'], ['en-GB', 'martin', 'Here Voltaire’s book ends. The garden does not.']]) {
  test.describe(locale, () => {
    test.use({ locale });
    test(`the whole book, from the first weed to the letter (${read})`, async ({ page }) => {
      await ready(page, read); const seen = await run(page, ['say:« Cela est bien dit']); await page.waitForSelector('.ending'); expect(await page.locator('#body').textContent()).toContain(words); expect(await page.evaluate(() => document.querySelector('html').lang)).toBe(locale.slice(0, 2));
      for (const id of ['vestfalia', 'olanda', 'lisbona', 'paraguay', 'eldorado', 'surinam', 'parigi', 'venezia']) expect(seen).toContain(`open-${id}`);
      const said = seen.filter((s) => s.startsWith('say:')); expect(said.length).toBeGreaterThan(150); expect(said.join('\n')).toContain('il faut cultiver notre jardin'); expect(said.join('\n')).not.toMatch(/undefined|\[object|\bnull\b/);
      const kinds = await page.evaluate(() => can.state.beds.map((b) => LL.kind(b.plant))); expect(kinds.filter((k) => k === { candide: 'p', martin: 'h' }[read]).length).toBeGreaterThan(3); const more = await run(page, ['END']); expect(more).toContain('garden-end'); const s = await page.evaluate(() => JSON.parse(JSON.stringify(can.state))); expect(s.end.kind).toBe(read); expect(s.letter).toBe(true); expect(s.quotes.length).toBeGreaterThan(70); expect(s.sold).toBeGreaterThan(2); expect(s.orn.length).toBeGreaterThan(0); expect(s.dishes.length).toBeGreaterThan(4); expect(seen).toContain('dug');
     
    });
  });
}

/* ---------- real fingers ---------- */
const fingers = async (page) => {
  const c = await page.context().newCDPSession(page), send = (type, at) => c.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ id: 1, x: at[0], y: at[1] }] : [] }), rest = (n = 60) => page.waitForTimeout(n);
  const free = async ([x, y]) => { const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y]); expect(top, `a finger at ${x},${y} reaches the scene`).toBe('stage'); };
  const drag = async (list, step = 6) => { await free(list[0]); await send('touchStart', list[0]); for (let i = 1; i < list.length; i++) for (let k = 1; k <= step; k++) { const [a, b] = [list[i - 1], list[i]]; await send('touchMove', [a[0] + (b[0] - a[0]) * k / step, a[1] + (b[1] - a[1]) * k / step]); await rest(16); } await send('touchEnd'); await rest(); };
  const tap = async (at) => { await free(at); await send('touchStart', at); await rest(20); await send('touchEnd'); await rest(); };
  return { drag, tap, rest };
};
const at = (page, what) => page.evaluate((w) => { const d = can.d, s = (o, up = 0) => { const p = can.stage.screen(d.world(o, up)); return [p.x, p.y]; }; if (typeof w === 'number') { const h = d.handles[w]; return h ? s(h.o, h.up ?? .12) : null; } if (Array.isArray(w)) { const p = can.stage.screen(w); return [p.x, p.y]; } return s(d.A[w] || d.N[w], .1); }, what);
const bedAt = (page, i) => page.evaluate(async (i) => { const { BEDS } = await import('/games/candide/src/render/garden.js'), p = can.stage.screen([BEDS[i][0], .2, BEDS[i][1]]); return [p.x, p.y]; }, i);
/* The camera glides: like a person, aim only when the picture stands still. Here it is brought there at once. */
const settled = (page) => page.evaluate(() => { const S = can.stage; S.shot.cut = true; S.fit(); S.render(0); S.cam.updateMatrixWorld(); });
const still = async (page, i) => { await settled(page); return bedAt(page, i); };
const count = (page) => page.evaluate(() => can.d?.handles.length ?? 0), asked = (page) => page.evaluate(() => document.querySelector('#dock [data-help]') ? document.querySelector('#dock .line').textContent : null);

for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) test(`every task answers to a finger, ${size.width} wide`, async ({ page }) => {
  await page.setViewportSize(size); await ready(page); const F = await fingers(page), done = {}; await page.evaluate(() => { globalThis.byHand = true; globalThis.birds = []; const p = can.audio.play.bind(can.audio); can.audio.play = (id, k) => { if (id === 'bird') birds.push(k); return p(id, k); }; });
  const HAND = {
    vestfalia: async (n) => { if (n < 3) return F.drag([await at(page, 0), await at(page, ['x_occhiali', 'x_calze', 'x_castello'][n])]); return F.drag([await at(page, 0), await at(page, 'cunegonde')]); },
    olanda: async (n, text) => { if (/tamburini/.test(text)) return F.tap(await at(page, 0)); if (/porta/.test(text)) return F.tap(await at(page, 0)); const a = await at(page, 0), l = await at(page, [-.8, .9, .25]), r = await at(page, [.8, .9, .25]); return F.drag([a, Math.abs(a[0] - l[0]) < Math.abs(a[0] - r[0]) ? [r[0], a[1]] : [l[0], a[1]]]); },
    lisbona: async (n, text) => { if (/pietre/.test(text)) { const a = await at(page, 0); return F.drag([a, [a[0] + (a[0] > 120 ? -75 : 75), a[1] + 8]]); } if (/ciotola/.test(text)) { const who = ['bimba', 'nonno', 'donna'], k = done.water = (done.water ?? -1) + 1; return F.drag([await at(page, 0), await at(page, [1.85, .5, -.35]), await at(page, who[k % 3])], 10); } return F.tap(await at(page, 0)); },
    paraguay: async () => { const want = await page.evaluate(() => { const b = globalThis.birds; globalThis.birds = []; return b; }); for (const i of want) { await F.tap(await at(page, i)); await F.rest(90); } await page.evaluate((n) => { globalThis.birds.splice(0, n); }, want.length); },
    eldorado: async (n, text) => { if (/canoa/.test(text)) { const y = size.height * .3; return F.drag([[size.width * .2, y], [size.width * .5, y], [size.width * .3, y]], 12); } const a = await at(page, 0); return F.drag([a, [a[0], a[1] - 70]]); },
    surinam: async (n, text) => (/ciotola/.test(text) ? F.drag([await at(page, 0), await at(page, [.5, .1, .9])]) : F.tap(await at(page, 0))),
    parigi: async (n, text) => { if (/orecchio/.test(text)) { const m = await count(page); for (let i = m - 1; i >= 0; i--) { const p = await at(page, i); if (p && await asked(page)) await F.tap(p); } return; } return n % 2 ? F.tap(await at(page, 1)) : F.drag([await at(page, 3), await at(page, 1)]); },
    venezia: async (n, text) => (/diamante/.test(text) ? F.drag([await at(page, 0), await at(page, 'teodoro')]) : F.tap(await at(page, 0)))
  };
  for (const id of Object.keys(HAND)) { await run(page, [`open-${id}`]); let n = 0, tries = 0, last = null; for (;;) {
    const r = (await run(page, ['hand', 'eat-'])).at(-1); if (r !== 'hand') break; await settled(page); await page.waitForTimeout(60); const text = await asked(page); if (!text) continue; if (text === last) tries++; else tries = 0; last = text; expect(tries, `${id}: «${text}» can be finished by hand`).toBeLessThan(40); if (/^Dove\?/.test(text)) { const i = done.beds = (done.beds ?? -1) + 1; await F.tap(await still(page, i)); await expect.poll(() => page.evaluate((i) => can.state.beds[i].plant, i)).not.toBe('chou'); continue; } if (!(await count(page)) && !/canoa/.test(text)) continue; await HAND[id](n++, text);
  } done[id] = n; expect(n, id).toBeGreaterThan(1); } expect(done.beds).toBeGreaterThan(5);
  console.log(size.width, JSON.stringify(done)); expect(await page.evaluate(() => Object.keys(can.state.mem).length)).toBe(8);
});

test('the garden answers to one finger: weeds, water, harvest, seeds', async ({ page }) => {
  await ready(page); const F = await fingers(page); await page.locator('#menu [data-k=play]').tap(); await run(page, ['garden-day']); await page.locator('#close').tap();
  await page.evaluate(() => { const s = can.state; s.beds.forEach((b, i) => Object.assign(b, i < 3 ? { plant: 'chou', stage: 1, weeds: 1, wet: 0 } : i < 6 ? { plant: 'chou', stage: 3, weeds: 0, wet: 0 } : { plant: null, stage: 0, weeds: 0, wet: 0 })); can.garden.sync(); });
  const bed = (i) => page.evaluate(async (i) => { const { BEDS } = await import('/games/candide/src/render/garden.js'), p = can.stage.screen([BEDS[i][0], .2, BEDS[i][1]]); return [p.x, p.y]; }, i), row = async (a, b) => F.drag([await bed(a), await bed((a + b) >> 1), await bed(b)], 8);
  const beds = () => page.evaluate(() => can.state.beds.map((b) => [b.plant, b.stage, +b.weeds, +b.wet])); await row(0, 2); expect((await beds()).slice(0, 3).every((b) => !b[2])).toBe(true); await row(0, 2); expect((await beds()).slice(0, 3).every((b) => b[3])).toBe(true);
  const before = await page.evaluate(() => can.state.store.chou || 0); await row(3, 5); expect(await page.evaluate(() => can.state.store.chou)).toBeGreaterThan(before); await F.tap(await bed(7)); await expect(page.locator('#sheet')).toBeVisible(); await page.locator('[data-plant=chou]').tap(); expect((await beds())[7][0]).toBe('chou');
  await page.locator('#bar [data-b=supper]').tap(); await expect(page.locator('#sheet')).toBeVisible();
});

test('closing the game never loses the thread', async ({ page }) => {
  await ready(page); await run(page, ['open-olanda']); await page.reload(); await page.waitForFunction(() => globalThis.ready); let s = await page.evaluate(() => can.state); expect(s.mem.vestfalia).toBeTruthy(); expect(s.mem.olanda).toBeFalsy(); expect(s.day).toBe(2);
  await drive(page, 'candide'); await run(page, ['dervish']); await run(page, ['say:Un buon vecchio']);
  await page.reload(); await page.waitForFunction(() => globalThis.ready); expect(await page.evaluate(async () => (await import('/games/candide/src/logic.js')).finaleStep(can.state))).toBe('turco'); await drive(page, 'candide'); await run(page, ['open-fine']);
  await page.evaluate(() => { can.save = () => {}; localStorage.setItem('candide.save', '{broken'); }); await page.reload(); await page.waitForFunction(() => globalThis.ready); s = await page.evaluate(() => [can.state.day, localStorage.getItem('candide.save.illeggibile')]); expect(s).toEqual([1, '{broken']);
});

test('one supper a night, whatever is tapped', async ({ page }) => {
  await open(page, `${APP}?nosw&seme=7`); await drive(page, 'misto'); await page.evaluate(() => { can.had = true; can.play(); }); await page.waitForFunction(() => can.mode === 'garden');
  const days = await page.evaluate(async () => { const g = can.garden, from = can.state.day; g.eat('pane'); while (g.lock) { g.eat('pane'); g.remember('vestfalia'); g.chat('martin'); can.ui.tap(); await new Promise((ok) => setTimeout(ok, 60)); } return [can.state.day - from, can.mode, !!can.state.mem.vestfalia]; }); expect(days).toEqual([1, 'garden', false]);
});

test('words fit and thumbs reach, on every screen, in both languages', async ({ page }) => {
  await ready(page); await run(page, ['open-vestfalia']); await page.waitForTimeout(500); const bad = await page.evaluate(async () => { const { Q } = await import('/games/candide/src/data/quotes.js'); return Object.keys(Q); });
  for (const [w, h] of [[390, 844], [375, 667], [320, 568], [844, 390], [667, 375], [1180, 820], [1440, 900]]) for (const big of [false, true]) {
    await page.setViewportSize({ width: w, height: h }); await page.evaluate((b) => { can.opt.big = b; can.apply(); can.size(); }, big); await page.waitForTimeout(80);
    const r = await page.evaluate((ids) => { const out = []; for (const l of [0, 1]) { can.ui.lang = l; for (const id of ids) { can.ui.page(id); const d = document.querySelector('#dock'), n = d.querySelector('.in'), m = d.querySelector('.more').getBoundingClientRect(), b = d.getBoundingClientRect(); if (m.bottom > b.bottom + 1 || m.height < 32 || n.scrollWidth > n.clientWidth + 1) out.push([id, l, Math.round(m.bottom - b.bottom), Math.round(n.scrollHeight - n.clientHeight)]); } } return out; }, bad);
    expect(r, `${w}x${h} big:${big}`).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('music and sounds are really there, and never distort', async ({ page }) => {
  await open(page); const r = await page.evaluate(async () => {
    const { Sound } = await import('/games/candide/src/audio.js'), out = {}; const measure = async (fill, sec) => { const off = new OfflineAudioContext(2, 22050 * sec, 22050); let now = 0; Object.defineProperty(off, 'state', { value: 'running' }); Object.defineProperty(off, 'currentTime', { get: () => now }); const keep = globalThis.AudioContext; globalThis.AudioContext = function () { return off; }; const s = new Sound({ music: 1, sound: 1 }); s.wake(); globalThis.AudioContext = keep; clearInterval(s.timer); now = .8; fill(s, (t) => { now = t; }); clearInterval(s.air?.i); const b = await off.startRendering(), d = b.getChannelData(0); let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } return [+peak.toFixed(3), +Math.sqrt(sum / d.length).toFixed(4)]; };
    for (const m of ['orto', 'notte', 'finale', 'vestfalia', 'olanda', 'lisbona', 'paraguay', 'eldorado', 'surinam', 'parigi', 'venezia']) out['m_' + m] = await measure((s, to) => { s.mood(m); for (let t = .8; t < 8; t += .12) { to(t); s.tick(); } }, 8);
    for (const k of 'tap pick page lens spot seed weed water harvest plant coin build knock curtain chime heart thump drum loom quake stone drink bell bird throw ruby laugh card'.split(' ')) out['s_' + k] = await measure((s) => s.play(k, 1), 3); out.s_voice = await measure((s) => s.murmur('martin', 60), 3); return out; });
  console.log(JSON.stringify(r)); for (const [k, [peak, rms]] of Object.entries(r)) { expect(peak, k).toBeGreaterThan(.008); expect(peak, k).toBeLessThan(.99); expect(rms, k).toBeGreaterThan(.0002); }
});

test('the whole book plays without a network', async ({ page, context }) => {
  await open(page, `${APP}?prova&seme=7`); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller); await context.setOffline(true); await page.reload(); await page.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 });
  await drive(page, 'pangloss'); await run(page, ['open-fine']); expect(await page.evaluate(() => can.state.end.kind)).toBe('pangloss'); await context.setOffline(false);
});

/* ---------- a bad network ---------- */
const first = (n, act) => { let k = 0; return (route) => (k++ < n ? act(route) : route.continue()); };
for (const [name, file, act] of [['is refused', 'giardino.bin', (r) => r.abort()], ['never answers', 'g_cast.bin', () => {}], ['comes as an error', 'cose.bin', (r) => r.fulfill({ status: 503, body: '' })], ['is the program itself', 'three.js', (r) => r.abort()]]) test(`the garden opens even when a file ${name} the first time`, async ({ page }) => { await page.setViewportSize({ width: 200, height: 420 }); await page.route(`**/${file}`, first(1, act)); await open(page); expect(await page.locator('#again').isHidden()).toBe(true); errors.length = 0; });
test('a file that never comes offers another try, and the try works', async ({ page }) => { let off = true; await page.route('**/cose.bin', (r) => (off ? r.abort() : r.continue())); await page.goto(URL_); await expect(page.locator('#again')).toBeVisible({ timeout: 30_000 }); await expect(page.locator('#load')).toContainText('non è arrivato'); off = false; await page.locator('#again').click(); await page.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 }); errors.length = 0; });
test('a memory that does not arrive leaves the garden as it was', async ({ page }) => { await page.route('**/s_vestfalia.bin', (r) => r.abort()); await open(page); await page.evaluate(() => { can.had = true; can.play(); }); await page.waitForFunction(() => can.mode === 'garden'); await page.evaluate(() => { can.garden.remember('vestfalia'); }); await expect(page.locator('#toast')).toContainText('non è arrivato', { timeout: 40_000 }); await page.waitForFunction(() => can.mode === 'garden' && !can.garden.lock && !can.garden.busy); expect(await page.evaluate(() => !!can.state.mem.vestfalia)).toBe(false); errors.length = 0; });
test('on a phone held upright the scene keeps at least two thirds of the screen', async ({ page }) => { await ready(page); await page.evaluate(() => { globalThis.byHand = true; }); await run(page, ['open-vestfalia']); await run(page, ['hand']); await page.waitForTimeout(300); expect(await page.evaluate(() => document.querySelector('#dock').getBoundingClientRect().top / innerHeight)).toBeGreaterThan(.66); });
test('a lens touched while the scene closes leaves nothing behind', async ({ page }) => {
  await open(page, `${APP}?nosw&seme=7`); await page.evaluate(() => { can.had = true; can.play(); }); await page.waitForFunction(() => can.mode === 'garden');
  const r = await page.evaluate(async () => { const { Director, V } = await import('/games/candide/src/app/director.js'), d = new Director(can); const p = d.look({ pangloss: [], martin: [] }, { threads: [[V(0, 1, 0), V(1, 1, 0)]] }); const press = (s) => document.querySelector(`#dock ${s}`).click(); press('[data-lens=pangloss]'); const during = d.root.children.length; press('[data-go]'); await p; press('[data-lens=pangloss]'); const out = [during, d.root.children.length, can.lensTo.join()]; d.close(); return out; });
  expect(r).toEqual([1, 0, '0,0']);
});

/* ---------- small scenes between neighbours ---------- */
const after = (page, set) => thin(page).then(() => page.evaluate(async (set) => { const L = globalThis.LL = await import('/games/candide/src/logic.js'), S = can.state; L.MEM.slice(0, set.mem).forEach((m) => { S.day++; L.remember(S, m.id, { read: 'candide' }); }); if (set.mem === 8) { L.turkGift(S); L.finish(S); S.letter = true; } Object.assign(S, set.state || {}); can.had = true; await can.play(); }, set));
for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) test(`a finger on the bubble opens the scene, ${size.width} wide`, async ({ page }) => {
  await page.setViewportSize(size); await open(page); await after(page, { mem: 8, state: { day: 20, beats: ['cipolle', 'torta', 'occhiali'] } }); const F = await fingers(page); await settled(page); await page.evaluate(() => can.garden.hover()); const spot = () => page.evaluate(() => can.garden.bubble);
  const [x, y] = await spot(); expect(x).toBeGreaterThan(20); expect(x).toBeLessThan(size.width - 20); await expect(page.locator('#beat')).toBeVisible(); await F.tap([x, y]); await page.waitForFunction(() => can.garden.busy && can.ui.next); expect(await page.evaluate(() => can.state.beats.length)).toBe(3); await expect(page.locator('#beat')).toBeHidden();
  await page.locator('#gear').tap(); await page.locator('[data-set=lang]').tap(); await page.locator('#close').tap(); // the language changes half way
  const said = await page.evaluate(async () => { const out = []; while (can.garden.lock) { if (can.ui.next) { out.push(document.querySelector('#dock').textContent); can.ui.since = 0; can.ui.tap(); } await new Promise((ok) => setTimeout(ok, 15)); } return out; }); expect(said.at(-1)).toContain('They all brought in the sheets'); expect(await page.evaluate(() => [can.state.beats.at(-1), can.garden.waiting, !!can.garden.close])).toEqual(['neve', null, false]);
  await page.waitForTimeout(80); await expect(page.locator('#beat')).toBeHidden(); await page.locator('#bar [data-b=book]').tap(); await expect(page.locator('[data-beat]')).toHaveCount(4); await page.locator('[data-beat=torta]').tap(); await page.waitForFunction(() => can.garden.busy && can.ui.next); await expect(page.locator('#dock')).toContainText('coffee house');
});
test('a setting changed during a scene brings nothing back on stage', async ({ page }) => { await open(page); await after(page, { mem: 8, state: { day: 20 } }); await page.evaluate(() => { can.garden.beat('api'); }); await page.waitForFunction(() => can.ui.next); const seen = () => page.evaluate(() => ['panno0', 'panno3', 'line'].map((n) => can.garden.view.p[n].visible)); expect(await seen()).toEqual([false, false, false]); await page.locator('#gear').tap(); await page.locator('[data-set=sound]').tap(); await page.locator('#close').tap(); expect(await seen()).toEqual([false, false, false]); });
test('leaving half way through a scene keeps it for later', async ({ page }) => { await open(page); await after(page, { mem: 2, state: { day: 4 } }); expect(await page.evaluate(() => can.garden.waiting)).toBe('cipolle'); await page.evaluate(() => { can.save(); can.garden.beat('cipolle'); }); await page.waitForFunction(() => can.ui.next); await page.evaluate(() => can.save()); await page.reload(); await page.waitForFunction(() => globalThis.ready); expect(await page.evaluate(async () => { const L = await import('/games/candide/src/logic.js'); return [can.state.beats.length, L.beatToday(can.state)]; })).toEqual([0, 'cipolle']); });
for (const [locale, w, h] of [['it-IT', 320, 568], ['en-GB', 667, 375]]) test.describe(`scenes ${locale}`, () => { test.use({ locale }); test('every scene plays to its end, fits a small screen, and leaves the garden as it found it', async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await open(page); await after(page, { mem: 8, state: { day: 40, orn: ['vasi', 'casetta', 'panchina', 'lanterne', 'meridiana', 'altalena', 'fontana'] } }); await page.evaluate(() => { can.opt.big = true; can.apply(); can.size(); });
  const r = await page.evaluate(async () => { const g = can.garden, bad = [], look = () => JSON.stringify([Object.keys(g.view.extra).sort(), Object.values(g.view.extra).map((o) => o.visible), Object.values(g.view.p).map((o) => o.visible), Object.values(g.people).map((p) => [p.o.visible, +p.o.position.x.toFixed(2), +p.o.position.z.toFixed(2), p.o.children.length, p.j.head.children.length]), can.lensTo, g.view.hourName, !!g.close, !!g.fixed]), was = look(); let n = 0;
    for (const { id } of LL.BEATS) { g.beat(id); while (g.lock) { if (can.ui.next) { const d = document.querySelector('#dock'), m = d.querySelector('.more').getBoundingClientRect(), b = d.getBoundingClientRect(); n++; if (/undefined|\[object/.test(d.textContent) || m.bottom > b.bottom + 1 || m.height < 32) bad.push(id + ': ' + d.textContent); can.ui.since = 0; can.ui.tap(); } await new Promise((ok) => setTimeout(ok, 12)); } if (look() !== was) bad.push('left behind by ' + id + ' ' + look() + ' / ' + was); } return [n, bad, can.state.beats.length]; });
  expect(r[1]).toEqual([]); expect(r[2]).toBe(15); expect(r[0]).toBeGreaterThan(130); }); });
