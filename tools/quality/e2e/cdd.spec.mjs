import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/* Cena della Ditta 2026 — Red Curtain Edition 3.0: 3D theatre, registry hub, nine minigames, how-to, settings and PWA assets. */
const APP = '/games/cdd/';
test.use({ video: 'off', viewport: { width: 390, height: 844 } });
test.setTimeout(150_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => {
    if (r.url().includes('/games/cdd/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

async function open(page, stage = '3d') {
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__cdd && window.__cdd.ready, null, { timeout: 25_000 });
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#hubTitle')).toContainText('CENA DELLA DITTA');
  await expect(page.locator('html')).toHaveAttribute('data-cdd-stage', stage, { timeout: 30_000 });
}

/* Hub cards open a "how to play" card the first time; PLAY starts the game. */
async function playFromCard(page, id) {
  await page.locator(`[data-game="${id}"]`).click();
  await expect(page.locator('#overlay')).toHaveAttribute('data-kind', 'howto');
  await expect(page.locator('#overlayPanel .howto-steps li')).toHaveCount(3);
  await page.locator('[data-action="howto-play"]').click();
  await expect(page.locator('#gameHud')).toBeVisible();
}

async function finishAndBack(page, score = 700) {
  await page.evaluate((value) => window.__cdd.finish(value), score);
  await expect(page.locator('#overlayPanel')).toContainText(String(score));
  await page.locator('[data-action="hub"]').click();
  await expect(page.locator('#hub')).toBeVisible();
}

test('3D theatre boots with the layered Red Curtain marquee and Fidenza copy', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await expect(page.locator('#stage3d')).toBeVisible();
  const stage = await page.evaluate(() => {
    const c = document.getElementById('stage3d');
    return {
      mode: window.__cdd.stage(),
      w: c.width,
      h: c.height,
      title: document.title,
      fill: getComputedStyle(document.querySelector('.mt-fill')).backgroundImage
    };
  });
  expect(stage.mode).toBe('3d');
  expect(stage.w).toBeGreaterThan(100);
  expect(stage.h).toBeGreaterThan(100);
  expect(stage.title).toContain('Red Curtain Edition');
  expect(stage.fill).toContain('gradient');

  /* Three stacked sticker layers: white outer outline, ink outline, yellow fill. */
  await expect(page.locator('#hubTitle .mt-layer')).toHaveCount(3);
  await expect(page.locator('#hubTitle .mt-outer')).toContainText('CENA DELLA DITTA');
  await expect(page.locator('#hubTitle .mt-ink')).toContainText('CENA DELLA DITTA');
  await expect(page.locator('#hubTitle .mt-fill')).toContainText('CENA DELLA DITTA');
  await expect(page.locator('#hubTitle')).toHaveAttribute('aria-label', 'CENA DELLA DITTA');

  await expect(page.locator('#hubKicker')).toContainText("ANNO '26");
  await expect(page.locator('#hubTagline')).toContainText('Non voglio mica la luna');
  await expect(page.locator('#hubSub')).toContainText('Posto nuovo, stessa ricetta');
  await expect(page.locator('#hubFooter')).toContainText('Cena della Ditta');

  /* In 3D mode the 2D canvas stays transparent so the WebGL stage shows through. */
  const alpha = await page.evaluate(() => {
    const c = document.getElementById('game');
    return c.getContext('2d').getImageData(4, 4, 1, 1).data[3];
  });
  expect(alpha).toBe(0);
  expect(errors).toEqual([]);
});

test('missing GLB falls back to the 2D curtain backdrop without breaking the hub', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/assets/models/cdd-theatre.glb*', (route) => route.abort());
  await open(page, '2d');

  await expect(page.locator('#stage3d')).toBeHidden();
  await expect(page.locator('[data-game]')).toHaveCount(9);
  await expect(page.locator('#ruleText')).toContainText('NON SALTARE SUI TAVOLI');
  await expect(page.locator('#hubTitle')).toContainText('CENA DELLA DITTA');

  /* The 2D canvas paints the hub backdrop again when the 3D stage is unavailable. */
  await expect.poll(async () => page.evaluate(() => {
    const c = document.getElementById('game');
    const d = c.getContext('2d').getImageData(6, 6, 1, 1).data;
    return d[3];
  }), { timeout: 15_000 }).toBeGreaterThan(0);

  await playFromCard(page, 'runner');
  await expect(page.locator('#ghTitle')).toContainText('NON SALTARE SUI TAVOLI');
  expect(errors).toEqual([]);
});

test('dialogs manage focus, announce live results and localize controls', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  /* Info dialog: labelled heading, focus moves in, Tab stays trapped, Escape restores focus. */
  await page.locator('#infoBtn').click();
  const panel = page.locator('#overlayPanel');
  await expect(panel).toHaveAttribute('aria-labelledby', 'panelTitle');
  await expect(page.locator('#panelTitle')).toContainText('CENA DELLA DITTA 2026');
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('overlayPanel');
  await page.keyboard.press('Tab');
  await expect.poll(() => page.evaluate(() => !!document.activeElement.closest('#overlayPanel'))).toBe(true);
  await page.keyboard.press('Shift+Tab');
  await expect.poll(() => page.evaluate(() => !!document.activeElement.closest('#overlayPanel'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#overlay')).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('infoBtn');

  /* Starting a game moves focus to the canvas and announces it; pause/results are live. */
  await playFromCard(page, 'runner');
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('game');
  await expect(page.locator('#srLive')).toContainText('In gioco');
  await expect(page.locator('#srLive')).toContainText('NON SALTARE SUI TAVOLI');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#overlayPanel')).toHaveAttribute('aria-labelledby', 'panelTitle');
  await expect(page.locator('#panelTitle')).toContainText('PAUSA');
  await page.locator('[data-action="resume"]').click();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('#srLive')).toContainText('Gioco ripreso');
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('game');
  await page.evaluate(() => window.__cdd.finish(700));
  await expect(page.locator('#overlayPanel')).toContainText('700');
  await expect(page.locator('#srLive')).toContainText('Risultati');
  await expect(page.locator('#srLive')).toContainText('700');
  await page.locator('[data-action="hub"]').click();
  await expect(page.locator('#hub')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-game'))).toBe('runner');

  /* Localized ARIA labels follow the language toggle. */
  await page.locator('#langBtn').click();
  await expect(page.locator('.hub-tools')).toHaveAttribute('aria-label', 'Settings');
  await expect(page.locator('#game')).toHaveAttribute('aria-label', 'Game area');
  await expect(page.locator('.menu-grid')).toHaveAttribute('aria-label', 'Minigames');
  await expect(page.locator('#ghPause')).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('#ctrlLeft')).toHaveAttribute('aria-label', 'Left lane');
  await expect(page.locator('#muteBtn')).toHaveAttribute('aria-label', 'Mute audio');
  await page.locator('#muteBtn').click();
  await expect(page.locator('#muteBtn')).toHaveAttribute('aria-label', 'Unmute audio');
  await page.locator('#muteBtn').click();
  await page.evaluate(() => window.__cdd.open('runner'));
  await expect(page.locator('#srLive')).toContainText('Now playing');
  await page.evaluate(() => window.__cdd.hub());
  await expect(page.locator('#hub')).toBeVisible();
  await page.locator('#langBtn').click();
  await expect(page.locator('.hub-tools')).toHaveAttribute('aria-label', 'Impostazioni');
  await expect(page.locator('#muteBtn')).toHaveAttribute('aria-label', 'Muta audio');
  expect(errors).toEqual([]);
});

test('service worker keeps the 3D theatre available offline', async ({ page, context }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(async () => {
    if (!navigator.serviceWorker.controller) return false;
    const want = ['./assets/models/cdd-theatre.glb', '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js'];
    const keys = await caches.keys();
    for (const w of want) {
      const abs = new URL(w, location.href).href;
      let hit = false;
      for (const k of keys) {
        const cache = await caches.open(k);
        if (await cache.match(abs)) { hit = true; break; }
      }
      if (!hit) return false;
    }
    return true;
  }), { timeout: 30_000 }).toBe(true);

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__cdd && window.__cdd.ready, null, { timeout: 30_000 });
    await expect(page.locator('#hub')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-cdd-stage', '3d', { timeout: 30_000 });
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});

test('daily challenge tracks the five games, completes the night and grows the streak', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await expect(page.locator('#hubDaily')).toContainText('SFIDA 0/5');

  await page.evaluate(() => { window.__cdd.open('runner'); window.__cdd.finish(700); });
  await expect(page.locator('#overlayPanel')).toContainText('700');
  await page.locator('[data-action="hub"]').click();
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#hubDaily')).toContainText('SFIDA 1/5');

  for (const [id, score] of [['throw', 500], ['raffle', 500], ['outfit', 500], ['dj', 500]]) {
    await page.evaluate(({ gameId, value }) => {
      if (gameId === 'dj') window.__cdd.unlockAll();
      window.__cdd.open(gameId);
      window.__cdd.finish(value);
    }, { gameId: id, value: score });
    await expect(page.locator('#overlayPanel')).toContainText(String(score));
    if (id === 'dj') await expect(page.locator('#overlayPanel')).toContainText('SFIDA DELLA SERATA COMPLETATA');
    await page.locator('[data-action="hub"]').click();
    await expect(page.locator('#hub')).toBeVisible();
  }
  await expect(page.locator('#hubDaily')).toContainText('SERATA COMPLETA');
  await expect(page.locator('#hubDaily')).toContainText('🔥1');
  await page.locator('#pagellaBtn').click();
  await expect(page.locator('#overlayPanel')).toContainText('SERIE DI SERATE');
  await page.locator('[data-action="close"]').click();

  await page.locator('#langBtn').click();
  await expect(page.locator('#hubDaily')).toContainText('FULL NIGHT');
  await page.locator('#langBtn').click();
  await expect(page.locator('#hubDaily')).toContainText('SERATA COMPLETA');
  expect(errors).toEqual([]);
});

