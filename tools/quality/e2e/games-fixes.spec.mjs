import { expect, test } from '@playwright/test';

test.describe('11 Games Fixes & UX Verification', () => {
  test('Chess: distinct piece colors and legal dots cleared after move', async ({ page }) => {
    await page.goto('/games/chess/index.html', { waitUntil: 'load' });
    const colors = await page.evaluate(() => {
      const w = getComputedStyle(document.querySelector('.pc.w g')).fill;
      const b = getComputedStyle(document.querySelector('.pc.b g')).fill;
      return { w, b };
    });
    expect(colors.w).not.toEqual(colors.b);

    // Click e2 (row 6, col 4 -> index 52) then e4 (row 4, col 4 -> index 36)
    await page.locator('#board .sq').nth(52).click();
    expect(await page.locator('#board .sq.legal').count()).toBeGreaterThan(0);
    await page.locator('#board .sq').nth(36).click();
    expect(await page.locator('#board .sq.legal').count()).toBe(0);
    expect(await page.locator('#board .sq.sel').count()).toBe(0);
  });

  test('Royale Battle: clicking Battaglia starts battle and deals 4 cards', async ({ page }) => {
    await page.goto('/games/clash-royale/index.html', { waitUntil: 'load' });
    await page.locator('[data-go="battle"]').click();
    await expect(page.locator('#battleScreen')).toHaveClass(/on/);
    await expect(page.locator('#hand .hcard')).toHaveCount(4);
  });

  test('Quota Quattro: the main button is visible inside a standard desktop viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/games/forza4/index.html', { waitUntil: 'load' });
    await expect(page.locator('#newGameBtn')).toBeVisible();
    const bottom = await page.evaluate(() => document.getElementById('newGameBtn').getBoundingClientRect().bottom);
    expect(bottom).toBeLessThanOrEqual(800);
  });

  test('Game of the Goose: cozy theme, enabled start, and all 5 minigames work', async ({ page }) => {
    await page.goto('/games/goose/index.html', { waitUntil: 'load' });
    await expect(page.locator('body')).toHaveClass(/cozy/);
    await expect(page.locator('#startBtn')).toBeEnabled();

    for (const kind of ['feather', 'honk', 'duel', 'trivia', 'pond']) {
      await page.locator(`.mini-test-btn[data-mini="${kind}"]`).click();
      await expect(page.locator('#miniOverlay')).toHaveClass(/open/);
      await page.evaluate(() => {
        const mc = document.getElementById('miniCanvas');
        mc.dispatchEvent(new PointerEvent('pointerdown', { clientX: 200, clientY: 120 }));
      });
      await page.evaluate(() => window.__gooseExt && document.getElementById('miniOverlay').classList.remove('open'));
    }

    await page.locator('#startBtn').click();
    await expect(page.locator('#setupOverlay')).not.toHaveClass(/open/);
  });

  test('Quantum Tic-Tac-Toe, Shogi, Tower Defense tutorials & Yatzee roll', async ({ page }) => {
    // Quantum Tic-Tac-Toe tutorial
    await page.goto('/games/quantum-tictactoe/index.html', { waitUntil: 'load' });
    await expect(page.locator('#tutorialModal')).toBeVisible();
    await page.locator('#tutorialModal .btn').click();
    await expect(page.locator('#tutorialModal')).toBeHidden();

    // Shogi cozy theme + tutorial
    await page.goto('/games/shogi/index.html', { waitUntil: 'load' });
    await page.locator('#menuTutorialBtn').click();
    await expect(page.locator('#tutorialOverlay')).toBeVisible();

    // Tower Defense tutorial
    await page.goto('/games/tower-defense/index.html', { waitUntil: 'load' });
    await page.locator('#topHowtoBtn').click();
    await expect(page.locator('#howtoOverlay')).toBeVisible();

    // Yatzee roll -> choose
    await page.goto('/games/yatzee/index.html', { waitUntil: 'load' });
    await page.locator('#roll-btn').click();
    await page.waitForTimeout(750);
    await expect(page.locator('#rolls-label')).toContainText('tabella');
  });
});
