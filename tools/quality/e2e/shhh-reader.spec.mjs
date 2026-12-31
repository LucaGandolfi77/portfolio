import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const JSZip = require('../../../projects/shhh-reader/vendor/epub/jszip.min.js');

const APP = '/projects/shhh-reader/';
const ORIGIN = 'http://127.0.0.1:4173';

test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

function trackExternal(page) {
  const external = [];
  page.on('request', (request) => {
    let url;
    try { url = new URL(request.url()); } catch (error) { return; }
    if (/^https?:$/.test(url.protocol) && url.origin !== ORIGIN) external.push(request.url());
  });
  return external;
}

async function boot(page, { skip = true } = {}) {
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem('pf.lang')) localStorage.setItem('pf.lang', 'en');
      if (!localStorage.getItem('pf.theme')) localStorage.setItem('pf.theme', 'dark');
    } catch (error) { /* ignore */ }
  });
  await page.goto(APP);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  if (skip && await page.locator('#onboard').isVisible()) {
    await page.locator('#onboardSkip').click();
  }
}

const state = (page) => page.evaluate(() => window.__SHHH__.state);

async function upload(page, name, mimeType, buffer) {
  await page.locator('#fileInput').setInputFiles({ name, mimeType, buffer });
  await expect(page.locator('#view-reader')).toBeVisible();
}

function makePdf() {
  const streams = {
    4: '0 0 0 rg 60 150 200 120 re f',
    6: '0 0 0 rg 80 80 160 260 re f'
  };
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 420] /Resources << >> /Contents 4 0 R >>',
    null,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 420] /Resources << >> /Contents 6 0 R >>',
    null
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    const number = index + 1;
    if (object === null) {
      const stream = streams[number];
      pdf += `${number} 0 obj\n<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream\nendobj\n`;
    } else {
      pdf += `${number} 0 obj\n${object}\nendobj\n`;
    }
  });
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

