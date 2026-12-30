import { expect, test } from '@playwright/test';
import fs from 'node:fs';

const PATH = '/projects/audio-editor-pwa/';

test.describe.configure({ mode: 'serial', timeout: 60000 });

function makeWav({ duration = 2, freq = 440, rate = 44100, channels = 2 } = {}) {
  const frames = Math.floor(duration * rate);
  const bytesPerSample = 2;
  const dataSize = frames * channels * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * channels * bytesPerSample, 28);
  buf.writeUInt16LE(channels * bytesPerSample, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    const mod = 0.55 + 0.45 * Math.sin((i / rate) * Math.PI * 2 * 1.5);
    const value = Math.round(Math.sin((i / rate) * Math.PI * 2 * freq) * 0.42 * 32767 * mod);
    for (let c = 0; c < channels; c++) {
      buf.writeInt16LE(value, offset);
      offset += 2;
    }
  }
  return buf;
}

const wavA = makeWav({ duration: 2.2, freq: 440 });
const wavB = makeWav({ duration: 1.4, freq: 660 });
const wavFile = (name, buf) => ({ name, mimeType: 'audio/wav', buffer: buf });

function isMobileProject(testInfo) {
  return testInfo.project.name.includes('mobile');
}

async function gotoTool(page) {
  await page.goto(`${PATH}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__audioEditor);
}

async function importFiles(page, files, expectedClips = 1) {
  await page.setInputFiles('#fileInput', files);
  await page.waitForFunction((count) => {
    const state = window.__audioEditor?.getState();
    if (!state) return false;
    const clips = state.project.tracks.reduce((n, track) => n + track.clips.length, 0);
    return clips >= count;
  }, expectedClips, { timeout: 15000 });
  await page.waitForTimeout(250);
}

async function openActions(page, testInfo) {
  if (!isMobileProject(testInfo)) return;
  if ((await page.locator('#mainToolbar').isVisible()) === false) {
    await page.locator('#moreToggle').click();
  }
  await expect(page.locator('#mainToolbar')).toBeVisible();
}

async function rulerTimePoint(page, seconds) {
  const box = await page.locator('#rulerCanvas').boundingBox();
  const zoom = await page.evaluate(() => window.__audioEditor.getState().zoom);
  return { x: box.x + seconds * zoom, y: box.y + box.height / 2 };
}

test('empty state: shell, Blender stage, lingue/temi e asset PWA', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await gotoTool(page);

  await expect(page.locator('h1')).toHaveText('Audio Editor');
  await expect(page.locator('#emptyState')).toBeVisible();
  await expect(page.locator('#editor')).toBeHidden();
  await expect(page.locator('.pf-shell__title')).toHaveText('Audio Editor');

  await page.waitForFunction(() => {
    const img = document.querySelector('#stageModel');
    return img && img.complete && img.naturalWidth > 0;
  });
  const src = await page.locator('#stageModel').getAttribute('src');
  expect(src).toMatch(/state-idle\.webp|turntable\/audio-prism-\d+\.webp/);

  if (isMobileProject(testInfo)) {
    await expect(page.locator('#emptyStage')).toHaveAttribute('data-turntable', 'off');
    await expect(page.locator('#stageHint')).toBeHidden();
    await expect(page.locator('#stageModel')).toBeVisible();
  } else {
    await expect.poll(async () => page.locator('#emptyStage').getAttribute('data-turntable'), { timeout: 12000 }).toBe('on');
    await expect(page.locator('#stageHint')).toBeVisible();
    const mode = await page.locator('#emptyStage').getAttribute('data-engine');
    expect(['webgl', 'frames']).toContain(mode);
    if (mode === 'webgl') {
      await expect(page.locator('.ae-viewer-canvas')).toBeVisible();
      await expect(page.locator('#stageModel')).toBeHidden();
      await page.locator('#stageFrame').focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowLeft');
    } else {
      const before = await page.evaluate(() => window.__audioEditor.stage().getFrame());
      await page.locator('#stageFrame').focus();
      await page.keyboard.press('ArrowRight');
      const modeAfter = await page.locator('#emptyStage').getAttribute('data-engine');
      if (modeAfter === 'frames') {
        const after = await page.evaluate(() => window.__audioEditor.stage().getFrame());
        expect(after).not.toBe(before);
      } else {
        expect(modeAfter).toBe('webgl');
        await expect(page.locator('.ae-viewer-canvas')).toBeVisible();
      }
    }
  }

  for (const asset of [
    'models3d/audio-prism.glb',
    'assets/audio/state-idle.webp',
    'assets/audio/state-playing.webp',
    'assets/audio/state-rendering.webp',
    'assets/audio/state-error.webp',
    'assets/audio/detail-wave.webp',
    'assets/audio/detail-knob.webp',
    'assets/audio/detail-meter.webp',
    'assets/audio/og.webp',
    'assets/audio/turntable/audio-prism-00.webp',
    'assets/audio/turntable/audio-prism-35.webp',
    'vendor/three.module.js',
    'vendor/three-addons/GLTFLoader.js'
  ]) {
    const res = await page.request.get(`${PATH}${asset}`);
    expect(res.ok(), asset).toBeTruthy();
    expect((await res.body()).length, asset).toBeGreaterThan(1000);
  }

  // Shell: tema e lingua
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('#emptyTitle')).toHaveText('Il tuo mix, in vetro.');
  await expect(page.locator('#emptyImportBtn')).toContainText('Importa audio');
  await expect(page.locator('#emptyDemoBtn')).toContainText('Carica mix demo');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('#emptyTitle')).toHaveText('Your mix, cast in glass.');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('demo mix: tre tracce sintetiche, playback e stato playing', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await gotoTool(page);
  await expect(page.locator('#emptyDemoBtn')).toBeVisible();
  await page.locator('#emptyDemoBtn').click();
  await page.waitForFunction(() => window.__audioEditor?.getState().project.tracks.length === 3, null, { timeout: 15000 });
  await expect(page.locator('#emptyState')).toBeHidden();
  await expect(page.locator('#editor')).toBeVisible();
  await expect(page.locator('#editor .clip')).toHaveCount(3);
  await expect(page.locator('#projectName')).toHaveValue('Glass Tide — Demo Mix');
  const demo = await page.evaluate(() => window.__audioEditor.getState());
  expect(demo.project.tracks.map(t => t.name)).toEqual(['Pulse Kit', 'Sub Current', 'Glass Tide']);
  expect(demo.assets.length).toBe(3);
  expect(demo.project.tracks[2].clips.length).toBe(1);

  await page.locator('#btnPlay').click();
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().playhead), { timeout: 5000 }).toBeGreaterThan(0.2);
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  await expect(page.locator('#deckModel')).toHaveAttribute('src', /state-playing\.webp/);
  await page.locator('#btnPlay').click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'idle');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('import, playback, split, undo/redo e regressione ruler scrollato', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await gotoTool(page);
  await importFiles(page, [wavFile('tone-a.wav', wavA), wavFile('tone-b.wav', wavB)], 2);

  await expect(page.locator('#emptyState')).toBeHidden();
  await expect(page.locator('#editor')).toBeVisible();
  await expect(page.locator('#editor .clip')).toHaveCount(2);
  await expect(page.locator('#projectStats')).toContainText('1 track');
  await expect(page.locator('#projectStats')).toContainText('2 clips');
  const waveWidth = await page.locator('.clip canvas').first().evaluate(c => c.width);
  expect(waveWidth).toBeGreaterThan(20);

  // Play/pause
  await page.locator('#btnPlay').click();
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().playhead), { timeout: 4000 }).toBeGreaterThan(0.15);
  await expect(page.locator('#btnPlay')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  await expect(page.locator('#deckModel')).toHaveAttribute('src', /state-playing\.webp/);
  await page.locator('#btnPlay').click();
  await expect(page.locator('#btnPlay')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'idle');
  await page.locator('#btnStop').click();
  await expect(page.locator('#timeDisplay')).toHaveText('00:00.000');

  // Seleziona clip, clicca ruler a 1s, split
  await page.locator('.clip').first().click();
  const point = await rulerTimePoint(page, 1);
  await page.mouse.click(point.x, point.y);
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().playhead)).toBeCloseTo(1, 1);
  await openActions(page, testInfo);
  await page.locator('#btnSplit').click();
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks[0].clips.length)).toBe(3);
  await expect(page.locator('#editor .clip')).toHaveCount(3);

  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks[0].clips.length)).toBe(2);
  await expect(page.locator('#btnUndo')).toBeEnabled();
  await page.keyboard.press('Control+Shift+z');
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks[0].clips.length)).toBe(3);

  // Regressione: ruler scrollato orizzontalmente (zoom 200 e scroll 400px)
  await page.locator('#zoomSlider').evaluate(input => {
    input.value = '200';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().zoom)).toBe(200);
  await page.locator('#timelineScroll').evaluate(scroller => { scroller.scrollLeft = 400; scroller.dispatchEvent(new Event('scroll')); });
  const scroll = await page.locator('#timelineScroll').evaluate(el => el.scrollLeft);
  expect(scroll).toBeGreaterThan(100);
  const scrollerBox = await page.locator('#timelineScroll').boundingBox();
  const offsetX = 120;
  await page.mouse.click(scrollerBox.x + offsetX, scrollerBox.y + 14);
  const expected = (scroll + offsetX) / 200;
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().playhead), { timeout: 3000 }).toBeGreaterThan(expected - 0.08);
  const actual = await page.evaluate(() => window.__audioEditor.getState().playhead);
  expect(Math.abs(actual - expected)).toBeLessThan(0.08);

  // Regione da ruler e cancellazione (si riporta zoom e scroll all'inizio)
  await page.locator('#zoomSlider').evaluate(input => {
    input.value = '60';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#timelineScroll').evaluate(scroller => { scroller.scrollLeft = 0; scroller.dispatchEvent(new Event('scroll')); });
  const p1 = await rulerTimePoint(page, 1.4);
  const p2 = await rulerTimePoint(page, 2.4);
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.down();
  await page.mouse.move(p2.x, p2.y, { steps: 4 });
  await page.mouse.up();
  const region = await page.evaluate(() => window.__audioEditor.getState().region);
  expect(region.start).toBeCloseTo(1.4, 1);
  expect(region.end).toBeCloseTo(2.4, 1);
  await expect(page.locator('#clearRegion')).toBeVisible();
  await page.locator('#clearRegion').click();
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().region)).toBeNull();
  await expect(page.locator('#clearRegion')).toBeHidden();

  expect(errors).toEqual([]);
});

test('solo/mute conservano lo stato utente e trim con annulla', async ({ page }, testInfo) => {
  await gotoTool(page);
  await importFiles(page, [wavFile('tone-a.wav', wavA)], 1);
  await openActions(page, testInfo);
  await page.locator('#btnAddTrack').click();
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks.length)).toBe(2);
  await importFiles(page, [wavFile('tone-b.wav', wavB)], 2);
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks[1].clips.length)).toBe(1);

  const heads = page.locator('.track-head');
  await expect(heads).toHaveCount(2);
  const mute1 = heads.nth(0).locator('.th-btn').nth(0);
  const solo1 = heads.nth(0).locator('.th-btn').nth(1);
  const mute2 = heads.nth(1).locator('.th-btn').nth(0);

  await solo1.click();
  await expect(solo1).toHaveAttribute('aria-pressed', 'true');
  await expect(heads.nth(1)).toHaveClass(/is-dimmed/);
  await expect(page.locator('.lane').nth(1)).toHaveClass(/is-dimmed/);

  await mute2.click();
  await expect(mute2).toHaveAttribute('aria-pressed', 'true');
  await solo1.click();
  await expect(solo1).toHaveAttribute('aria-pressed', 'false');
  await expect(heads.nth(1)).toHaveClass(/is-dimmed/);
  await expect(heads.nth(0)).not.toHaveClass(/is-dimmed/);
  await mute2.click();
  await expect(heads.nth(1)).not.toHaveClass(/is-dimmed/);

  // Trim destro del primo clip: -60px = -1s a zoom 60
  await page.locator('.clip').first().click();
  const clip = page.locator('.clip').first();
  const edge = clip.locator('.edge.right');
  const box = await edge.boundingBox();
  const before = await page.evaluate(() => window.__audioEditor.getState().project.tracks[0].clips[0].trimEnd);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const after = await page.evaluate(() => window.__audioEditor.getState().project.tracks[0].clips[0].trimEnd);
  expect(after).toBeLessThan(before - 0.7);
  await expect(page.locator('.clip.selected')).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks[0].clips[0].trimEnd)).toBeCloseTo(before, 3);
});

test('export modale accessibile: WAV regione, MP3 progetto, focus trap', async ({ page }) => {
  await gotoTool(page);
  await importFiles(page, [wavFile('tone-a.wav', wavA)], 1);

  // Regione 0.5s → 1.5s
  const p1 = await rulerTimePoint(page, 0.5);
  const p2 = await rulerTimePoint(page, 1.5);
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.down();
  await page.mouse.move(p2.x, p2.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#regionInfo')).toContainText('00:00.500');

  await page.locator('#btnExport').click();
  await expect(page.locator('#exportModal')).toBeVisible();
  await expect(page.locator('#exportDialog')).toBeVisible();
  await expect(page.locator('#exRange')).toHaveValue('region');
  await expect(page.locator('#exGo')).toBeFocused();

  // Focus trap: Tab resta nel dialog e Esc chiude ripristinando il focus
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => document.querySelector('#exportDialog').contains(document.activeElement));
    expect(inside).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#exportModal')).toBeHidden();
  await expect(page.locator('#btnExport')).toBeFocused();

  // Export WAV 16-bit regione
  await page.locator('#btnExport').click();
  const wavDownloadPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.locator('#exGo').click();
  const wavDownload = await wavDownloadPromise;
  await expect(page.locator('#exStatus')).toContainText('Done');
  expect(wavDownload.suggestedFilename()).toBe('audio-project-selection.wav');
  const wavPath = await wavDownload.path();
  const wavBuffer = fs.readFileSync(wavPath);
  expect(wavBuffer.subarray(0, 4).toString()).toBe('RIFF');
  expect(wavBuffer.subarray(8, 12).toString()).toBe('WAVE');
  expect(wavBuffer.readUInt16LE(34)).toBe(16);
  expect(wavBuffer.readUInt32LE(24)).toBe(44100);
  const seconds = (wavBuffer.length - 44) / (44100 * 4);
  expect(seconds).toBeGreaterThan(0.7);
  expect(seconds).toBeLessThan(1.4);
  await expect(page.locator('#exportModal')).toBeHidden({ timeout: 5000 });

  // Export MP3 intero progetto
  await page.locator('#btnExport').click();
  await page.locator('#exFormat').selectOption('mp3');
  await expect(page.locator('#exKbpsRow')).toBeVisible();
  await page.locator('#exRange').selectOption('all');
  const mp3DownloadPromise = page.waitForEvent('download', { timeout: 30000 });
  await page.locator('#exGo').click();
  const mp3Download = await mp3DownloadPromise;
  expect(mp3Download.suggestedFilename()).toBe('audio-project.mp3');
  const mp3Buffer = fs.readFileSync(await mp3Download.path());
  expect(mp3Buffer.length).toBeGreaterThan(5000);
  expect(mp3Buffer[0]).toBe(0xff);
  expect(mp3Buffer[1] & 0xe0).toBe(0xe0);
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().exporting), { timeout: 5000 }).toBe(false);
});

test('progetto: nome, salvataggio/ripristino, export/import JSON e nuovo progetto', async ({ page }, testInfo) => {
  await gotoTool(page);
  await importFiles(page, [wavFile('tone-a.wav', wavA), wavFile('tone-b.wav', wavB)], 2);

  // Nome progetto
  await page.locator('#projectName').fill('Demo Mix');
  await page.locator('#projectName').press('Enter');
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.name)).toBe('Demo Mix');

  // Salva e ricarica
  await openActions(page, testInfo);
  await page.locator('#btnSave').click();
  await expect(page.locator('#autosaveStatus')).toHaveAttribute('data-state', 'saved');
  await page.waitForTimeout(150);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__audioEditor?.getState().project.tracks.length === 1);

  const restored = await page.evaluate(() => window.__audioEditor.getState());
  expect(restored.project.name).toBe('Demo Mix');
  expect(restored.project.tracks[0].clips.length).toBe(2);
  expect(restored.assets.length).toBe(2);
  await expect(page.locator('#projectName')).toHaveValue('Demo Mix');
  await expect(page.locator('#editor')).toBeVisible();
  await expect(page.locator('#editor .clip')).toHaveCount(2);

  // Export progetto JSON e nuovo progetto
  await openActions(page, testInfo);
  const jsonDownloadPromise = page.waitForEvent('download', { timeout: 10000 });
  await page.locator('#btnExportProject').click();
  const jsonDownload = await jsonDownloadPromise;
  expect(jsonDownload.suggestedFilename()).toBe('demo-mix.project.json');
  const jsonPath = await jsonDownload.path();
  const jsonText = fs.readFileSync(jsonPath, 'utf8');
  const parsed = JSON.parse(jsonText);
  expect(parsed.app).toBe('audio-editor-pwa');
  expect(parsed.project.name).toBe('Demo Mix');
  expect(Object.keys(parsed.audio).length).toBeGreaterThan(0);

  await openActions(page, testInfo);
  await page.locator('#btnNew').click();
  await page.locator('[data-dialog-confirm]').click();
  await expect(page.locator('#emptyState')).toBeVisible();
  await expect(page.locator('#editor')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__audioEditor.getState().project.tracks.length)).toBe(0);

  // Reimporta progetto JSON
  await page.setInputFiles('#projectInput', { name: 'demo-mix.project.json', mimeType: 'application/json', buffer: Buffer.from(jsonText) });
  await page.waitForFunction(() => window.__audioEditor?.getState().project.tracks.length === 1);
  const reopened = await page.evaluate(() => window.__audioEditor.getState());
  expect(reopened.project.name).toBe('Demo Mix');
  expect(reopened.assets.length).toBe(2);
  await expect(page.locator('#editor .clip')).toHaveCount(2);
  await expect(page.locator('#projectName')).toHaveValue('Demo Mix');
});

test('mobile: toolbar a menu, tab dock, nessun overflow e target primari', async ({ page }, testInfo) => {
  await gotoTool(page);
  await importFiles(page, [wavFile('tone-a.wav', wavA)], 1);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  for (const selector of ['#btnPlay', '#btnStop', '#btnExport']) {
    const box = await page.locator(selector).boundingBox();
    expect(box, selector).toBeTruthy();
    expect(box.height, selector).toBeGreaterThanOrEqual(44);
  }

  if (isMobileProject(testInfo)) {
    const moreBox = await page.locator('#moreToggle').boundingBox();
    expect(moreBox).toBeTruthy();
    expect(moreBox.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('#mainToolbar')).toBeHidden();
    await page.locator('#moreToggle').click();
    await expect(page.locator('#mainToolbar')).toBeVisible();
    await expect(page.locator('#moreToggle')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#mainToolbar')).toBeHidden();

    await expect(page.locator('#dockTabs')).toBeVisible();
    await expect(page.locator('#inspector')).toBeVisible();
    await page.locator('#dockTabMaster').click();
    await expect(page.locator('#masterPanel')).toBeVisible();
    await expect(page.locator('#inspector')).toBeHidden();
    await expect(page.locator('#dockTabMaster')).toHaveAttribute('aria-selected', 'true');
  } else {
    await expect(page.locator('#mainToolbar')).toBeVisible();
    await expect(page.locator('#moreToggle')).toBeHidden();
    await expect(page.locator('#dockTabs')).toBeHidden();
    await expect(page.locator('#inspector')).toBeVisible();
    await expect(page.locator('#masterPanel')).toBeVisible();
  }
});

test('offline: shell, moduli e asset Blender dalla cache del service worker', async ({ page, context }) => {
  await page.goto(`${PATH}index.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__audioEditor);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  const cachedCount = await page.evaluate(async () => {
    const keys = await caches.keys();
    if (!keys.length) return 0;
    const cache = await caches.open(keys[0]);
    return (await cache.keys()).length;
  });
  expect(cachedCount).toBeGreaterThan(20);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__audioEditor, null, { timeout: 15000 });
  await expect(page.locator('h1')).toHaveText('Audio Editor');
  await expect(page.locator('#emptyState')).toBeVisible();
  await page.waitForFunction(() => {
    const img = document.querySelector('#stageModel');
    return img && img.complete && img.naturalWidth > 0;
  });
  const cached = await page.evaluate(async () => {
    const res = await fetch('./assets/audio/state-error.webp');
    const buffer = await res.arrayBuffer();
    return { ok: res.ok, size: buffer.byteLength };
  });
  expect(cached.ok).toBe(true);
  expect(cached.size).toBeGreaterThan(1000);
  await context.setOffline(false);
});

test('legacy entry: pagina vetro locale senza CDN e link alla nuova app', async ({ page }) => {
  await page.goto(`${PATH}legacy-audio-editor-pwa.html`, { waitUntil: 'networkidle' });
  await expect(page.locator('h1')).toContainText('Prism Studio');
  await expect(page.locator('a[href="./index.html"]')).toBeVisible();
  await page.locator('a[href="./index.html"]').click();
  await page.waitForFunction(() => !!window.__audioEditor);
  await expect(page.locator('#emptyState')).toBeVisible();
});
