import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = '/projects/streaming/index.html';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_VIDEO = fs.readFileSync(path.join(HERE, 'fixtures', 'streaming-sample.webm'));
const THUMB_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#2c3d86"/><text x="50%" y="53%" fill="rgba(255,255,255,.7)" font-family="sans-serif" font-weight="800" font-size="24" text-anchor="middle">ARCHIVE FILM</text></svg>';

test.use({ locale: 'en-US', video: 'off' });
test.describe.configure({ timeout: 90_000 });

const POPULAR = [
  { identifier: 'DuckAndC1951', title: 'Duck and Cover', creator: 'Federal Civil Defense Administration', date: '1951', downloads: 123456, description: 'Civil defense film about ducking and covering.', licenseurl: 'http://creativecommons.org/licenses/publicdomain/' },
  ...Array.from({ length: 29 }, (_, i) => ({
    identifier: `popular_${i + 1}`,
    title: `Popular Film ${i + 1}`,
    creator: i % 2 ? 'Prelinger Archives' : 'Internet Archive',
    date: `${1920 + i + 1}`,
    downloads: 500000 - i * 1000,
    description: `Public archive film number ${i + 1} ready to stream.`,
    licenseurl: i % 3 === 0 ? 'http://creativecommons.org/licenses/publicdomain/' : ''
  }))
];

const NASA = [
  { identifier: 'nasa_apollo11', title: 'Apollo 11: One Small Step', creator: 'NASA', date: '1969', downloads: 210000, description: 'Moon landing highlights.', licenseurl: 'http://creativecommons.org/licenses/publicdomain/' },
  { identifier: 'nasa_friendship7', title: 'Friendship 7 Orbit', creator: 'NASA', date: '1962', downloads: 94000, description: 'John Glenn orbital flight.' },
  { identifier: 'nasa_mars', title: 'Mars: The Viking Missions', creator: 'NASA', date: '1976', downloads: 61000, description: 'Viking lander footage.' }
];

const FEATURE = [
  { identifier: 'metropolis_1927', title: 'Metropolis', creator: 'Fritz Lang', date: '1927', downloads: 310000, description: 'Silent science fiction masterpiece.', licenseurl: 'http://creativecommons.org/licenses/publicdomain/' },
  { identifier: 'modern_1990', title: 'Modern Feature', creator: 'Studio', date: '1990', downloads: 12000, description: 'A later feature film.' }
];

const PRELINGER = [
  { identifier: 'DuckAndC1951', title: 'Duck and Cover', creator: 'Federal Civil Defense Administration', date: '1951', downloads: 123456, description: 'Civil defense film about ducking and covering.', licenseurl: 'http://creativecommons.org/licenses/publicdomain/' },
  { identifier: 'prelinger_2', title: 'A Date with Your Family', creator: 'Encyclopaedia Britannica', date: '1950', downloads: 80000, description: 'Classic social guidance film.' }
];

function catalogueFor(q) {
  const lower = q.toLowerCase();
  if (lower.includes('collection:nasa')) return NASA;
  if (lower.includes('collection:feature_films')) return FEATURE;
  if (lower.includes('collection:prelinger')) return PRELINGER;
  if (lower.includes('(emptyquery)')) return [];
  if (lower.includes('(metropolis)')) return [FEATURE[0]];
  if (lower.includes('documentary')) return [PRELINGER[1], NASA[0]];
  if (lower.includes('(duck)')) return [PRELINGER[0]];
  const hasCategory = /collection:|documentary|newsreel|concerts|science|silent|italy|cartoons/.test(lower);
  if (hasCategory) return POPULAR.slice(0, 4);
  return POPULAR;
}

function applyFilters(docs, q) {
  let out = docs.slice();
  const year = q.match(/year:\[(\d{4}|\*) TO (\d{4}|\*)\]/);
  if (year) {
    const from = year[1] === '*' ? 0 : Number(year[1]);
    const to = year[2] === '*' ? 9999 : Number(year[2]);
    out = out.filter((d) => {
      const y = Number(String(d.date).slice(0, 4));
      return y >= from && y <= to;
    });
  }
  if (/licenseurl:\*publicdomain\*/.test(q)) out = out.filter((d) => d.licenseurl);
  return out;
}