async function makeEpub() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.folder('META-INF').file('container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`);
  const oebps = zip.folder('OEBPS');
  oebps.file('content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Libro di prova</dc:title>
    <dc:language>it</dc:language>
    <dc:identifier id="bookid">urn:uuid:shhh-e2e-book</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="chapter2.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="ch1"/>
    <itemref idref="ch2"/>
  </spine>
</package>`);
  oebps.file('toc.ncx', `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:shhh-e2e-book"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>Libro di prova</text></docTitle>
  <navMap>
    <navPoint id="nav1" playOrder="1"><navLabel><text>Capitolo uno</text></navLabel><content src="chapter1.xhtml"/></navPoint>
    <navPoint id="nav2" playOrder="2"><navLabel><text>Capitolo due</text></navLabel><content src="chapter2.xhtml"/></navPoint>
  </navMap>
</ncx>`);
  oebps.file('chapter1.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Capitolo uno</title></head>
<body><h1>Capitolo uno</h1><p>Il silenzio è un libro aperto.</p></body></html>`);
  oebps.file('chapter2.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Capitolo due</title></head>
<body><h1>Capitolo due</h1><p>La pagina torna chiara quando la stanza tace.</p></body></html>`);
  return zip.generateAsync({ type: 'nodebuffer', mimeType: 'application/epub+zip' });
}

test('Quiet Glass shell, onboarding, local-only assets and responsive controls', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem('pf.lang')) localStorage.setItem('pf.lang', 'en');
      if (!localStorage.getItem('pf.theme')) localStorage.setItem('pf.theme', 'dark');
    } catch (error) { /* ignore */ }
  });
  await page.goto(APP);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });

  await expect(page.locator('.pf-shell__title')).toHaveText('SHHH');
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('SHHH');
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('#onboard')).toBeVisible();
  await expect(page.locator('#onboardTitle')).toHaveText('Read in silence');
  await page.locator('#onboardSkip').click();
  await expect(page.locator('#onboard')).toBeHidden();
  await expect(page.locator('#dockOrb')).toBeVisible();
  expect((await state(page)).micChoice).toBe('skipped');

  await page.locator('.sh-tab[data-view="reader"]').click();
  await expect(page.locator('#view-reader')).toBeVisible();
  await expect(page.locator('#reader-empty')).toBeVisible();
  await page.locator('.sh-tab[data-view="stats"]').click();
  await expect(page.locator('#view-stats')).toBeVisible();
  await expect(page.locator('#statToday')).toHaveText('0s');
  await page.locator('.sh-tab[data-view="web"]').click();
  await expect(page.locator('#view-web')).toBeVisible();
  await page.locator('.sh-tab[data-view="library"]').click();
  await expect(page.locator('#view-library')).toBeVisible();

  const layout = await page.evaluate(() => {
    const appbar = document.querySelector('.sh-appbar');
    const style = getComputedStyle(appbar);
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      glass: style.backdropFilter || style.webkitBackdropFilter,
      glassImage: style.backgroundImage,
      radius: parseFloat(style.borderRadius)
    };
  });
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.glass).toContain('blur');
  expect(layout.glassImage).toContain('gradient');
  expect(layout.radius).toBeGreaterThanOrEqual(18);

  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewportMeta).not.toContain('user-scalable=no');

  const isMobile = page.viewportSize().width <= 820;
  const controls = await page.evaluate(() => Array.from(document.querySelectorAll('.sh-tab, #settingsBtn, #dockOrb, #dockModeBtn, #browseBtn'))
    .filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    })
    .map((el) => ({ label: (el.textContent || el.id).trim(), h: Math.round(el.getBoundingClientRect().height) })));
  for (const control of controls) {
    expect(control.h, control.label).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
  }
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('microphone refusal never blocks reading and the choice is remembered', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    } catch (error) { /* ignore */ }
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    }
  });
  await page.goto(APP);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await expect(page.locator('#onboard')).toBeVisible();
  await page.locator('#onboardEnable').click();
  await expect(page.locator('#onboard')).toBeHidden();
  await expect(page.locator('#micStatus')).toHaveText('Microphone unavailable');
  await expect(page.locator('#micDot')).toHaveClass(/is-off/);
  let st = await state(page);
  expect(st.micChoice).toBe('denied');
  expect(st.micActive).toBe(false);

  await upload(page, 'senza-mic.txt', 'text/plain', Buffer.from('Si legge lo stesso.'));
  await expect(page.locator('#reader-text')).toContainText('Si legge lo stesso.');

  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await expect(page.locator('#onboard')).toBeHidden();
  await expect(page.locator('#micStatus')).toHaveText('Microphone unavailable');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('local library persists TXT, Markdown and sanitized HTML with reading progress', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await boot(page);

  const txt = Array.from({ length: 120 }, (_, index) => `Riga ${index + 1}: il silenzio è parte della lettura.`).join('\n');
  await upload(page, 'silenzio.txt', 'text/plain', Buffer.from(txt));
  await expect(page.locator('#reader-text')).toBeVisible();
  await expect(page.locator('#readerTitle')).toHaveText('silenzio.txt');
  await expect(page.locator('#reader-text .sh-text')).toContainText('Riga 1: il silenzio');
  await expect(page.locator('#reader-text .sh-text')).toHaveClass(/sh-text--plain/);

  await page.locator('#nextPage').click();
  await page.waitForTimeout(600);
  const afterTurn = await state(page);
  expect(afterTurn.stats.pages).toBeGreaterThanOrEqual(1);
  expect(afterTurn.book.progress).toBeGreaterThan(0);
  await page.locator('#readerBack').click();
  await expect(page.locator('#view-library')).toBeVisible();
  await expect(page.locator('.sh-book')).toHaveCount(1);

  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await expect(page.locator('#onboard')).toBeHidden();
  await expect(page.locator('.sh-book')).toHaveCount(1);
  await expect(page.locator('#shelfCount')).toHaveText('1');
  await expect(page.locator('.sh-book__name')).toHaveText('silenzio.txt');
  await page.locator('.sh-book__actions button').first().click();
  await expect(page.locator('#view-reader')).toBeVisible();
  await expect(page.locator('#readerTitle')).toHaveText('silenzio.txt');
  await expect.poll(async () => page.evaluate(() => document.getElementById('reader-text').scrollTop)).toBeGreaterThan(0);
  await page.locator('#readerBack').click();
  await expect(page.locator('#view-library')).toBeVisible();

  const md = '# Capitolo <script>alert(1)</script>\n\nTesto **forte** e *corsivo* con [link](https://example.org).\n\n- uno\n- due';
  await upload(page, 'appunti.md', 'text/markdown', Buffer.from(md));
  await expect(page.locator('#reader-text .sh-text--md h1')).toHaveText('Capitolo <script>alert(1)</script>');
  await expect(page.locator('#reader-text .sh-text--md strong')).toHaveText('forte');
  await expect(page.locator('#reader-text .sh-text--md script')).toHaveCount(0);
  await expect(page.locator('#reader-text .sh-text--md a')).toHaveAttribute('href', 'https://example.org');
  await page.locator('#readerBack').click();
  await expect(page.locator('#view-library')).toBeVisible();

  const html = '<html><body><h1 onclick="window.__pwned=1">Ciao</h1><script>window.__pwned=2</script><p style="color:red">Testo <a href="javascript:alert(1)">bad</a> <a href="https://example.org">good</a></p><img src="x" onerror="window.__pwned=3" alt="foto"><iframe src="https://evil.example/"></iframe></body></html>';
  await upload(page, 'pagina.html', 'text/html', Buffer.from(html));
  await expect(page.locator('#reader-text .sh-text--html h1')).toHaveText('Ciao');
  const dom = await page.evaluate(() => {
    const root = document.querySelector('.sh-text--html');
    const links = root.querySelectorAll('a');
    return {
      pwned: window.__pwned,
      dangerous: root.querySelectorAll('script, iframe, img, style').length,
      h1Onclick: root.querySelector('h1').getAttribute('onclick'),
      pStyle: root.querySelector('p').getAttribute('style'),
      badHref: links[0] ? links[0].getAttribute('href') : 'missing',
      goodHref: links[1] ? links[1].getAttribute('href') : 'missing',
      goodTarget: links[1] ? links[1].getAttribute('target') : null,
      goodRel: links[1] ? links[1].getAttribute('rel') : null,
      text: root.textContent
    };
  });
  expect(dom.pwned).toBeUndefined();
  expect(dom.dangerous).toBe(0);
  expect(dom.h1Onclick).toBeNull();
  expect(dom.pStyle).toBeNull();
  expect(dom.badHref).toBeNull();
  expect(dom.goodHref).toBe('https://example.org');
  expect(dom.goodTarget).toBe('_blank');
  expect(dom.goodRel).toContain('noopener');
  expect(dom.text).toContain('foto');
  await page.locator('#readerBack').click();
  await expect(page.locator('.sh-book')).toHaveCount(3);
  await expect(page.locator('#shelfCount')).toHaveText('3');
  const shelf = await state(page);
  expect(shelf.library.map((book) => book.format).sort()).toEqual(['html', 'md', 'txt']);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('PDF renders locally, turns pages and restores the saved page', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await boot(page);
  await upload(page, 'saggio.pdf', 'application/pdf', makePdf());
  await expect(page.locator('#reader-pdf')).toBeVisible();
  await expect(page.locator('#readerPage')).toHaveText('Page 1 of 2');
  await expect.poll(async () => page.evaluate(() => document.getElementById('reader-pdf-canvas').width), { timeout: 20000 }).toBeGreaterThan(100);
  await expect.poll(async () => page.evaluate(() => {
    const canvas = document.getElementById('reader-pdf-canvas');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 80 && data[i + 1] < 80 && data[i + 2] < 80 && data[i + 3] > 200) dark += 1;
    }
    return dark;
  }), { timeout: 20000 }).toBeGreaterThan(50);

  await page.locator('#nextPage').click();
  await expect(page.locator('#readerPage')).toHaveText('Page 2 of 2');
  await page.waitForTimeout(600);
  expect((await state(page)).stats.pages).toBeGreaterThanOrEqual(1);

  await page.locator('#readerBack').click();
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await page.locator('.sh-book__actions button').first().click();
  await expect(page.locator('#reader-pdf')).toBeVisible();
  await expect(page.locator('#readerPage')).toHaveText('Page 2 of 2');
  expect((await state(page)).book.page).toBe(2);
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('ePub opens locally, navigates chapters and restores its CFI', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await boot(page);
  const epub = await makeEpub();
  await upload(page, 'romanzo.epub', 'application/epub+zip', epub);
  await expect(page.locator('#reader-epub')).toBeVisible();
  await expect(page.locator('#readerTitle')).toHaveText('romanzo.epub');
  await expect(page.locator('#reader-epub iframe')).toHaveCount(1, { timeout: 20000 });
  await expect.poll(async () => page.evaluate(() => window.__SHHH__.state.book && window.__SHHH__.state.book.format)).toBe('epub');
  const frame = page.frameLocator('#reader-epub iframe');
  await expect(frame.locator('body')).toContainText('Il silenzio è un libro aperto', { timeout: 20000 });
  await expect.poll(async () => page.evaluate(() => window.__SHHH__.state.book.cfi)).toBeTruthy();
  const firstCfi = await page.evaluate(() => window.__SHHH__.state.book.cfi);
  expect(firstCfi).toBeTruthy();

  await page.locator('#nextPage').click();
  await expect(frame.locator('body')).toContainText('La pagina torna chiara', { timeout: 20000 });
  await expect.poll(async () => page.evaluate(() => window.__SHHH__.state.book.cfi)).not.toBe(firstCfi);
  await page.waitForTimeout(600);
  const secondCfi = await page.evaluate(() => window.__SHHH__.state.book.cfi);
  expect(secondCfi).toBeTruthy();
  expect(secondCfi).not.toBe(firstCfi);

  await page.locator('#readerBack').click();
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await page.locator('.sh-book__actions button').first().click();
  await expect(page.locator('#reader-epub iframe')).toHaveCount(1, { timeout: 20000 });
  await expect(page.frameLocator('#reader-epub iframe').locator('body')).toContainText('La pagina torna chiara', { timeout: 20000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('silence engine veils the reader on noise, clears with grace, fades and calibrates', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await boot(page);
  await upload(page, 'quiet.txt', 'text/plain', Buffer.from('Una pagina tranquilla.'));
  await expect(page.locator('#reader-text')).toBeVisible();

  await page.evaluate(() => window.__SHHH__.simulateLevel(-45));
  await expect.poll(async () => (await state(page)).noise.state).toBe('quiet');
  await page.waitForTimeout(1400);
  let st = await state(page);
  expect(st.stats.today).toBeGreaterThanOrEqual(1);
  expect(st.micActive).toBe(true);

  await page.evaluate(() => window.__SHHH__.simulateLevel(-8));
  await expect.poll(async () => (await state(page)).noise.overlay).toBe(true);
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'loud');
  await expect(page.locator('#noiseVeil')).toHaveClass(/is-message/);
  await expect(page.locator('#veilTitle')).toHaveText('Too loud to read');
  await expect.poll(async () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('noiseVeil')).opacity))).toBeGreaterThan(0.9);
  const veil = await page.evaluate(() => {
    const el = document.getElementById('noiseVeil');
    const style = getComputedStyle(el);
    return {
      blur: style.backdropFilter || style.webkitBackdropFilter,
      pointer: style.pointerEvents
    };
  });
  expect(veil.blur).toContain('blur');
  expect(veil.pointer).toBe('auto');

  await page.evaluate(() => window.__SHHH__.simulateLevel(-32));
  await page.waitForTimeout(500);
  expect((await state(page)).noise.overlay).toBe(true);
  await expect.poll(async () => (await state(page)).noise.overlay, { timeout: 5000 }).toBe(false);
  await expect(page.locator('#noiseVeil')).not.toHaveClass(/is-message/);

  await page.locator('#dockModeBtn').click();
  expect((await state(page)).settings.mode).toBe('fade');
  await page.evaluate(() => window.__SHHH__.simulateLevel(-15));
  await expect.poll(async () => (await state(page)).noise.mode).toBe('fade');
  await expect.poll(async () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('readerStage')).opacity))).toBeLessThan(0.3);
  await expect.poll(async () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('noiseVeil')).opacity))).toBeGreaterThan(0.5);
  const fadeHigh = await page.evaluate(() => {
    const stage = document.getElementById('readerStage');
    const veilEl = document.getElementById('noiseVeil');
    return {
      filter: getComputedStyle(stage).filter,
      pointer: getComputedStyle(veilEl).pointerEvents
    };
  });
  expect(fadeHigh.filter).toContain('blur');
  expect(fadeHigh.pointer).toBe('none');

  await page.evaluate(() => window.__SHHH__.simulateLevel(-45));
  await expect.poll(async () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('readerStage')).opacity))).toBeGreaterThan(0.95);

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsSheet')).toBeVisible();
  await expect(page.locator('#settingsTitle')).toHaveText('Silence console');
  await expect(page.locator('#fadeGroup')).toBeVisible();
  await page.locator('#thresholdRange').fill('-26');
  await expect(page.locator('#thresholdVal')).toHaveText('-26');
  expect((await state(page)).settings.threshold).toBe(-26);
  await page.locator('#floorRange').fill('-44');
  await page.locator('#ceilingRange').fill('-12');
  st = await state(page);
  expect(st.settings.floor).toBe(-44);
  expect(st.settings.ceiling).toBe(-12);

  await page.evaluate(() => window.__SHHH__.simulateLevel(-42));
  await page.waitForTimeout(250);
  await page.locator('#calibrateBtn').click();
  await expect(page.locator('#calibrateBtn')).toBeDisabled();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__SHHH__.finishCalibrationNow());
  await expect(page.locator('#thresholdVal')).toHaveText('-34');
  st = await state(page);
  expect(st.settings.threshold).toBe(-34);
  expect(st.calibrationActive).toBe(false);
  await expect(page.locator('#calibrateHint')).toContainText('-34');

  await page.locator('[data-set-mode="threshold"]').click();
  await expect(page.locator('#fadeGroup')).toBeHidden();
  expect((await state(page)).settings.mode).toBe('threshold');
  await page.locator('#soundToggle').click();
  expect((await state(page)).settings.sound).toBe(false);
  await page.locator('#settingsClose').click();
  await expect(page.locator('#settingsSheet')).toBeHidden();

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsSheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsSheet')).toBeHidden();
  await page.evaluate(() => window.__SHHH__.simulateLevel(null));
  expect(errors, errors.join('\n')).toEqual([]);
});

test('stats, focus timer, weekly chart and reset dialog', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await boot(page);
  await page.locator('.sh-tab[data-view="stats"]').click();
  await expect(page.locator('#view-stats')).toBeVisible();
  await expect(page.locator('#weekStrip .sh-week__day')).toHaveCount(7);
  await page.locator('[data-focus="15"]').click();
  await expect(page.locator('#focusTime')).toHaveText('15:00');
  await page.locator('#focusToggle').click();
  expect((await state(page)).focus.running).toBe(true);
  await page.waitForTimeout(1400);
  const remaining = await page.evaluate(() => window.__SHHH__.state.focus.remaining);
  expect(remaining).toBeLessThan(15 * 60);
  await page.evaluate(() => window.__SHHH__.finishFocusNow());
  await expect.poll(async () => (await state(page)).stats.focusMinutes, { timeout: 5000 }).toBe(15);
  await expect(page.locator('#statFocus')).toHaveText('15');
  await expect(page.locator('#focusTime')).toHaveText('00:00');

  await page.evaluate(() => window.__SHHH__.addPageForTest());
  await expect(page.locator('#statPages')).toHaveText('1');

  await page.locator('#resetStatsBtn').click();
  await expect(page.locator('.pf-dialog')).toBeVisible();
  await page.locator('[data-dialog-cancel]').click();
  await expect(page.locator('#statPages')).toHaveText('1');
  await page.locator('#resetStatsBtn').click();
  await page.locator('[data-dialog-confirm]').click();
  await expect.poll(async () => (await state(page)).stats.focusMinutes).toBe(0);
  await expect(page.locator('#statPages')).toHaveText('0');
  await expect(page.locator('#statFocus')).toHaveText('0');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Project Shell language, theme, web tab and legacy redirects', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.route('https://example.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html',
    body: '<!doctype html><html><body><h1>Example</h1></body></html>'
  }));
  await boot(page);

  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('.sh-tab[data-view="library"]')).toContainText('Biblioteca');
  await expect(page.locator('#shelfTitle')).toHaveText('Scaffale locale');
  await expect(page.locator('#micStatus')).toHaveText('Microfono spento');
  await expect(page.locator('#dockModeLabel')).toHaveText('Soglia');

  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const theme = await page.evaluate(() => ({
    bg: getComputedStyle(document.body).backgroundColor,
    colorScheme: getComputedStyle(document.documentElement).colorScheme
  }));
  expect(theme.bg).toBe('rgb(232, 237, 255)');
  expect(theme.colorScheme).toBe('light');

  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('.sh-tab[data-view="web"]').click();
  await expect(page.locator('#view-web')).toBeVisible();
  await page.locator('#urlInput').fill('example.com');
  await page.locator('#webForm button[type="submit"]').click();
  await expect(page.locator('#urlInput')).toHaveValue('https://example.com/');
  await expect(page.locator('#webFrame')).toHaveAttribute('src', 'https://example.com/');
  await expect(page.locator('#webOpenExternal')).toHaveAttribute('href', 'https://example.com/');
  await expect(page.frameLocator('#webFrame').locator('h1')).toHaveText('Example');

  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#shelfTitle')).toHaveText('Scaffale locale');

  const target = `${APP}index.html`;
  for (const file of ['landing.html', 'legacy-shhh-reader.html', 'public/index.html', 'public/app.html']) {
    await page.goto(`${APP}${file}`);
    await page.waitForURL((url) => url.pathname === target, { timeout: 15000 });
  }
  const manifestRes = await page.request.get(`${APP}legacy-shhh-reader.webmanifest`);
  expect(manifestRes.ok()).toBe(true);
  const swRes = await page.request.get(`${APP}legacy-shhh-reader-sw.js`);
  expect(swRes.ok()).toBe(true);
  expect((await swRes.text()).length).toBeLessThan(500);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('service worker precaches the app and reading works fully offline', async ({ page, context }) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await boot(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then((registration) => registration.active && registration.active.state));
  await expect.poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 20000 }).toBe(true);

  const cacheInfo = await page.evaluate(async () => {
    const names = await caches.keys();
    const own = names.filter((name) => name.startsWith('shhh-reader--0.2.0--'));
    const cache = await caches.open(own[0]);
    const keys = await cache.keys();
    return { own, urls: keys.map((request) => new URL(request.url).pathname) };
  });
  expect(cacheInfo.own.length).toBe(1);
  expect(cacheInfo.urls).toContain('/projects/shhh-reader/index.html');
  expect(cacheInfo.urls).toContain('/projects/shhh-reader/vendor/pdfjs/pdf.worker.min.js');
  expect(cacheInfo.urls).toContain('/projects/shhh-reader/vendor/epub/epub.min.js');
  expect(cacheInfo.urls).toContain('/projects/_shared/shell.js');

  await upload(page, 'offline.txt', 'text/plain', Buffer.from('Leggimi senza rete.\n'.repeat(30)));
  await expect(page.locator('#reader-text')).toContainText('Leggimi senza rete.');
  await page.locator('#readerBack').click();

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
  await expect(page.locator('#onboard')).toBeHidden();
  await expect(page.locator('.sh-book')).toHaveCount(1);
  await expect(page.locator('.sh-book__name')).toHaveText('offline.txt');
  await page.locator('.sh-book__actions button').first().click();
  await expect(page.locator('#reader-text')).toContainText('Leggimi senza rete.');
  await page.locator('#readerBack').click();

  await upload(page, 'offline.pdf', 'application/pdf', makePdf());
  await expect(page.locator('#reader-pdf')).toBeVisible();
  await expect(page.locator('#readerPage')).toHaveText('Page 1 of 2');
  await expect.poll(async () => page.evaluate(() => document.getElementById('reader-pdf-canvas').width), { timeout: 20000 }).toBeGreaterThan(100);

  await page.evaluate(() => window.__SHHH__.simulateLevel(-45));
  await expect.poll(async () => (await state(page)).noise.state).toBe('quiet');
  await page.locator('.sh-tab[data-view="stats"]').click();
  await expect(page.locator('#view-stats')).toBeVisible();
  await expect(page.locator('#statToday')).not.toHaveText('0s');

  await context.setOffline(false);
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});