test('results and pagella export shareable PNG cards', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.evaluate(() => { window.__cdd.open('runner'); window.__cdd.finish(1300); });
  await expect(page.locator('#overlayPanel')).toContainText('1300');
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 20_000 }),
    page.locator('[data-action="share-result"]').click()
  ]);
  expect(download.suggestedFilename()).toBe('cena-della-ditta-26-runner.png');
  const resultPng = readFileSync(await download.path());
  expect(resultPng.length).toBeGreaterThan(10_000);
  expect([...resultPng.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  await expect(page.locator('#toast')).toContainText('Immagine pronta');

  await page.locator('[data-action="hub"]').click();
  await expect(page.locator('#hub')).toBeVisible();
  await page.evaluate(() => window.__cdd.unlockAll());
  await page.locator('#pagellaBtn').click();
  await expect(page.locator('#overlayPanel')).toContainText('PAGELLA DELLA CENA');
  const [download2] = await Promise.all([
    page.waitForEvent('download', { timeout: 20_000 }),
    page.locator('[data-action="share-pagella"]').click()
  ]);
  expect(download2.suggestedFilename()).toBe('cena-della-ditta-26-pagella.png');
  const pagellaPng = readFileSync(await download2.path());
  expect(pagellaPng.length).toBeGreaterThan(10_000);
  expect([...pagellaPng.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  await page.locator('[data-action="close"]').click();
  expect(errors).toEqual([]);
});

test('hub shows nine games in two sections, the rule, info and language toggle', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await expect(page.locator('#ruleText')).toContainText('NON SALTARE SUI TAVOLI');
  await expect(page.locator('[data-game]')).toHaveCount(9);
  await expect(page.locator('.menu-section')).toHaveCount(2);
  await expect(page.locator('[data-new]:visible')).toHaveCount(4);
  await expect(page.locator('[data-game="dj"]')).toHaveClass(/locked/);
  await expect(page.locator('[data-game="dj"] [data-lock]')).toContainText('0/4');
  await expect(page.locator('#hubSummary')).toContainText('0/9');
  await expect(page.locator('#outfitLabel')).toContainText('CLASSICO');

  await page.locator('#infoBtn').click();
  await expect(page.locator('#overlayPanel')).toContainText('19 DICEMBRE 2026');
  await expect(page.locator('#overlayPanel')).toContainText('Non saltare sui tavoli');
  await expect(page.locator('#overlayPanel')).toContainText('COMANDI');
  await expect(page.locator('#overlayPanel')).toContainText('Via Michele Leoni 12');
  await expect(page.locator('#overlayPanel')).toContainText('@cena_della_ditta');
  await page.locator('[data-action="close"]').click();

  await page.locator('#langBtn').click();
  await expect(page.locator('#hubTitle')).toContainText('COMPANY DINNER');
  await expect(page.locator('#ruleText')).toContainText('DO NOT JUMP ON THE TABLES');
  await page.locator('#langBtn').click();
  await expect(page.locator('#hubTitle')).toContainText('CENA DELLA DITTA');
  expect(errors).toEqual([]);
});

test('outfit picker changes the selected look', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.locator('#outfitTool').click();
  await expect(page.locator('#overlayPanel')).toContainText('MIGLIOR OUTFIT');
  await page.locator('[data-outfit="elegant"]').click();
  await expect(page.locator('#outfitLabel')).toContainText('ELEGANTE');
  await page.locator('[data-action="close"]').click();
  expect(errors).toEqual([]);
});