async function installMocks(page) {
  const mock = { requests: [], offline: false, failMetadata: 0, failSearch: 0, failDownloads: 0 };

  await page.route('https://archive.org/advancedsearch.php**', async (route) => {
    const url = new URL(route.request().url());
    mock.requests.push({ type: 'search', url: url.toString(), q: url.searchParams.get('q') || '', sort: url.searchParams.get('sort[]'), page: Number(url.searchParams.get('page')), rows: Number(url.searchParams.get('rows')) });
    if (mock.offline || mock.failSearch > 0) {
      if (mock.failSearch > 0) mock.failSearch--;
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"offline"}' });
      return;
    }
    const q = url.searchParams.get('q') || '';
    const docs = applyFilters(catalogueFor(q), q);
    const pageNo = Number(url.searchParams.get('page')) || 1;
    const rows = Number(url.searchParams.get('rows')) || 24;
    const slice = docs.slice((pageNo - 1) * rows, pageNo * rows);
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ response: { numFound: docs.length, docs: slice } }) });
  });

  await page.route('https://archive.org/metadata/**', async (route) => {
    const url = route.request().url();
    const id = decodeURIComponent(url.split('/metadata/')[1] || '');
    mock.requests.push({ type: 'metadata', id });
    if (mock.offline) { await route.fulfill({ status: 503, body: '{}' }); return; }
    if (mock.failMetadata > 0) {
      mock.failMetadata--;
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"boom"}' });
      return;
    }
    const known = [...POPULAR, ...NASA, ...FEATURE, ...PRELINGER].find((d) => d.identifier === id);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        metadata: { title: known ? known.title : 'Deep Link Film', creator: known ? known.creator : 'Archive', date: known ? known.date : '1955', licenseurl: known ? (known.licenseurl || '') : '' },
        files: [
          { name: 'original.mov', format: 'Original', size: 900000000 },
          { name: 'film_512kb.webm', format: 'WebM', size: 52000, length: '30' },
          { name: 'film_720kb.webm', format: 'WebM', size: 88000, length: '30' }
        ]
      })
    });
  });

  await page.route('https://archive.org/download/**', async (route) => {
    mock.requests.push({ type: 'download', url: route.request().url() });
    if (mock.offline) { await route.abort(); return; }
    if (mock.failDownloads > 0) {
      mock.failDownloads--;
      await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' });
      return;
    }
    await route.fulfill({ status: 200, headers: { 'Content-Type': 'video/webm', 'Content-Length': String(SAMPLE_VIDEO.length), 'Accept-Ranges': 'bytes' }, body: SAMPLE_VIDEO });
  });

  await page.route('https://archive.org/services/img/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: THUMB_SVG });
  });

  await page.route('https://www.youtube-nocookie.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#000;color:#fff;display:grid;place-items:center;height:100vh;font-family:sans-serif">YOUTUBE EMBED</body></html>' });
  });

  await page.route('https://example.com/clip.webm', async (route) => {
    await route.fulfill({ status: 200, headers: { 'Content-Type': 'video/webm', 'Content-Length': String(SAMPLE_VIDEO.length) }, body: SAMPLE_VIDEO });
  });

  return mock;
}

async function boot(page, { url = APP, theme = 'dark', lang = 'en', mocks = true } = {}) {
  const mock = mocks ? await installMocks(page) : null;
  await page.addInitScript(({ theme, lang }) => {
    localStorage.setItem('pf.theme', theme);
    localStorage.setItem('pf.lang', lang);
    localStorage.setItem('site_lang', lang);
  }, { theme, lang });
  await page.goto(url);
  await page.waitForFunction(() => window.__streaming && !window.__streaming.state.loading, null, { timeout: 20000 });
  return mock;
}

async function openApp(page) {
  await page.waitForFunction(() => !!window.__streaming, null, { timeout: 15000 });
}

