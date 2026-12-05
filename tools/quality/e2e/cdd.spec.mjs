import { expect, test } from '@playwright/test';

/* Cena della Ditta 2026 — hub, five minigames and PWA assets. */
const APP = '/games/cdd/';
test.use({ video: 'off', viewport: { width: 390, height: 844 } });
test.setTimeout(90_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => {
    if (r.url().includes('/games/cdd/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

async function open(page) {
  await page.goto(APP);
  await page.waitForFunction(() => window.__cdd && window.__cdd.ready, null, { timeout: 25_000 });
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#hubTitle')).toContainText('CENA DELLA DITTA');
}

async function finishAndBack(page, score = 700) {
  await page.evaluate((value) => window.__cdd.finish(value), score);
  await expect(page.locator('#overlayPanel')).toContainText(String(score));
  await page.locator('[data-action="hub"]').click();
  await expect(page.locator('#hub')).toBeVisible();
}

test('hub shows five games, the rule, info and language toggle', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await expect(page.locator('#ruleText')).toContainText('NON SALTARE SUI TAVOLI');
  await expect(page.locator('[data-game]')).toHaveCount(5);
  await expect(page.locator('[data-game="dj"]')).toHaveClass(/locked/);
  await expect(page.locator('[data-game="dj"] [data-lock]')).toContainText('0/4');
  await expect(page.locator('#hubSummary')).toContainText('0/5');
  await expect(page.locator('#outfitLabel')).toContainText('CLASSICO');

  await page.locator('#infoBtn').click();
  await expect(page.locator('#overlayPanel')).toContainText('19 DICEMBRE 2026');
  await expect(page.locator('#overlayPanel')).toContainText('Non saltare sui tavoli');
  await expect(page.locator('#overlayPanel')).toContainText('COMANDI');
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
  await page.locator('[data-game="runner"]').click();
  await expect(page.locator('#gameHud')).toBeVisible();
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
  await expect(page.locator('#toast')).toContainText('Prima gioca gli altri 4 minigiochi');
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