test('runner starts, pauses, resumes and records a result', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await playFromCard(page, 'runner');
  await expect(page.locator('#ghTitle')).toContainText('NON SALTARE SUI TAVOLI');
  await expect(page.locator('#ghExtra')).toContainText('🍞');

  await page.locator('#ctrlJump').click();
  await page.keyboard.press('KeyP');
  await expect(page.locator('#overlayPanel')).toContainText('PAUSA');
  await page.locator('[data-action="resume"]').click();
  await expect(page.locator('#overlay')).toBeHidden();

  await page.evaluate(() => window.__cdd.finish(700));
  await expect(page.locator('#overlayPanel')).toContainText('700');
  await expect(page.locator('#overlayPanel')).toContainText('1200');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  expect(errors).toEqual([]);
});

test('throw, raffle and outfit minigames respond', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await page.evaluate(() => window.__cdd.open('throw'));
  await page.waitForTimeout(500);
  const box = await page.locator('#game').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.82);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.22, box.y + box.height * 0.23, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#ghExtra')).toContainText('9');
  await finishAndBack(page, 500);

  await page.evaluate(() => window.__cdd.open('raffle'));
  for (let i = 0; i < 3; i++) {
    await page.locator('#actionBtn').click();
    await page.waitForTimeout(180);
  }
  expect(parseInt(await page.locator('#ghScore').innerText(), 10)).toBeGreaterThan(0);
  await finishAndBack(page, 500);

  await page.evaluate(() => window.__cdd.open('outfit'));
  await page.waitForTimeout(400);
  await page.mouse.click(390 * 0.18, 844 * 0.82);
  await expect(page.locator('#ghScore')).not.toHaveText('0');
  await finishAndBack(page, 500);
  expect(errors).toEqual([]);
});

