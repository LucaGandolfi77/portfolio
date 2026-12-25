import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/games/spike-sands/';
test.use({ video: 'off', viewport: { width: 780, height: 390 } });

let errors;
const boot = async (page, q = '') => { await page.goto(APP + q); await page.waitForSelector('body[data-ready]'); };
test.beforeEach(async ({ page }, info) => {
  errors = [];
  if (!info.title.includes('screenshot')) await lightGL(page);   // that one keeps a picture: drawn in full
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

/* Reloads until the service worker serves the page. On a busy machine the browser can give up waiting for the
   worker to start and load that one page from the network: such a page stays without a worker until the next load. */
const controlled = (page) => expect(async () => {
  await page.reload(); await page.waitForSelector('body[data-ready]');
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}).toPass({ timeout: 90000 });
const S = (page) => page.evaluate(() => window.__spikeSands.state);
/* Presses Space from inside the page as soon as the moment comes, in the same task
   as the check. The game clock moves at most 50 ms a frame while a slow runner can
   spend a few frames on a CDP round trip, and a tap is judged only up to 0.22 s
   after contact: waiting here and pressing in a second round trip turned good taps
   into misses on CI. The key event goes to the focused element, like a real press,
   and through the game's own keydown handler. */
const spaceWhen = (page, when) => page.evaluate((w) => new Promise((resolve, reject) => {
  const t0 = performance.now();
  const tick = () => {
    const s = window.__spikeSands.state;
    if (w === 'toss' ? s.stage === 'toss' : s.stage === 'flight' && s.clock > s.tc - 0.05) {
      const target = document.activeElement || document.body;
      target.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
      target.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true }));
      resolve(); return;
    }
    if (performance.now() - t0 > 30000) { reject(new Error(`no ${w} moment within 30 s (stage ${s.stage})`)); return; }
    setTimeout(tick, 4);
  };
  tick();
}), when);
const start = async (page) => { await page.click('#btn-drill'); await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 30000 }); };

test('title, language, settings remembered after a reload', async ({ page }) => {
  await boot(page);
  await expect(page.locator('h1')).toHaveText('Spike Sands');
  await page.click('#btn-lang'); await expect(page.locator('#btn-drill')).toHaveText('Allenamento bagher');
  await page.click('#btn-settings'); await page.click('#set-reduce'); await expect(page.locator('#set-reduce')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#set-quality'); await expect(page.locator('#qual')).toHaveText('Bassa');
  await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('#btn-drill')).toHaveText('Allenamento bagher'); await expect(page.locator('body')).toHaveClass(/reduce/);
  await page.click('#btn-settings'); await expect(page.locator('#qual')).toHaveText('Bassa');
});

test('athlete choice: locked athletes cannot be picked, the choice is remembered', async ({ page }) => {
  await boot(page);
  await page.click('#btn-drill');
  await expect(page.locator('#roster .who')).toHaveCount(6); await expect(page.locator('#roster .who[disabled]')).toHaveCount(4);
  await page.locator('#roster .who', { hasText: 'Noa' }).click(); await expect(page.locator('#roster .who', { hasText: 'Noa' })).toHaveAttribute('aria-checked', 'true');
  await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 30000 });
  expect((await S(page)).athlete).toBe('noa');
});

test('the dig drill end to end with perfect timing: 10 balls, 30 points, 3 stars, a saved best', async ({ page }) => {
  test.setTimeout(240000);
  await boot(page, '?bot=perfect'); await start(page);
  expect(Object.keys(await page.evaluate(() => window.__spikeSands.contacts()))).toContain('dig');
  await page.waitForSelector('#result:not(.hidden)', { timeout: 200000 });
  const s = await S(page); expect(s.results).toEqual(Array(10).fill('perfect')); expect(s.score).toBe(30);
  await expect(page.locator('#stars')).toHaveText('★★★'); await expect(page.locator('#result-best')).toHaveText('New best!');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('spike-sands:v1')).best)).toBe(30);
});

test('timing with the keyboard: an early tap is ignored, a tap near contact is judged, no tap is a miss', async ({ page }) => {
  test.setTimeout(120000);
  await boot(page); await start(page);
  await spaceWhen(page, 'toss');                                                   // before the coach even hits: does not count
  await spaceWhen(page, 'near');                                                   // 50 ms of game time before contact
  await page.waitForFunction(() => window.__spikeSands.state.results.length === 1, null, { timeout: 30000 });
  const r = (await S(page)).results[0]; expect(['perfect', 'good', 'weak']).toContain(r);
  await page.waitForFunction(() => window.__spikeSands.state.results.length === 2, null, { timeout: 30000 });
  expect((await S(page)).results[1]).toBe('miss');
});

