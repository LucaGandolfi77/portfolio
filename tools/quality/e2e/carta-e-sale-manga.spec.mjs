import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* CARTA E SALE — edizione manga: runs on the Vite build in
   projects/carta-e-sale/dist. Same story and saves as the 3D edition, but no
   WebGL, no Three.js and no Blender kit. */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'carta-e-sale', 'dist', 'index.html');
const APP = '/projects/carta-e-sale/dist/';

test.skip(!existsSync(DIST), 'build the app first: cd projects/carta-e-sale && npm run build');
test.use({ video: 'off', trace: 'off' });
test.setTimeout(240_000);

async function enterMangaChapter(page, startAtTitle = true) {
  if (startAtTitle) {
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('.title-button-row [data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', 'manga');
  }
  await expect(page.locator('html')).toHaveClass(/manga-mode/);
  await page.locator('[data-action="new-game"]').click();
  await expect(page.locator('[data-action="intro-next"]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-action="intro-next"]').click();
  await expect(page.locator('[data-action="begin-story"]')).toBeVisible();
  await page.locator('[data-action="begin-story"]').click();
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

/* Apre l'app, semina un salvataggio (e la modalità) e ricarica. */
async function openWithSave(page, state, mode = 'manga') {
  await page.goto(APP);
  await page.evaluate(
    ({ state, mode }) => {
      localStorage.setItem('carta.mode.v1', mode);
      localStorage.setItem('carta.save.v1', JSON.stringify(state));
    },
    { state, mode }
  );
  await page.goto(APP);
}

async function continueSave(page) {
  await expect(page.locator('[data-action="continue"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-action="continue"]').click();
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 30_000 });
}

test.describe('CARTA E SALE — manga edition', () => {
  test('reads chapter one in ink with no WebGL, plate hotspots, balloons and the torn plate', async ({ page }) => {
    const errors = [];
    const requested = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (res) => res.url().includes('/projects/carta-e-sale/') && res.status() >= 400 && errors.push(`${res.status()} ${res.url()}`));
    page.on('request', (req) => requested.push(req.url()));

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', '3d');
    await expect(page.locator('.title-button-row [data-action="mode"]')).toContainText(/manga/i);
    /* Still the 3D title: no manga assets before choosing the edition. */
    expect(requested.filter((url) => url.includes('/manga/')).length).toBe(0);
    await expect(page.locator('.title-backdrop.is-manga')).toHaveCount(0);

    /* Switch to manga from the title and check localized copy in both languages. */
    await page.locator('.title-button-row [data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', 'manga');
    await expect(page.locator('html')).toHaveClass(/manga-mode/);
    await expect(page.locator('.title-copy .eyebrow')).toContainText(/manga/i);
    await expect(page.locator('.title-backdrop.is-manga')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('carta.mode.v1'))).toBe('manga');

    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toHaveText('PAPER & SALT');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Manga edition');
    await expect(page.locator('.title-button-row [data-action="mode"]')).toContainText('3D');
    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('h1')).toHaveText('CARTA E SALE');

    await enterMangaChapter(page, false);
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', 'manga');
    expect(await page.locator('html').getAttribute('data-carta-kit')).toBeNull();
    await expect(page.locator('#scene')).toHaveClass(/is-hidden/);
    await expect(page.locator('.manga-plate-img')).toHaveAttribute('src', /manga\/plate-bassaMarea\.webp/);
    await expect(page.locator('.manga-caption')).toContainText('Punta Sale');
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);
    await expect(page.locator('.manga-sfx').first()).toBeVisible();

    /* Switching language mid-game relabels the captions without reloading the plate. */
    await page.locator('.hud-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="casa"]')).toContainText("Keeper's house");
    await expect(page.locator('.manga-caption')).toContainText('Salt Island');
    await page.locator('.hud-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="casa"]')).toContainText('Casa del guardiano');

    /* The whole point of the edition: no WebGL, no Three chunk, no 3D kit. */
    const threeDRequests = requested.filter(
      (url) => /kit-punta-sale\.glb|\/assets\/(kit|world|three\.module|GLTFLoader)-/.test(url)
    );
    expect(threeDRequests).toEqual([]);

    /* Hotspot -> manga balloon with Ada's silent portrait, choice and Reflection. */
    await page.locator('.manga-hotspot[data-manga-hotspot="ada"]').click();
    const dialogue = page.locator('.manga-dialogue');
    await expect(dialogue).toBeVisible();
    await expect(dialogue.locator('.dialogue-box')).toHaveAttribute('data-speaker', 'vittoria');
    await dialogue.locator('[data-action="advance"]').click();
    await expect(dialogue.locator('.dialogue-box')).toHaveAttribute('data-speaker', 'ada');
    const portrait = dialogue.locator('.manga-portrait');
    await expect(portrait).toHaveAttribute('src', /manga\/sprites\/sprite-ada-neutral\.webp/);
    await expect.poll(() => portrait.evaluate((img) => img.naturalWidth), { timeout: 10_000 }).toBeGreaterThan(100);
    await expect(dialogue.locator('[data-action="choice"]')).toHaveCount(2);
    await dialogue.locator('[data-action="choice"][data-id="wait"]').click();
    await expect(dialogue.locator('.dialogue-box')).toHaveAttribute('data-speaker', 'narrator');
    await expect(portrait).toHaveCount(0);
    await finishDialogue(page);
    /* Ada's dialogue is retryable: her caption stays on the plate. */
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="ada"]')).toBeVisible();

    /* Journal in manga: collected words and the four ink inserts are shown. */
    await page.locator('[data-action="journal"]').click();
    const modal = page.locator('.modal-layer[role="dialog"]');
    await expect(modal).toBeVisible();
    await expect(modal).toBeFocused();
    await expect(modal.locator('.journal-stats')).toContainText('1');
    await expect(modal.locator('.manga-inserts img')).toHaveCount(4);
    await expect(modal.locator('.manga-inserts img').first()).toHaveAttribute('src', /manga\/plate-insert-barattoli\.webp/);
    await modal.locator('[data-action="close-overlay"]').first().click();
    await expect(page.locator('.modal-layer')).toHaveCount(0);

    /* Photo mode becomes "Tear out the plate": downloads a manga PNG. */
    await page.locator('[data-action="photo"]').click();
    await expect(page.locator('.photo-bar')).toContainText(/Strappa la tavola/i);
    const downloadPromise = page.waitForEvent('download', { timeout: 15_000 });
    await page.locator('[data-action="photo-shot"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^carta-manga-bassaMarea-\d+\.png$/);
    await expect(page.locator('#toast')).toContainText(/Tavola strappata/i);
    await page.locator('[data-action="photo-exit"]').click();
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);

    expect(errors).toEqual([]);
  });

  test('keeps save, progress and edition switch shared with the 3D world', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await enterMangaChapter(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(4);

    /* Complete the lighthouse dialogue in manga: completes c1_faro, not the chapter. */
    await page.locator('.manga-hotspot[data-manga-hotspot="faro"]').click();
    await expect(page.locator('.manga-dialogue')).toBeVisible();
    await finishDialogue(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    const savedAfterManga = await page.evaluate(() => JSON.parse(localStorage.getItem('carta.save.v1') || '{}'));
    expect(savedAfterManga.completed).toContain('c1_faro');
    expect(savedAfterManga.facts).toContain('faroVivo');

    /* Menu in manga has no graphics item; switching to 3D keeps the menu open. */
    await page.locator('[data-action="menu"]').click();
    const menu = page.locator('.menu-modal');
    await expect(menu).toBeVisible();
    await expect(menu.locator('[data-action="graphics"]')).toHaveCount(0);
    await menu.locator('[data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', '3d');
    await expect(page.locator('html')).not.toHaveClass(/manga-mode/);
    await expect(page.locator('html')).toHaveAttribute('data-carta-kit', 'loaded', { timeout: 60_000 });
    await expect(page.locator('#scene')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('.manga-stage')).toBeHidden();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game');
    await expect(menu).toBeVisible();
    await expect(menu.locator('[data-action="graphics"]')).toHaveCount(1);
    const savedIn3d = await page.evaluate(() => JSON.parse(localStorage.getItem('carta.save.v1') || '{}'));
    expect(savedIn3d.completed).toContain('c1_faro');
    expect(savedIn3d.facts).toContain('faroVivo');

    /* Back to manga from the same menu: the stage returns with the same progress. */
    await menu.locator('[data-action="mode"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', 'manga');
    await expect(page.locator('.manga-stage')).toBeVisible();
    await expect(page.locator('#scene')).toHaveClass(/is-hidden/);
    await expect(menu).toBeVisible();
    await menu.locator('[data-action="close-overlay"]').first().click();
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    await expect(page.locator('.manga-plate-img')).toBeVisible();
    await expect.poll(() => page.locator('.manga-plate-img').evaluate((img) => img.naturalWidth)).toBe(1280);

    /* Reload: the edition and the save persist; Continue reopens chapter one in manga. */
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-carta-mode', 'manga');
    await expect(page.locator('.title-backdrop.is-manga')).toHaveCount(1);
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 30_000 });
    await expect(page.locator('.manga-stage')).toBeVisible();
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    await expect(page.locator('.chapter-badge')).toContainText(/Bassa marea/i);
    expect(errors).toEqual([]);
  });

  test('works with touch, keyboard and reduced motion', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterMangaChapter(page);
    await expect(page.locator('html')).toHaveAttribute('data-carta-motion', 'reduced');

    /* Touch targets are at least 44px and stay inside the viewport. */
    const boxes = await page.locator('.manga-hotspot').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      })
    );
    expect(boxes.length).toBe(4);
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(page.viewportSize().width + 1);
    }

    /* Keyboard: focus a caption and press Enter to open its balloon. */
    const faro = page.locator('.manga-hotspot[data-manga-hotspot="faro"]');
    await faro.focus();
    await expect(faro).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.manga-dialogue')).toBeVisible();
    await expect(page.locator('.manga-dialogue .dialogue-box')).toHaveAttribute('data-speaker', 'narrator');
    await page.locator('.manga-dialogue [data-action="advance"]').click();
    await expect(page.locator('.manga-dialogue [data-action="choice"]')).toHaveCount(2);

    /* Reflection with reduced motion: state changes without the page animation. */
    await page.locator('.manga-dialogue [data-action="rewind"]').click();
    await expect(page.locator('.manga-stage')).not.toHaveClass(/is-rewinding/);
    await expect(page.locator('.manga-dialogue .speaker')).toContainText(/Diario di bordo|Vittoria|Tu/i);
    await finishDialogue(page);
    await expect(page.locator('.manga-hotspot')).toHaveCount(3);
    expect(errors).toEqual([]);
  });

  test('plays the language of flashes: a wrong signal stays silent, the right one advances', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await enterMangaChapter(page);

    await page.locator('.manga-hotspot[data-manga-hotspot="lia"]').click();
    for (let step = 0; step < 12 && (await page.locator('.flash-game').count()) === 0; step += 1) {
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
    await expect(page.locator('.flash-game')).toBeVisible();
    await expect(page.locator('.flash-button')).toHaveCount(3);
    await expect(page.locator('.flash-hint')).toContainText(/Tre lampi/i);
    await expect(page.locator('.manga-dialogue [data-action="advance"]')).toHaveCount(0);

    /* Wrong code (two flashes): the dialogue stays put and explains the silence. */
    await page.locator('.flash-button[data-flash="two"]').click();
    await expect(page.locator('.flash-feedback')).toContainText(/muto|silent/i);
    await expect(page.locator('.flash-game')).toBeVisible();
    await expect(page.locator('.manga-flash-layer')).toHaveAttribute('data-flash', 'two');
    await expect(page.locator('.manga-stage')).toHaveClass(/is-firing/);

    /* Right code from the keyboard (3 flashes = goodnight). */
    await expect(page.locator('.flash-game')).toBeVisible();
    await page.keyboard.press('3');
    await expect(page.locator('.manga-flash-layer')).toHaveAttribute('data-flash', 'three');
    await expect(page.locator('.flash-game')).toHaveCount(0);
    await expect(page.locator('.manga-dialogue .dialogue-text')).toContainText(/Tre lampi brevi/i);
    await finishDialogue(page);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('carta.save.v1') || '{}'));
    expect(saved.facts).toContain('primoLampo');
    expect(saved.completed).toContain('c1_lia');
    expect(errors).toEqual([]);
  });

  test('opens the lamp-room plate for chapter 3 and answers with two flashes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    const flags = ['lampadaAccesa', 'chapterComplete:paese'];
    const completed = ['c3_ada', 'c3_lia', 'c3_nino'];
    await openWithSave(
      page,
      savedState({
        chapter: 3,
        facts: ['diarioFaro', 'lucePerVittoria', 'lettera3'],
        flags,
        completed,
        dialogue: { dialogueId: 'c3_lanterna', nodeId: 't_lamp', baseFlags: flags, baseCompleted: completed, rewound: false }
      })
    );
    await continueSave(page);
    await expect(page.locator('.manga-stage')).toBeVisible();
    await expect(page.locator('.manga-stage')).toHaveAttribute('data-scene', 'lampRoom');
    await expect(page.locator('.manga-stage')).toHaveClass(/is-lamp-room/);
    await expect(page.locator('.manga-caption')).toContainText('Sala della luce');
    await expect(page.locator('.manga-plate-img')).toHaveAttribute('src', /manga\/plate-insert-lente\.webp/);
    await expect.poll(() => page.locator('.manga-plate-img').evaluate((img) => img.naturalWidth), { timeout: 10_000 }).toBe(1280);
    await expect(page.locator('.manga-hotspot')).toHaveCount(0);
    await expect(page.locator('.manga-sfx')).toHaveCount(0);
    await expect(page.locator('.flash-game')).toBeVisible();

    await page.locator('.flash-button[data-flash="two"]').click();
    await expect(page.locator('.manga-flash-layer')).toHaveAttribute('data-flash', 'two');
    await expect(page.locator('.manga-dialogue .dialogue-text')).toContainText(/Due lampi dal faro/i);
    await finishDialogue(page);

    /* Chapter 3 ends on the lamp-room dialogue: the completion card appears. */
    const overlay = page.locator('.chapter-overlay');
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText(/Episodio completato/i);
    const facts = await page.evaluate(() => JSON.parse(localStorage.getItem('carta.save.v1') || '{}').facts);
    expect(facts).toContain('segnaleSonoQui');

    /* Next chapter leaves the lamp room and restores the exterior plate + hotspots. */
    await overlay.locator('[data-action="next-chapter"]').click();
    await expect(page.locator('.chapter-badge')).toContainText(/La tavola di luce/i);
    await expect(page.locator('.manga-stage')).toHaveAttribute('data-scene', 'exterior');
    await expect(overlay).toBeVisible();
    await overlay.locator('[data-action="begin-chapter"]').click();
    await expect(page.locator('.manga-plate-img')).toHaveAttribute('src', /manga\/plate-tavola\.webp/);
    await expect(page.locator('.manga-hotspot')).toHaveCount(5);
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="mensola"]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('opens the 2021-2020 jars and shows bonus epilogue and people with a complete journal', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await openWithSave(
      page,
      savedState({
        chapter: 2,
        facts: ['lettera1', 'lettera2'],
        flags: ['chapterComplete:bassaMarea', 'rinaFiducia'],
        completed: ['c1_ada', 'c1_casa']
      })
    );
    await continueSave(page);
    await expect(page.locator('.manga-plate-img')).toHaveAttribute('src', /manga\/plate-paese\.webp/);
    await expect(page.locator('.manga-hotspot')).toHaveCount(5);
    await page.locator('.manga-hotspot[data-manga-hotspot="barattoli"]').click();
    await expect(page.locator('.manga-dialogue .dialogue-text')).toContainText(/2021 e 2020/i);
    await finishDialogue(page);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('carta.save.v1') || '{}'));
    expect(saved.facts).toEqual(expect.arrayContaining(['lettera5', 'lettera6']));
    await expect(page.locator('.manga-hotspot[data-manga-hotspot="barattoli"]')).toHaveCount(0);

    await page.locator('[data-action="journal"]').click();
    const modal = page.locator('.modal-layer[role="dialog"]');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.journal-entry')).toHaveCount(3);
    await expect(modal).toContainText('Barattolo 2021');
    await expect(modal).toContainText('Barattolo 2020');
    await modal.locator('[data-action="close-overlay"]').first().click();

    /* Complete journal + community ending: bonus epilogue, people and jar count. */
    const allLetters = ['lettera1', 'lettera2', 'lettera3', 'lettera4', 'lettera5', 'lettera6', 'lettera7', 'lettera8', 'lettera9'];
    await page.evaluate(
      ({ state }) => {
        localStorage.setItem('carta.mode.v1', 'manga');
        localStorage.setItem('carta.save.v1', JSON.stringify(state));
      },
      {
        state: savedState({
          chapter: 5,
          facts: [...allLetters, 'tavolaLuce', 'primaConversazione', 'linguaLuce', 'postoElia', 'nottePadre', 'finaleScelto'],
          flags: ['chapterComplete:ultimaGuardia', 'ascolto', 'liaLuce'],
          completed: ['c5_finale'],
          finalChoice: 'community'
        })
      }
    );
    await page.reload();
    await expect(page.locator('[data-action="continue"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'ending', { timeout: 30_000 });
    await expect(page.locator('.ending-card h1')).toContainText(/Riflettere la luce/i);
    await expect(page.locator('.bonus-epilogue')).toBeVisible();
    await expect(page.locator('.bonus-epilogue p')).toHaveCount(2);
    await expect(page.locator('.bonus-epilogue')).toContainText(/nove lettere di Ada/i);
    await expect(page.locator('.people-card')).toHaveCount(4);
    for (const name of ['Elia', 'Lia', 'Rina', 'Nino']) {
      await expect(page.locator('.people-epilogue')).toContainText(name);
    }
    await expect(page.locator('.ending-jars')).toContainText(/9 barattoli su 9 aperti/i);
    expect(errors).toEqual([]);
  });
});