test('DJ is locked until the other four are played, then runs', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.locator('[data-game="dj"]').click();
  await expect(page.locator('#toast')).toContainText('Prima gioca le prime 4 portate');
  await expect(page.locator('#gameHud')).toBeHidden();

  await page.evaluate(() => window.__cdd.unlockAll());
  await page.evaluate(() => window.__cdd.open('dj'));
  await expect(page.locator('#ghTitle')).toContainText('DJ SET');
  for (let i = 0; i < 4; i++) await page.locator(`[data-lane="${i}"]`).click();
  await page.waitForTimeout(2600);
  for (let i = 0; i < 4; i++) await page.locator(`[data-lane="${i}"]`).click();
  await page.waitForTimeout(300);
  expect(parseInt(await page.locator('#ghScore').innerText(), 10)).toBeGreaterThanOrEqual(0);
  await finishAndBack(page, 900);
  expect(errors).toEqual([]);
});

test('pagella unlocks when all five have been played', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.evaluate(() => window.__cdd.unlockAll());
  await page.locator('#pagellaBtn').click();
  await expect(page.locator('#overlayPanel')).toContainText('PAGELLA DELLA CENA');
  await expect(page.locator('#overlayPanel')).toContainText('19 DICEMBRE 2026');
  await expect(page.locator('.pagella-rank')).toBeVisible();
  await page.locator('[data-action="close"]').click();
  expect(errors).toEqual([]);
});

