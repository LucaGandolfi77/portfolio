import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = path.join(root, 'tests/artifacts');
mkdirSync(artifacts, { recursive: true });

const remoteUrl = process.env.SMOKE_URL;
let server: ReturnType<typeof spawn> | null = null;
const baseUrl = remoteUrl ?? 'http://127.0.0.1:4173/';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean) as string[];

const chromePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const warnings: string[] = [];

function check(name: string, condition: boolean, detail = ''): void {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function waitForServer(url: string, timeoutMs = 45000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Server not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Server non raggiungibile: ${url}`);
}

async function ensureServer(): Promise<void> {
  if (remoteUrl) {
    await waitForServer(remoteUrl);
    return;
  }
  if (!existsSync(path.join(root, 'dist/index.html'))) {
    throw new Error('Manca dist/. Esegui prima “npm run build”.');
  }
  server = spawn(
    process.execPath,
    [
      path.join(root, 'node_modules/vite/bin/vite.js'),
      'preview',
      '--host',
      '127.0.0.1',
      '--port',
      '4173',
      '--strictPort',
    ],
    { cwd: root, stdio: 'ignore' },
  );
  await waitForServer(baseUrl);
}

async function main(): Promise<void> {
  if (!chromePath) {
    throw new Error('Chrome non trovato. Imposta CHROME_PATH o installa Google Chrome.');
  }
  await ensureServer();

  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: [
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-dev-shm-usage',
    ],
  });

  const pageErrors: string[] = [];

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') {
        const text = message.text();
        if (!text.includes('WebGL') && !text.includes('GL_')) pageErrors.push(text);
      }
    });

    const waitLoaded = async () => {
      await page.waitForFunction(
        () => document.querySelector('#loading')?.classList.contains('is-done'),
        null,
        { timeout: 150_000 },
      );
      await page.waitForTimeout(700);
    };

    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await waitLoaded();

    type DebugApi = {
      getState: () => Record<string, unknown>;
      audio: () => Record<string, unknown>;
      seek: (time: number) => void;
      start: (time?: number) => void;
    };
    const state = () =>
      page.evaluate(() =>
        (window as unknown as { __INVENTARIO_LUNA__: DebugApi }).__INVENTARIO_LUNA__.getState(),
      );
    const audioState = () =>
      page.evaluate(() =>
        (window as unknown as { __INVENTARIO_LUNA__: DebugApi }).__INVENTARIO_LUNA__.audio(),
      );
    const seek = async (time: number) => {
      await page.evaluate((value) => {
        (window as unknown as { __INVENTARIO_LUNA__: DebugApi }).__INVENTARIO_LUNA__.seek(value);
      }, time);
      try {
        await page.waitForFunction(
          (target) => {
            const api = (window as unknown as { __INVENTARIO_LUNA__?: DebugApi }).__INVENTARIO_LUNA__;
            const s = api?.getState();
            if (!s) return false;
            if (s.mode === 'ended') return true;
            const expected = Math.min(Number(target), Number(s.duration) - 0.01);
            return Boolean(s.stage) && Math.abs(Number(s.time) - expected) < 1.6;
          },
          time,
          { timeout: 60_000 },
        );
      } catch {
        // Le verifiche successive riportano l'eventuale fallimento.
      }
      await page.waitForTimeout(250);
    };

    check('Il menu è visibile', (await page.locator('#menu').getAttribute('aria-hidden')) !== 'true');
    const titleText = await page.locator('.menu__title').innerText();
    check('Il titolo è presente', titleText.includes('INVENTARIO') && titleText.includes('LUNA'));
    await page.screenshot({ path: path.join(artifacts, '01-menu.png') });

    await page.click('#btn-menu-settings');
    check('Il pannello impostazioni si apre dal menu', await page.locator('#settings-panel').isVisible());
    await page.click('#btn-close-settings');
    check('Il pannello impostazioni si chiude', !(await page.locator('#settings-panel').isVisible()));

    await page.click('#btn-watch');
    await page.waitForFunction(
      () => {
        const api = (window as unknown as { __INVENTARIO_LUNA__?: DebugApi }).__INVENTARIO_LUNA__;
        const s = api?.getState();
        if (!s) return false;
        return s.mode === 'film' && s.playing === true;
      },
      null,
      { timeout: 60_000 },
    );
    await page.waitForTimeout(600);
    let current = await state();
    check('Il film parte dal menu', current.mode === 'film' && current.playing === true);
    check('Il menu viene nascosto', (await page.locator('#menu').getAttribute('aria-hidden')) === 'true');
    const duration = Number(current.duration);
    check('La durata del film è tra 8 e 15 minuti', duration >= 480 && duration <= 900, `${duration.toFixed(1)}s`);

    await page.waitForTimeout(700);
    const audio = await audioState();
    check('Audio inizializzato', audio.initialized === true, String(audio.contextState));
    if (audio.contextState !== 'running') warnings.push(`AudioContext: ${String(audio.contextState)}`);
    warnings.push(`Voci: ${String(audio.voiceStatus)}`);

    const shots: Array<[string, number]> = [
      ['02-atto1-valle.png', 12],
      ['03-atto1-crash.png', 38.5],
      ['04-atto1-carro.png', 132],
      ['05-atto2-fiume.png', 188],
      ['06-atto2-arrivo.png', 251],
      ['07-atto3-archivio.png', 270],
      ['08-atto3-indice.png', 348],
      ['09-atto4-porto.png', 411],
      ['10-atto4-remando.png', 451],
      ['11-atto4-balena.png', 493],
      ['12-atto4-bottiglia.png', 509],
      ['13-atto5-carnevale.png', 541],
      ['14-atto5-canzone.png', 570],
      ['15-atto6-alba.png', 684],
      ['16-atto6-risveglio.png', 742],
      ['17-atto6-finale.png', 810],
    ];
    for (const [name, time] of shots) {
      await seek(time);
      await page.screenshot({ path: path.join(artifacts, name) });
    }

    // subtitles visible during a spoken line
    await seek(46.5);
    check(
      'I sottotitoli compaiono sulla battuta',
      (await page.locator('#subtitles').getAttribute('class'))?.includes('is-visible') === true,
    );
    // pause / resume
    await page.click('#btn-play');
    await page.waitForTimeout(350);
    const pausedA = await state();
    await page.waitForTimeout(700);
    const pausedB = await state();
    check('La pausa ferma la timeline', pausedA.playing === false && Math.abs(Number(pausedB.time) - Number(pausedA.time)) < 0.15);
    await page.click('#btn-play');
    await page.waitForTimeout(700);
    const resumed = await state();
    check('La riproduzione riprende', resumed.playing === true && Number(resumed.time) >= Number(pausedB.time));

    await page.click('[data-action="next-act"]');
    try {
      await page.waitForFunction(
        () => (window as unknown as { __INVENTARIO_LUNA__: DebugApi }).__INVENTARIO_LUNA__.getState().act !== 'atto1',
        null,
        { timeout: 45_000 },
      );
    } catch {
      // the check below reports the failure
    }
    await page.waitForTimeout(300);
    const nextAct = await state();
    check('Il salto all’atto successivo funziona', nextAct.act !== 'atto1');
    await page.click('[data-action="prev-act"]');
    try {
      await page.waitForFunction(
        () => (window as unknown as { __INVENTARIO_LUNA__: DebugApi }).__INVENTARIO_LUNA__.getState().act === 'atto1',
        null,
        { timeout: 45_000 },
      );
    } catch {
      // the check below reports the failure
    }
    await page.waitForTimeout(300);
    const previousAct = await state();
    check('Il salto all’atto precedente funziona', previousAct.act === 'atto1');

    await page.click('[data-action="restart"]');
    await page.waitForTimeout(650);
    check('Il restart riporta all’inizio', Number((await state()).time) < 5);

    await page.keyboard.press('c');
    await page.waitForTimeout(250);
    check('I sottotitoli si disattivano', await page.locator('#subtitles').evaluate((el) => el.classList.contains('is-hidden')));
    await page.keyboard.press('c');
    await page.waitForTimeout(250);
    check('I sottotitoli si riattivano', !(await page.locator('#subtitles').evaluate((el) => el.classList.contains('is-hidden'))));

    await page.click('#btn-voices');
    await page.waitForTimeout(200);
    check('Le voci si disattivano', (await state()).voices === false);
    await page.click('#btn-voices');
    await page.waitForTimeout(200);
    check('Le voci si riattivano', (await state()).voices === true);

    await page.selectOption('#speed-select', '1.5');
    await page.waitForTimeout(200);
    check('La velocità cambia', Number((await state()).speed) === 1.5);
    await page.selectOption('#speed-select', '1');

    await page.evaluate(() => {
      const input = document.querySelector('#volume') as HTMLInputElement;
      input.value = '50';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(200);
    check('Il volume si regola', Math.abs(Number((await state()).volume) - 0.5) < 0.01);
    await page.click('#btn-mute');
    await page.waitForTimeout(200);
    check('Il muto si attiva', (await state()).muted === true);
    await page.click('#btn-mute');
    await page.waitForTimeout(200);
    check('Il muto si disattiva', (await state()).muted === false);

    // progress persistence
    await seek(300);
    await page.click('#btn-play');
    await page.waitForTimeout(300);
    await page.click('[data-action="menu"]');
    await page.waitForTimeout(650);
    check('Il ritorno al menu funziona', (await state()).mode === 'menu');
    check('Il progresso è memorizzato', await page.locator('#btn-resume').isVisible());

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitLoaded();
    check('Il progresso sopravvive al reload', await page.locator('#btn-resume').isVisible());
    await page.click('#btn-resume');
    try {
      await page.waitForFunction(
        () => {
          const api = (window as unknown as { __INVENTARIO_LUNA__?: DebugApi }).__INVENTARIO_LUNA__;
          const s = api?.getState();
          if (!s) return false;
          return s.mode === 'film' && Number(s.time) >= 290;
        },
        null,
        { timeout: 60_000 },
      );
    } catch {
      // the check below reports the failure
    }
    await page.waitForTimeout(400);
    current = await state();
    check(
      'La ripresa riparte dal punto salvato',
      current.mode === 'film' && Number(current.time) >= 295 && Number(current.time) < 330,
      `t=${Number(current.time).toFixed(1)}`,
    );

    await seek(duration - 1.2);
    let ended = false;
    try {
      await page.waitForFunction(
        () => {
          const api = (window as unknown as { __INVENTARIO_LUNA__?: { getState: () => { mode: string } } })
            .__INVENTARIO_LUNA__;
          return api?.getState().mode === 'ended';
        },
        null,
        { timeout: 20000 },
      );
      ended = true;
    } catch {
      ended = false;
    }
    current = await state();
    check('Il film termina', ended && current.mode === 'ended');
    check('La scheda finale appare', await page.locator('#end-card').isVisible());
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(artifacts, '18-fine.png') });

    await page.click('#btn-replay');
    try {
      await page.waitForFunction(
        () => {
          const api = (window as unknown as { __INVENTARIO_LUNA__?: DebugApi }).__INVENTARIO_LUNA__;
          const s = api?.getState();
          if (!s) return false;
          return s.mode === 'film' && Number(s.time) < 8;
        },
        null,
        { timeout: 60_000 },
      );
    } catch {
      // the check below reports the failure
    }
    await page.waitForTimeout(400);
    current = await state();
    check('Il replay riparte dall’inizio', current.mode === 'film' && Number(current.time) < 8);

    await page.click('[data-action="menu"]');
    await page.waitForTimeout(600);
    check('Il menu è di nuovo raggiungibile', (await state()).mode === 'menu');

    await page.click('#btn-menu-settings');
    const downloadPromise = page.waitForEvent('download', { timeout: 5000 });
    await page.click('#btn-download-srt');
    const download = await downloadPromise;
    check('Il download SRT funziona', download.suggestedFilename().endsWith('.srt'), download.suggestedFilename());
    await download.delete();
    await page.click('#btn-close-settings');

    await page.click('#btn-watch');
    try {
      await page.waitForFunction(
        () => {
          const api = (window as unknown as { __INVENTARIO_LUNA__?: DebugApi }).__INVENTARIO_LUNA__;
          const s = api?.getState();
          if (!s) return false;
          return s.mode === 'film' && s.playing === true;
        },
        null,
        { timeout: 60_000 },
      );
    } catch {
      // the check below reports the failure
    }
    await page.waitForTimeout(600);
    await page.click('[data-action="cinema"]');
    await page.waitForTimeout(450);
    check('La modalità cinema si attiva', (await page.locator('#app').getAttribute('data-cinema')) === 'on');
    // Software rendering (SwiftShader) can stretch frame times on the richer Valley set,
    // delaying the 2.6s inactivity timer: poll instead of relying on a fixed wall-clock wait.
    try {
      await page.waitForFunction(
        () => document.querySelector('#app')?.getAttribute('data-ui') === 'hidden',
        null,
        { timeout: 15000 },
      );
    } catch {
      // the assertion below reports the failure
    }
    check('I controlli si nascondono dopo l’inattività', (await page.locator('#app').getAttribute('data-ui')) === 'hidden');
    await page.mouse.move(720, 400);
    await page.waitForTimeout(250);
    check('I controlli riappaiono al movimento', (await page.locator('#app').getAttribute('data-ui')) === 'visible');
    await page.click('[data-action="cinema"]');
    await page.waitForTimeout(450);
    check('La modalità cinema si disattiva', (await page.locator('#app').getAttribute('data-cinema')) === 'off');

    await page.click('[data-action="fullscreen"]');
    await page.waitForTimeout(450);
    const fullscreen = await page.evaluate(() => Boolean(document.fullscreenElement));
    if (!fullscreen) warnings.push('Fullscreen non disponibile in headless');
    if (fullscreen) {
      await page.evaluate(() => document.exitFullscreen().catch(() => undefined));
      await page.waitForTimeout(250);
    }

    await page.screenshot({ path: path.join(artifacts, '19-controls.png') });
    check('Nessun errore JavaScript', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
  }
}

main()
  .then(() => {
    const failed = results.filter((result) => !result.ok);
    console.log(`\n${results.length - failed.length}/${results.length} verifiche superate.`);
    for (const warning of warnings) console.log(`NOTA: ${warning}`);
    if (failed.length) {
      console.error(`\nVerifiche fallite: ${failed.map((item) => item.name).join(', ')}`);
      process.exitCode = 1;
    }
  })
  .catch((error) => {
    console.error('\nSMOKE TEST INTERROTTO');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    if (server) server.kill('SIGTERM');
  });