test('Liquid Glass shell, Blender turntable, collections, filters and load more', async ({ page }, testInfo) => {
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => {
    const url = request.url();
    if (/^(?:data:|blob:)/.test(url)) return;
    if (url.startsWith('http://127.0.0.1:4173')) return;
    if (/^https:\/\/(?:archive\.org|www\.youtube-nocookie\.com|example\.com)\//.test(url)) return;
    external.push(url);
  });

  const mock = await boot(page);
  await expect(page.locator('h1')).toHaveText('STREAMING');
  await expect(page.locator('.pf-shell')).toBeVisible();
  await expect(page.locator('.pf-shell__title')).toContainText('Streaming');
  await expect(page.locator('#cinemaStage')).toHaveAttribute('data-engine', /^(webgl|frames|still)$/);
  await expect(page.locator('.stage-details img')).toHaveCount(3);
  if (await page.locator('#cinemaStage').getAttribute('data-engine') === 'webgl') {
    await expect(page.locator('.cinema-viewer-canvas')).toHaveCount(1);
  } else {
    await expect(page.locator('#cinemaFrame')).toBeVisible();
    await expect(page.locator('#cinemaFrame')).toHaveAttribute('src', /assets\/cinema\/turntable\/cinema-\d\d\.webp/);
  }
  await expect(page.locator('.media-card')).toHaveCount(24);
  await expect(page.locator('.media-card').first().locator('.card-title')).toHaveText('Duck and Cover');
  await expect(page.locator('.media-card').first().locator('.badge.pd')).toBeVisible();
  await expect(page.locator('.chip')).toHaveCount(11);
  await expect(page.locator('.chip.active')).toContainText('Trending');
  await expect(page.locator('.chip .chip-art').first()).toHaveAttribute('src', /assets\/cinema\/categories\/popular\.webp/);
  await expect(page.locator('#playerEmpty')).toBeVisible();
  await expect(page.locator('#playerArt')).toHaveAttribute('src', /state-idle\.webp/);
  await expect(page.locator('#resCount')).toHaveText('Showing 24 / 30');

  // Blender turntable rotates with the keyboard (and with drag on desktop) across 36 frames.
  const engine = await page.locator('#cinemaStage').getAttribute('data-engine');
  if (engine !== 'webgl') {
    await page.locator('#cinemaStage').focus();
    await page.keyboard.press('Home');
    await expect(page.locator('#cinemaFrame')).toHaveAttribute('src', /cinema-00\.webp/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#cinemaFrame')).toHaveAttribute('src', /cinema-01\.webp/);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#cinemaFrame')).toHaveAttribute('src', /cinema-35\.webp/);
    if (!testInfo.project.name.includes('mobile')) {
      const box = await page.locator('#cinemaStage').boundingBox();
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.5 + 90, box.y + box.height * 0.5, { steps: 6 });
      await page.mouse.up();
      await expect(page.locator('#cinemaFrame')).not.toHaveAttribute('src', /cinema-35\.webp/);
      await expect(page.locator('#cinemaStage')).not.toHaveClass(/is-dragging/);
    }
  }

  // Category chip -> NASA collection.
  await page.locator('.chip', { hasText: 'NASA' }).click();
  await page.waitForFunction(() => window.__streaming.state.category === 'nasa' && !window.__streaming.state.loading);
  await expect(page.locator('.media-card')).toHaveCount(3);
  await expect(page.locator('.chip.active')).toContainText('NASA');
  await expect(page.locator('#sortSel')).toHaveValue('downloads desc');
  const nasaRequest = mock.requests.filter((r) => r.type === 'search').pop();
  expect(nasaRequest.q).toContain('collection:nasa');
  expect(nasaRequest.sort).toBe('downloads desc');

  // Text search clears the collection and uses the movies mediatype.
  await page.fill('#q', 'metropolis');
  await page.locator('#searchForm button[type="submit"]').click();
  await page.waitForFunction(() => window.__streaming.state.query === 'metropolis' && !window.__streaming.state.loading);
  await expect(page.locator('.media-card')).toHaveCount(1);
  await expect(page.locator('.card-title')).toHaveText('Metropolis');
  await expect(page.locator('.chip.active')).toHaveCount(0);
  await expect(page.locator('#activeFilterLabel')).toContainText('metropolis');
  await expect(page.locator('#recentWrap')).toBeVisible();
  await expect(page.locator('.recent-chip')).toContainText('metropolis');
  const searchReq = mock.requests.filter((r) => r.type === 'search').pop();
  expect(searchReq.q).toContain('(metropolis)');
  expect(searchReq.q).toContain('mediatype:movies');

  // Empty result state uses the Blender error/idle illustration + hint.
  await page.fill('#q', 'emptyquery');
  await page.locator('#searchForm button[type="submit"]').click();
  await page.waitForFunction(() => !window.__streaming.state.loading && window.__streaming.state.items.length === 0);
  await expect(page.locator('.status')).toContainText('No results');
  await expect(page.locator('.status-art')).toBeVisible();

  // Collection + year range + public domain filters.
  await page.locator('.chip', { hasText: 'Feature Films' }).click();
  await page.waitForFunction(() => window.__streaming.state.category === 'feature' && !window.__streaming.state.loading);
  await expect(page.locator('.media-card')).toHaveCount(2);
  await page.fill('#yearFrom', '1920');
  await page.fill('#yearTo', '1950');
  await page.locator('#yearFrom').dispatchEvent('change');
  await page.waitForFunction(() => !window.__streaming.state.loading && window.__streaming.state.items.length === 1);
  await expect(page.locator('.card-title')).toHaveText('Metropolis');
  let filterReq = mock.requests.filter((r) => r.type === 'search').pop();
  expect(filterReq.q).toContain('year:[1920 TO 1950]');
  await page.locator('#yearTo').fill('');
  await page.locator('#yearTo').dispatchEvent('change');
  await page.waitForFunction(() => !window.__streaming.state.loading && window.__streaming.state.items.length === 2);
  expect(mock.requests.some((r) => r.type === 'search' && /year:\[1920 TO \*\]/.test(r.q))).toBe(true);
  await page.check('#pdToggle');
  await page.waitForFunction(() => !window.__streaming.state.loading && window.__streaming.state.items.length === 1);
  expect(mock.requests.some((r) => r.type === 'search' && r.q.includes('licenseurl:*publicdomain*') && r.q.includes('year:[1920 TO *]'))).toBe(true);
  await page.click('#resetFilters');
  await page.waitForFunction(() => !window.__streaming.state.loading && window.__streaming.state.items.length === 2);
  await expect(page.locator('#yearFrom')).toHaveValue('');
  await expect(page.locator('#pdToggle')).not.toBeChecked();

  // Trending paginates: 24 then load more to 30.
  await page.locator('.chip', { hasText: 'Trending' }).click();
  await page.waitForFunction(() => window.__streaming.state.category === 'popular' && !window.__streaming.state.loading);
  await expect(page.locator('.media-card')).toHaveCount(24);
  await expect(page.locator('#loadMore')).toBeVisible();
  await page.click('#loadMore');
  await page.waitForFunction(() => window.__streaming.state.items.length === 30 && !window.__streaming.state.loading);
  await expect(page.locator('.media-card')).toHaveCount(30);
  await expect(page.locator('#loadMore')).toBeHidden();
  const page2 = mock.requests.filter((r) => r.type === 'search').pop();
  expect(page2.page).toBe(2);
  expect(page2.rows).toBe(24);

  // Language and theme stay owned by the Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('#q')).toHaveAttribute('placeholder', /Cerca video/);
  await expect(page.locator('.chip.active')).toContainText('Di tendenza');
  await expect(page.locator('#tab-results')).toContainText('Risultati');
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('[data-lang-select]').selectOption('en');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('#q')).toHaveAttribute('placeholder', /Search videos/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('player transport, resume, favorites, queue, history, direct URL, YouTube and error retry', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const mock = await boot(page);

  // Play archive result: metadata fetch, custom transport, media loaded.
  await page.locator('.media-card').first().locator('[data-play]').first().click();
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  await expect(page.locator('#playerTitle')).toHaveText('Duck and Cover');
  await expect(page.locator('#playerArchiveLink')).toHaveAttribute('href', 'https://archive.org/details/DuckAndC1951');
  await expect(page.locator('#timeDur')).toHaveText('0:30');
  await expect(page.locator('#streamVideo')).toBeVisible();
  expect(page.url()).toContain('id=DuckAndC1951');
  expect(mock.requests.some((r) => r.type === 'download' && r.url.includes('film_512kb.webm'))).toBe(true);

  // v0.3: multiple Archive sources with a source picker.
  await expect(page.locator('#sourceWrap')).toBeVisible();
  await expect(page.locator('#sourceSel option')).toHaveCount(3);
  await page.selectOption('#sourceSel', '1');
  await page.waitForFunction(() => window.__streaming.player.sourceIndex === 1 && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  expect(mock.requests.some((r) => r.type === 'download' && r.url.includes('film_720kb.webm'))).toBe(true);
  await page.selectOption('#sourceSel', '0');
  await page.waitForFunction(() => window.__streaming.player.sourceIndex === 0 && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });

  // Controls: play/pause, seek, speed, volume, mute.
  await page.evaluate(() => { const v = document.getElementById('streamVideo'); v.muted = true; v.pause(); });
  await expect.poll(() => page.evaluate(() => window.__streaming.player.video.paused)).toBe(true);
  await page.click('#playPauseBtn');
  await expect.poll(() => page.evaluate(() => !window.__streaming.player.video.paused)).toBe(true);
  await expect(page.locator('#playPauseBtn')).toHaveClass(/is-playing/);
  await page.locator('#seekBar').evaluate((el) => { el.value = '500'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect.poll(() => page.evaluate(() => window.__streaming.player.video.currentTime)).toBeGreaterThan(10);
  await page.selectOption('#speedSel', '1.5');
  expect(await page.evaluate(() => ({ rate: window.__streaming.player.video.playbackRate, saved: window.__streaming.state.profile.settings.speed }))).toEqual({ rate: 1.5, saved: 1.5 });
  await page.locator('#volumeBar').evaluate((el) => { el.value = '0.4'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(await page.evaluate(() => ({ vol: window.__streaming.player.video.volume, saved: window.__streaming.state.profile.settings.volume }))).toEqual({ vol: 0.4, saved: 0.4 });
  await page.click('#muteBtn');
  expect(await page.evaluate(() => window.__streaming.player.video.volume)).toBe(0);
  await page.click('#muteBtn');
  expect(await page.evaluate(() => window.__streaming.player.video.volume)).toBeCloseTo(0.4, 5);
  await page.click('#playPauseBtn');
  await expect.poll(() => page.evaluate(() => window.__streaming.player.video.paused)).toBe(true);

  // Save a resume position beyond the 5s threshold.
  await page.evaluate(() => { const v = document.getElementById('streamVideo'); v.currentTime = 12; });
  await page.waitForFunction(() => (window.__streaming.state.profile.positions['DuckAndC1951'] || 0) >= 10);
  const savedPos = await page.evaluate(() => window.__streaming.state.profile.positions['DuckAndC1951']);

  // Close then reopen from History: resumes near the saved position.
  await page.click('#closePlayer');
  await expect(page.locator('#playerEmpty')).toBeVisible();
  await page.click('#tab-history');
  await expect(page.locator('#historyList .lib-row')).toHaveCount(1);
  await expect(page.locator('#historyList .lib-pos')).toContainText('0:1');
  await page.locator('#historyList .lib-row').first().click();
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  await expect(page.locator('#resumeChip')).toBeVisible();
  await expect(page.locator('#resumeText')).toContainText('Resume from');
  expect(await page.evaluate(() => window.__streaming.player.video.paused)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__streaming.player.video.currentTime)).toBeGreaterThan(savedPos - 2);
  await page.click('#resumeAccept');
  await expect(page.locator('#resumeChip')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__streaming.player.video.paused)).toBe(false);
  await page.click('#closePlayer');

  // Favorites + queue from result cards.
  await page.click('#tab-results');
  const cards = page.locator('.media-card');
  await cards.nth(0).locator('[data-fav]').click();
  await expect(cards.nth(0).locator('[data-fav]')).toHaveAttribute('aria-pressed', 'true');
  await cards.nth(1).locator('[data-queue]').click();
  await cards.nth(2).locator('[data-queue]').click();
  await expect(page.locator('#queueBadge')).toHaveText('2');
  await expect(page.locator('#favBadge')).toHaveText('1');
  await page.click('#tab-favorites');
  await expect(page.locator('#favList .lib-row')).toHaveCount(1);
  await expect(page.locator('#favList .lib-row')).toContainText('Duck and Cover');

  // Queue navigation: play, next, previous, remove, clear with modal.
  await page.click('#tab-queue');
  await expect(page.locator('#queueList .queue-row')).toHaveCount(2);
  await page.locator('#queueList [data-play-index="0"]').click();
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.current?.id === 'popular_1', null, { timeout: 15000 });
  await page.click('#nextBtn');
  await page.waitForFunction(() => window.__streaming.player.current?.id === 'popular_2', null, { timeout: 15000 });
  await page.click('#prevBtn');
  await page.waitForFunction(() => window.__streaming.player.current?.id === 'popular_1', null, { timeout: 15000 });
  await expect(page.locator('#queueList .queue-row.playing')).toHaveCount(1);
  await page.locator('#queueList [data-remove="0"]').click();
  await expect(page.locator('#queueList .queue-row')).toHaveCount(1);
  await page.click('#clearQueue');
  await expect(page.locator('#modal')).toBeVisible();
  await page.click('#modalConfirm');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#queueList .empty-lib')).toBeVisible();
  await expect(page.locator('#queueBadge')).toBeHidden();
  await page.click('#closePlayer');

  // Direct video URL from the URL tab.
  await page.click('#tab-url');
  await page.fill('#urlInput', 'https://example.com/clip.webm');
  await page.locator('#urlForm button[type="submit"]').click();
  await page.waitForFunction(() => window.__streaming.player.mode === 'video' && window.__streaming.player.current?.source === 'direct');
  await expect(page.locator('#playerTitle')).toHaveText('clip.webm');
  await page.waitForFunction(() => window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  await page.click('#closePlayer');

  // Invalid URL shows the inline error state.
  await page.fill('#urlInput', 'not a video link');
  await page.locator('#urlForm button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Invalid URL');
  await expect(page.locator('#urlInput')).toHaveClass(/invalid/);

  // YouTube URL: privacy-friendly nocookie iframe, simplified transport.
  await page.fill('#urlInput', 'https://www.youtube.com/watch?v=abc123XYZ');
  await page.locator('#urlForm button[type="submit"]').click();
  await page.waitForFunction(() => window.__streaming.player.mode === 'youtube');
  await expect(page.locator('#playerArea iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/abc123XYZ/);
  await expect(page.locator('#playerArea iframe')).toHaveAttribute('allowfullscreen', '');
  await expect(page.locator('#transport')).toHaveClass(/is-youtube/);
  await expect(page.locator('#playPauseBtn')).toBeHidden();
  await expect(page.locator('#prevBtn')).toBeVisible();
  await page.click('#closePlayer');

  // Error state with retry when metadata fails once.
  mock.failMetadata = 1;
  await page.click('#tab-results');
  await page.locator('.media-card').nth(1).locator('[data-play]').first().click();
  await expect(page.locator('#playerError')).toBeVisible();
  await expect(page.locator('#playerErrorText')).toContainText('Search failed');
  await page.click('#retryBtn');
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video, null, { timeout: 15000 });
  await expect(page.locator('#playerTitle')).toHaveText('Popular Film 1');
  await page.click('#closePlayer');

  // History clear with confirmation modal (cancel first, then confirm).
  await page.click('#tab-history');
  await page.click('#clearHistory');
  await page.click('#modalCancel');
  await expect(page.locator('#modal')).toBeHidden();
  expect(await page.evaluate(() => window.__streaming.state.profile.history.length)).toBeGreaterThan(0);
  await page.click('#clearHistory');
  await page.click('#modalConfirm');
  await expect(page.locator('#historyList .empty-lib')).toBeVisible();

  // Persistence across reload.
  await page.reload();
  await openApp(page);
  await page.waitForFunction(() => !window.__streaming.state.loading);
  await expect(page.locator('#favBadge')).toHaveText('1');
  await page.click('#tab-favorites');
  await expect(page.locator('#favList .lib-row')).toHaveCount(1);
  expect(await page.evaluate(() => window.__streaming.state.profile.settings.speed)).toBe(1.5);

  expect(errors).toEqual([]);
});

test('deep link opens query + archive id and URL state is shareable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page, { url: `${APP}?q=metropolis&id=metropolis_1927` });
  await expect(page.locator('#q')).toHaveValue('metropolis');
  await expect(page.locator('.media-card')).toHaveCount(1);
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video, null, { timeout: 15000 });
  await expect(page.locator('#playerTitle')).toHaveText('Metropolis');
  const url = new URL(page.url());
  expect(url.searchParams.get('q')).toBe('metropolis');
  expect(url.searchParams.get('id')).toBe('metropolis_1927');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('#shareBtn');
  await expect(page.locator('#toast')).toContainText('Link copied');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('q=metropolis');
  expect(clip).toContain('id=metropolis_1927');
  expect(errors).toEqual([]);
});

test('offline PWA: precached shell + Blender assets, cached search, and shell/catalog links', async ({ page, context }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const mock = await boot(page);

  // Shell menu links point to real portfolio pages.
  await page.locator('.pf-shell__menu-btn').click();
  const links = await page.evaluate(() => ({
    projects: document.querySelector('[data-menu-projects]')?.href || '',
    home: document.querySelector('[data-menu-home]')?.href || ''
  }));
  expect(links.projects).toContain('/projects.html');
  expect(links.home).toMatch(/\/index\.html$/);
  const statuses = await page.evaluate(async () => {
    const r1 = await fetch(document.querySelector('[data-menu-projects]').href, { method: 'GET' });
    const r2 = await fetch(document.querySelector('[data-menu-home]').href, { method: 'GET' });
    return [r1.status, r2.status];
  });
  expect(statuses).toEqual([200, 200]);
  await page.keyboard.press('Escape');

  // Service worker precaches the app shell and every Blender asset.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const key = names.find((n) => n.startsWith('streaming--'));
    const cache = await caches.open(key);
    const reqs = await cache.keys();
    return { key, urls: reqs.map((r) => new URL(r.url).pathname) };
  });
  expect(cached.key).toContain('streaming--');
  for (const needle of [
    '/projects/streaming/css/app.css',
    '/projects/streaming/js/cinema.js',
    '/projects/streaming/js/stage.js',
    '/projects/streaming/js/viewer3d.js',
    '/projects/streaming/js/glass.js',
    '/projects/streaming/fonts/inter-latin.woff2',
    '/projects/streaming/fonts/cormorant-garamond-latin.woff2',
    '/projects/streaming/vendor/three.module.js',
    '/projects/streaming/models3d/cinema-prism.glb',
    '/projects/streaming/assets/cinema/hero.webp',
    '/projects/streaming/assets/cinema/state-idle.webp',
    '/projects/streaming/assets/cinema/state-paused.webp',
    '/projects/streaming/assets/cinema/detail-reel.webp',
    '/projects/streaming/assets/cinema/turntable/cinema-00.webp',
    '/projects/streaming/assets/cinema/turntable/cinema-35.webp',
    '/projects/streaming/assets/cinema/categories/nasa.webp',
    '/projects/_shared/shell.js'
  ]) {
    expect(cached.urls.some((u) => u.endsWith(needle)), needle).toBe(true);
  }

  // The first search is cached in the profile.
  expect(await page.evaluate(() => Object.keys(window.__streaming.state.profile.cache).length)).toBeGreaterThan(0);

  // Go offline, reload from SW cache: the cached search still renders.
  mock.offline = true;
  await context.setOffline(true);
  await page.reload();
  await openApp(page);
  await page.waitForFunction(() => window.__streaming && !window.__streaming.state.loading, null, { timeout: 20000 });
  await expect(page.locator('#offlineBar')).toBeVisible();
  await expect(page.locator('.media-card')).toHaveCount(24);
  await expect(page.locator('#cinemaFrame')).toBeVisible();
  await expect(page.locator('#cinemaFrame')).toHaveAttribute('src', /assets\/cinema\/(?:turntable\/cinema-\d\d|state-idle)\.webp/);

  // A collection that was never cached surfaces the offline error + retry.
  const before = mock.requests.filter((r) => r.type === 'search').length;
  await page.locator('.chip', { hasText: 'NASA' }).click();
  await page.waitForFunction(() => window.__streaming.state.failed === true, null, { timeout: 15000 });
  await expect(page.locator('.status')).toContainText('offline');
  await expect(page.locator('#retrySearchBtn')).toBeVisible();
  expect(mock.requests.filter((r) => r.type === 'search').length).toBe(before);

  // Back online: retrying loads results.
  mock.offline = false;
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => !window.__streaming.state.loading && window.__streaming.state.items.length === 3, null, { timeout: 15000 });
  await expect(page.locator('.media-card')).toHaveCount(3);
  await expect(page.locator('#offlineBar')).toBeHidden();
  expect(errors).toEqual([]);
});


