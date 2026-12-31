import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const APP = '/projects/python/';

// Pyodide boots in a worker and package installs hit the CDN: keep runtime
// cases generous but serial so they do not starve each other.
test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    errors.push(message.text());
  });
  return errors;
}

async function waitReady(page) {
  await page.waitForFunction(() => {
    const s = window.__pyLab && window.__pyLab.getState();
    return s && s.phase === 'ready' && s.busy === false;
  }, null, { timeout: 90000 });
}

function state(page) {
  return page.evaluate(() => window.__pyLab.getState());
}

function isMobile(page) {
  return page.viewportSize().width <= 1199;
}

async function openMemory(page, tab = 'files') {
  if (isMobile(page)) {
    const open = await page.evaluate(() => window.__pyLab.getState().memoryOpen);
    if (!open) await page.locator('#btn-memory').click();
    await expect(page.locator('#memory-panel')).toHaveClass(/is-open/);
  }
  await page.locator(`[data-memory-tab="${tab}"]`).click();
}

async function closeMemory(page) {
  const open = await page.evaluate(() => window.__pyLab.getState().memoryOpen);
  if (open) await page.locator('#btn-close-memory').click();
}

async function showEditor(page) {
  if (page.viewportSize().width <= 820) {
    await page.locator('.py-mobile-tab[data-mobile-view="editor"]').click();
  }
}

async function showConsole(page) {
  if (page.viewportSize().width <= 820) {
    await page.locator('.py-mobile-tab[data-mobile-view="console"]').click();
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    } catch (error) { /* ignore */ }
  });
});

