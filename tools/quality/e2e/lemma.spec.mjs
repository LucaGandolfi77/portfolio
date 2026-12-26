import { test, expect } from '@playwright/test';

// Lemma (games/wikipedia): every mode from start to end, both languages.
// Wikipedia is mocked: the suite never calls the real API.
const APP = '/games/wikipedia'; // read by scripts/ci-e2e-scope.mjs
const URL_ = APP + '/index.html?nosw';
const EXTRACT = (t) => `${t} is described here in a first sentence that is long enough. It has a second sentence with several details about its history. A third sentence adds something curious about how people use it today.`;

async function open(page, { lang = 'it', settings = {}, online = true, extra = {} } = {}) {
  const calls = [], errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/wikipedia\.org|wikimedia\.org/, (r) => {
    calls.push(r.request().url());
    if (!online) return r.abort();
    const titles = new URL(r.request().url()).searchParams.get('titles').split('|');
    return r.fulfill({ json: { query: { pages: titles.map((title, i) => ({ pageid: i + 1, title, lastrevid: 1, extract: EXTRACT(title) })) } }, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.addInitScript(([l, s, x]) => {
    if (sessionStorage.getItem('ready')) return;
    sessionStorage.setItem('ready', '1'); localStorage.clear();
    localStorage.setItem('wikipedia-game:v2', JSON.stringify({ v: 2, settings: { lang: l, sound: false, ...s }, seen: { duel: 1, clues: 1, route: 1 } }));
    for (const k in x) localStorage.setItem(k, x[k]);
  }, [lang, settings, extra]);
  await page.goto(URL_);
  await expect(page.locator('h1')).toHaveText('Lemma');
  return { calls, errors };
}
const next = (page) => page.locator('.verdict .solid').click();

async function duel(page, lang, right = true) {
  await expect(page.locator('.pick')).toHaveCount(2);
  const side = await page.evaluate(([l, ok]) => {
    const { content: C } = window.__lemma, id = (el) => C.ATLAS.find((a) => a[l].label === el.querySelector('h3').textContent).id;
    const [a, b] = [...document.querySelectorAll('.pick')].map((el) => C.views[l](id(el)));
    return (a > b) === ok ? 'a' : 'b';
  }, [lang, right]);
  await page.locator(`[data-side=${side}]`).click();
  await expect(page.locator('.verdict')).toBeVisible();
}
async function clues(page, lang) {
  await expect(page.locator('.opt')).toHaveCount(6);
  // the first clue identifies the article in our own set; otherwise try the options
  const id = await page.evaluate((l) => { const C = window.__lemma.content, li = document.querySelector('.clue-box li').textContent; return C.CORE.find((a) => C.cluesOf(a.id, l)[0] === li)?.id; }, lang);
  if (id) await page.locator(`.opt[data-id="${id}"]`).click();
  else while (!(await page.locator('.verdict').count())) await page.locator('.opt:not([disabled])').first().click();
  await expect(page.locator('.verdict')).toBeVisible();
  return !!id;
}
async function route(page) {
  await expect(page.locator('.here')).toBeVisible();
  for (let i = 0; i < 12 && !(await page.locator('.verdict').count()); i++) {
    await page.locator('.row .btn', { hasText: /Indica un link|Point to a link/ }).click();
    await page.locator('.opt.hinted').click();
  }
  await expect(page.locator('.verdict')).toBeVisible();
}

const home = async (page) => { await expect(page.locator('.score')).toBeVisible(); };
for (const lang of ['it', 'en']) {
  for (const online of [true, false]) test(`identikit from start to end, ${lang}, ${online ? 'online' : 'without network'}`, async ({ page }) => {
    const { errors, calls } = await open(page, { lang, online, settings: { motion: 'reduced' } });
    await page.click('[data-mode=clues]');
    let own = 0;
    for (let i = 0; i < 5; i++) { own += await clues(page, lang); await next(page); }
    expect(own).toBe(online ? 3 : 5);
    expect(calls.length).toBeLessThanOrEqual(1);
    await home(page); expect(errors).toEqual([]);
  });
  test(`more read and route from start to end, ${lang}`, async ({ page }) => {
    const { errors, calls } = await open(page, { lang, settings: { motion: 'reduced' } });
    await page.click('[data-mode=duel]');
    for (let i = 0; i < 10; i++) {
      await duel(page, lang, i !== 3);
      await expect(page.locator('.bar .mid > span').last()).toHaveText(String((i + 1 - (i >= 3)) * 100)); // points arrive with the answer
      await next(page);
    }
    await home(page); await expect(page.locator('.score b')).toHaveText('900');
    await page.locator('.row .btn').first().click();
    await page.click('[data-mode=route]');
    for (let i = 0; i < 3; i++) { await route(page); await next(page); }
    await home(page);
    expect((await page.evaluate(() => window.__lemma.state())).records.duel.score).toBe(900);
    expect(calls).toEqual([]); expect(errors).toEqual([]);
  });
  test(`tour of the day from start to end, ${lang}`, async ({ page }) => {
    const { errors, calls } = await open(page, { lang, settings: { motion: 'reduced' } });
    await page.click('[data-mode=daily]');
    for (let i = 0; i < 4; i++) { await duel(page, lang); await next(page); }
    for (let i = 0; i < 2; i++) { await clues(page, lang); await next(page); }
    await route(page); await next(page);
    await home(page);
    await page.locator('.row .btn').nth(1).click();
    await expect(page.locator('[data-mode=daily] p')).toContainText(lang === 'it' ? 'Fatto' : 'Done');
    expect(Object.keys((await page.evaluate(() => window.__lemma.state())).found).length).toBeGreaterThan(8);
    expect(calls).toEqual([]); expect(errors).toEqual([]);
  });
}
test('without WebGL, and with calm glass, entrances still finish and the loop rests', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl' ? null : g.call(this, k, ...a); }; });
  for (const glass of ['full', 'calm']) {
    await open(page, { settings: { glass } });
    await page.waitForTimeout(1500); // everything at rest
    await page.click('[data-mode=duel]'); await page.waitForTimeout(1500);
    await duel(page, 'it');
    await expect.poll(() => page.locator('.verdict').evaluate((el) => el.style.transform + el.style.opacity)).toBe('');
    await page.waitForTimeout(3500); // the read counts roll for about two seconds
    const frames = () => page.evaluate(async () => (await import('/games/wikipedia/js/glass.js')).stats.frames);
    const a = await frames(); await page.waitForTimeout(600); expect(await frames()).toBe(a);
    await page.evaluate(() => sessionStorage.clear());
  }
});
test('a tap during the entrance is not lost', async ({ page }) => {
  await open(page);
  await page.click('[data-mode=clues]');
  await page.waitForSelector('.opt', { state: 'attached' });
  const box = await page.locator('.opt').nth(2).evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.move(...box); await page.mouse.down(); await page.waitForTimeout(700);
  expect(await page.locator('.opt').nth(2).evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  await page.mouse.up();
  await expect(page.locator('.opt.gone, .verdict')).toHaveCount(1);
});

test('the clock counts real seconds, and stops while a sheet is open', async ({ page }) => {
  await open(page, { settings: { timer: true } });
  await page.click('[data-mode=duel]');
  await page.waitForTimeout(1500);
  await expect(page.locator('.verdict')).toHaveCount(0); // 0.1.0 expired in under 100 ms
  const left = () => page.locator('.time i').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
  const a = await left(); expect(a).toBeLessThan(0.95); expect(a).toBeGreaterThan(0.6);
  await page.locator('.bar .btn').last().click(); await page.waitForTimeout(300);
  const b = await left(); await page.waitForTimeout(1200); expect(Math.abs((await left()) - b)).toBeLessThan(0.03);
});
test('first visit explains the game; old records are shown; article text is credited', async ({ page }) => {
  await open(page, { lang: 'en', extra: { wiki_game_records_v1: JSON.stringify({ quiz: { normal: { score: 2400, rounds: 12 } } }), 'wikipedia-game:v2': JSON.stringify({ v: 2, settings: { lang: 'en' }, found: { pi: '2026-12-25' } }) } });
  await page.click('[data-mode=duel]');
  await expect(page.locator('.sheet .how li')).toHaveCount(3);
  await page.locator('.sheet-foot button').click(); await expect(page.locator('.pick')).toHaveCount(2);
  await page.locator('.bar .btn').first().click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('.sheet')).toContainText('2,400'); await expect(page.locator('.sheet')).toContainText('not affiliated');
  await page.locator('.sheet').getByRole('button', { name: 'Italiano' }).click();
  await expect(page.locator('.sheet h2')).toHaveText('Impostazioni'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Raccolta' }).click();
  await page.locator('.shelf button').click();
  await page.getByRole('button', { name: /Leggi l’inizio/ }).click();
  await expect(page.locator('.live-text')).toContainText('first sentence');
  await expect(page.locator('.sheet')).toContainText('CC BY-SA 4.0');
  await expect(page.locator('.sheet a', { hasText: 'Leggi la voce' })).toHaveAttribute('href', /it\.wikipedia\.org/);
});

// Other systems have wider fonts (DejaVu on Linux, larger text on phones): every size is
// also checked with a wide face, 8% larger. tall: the answer panel with much taller text.
const WIDE = `@font-face { font-family: Wide; src: local('Verdana'), local('DejaVu Sans'); size-adjust: 108%; }
  @font-face { font-family: Wide; font-weight: 600 700; src: local('Verdana Bold'), local('Verdana-Bold'), local('DejaVu Sans Bold'); size-adjust: 108%; }
  :root { --sans: Wide, sans-serif; --serif: Georgia, 'DejaVu Serif', serif; }`;
const TALL = '.verdict p, .verdict .path { line-height: 2.6 !important; }';
const SIZES = [[390, 844], [375, 667], [320, 568], [844, 390], [667, 375], [1280, 800]];
const FITS = [...SIZES.map((s) => [...s, 'it', '', '']), ...SIZES.flatMap((s) => [[...s, 'it', 'wide', WIDE], [...s, 'en', 'wide', WIDE]]), [667, 375, 'it', 'tall', TALL], [844, 390, 'it', 'tall', TALL]];
for (const [w, h, lang, text, css] of FITS) {
  test(`fits ${w}x${h}${text && ` with ${text} text, ${lang}`}: nothing cut, targets of 44 px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript((c) => { if (c) addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = c; document.head.append(s); }); }, css);
    await open(page, { online: false, lang });
    if (text === 'wide') await page.evaluate(() => Promise.all([document.fonts.load('16px Wide'), document.fonts.load('600 16px Wide')]));
    const check = async (where) => {
      await page.waitForTimeout(700);
      const bad = await page.evaluate((wide) => {
        const out = [], W = innerWidth;
        if (document.documentElement.scrollWidth > W + 1) out.push('page wider than screen');
        for (const el of document.querySelectorAll('#app button, #app a')) {
          const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
          if (r.width < 43.5 || r.height < 43.5) out.push(`small ${el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (r.left < -1 || r.right > W + 1) out.push(`cut ${el.className}`);
        }
        const s = document.querySelector('.screen');
        // where the content really ends: scrollHeight can keep the extent of a finished animation
        const end = Math.max(...[...s.querySelectorAll('[data-glass]')].map((el) => el.getBoundingClientRect().bottom));
        if (!wide && s.classList.contains('game') && innerHeight >= 660 && (s.classList.contains('css-glass') || end > s.clientHeight + 2)) out.push(`scrolls ${Math.round(end)}/${s.clientHeight}`);
        for (const el of document.querySelectorAll('.pick h3, .here h3, .opt, .btn, .card p')) if (el.scrollWidth > el.clientWidth + 2) out.push(`text cut: ${el.textContent}`);
        for (const el of document.querySelectorAll('.card h2, .card p, .q h2, .pick h3, .pick p, .pick b:not([hidden]), .here h3, .here p, .here small, .bar .mid > span, .goal h2, .goal small, .verdict h2, .verdict .btn, .clue-box .head')) {
          const r = el.getBoundingClientRect(), box = el.closest('[data-glass]')?.getBoundingClientRect(); if (!box || !r.width) continue;
          if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push(`out of its glass: ${el.textContent}`);
        }
        // the goal's name and the count of moves share a line: compare the words, not the boxes
        const words = (q) => { const el = document.querySelector(q); if (!el?.offsetHeight) return []; const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()]; };
        for (const p of words('.goal h2')) for (const q of words('.goal .count')) if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) { out.push(`goal over count: ${document.querySelector('.goal').textContent}`); break; }
        // panels never cover each other, and what is below the fold can be reached
        const panels = [...s.querySelectorAll('[data-glass]:not(.or)')].filter((el) => el.offsetHeight && getComputedStyle(el).visibility !== 'hidden').map((el) => [el, el.getBoundingClientRect()]);
        panels.forEach(([a, p], i) => panels.slice(i + 1).forEach(([b, q]) => { if (!a.contains(b) && p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2) out.push(`${a.className} covers ${b.className}`); }));
        if (end > s.clientHeight + 2 && getComputedStyle(s).overflowY !== 'auto') out.push('content below the screen, no scrolling');
        for (const el of document.querySelectorAll('.clue-box')) if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight < 100) out.push(`clues squeezed to ${el.clientHeight}`);
        const why = document.querySelector('.why');
        if (why && why.scrollHeight > why.clientHeight + 1 && why.clientHeight < 40) out.push(`answer text squeezed to ${why.clientHeight}`);
        if (s.firstElementChild.getBoundingClientRect().top < 0) out.push('top cut');
        return out;
      }, text === 'wide');
      expect.soft(bad, where).toEqual([]);
    };
    await check('home');
    await page.click('[data-mode=duel]'); await check('duel'); await duel(page, lang); await check('duel answered');
    await page.locator('.bar .btn').first().click(); await page.click('[data-mode=clues]'); await check('clues'); await clues(page, lang); await check('clues answered');
    await page.locator('.bar .btn').first().click(); await page.click('[data-mode=route]'); await check('route'); await route(page); await check('route answered');
  });
}
