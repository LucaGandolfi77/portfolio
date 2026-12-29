import { expect, test } from '@playwright/test';

const APP = '/projects/ecommerce/index.html';

test.describe('Matcha Gacha', () => {
  test.describe.configure({ timeout: 90_000 });

  test('plays idle loop, gacha chests, chaos mode, persistence and reset', async ({ page }) => {
    const errors = [];
    const external = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith('http://127.0.0.1:4173') && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
    });
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    });
    await page.goto(APP);

    await expect(page.locator('h1')).toHaveText('MATCHA GACHA');
    await expect(page.locator('#view h2')).toHaveText('Shop');
    await expect(page.locator('.mg-item')).toHaveCount(96);
    await expect(page.locator('.mg-offer')).toHaveCount(3);
    await expect(page.locator('#coinsVal')).toHaveText('150');

    // Active income: tap.
    await page.click('#tapBtn');
    await page.click('#tapBtn');
    await expect(page.locator('#coinsVal')).toHaveText('160');
    await expect(page.locator('#tapFloat')).toContainText('+5');

    // Buy an item: passive income starts ticking.
    await page.locator('#shopGrid [data-action="buy"]').first().click();
    await expect(page.locator('.mg-item.is-owned')).toHaveCount(1);
    await expect(page.locator('.mg-item.is-owned')).toContainText('Matcha Latte');
    const income = await page.evaluate(() => window.__matchaDebug.income());
    expect(income).toBeGreaterThan(0);
    const coinsBefore = await page.evaluate(() => window.__matchaDebug.state.coins);
    await page.waitForTimeout(700);
    const coinsAfter = await page.evaluate(() => window.__matchaDebug.state.coins);
    expect(coinsAfter).toBeGreaterThan(coinsBefore);

    // Daily gift.
    const leavesBefore = await page.evaluate(() => window.__matchaDebug.state.leaves);
    await page.click('#dailyBtn');
    await expect(page.locator('#toast')).toContainText('Daily gift');
    await expect(page.locator('#dailyBtn')).toBeDisabled();
    const leavesAfterDaily = await page.evaluate(() => window.__matchaDebug.state.leaves);
    expect(leavesAfterDaily).toBeGreaterThan(leavesBefore);

    // Orders: fast-forward the timer and serve one.
    await page.evaluate(() => { window.__matchaDebug.state.nextOrderAt = Date.now() - 10; });
    await expect(page.locator('#ordersCount')).toHaveText('1/3', { timeout: 4000 });
    await page.click('#ordersBtn');
    await expect(page.locator('#toast')).toContainText('Order served');
    await expect(page.locator('#ordersCount')).toHaveText('0/3');
    const leavesAfterOrder = await page.evaluate(() => window.__matchaDebug.state.leaves);
    expect(leavesAfterOrder).toBeGreaterThan(leavesAfterDaily);

    // Rich state for chest & chaos checks.
    await page.evaluate(() => {
      const s = window.__matchaDebug.state;
      s.coins = 200000;
      s.leaves = 200;
    });

    // Chests view + turntable.
    await page.click('#nav-chests');
    await expect(page.locator('.mg-chest')).toHaveCount(5);
    await expect(page.locator('#turntableImg')).toHaveAttribute('src', /turntable\/chest-00\.webp/);
    await page.locator('#turntable').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#turntableImg')).toHaveAttribute('src', /turntable\/chest-01\.webp/);

    // Open ×10, skip animation, results.
    await page.click('[data-action="open-chest"][data-chest="bamboo"][data-count="10"]');
    await expect(page.locator('#gacha')).toBeVisible();
    await expect(page.locator('#gacha')).toHaveClass(/is-opening/);
    await expect(page.locator('#gachaSkip')).toBeVisible();
    await page.click('#gachaSkip');
    await expect(page.locator('#gacha')).toHaveClass(/is-revealed/);
    await expect(page.locator('.mg-pull')).toHaveCount(10);
    expect(await page.locator('.mg-pull.is-new').count()).toBeGreaterThan(0);
    await expect(page.locator('#gachaTitle')).toContainText('Bamboo Chest');
    await page.click('[data-action="gacha-close"]');
    await expect(page.locator('#gacha')).toBeHidden();
    expect(await page.evaluate(() => window.__matchaDebug.state.stats.chests)).toBe(10);
    const dismissChaosModal = async () => {
      if (await page.locator('#modal').isVisible()) {
        const title = await page.locator('#modalTitle').textContent();
        if (title && title.includes('CHAOS MODE')) await page.locator('#modalActions button').first().click();
      }
    };
    await dismissChaosModal();

    // Single pull reveals automatically.
    await page.click('[data-action="open-chest"][data-chest="bamboo"][data-count="1"]');
    await expect(page.locator('#gacha')).toHaveClass(/is-revealed/, { timeout: 5000 });
    await expect(page.locator('.mg-pull')).toHaveCount(1);
    await expect(page.locator('.mg-pull .mg-rarity')).toBeVisible();
    await page.click('[data-action="gacha-close"]');
    await expect(page.locator('#gacha')).toBeHidden();
    await dismissChaosModal();

    // Collection view + search.
    await page.click('#nav-collection');
    await expect(page.locator('.mg-slot')).toHaveCount(12);
    expect(await page.locator('.mg-slot.is-owned').count()).toBeGreaterThan(0);
    await expect(page.locator('.mg-milestone').first()).toBeVisible();
    await page.fill('#collSearch', 'Matcha Latte');
    await expect(page.locator('.mg-slot')).toHaveCount(1);
    await expect(page.locator('.mg-slot')).toContainText('Matcha Latte');
    await page.fill('#collSearch', '');

    // Upgrades.
    await page.click('#nav-upgrades');
    await expect(page.locator('.mg-upgrade')).toHaveCount(8);
    await page.locator('[data-action="buy-upgrade"]').first().click();
    await expect(page.locator('.mg-upgrade').first()).toContainText('Lv 1');
    await expect(page.locator('#toast')).toContainText('upgraded');

    // Chaos unlock via owned normal items + chaos purchases.
    await page.evaluate(() => {
      const s = window.__matchaDebug.state;
      for (let i = 0; i < 12; i++) s.owned['bar-' + i] = 1;
      s.coins = 1e12;
      s.leaves = 500;
    });
    await page.click('#nav-chaos');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'chaos');
    await expect(page.locator('.mg-chaos-banner')).toBeVisible();
    await expect(page.locator('.mg-chip--chaos')).toHaveCount(9);
    await page.locator('[data-action="buy"]').first().click();
    await expect(page.locator('.mg-item.is-owned')).toHaveCount(1);
    await page.locator('[data-action="buy"]').first().click();
    await page.locator('[data-action="buy"]').first().click();
    const amici = page.locator('[data-action="chaos-cat"][data-cat="amici"]');
    await expect(amici).toBeEnabled();
    await amici.click();
    await expect(amici).toHaveClass(/is-active/);
    await expect(page.locator('.mg-item__name').first()).toContainText('Best Friend');

    // Chaos chest uses the chaos theme and drops chaos items.
    await page.click('[data-action="open-chest"][data-chest="chaos"][data-count="1"]');
    await expect(page.locator('#gacha')).toBeVisible();
    await page.click('#gachaSkip');
    await expect(page.locator('.mg-pull')).toHaveCount(1);
    await expect(page.locator('.mg-pull .mg-rarity')).toHaveText(/Rare|Epic|Legendary|Mythic|Chaos/);
    await page.click('[data-action="gacha-close"]');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'chaos');

    // Persistence across reload.
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.matcha.save.v1')));
    expect(saved.owned['bar-0']).toBeGreaterThanOrEqual(1);
    expect(saved.stats.chests).toBeGreaterThanOrEqual(11);
    const collectionBefore = await page.locator('#collectionVal').textContent();
    await page.reload();
    await expect(page.locator('h1')).toHaveText('MATCHA GACHA');
    await expect(page.locator('#collectionVal')).toHaveText(collectionBefore);
    await page.click('#nav-chaos');
    await expect(page.locator('.mg-chaos-banner')).toBeVisible();

    // Reset progress with confirmation modal + Escape.
    await page.click('#resetBtn');
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Reset progress');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#resetBtn')).toBeFocused();
    await page.click('#resetBtn');
    await page.locator('#modalActions button').last().click();
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#view h2')).toHaveText('Shop');
    await expect(page.locator('#collectionVal')).toHaveText('0 / 204');
    await expect(page.locator('#coinsVal')).toHaveText('150');
    await expect(page.locator('.mg-item.is-owned')).toHaveCount(0);

    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('mobile layout, language switch and offline shell', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('pf.lang', 'en');
        localStorage.setItem('pf.theme', 'light');
      }
    });
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('MATCHA GACHA');
    const metrics = await page.evaluate(() => {
      const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        theme: document.documentElement.getAttribute('data-theme'),
        tapHeight: rect('#tapBtn')?.height,
        navHeight: rect('#nav-shop')?.height,
        buyHeight: rect('#shopGrid [data-action="buy"]')?.height,
        searchFont: parseFloat(getComputedStyle(document.querySelector('#shopSearch')).fontSize),
        heroImg: !!rect('.mg-hero__art img')
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.theme).toBe('light');
    expect(metrics.tapHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.navHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.buyHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.searchFont).toBeGreaterThanOrEqual(16);
    expect(metrics.heroImg).toBe(true);

    // Italian via shared shell.
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');
    await page.keyboard.press('Escape');
    await expect(page.locator('#nav-shop')).toContainText('Negozio');
    await expect(page.locator('#view h2')).toHaveText('Negozio');
    await expect(page.locator('#dailyBtn')).toHaveText('Riscuoti');
    await expect(page.locator('.mg-tagline')).toContainText('Prepara monete');

    // Offline PWA shell: tap, chests and gacha all work without network.
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('h1')).toHaveText('MATCHA GACHA');
      await expect(page.locator('#nav-shop')).toContainText('Negozio');
      const coinsBefore = await page.locator('#coinsVal').textContent();
      await page.click('#tapBtn');
      await expect(page.locator('#coinsVal')).not.toHaveText(coinsBefore);
      await page.click('#nav-chests');
      await expect(page.locator('.mg-chest')).toHaveCount(5);
      await page.click('[data-action="open-chest"][data-chest="bamboo"][data-count="1"]');
      await page.click('#gachaSkip');
      await expect(page.locator('.mg-pull')).toHaveCount(1);
      await page.click('[data-action="gacha-close"]');
    } finally {
      await context.setOffline(false);
    }
    expect(errors).toEqual([]);
  });

  test('offline welcome modal and corrupt save recovery', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('pf.matcha.save.v1', JSON.stringify({
          coins: 100, leaves: 5, owned: { 'bar-0': 1 }, lastSeen: Date.now() - 3600 * 1000
        }));
      }
    });
    await page.goto(APP);
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toContainText('Welcome back');
    await expect(page.locator('.mg-welcome__reward')).toContainText('+');
    const rewardText = await page.locator('.mg-welcome__reward').textContent();
    expect(rewardText).not.toBe('+0 🪙');
    await page.locator('#modalActions button').first().click();
    await expect(page.locator('#modal')).toBeHidden();
    const coins = await page.evaluate(() => window.__matchaDebug.state.coins);
    expect(coins).toBeGreaterThan(100 + 3000);
    const lastSeen = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.matcha.save.v1')).lastSeen);
    expect(Date.now() - lastSeen).toBeLessThan(60000);

    // Corrupt save falls back to a fresh state without errors (fresh tab).
    const fresh = await page.context().newPage();
    fresh.on('pageerror', (error) => errors.push(error.message));
    await fresh.addInitScript(() => {
      localStorage.setItem('pf.matcha.save.v1', '{not json');
      localStorage.setItem('pf.lang', 'en');
    });
    await fresh.goto(APP);
    await expect(fresh.locator('h1')).toHaveText('MATCHA GACHA');
    await expect(fresh.locator('#coinsVal')).toHaveText('150');
    await fresh.close();
    expect(errors).toEqual([]);
  });
});