test('pause stops the game clock and resumes', async ({ page }) => {
  await boot(page); await start(page);
  await page.click('#btn-pause'); await expect(page.locator('#pause')).toBeVisible();
  const c0 = (await S(page)).clock; await page.waitForTimeout(600); expect((await S(page)).clock).toBe(c0);
  await page.click('#btn-resume'); await page.waitForTimeout(600); expect((await S(page)).clock).toBeGreaterThan(c0);
  await page.keyboard.press('Escape'); await expect(page.locator('#pause')).toBeVisible();
  await page.click('#btn-quit'); await expect(page.locator('#title')).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  test.setTimeout(150000);                                                         // four page loads
  await boot(page);
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  await controlled(page);
  await context.setOffline(true); await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('h1')).toHaveText('Spike Sands');
  await start(page);
});

test('phone portrait: a rally plays in a tall viewport (screenshot kept)', async ({ page }) => {
  test.setTimeout(120000);                                                         // drawn in full
  await page.setViewportSize({ width: 390, height: 780 });
  await boot(page, '?bot=good'); await page.click('#btn-drill'); await page.click('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 30000 });
  await page.waitForFunction(() => window.__spikeSands.state.stage === 'flight', null, { timeout: 60000 });
  await page.screenshot({ path: test.info().outputPath('portrait.png') });
});

test('quick match: options are remembered, a short set with perfect timing is won and the record saved', async ({ page }) => {
  test.setTimeout(420000);
  await boot(page, '?bot=perfect');
  await page.click('#btn-play');
  await expect(page.locator('#o-beach .chip')).toHaveCount(3); await expect(page.locator('#o-len .chip')).toHaveCount(3);
  await page.locator('#o-beach .chip').nth(1).click(); await page.locator('#o-level .chip').first().click(); await page.locator('#o-len .chip').first().click();
  await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  await expect(page.locator('#score')).toBeVisible(); await expect(page.locator('#bar')).toBeHidden();
  const flips = new Set();
  await page.waitForFunction(() => { const s = window.__spikeSands; (window.__flips ||= new Set()).add(s.match.flip); return !s.state.running; }, null, { timeout: 400000, polling: 500 });
  expect(await page.evaluate(() => [...window.__flips])).toContain(-1);           // the teams changed ends and the camera followed
  await expect(page.locator('#result-title')).toHaveText('You win!');
  await expect(page.locator('#result-text')).toHaveText(/Final score \d+–\d+/);
  await expect(page.locator('#result-best')).toHaveText('Matches won: 1 of 1');
  await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#btn-play');
  await expect(page.locator('#o-beach .chip').nth(1)).toHaveAttribute('aria-checked', 'true'); await expect(page.locator('#o-len .chip').first()).toHaveAttribute('aria-checked', 'true');
});

test('quick match: a keyboard tap and a swipe are judged in a real rally; pause and quit work', async ({ page }) => {
  test.setTimeout(120000);
  await boot(page); await page.click('#btn-play'); await page.click('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  await page.waitForFunction(() => window.__spikeSands.match.stage === 'prep', null, { timeout: 20000 });
  for (let i = 0; i < 40; i++) {                                                  // press Space (with a swipe key held now and then) whenever a ring is showing
    await page.waitForTimeout(250);
    if (await page.locator('#ring:not(.hidden)').count()) { if (i % 2) await page.keyboard.down('ArrowLeft'); await page.keyboard.press('Space'); await page.keyboard.up('ArrowLeft'); }
  }
  const m = await page.evaluate(() => window.__spikeSands.match.m);
  expect(m.score[0] + m.score[1]).toBeGreaterThan(0);
  await page.keyboard.press('Escape'); await expect(page.locator('#pause')).toBeVisible();
  await page.click('#btn-quit'); await expect(page.locator('#title')).toBeVisible();
});

test('every beach loads in a match', async ({ page }) => {
  test.setTimeout(150000);
  await boot(page, '?bot=perfect');
  for (const i of [2, 1, 0]) {
    await page.click('#btn-play'); await page.locator('#o-beach .chip').nth(i).click(); await page.click('#btn-go');
    await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 }); await page.waitForTimeout(1500);
    await page.keyboard.press('Escape'); await page.click('#btn-quit');
  }
});

test('CPU level is chosen on the setup screen and remembered after a reload', async ({ page }) => {
  await boot(page); await page.click('#btn-play');
  await expect(page.locator('#o-level .chip')).toHaveCount(3); await expect(page.locator('#o-level .chip').nth(1)).toHaveAttribute('aria-checked', 'true');
  await page.locator('#o-level .chip').nth(2).click(); await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#btn-play');
  await expect(page.locator('#o-level .chip').nth(2)).toHaveAttribute('aria-checked', 'true');
  await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  expect(await page.evaluate(() => window.__spikeSands.match.level)).toBe('legend');
});

