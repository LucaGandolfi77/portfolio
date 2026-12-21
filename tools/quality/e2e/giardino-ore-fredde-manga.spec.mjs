import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* IL GIARDINO DELLE ORE FREDDE — edizione manga: gira sulla build Vite in
   projects/giardino-ore-fredde/dist. Stessa storia e salvataggi del 3D, ma
   senza WebGL, senza Three.js e senza il kit Blender. */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'giardino-ore-fredde', 'dist', 'index.html');
const APP = '/projects/giardino-ore-fredde/dist/';

test.skip(!existsSync(DIST), 'build the app first: cd projects/giardino-ore-fredde && npm run build');
test.use({ video: 'off', trace: 'off' });
test.setTimeout(240_000);

async function enterMangaChapter(page, startAtTitle = true) {
  if (startAtTitle) {
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('.title-button-row [data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', 'manga');
  }
  await expect(page.locator('html')).toHaveClass(/manga-mode/);
  await page.locator('[data-action="new-game"]').click();
  await expect(page.locator('[data-action="intro-next"]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-action="intro-next"]').click();
  await expect(page.locator('[data-action="begin-story"]')).toBeVisible();
  await page.locator('[data-action="begin-story"]').dispatchEvent('click');
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 30_000 });
  await page.locator('[data-action="begin-chapter"]').click();
  await expect(page.locator('.manga-stage')).toBeVisible();
  await expect(page.locator('.manga-plate-img')).toBeVisible();
  await expect
    .poll(() => page.locator('.manga-plate-img').evaluate((img) => img.naturalWidth), { timeout: 15_000 })
    .toBe(1280);
}

async function finishDialogue(page) {
  for (let step = 0; step < 24; step += 1) {
    if ((await page.locator('.manga-dialogue').count()) === 0) return;
    const choice = page.locator('.manga-dialogue [data-action="choice"]:not(.is-locked)').first();
    if ((await choice.count()) > 0) {
      await choice.click();
      continue;
    }
    const advance = page.locator('.manga-dialogue [data-action="advance"]').first();
    if ((await advance.count()) > 0) {
      await advance.click();
      continue;
    }
    break;
  }
  await expect(page.locator('.manga-dialogue')).toHaveCount(0);
}

function savedState(overrides = {}) {
  return {
    version: 1,
    chapter: 1,
    facts: [],
    flags: [],
    completed: [],
    rewinds: 0,
    dialogue: null,
    lastDialogue: null,
    finalChoice: null,
    ...overrides
  };
}