test('BRINDISI pours while held and judges against the gold line', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await playFromCard(page, 'toast');
  await expect(page.locator('#ghTitle')).toContainText('BRINDISI');
  await expect(page.locator('#actionBtn')).toContainText('TIENI PER VERSARE');
  await page.evaluate(() => window.__cdd.autoPause(false));
  await page.evaluate(() => window.__cdd.step(0.4));
  /* Pour with the hold button: compute how long to hold for the target. */
  const plan = await page.evaluate(() => {
    const s = window.__cdd.state();
    return { target: s.target, rate: s.rate };
  });
  const btn = await page.locator('#actionBtn').boundingBox();
  await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await page.mouse.down();
  /* Hold well past the 260 ms keyboard auto-release: a real press must stay held. */
  await page.waitForTimeout(400);
  await page.evaluate((t) => window.__cdd.step(t), (plan.target - plan.rate * 0.16) / plan.rate);
  const pouring = await page.evaluate(() => window.__cdd.state().phase);
  expect(pouring).toBe('pour');
  await page.mouse.up();
  await page.evaluate(() => window.__cdd.step(0.7));
  const judged = await page.evaluate(() => window.__cdd.state().results);
  expect(judged).toHaveLength(1);
  expect(['perfect', 'good', 'ok', 'miss']).toContain(judged[0]);

  /* Holding to the brim spills: zero points for that flute. */
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++) {
      const s = window.__cdd.state();
      if (s.phase === 'ready' && s.slide <= 0.05) break;
      window.__cdd.step(0.1);
    }
  });
  await page.locator('#game').focus();
  await page.keyboard.down('Space');
  await page.evaluate(() => window.__cdd.step(6));
  await page.keyboard.up('Space');
  await page.evaluate(() => window.__cdd.step(0.2));
  expect(await page.evaluate(() => window.__cdd.state().spills)).toBe(1);
  await finishAndBack(page, 1200);
  expect(errors).toEqual([]);
});

test('SCAMBIO DI REGALI matches pairs with taps and keyboard', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await playFromCard(page, 'gifts');
  await page.evaluate(() => { window.__cdd.autoPause(false); window.__cdd.step(1); });
  /* Find a pair from the dealt deck and tap both cards on the canvas. */
  const hits = await page.evaluate(() => {
    const s = window.__cdd.state();
    const a = 0;
    const b = s.cards.findIndex((c, i) => i !== a && c.key === s.cards[a].key);
    return { a, b, n: s.cards.length };
  });
  expect(hits.n).toBe(12);
  await page.keyboard.press('Space'); // cursor 0
  await page.evaluate((b) => { window.__cdd.state().cursor = b; }, hits.b);
  await page.keyboard.press('Space');
  await page.evaluate(() => window.__cdd.step(0.3));
  const st = await page.evaluate(() => { const s = window.__cdd.state(); return { pairs: s.pairs, score: s.score }; });
  expect(st.pairs).toBe(1);
  expect(st.score).toBe(100);
  /* Arrow keys move the cursor. */
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.__cdd.state().cursor)).toBe((hits.b + 1) % 12);
  await finishAndBack(page, 900);
  expect(errors).toEqual([]);
});

test('FOTO DI GRUPPO snaps with the button and shows the polaroid', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await playFromCard(page, 'photo');
  await expect(page.locator('#actionBtn')).toContainText('SCATTA');
  await page.evaluate(() => { window.__cdd.autoPause(false); window.__cdd.step(1.5); });
  /* Freeze the moods so the count cannot change between reading and snapping. */
  const ready = await page.evaluate(() => {
    const s = window.__cdd.state();
    s.people.forEach((p) => { p.t = 99; });
    return s.people.filter((p) => p.mood === 'ready').length;
  });
  await page.locator('#actionBtn').click();
  const after = await page.evaluate(() => { const s = window.__cdd.state(); return { phase: s.phase, last: s.lastPoints }; });
  expect(after.phase).toBe('review');
  expect(after.last).toBe(ready * 100 + (ready === 5 ? 500 : 0));
  /* Six shots (forced snaps after the timer) finish the game. */
  await page.evaluate(() => window.__cdd.step(60));
  await expect(page.locator('#overlay')).toHaveAttribute('data-kind', 'results');
  await expect(page.locator('#overlayPanel')).toContainText('FOTO PERFETTE');
  await page.locator('[data-action="hub"]').click();
  expect(errors).toEqual([]);
});

