import { expect, test } from '@playwright/test';

const APP = '/projects/mira/';
const HEAVY = /\/_vision\/(models|mediapipe)\/|props3d\.json/;

/** Track every request of the context (page and service worker). */
function watchRequests(context) {
  const urls = [];
  context.on('request', (request) => urls.push(new URL(request.url()).pathname));
  return { all: urls, heavy: () => urls.filter((url) => HEAVY.test(url)) };
}

async function openCamera(page) {
  await page.goto(APP);
  await page.click('#btnStart');
  await expect(page.locator('#start')).not.toHaveClass(/\bon\b/, { timeout: 20000 });
}

async function pick(page, id) {
  await page.locator('#fx-' + id).evaluate((node) => node.click());
  await expect(page.locator('#stackTitle')).not.toHaveText('', { timeout: 5000 });
}

async function settled(page) {
  await expect(page.locator('#loadPill')).toBeHidden({ timeout: 90000 });
}

test.describe.configure({ mode: 'serial' });

test.describe('MIRA', () => {
  test('opens with no model download; packs load only for the effect that needs them', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'Network behaviour is covered on desktop.');
    test.setTimeout(180000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const net = watchRequests(context);

    await page.goto(APP);
    await page.waitForLoadState('networkidle');
    expect(net.heavy()).toEqual([]);
    await page.click('#btnStart');
    await expect(page.locator('#effectName')).toHaveText('No effect');
    await page.waitForTimeout(1500);
    expect(net.heavy(), 'enabling the camera downloads nothing').toEqual([]);

    await pick(page, 'quack');
    await settled(page);
    const afterQuack = net.heavy();
    expect(afterQuack.some((url) => url.endsWith('face_landmarker.task'))).toBe(true);
    expect(afterQuack.some((url) => url.endsWith('props3d.json'))).toBe(true);
    expect(afterQuack.some((url) => /hand_landmarker|selfie_segmenter/.test(url))).toBe(false);
    await expect(page.locator('body')).toHaveAttribute('data-faces', /[1-9]/, { timeout: 30000 });

    const before = net.heavy().length;
    for (const id of ['hexshades', 'bloom', 'bobble', 'dog']) {
      await pick(page, id);
      await settled(page);
    }
    expect(net.heavy().length, 'face effects share the face model').toBe(before);

    await pick(page, 'space');
    await settled(page);
    const added = net.heavy().slice(before);
    expect(added.map((url) => url.split('/').pop())).toEqual(['selfie_segmenter.tflite']);

    // Cached for next time: a fresh page reads everything from Cache Storage.
    const page2 = await context.newPage();
    const n = net.heavy().length;
    await page2.goto(APP);
    await page2.click('#btnStart');
    await page2.locator('#fx-gems').evaluate((node) => node.click());
    await expect(page2.locator('#loadPill')).toBeHidden({ timeout: 60000 });
    await expect(page2.locator('#effectMeta')).not.toContainText('first use');
    expect(net.heavy().slice(n)).toEqual([]);
    await page2.close();
    expect(errors).toEqual([]);
  });

  test('a download shows progress and can be cancelled', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'Covered on desktop.');
    test.setTimeout(120000);
    await context.clearCookies();
    await openCamera(page);
    await page.evaluate(() => caches.delete('mira-models-v1'));
    await page.reload();
    await page.click('#btnStart');
    await expect(page.locator('#start')).not.toHaveClass(/\bon\b/, { timeout: 20000 });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 300 * 1024, uploadThroughput: 100000 });
    await pick(page, 'puppet');
    await expect(page.locator('#loadPill')).toBeVisible();
    await expect(page.locator('#loadTitle')).toContainText('Hand model');
    await expect(page.locator('#loadDetail')).toContainText(/of .*MB/);
    await page.click('#loadCancel');
    await expect(page.locator('#loadPill')).toBeHidden();
    await expect(page.locator('#effectName')).toHaveText('No effect');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  });

  test('effects, filters, scan, game and capture preview', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'The heavy pipeline is covered on desktop; mobile has a layout test.');
    test.setTimeout(180000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openCamera(page);

    // A swipe on the viewfinder moves the one effect carousel. It runs
    // before any tracking starts: software-rendered headless Chromium blocks
    // input for a second per frame once a face model runs.
    const box = await page.locator('#touch').boundingBox();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4, { steps: 2 });
    await page.mouse.up();
    await expect(page.locator('#stackTitle')).not.toHaveText('No effect');
    await settled(page);

    // Colour filters are effects: picking one replaces the current effect.
    await page.click('#btnFilters');
    await expect(page.locator('#browser')).toBeVisible();
    await expect(page.locator('.cat-pill.on')).toContainText('FILTERS');
    await page.locator('.fx-tile', { hasText: 'Van Gogh' }).click();
    await expect(page.locator('#browser')).toBeHidden();
    await expect(page.locator('#stackTitle')).toHaveText('Van Gogh');

    await page.click('#btnBrowse');
    await expect(page.locator('#browser')).toBeVisible();
    await page.locator('.cat-pill', { hasText: 'ANIMALS' }).click();
    await page.locator('.fx-tile', { hasText: 'Doggo' }).click();
    await expect(page.locator('#browser')).toBeHidden();
    await settled(page);
    await expect(page.locator('#stackTitle')).toHaveText('Doggo');
    await expect(page.locator('#btnFilters')).not.toHaveClass(/\bon\b/);
    await expect(page.locator('body')).toHaveAttribute('data-faces', /[1-9]/, { timeout: 30000 });
    const painted = await page.evaluate(() => {
      const canvas = document.querySelector('#fxCanvas');
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let alpha = 0;
      for (let index = 3; index < data.length; index += 4) if (data[index] > 0) alpha += 1;
      return alpha;
    });
    expect(painted).toBeGreaterThan(500);


    await pick(page, 'scan');
    await settled(page);
    await expect(page.locator('#scanPanel')).toBeVisible();
    await page.click('#btnAnalyze');
    await expect(page.locator('#paletteResult .season')).toHaveText(/Winter|Summer|Autumn|Spring/, { timeout: 15000 });
    await expect(page.locator('#btnStyleCard')).toBeEnabled();

    await pick(page, 'snack');
    await expect(page.locator('#gamePanel')).toBeVisible();
    await page.click('#btnPlay');
    await expect(page.locator('#playLives')).toHaveText('3');

    await pick(page, 'bubble');
    await settled(page);
    await page.click('#btnShutter');
    await expect(page.locator('#preview')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#previewImg')).toHaveAttribute('src', /^blob:/);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#previewSave')]);
    expect(download.suggestedFilename()).toMatch(/^mira-.*\.jpg$/);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pf.mira.gallery_v1') || '[]').length)).toBeGreaterThan(0);
    await page.click('#previewClose');
    await expect(page.locator('#preview')).toBeHidden();
    await page.click('#btnGallery');
    await expect(page.locator('.gallery-item')).not.toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.click('#btnMore');
    await page.click('#btnNeural');
    await expect(page.locator('#neuralModal')).toBeVisible();
    await expect(page.locator('.neural-style')).toHaveCount(5);
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
  });

  test('hand effects share one hand model', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'The hand model is exercised on desktop.');
    test.setTimeout(180000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openCamera(page);
    await pick(page, 'airdraw');
    await settled(page);
    await expect(page.locator('#handTray')).toBeVisible();
    await expect(page.locator('#handStatus')).toContainText(/ready|detected/);
    await page.locator('#handSize').fill('10');
    await expect(page.locator('#handSizeVal')).toHaveText('10');
    await pick(page, 'nails');
    await expect(page.locator('#loadPill')).toBeHidden();
    await expect(page.locator('#handTray')).toHaveClass(/nails/);
    await expect(page.locator('.nail-preset')).toHaveCount(6);
    await pick(page, 'puppet');
    await expect(page.locator('.puppet-chip')).toHaveCount(12);
    expect(errors).toEqual([]);
  });

  test('a shared link restores the effect and asks before downloading', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'Covered on desktop.');
    test.setTimeout(120000);
    // A 0.6.0 link stacked lens + look + stickers; it opens as one effect.
    await page.goto(APP + '?lens=cat&look=cyber&stickers=crown&intensity=0.4');
    await page.evaluate(() => caches.delete('mira-models-v1'));
    await page.reload();
    await page.click('#btnStart');
    await expect(page.locator('#stackTitle')).toHaveText('Kitty');
    await expect(page.locator('#loadPill')).toBeVisible();
    await expect(page.locator('#loadCancel')).toHaveText('Download');
    await page.click('#loadCancel');
    await settled(page);
    await page.click('#stackPill');
    await expect(page.locator('#shareInput')).toHaveValue(/lens=cat/);
    await expect(page.locator('#shareInput')).not.toHaveValue(/look=|stickers=/);
    await page.keyboard.press('Escape');

    // Without a lens the look wins, without either the first sticker.
    await page.goto(APP + '?look=cyber&stickers=crown');
    await page.click('#btnStart');
    await expect(page.locator('#stackTitle')).toHaveText('Cyberpunk');
    await page.goto(APP + '?stickers=crown,glasses');
    await page.click('#btnStart');
    await expect(page.locator('#stackTitle')).toHaveText('Crown');
  });

  test('phone layout: full-screen camera, controls inside the safe viewport', async ({ page }) => {
    await openCamera(page);
    const viewport = page.viewportSize();
    const shutter = await page.locator('#btnShutter').boundingBox();
    expect(shutter.y + shutter.height).toBeLessThanOrEqual(viewport.height);
    expect(Math.abs(shutter.x + shutter.width / 2 - viewport.width / 2)).toBeLessThan(2);
    const stage = await page.locator('#fxCanvas').boundingBox();
    expect(stage.width).toBeGreaterThanOrEqual(viewport.width - 1);
    expect(stage.height).toBeGreaterThanOrEqual(viewport.height - 1);
    for (const id of ['#btnFlip', '#btnFlash', '#btnTimer', '#btnGallery', '#btnBrowse']) {
      const box = await page.locator(id).boundingBox();
      expect(box.width, id).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width, id).toBeLessThanOrEqual(viewport.width);
    }
    await page.click('#btnTimer');
    await expect(page.locator('#timerBadge')).toHaveText('3s');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.click('#btnBrowse');
    const card = page.locator('#browser .sheet-card');
    await card.evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((a) => a.finished)));
    const sheet = await card.boundingBox();
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(viewport.height + 1);
  });
});
