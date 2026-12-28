/**
 * Visual QA sweep: captures one screenshot per beat (or selected times) using
 * the production preview build in headless Chrome (SwiftShader).
 *
 * Usage: npm run build && npm run shots [-- --times=10,50,300] [-- --all]
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { compileScreenplay } from '../src/data/compileScreenplay';
import type { CameraCuesData, ScreenplayData } from '../src/data/types';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outArg = process.argv.slice(2).find((a) => a.startsWith('--out='))?.slice('--out='.length);
const outDir = outArg ? path.resolve(outArg) : path.join(root, 'tests/artifacts/sweep');
mkdirSync(outDir, { recursive: true });

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean) as string[];
const chromePath = CHROME_CANDIDATES.find((c) => existsSync(c));

const args = process.argv.slice(2);
const timesArg = args.find((a) => a.startsWith('--times='))?.slice('--times='.length);
let server: ReturnType<typeof spawn> | null = null;
const baseUrl = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/';

async function waitForServer(url: string, timeoutMs = 60000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server non raggiungibile: ${url}`);
}

async function main(): Promise<void> {
  if (!chromePath) throw new Error('Chrome non trovato');
  if (!process.env.SMOKE_URL) {
    server = spawn(
      process.execPath,
      [path.join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitForServer(baseUrl);
  }

  const screenplay = JSON.parse(readFileSync(path.join(root, 'src/data/screenplay.json'), 'utf8')) as ScreenplayData;
  const cues = JSON.parse(readFileSync(path.join(root, 'src/data/camera-cues.json'), 'utf8')) as CameraCuesData;
  const film = compileScreenplay(screenplay, cues);

  const actArg = args.find((a) => a.startsWith('--act='))?.slice('--act='.length);
  const targets: { label: string; time: number }[] = timesArg
    ? timesArg
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isFinite(v))
        .map((time) => ({ label: `t${time.toFixed(1).padStart(6, '0')}`, time }))
    : film.beats
        .filter((beat) => !actArg || beat.actId === actArg)
        .flatMap((beat) =>
          beat.shots.map((shot, index) => {
            // sample late in the segment so the action and the line are under way
            const time = shot.start + (shot.end - shot.start) * 0.6;
            const suffix = beat.shots.length > 1 ? `_${String.fromCharCode(97 + index)}` : '';
            return { label: `${beat.id}${suffix}_${time.toFixed(1).padStart(6, '0')}`, time };
          }),
        );

  const viewportArg = args.find((a) => a.startsWith('--viewport='))?.slice('--viewport='.length);
  const [vw, vh] = (viewportArg ?? '1280x720').split('x').map(Number);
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

  try {
    const page = await browser.newPage({ viewport: { width: vw, height: vh } });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (!txt.includes('WebGL') && !txt.includes('GL_')) errors.push(`console: ${txt}`);
      }
    });
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('is-done'), null, {
      timeout: 150_000,
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(outDir, 'menu.png') });
    await page.addStyleTag({
      content: '#hud,#toast,#act-title{display:none!important} #subtitles{transition:none!important}',
    });

    await page.evaluate(() => {
      const w = window as unknown as {
        __INVENTARIO_LUNA__: { start: (t?: number) => void; pause: () => void };
      };
      w.__INVENTARIO_LUNA__.start(0);
      w.__INVENTARIO_LUNA__.pause();
    });
    await page.waitForTimeout(500);

    let index = 0;
    for (const target of targets) {
      index += 1;
      await page.evaluate((value) => {
        const w = window as unknown as { __INVENTARIO_LUNA__: { seek: (t: number) => void } };
        w.__INVENTARIO_LUNA__.seek(value);
      }, target.time);
      try {
        await page.waitForFunction(
          (time) => {
            const w = window as unknown as {
              __INVENTARIO_LUNA__?: { getState: () => { time: unknown; stage: unknown; duration: unknown } };
            };
            const s = w.__INVENTARIO_LUNA__?.getState();
            if (!s) return false;
            const expected = Math.min(Number(time), Number(s.duration) - 0.01);
            return Boolean(s.stage) && Math.abs(Number(s.time) - expected) < 1.6;
          },
          target.time,
          { timeout: 60_000 },
        );
      } catch {
        // screenshot comunque
      }
      await page.waitForTimeout(250);
      const filename = `${String(index).padStart(2, '0')}_${target.label}.png`;
      await page.screenshot({ path: path.join(outDir, filename) });
      console.log(`shot ${filename}`);
    }
    if (errors.length) {
      console.log(`ERRORI (${errors.length}):`);
      for (const e of errors.slice(0, 10)) console.log(' ', e);
    } else {
      console.log('Nessun errore JavaScript durante lo sweep.');
    }
  } finally {
    await browser.close();
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    if (server) server.kill('SIGTERM');
  });
