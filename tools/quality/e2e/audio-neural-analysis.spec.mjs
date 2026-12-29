import { expect, test } from '@playwright/test';

const APP = '/projects/audio-neural-analysis/';

// WebGL scene + Web Audio + worker training: keep the spec serial and skip
// trace recording, which is unstable with continuous canvas and audio frames.
test.describe.configure({ mode: 'serial' });
test.use({
  trace: 'off',
  permissions: ['microphone', 'camera', 'geolocation', 'clipboard-read', 'clipboard-write'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required'
    ]
  }
});

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/^INFO:|XNNPACK|TensorFlow Lite|gl_context|GL Driver|WebGL|AudioContext was not allowed/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

async function waitReady(page) {
  await page.waitForFunction(() => {
    const s = window.__audioNeural && window.__audioNeural.getState();
    return s && s.modelReady === true && s.training.status === 'ready';
  }, null, { timeout: 40000 });
  await page.waitForFunction(() => {
    const s = window.__audioNeural && window.__audioNeural.getState();
    return document.documentElement.dataset['3d'] === 'on' && s && s.sceneReady === true;
  }, null, { timeout: 25000 });
}

function makeWav({ seconds = 1.4, freq = 220, sampleRate = 22050, amplitude = 0.4 } = {}) {
  const samples = Math.floor(seconds * sampleRate);
  const dataSize = samples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples; i += 1) {
    const fade = Math.min(1, i / 400) * Math.min(1, (samples - i) / 400);
    const v = Math.sin((2 * Math.PI * freq * i) / sampleRate) * amplitude * fade;
    buffer.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buffer;
}

test('welcome screen, Blender scene and glass layout boot cleanly', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await page.goto(APP);

  await expect(page).toHaveTitle(/Audio Neural/);
  await expect(page.locator('h1')).toHaveText('Audio Neural');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.back-link')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('#view-welcome')).toBeVisible();
  await expect(page.locator('#view-app')).toBeHidden();
  await waitReady(page);

  await expect(page.locator('#train-pill-welcome')).toHaveClass(/ready/);
  await expect(page.locator('#train-label-welcome')).toHaveText('AI ready');
  await expect(page.locator('#btn-mic-welcome')).toBeEnabled();
  await expect(page.locator('#btn-file-welcome')).toBeEnabled();
  await expect(page.locator('#btn-demo-welcome')).toBeEnabled();
  await expect(page.locator('#welcome-model-pct')).toHaveText('100%');

  const layout = await page.evaluate(() => {
    const sample = (selector) => document.querySelector(selector);
    const cs = getComputedStyle(sample('.welcome-card'));
    const targets = [...document.querySelectorAll('#view-welcome button, #view-welcome a')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { t: el.id || el.className, w: Math.round(r.width), h: Math.round(r.height) };
      });
    const scene = document.querySelector('#scene3d');
    return {
      backdrop: cs.backdropFilter || cs.webkitBackdropFilter || '',
      radius: parseFloat(cs.borderRadius),
      targets,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      sceneW: scene.width,
      sceneH: scene.height,
      d3: document.documentElement.dataset['3d']
    };
  });
  expect(layout.d3).toBe('on');
  expect(layout.backdrop).toContain('blur');
  expect(layout.radius).toBeGreaterThan(20);
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.sceneW).toBeGreaterThan(0);
  expect(layout.sceneH).toBeGreaterThan(0);
  expect(layout.targets.length).toBeGreaterThanOrEqual(4);
  expect(Math.min(...layout.targets.map((t) => t.w))).toBeGreaterThanOrEqual(44);
  expect(Math.min(...layout.targets.map((t) => t.h))).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});

