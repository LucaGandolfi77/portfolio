// File Manager & Reader — end-to-end flows on phone and desktop, Italian and English.
import { expect, test } from '@playwright/test';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright reads these .js files as CommonJS (no package.json above them): load their source as modules
const load = (file) => import(`data:text/javascript;base64,${readFileSync(new URL(`../../../projects/file-manager/js/${file}`, import.meta.url)).toString('base64')}`);
const { STRINGS } = await load('i18n.js');
const { makeZip, readZip } = await load('zip.js');

const APP = '/projects/file-manager/';
const HERE = dirname(fileURLToPath(import.meta.url));

/* ---------- test files, generated here (no personal files) ---------- */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function png(w = 64, h = 40) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) { const i = y * (w * 3 + 1) + 1 + x * 3; raw[i] = x * 4; raw[i + 1] = y * 6; raw[i + 2] = 200; }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function pdf(pages) {
  const objs = [];
  const kids = pages.map((_, i) => `${3 + i * 2} 0 R`).join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  const fontId = 3 + pages.length * 2;
  pages.forEach((text, i) => {
    const content = `BT /F1 28 Tf 72 700 Td (${text}) Tj ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  let out = '%PDF-1.4\n';
  const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
function wav(ms = 300) {
  const rate = 8000, n = Math.floor((rate * ms) / 1000);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 4) * 8000), 44 + i * 2);
  return b;
}
async function zipOf(entries) {
  const blob = await makeZip(entries.map(([path, text]) => ({ path, blob: new Blob([text]) })));
  return Buffer.from(await blob.arrayBuffer());
}

const FILES = async () => [
  { name: 'hello.py', mimeType: 'text/x-python', buffer: Buffer.from('def greet():\n    return "the secret answer"\n') },
  { name: 'notes.md', mimeType: 'text/markdown', buffer: Buffer.from('# Shopping list\n\n- [x] milk\n- [ ] bread\n\nSee **bold** text.\n') },
  { name: 'table.csv', mimeType: 'text/csv', buffer: Buffer.from('city;people\nRoma;2800000\nMilano;1400000\n') },
  { name: 'photo.png', mimeType: 'image/png', buffer: png() },
  { name: 'doc.pdf', mimeType: 'application/pdf', buffer: pdf(['First page here', 'Second page marker']) },
  { name: 'tone.wav', mimeType: 'audio/wav', buffer: wav() },
  { name: 'bundle.zip', mimeType: 'application/zip', buffer: await zipOf([['inside/one.txt', 'one'], ['two.txt', 'two']]) },
];

/* ---------- helpers ---------- */
// Noise from the test browser itself, not from the app: WebKit's native media
// control images, and Playwright's inspector script refused inside a sandboxed frame.
const BROWSER_NOISE = /Button failed to load, iconName = |web-inspector:\/\//;
function watchErrors(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !BROWSER_NOISE.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => { if (!BROWSER_NOISE.test(String(e.stack || e))) errors.push(String(e)); });
  return errors;
}
async function boot(page, lang) {
  await page.addInitScript((l) => {
    if (!localStorage.getItem('pf.fileManager.settings')) localStorage.setItem('pf.fileManager.settings', JSON.stringify({ lang: l, backupAt: Date.now() }));
    // Exercise the download path; Web Share is tested by hand on a phone.
    try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); } catch {}
  }, lang);
  await page.goto(APP);
  await page.waitForFunction(() => window.__fm && window.__fm.ready);
}
const row = (page, name) => page.locator('.row-main[data-id]', { hasText: name });
async function itemAction(page, name, label) {
  await page.locator('.row', { has: page.locator('.row-main', { hasText: name }) }).locator('.more').click();
  await page.locator('.menu .mi', { hasText: label }).first().click();
}
async function addMenu(page, label) {
  await page.locator('#fab:visible, #newBtn:visible').first().click();
  await page.locator('.menu .mi', { hasText: label }).first().click();
}
async function section(page, name) { await page.locator(`[data-section="${name}"]:visible`).first().click(); }
async function closeViewer(page) {
  await page.locator('.viewer .vbar .capsule').first().locator('.ibtn').click();
  await expect(page.locator('.viewer')).toHaveCount(0);
}

for (const lang of ['it', 'en']) {
  const T = (k, vars) => {
    let s = STRINGS[lang][k];
    if (s.includes('|')) s = s.split('|')[vars && vars.n === 1 ? 0 : 1];
    return vars ? s.replace(/\{(\w+)\}/g, (m, key) => vars[key] ?? m) : s;
  };

  test(`file manager core flows (${lang})`, async ({ page }, info) => {
    test.setTimeout(240000);
    const errors = watchErrors(page);
    await boot(page, lang);
    await expect(page.locator('h1')).toHaveText(T('home'));
    await expect(page.locator('.empty h2')).toHaveText(T('emptyHomeTitle'));

    // import
    await page.setInputFiles('#pickFiles', await FILES());
    await expect(page.locator('.row-main[data-id]')).toHaveCount(7);
    await expect(page.locator('#count')).toHaveText(T('items', { n: 7 }));

    // code
    await row(page, 'hello.py').click();
    await expect(page.locator('.viewer .code .ln')).toHaveCount(3);
    await expect(page.locator('.viewer .tok-def')).toHaveText('def');
    await closeViewer(page);

    // markdown: preview, then edit with undo and save
    await row(page, 'notes.md').click();
    await expect(page.locator('.viewer .md h1')).toHaveText('Shopping list');
    await expect(page.locator('.viewer .md li.task input:checked')).toHaveCount(1);
    await page.locator('#editBtn').click();
    const ed = page.locator('.viewer textarea.editor');
    await expect(ed).toBeFocused();
    await ed.press('End');
    await ed.pressSequentially('\nEggs too', { delay: 5 });
    await page.waitForTimeout(600);
    await page.locator('#undoBtn').click();
    await expect(ed).not.toHaveValue(/Eggs too/);
    await page.locator('#redoBtn').click();
    await expect(ed).toHaveValue(/Eggs too/);
    await page.locator('#saveBtn').click();
    await expect(page.locator('.toast:not(.out)')).toContainText(T('saved'));
    await page.locator('#doneBtn').click();
    await expect(page.locator('.viewer .md')).toContainText('Eggs too');
    await closeViewer(page);
    await row(page, 'notes.md').click();
    await expect(page.locator('.viewer .md')).toContainText('Eggs too');
    await closeViewer(page);

    // csv table
    await row(page, 'table.csv').click();
    await expect(page.locator('.viewer table.csv tbody tr')).toHaveCount(2);
    await expect(page.locator('.viewer table.csv thead th').nth(1)).toHaveText('city');
    await closeViewer(page);

    // image
    await row(page, 'photo.png').click();
    await expect.poll(() => page.locator('.viewer .imgstage img').evaluate((i) => i.naturalWidth)).toBe(64);
    await closeViewer(page);

    // audio
    await row(page, 'tone.wav').click();
    await expect.poll(() => page.locator('.viewer audio').evaluate((a) => a.readyState)).toBeGreaterThan(0);
    await closeViewer(page);

    // pdf: renders, search finds page 2, page is remembered
    await row(page, 'doc.pdf').click();
    await expect(page.locator('.viewer .pdf-page canvas').first()).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.viewer .vtools .pg').first()).toHaveText('1 / 2');
    await page.locator('.viewer .vtools .ibtn', { has: page.locator('use[href="#i-search"]') }).click();
    await page.locator('.pdf-search input').fill('marker');
    await expect(page.locator('.pdf-search .pg')).toHaveText('1/1', { timeout: 15000 });
    await expect(page.locator('.viewer .vtools .pg').first()).toHaveText('2 / 2', { timeout: 10000 });
    await expect(page.locator('.pdf-page[data-page="2"] .hl')).toHaveCount(1, { timeout: 10000 });
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await closeViewer(page);
    await row(page, 'doc.pdf').click();
    await expect(page.locator('.toast:not(.out)')).toContainText(T('resumedPage', { n: 2 }), { timeout: 15000 });
    await closeViewer(page);

    // zip: list and extract
    await row(page, 'bundle.zip').click();
    await expect(page.locator('.viewer .zip-list .row')).toHaveCount(2);
    await page.locator('#extractBtn').click();
    await expect(page.locator('h1')).toHaveText('bundle');
    await expect(row(page, 'two.txt')).toBeVisible();
    await expect(row(page, 'inside')).toBeVisible();
    await page.locator('#backBtn').click();
    await expect(page.locator('h1')).toHaveText(T('home'));

    // new folder and move
    await addMenu(page, T('newFolder'));
    await page.locator('.sheet:not(.out) input.field').fill('Docs');
    await page.locator('.sheet:not(.out) .btn.pri').click();
    await expect(row(page, 'Docs')).toBeVisible();
    await itemAction(page, 'hello.py', T('moveEllipsis'));
    await page.locator('.sheet:not(.out) .opt', { hasText: 'Docs' }).click();
    await page.locator('.sheet:not(.out) .btn.pri').click();
    await expect(row(page, 'hello.py')).toHaveCount(0);
    await row(page, 'Docs').click();
    await expect(page.locator('h1')).toHaveText('Docs');
    await expect(row(page, 'hello.py')).toBeVisible();
    await page.locator('#crumbs .crumb').first().click();

    // name collision keeps both
    await page.setInputFiles('#pickFiles', [{ name: 'table.csv', mimeType: 'text/csv', buffer: Buffer.from('x;y\n1;2\n') }]);
    await expect(row(page, 'table 2.csv')).toBeVisible();

    // search by content and by name
    await page.locator('#search').fill('secret answer');
    await expect(page.locator('.row-main', { hasText: 'hello.py' }).locator('.snippet mark')).toHaveText('secret answer');
    await page.locator('#search').fill('photo');
    await expect(page.locator('.row-main[data-id]')).toHaveCount(1);
    await page.locator('#searchClear').click();

    // trash and restore
    await itemAction(page, 'photo.png', T('delete'));
    await expect(row(page, 'photo.png')).toHaveCount(0);
    await section(page, 'trash');
    await expect(row(page, 'photo.png')).toBeVisible();
    await itemAction(page, 'photo.png', T('restore'));
    await expect(row(page, 'photo.png')).toHaveCount(0);
    await section(page, 'files');
    await expect(row(page, 'photo.png')).toBeVisible();

    // favourite shows in Favourites
    await itemAction(page, 'notes.md', T('fav'));
    await section(page, 'favs');
    await expect(row(page, 'notes.md')).toBeVisible();
    await section(page, 'files');

    // export a folder as zip
    const dl = page.waitForEvent('download');
    await itemAction(page, 'Docs', T('downloadZip'));
    const zipPath = await (await dl).path();
    const entries = await readZip(new Blob([readFileSync(zipPath)]));
    expect(entries.map((e) => e.path)).toEqual(['Docs/hello.py']);
    expect(await (await entries[0].read()).text()).toContain('secret answer');

    // full backup, wipe everything, restore it
    const dl2 = page.waitForEvent('download');
    await page.locator('#moreBtn').click();
    await page.locator('.menu .mi', { hasText: T('backupNow') }).click();
    const backupPath = await (await dl2).path();
    await page.locator('#moreBtn').click();
    await page.locator('.menu .mi', { hasText: T('selectAll') }).click();
    await page.locator('#selbar .ibtn.danger').click();
    await expect(page.locator('.row-main[data-id]')).toHaveCount(0);
    await section(page, 'trash');
    await page.locator('.banner .btn.danger').click();
    await page.locator('.sheet:not(.out) .btn.pri').click();
    await expect(page.locator('.empty h2')).toHaveText(T('emptyTrashTitle'));
    await section(page, 'files');
    await page.setInputFiles('#pickRestore', backupPath);
    await page.locator('.sheet:not(.out) .btn.pri').click();
    await expect(page.locator('.toast:not(.out)')).toContainText(T('restoredN', { n: 10 }));
    await expect(page.locator('.row-main[data-id]')).toHaveCount(9);
    await expect(row(page, 'notes.md').locator('.fav-dot')).toHaveCount(1);
    await row(page, 'notes.md').click();
    await expect(page.locator('.viewer .md')).toContainText('Eggs too');
    await closeViewer(page);

    // screenshot for review
    await page.screenshot({ path: test.info().outputPath(`fm-${lang}-${info.project.name}.png`) });
    expect(errors).toEqual([]);
  });
}

test('untrusted HTML, SVG and Markdown cannot run scripts', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page, 'en');
  const evil = '<script>parent.__pwned = 1</script><img src=x onerror="parent.__pwned = 2"><p id="ok">hello html</p>';
  await page.setInputFiles('#pickFiles', [
    { name: 'evil.html', mimeType: 'text/html', buffer: Buffer.from(evil) },
    { name: 'evil.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" onload="parent.__pwned=3"><script>parent.__pwned=4</script><rect width="20" height="20" fill="red"/></svg>') },
    { name: 'evil.md', mimeType: 'text/markdown', buffer: Buffer.from('# T\n\n<script>window.__pwned=5</script>\n\n<img src=x onerror="window.__pwned=6">\n\n[x](javascript:window.__pwned=7)') },
  ]);
  await row(page, 'evil.html').click();
  await page.locator('.viewer .seg button', { hasText: 'Preview' }).click();
  const frame = page.locator('.viewer iframe.html-frame');
  await expect(frame).toHaveAttribute('sandbox', '');
  await expect(page.frameLocator('.viewer iframe.html-frame').locator('#ok')).toHaveText('hello html');
  await closeViewer(page);
  await row(page, 'evil.svg').click();
  await expect.poll(() => page.locator('.viewer .imgstage img').evaluate((i) => i.naturalWidth)).toBe(20);
  await closeViewer(page);
  await row(page, 'evil.md').click();
  await expect(page.locator('.viewer .md')).toContainText('<script>');
  await expect(page.locator('.viewer .md script, .viewer .md img, .viewer .md a[href^="javascript"]')).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(errors.filter((e) => !/Content Security Policy|sandboxed|Blocked script/i.test(e))).toEqual([]);
});

test('migrates files saved by version 0.1.0 and keeps the old copy until asked', async ({ playwright, browserName, baseURL }, info) => {
  test.setTimeout(90000);
  // A persistent profile: WebKit test sessions are otherwise ephemeral, and
  // ephemeral sessions have no OPFS, which 0.1.0 relied on.
  const context = await playwright[browserName].launchPersistentContext(info.outputPath('profile'), { baseURL });
  const page = context.pages()[0] || await context.newPage();
  const legacyHtml = readFileSync(join(HERE, 'fixtures', 'file-manager-0.1.0.html.txt'), 'utf8');
  await page.route('**/projects/file-manager/legacy-0.1.0.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: legacyHtml }));
  await page.route(/cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/, (r) => r.abort());
  await page.goto(APP + 'legacy-0.1.0.html');
  await page.waitForFunction(() => window.__fm && window.__fm.navigate);
  // Another app on the same origin keeps its own OPFS folder: it must survive.
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const d = await root.getDirectoryHandle('other-app', { create: true });
    const w = await (await d.getFileHandle('model.bin', { create: true })).createWritable();
    await w.write('keep me'); await w.close();
  });
  // Seed through the old interface: a folder, a file inside it and one at the top.
  await page.setInputFiles('#fileInput', [{ name: 'top.txt', mimeType: 'text/plain', buffer: Buffer.from('top level text') }]);
  await expect(page.locator('#list .item')).toHaveCount(1);
  await page.locator('[data-act="newfolder"]').click();
  await page.locator('.modal input').fill('Old docs');
  await page.locator('.modal input').press('Enter');
  // 0.1.0 opens the folder it has just made; open it ourselves if it did not.
  const crumb = page.locator('header nav button', { hasText: 'Old docs' });
  if (!(await crumb.count())) await page.locator('#list .item', { hasText: 'Old docs' }).click();
  await expect(crumb).toBeVisible();
  await page.setInputFiles('#fileInput', [{ name: 'inner.md', mimeType: 'text/markdown', buffer: Buffer.from('# Inner note') }]);
  await expect(page.locator('#list .item')).toHaveCount(1);
  // One file that 0.1.0 had to keep in its IndexedDB fallback.
  await page.evaluate(async () => {
    const t = JSON.parse(localStorage.getItem('fm_tree_v3'));
    t.children['fallback.txt'] = { type: 'file', size: 11, mtime: Date.now() };
    localStorage.setItem('fm_tree_v3', JSON.stringify(t));
    await new Promise((res, rej) => {
      const r = indexedDB.open('fm_store', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => { const tx = r.result.transaction('files', 'readwrite'); tx.objectStore('files').put(new Blob(['from idb ok']), 'f:fallback.txt'); tx.oncomplete = () => { r.result.close(); res(); }; tx.onerror = rej; };
      r.onerror = rej;
    });
  });
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  const errors = watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('pf.fileManager.settings', JSON.stringify({ lang: 'en', backupAt: Date.now() })));
  await page.goto(APP);
  await page.waitForFunction(() => window.__fm && window.__fm.ready);
  await expect(page.locator('.sheet:not(.out) h2')).toHaveText(STRINGS.en.migratedTitle);
  await expect(page.locator('.sheet:not(.out)')).toContainText('3 files');
  await page.locator('.sheet:not(.out) .btn.pri').click();
  await expect(row(page, 'Old docs')).toBeVisible();
  await expect(row(page, 'top.txt')).toBeVisible();
  await row(page, 'fallback.txt').click();
  await expect(page.locator('.viewer .code')).toContainText('from idb ok');
  await closeViewer(page);
  await row(page, 'Old docs').click();
  await row(page, 'inner.md').click();
  await expect(page.locator('.viewer .md h1')).toHaveText('Inner note');
  await closeViewer(page);

  // A reload does not migrate twice.
  await page.reload();
  await page.waitForFunction(() => window.__fm && window.__fm.ready);
  await expect(page.locator('.sheet')).toHaveCount(0);
  expect(await page.evaluate(() => window.__fm.fs.allNodes().length)).toBe(4);

  // Old data is still there until the user removes it.
  const before = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const f = await (await root.getFileHandle('top.txt')).getFile();
    return { tree: !!localStorage.getItem('fm_tree_v3'), opfs: await f.text() };
  });
  expect(before).toEqual({ tree: true, opfs: 'top level text' });
  await page.locator('#moreBtn').click();
  await page.locator('.menu .mi', { hasText: STRINGS.en.settings }).click();
  await page.locator('.sheet:not(.out) .btn.danger', { hasText: STRINGS.en.legacyRemove }).click();
  await page.locator('.sheet:not(.out) .btn.pri.danger').click();
  await expect(page.locator('.toast:not(.out)')).toContainText(STRINGS.en.legacyRemoved);
  const after = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const names = [];
    for await (const k of root.keys()) names.push(k);
    const other = await (await (await root.getDirectoryHandle('other-app')).getFileHandle('model.bin')).getFile();
    return { tree: !!localStorage.getItem('fm_tree_v3'), names: names.sort(), other: await other.text() };
  });
  expect(after).toEqual({ tree: false, names: ['other-app'], other: 'keep me' });
  // New copies are unaffected.
  if (!(await row(page, 'inner.md').count())) await row(page, 'Old docs').click();
  await row(page, 'inner.md').click();
  await expect(page.locator('.viewer .md h1')).toHaveText('Inner note');
  expect(errors).toEqual([]);
  await context.close();
});

test('opens offline after the first visit, PDFs included', async ({ page, context }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await boot(page, 'it');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => window.__fm && window.__fm.ready && navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__fm && window.__fm.ready);
  await expect(page.locator('h1')).toHaveText('Home');
  await page.setInputFiles('#pickFiles', [{ name: 'offline.pdf', mimeType: 'application/pdf', buffer: pdf(['Offline page']) }]);
  await row(page, 'offline.pdf').click();
  await expect(page.locator('.viewer .pdf-page canvas').first()).toBeVisible({ timeout: 20000 });
  await context.setOffline(false);
  expect(errors).toEqual([]);
});

test('an imported file keeps its contents after the original is deleted', async ({ page }, info) => {
  const errors = watchErrors(page);
  await boot(page, 'en');
  const src = info.outputPath('original-note.txt');
  writeFileSync(src, 'kept after the original is gone');
  await page.setInputFiles('#pickFiles', src);
  await expect(row(page, 'original-note.txt')).toBeVisible();
  rmSync(src);
  await page.reload();
  await page.waitForFunction(() => window.__fm && window.__fm.ready);
  await row(page, 'original-note.txt').click();
  await expect(page.locator('.viewer .vbody')).toContainText('kept after the original is gone');
  expect(errors).toEqual([]);
});

test('imports a file larger than one IndexedDB value (over 133 MB in Chromium)', async ({ playwright, browserName, baseURL }, info) => {
  test.setTimeout(180000);
  // A persistent profile, as on a real device (private sessions have tighter limits).
  const context = await playwright[browserName].launchPersistentContext(info.outputPath('profile'), { baseURL });
  const page = context.pages()[0] || await context.newPage();
  const errors = watchErrors(page);
  await boot(page, 'en');
  const src = info.outputPath('large.bin');
  const big = Buffer.alloc(150 << 20, 7); big[big.length - 1] = 9;
  writeFileSync(src, big);
  await page.setInputFiles('#pickFiles', src);
  await expect(row(page, 'large.bin')).toBeVisible({ timeout: 120000 });
  rmSync(src);
  await page.reload();
  await page.waitForFunction(() => window.__fm && window.__fm.ready);
  const r = await page.evaluate(async () => {
    const n = window.__fm.fs.children('root').find((x) => x.name === 'large.bin');
    const back = await window.__fm.fs.readBlob(n.id);
    return { size: back.size, last: new Uint8Array(await back.slice(-1).arrayBuffer())[0] };
  });
  expect(r).toEqual({ size: 150 << 20, last: 9 });
  expect(errors).toEqual([]);
  await context.close();
});
