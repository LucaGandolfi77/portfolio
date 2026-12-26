import { expect, test } from '@playwright/test';

/* The arcade: a showcase first, then the main list, then a closed archive.
   The showcase order is owned by assets/js/catalog-data.js (shelves.showcase):
   the pages must render exactly that list, in that order. */
const showcaseOf = (page) => page.evaluate(() => window.PORTFOLIO_CATALOG.shelves.showcase.slice());
const ids = (locator) => locator.evaluateAll((nodes) => nodes.map((n) => n.dataset.cardId));
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const path of ['/games.html', '/games/index.html']) {
  test.describe(`arcade ${path}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.catalog-showcase')).toBeVisible();
    });

    test('showcase in order, archive closed, nothing lost', async ({ page }) => {
      const SHOWCASE = await showcaseOf(page);
      const archive = await page.evaluate(() => window.PORTFOLIO_CATALOG.shelves.archive);
      expect(SHOWCASE.length).toBeGreaterThan(0);
      expect(SHOWCASE.filter((id) => archive.includes(id))).toEqual([]);
      expect(await ids(page.locator('.catalog-showcase .catalog-card'))).toEqual(SHOWCASE);
      const all = await page.evaluate(() => window.PORTFOLIO_CATALOG.games.map((g) => g.id));
      const listed = await ids(page.locator('[data-catalog-grid] a[data-card-id]'));
      expect(listed.slice().sort()).toEqual(all.slice().sort());
      await expect(page.locator('.catalog-archive')).not.toHaveAttribute('open');
      await expect(page.locator('.catalog-archive a').first()).toBeHidden();
      await expect(page.locator('[data-catalog-status]')).toContainText('in the archive');
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });

    test('the archive opens and stays open after a favourite', async ({ page }) => {
      await page.locator('.catalog-archive > summary').click();
      /* Any archived game will do: which ones are there is decided by catalog-data.js. */
      const old = await page.evaluate(() => window.PORTFOLIO_CATALOG.games.find((g) => window.PORTFOLIO_CATALOG.shelves.archive.includes(g.id)));
      const card = page.locator(`.catalog-archive a[data-card-id="${old.id}"]`), star = page.locator(`.catalog-archive [data-favorite-id="${old.id}"]`);
      await expect(card).toBeVisible();
      expect(await card.evaluate((a) => a.href)).toContain(`/${old.href}`);
      await star.click();
      await expect(star).toHaveAttribute('aria-pressed', 'true');
      await expect(card).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });

    test('search and favourites reach into the archive', async ({ page }) => {
      await page.locator('[data-catalog-search]').fill('flappy');
      await expect(page.locator('.catalog-archive a[data-card-id="flappy-bird"]')).toBeVisible();
      await expect(page.locator('.catalog-showcase')).toHaveCount(0);
      await page.locator('[data-catalog-clear]').click();
      await expect(page.locator('.catalog-showcase')).toBeVisible();
      await expect(page.locator('.catalog-archive')).not.toHaveAttribute('open');
      await page.locator('[data-catalog-search]').fill('bar blu');
      await expect(page.locator('[data-catalog-grid] a[data-card-id="bar-blu"]')).toBeVisible();
    });

    test('the add-ons of CSI: Fidenza sit under its card', async ({ page }) => {
      const links = page.locator('.catalog-stack:has(a[data-card-id="csi-fidenza"]) .catalog-addons a');
      await expect(links).toHaveCount(2);
      await expect(links.first()).toHaveAttribute('href', /csi-fidenza-christmas-dlc\/index\.html$/);
    });
  });
}

test('home: the showcase, then the other featured games behind a button', async ({ page }) => {
  await page.goto('/');
  const SHOWCASE = await showcaseOf(page);
  const cards = page.locator('#gamesFeaturedGrid .catalog-card');
  await expect(cards).toHaveCount(SHOWCASE.length);
  const hrefs = await cards.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
  const expected = await page.evaluate((list) => list.map((id) => window.PORTFOLIO_CATALOG.games.find((g) => g.id === id).href), SHOWCASE);
  expect(hrefs).toEqual(expected);
  const more = page.locator('#gamesMore');
  await expect(more.locator('.catalog-card').first()).toBeHidden();
  await more.locator('summary').scrollIntoViewIfNeeded();
  await more.locator('summary').click();
  await expect(more.locator('.catalog-card').first()).toBeVisible();
});
