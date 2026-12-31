import { expect, test } from '@playwright/test';

const APP = '/projects/web-linux/';

const FAKE_V86 = `
window.__v86Calls = { configs: [], serialSent: [], scancodes: [], keys: [], texts: [], destroyed: 0, restarted: 0 };
class FakeV86 {
  constructor(config) {
    this.config = config;
    this.listeners = {};
    this.serialMode = config.disable_keyboard === true;
    window.__v86Calls.configs.push(config);
    window.__fakeEmulator = this;
    setTimeout(() => {
      this.emit('emulator-ready');
      this.emit('emulator-started');
      if (this.serialMode) this.emitSerial('~% ');
      else this.emit('screen-put-char', [0, 0, 65]);
    }, 30);
  }
  add_listener(event, fn) { (this.listeners[event] ||= []).push(fn); }
  emit(event, arg) { (this.listeners[event] || []).slice().forEach((fn) => fn(arg)); }
  emitSerial(text) { for (const ch of text) this.emit('serial0-output-byte', ch.charCodeAt(0)); }
  serial0_send(data) { window.__v86Calls.serialSent.push(data); }
  keyboard_send_text(text) { window.__v86Calls.texts.push(text); }
  keyboard_send_keys(codes) { window.__v86Calls.keys.push(codes); }
  keyboard_send_scancodes(codes) { window.__v86Calls.scancodes.push(codes); }
  stop() {}
  async destroy() { window.__v86Calls.destroyed += 1; window.__fakeEmulator = null; }
  restart() {
    window.__v86Calls.restarted += 1;
    setTimeout(() => {
      this.emit('emulator-ready');
      this.emit('emulator-started');
      if (this.serialMode) this.emitSerial('~% ');
    }, 20);
  }
}
window.V86 = FakeV86;
`;

test.describe.configure({ mode: 'serial' });
test.use({ serviceWorkers: 'block' });

async function openApp(page, options = {}) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pf.lang', 'en'); } catch (err) { /* ignore */ }
  });
  if (options.stub !== false) {
    await page.route('**/vendor/v86/libv86.js', (route) => route.fulfill({
      status: 200,
      contentType: 'text/javascript',
      body: FAKE_V86
    }));
  }
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__webLinux);
}

function isMobile(testInfo) {
  return testInfo.project.name.includes('mobile');
}