test('Liquid Glass shell, Memory files/snippets, legacy migration, export and import', async ({ page }) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    try {
      localStorage.setItem('py_hist', JSON.stringify(['print("legacy")']));
      localStorage.setItem('pkgs_user', JSON.stringify(['cowsay']));
    } catch (error) { /* ignore */ }
  });
  await page.goto(APP);

  // Shared shell renders the project bar; the page owns the single h1.
  await expect(page.locator('.pf-shell__title')).toHaveText('Python Lab');
  await expect(page.locator('h1')).toHaveText('Write Python, keep what you learn.');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('.py-panel')).toHaveCount(3);

  // Liquid Glass surfaces are translucently blurred (with an opaque fallback).
  const glass = await page.locator('.py-editor').evaluate((el) => {
    const cs = getComputedStyle(el);
    return { blur: cs.backdropFilter || cs.webkitBackdropFilter, radius: parseFloat(cs.borderRadius) };
  });
  expect(glass.blur).not.toBe('none');
  expect(glass.radius).toBeGreaterThanOrEqual(18);

  // Files seeded and legacy keys migrated.
  await expect(page.locator('#file-list li')).toHaveCount(1);
  await expect(page.locator('#file-list')).toContainText('main.py');
  const migrated = await state(page);
  expect(migrated.files.map((f) => f.path)).toContain('main.py');
  expect(migrated.snippets.length).toBeGreaterThanOrEqual(4);
  expect(migrated.history).toContain('print("legacy")');
  expect(migrated.packages).toContain('cowsay');
  expect(migrated.lang).toBe('en');

  // Primary touch targets are comfortable on mobile; desktop controls stay compact.
  const targets = await page.evaluate(() => {
    const sels = ['#btn-packages', '#btn-memory', '.py-mobile-tab', '#btn-run'];
    const out = [];
    for (const sel of sels) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) out.push({ sel, id: el.id || el.textContent.trim(), h: Math.round(r.height) });
      }
    }
    return out;
  });
  const minHeight = page.viewportSize().width <= 820 ? 44 : 34;
  for (const target of targets) {
    expect(target.h, `${target.sel} ${target.id}`).toBeGreaterThanOrEqual(minHeight);
  }

  // Create a file, edit it and let autosave persist it.
  await openMemory(page, 'files');
  await page.locator('#btn-new-file').click();
  await page.locator('#input-field').fill('notes.txt');
  await page.locator('#input-confirm').click();
  await expect(page.locator('#file-name-label')).toHaveText('notes.txt');
  await showEditor(page);
  const note = 'print("nota salvata")\n';
  await page.locator('#editor').fill(note);
  await expect(page.locator('#save-state')).toHaveAttribute('data-state', 'saved', { timeout: 6000 });
  let s = await state(page);
  expect(s.files.map((f) => f.path)).toEqual(['main.py', 'notes.txt']);
  expect(s.selectedFile).toBe('notes.txt');

  // Save the editor buffer as a Memory snippet, then open it.
  await openMemory(page, 'snippets');
  await page.locator('#btn-save-snippet').click();
  await page.locator('#input-field').fill('Nota importante');
  await page.locator('#input-second').fill('Appunti di prova');
  await page.locator('#input-confirm').click();
  await expect(page.locator('#snippet-list')).toContainText('Nota importante');
  await page.locator('#snippet-list li').first().getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('#file-name-label')).toHaveText('Nota importante');
  await expect(page.locator('#editor')).toHaveValue(note);
  s = await state(page);
  expect(s.editorMode).toBe('snippet');

  // Export the whole memory and check the portable JSON schema.
  await openMemory(page, 'files');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#btn-export').click()
  ]);
  const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(exported.schema).toBe('pylab.memory.v1');
  expect(exported.files.map((f) => f.path)).toEqual(['main.py', 'notes.txt']);
  expect(exported.history).toContain('print("legacy")');
  expect(exported.packages).toContain('cowsay');
  expect(exported.snippets.some((sn) => sn.title === 'Nota importante')).toBe(true);
  expect(exported.settings.selectedFile).toBe('notes.txt');

  // Import a modified payload: it replaces memory after confirmation.
  exported.files.push({ path: 'imported.py', encoding: 'utf8', data: 'print("imported")\n', updatedAt: Date.now() });
  exported.snippets.push({ id: 'imported-snippet', title: 'Imported memory', note: '', code: 'print("imported")', createdAt: Date.now(), updatedAt: Date.now() });
  exported.settings.selectedFile = 'imported.py';
  await page.locator('#memory-import-input').setInputFiles({
    name: 'python-lab-memory.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported))
  });
  await page.locator('[data-dialog-confirm]').click();
  await expect.poll(async () => (await state(page)).files.map((f) => f.path)).toContain('imported.py');
  await expect(page.locator('#file-name-label')).toHaveText('imported.py');
  await expect(page.locator('#editor')).toHaveValue('print("imported")\n');
  s = await state(page);
  expect(s.snippets.some((sn) => sn.title === 'Imported memory')).toBe(true);
  expect(s.packages).toContain('cowsay');

  // Reload: IndexedDB keeps everything.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#file-list')).toContainText('imported.py');
  await expect(page.locator('#file-name-label')).toHaveText('imported.py');
  s = await state(page);
  expect(s.snippets.some((sn) => sn.title === 'Imported memory')).toBe(true);
  expect(s.history).toContain('print("legacy")');
  await expect(page.locator('h1')).toHaveText('Write Python, keep what you learn.');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('real Pyodide: editor, console, persistent files, package restore after reload', async ({ page }) => {
  test.setTimeout(180000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);
  await expect(page.locator('#runtime-status')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#runtime-text')).toContainText('Python 3.');

  // Run from the editor: stdout streams, a file is created and persisted.
  const script = 'from pathlib import Path\nPath("hello.txt").write_text("ciao memoria")\nprint("editor-ok")\n';
  await showEditor(page);
  await page.locator('#editor').fill(script);
  await expect(page.locator('#save-state')).toHaveAttribute('data-state', 'saved', { timeout: 6000 });
  await page.locator('#btn-run').click();
  await expect(page.locator('#terminal')).toContainText('editor-ok', { timeout: 20000 });
  await page.waitForFunction(() => !window.__pyLab.getState().busy, null, { timeout: 15000 });
  let s = await state(page);
  expect(s.files.map((f) => f.path)).toEqual(['hello.txt', 'main.py']);
  expect(await page.locator('#file-list')).toContainText('hello.txt');

  // Console REPL result and history.
  await showConsole(page);
  await page.locator('#cmd-input').fill('print(21 * 2)');
  await page.locator('#cmd-input').press('Enter');
  await expect(page.locator('#terminal')).toContainText('42', { timeout: 15000 });
  await page.waitForFunction(() => !window.__pyLab.getState().busy, null, { timeout: 15000 });
  s = await state(page);
  expect(s.history).toContain('print(21 * 2)');

  // pip install, package remembered.
  await showConsole(page);
  await page.locator('#cmd-input').fill('pip install cowsay');
  await page.locator('#cmd-input').press('Enter');
  await expect(page.locator('#terminal')).toContainText('Successfully installed', { timeout: 60000 });
  await page.waitForFunction(() => !window.__pyLab.getState().busy, null, { timeout: 20000 });
  s = await state(page);
  expect(s.packages).toContain('cowsay');
  const installedAfterInstall = s.installedCount;

  // Reload: files and history survive, package is offered for restore.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await expect(page.locator('#restore-banner')).toBeVisible();
  await expect(page.locator('#restore-text')).toContainText('cowsay');
  s = await state(page);
  expect(s.files.map((f) => f.path)).toEqual(['hello.txt', 'main.py']);
  expect(s.history).toContain('print(21 * 2)');
  expect(s.restorePending).toBe(true);
  expect(await page.locator('#editor').inputValue()).toBe(script);

  const baseInstalled = s.installedCount;
  await page.locator('#btn-restore').click();
  await page.waitForFunction((base) => {
    const now = window.__pyLab.getState();
    return now.busy === false && now.installedCount > base && now.restorePending === false;
  }, baseInstalled, { timeout: 60000 });
  s = await state(page);
  expect(s.installedCount).toBeGreaterThanOrEqual(installedAfterInstall);
  await expect(page.locator('#restore-banner')).toBeHidden();

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Stop interrupts an infinite loop and restarts Python with Memory intact', async ({ page }) => {
  test.setTimeout(150000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);
  await showConsole(page);
  await page.locator('#cmd-input').fill('while True: pass');
  await page.locator('#cmd-input').press('Enter');
  await page.waitForFunction(() => window.__pyLab.getState().busy === true, null, { timeout: 10000 });
  await expect(page.locator('.js-stop:visible').first()).toBeVisible();
  await expect(page.locator('#btn-run')).toBeHidden();
  await expect(page.locator('#editor')).toHaveAttribute('readonly', '');

  await page.locator('.js-stop:visible').first().click();
  await expect(page.locator('#terminal')).toContainText('Execution stopped', { timeout: 10000 });
  await expect(page.locator('#terminal')).toContainText('Restarting the runtime', { timeout: 10000 });
  await waitReady(page);
  await showEditor(page);
  await expect(page.locator('#btn-run')).toBeVisible();
  const s = await state(page);
  expect(s.files.map((f) => f.path)).toContain('main.py');
  expect(s.snippets.length).toBeGreaterThanOrEqual(4);

  // The restarted runtime still runs Python and sees Memory files.
  await showConsole(page);
  await page.locator('#cmd-input').fill('print("alive")');
  await page.locator('#cmd-input').press('Enter');
  await expect(page.locator('#terminal')).toContainText('alive', { timeout: 15000 });
  await page.waitForFunction(() => !window.__pyLab.getState().busy, null, { timeout: 15000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('second boot and Python work offline through the caches', async ({ page, context }) => {
  test.setTimeout(180000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
  // Reload once under SW control so runtime requests populate the runtime cache.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await page.waitForTimeout(1200);
  const cacheNames = await page.evaluate(async () => {
    const names = await caches.keys();
    const out = {};
    for (const name of names) {
      const cache = await caches.open(name);
      out[name] = (await cache.keys()).length;
    }
    return out;
  });
  expect(Object.keys(cacheNames).some((name) => name.endsWith('--runtime'))).toBe(true);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await showConsole(page);
  await page.locator('#cmd-input').fill('print("offline-ok")');
  await page.locator('#cmd-input').press('Enter');
  await expect(page.locator('#terminal')).toContainText('offline-ok', { timeout: 20000 });
  await page.waitForFunction(() => !window.__pyLab.getState().busy, null, { timeout: 15000 });
  expect(errors, errors.join('\n')).toEqual([]);
});