test('tutorial: five steps with perfect timing, then the completion screen and a saved check mark', async ({ page }) => {
  test.setTimeout(480000);
  await boot(page, '?bot=perfect'); await page.click('#btn-tut');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  await expect(page.locator('#hint')).toContainText('Step 1 of 5');
  await page.waitForFunction(() => !window.__spikeSands.state.running, null, { timeout: 420000, polling: 500 });
  await expect(page.locator('#result-title')).toHaveText('Tutorial');
  await page.click('#btn-result-back'); await expect(page.locator('#btn-tut')).toContainText('✓');
});

test('jump serve by keyboard (ArrowUp + Space before the toss) and a block ring when the CPU attacks', async ({ page }) => {
  test.setTimeout(240000);
  await boot(page); await page.click('#btn-play'); await page.click('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  // in the same task as the check, for the reason given at spaceWhen: the window closes when the toss goes up
  await page.waitForFunction(() => {
    if (window.__spikeSands.match?.stage !== 'prep') return false;
    const target = document.activeElement || document.body, key = (type, k, code) => target.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true }));
    key('keydown', 'ArrowUp', 'ArrowUp'); key('keydown', ' ', 'Space'); key('keyup', ' ', 'Space'); key('keyup', 'ArrowUp', 'ArrowUp');
    return true;
  });
  await expect(page.locator('#hint')).toHaveText('Jump serve!');
  // Keep tapping rings until the CPU attacks and a BLOCK ring shows. Watched from inside the page: the ring is short
  // and a look every quarter of a second from outside can miss it. A match that ends without one is played again.
  const sawBlock = await page.evaluate(() => new Promise((resolve) => {
    const t0 = performance.now(), $ = (id) => document.getElementById(id); let last = 0;
    const tick = () => {
      const now = performance.now(), ring = $('ring').classList, shown = !ring.contains('hidden'), block = shown && $('swipe').textContent === 'BLOCK';
      if (!window.__spikeSands.state.running && !$('result').classList.contains('hidden')) $('btn-again').click();
      if (shown && (block || ring.contains('hot')) && now - last > 250) {          // when the ring closes, as a player would: early taps lose the ball and the CPU never gets to attack
        last = now; const target = document.activeElement || document.body;
        for (const type of ['keydown', 'keyup']) target.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
      }
      if (block || now - t0 > 180000) { resolve(block); return; }
      setTimeout(tick, 16);
    };
    tick();
  }));
  expect(sawBlock).toBe(true);
});

test('tour screen, trophies and credits: stops unlock in order, kits and athletes are locked at first', async ({ page }) => {
  test.setTimeout(120000);
  await boot(page); await page.click('#btn-tour');
  await expect(page.locator('#stops .stop')).toHaveCount(6); await expect(page.locator('#stops .stop:not([disabled])')).toHaveCount(1);
  await page.click('#btn-tour-pick'); await expect(page.locator('#o-kit .chip')).toHaveCount(4); await expect(page.locator('#o-kit .chip[disabled]')).toHaveCount(3);
  await expect(page.locator('#roster .who[disabled]')).toHaveCount(4); await expect(page.locator('#btn-go')).toBeHidden(); await page.click('#btn-who-back');
  await expect(page.locator('#stops')).toBeVisible(); await page.click('#btn-tour-back');
  await page.click('#btn-trophies'); await expect(page.locator('#trophy-list .trophy')).toHaveCount(10); await expect(page.locator('#trophy-sub')).toHaveText('0 of 10 earned'); await page.click('#btn-trophies-back');
  await page.click('#btn-settings'); await page.click('#btn-credits'); await expect(page.locator('#credits')).toContainText('Blender'); await page.click('#btn-credits-back'); await page.click('#btn-back');
  await page.click('#btn-lang'); await page.click('#btn-tour'); await expect(page.locator('#stops .stop').first()).toContainText('Coppa Riscaldamento');
});

test('tour stop 1 won with perfect timing: reward, next stop open, trophies, all saved after a reload', async ({ page }) => {
  test.setTimeout(480000);
  await boot(page, '?bot=perfect'); await page.click('#btn-tour'); await page.locator('#stops .stop').first().click();
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  expect(await page.evaluate(() => window.__spikeSands.match.level)).toBe('rookie');
  await page.waitForFunction(() => !window.__spikeSands.state.running, null, { timeout: 450000, polling: 1000 });
  await expect(page.locator('#result-title')).toHaveText('Stop won!'); await expect(page.locator('#result-best')).toContainText('Rina');
  await expect(page.locator('#toast')).toBeVisible();
  const save = await page.evaluate(() => window.__spikeSands.save);
  expect(save.tour[0]).toBe(true); expect(save.tour[1]).toBe(false); expect(save.ach).toEqual(expect.arrayContaining(['firstWin']));
  await page.click('#btn-result-back'); await expect(page.locator('#stops .stop:not([disabled])')).toHaveCount(2);
  await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#btn-tour'); await expect(page.locator('#stops .stop:not([disabled])')).toHaveCount(2);
  await page.click('#btn-tour-pick'); await expect(page.locator('#roster .who[disabled]')).toHaveCount(3);
});