test('v0.3: fallback fonti, recenti, continua a guardare, teatro, autoplay, tab da tastiera e deep link URL', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const mock = await boot(page);

  // Recent searches.
  await page.fill('#q', 'duck');
  await page.locator('#searchForm button[type="submit"]').click();
  await page.waitForFunction(() => window.__streaming.state.query === 'duck' && !window.__streaming.state.loading);
  await expect(page.locator('#recentWrap')).toBeVisible();
  await expect(page.locator('.recent-chip')).toContainText('duck');
  await page.click('#clearRecent');
  await expect(page.locator('#recentWrap')).toBeHidden();

  await page.locator('.chip', { hasText: 'Trending' }).click();
  await page.waitForFunction(() => window.__streaming.state.category === 'popular' && !window.__streaming.state.loading);

  // Source fallback: the first download fails and the player retries the next one.
  mock.failDownloads = 1;
  await page.locator('.media-card').first().locator('[data-play]').first().click();
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1 && window.__streaming.player.sourceIndex === 1, null, { timeout: 15000 });
  expect(mock.requests.filter((r) => r.type === 'download').length).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#playerError')).toBeHidden();
  await expect(page.locator('#sourceSel option')).toHaveCount(3);

  // Save a resume position.
  await page.evaluate(() => { const v = document.getElementById('streamVideo'); v.currentTime = 12; });
  await page.waitForFunction(() => (window.__streaming.state.profile.positions['DuckAndC1951'] || 0) >= 10);

  // Autoplay toggle persists.
  await expect(page.locator('#autoplayBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#autoplayBtn');
  await expect(page.locator('#autoplayBtn')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => window.__streaming.state.profile.settings.autoplay)).toBe(false);
  await page.click('#autoplayBtn');
  await expect(page.locator('#autoplayBtn')).toHaveAttribute('aria-pressed', 'true');

  // Theater mode, exit with Escape keeps the player open.
  await page.click('#theaterBtn');
  await expect(page.locator('body')).toHaveClass(/is-theater/);
  expect(await page.locator('.hero').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/is-theater/);
  expect(await page.evaluate(() => window.__streaming.player.view)).toBe('stage');
  await page.click('#closePlayer');

  // History progress + continue watching rail.
  await page.click('#tab-history');
  await expect(page.locator('#historyList .lib-progress')).toHaveCount(1);
  await page.click('#tab-results');
  await expect(page.locator('#continueWrap')).toBeVisible();
  await expect(page.locator('.continue-card').first()).toContainText('Duck and Cover');

  // Resume prompt from the continue card.
  await page.locator('.continue-card').first().click();
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  await expect(page.locator('#resumeChip')).toBeVisible();
  expect(await page.evaluate(() => window.__streaming.player.video.paused)).toBe(true);
  await page.click('#resumeAccept');
  await expect(page.locator('#resumeChip')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__streaming.player.video.paused)).toBe(false);
  await page.click('#closePlayer');

  // ARIA tabs with arrow/Home/End navigation.
  await page.locator('#tab-results').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-queue')).toBeFocused();
  await expect(page.locator('#tab-queue')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-queue')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.locator('#tab-url')).toBeFocused();
  await expect(page.locator('#panel-url')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.locator('#tab-results')).toHaveAttribute('aria-selected', 'true');

  // Deep link with a direct URL.
  const direct = 'https://example.com/clip.webm';
  await page.goto(`${APP}?url=${encodeURIComponent(direct)}`);
  await page.waitForFunction(() => window.__streaming && !window.__streaming.state.loading, null, { timeout: 20000 });
  await page.waitForFunction(() => window.__streaming.player.mode === 'video' && window.__streaming.player.current?.source === 'direct' && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  await expect(page.locator('#playerTitle')).toHaveText('clip.webm');
  expect(new URL(page.url()).searchParams.get('url')).toBe(direct);
  expect(errors).toEqual([]);
});