async function setRange(page, value) {
  await page.locator('#ramRange').evaluate((node, v) => {
    node.value = String(v);
    node.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

test('boot manager liquid glass, profiles, options, theme and language sync', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);

  await expect(page.locator('.pf-shell__title')).toHaveText('WebLinux');
  await expect(page.locator('h1')).toHaveText('WebLinux');
  await expect(page.locator('#bootTitle')).toHaveText('Choose your kernel');
  const cards = page.locator('#profileGrid .wl-kernel');
  await expect(cards).toHaveCount(5);
  await expect(cards.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(cards.nth(0)).toContainText('Linux 6.8');
  await expect(cards.nth(0)).toContainText('Recommended');
  await expect(cards.nth(0)).toContainText('9.6 MB');
  await expect(cards.nth(1)).toContainText('Linux 4');
  await expect(cards.nth(2)).toContainText('KolibriOS');
  await expect(cards.nth(3)).toContainText('FreeDOS 7.22');
  await expect(cards.nth(4)).toContainText('Custom / Heavy');
  await expect(page.locator('#bootBtnLabel')).toHaveText('Boot Linux 6.8');
  await expect(page.locator('#ramValue')).toHaveText('256 MB');
  await expect(page.locator('#ramHint')).toHaveText('Allowed range 128–512 MB');
  await expect(page.locator('#networkToggle')).toBeEnabled();
  await expect(page.locator('#networkToggle')).not.toBeChecked();
  await expect(page.locator('#customFields')).toBeHidden();
  await expect(page.locator('#selectedSummary')).toContainText('lua 5.4');
  await expect(page.locator('.wl-hero .wl-eyebrow')).toHaveText('Boot manager');
  const backdrop = await page.locator('.wl-hero').evaluate((node) => {
    const style = getComputedStyle(node);
    return style.backdropFilter || style.webkitBackdropFilter || '';
  });
  expect(backdrop).toContain('blur');
  await expect(page.locator('#runView')).toBeHidden();
  await expect(page.locator('#softkeys')).toBeHidden();

  // Selecting another profile clamps memory and disables unavailable options.
  await cards.nth(3).click();
  await expect(cards.nth(3)).toHaveAttribute('aria-checked', 'true');
  await expect(cards.nth(0)).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#bootBtnLabel')).toHaveText('Boot FreeDOS 7.22');
  await expect(page.locator('#ramValue')).toHaveText('64 MB');
  await expect(page.locator('#ramRange')).toHaveValue('64');
  await expect(page.locator('#networkToggle')).toBeDisabled();
  await expect(page.locator('#customFields')).toBeHidden();

  // Keyboard navigation across radio cards.
  await cards.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(cards.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#bootBtnLabel')).toHaveText('Boot Linux 4');
  await page.keyboard.press('ArrowLeft');
  await expect(cards.nth(0)).toHaveAttribute('aria-checked', 'true');

  // Custom profile requires a source and exposes advanced fields.
  await cards.nth(4).click();
  await expect(page.locator('#customFields')).toBeVisible();
  await expect(page.locator('#profileError')).toBeVisible();
  await expect(page.locator('#profileError')).toHaveText('Choose a file or enter an image URL.');
  await expect(page.locator('#bootBtn')).toBeDisabled();
  await expect(page.locator('#networkToggle')).toBeEnabled();
  await page.locator('#customUrl').fill('https://example.test/linux.iso');
  await expect(page.locator('#profileError')).toBeHidden();
  await expect(page.locator('#bootBtn')).toBeEnabled();
  await page.locator('#customUrl').fill('ftp://example.test/linux.iso');
  await expect(page.locator('#profileError')).toHaveText('Enter a valid http(s) URL.');
  await page.locator('#customUrl').fill('');

  await cards.nth(0).click();
  await expect(page.locator('#customFields')).toBeHidden();
  await expect(page.locator('#bootBtn')).toBeEnabled();

  // Theme via Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(6, 8, 24)');
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(232, 237, 255)');

  // Language via Project Shell updates static and dynamic UI.
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#bootTitle')).toHaveText('Scegli il tuo kernel');
  await expect(cards.nth(0)).toContainText('Consigliato');
  await expect(cards.nth(4)).toContainText('Personalizzato / Pesante');
  await expect(page.locator('#bootBtnLabel')).toHaveText('Avvia Linux 6.8');
  await expect(page.locator('#ramHint')).toHaveText('Intervallo consentito 128–512 MB');
  await expect(page.locator('#networkToggle')).not.toBeChecked();
  await page.locator('#profileGrid [data-profile="freedos"]').click();
  await expect(page.locator('#bootBtnLabel')).toHaveText('Avvia FreeDOS 7.22');
  await page.keyboard.press('Escape');

  // Accessibility and layout bounds.
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /projects\/web-linux\/$/);
  await expect(page.locator('.pf-skip')).toHaveCount(1);
  expect(await page.evaluate(() => getComputedStyle(document.body).userSelect)).not.toBe('none');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  const sizes = await page.evaluate(() => {
    const rect = (node) => ({ width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height });
    return {
      cards: [...document.querySelectorAll('.wl-kernel')].map(rect),
      boot: rect(document.getElementById('bootBtn')),
      switchHeight: document.querySelector('.wl-switch').getBoundingClientRect().height,
      inputs: ['ramRange', 'customUrl', 'customDevice', 'customDisplay', 'customCmdline']
        .map((id) => document.getElementById(id).getBoundingClientRect().height)
    };
  });
  for (const card of sizes.cards) expect(card.height).toBeGreaterThanOrEqual(44);
  expect(sizes.boot.height).toBeGreaterThanOrEqual(44);
  expect(sizes.switchHeight).toBeGreaterThanOrEqual(44);
  expect(sizes.inputs.every((h) => h >= 44 || h === 0)).toBe(true);
  if (isMobile(testInfo)) {
    await page.locator('#profileGrid [data-profile="custom"]').click();
    const fontSizes = await page.evaluate(() => ['customUrl', 'customDevice', 'customDisplay', 'customCmdline'].map((id) => Number.parseFloat(
      getComputedStyle(document.getElementById(id)).fontSize
    )));
    for (const size of fontSizes) expect(size).toBeGreaterThanOrEqual(16);
  }
  expect(errors).toEqual([]);
});

test('boot real profiles with mocked v86: loader, serial terminal, soft keys, display, info, restart, change kernel', async ({ page }) => {
  await openApp(page);
  // Slow the local image slightly to observe the glass loader.
  let slow = true;
  await page.route('**/images/buildroot6.bin', async (route) => {
    if (slow) await new Promise((resolve) => setTimeout(resolve, 220));
    await route.continue();
  });

  await page.locator('#bootBtn').click();
  await expect(page.locator('#loader')).toBeVisible();
  await expect(page.locator('#loaderTitle')).toHaveText('Preparing Linux 6.8');
  await expect(page.locator('#loaderStage')).toHaveText(/Fetching image|Verifying integrity|Loading v86 engine|Booting kernel/);
  await expect(page.locator('#runView')).toBeVisible({ timeout: 12000 });
  await expect(page.locator('#loader')).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'run');
  await expect(page.locator('#softkeys')).toBeVisible();
  await expect(page.locator('#vmBadge')).toBeVisible();
  await expect(page.locator('#vmLabel')).toHaveText('Online');
  await expect(page.locator('#vmBadge')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#terminal')).toContainText('~%');

  const config = await page.evaluate(() => {
    const raw = window.__v86Calls.configs[0];
    return {
      keys: Object.keys(raw),
      memory: raw.memory_size,
      vgaMemory: raw.vga_memory_size,
      wasm: raw.wasm_path,
      bios: raw.bios && raw.bios.url,
      vgaBios: raw.vga_bios && raw.vga_bios.url,
      cmdline: raw.cmdline,
      filesystem: raw.filesystem,
      disableKeyboard: raw.disable_keyboard,
      network: raw.network_relay_url || null,
      bufferLength: raw.bzimage && raw.bzimage.buffer ? raw.bzimage.buffer.byteLength : 0,
      bufferIsArrayBuffer: raw.bzimage && raw.bzimage.buffer instanceof ArrayBuffer
    };
  });
  expect(config.bufferIsArrayBuffer).toBe(true);
  expect(config.bufferLength).toBe(10068480);
  expect(config.memory).toBe(256 * 1024 * 1024);
  expect(config.vgaMemory).toBe(8 * 1024 * 1024);
  expect(config.wasm).toBe('./vendor/v86/v86.wasm');
  expect(config.bios).toBe('./vendor/v86/seabios.bin');
  expect(config.vgaBios).toBe('./vendor/v86/vgabios.bin');
  expect(config.cmdline).toContain('tsc=reliable');
  expect(config.filesystem).toEqual({});
  expect(config.disableKeyboard).toBe(true);
  expect(config.network).toBeNull();

  // Soft keys and Ctrl lock through xterm input.
  await page.locator('#softkeys .wl-key').filter({ hasText: 'Esc' }).click();
  await page.locator('#softkeys .wl-key').filter({ hasText: '|' }).click();
  await page.locator('#softkeys .wl-key').filter({ hasText: 'Ctrl' }).click();
  await expect(page.locator('#softkeys [data-key="ctrl"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.xterm-helper-textarea').focus();
  await page.keyboard.type('c');
  const serialSent = await page.evaluate(() => window.__v86Calls.serialSent.slice());
  expect(serialSent).toContain('\x1b');
  expect(serialSent).toContain('|');
  expect(serialSent).toContain('\x03');
  await expect(page.locator('#softkeys [data-key="ctrl"]')).toHaveAttribute('aria-pressed', 'false');

  // Display switch serial <-> VGA.
  await expect(page.locator('#displayBtn')).toHaveAttribute('aria-label', 'VGA');
  await page.locator('#displayBtn').click();
  await expect(page.locator('#app')).toHaveAttribute('data-display', 'vga');
  await expect(page.locator('#vgaWrap')).toBeVisible();
  await expect(page.locator('#terminalWrap')).toBeHidden();
  await expect(page.locator('#displayBtn')).toHaveAttribute('aria-label', 'Terminal');
  await page.locator('#displayBtn').click();
  await expect(page.locator('#app')).toHaveAttribute('data-display', 'serial');
  await expect(page.locator('#terminalWrap')).toBeVisible();

  // Info modal with focus trap and Esc restore.
  await page.locator('#infoBtn').click();
  await expect(page.locator('#infoModal')).toBeVisible();
  await expect(page.locator('#infoTitle')).toHaveText('Kernel info');
  await expect(page.locator('#infoBody')).toContainText('BusyBox shell + Lua 5.4 scripting');
  await expect(page.locator('#infoBody')).toContainText('lua 5.4');
  await expect(page.locator('#infoClose')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(page.locator('#infoModal')).toBeHidden();
  await expect(page.locator('#infoBtn')).toBeFocused();

  // Restart keeps the runtime and marks the VM ready again.
  await page.locator('#restartBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Restarting virtual machine');
  await expect.poll(() => page.evaluate(() => window.__v86Calls.restarted)).toBe(1);
  await expect(page.locator('#vmLabel')).toHaveText('Online');

  // Change kernel destroys the emulator and returns to the chooser.
  await page.locator('#changeKernelBtn').click();
  await expect(page.locator('#bootView')).toBeVisible();
  await expect(page.locator('#runView')).toBeHidden();
  await expect(page.locator('#softkeys')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__v86Calls.destroyed)).toBe(1);
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.weblinux.prefs')));
  expect(prefs.profileId).toBe('dev');
  expect(prefs.ram).toBe(256);

  // Preferences survive reload.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__webLinux);
  await expect(page.locator('#profileGrid [data-profile="dev"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#ramValue')).toHaveText('256 MB');
});

test('custom profile: validation, file upload, VGA mode, errors, retry and cancel', async ({ page }) => {
  await openApp(page);
  await page.locator('#profileGrid [data-profile="custom"]').click();
  await expect(page.locator('#customFields')).toBeVisible();
  await expect(page.locator('#bootBtn')).toBeDisabled();
  await expect(page.locator('#profileError')).toHaveText('Choose a file or enter an image URL.');

  // Invalid URL then valid URL then file upload (exclusive).
  await page.locator('#customUrl').fill('ftp://example.test/a.iso');
  await expect(page.locator('#profileError')).toHaveText('Enter a valid http(s) URL.');
  await page.locator('#customUrl').fill('https://example.test/heavy.iso');
  await expect(page.locator('#profileError')).toBeHidden();
  await expect(page.locator('#bootBtn')).toBeEnabled();
  await page.locator('#customFileInput').setInputFiles({
    name: 'tiny.iso',
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(2048, 1)
  });
  await expect(page.locator('#customFileName')).toHaveText('File: tiny.iso');
  await expect(page.locator('#customUrl')).toHaveValue('');
  await expect(page.locator('#profileError')).toBeHidden();

  await page.locator('#customDevice').selectOption('hda');
  await page.locator('#customDisplay').selectOption('vga');
  await page.locator('#customCmdline').fill('console=ttyS0');
  await setRange(page, 512);
  await expect(page.locator('#ramValue')).toHaveText('512 MB');
  await expect(page.locator('#bootBtn')).toHaveText('Boot Custom / Heavy');

  await page.locator('#bootBtn').click();
  await expect(page.locator('#runView')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#app')).toHaveAttribute('data-display', 'vga');
  await expect(page.locator('#vgaWrap')).toBeVisible();
  await expect(page.locator('#terminalWrap')).toBeHidden();
  const config = await page.evaluate(() => {
    const raw = window.__v86Calls.configs[0];
    return {
      memory: raw.memory_size,
      bufferLength: raw.hda && raw.hda.buffer ? raw.hda.buffer.byteLength : 0,
      cmdline: raw.cmdline,
      disableKeyboard: raw.disable_keyboard,
      hasCdrom: Boolean(raw.cdrom),
      network: raw.network_relay_url || null
    };
  });
  expect(config.memory).toBe(512 * 1024 * 1024);
  expect(config.bufferLength).toBe(2048);
  expect(config.cmdline).toBe('console=ttyS0');
  expect(config.disableKeyboard).toBe(false);
  expect(config.hasCdrom).toBe(false);
  expect(config.network).toBeNull();

  // VGA soft keys send keyboard text / keycodes to v86.
  await page.locator('#softkeys .wl-key').filter({ hasText: '|' }).click();
  await page.locator('#softkeys .wl-key').filter({ hasText: 'Esc' }).click();
  const sent = await page.evaluate(() => ({
    texts: window.__v86Calls.texts.slice(),
    keys: window.__v86Calls.keys.slice(),
    serial: window.__v86Calls.serialSent.slice()
  }));
  expect(sent.texts).toContain('|');
  expect(sent.keys).toContainEqual([27]);
  expect(sent.serial).toEqual([]);
  await page.locator('#displayBtn').click();
  await expect(page.locator('#terminalWrap')).toBeVisible();
  await expect(page.locator('#displayBtn')).toHaveAttribute('aria-label', 'VGA');

  // Back to chooser, then a failing custom URL shows error + retry succeeds.
  await page.locator('#changeKernelBtn').click();
  await expect(page.locator('#bootView')).toBeVisible();
  await expect(page.locator('#customUrl')).toHaveValue('');
  await page.locator('#customDevice').selectOption('cdrom');
  await page.locator('#customDisplay').selectOption('serial');
  await page.locator('#customUrl').fill('https://example.test/failing.iso');
  await expect(page.locator('#customFileName')).toHaveText('No file selected');
  let fail = true;
  await page.route('**/failing.iso', async (route) => {
    if (fail) {
      await route.fulfill({ status: 500, contentType: 'text/plain', body: 'nope' });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/octet-stream', body: Buffer.alloc(2048, 2) });
  });
  await page.locator('#bootBtn').click();
  await expect(page.locator('#loader')).toBeVisible();
  await expect(page.locator('#loaderError')).toBeVisible();
  await expect(page.locator('#loaderErrorText')).toHaveText('Download failed. Check your connection and try again.');
  await expect(page.locator('#loaderRetry')).toBeVisible();
  await expect(page.locator('#loaderBack')).toBeVisible();
  await expect(page.locator('#loaderCancel')).toBeHidden();
  fail = false;
  await page.locator('#loaderRetry').click();
  await expect(page.locator('#runView')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#app')).toHaveAttribute('data-display', 'serial');
  const secondConfig = await page.evaluate(() => {
    const raw = window.__v86Calls.configs[window.__v86Calls.configs.length - 1];
    return {
      bufferLength: raw.cdrom && raw.cdrom.buffer ? raw.cdrom.buffer.byteLength : 0,
      memory: raw.memory_size,
      network: raw.network_relay_url || null
    };
  });
  expect(secondConfig.bufferLength).toBe(2048);
  expect(secondConfig.memory).toBe(512 * 1024 * 1024);
  await expect(page.locator('#terminal')).toContainText('~%');

  // Cancel during a slow download aborts cleanly.
  await page.locator('#changeKernelBtn').click();
  let slow = true;
  await page.route('**/slow.iso', async (route) => {
    if (slow) await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({ status: 200, contentType: 'application/octet-stream', body: Buffer.alloc(2048, 3) });
  });
  await page.locator('#customUrl').fill('https://example.test/slow.iso');
  await page.locator('#bootBtn').click();
  await expect(page.locator('#loader')).toBeVisible();
  await page.locator('#loaderCancel').click();
  await expect(page.locator('#loader')).toBeHidden();
  await expect(page.locator('#bootView')).toBeVisible();
  await expect(page.locator('#toastMsg')).toHaveText('Boot cancelled.');
  slow = false;
  await page.unroute('**/slow.iso');

  // Integrity failure for a bundled image shows the hash error.
  await page.locator('#profileGrid [data-profile="dev"]').click();
  await page.route('**/images/buildroot6.bin', (route) => route.fulfill({
    status: 200,
    contentType: 'application/octet-stream',
    body: Buffer.alloc(128, 9)
  }));
  await page.locator('#bootBtn').click();
  await expect(page.locator('#loaderError')).toBeVisible();
  await expect(page.locator('#loaderErrorText')).toHaveText('Image integrity check failed.');
  await page.locator('#loaderBack').click();
  await expect(page.locator('#bootView')).toBeVisible();
});

test('real v86 smoke: Linux 6.8 boots to a serial prompt', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'real v86 boot runs on desktop chromium only');
  await openApp(page, { stub: false });
  await page.locator('#bootBtn').click();
  await expect(page.locator('#runView')).toBeVisible({ timeout: 30000 });
  await expect.poll(
    () => page.evaluate(() => window.__webLinux.getVM()?.getDebugState().serialText || ''),
    { timeout: 20000 }
  ).toContain('~%');
  await expect(page.locator('#vmLabel')).toHaveText('Online');
  await page.locator('.xterm-helper-textarea').focus();
  await page.keyboard.type('echo WL_OK');
  await page.keyboard.press('Enter');
  await expect.poll(
    () => page.evaluate(() => window.__webLinux.getVM()?.getDebugState().serialText || ''),
    { timeout: 8000 }
  ).toContain('WL_OK');
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('offline: service worker precaches shell, vendor and bundled images', async ({ page, context }) => {
    await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__webLinux);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      let count = 0;
      for (const key of keys) {
        if (!key.startsWith('web-linux--')) continue;
        const cache = await caches.open(key);
        count = Math.max(count, (await cache.keys()).length);
      }
      return count;
    });
    expect(cached).toBeGreaterThanOrEqual(30);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__webLinux, null, { timeout: 15000 });
    await expect(page.locator('h1')).toHaveText('WebLinux');
    await expect(page.locator('#profileGrid .wl-kernel')).toHaveCount(5);
    const image = await page.evaluate(async () => {
      const res = await fetch('./images/buildroot6.bin');
      const buffer = await res.arrayBuffer();
      return { ok: res.ok, size: buffer.byteLength };
    });
    expect(image.ok).toBe(true);
    expect(image.size).toBe(10068480);
    const vendor = await page.evaluate(async () => {
      const res = await fetch('./vendor/v86/v86.wasm');
      return { ok: res.ok, size: (await res.arrayBuffer()).byteLength };
    });
    expect(vendor.ok).toBe(true);
    expect(vendor.size).toBeGreaterThan(100000);
    await context.setOffline(false);
  });
});