test.describe('IL GIARDINO DELLE ORE FREDDE — manga edition', () => {
  test('reads chapter one in ink with no WebGL, plate hotspots, balloons and the torn plate', async ({ page }) => {
    const errors = [];
    const requested = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (res) => res.url().includes('/projects/giardino-ore-fredde/') && res.status() >= 400 && errors.push(`${res.status()} ${res.url()}`));
    page.on('request', (req) => requested.push(req.url()));

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', '3d');
    await expect(page.locator('.title-button-row [data-action="mode"]')).toContainText(/manga/i);
    expect(requested.filter((url) => url.includes('/manga/')).length).toBe(0);
    await expect(page.locator('.title-backdrop.is-manga')).toHaveCount(0);

    await page.locator('.title-button-row [data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', 'manga');
    await expect(page.locator('html')).toHaveClass(/manga-mode/);
    await expect(page.locator('.title-copy .eyebrow')).toContainText(/manga/i);
    await expect(page.locator('.title-backdrop.is-manga')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('giardino.mode.v1'))).toBe('manga');

    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toHaveText('THE GARDEN OF COLD HOURS');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Manga edition');
    await expect(page.locator('.title-button-row [data-action="mode"]')).toContainText('3D');
    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('h1')).toHaveText('IL GIARDINO DELLE ORE FREDDE');

    await enterMangaChapter(page, false);
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', 'manga');
    expect(await page.locator('html').getAttribute('data-giardino-kit')).toBeNull();
    await expect(page.locator('#scene')).toHaveClass(/is-hidden/);
    await expect(page.locator('.manga-plate-img')).toHaveAttribute('src', /manga\/plate-ultimaEstate\.webp/);
    await expect(page.locator('.manga-caption')).toContainText('Colle delle Ore Fredde');
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);
    await expect(page.locator('.manga-sfx').first()).toBeVisible();

    /* Language switch mid-game relabels captions without reloading the plate. */
    await page.locator('.hud-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="serra"]')).toContainText('The greenhouse');
    await expect(page.locator('.manga-caption')).toContainText('Hill of Cold Hours');
    await page.locator('.hud-actions [data-action="lang"]').click();
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="serra"]')).toContainText('La serra');

    const threeDRequests = requested.filter(
      (url) => /kit-giardino-ore-fredde\.glb|\/assets\/(kit|world|three\.module|GLTFLoader)-/.test(url)
    );
    expect(threeDRequests).toEqual([]);

    /* Sami's dialogue: ink balloon, portrait, two choices and collected seed. */
    await page.locator('.manga-hotspot[data-manga-hotspot="sami"]').click();
    const dialogue = page.locator('.manga-dialogue');
    await expect(dialogue).toBeVisible();
    await expect(dialogue.locator('.dialogue-box')).toHaveAttribute('data-speaker', 'narrator');
    await dialogue.locator('[data-action="advance"]').click();
    await expect(dialogue.locator('.dialogue-box')).toHaveAttribute('data-speaker', 'sami');
    const portrait = dialogue.locator('.manga-portrait');
    await expect(portrait).toHaveAttribute('src', /manga\/sprites\/sprite-sami-neutral\.webp/);
    await expect.poll(() => portrait.evaluate((img) => img.naturalWidth), { timeout: 10_000 }).toBeGreaterThan(100);
    await dialogue.locator('[data-action="advance"]').click();
    await expect(dialogue.locator('[data-action="choice"]')).toHaveCount(2);
    await dialogue.locator('[data-action="choice"][data-id="listen"]').click();
    await finishDialogue(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="sami"]')).toHaveCount(0);

    /* Notebook: collected seed, vignette entry and the four ink inserts. */
    await page.locator('[data-action="journal"]').click();
    const modal = page.locator('.modal-layer[role="dialog"]');
    await expect(modal).toBeVisible();
    await expect(modal).toBeFocused();
    await expect(modal.locator('.journal-entry').first()).toBeVisible();
    await expect(modal.locator('.journal-stats')).toContainText('1');
    await expect(modal.locator('.manga-inserts img')).toHaveCount(4);
    await expect(modal.locator('.manga-inserts img').first()).toHaveAttribute('src', /manga\/plate-insert-tazze\.webp/);
    await modal.locator('[data-action="close-overlay"]').first().click();
    await expect(page.locator('.modal-layer')).toHaveCount(0);

    /* Photo mode becomes "Tear out the plate". */
    await page.locator('[data-action="photo"]').click();
    await expect(page.locator('.photo-bar')).toContainText(/Strappa la tavola/i);
    const downloadPromise = page.waitForEvent('download', { timeout: 15_000 });
    await page.locator('[data-action="photo-shot"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^giardino-manga-ultimaEstate-\d+\.png$/);
    await expect(page.locator('#toast')).toContainText(/Tavola strappata/i);
    await page.locator('[data-action="photo-exit"]').click();
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    expect(errors).toEqual([]);
  });

  test('keeps save, progress and edition switch shared with the 3D world', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await enterMangaChapter(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);

    await page.locator('.manga-hotspot[data-manga-hotspot="pero"]').click();
    await expect(page.locator('.manga-dialogue')).toBeVisible();
    await finishDialogue(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    const savedAfterManga = await page.evaluate(() => JSON.parse(localStorage.getItem('giardino.save.v1') || '{}'));
    expect(savedAfterManga.completed).toContain('g1_pero');
    expect(savedAfterManga.facts).toContain('peroAntico');

    await page.locator('[data-action="menu"]').click();
    const menu = page.locator('.menu-modal');
    await expect(menu).toBeVisible();
    await expect(menu.locator('[data-action="graphics"]')).toHaveCount(0);
    await menu.locator('[data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', '3d');
    await expect(page.locator('html')).not.toHaveClass(/manga-mode/);
    await expect(page.locator('html')).toHaveAttribute('data-giardino-kit', 'loaded', { timeout: 60_000 });
    await expect(page.locator('#scene')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('.manga-stage')).toBeHidden();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game');
    await expect(menu).toBeVisible();
    await expect(menu.locator('[data-action="graphics"]')).toHaveCount(1);
    const savedIn3d = await page.evaluate(() => JSON.parse(localStorage.getItem('giardino.save.v1') || '{}'));
    expect(savedIn3d.completed).toContain('g1_pero');
    expect(savedIn3d.facts).toContain('peroAntico');

    await menu.locator('[data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', 'manga');
    await expect(page.locator('.manga-stage')).toBeVisible();
    await expect(page.locator('#scene')).toHaveClass(/is-hidden/);
    await expect(menu).toBeVisible();
    await menu.locator('[data-action="close-overlay"]').first().click();
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    await expect(page.locator('.manga-plate-img')).toBeVisible();
    await expect.poll(() => page.locator('.manga-plate-img').evaluate((img) => img.naturalWidth)).toBe(1280);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-giardino-mode', 'manga');
    await expect(page.locator('.title-backdrop.is-manga')).toHaveCount(1);
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 30_000 });
    await expect(page.locator('.manga-stage')).toBeVisible();
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    await expect(page.locator('.chapter-badge')).toContainText(/L'ultima estate/i);
    expect(errors).toEqual([]);
  });

  test('works with touch, keyboard and reduced motion', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterMangaChapter(page);
    await expect(page.locator('html')).toHaveAttribute('data-giardino-motion', 'reduced');

    const boxes = await page.locator('.manga-hotspot').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height, left: r.left, right: r.right };
      })
    );
    expect(boxes.length).toBe(4);
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(page.viewportSize().width + 1);
    }

    const pero = page.locator('.manga-hotspot[data-manga-hotspot="pero"]');
    await pero.focus();
    await expect(pero).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.manga-dialogue')).toBeVisible();
    await expect(page.locator('.manga-dialogue .dialogue-box')).toHaveAttribute('data-speaker', 'narrator');
    await page.locator('.manga-dialogue [data-action="advance"]').click();
    await expect(page.locator('.manga-dialogue .dialogue-box')).toHaveAttribute('data-speaker', 'nella');

    /* Replant with reduced motion: state rewinds without the page animation. */
    await page.locator('.manga-dialogue [data-action="rewind"]').click();
    await expect(page.locator('.manga-stage')).not.toHaveClass(/is-rewinding/);
    await expect(page.locator('.manga-dialogue .dialogue-box')).toHaveAttribute('data-speaker', 'narrator');
    await finishDialogue(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    expect(errors).toEqual([]);
  });

  test('completes the greenhouse chapter and shows bonus epilogue and people with all five seeds', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await enterMangaChapter(page);

    /* Opening the greenhouse completes chapter one. */
    await page.locator('.manga-hotspot[data-manga-hotspot="serra"]').click();
    await finishDialogue(page);
    const overlay = page.locator('.chapter-overlay');
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText(/Episodio completato/i);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('giardino.save.v1') || '{}'));
    expect(saved.facts).toEqual(expect.arrayContaining(['serraAperta', 'semeNella']));
    await overlay.locator('[data-action="next-chapter"]').click();
    await expect(page.locator('.chapter-badge')).toContainText(/La vendemmia delle api/i);
    await overlay.locator('[data-action="begin-chapter"]').click();
    await expect(page.locator('.manga-plate-img')).toHaveAttribute('src', /manga\/plate-vendemmiaApi\.webp/);
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);

    /* Complete journal + sown ending: bonus epilogue, people and seed count. */
    const seeds = ['semeNella', 'semeSami', 'semeRosa', 'semeMira', 'semeTeo'];
    await page.evaluate(
      ({ state }) => {
        localStorage.setItem('giardino.mode.v1', 'manga');
        localStorage.setItem('giardino.save.v1', JSON.stringify(state));
      },
      {
        state: savedState({
          chapter: 5,
          facts: [...seeds, 'finaleScelto', 'serraAperta', 'peroAntico', 'taccuinoMira'],
          flags: ['chapterComplete:ultimaEstate', 'chapterComplete:vendemmiaApi', 'chapterComplete:oraFredda', 'chapterComplete:primaGelata', 'ascolto', 'samiResta', 'teoResta'],
          completed: ['g5_finale', 'g5_sami', 'g5_rosa', 'g5_mira', 'g5_teo'],
          finalChoice: 'sown'
        })
      }
    );
    await page.reload();
    await expect(page.locator('[data-action="continue"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'ending', { timeout: 30_000 });
    await expect(page.locator('.ending-card h1')).toContainText(/Il giardino seminato/i);
    await expect(page.locator('.bonus-epilogue')).toBeVisible();
    await expect(page.locator('.bonus-epilogue p')).toHaveCount(2);
    await expect(page.locator('.bonus-epilogue')).toContainText(/18:42|ogni collina|bustina/i);
    await expect(page.locator('.people-card')).toHaveCount(4);
    for (const name of ['Sami', 'Rosa', 'Mira', 'Teo']) {
      await expect(page.locator('.people-epilogue')).toContainText(name);
    }
    await expect(page.locator('.ending-jars')).toContainText(/5 semi su 5 raccolti/i);
    expect(errors).toEqual([]);
  });
});