test('all four synthetic genre loops classify correctly and the glass HUD reacts', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);

  await page.click('#btn-demo-welcome');
  await expect(page.locator('#view-welcome')).toBeHidden();
  await expect(page.locator('#view-app')).toBeVisible();
  let state = await page.evaluate(() => window.__audioNeural.getState());
  expect(state.view).toBe('app');
  expect(state.source).toBe('demo');
  expect(state.running).toBe(true);
  expect(state.demoGenre).toBe('rock');

  const expected = [
    ['rock', 'Rock', '#ff6b35'],
    ['classical', 'Classical', '#a855f7'],
    ['jazz', 'Jazz', '#2dd4a0'],
    ['electronic', 'Electronic', '#00d4ff']
  ];

  for (const [genre, label, color] of expected) {
    const before = await page.evaluate(() => window.__audioNeural.getState());
    if (!(before.source === 'demo' && before.demoGenre === genre && before.running)) {
      await page.locator(`.genre-card[data-genre="${genre}"]`).click();
    }
    await page.waitForFunction((g) => {
      const s = window.__audioNeural.getState();
      return s.source === 'demo' && s.demoGenre === g && s.running === true && s.genre === g && s.conf > 0.5;
    }, genre, { timeout: 9000 });
    await expect(page.locator('#genreVal')).toHaveText(label);
    await expect(page.locator('#confVal')).toHaveText(/\d+%/);
    const active = await page.locator(`.genre-card[data-genre="${genre}"]`).evaluate((el) => el.classList.contains('on'));
    expect(active).toBe(true);
    const pillColor = await page.locator('#result-pill').evaluate((el) => el.style.getPropertyValue('--genre-color'));
    expect(pillColor.toLowerCase()).toBe(color);
    const hud = await page.evaluate(() => {
      const s = window.__audioNeural.getState();
      return {
        running: s.running,
        energy: s.energy,
        bass: s.bass,
        hint: document.getElementById('source-hint').textContent,
        features: [...document.querySelectorAll('#feature-bars .fb')].length,
        filled: [...document.querySelectorAll('#feature-bars .fb-track i')].filter((el) => parseFloat(el.style.width) > 0).length,
        netW: document.getElementById('network-canvas').width,
        netH: document.getElementById('network-canvas').height
      };
    });
    expect(hud.running).toBe(true);
    expect(hud.hint).toContain('Demo loop');
    expect(hud.features).toBe(12);
    expect(hud.filled).toBeGreaterThan(0);
    expect(hud.netW).toBeGreaterThan(0);
    expect(hud.netH).toBeGreaterThan(0);
    expect(hud.energy).toBeGreaterThan(0);
    await page.click('#btn-stop');
    await expect.poll(async () => (await page.evaluate(() => window.__audioNeural.getState())).running).toBe(false);
    await expect(page.locator('#genreVal')).toHaveText('—');
    await expect(page.locator('#confVal')).toHaveText('0%');
    await expect(page.locator('#btn-stop')).toBeDisabled();
    await expect(page.locator('.genre-card.on')).toHaveCount(0);
  }

  // Deterministic profile injection drives the same classifier and glass HUD.
  for (const [genre, label] of expected) {
    const res = await page.evaluate((g) => window.__audioNeural.injectProfile(g), genre);
    expect(res.genre).toBe(genre);
    expect(res.conf).toBeGreaterThan(0.8);
    await expect(page.locator('#genreVal')).toHaveText(label);
  }
  expect(await page.evaluate(() => window.__audioNeural.injectFeatures([1, 2, 3]))).toBeNull();

  const layout = await page.evaluate(() => {
    const targets = [...document.querySelectorAll('#view-app button')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { t: el.id || el.textContent.trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height) };
      });
    const sample = (selector) => {
      const cs = getComputedStyle(document.querySelector(selector));
      return cs.backdropFilter || cs.webkitBackdropFilter || '';
    };
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      targets,
      gallery: sample('.genre-gallery'),
      panel: sample('.net-panel'),
      dock: sample('.dock')
    };
  });
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.gallery).toContain('blur');
  expect(layout.panel).toContain('blur');
  expect(layout.dock).toContain('blur');
  expect(Math.min(...layout.targets.map((t) => t.h))).toBeGreaterThanOrEqual(44);
  expect(Math.min(...layout.targets.map((t) => t.w))).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});