test('mobile layout: no overflow, bottom tabs, two-column cards, touch turntable and player', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile project only');
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const mock = await boot(page, { url: APP });

  // No horizontal overflow.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  // Bottom tab bar is fixed and switches panels.
  const tabs = page.locator('.tabs-bar');
  await expect(tabs).toBeVisible();
  expect(await tabs.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
  await page.locator('.stab[data-panel="queue"]').click();
  await expect(page.locator('#panel-queue')).toBeVisible();
  await expect(page.locator('#panel-results')).toBeHidden();
  await page.locator('.stab[data-panel="results"]').click();
  await expect(page.locator('#panel-results')).toBeVisible();

  // Two-column result cards that do not overflow, with icon-only play buttons.
  const layout = await page.locator('.media-card').evaluateAll((cards) => cards.slice(0, 2).map((c) => {
    const r = c.getBoundingClientRect();
    const actions = c.querySelector('.card-actions');
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), overflow: actions.scrollWidth - actions.clientWidth, labelDisplay: getComputedStyle(c.querySelector('.play-label')).display };
  }));
  expect(layout[0].y).toBe(layout[1].y);
  expect(layout[0].w).toBeLessThan(240);
  expect(layout[1].x).toBeGreaterThan(layout[0].x);
  expect(layout[0].overflow).toBeLessThanOrEqual(1);
  expect(layout[0].labelDisplay).toBe('none');

  // Touch drag rotates the Blender turntable.
  await page.locator('#cinemaStage').scrollIntoViewIfNeeded();
  const box = await page.locator('#cinemaStage').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const startFrame = await page.locator('#cinemaFrame').getAttribute('src');
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await touch('touchStart', [{ x: cx, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 70, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 140, y: cy, id: 1 }]);
  await touch('touchEnd', []);
  await expect(page.locator('#cinemaFrame')).not.toHaveAttribute('src', startFrame);

  // Open player from card, transport fits the viewport, then close.
  await page.locator('.media-card .thumb-play').first().click();
  await page.waitForFunction(() => window.__streaming.player.view === 'stage' && window.__streaming.player.video && window.__streaming.player.video.readyState >= 1, null, { timeout: 15000 });
  const playerOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(playerOverflow).toBeLessThanOrEqual(1);
  const transport = await page.locator('#transport').boundingBox();
  expect(transport.x + transport.width).toBeLessThanOrEqual(390 + 1);
  await page.locator('#closePlayer').click();
  await expect(page.locator('#playerEmpty')).toBeVisible();
  expect(mock.requests.some((r) => r.type === 'metadata')).toBe(true);
  expect(errors).toEqual([]);
});