test('TORTELLI AL VOLO follows the pointer and ends the shift', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await playFromCard(page, 'tortelli');
  await page.evaluate(() => window.__cdd.autoPause(false));
  const box = await page.locator('#game').boundingBox();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.7);
  await page.evaluate(() => window.__cdd.step(0.5));
  expect(await page.evaluate(() => window.__cdd.state().trayX)).toBeLessThan(0.3);
  await page.keyboard.down('ArrowRight');
  await page.evaluate(() => window.__cdd.step(0.6));
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => window.__cdd.state().targetX)).toBeGreaterThan(0.6);
  await page.evaluate(() => window.__cdd.step(60));
  await expect(page.locator('#overlay')).toHaveAttribute('data-kind', 'results');
  await expect(page.locator('#overlayPanel')).toContainText('PRESI AL VOLO');
  await page.locator('[data-action="hub"]').click();
  expect(errors).toEqual([]);
});

test('how-to shows only once, settings persist and pausing holds the game-over beat', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await playFromCard(page, 'raffle');
  await page.evaluate(() => window.__cdd.hub());
  await page.locator('[data-game="raffle"]').click();
  await expect(page.locator('#gameHud')).toBeVisible();
  await expect(page.locator('#overlay')).toBeHidden();

  /* Pause -> How to play -> resume. */
  await page.keyboard.press('KeyP');
  await page.locator('[data-action="howto-pause"]').click();
  await expect(page.locator('#overlayPanel .howto-steps li')).toHaveCount(3);
  await page.locator('[data-action="resume"]').click();
  await expect(page.locator('#overlay')).toBeHidden();
  await page.evaluate(() => window.__cdd.hub());

  /* Settings: volumes, motion and tutorial reset are saved. */
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#panelTitle')).toContainText('IMPOSTAZIONI');
  await page.locator('[data-setting="music"]').fill('20');
  await page.locator('[data-setting="motion"]').selectOption('reduce');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await page.locator('[data-action="howto-reset"]').click();
  await expect(page.locator('#toast')).toContainText('I tutorial riappariranno');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cdd.settings.v1')));
  expect(saved.music).toBeCloseTo(0.2);
  expect(saved.motion).toBe('reduce');
  await page.locator('[data-action="close"]').click();

  /* A pause during the game-over beat keeps the results back until resume. */
  await page.evaluate(() => { window.__cdd.autoPause(false); window.__cdd.open('photo'); });
  await page.evaluate(() => {
    const s = window.__cdd.state();
    s.shot = 5; s.phase = 'live';
  });
  await page.locator('#actionBtn').click();
  /* Step past the polaroid and pause in the same task, before the real loop runs. */
  await page.evaluate(() => { window.__cdd.step(1.4); window.__cdd.pause(); });
  await expect(page.locator('#overlay')).toHaveAttribute('data-kind', 'pause');
  await page.evaluate(() => window.__cdd.step(3));
  await expect(page.locator('#overlay')).toHaveAttribute('data-kind', 'pause');
  await page.locator('[data-action="resume"]').click();
  await page.evaluate(() => window.__cdd.step(1));
  await expect(page.locator('#overlay')).toHaveAttribute('data-kind', 'results');
  expect(errors).toEqual([]);
});

test('phone landscape keeps cards above the fold and controls at the sides', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page);
  const card = await page.locator('[data-game="runner"]').boundingBox();
  expect(card.y + card.height).toBeLessThan(390);
  await page.evaluate(() => window.__cdd.open('runner'));
  const left = await page.locator('#ctrlLeft').boundingBox();
  const jump = await page.locator('#ctrlJump').boundingBox();
  expect(left.x).toBeLessThan(120);
  expect(jump.x + jump.width).toBeGreaterThan(844 - 140);
  expect(errors).toEqual([]);
});