test('microphone and audio file inputs drive the pipeline and stop cleanly', async ({ page, context }) => {
  test.setTimeout(70000);
  const errors = collectErrors(page);
  // The shared test server sends `microphone=()` in Permissions-Policy;
  // relax it for this single navigation so the real microphone path can be exercised.
  await context.route('**/projects/audio-neural-analysis/', async (route) => {
    const response = await route.fetch();
    const headers = { ...response.headers(), 'permissions-policy': 'camera=(self), microphone=(self)' };
    await route.fulfill({ status: response.status(), headers, body: await response.body() });
  });
  await page.goto(APP);
  await waitReady(page);
  await page.click('#btn-mic-welcome');
  await page.waitForFunction(() => {
    const s = window.__audioNeural.getState();
    return s.view === 'app' && s.source === 'mic' && s.running === true;
  }, null, { timeout: 12000 });
  await expect(page.locator('#btn-mic')).toHaveClass(/\bon\b/);
  const micState = await page.evaluate(() => window.__audioNeural.getState());
  expect(micState.contexts).toBe('running');
  await page.click('#btn-stop');
  await expect.poll(async () => (await page.evaluate(() => window.__audioNeural.getState())).source).toBe('idle');
  await expect(page.locator('#btn-mic')).not.toHaveClass(/\bon\b/);

  // Uploaded WAV is decoded, analyzed and then returns to idle.
  await page.setInputFiles('#fileAudio', {
    name: 'test-tone.wav',
    mimeType: 'audio/wav',
    buffer: makeWav()
  });
  await page.waitForFunction(() => {
    const s = window.__audioNeural.getState();
    return s.source === 'file' && s.running === true && s.fileName === 'test-tone.wav';
  }, null, { timeout: 10000 });
  await expect(page.locator('#btn-file')).toHaveClass(/\bon\b/);
  await expect(page.locator('#source-hint')).toContainText('test-tone.wav');
  await page.waitForFunction(() => {
    const s = window.__audioNeural.getState();
    return s.source === 'idle' && s.running === false;
  }, null, { timeout: 8000 });
  await expect(page.locator('.toast', { hasText: 'Playback finished' })).toBeVisible();
  await expect(page.locator('#genreVal')).toHaveText('—');

  // Invalid data shows a glass error toast and leaves the app idle.
  await page.setInputFiles('#fileAudio', {
    name: 'broken.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('not really audio')
  });
  await expect(page.locator('.toast.error', { hasText: 'Could not decode that audio file' })).toBeVisible({ timeout: 8000 });
  expect((await page.evaluate(() => window.__audioNeural.getState())).running).toBe(false);
  expect(errors).toEqual([]);
});

test('denied microphone shows a glass error toast and keeps the welcome screen', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    }
  });
  await page.goto(APP);
  await waitReady(page);
  await page.click('#btn-mic-welcome');
  await expect(page.locator('.toast.error', { hasText: 'Microphone permission denied' })).toBeVisible({ timeout: 8000 });
  await expect(page.locator('#view-welcome')).toBeVisible();
  await expect(page.locator('#view-app')).toBeHidden();
  expect((await page.evaluate(() => window.__audioNeural.getState())).source).toBe('idle');
  await expect(page.locator('#btn-mic-welcome')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('info modal and IT/EN language switch persist across reloads', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);

  await page.click('#btn-demo-welcome');
  await expect(page.locator('#view-app')).toBeVisible();
  await page.click('#btn-info');
  await expect(page.locator('#info-modal')).toBeVisible();
  await expect(page.locator('#modal-title')).toHaveText('Audio Neural');
  await expect(page.locator('.modal-card')).toContainText('How it works');
  await expect(page.locator('.modal-card')).toContainText('Honest note');
  await page.click('#modal-ok');
  await expect(page.locator('#info-modal')).toBeHidden();
  await page.click('#btn-info');
  await page.keyboard.press('Escape');
  await expect(page.locator('#info-modal')).toBeHidden();
  await page.click('#btn-home');
  await expect(page.locator('#view-welcome')).toBeVisible();
  await expect(page.locator('#view-app')).toBeHidden();

  await page.click('#btn-lang-welcome');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#btn-mic-welcome')).toContainText('Attiva microfono');
  await expect(page.locator('#btn-lang-welcome')).toHaveText('EN');
  const saved = await page.evaluate(() => ({
    own: localStorage.getItem('pf.audio-neural.lang'),
    legacy: localStorage.getItem('lang'),
    site: localStorage.getItem('site_lang')
  }));
  expect(saved).toEqual({ own: 'it', legacy: 'it', site: 'it' });

  await page.reload();
  await waitReady(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#btn-lang-welcome')).toHaveText('EN');
  await page.click('#btn-demo-welcome');
  await expect(page.locator('#view-app')).toBeVisible();
  await expect(page.locator('#source-hint')).toContainText('Loop demo');
  await page.click('#btn-lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#source-hint')).toContainText('Demo loop');
  expect(errors).toEqual([]);
});

