import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const APP = '/projects/raven-iq/';

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) errors.push(message.text());
  });
  return errors;
}

async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth
  }));
  expect(overflow.doc).toBeLessThanOrEqual(overflow.client + 1);
}

test('Raven IQ home uses liquid glass, sample preview, theme toggle and history', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(APP);

  await expect(page.locator('#view-home h1')).toContainText("Raven's Progressive Matrices");
  await expect(page.locator('#hero-preview .hero-preview-cell')).toHaveCount(9);
  await expect(page.locator('#hero-preview .hero-preview-cell.missing')).toHaveCount(1);
  await expect(page.locator('.mode-card')).toHaveCount(3);
  await expect(page.locator('#age-group')).toHaveValue('18-29');
  await expect(page.locator('#history-container .empty-state')).toBeVisible();

  // The glass theme: rounded translucent topbar + backdrop-filter when supported.
  const glass = await page.locator('.hero-preview-card').evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      radius: parseFloat(style.borderRadius),
      backdrop: style.backdropFilter || style.webkitBackdropFilter || ''
    };
  });
  expect(glass.radius).toBeGreaterThan(20);

  // Theme switch updates the root, the meta colour and persists locally.
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.click('#btn-theme');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#btn-theme')).toHaveText('Dark Mode');
  expect(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content)).toBe('#edf2fb');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.click('#btn-theme');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await expectNoHorizontalOverflow(page);
  // Main start buttons meet the 44px touch target on every viewport.
  const startHeights = await page.locator('[data-start-mode]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  expect(Math.min(...startHeights)).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});

test('Practice flow: feedback, flag, navigator, results, review and PNG card', async ({ page }) => {
  test.setTimeout(70000);
  const errors = collectErrors(page);
  await page.goto(APP);

  await page.click('[data-start-mode="practice"]');
  await expect(page.locator('#view-test')).toBeVisible();
  await expect(page.locator('#view-home')).toBeHidden();
  await expect(page.locator('#matrix-grid .matrix-cell')).toHaveCount(9);
  await expect(page.locator('#options-grid .option-btn')).toHaveCount(8);
  await expect(page.locator('#test-set-badge')).toContainText('Practice');
  await expect(page.locator('#test-timer')).toHaveText('Untimed');
  await expect(page.locator('#test-counter')).toHaveText('Item 1 / 12');

  // Answer the first matrix: practice reveals the correct/wrong state instantly.
  await page.locator('#options-grid .option-btn').first().click();
  await expect(page.locator('#practice-feedback')).toBeVisible();
  await expect(page.locator('#practice-feedback')).toHaveClass(/ok|bad/);
  await expect(page.locator('#options-grid .option-btn.correct')).toHaveCount(1);
  await expect(page.locator('#options-grid .option-btn.selected, #options-grid .option-btn.wrong').first()).toBeVisible();

  // Flag state and its accessible pressed state.
  await page.click('#btn-flag');
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#btn-flag')).toHaveClass(/flagged/);

  // Navigator drawer: answered/current/flagged states and jumping.
  await page.click('#btn-toggle-map');
  await expect(page.locator('#qmap-drawer')).toBeVisible();
  await expect(page.locator('#qmap-grid .qmap-cell')).toHaveCount(12);
  await expect(page.locator('#qmap-grid .qmap-cell.answered')).toHaveCount(1);
  await expect(page.locator('#qmap-grid .qmap-cell.current')).toHaveCount(1);
  await expect(page.locator('#qmap-grid .qmap-cell.flagged')).toHaveCount(1);
  await expect(page.locator('#qmap-summary')).toHaveText('1 of 12 answered');
  await page.locator('#qmap-grid .qmap-cell').nth(11).click();
  await expect(page.locator('#test-counter')).toHaveText('Item 12 / 12');
  await expect(page.locator('#btn-next')).toBeHidden();

  // Answer every matrix (re-visiting through the navigator) and submit.
  for (let i = 0; i < 12; i++) {
    await page.locator('#qmap-grid .qmap-cell').nth(i).click();
    await page.locator('#options-grid .option-btn').nth(i % 8).click();
  }
  await expect(page.locator('#qmap-summary')).toHaveText('12 of 12 answered');
  await expect(page.locator('#btn-finish')).toContainText('Submit Assessment');
  await page.click('#btn-finish');

  await expect(page.locator('#view-results')).toBeVisible();
  await expect(page.locator('#view-test')).toBeHidden();
  const iq = Number(await page.locator('#res-iq').innerText());
  expect(iq).toBeGreaterThanOrEqual(70);
  expect(iq).toBeLessThanOrEqual(145);
  await expect(page.locator('#res-band')).not.toHaveText('');
  await expect(page.locator('#res-bell-container svg.bell-svg')).toBeVisible();
  await expect(page.locator('#res-domains .domain-row')).toHaveCount(5);
  await expect(page.locator('#res-sets .set-card')).toHaveCount(3);
  await expect(page.locator('#review-strip .review-chip')).toHaveCount(12);

  // Review filter and chip navigation.
  await page.click('[data-review-filter="wrong"]');
  await expect(page.locator('[data-review-filter="wrong"]')).toHaveClass(/active/);
  await page.click('[data-review-filter="all"]');
  await expect(page.locator('#review-strip .review-chip')).toHaveCount(12);
  await page.locator('#review-strip .review-chip').nth(4).click();
  await expect(page.locator('#review-strip .review-chip').nth(4)).toHaveClass(/active/);
  await expect(page.locator('#review-detail .review-title')).toContainText('Item');

  // Offline PNG result card.
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btn-download-png')]);
  expect(download.suggestedFilename()).toMatch(/^raven-iq-\d+\.png$/);
  const png = readFileSync(await download.path());
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1350);
  expect(png.length).toBeGreaterThan(50000);

  // Copy summary shows feedback and a new assessment keeps local history.
  await page.click('#btn-copy-summary');
  await expect(page.locator('#toast')).toHaveClass(/show/);
  await page.click('#btn-new-test');
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page.locator('#history-container .history-row')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('Quick screening confirms partial submits and mobile results stay inside the viewport', async ({ page }) => {
  test.setTimeout(50000);
  const errors = collectErrors(page);
  await page.goto(APP);

  await page.click('[data-start-mode="quick"]');
  await expect(page.locator('#test-counter')).toHaveText('Item 1 / 18');
  await expect(page.locator('#test-timer')).toHaveText(/^1[45]:\d{2}$/);
  await page.locator('#options-grid .option-btn').first().click();
  await expect(page.locator('#btn-finish')).toContainText('(1/18)');

  let dialogMessage = '';
  page.once('dialog', async (dialog) => {
    dialogMessage = dialog.message();
    await dialog.accept();
  });
  await page.click('#btn-finish');
  await expect(page.locator('#view-results')).toBeVisible();
  expect(dialogMessage).toContain('17 unanswered');
  await expect(page.locator('#res-raw')).toContainText('1/18');
  await expect(page.locator('#res-ci')).not.toHaveText('—');
  await expectNoHorizontalOverflow(page);

  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 560) {
    const tooSmall = await page.evaluate(() => {
      const nodes = document.querySelectorAll('#view-results button, .topbar button, .topbar a');
      return Array.from(nodes)
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({
          label: (el.id || el.textContent || '').trim().slice(0, 24),
          h: Math.round(el.getBoundingClientRect().height),
          w: Math.round(el.getBoundingClientRect().width)
        }))
        .filter((item) => item.h < 44 || item.w < 44);
    });
    expect(tooSmall).toEqual([]);
  }
  expect(errors).toEqual([]);
});
