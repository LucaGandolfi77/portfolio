import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const APP = '/projects/morse/index.html';

test.describe('Morse Studio', () => {
  test('converts live, manages favorites/history and exports WAV', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    });
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('MORSE STUDIO');

    await page.fill('#inputText', 'SOS HELLO');
    await expect(page.locator('#outputText')).toHaveValue('... --- ... / .... . .-.. .-.. ---', { timeout: 5000 });
    await expect(page.locator('#statDots')).not.toHaveText('0');
    await expect(page.locator('#statUnits')).not.toHaveText('0');
    await expect(page.locator('#statDuration')).not.toHaveText('0s');

    await page.click('[data-preset="SOS"]');
    await expect(page.locator('#inputText')).toHaveValue('SOS');
    await expect(page.locator('#outputText')).toHaveValue('... --- ...');

    await page.fill('#inputText', 'A#');
    await expect(page.locator('#outputText')).toHaveValue('.-', { timeout: 5000 });
    await expect(page.locator('#unknownNote')).toBeVisible();
    await expect(page.locator('#unknownNote')).toContainText('#');

    // Reference chart is keyboard accessible (buttons), searchable and filterable.
    await page.click('#refToggle');
    await expect(page.locator('#refToggle')).toHaveAttribute('aria-expanded', 'true');
    const allCount = await page.locator('.ref-item').count();
    expect(allCount).toBeGreaterThan(50);
    await page.selectOption('#refCategory', 'numbers');
    await expect(page.locator('.ref-item')).toHaveCount(10);
    await page.fill('#refSearch', '5');
    await expect(page.locator('.ref-item')).toHaveCount(1);
    await expect(page.locator('.ref-item')).toHaveText(/5/);
    await page.click('#refToggle');
    await expect(page.locator('#refToggle')).toHaveAttribute('aria-expanded', 'false');

    // Favorites: add, open panel, restore, remove.
    await page.fill('#inputText', 'HELLO');
    await expect(page.locator('#outputText')).toHaveValue('.... . .-.. .-.. ---', { timeout: 5000 });
    await page.click('#favBtn');
    await expect(page.locator('#favBtn')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#favToggle');
    await expect(page.locator('.fav-row')).toHaveCount(1);
    await page.fill('#inputText', 'CLEARED');
    await expect(page.locator('#outputText')).toHaveValue('-.-. .-.. . .- .-. . -..', { timeout: 5000 });
    await page.click('.fav-open');
    await expect(page.locator('#inputText')).toHaveValue('HELLO');
    await page.click('.fav-remove');
    await expect(page.locator('.fav-row')).toHaveCount(0);

    // History: expand, restore and clear with modal confirmation.
    await page.click('#histToggle');
    const historyRows = page.locator('.hist-row');
    expect(await historyRows.count()).toBeGreaterThan(0);
    await page.click('#clearHistoryBtn');
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Clear history');
    await page.locator('#modalActions button').last().click();
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('.hist-row')).toHaveCount(0);

    // Training: starts with a real prompt and resets records with confirmation.
    await page.click('#trainToggle');
    await expect(page.locator('.train-prompt')).toHaveText(/^[.\-]+$/);
    await page.click('#resetProgressBtn');
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Reset progress');
    await page.locator('#modalActions button').last().click();
    await expect(page.locator('#modal')).toBeHidden();

    // Waveform persists in storage.
    await page.selectOption('#waveform', 'square');
    let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.morse.save.v1')));
    expect(stored.settings.waveform).toBe('square');
    await page.reload();
    await expect(page.locator('#waveform')).toHaveValue('square');
    stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.morse.save.v1')));
    expect(stored.settings.waveform).toBe('square');

    // Playback status and token chip, then stop; WAV and TXT exports download.
    await page.fill('#inputText', 'SOS');
    await expect(page.locator('#outputText')).toHaveValue('... --- ...', { timeout: 5000 });
    await page.click('#playBtn');
    await expect(page.locator('#statusLabel')).toHaveText('Transmitting…');
    await expect(page.locator('#playToken')).not.toBeHidden();
    await page.click('#stopBtn');
    await expect(page.locator('#statusLabel')).toHaveText('Ready');

    const [wav] = await Promise.all([page.waitForEvent('download'), page.click('#exportWav')]);
    expect(wav.suggestedFilename()).toBe('morse.wav');
    const wavBuffer = await readFile(await wav.path());
    expect(wavBuffer.subarray(0, 4).toString()).toBe('RIFF');
    expect(wavBuffer.length).toBeGreaterThan(44);
    const [txt] = await Promise.all([page.waitForEvent('download'), page.click('#exportTxt')]);
    expect(txt.suggestedFilename()).toBe('morse.txt');

    // Space on a focused button must not trigger global Play.
    await page.click('#pauseBtn');
    await expect(page.locator('#statusLabel')).toHaveText('Pause');
    await page.keyboard.press('Space');
    await expect(page.locator('#statusLabel')).toHaveText('Pause');
    expect(errors).toEqual([]);
  });

  test('mobile layout has no overflow and readable controls', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'light');
    });
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('MORSE STUDIO');
    const metrics = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        editorFont: parseFloat(getComputedStyle(document.querySelector('#inputText')).fontSize),
        buttonHeight: rect('#toMorse')?.height,
        editorHeight: rect('#inputText')?.height,
        heroTitle: getComputedStyle(document.querySelector('.ms-hero h1')).fontSize
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.editorFont).toBeGreaterThanOrEqual(16);
    expect(metrics.buttonHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.editorHeight).toBeGreaterThanOrEqual(90);
    await page.click('#refToggle');
    await expect(page.locator('#refGrid')).toBeVisible();
  });

  test('switches language and keeps offline shell working', async ({ page, context }) => {
    await page.goto(APP);
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');
    await page.keyboard.press('Escape');
    await expect(page.locator('.ms-tagline')).toContainText('Trasmetti');
    await expect(page.locator('#toMorse')).toHaveText('→ Morse');

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('h1')).toHaveText('MORSE STUDIO');
      await page.fill('#inputText', 'SOS');
      await expect(page.locator('#outputText')).toHaveValue('... --- ...', { timeout: 5000 });
    } finally {
      await context.setOffline(false);
    }
  });
});