test('WebGL/GLB failure falls back to the 2D neural core and keeps analyzing', async ({ page }) => {
  test.setTimeout(70000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/models/neural-core.glb', (route) => route.abort());
  await page.goto(APP);
  await page.waitForFunction(() => {
    const s = window.__audioNeural && window.__audioNeural.getState();
    return s && s.modelReady === true && s.sceneFailed === true && document.documentElement.dataset['3d'] === 'off';
  }, null, { timeout: 40000 });
  await page.click('#btn-demo-welcome');
  await page.waitForFunction(() => {
    const s = window.__audioNeural.getState();
    return s.view === 'app' && s.genre === 'rock' && s.conf > 0.5;
  }, null, { timeout: 9000 });
  await expect(page.locator('#genreVal')).toHaveText('Rock');
  const state = await page.evaluate(() => window.__audioNeural.getState());
  expect(state.sceneReady).toBe(false);
  expect(state.sceneFailed).toBe(true);
  expect(state.running).toBe(true);
  const canvas = await page.locator('#spectrum').evaluate((el) => ({ w: el.width, h: el.height }));
  expect(canvas.w).toBeGreaterThan(0);
  expect(canvas.h).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('offline reload keeps shell, worker, GLB, genre art and Three.js working', async ({ page, context }) => {
  test.setTimeout(100000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
  await waitReady(page);

  await expect.poll(async () => page.evaluate(async () => {
    const names = await caches.keys();
    const name = names.find((entry) => entry.startsWith('audio-neural-analysis--'));
    if (!name) return [];
    const cache = await caches.open(name);
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  }), { timeout: 15000 }).toEqual(expect.arrayContaining([
    expect.stringContaining('/projects/audio-neural-analysis/index.html'),
    expect.stringContaining('/projects/audio-neural-analysis/styles.css'),
    expect.stringContaining('/projects/audio-neural-analysis/js/main.js'),
    expect.stringContaining('/projects/audio-neural-analysis/js/neural.worker.js'),
    expect.stringContaining('/projects/audio-neural-analysis/js/audio.js'),
    expect.stringContaining('/projects/audio-neural-analysis/models/neural-core.glb'),
    expect.stringContaining('/projects/audio-neural-analysis/examples/genre-rock.png'),
    expect.stringContaining('/projects/audio-neural-analysis/icons/icon-512.png'),
    expect.stringContaining('/games/_vendor/three.module.js'),
    expect.stringContaining('/games/_vendor/three-addons/GLTFLoader.js')
  ]));

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitReady(page);
    await expect(page.locator('#view-welcome')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Audio Neural');
    await page.click('#btn-demo-welcome');
    await page.waitForFunction(() => {
      const s = window.__audioNeural.getState();
      return s.view === 'app' && s.source === 'demo' && s.genre === 'rock' && s.conf > 0.5;
    }, null, { timeout: 9000 });
    const offline = await page.evaluate(async () => {
      const icon = await fetch('./icons/icon-512.png');
      const model = await fetch('./models/neural-core.glb');
      const genreArt = await fetch('./examples/genre-rock.png');
      return {
        iconOk: icon.ok,
        modelOk: model.ok,
        artOk: genreArt.ok,
        sceneReady: window.__audioNeural.getState().sceneReady
      };
    });
    expect(offline.iconOk).toBe(true);
    expect(offline.modelOk).toBe(true);
    expect(offline.artOk).toBe(true);
    expect(offline.sceneReady).toBe(true);
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});
