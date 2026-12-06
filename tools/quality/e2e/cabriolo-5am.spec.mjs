import { expect, test } from '@playwright/test';

/*
 * Cabriolo, 5:00: si gioca la storia intera, dal prologo alla coda, per ciascuno
 * dei quattro finali. I minigiochi si saltano (tranne le parole, che si giocano
 * davvero), il movimento è ridotto per non aspettare le transizioni.
 */
const URL = '/projects/cabriolo-5am/index.html';

async function activeScreen(page) {
  return page.evaluate(() => document.querySelector('.screen.active')?.id);
}

/** Gioca finché arriva un finale; `route` dà l'indice della scelta per ogni domanda. */
async function playToEnding(page, route) {
  const queue = [...route];
  for (let guard = 0; guard < 600; guard++) {
    const screen = await activeScreen(page);
    if (screen === 'ending-screen') return page.locator('#ending-title').innerText();
    if (screen === 'chapter-screen') {
      await page.locator('#chapter-screen').click();
    } else if (screen === 'dialogue-screen') {
      const choices = page.locator('#dialogue-choices .choice-btn');
      if (await choices.count()) {
        const pick = queue.shift() ?? 0;
        await choices.nth(pick).click();
      } else {
        await page.locator('#dialogue-next').click();
      }
    } else if (screen === 'minigame-screen') {
      await page.locator('#minigame-skip').click();
    }
    await page.waitForTimeout(240);
  }
  throw new Error('nessun finale raggiunto');
}

async function playCoda(page) {
  await page.locator('#btn-coda').click();
  for (let guard = 0; guard < 80; guard++) {
    const screen = await activeScreen(page);
    if (screen === 'end-screen') return;
    if (screen === 'chapter-screen') await page.locator('#chapter-screen').click();
    else if (screen === 'dialogue-screen') await page.locator('#dialogue-next').click();
    await page.waitForTimeout(240);
  }
  throw new Error('la coda non finisce');
}

test.describe('Cabriolo, 5:00', () => {
  test.setTimeout(240000);

  test('si arriva a tutti e quattro i finali e alla coda, senza errori', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    const routes = {
      "L'orizzonte": [0, 0, 1, 0, 1],
      'Radio Cabriolo': [0, 0, 0, 0, 0],
      'Ogni 5 del mese': [1, 1, 1, 1, 2],
      'Le 5:00 del mondo': [0, 0, 0, 0, 0]
    };
    for (const [title, route] of Object.entries(routes)) {
      await page.locator('#btn-start').click();
      expect(await playToEnding(page, route)).toBe(title);
      await playCoda(page);
      await expect(page.locator('#end-screen')).toHaveClass(/active/);
      await page.locator('#btn-end-home').click();
    }
    await page.locator('#btn-gallery').click();
    await expect(page.locator('.gallery-card.locked')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('il minigioco delle parole si completa e rafforza la luce', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(URL);
    // salvataggio alla fine del capitolo 5, con il minigioco ancora da fare
    await page.evaluate(() => localStorage.setItem('cabriolo-5am-save-v2', JSON.stringify({
      phase: 'minigame', act: 5, scene: 99, branch: null, stats: { luce: 0, malinconia: 0, legame: 0 },
      mg: { salita: 0, playlist: 0, sassolini: 0, foglie: 0 }, ending: null
    })));
    await page.reload();
    await page.locator('#btn-continue').click();
    await expect(page.locator('#minigame-screen')).toHaveClass(/active/);
    const phrases = ['il sole è lo stesso', 'non ci perdiamo', 'ogni alba arriva più tardi', "l'ultimo è per chi va via", 'siamo stati qui'];
    for (const phrase of phrases) {
      await expect(page.locator('.words-line')).toHaveText('…');
      for (const w of phrase.split(' ')) {
        await page.locator('.word-btn:not(.used)', { hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
      }
      await page.waitForTimeout(1000);
    }
    await expect(page.locator('#ending-screen')).toHaveClass(/active/, { timeout: 10000 });
    const state = await page.evaluate(() => window.__cabriolo.debugState().state);
    expect(state.stats.luce).toBe(1);
  });

  test('i fondali Blender si caricano e i comandi rispondono', async ({ page }) => {
    // in orizzontale e in verticale: ogni orientamento ha i suoi strati
    for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await page.goto(URL);
      await expect.poll(async () => page.evaluate(() => window.__cabriolo.debugState().scene.loaded), { timeout: 10000 })
        .toEqual({ far: true, hill: true, near: true });
    }
    await page.locator('#fx-toggle').click();
    expect(await page.evaluate(() => window.__cabriolo.debugState().scene.fxMode)).toBe('leggeri');
    await page.locator('#fx-toggle').click();
    expect(await page.evaluate(() => document.documentElement.dataset.fx)).toBe('still');
    await page.locator('#audio-toggle').click();
    await expect(page.locator('#audio-toggle')).toHaveAttribute('aria-pressed', 'false');
  });
});
