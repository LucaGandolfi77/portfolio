import { expect, test } from '@playwright/test';

/* Scalpel-2 is a static canvas game: no build step, served from the repo. */
const APP = '/games/scalpel-2/';
test.use({ video: 'off', viewport: { width: 390, height: 844 } });
test.setTimeout(90_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.url().includes('/games/scalpel-2/') && r.status() >= 400) {
      errors.push(`${r.status()} ${r.url()}`);
    }
  });
  return errors;
}

async function open(page) {
  await page.goto(APP);
  await page.waitForFunction(() => window.S2 && window.S2.App && window.S2.App.isLoaded(), null, { timeout: 25_000 });
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('.hero-title')).toContainText('SCALPEL');
}

async function dismissDialogue(page) {
  for (let i = 0; i < 12; i++) {
    if (await page.locator('#dialogue').isHidden()) return;
    await page.locator('#dialogue').click();
    await page.waitForTimeout(420);
  }
  await expect(page.locator('#dialogue')).toBeHidden();
}

async function openFirstChapter(page) {
  await open(page);
  await page.getByText('CHAPTER SELECT', { exact: true }).click();
  await expect(page.locator('.chapter-card').first()).toBeVisible();
  await page.locator('.chapter-card:not(.locked)').first().click();
  await expect(page.getByText('BEGIN OPERATION', { exact: true })).toBeVisible();
  await page.getByText('BEGIN OPERATION', { exact: true }).click();
  await dismissDialogue(page);
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.evaluate(() => S2.StateMachine.getState())).resolves.toBe('surgery');
}

function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test('title menu is playable and hides unfinished modes', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await expect(page.locator('.hero-title')).toContainText('2');
  for (const label of ['CONTINUE STORY', 'CHAPTER SELECT', 'DAILY SURGERY', 'SANDBOX', 'ANATOMY VIEWER', 'HOW TO PLAY']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  for (const hidden of ['BOSS RUSH', 'ENDLESS', 'ZOMBIE', 'ALIEN AUTOPSY', 'PANDEMIC', 'VETERINARY']) {
    await expect(page.getByText(hidden, { exact: true })).toHaveCount(0);
  }
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('story chapter starts, incision advances the step, pause resumes', async ({ page }) => {
  const errors = collectErrors(page);
  await openFirstChapter(page);

  await expect(page.locator('#hud-step-index')).toContainText('STEP 1');
  await expect(page.locator('#hud-step-name')).toContainText('incision');

  const box = await page.locator('#gameCanvas').boundingBox();
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width * 0.21;
  const x1 = box.x + box.width * 0.79;
  /* Dispatch the gesture in-page: real CDP mouse moves are slow enough on
     mobile emulation to hit the 8s step timer. */
  await page.evaluate(({ start, end, py }) => {
    const canvas = document.getElementById('gameCanvas');
    const base = { bubbles: true, cancelable: true, clientY: py, button: 0 };
    canvas.dispatchEvent(new MouseEvent('mousedown', { ...base, clientX: start }));
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const x = start + (end - start) * (i / steps);
      canvas.dispatchEvent(new MouseEvent('mousemove', { ...base, clientX: x }));
    }
    canvas.dispatchEvent(new MouseEvent('mouseup', { ...base, clientX: end }));
  }, { start: x0, end: x1, py: y });

  await expect(page.locator('#hud-step-index')).toContainText('STEP 2', { timeout: 5_000 });
  const accuracy = parseInt(await page.locator('#hud-accuracy').innerText(), 10);
  expect(accuracy).toBeGreaterThanOrEqual(90);
  expect(await page.locator('#hud-score').innerText()).not.toBe('0');
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  await page.locator('#hud-pause').click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await expect(page.evaluate(() => S2.StateMachine.getState())).resolves.toBe('paused');
  /* Longer than the 6s step timer: pausing must freeze it. */
  await page.waitForTimeout(7_000);
  await expect(page.evaluate(() => S2.StateMachine.getState())).resolves.toBe('paused');
  await expect(page.locator('#hud-step-index')).toContainText('STEP 2');
  await page.getByText('RESUME OPERATION', { exact: true }).click();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.evaluate(() => S2.StateMachine.getState())).resolves.toBe('surgery');
  await expect(page.locator('#hud-step-index')).toContainText('STEP 2');
  expect(errors).toEqual([]);
});

test('sandbox selection enters the theatre', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.getByText('SANDBOX', { exact: true }).click();
  await expect(page.getByText(/select an organ to practice/i)).toBeVisible();
  await page.locator('.chapter-card').first().click();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#hud-pause')).toBeVisible();
  await expect(page.locator('#instrument-bar .instrument-btn')).toHaveCount(4);
  await expect(page.evaluate(() => S2.StateMachine.getState())).resolves.toBe('sandbox');

  await page.locator('#hud-pause').click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await page.getByText('RESUME PRACTICE', { exact: true }).click();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.evaluate(() => S2.StateMachine.getState())).resolves.toBe('sandbox');
  expect(errors).toEqual([]);
});

test('anatomy viewer opens an organ and its quiz', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.getByText('ANATOMY VIEWER', { exact: true }).click();
  await expect(page.getByText(/explore 8 human organs/i)).toBeVisible();
  await page.locator('.chapter-card').first().click();
  await expect(page.getByText('FACTS', { exact: true })).toBeVisible();
  await page.getByText('START QUIZ', { exact: true }).click();
  await expect(page.getByText(/QUESTION 1\/\d+/)).toBeVisible();
  expect(errors).toEqual([]);
});