test('rebinding: the tap key can be changed, is used in a match and survives a reload; reset restores it; reserved keys are refused', async ({ page }) => {
  test.setTimeout(120000);
  await boot(page); await page.click('#btn-settings'); await page.click('#btn-keys');
  await expect(page.locator('#binds .row')).toHaveCount(5); await expect(page.locator('#binds .row').first()).toContainText('Space');
  await page.locator('#binds .row').first().click(); await expect(page.locator('#binds .row').first()).toContainText('Press a key');
  await page.keyboard.press('ShiftLeft'); await expect(page.locator('#bind-msg')).toHaveText('That key cannot be used.');
  await page.locator('#binds .row').first().click(); await page.keyboard.press('KeyJ'); await expect(page.locator('#binds .row').first()).toContainText('J');
  await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#btn-settings'); await page.click('#btn-keys'); await expect(page.locator('#binds .row').first()).toContainText('J');
  await page.click('#btn-keys-back'); await page.click('#btn-back'); await page.click('#btn-play');
  // the hint is on screen for a moment only: note every text it shows, so that a slow machine cannot look too late
  await page.evaluate(() => { const h = document.getElementById('hint'); window.__hints = []; new MutationObserver(() => window.__hints.push(h.textContent)).observe(h, { childList: true, characterData: true, subtree: true }); });
  await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  const hints = () => page.evaluate(() => window.__hints.join('\n'));
  // the key hint is only written for a fine pointer (main.js: no key hint under pointer:coarse, i.e. on a phone)
  if (!(await page.evaluate(() => matchMedia('(pointer:coarse)').matches))) await expect.poll(hints).toContain('J: tap');
  else expect(await hints()).not.toContain('J: tap');
  await page.waitForFunction(() => window.__spikeSands.match.stage === 'prep');
  let hit = false;
  for (let i = 0; i < 80 && !hit; i++) { await page.waitForTimeout(250); if (await page.locator('#ring:not(.hidden)').count()) { await page.keyboard.press('KeyJ'); hit = true; } }
  expect(hit).toBe(true); await page.waitForTimeout(1500);
  await page.keyboard.press('Escape'); await page.click('#btn-quit');
  await page.click('#btn-settings'); await page.click('#btn-keys'); await page.click('#set-reset'); await expect(page.locator('#binds .row').first()).toContainText('Space');
});

test('accessibility: high-contrast ring, left-handed, captions and easier timing are switchable and remembered', async ({ page }) => {
  test.setTimeout(120000);
  await boot(page); await page.click('#btn-settings');
  for (const id of ['#set-contrast', '#set-lefty', '#set-captions', '#set-easy']) { await page.click(id); await expect(page.locator(id)).toHaveAttribute('aria-pressed', 'true'); }
  await expect(page.locator('body')).toHaveClass(/hc/); await expect(page.locator('body')).toHaveClass(/lefty/);
  await page.reload(); await page.waitForSelector('body[data-ready]'); await expect(page.locator('body')).toHaveClass(/hc/); await expect(page.locator('body')).toHaveClass(/lefty/);
  await page.click('#btn-settings'); await expect(page.locator('#set-captions')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#set-easy')).toHaveAttribute('aria-pressed', 'true'); await page.click('#btn-back');
  await page.click('#btn-play'); await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
  const box = await page.locator('#btn-pause').boundingBox(); expect(box.x).toBeLessThan(100);                    // the pause button moved to the left
  await page.waitForFunction(() => !document.getElementById('caption').classList.contains('hidden'), null, { timeout: 90000 });   // a sound caption showed up
  await expect(page.locator('#caption')).toHaveText(/\[/);
});

test('works offline: a match on the night beach starts and plays without a network', async ({ page, context }) => {
  test.setTimeout(150000);
  await boot(page);
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  await controlled(page);
  await context.setOffline(true); await page.reload(); await page.waitForSelector('body[data-ready]');
  await page.click('#btn-play'); await page.locator('#o-beach .chip').nth(2).click(); await page.click('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__spikeSands.match.m.score[0] + window.__spikeSands.match.m.score[1] >= 0 && window.__spikeSands.state.clock > 6, null, { timeout: 60000 });
});
