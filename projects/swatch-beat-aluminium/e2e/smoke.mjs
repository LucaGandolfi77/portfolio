#!/usr/bin/env node
/**
 * Smoke test end-to-end di Beat Aluminium (Playwright + Chrome headless).
 * Avvia un server statico locale, esercita i flussi principali della PWA e
 * salva gli screenshot in una cartella temporanea (o in --screenshots <dir>).
 *
 * Uso:
 *   node projects/swatch-beat-aluminium/e2e/smoke.mjs
 *   node projects/swatch-beat-aluminium/e2e/smoke.mjs --screenshots ./shots
 *
 * Richiede playwright-core (globale, in un progetto del repo o via
 * PLAYWRIGHT_CORE=/percorso/node_modules/playwright-core) e Chrome/Chromium
 * (CHROME_PATH opzionale).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(projectDir, '..', '..');
const argv = process.argv.slice(2);
const shotFlag = argv.indexOf('--screenshots');
const shotDir = shotFlag >= 0 ? path.resolve(argv[shotFlag + 1] || '.') : path.join(os.tmpdir(), 'beat-aluminium-e2e');
fs.mkdirSync(shotDir, { recursive: true });

function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_CORE) candidates.push(process.env.PLAYWRIGHT_CORE);
  candidates.push('playwright-core');
  for (const base of ['', 'tools/quality']) {
    candidates.push(path.join(repoRoot, base, 'node_modules', 'playwright-core'));
  }
  const projectsDir = path.join(repoRoot, 'projects');
  if (fs.existsSync(projectsDir)) {
    for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const mod = path.join(projectsDir, entry.name, 'node_modules', 'playwright-core');
      if (fs.existsSync(mod)) candidates.push(mod);
    }
  }
  for (const base of [path.join(projectDir, 'package.json'), path.join(repoRoot, 'package.json')]) {
    const req = createRequire(base);
    for (const candidate of candidates) {
      try {
        const pw = req(candidate);
        if (pw && pw.chromium) return pw;
      } catch {
        /* try next candidate */
      }
    }
  }
  throw new Error(
    'playwright-core non trovato. Esegui `npm i -D playwright-core` oppure imposta PLAYWRIGHT_CORE=/percorso/node_modules/playwright-core.'
  );
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  return candidates.find((file) => fs.existsSync(file));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

const failures = [];
const pageErrors = [];

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function run(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures.push({ name, message: error.message });
    console.error(`  ✗ ${name}\n    ${error.message}`);
  }
}

function watchPage(page, label) {
  page.on('pageerror', (error) => pageErrors.push(`[${label}] ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push(`[${label}] console: ${msg.text()}`);
  });
}

const server = http.createServer((req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '');
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(repoRoot, rel);
    if (!file.startsWith(repoRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache'
    });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end(String(error));
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/projects/swatch-beat-aluminium/`;

const { chromium } = loadPlaywright();
const chromePath = findChrome();
const browser = await chromium.launch({ headless: true, ...(chromePath ? { executablePath: chromePath } : {}) });

const defaultSaved = () => ({
  use24h: true,
  sound: false,
  haptics: false,
  tilt: false,
  mode: 'beat',
  alarm: { hour: 6, minute: 30, enabled: false },
  timerMinutes: 5,
  metronomeBpm: 120,
  worldCity: 0,
  runUnlocked: false,
  runBest: 0
});

const screenshot = async (page, name, options = {}) => {
  await page.screenshot({ path: path.join(shotDir, name), ...options });
};

let succeeded = false;
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript((seed) => {
    if (!localStorage.getItem('pf.swatchBeatAluminium.v1')) {
      localStorage.setItem('pf.swatchBeatAluminium.v1', JSON.stringify(seed));
    }
  }, defaultSaved());
  const page = await context.newPage();
  watchPage(page, 'desktop');
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
  await page.waitForTimeout(400);

  console.log('\nDesktop · modalità e display');

  await run('si apre in modalità beat con titolo e LCD Internet Time', async () => {
    const info = await page.evaluate(() => ({
      title: document.title,
      lang: document.documentElement.lang,
      state: window.__BEAT_ALUMINIUM__.getState(),
      ann: document.getElementById('annMode').textContent,
      sub: document.getElementById('lcdSub').textContent,
      digits: document.querySelectorAll('#lcdMain .seg-digit').length
    }));
    expect(info.title.includes('Beat Aluminium'), 'titolo inatteso');
    expect(info.lang === 'it', 'lang non italiano');
    expect(info.state.mode === 'beat', 'modalità iniziale errata');
    expect(info.ann === 'INTERNET TIME', 'annunciatore modalità errato');
    expect(info.sub.startsWith('BMT '), 'subline BMT mancante');
    expect(info.digits === 3, 'attesi 3 digit .beat');
  });
  await screenshot(page, 'desktop-01-beat.png');

  await run('M cicla tutte le nove modalità pubbliche', async () => {
    const sequence = [
      ['time', 'LOCAL TIME'],
      ['alarm', 'ALARM'],
      ['chrono', 'CHRONO'],
      ['timer', 'TIMER'],
      ['world', 'WORLD TIME'],
      ['date', 'CALENDARIO'],
      ['metronome', 'METRONOMO'],
      ['calc', 'CALC'],
      ['beat', 'INTERNET TIME']
    ];
    for (const [mode, ann] of sequence) {
      await page.keyboard.press('m');
      await page.waitForTimeout(180);
      const info = await page.evaluate(() => ({
        mode: window.__BEAT_ALUMINIUM__.getState().mode,
        ann: document.getElementById('annMode').textContent
      }));
      expect(info.mode === mode, `atteso ${mode}, trovato ${info.mode}`);
      expect(info.ann === ann, `annunciatore atteso ${ann}, trovato ${info.ann}`);
      if (mode !== 'beat') {
        await screenshot(page, `desktop-mode-${mode}.png`);
      }
    }
  });

  await run('light si accende, si spegne da sola dopo ~5.2s e si spegne subito con L', async () => {
    await page.keyboard.press('l');
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.getElementById('watch').dataset.light === 'on'), 'luce non accesa');
    await screenshot(page, 'desktop-06-light.png');
    await page.waitForTimeout(5400);
    expect(await page.evaluate(() => document.getElementById('watch').dataset.light === 'off'), 'luce non spenta automaticamente');
    await page.keyboard.press('l');
    await page.waitForTimeout(120);
    await page.keyboard.press('l');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => document.getElementById('watch').dataset.light === 'off'), 'luce non spenta con L');
  });

  await run('toggle suoni con S aggiorna lo stato e l’icona', async () => {
    await page.keyboard.press('s');
    await page.waitForTimeout(120);
    let info = await page.evaluate(() => ({
      sound: window.__BEAT_ALUMINIUM__.getState().settings.sound,
      pressed: document.getElementById('btnHeaderSound').getAttribute('aria-pressed')
    }));
    expect(info.sound === true && info.pressed === 'true', 'suoni non attivati');
    await page.keyboard.press('s');
    await page.waitForTimeout(120);
    info = await page.evaluate(() => ({
      sound: window.__BEAT_ALUMINIUM__.getState().settings.sound,
      pressed: document.getElementById('btnHeaderSound').getAttribute('aria-pressed')
    }));
    expect(info.sound === false && info.pressed === 'false', 'suoni non disattivati');
  });

  await run('chrono: avvio, pausa, reset e blocco reset in corsa', async () => {
    await page.click('#btnMode');
    await page.click('#btnMode');
    await page.click('#btnMode');
    await page.waitForTimeout(160);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode === 'chrono'), 'non in modalità chrono');
    await page.click('#btnStart');
    await page.waitForTimeout(320);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().chronoRunning === true), 'chrono non avviato');
    expect(await page.evaluate(() => document.getElementById('annRun').classList.contains('is-on')), 'annunciatore RUN spento');
    await page.click('#btnStart');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().chronoRunning === false), 'chrono non in pausa');
    await page.click('#btnReset');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => document.getElementById('lcdSub').textContent.includes('FERMO')), 'subline chrono non fermo');
  });

  await run('timer: durata con +, avvio/pausa e reimpostazione', async () => {
    await page.click('#btnMode');
    await page.waitForTimeout(160);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode === 'timer'), 'non in modalità timer');
    expect((await page.textContent('#contextLabel')).includes('5 MIN'), 'durata iniziale errata');
    await page.click('#ctxPlus');
    await page.waitForTimeout(120);
    expect((await page.textContent('#contextLabel')).includes('6 MIN'), 'ctxPlus non incrementa');
    await page.click('#btnStart');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().timerRunning === true), 'timer non avviato');
    expect((await page.textContent('#contextLabel')).includes('TIMER IN CORSO'), 'etichetta timer in corso mancante');
    await page.click('#btnStart');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().timerRunning === false), 'timer non in pausa');
    await page.click('#btnReset');
    await page.waitForTimeout(120);
    expect((await page.textContent('#lcdSub')).includes('PRONTO · DURATA 6 MIN'), 'timer non reimpostato');
  });

  await run('la modalità attiva persiste dopo il reload', async () => {
    await page.waitForTimeout(120);
    const before = await page.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      saved: JSON.parse(localStorage.getItem('pf.swatchBeatAluminium.v1')).mode
    }));
    expect(before.mode === 'timer' && before.saved === 'timer', 'modalità non salvata');
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      ann: document.getElementById('annMode').textContent
    }));
    expect(after.mode === 'timer' && after.ann === 'TIMER', 'modalità non ripristinata');
  });

  console.log('\nDesktop · nuove modalità e vista 3D');

  await run('WORLD TIME: città con + / START e ritorno a Roma con RESET', async () => {
    await page.click('#btnMode');
    await page.waitForTimeout(200);
    let info = await page.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      ann: document.getElementById('annMode').textContent,
      sub: document.getElementById('lcdSub').textContent,
      ctx: document.getElementById('contextLabel').textContent
    }));
    expect(info.mode === 'world' && info.ann === 'WORLD TIME', 'modalità world non attiva');
    expect(info.sub.includes('ROMA') && info.sub.includes('UTC+1'), 'Roma/UTC+1 mancante');
    expect(info.ctx.includes('ROMA'), 'etichetta città errata');
    await screenshot(page, 'desktop-mode-world.png');
    await page.click('#ctxPlus');
    await page.waitForTimeout(150);
    info = await page.evaluate(() => ({
      sub: document.getElementById('lcdSub').textContent,
      city: window.__BEAT_ALUMINIUM__.getState().settings.worldCity
    }));
    expect(info.city === 1 && info.sub.includes('LONDRA') && info.sub.includes('UTC+0'), '+ non passa a Londra');
    await page.click('#btnStart');
    await page.waitForTimeout(150);
    expect((await page.textContent('#lcdSub')).includes('NEW YORK'), 'START non passa a New York');
    await page.click('#btnReset');
    await page.waitForTimeout(150);
    info = await page.evaluate(() => ({
      sub: document.getElementById('lcdSub').textContent,
      city: window.__BEAT_ALUMINIUM__.getState().settings.worldCity
    }));
    expect(info.city === 0 && info.sub.includes('ROMA'), 'RESET non torna a Roma');
  });

  await run('CALENDARIO: data, settimana ISO e giorno dell’anno con START/RESET', async () => {
    await page.click('#btnMode');
    await page.waitForTimeout(180);
    let info = await page.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      ann: document.getElementById('annMode').textContent,
      sub: document.getElementById('lcdSub').textContent,
      detail: window.__BEAT_ALUMINIUM__.getState().dateDetail
    }));
    expect(info.mode === 'date' && info.ann === 'CALENDARIO', 'modalità date non attiva');
    expect(info.sub.includes('SETT ') && !info.detail, 'subline calendario errata');
    await screenshot(page, 'desktop-mode-date.png');
    await page.click('#btnStart');
    await page.waitForTimeout(180);
    info = await page.evaluate(() => ({
      detail: window.__BEAT_ALUMINIUM__.getState().dateDetail,
      sub: document.getElementById('lcdSub').textContent
    }));
    expect(info.detail && info.sub.startsWith('GIORNO '), 'dettaglio giorno dell’anno mancante');
    await screenshot(page, 'desktop-mode-date-detail.png');
    await page.click('#btnReset');
    await page.waitForTimeout(150);
    info = await page.evaluate(() => ({
      detail: window.__BEAT_ALUMINIUM__.getState().dateDetail,
      sub: document.getElementById('lcdSub').textContent
    }));
    expect(!info.detail && info.sub.includes('SETT '), 'RESET non torna alla data');
  });

  await run('METRONOMO: BPM, avvio/ferma e reset a 120', async () => {
    await page.click('#btnMode');
    await page.waitForTimeout(180);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode === 'metronome'), 'modalità metronome non attiva');
    expect((await page.textContent('#contextLabel')).includes('120 BPM'), 'BPM iniziale errato');
    await page.click('#ctxPlus');
    await page.click('#ctxPlus');
    await page.waitForTimeout(120);
    expect((await page.textContent('#contextLabel')).includes('122 BPM'), 'ctxPlus non aumenta i BPM');
    await page.click('#btnStart');
    await page.waitForTimeout(680);
    let info = await page.evaluate(() => ({
      running: window.__BEAT_ALUMINIUM__.getState().metronomeRunning,
      sub: document.getElementById('lcdSub').textContent,
      runOn: document.getElementById('annRun').classList.contains('is-on')
    }));
    expect(info.running && info.runOn, 'metronomo non avviato');
    expect(/BATTERE [1-4]\/4 · 122 BPM/.test(info.sub), `subline metronomo inattesa: ${info.sub}`);
    await screenshot(page, 'desktop-mode-metronome.png');
    await page.click('#btnStart');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().metronomeRunning === false), 'metronomo non fermato');
    await page.click('#btnReset');
    await page.waitForTimeout(150);
    info = await page.evaluate(() => ({
      bpm: window.__BEAT_ALUMINIUM__.getState().settings.metronomeBpm,
      sub: document.getElementById('lcdSub').textContent
    }));
    expect(info.bpm === 120 && info.sub.includes('START PER AVVIARE'), 'reset metronomo errato');
  });

  await run('CALCOLATRICE: keypad, concatenazione, tastiera, errore e clear', async () => {
    await page.click('#btnMode');
    await page.waitForTimeout(180);
    let info = await page.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      padHidden: document.getElementById('calcPad').hidden,
      ctxHidden: document.getElementById('contextRow').hidden
    }));
    expect(info.mode === 'calc' && !info.padHidden && info.ctxHidden, 'modalità calc/keypad errata');
    const clickCalc = async (key) => {
      await page.click(`#calcPad [data-calc="${key}"]`);
      await page.waitForTimeout(60);
    };
    await clickCalc('1');
    await clickCalc('2');
    await clickCalc('+');
    await clickCalc('7');
    expect((await page.textContent('#lcdSub')).includes('CALCOLO · 12 + 7'), 'subline espressione mancante');
    await clickCalc('=');
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().calc.current === '19'), '12+7 != 19');
    await screenshot(page, 'desktop-mode-calc.png');
    await clickCalc('C');
    await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    for (const key of ['4', '2', '*', '2', 'Enter']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(50);
    }
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().calc.current === '84'), 'tastiera 42*2 != 84');
    await clickCalc('9');
    await clickCalc('/');
    await clickCalc('0');
    await clickCalc('=');
    info = await page.evaluate(() => ({
      error: window.__BEAT_ALUMINIUM__.getState().calc.error,
      dashes: document.querySelectorAll('#lcdMain .seg-dash').length,
      sub: document.getElementById('lcdSub').textContent
    }));
    expect(info.error && info.dashes === 8 && info.sub.includes('ERRORE'), 'errore divisione per zero non mostrato');
    await screenshot(page, 'desktop-mode-calc-error.png');
    await clickCalc('C');
    info = await page.evaluate(() => ({ calc: window.__BEAT_ALUMINIUM__.getState().calc, sub: document.getElementById('lcdSub').textContent }));
    expect(!info.calc.error && info.calc.current === '0' && info.sub.includes('MAX 8 CIFRE'), 'C non azzera la calcolatrice');
  });

  await run('Vista 3D: apertura, frame, rotazione, auto-spin e UFO easter egg', async () => {
    await page.click('#btnStudioTop');
    await page.waitForTimeout(420);
    let info = await page.evaluate(() => {
      const img = document.getElementById('studioFrame');
      return {
        open: window.__BEAT_ALUMINIUM__.getState().studioOpen,
        hidden: document.getElementById('studio').hidden,
        src: img.getAttribute('src'),
        naturalWidth: img.naturalWidth,
        title: document.getElementById('studioTitle').textContent,
        frame: Number(document.getElementById('studioStage').getAttribute('aria-valuenow'))
      };
    });
    expect(info.open && !info.hidden, 'studio 3D non aperto');
    expect(/beat-\d\d\.png$/.test(info.src) && info.naturalWidth === 360, 'frame watch non caricato');
    expect(info.title === 'Beat Aluminium', 'titolo studio errato');
    await screenshot(page, 'desktop-studio-3d.png');
    await page.click('#btnStudioSpin');
    await page.waitForTimeout(120);
    const paused = await page.evaluate(() => ({
      frame: Number(document.getElementById('studioStage').getAttribute('aria-valuenow')),
      pressed: document.getElementById('btnStudioSpin').getAttribute('aria-pressed')
    }));
    expect(paused.pressed === 'false', 'pulsante auto-rotazione non mette in pausa');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(120);
    info = await page.evaluate(() => ({
      frame: Number(document.getElementById('studioStage').getAttribute('aria-valuenow')),
      pressed: document.getElementById('btnStudioSpin').getAttribute('aria-pressed')
    }));
    expect(info.frame === (paused.frame + 1) % 24, 'ArrowRight non avanza di un frame');
    expect(info.pressed === 'false', 'ArrowRight non mantiene la pausa');
    await page.click('#btnStudioNext');
    await page.waitForTimeout(120);
    const afterNext = await page.evaluate(() => Number(document.getElementById('studioStage').getAttribute('aria-valuenow')));
    expect(afterNext === (paused.frame + 2) % 24, 'pulsante → non avanza');
    await page.click('#btnStudioSpin');
    await page.waitForTimeout(420);
    info = await page.evaluate(() => ({
      frame: Number(document.getElementById('studioStage').getAttribute('aria-valuenow')),
      pressed: document.getElementById('btnStudioSpin').getAttribute('aria-pressed')
    }));
    expect(info.pressed === 'true' && info.frame !== (paused.frame + 2) % 24, 'auto-rotazione non ripartita');
    for (let i = 0; i < 5; i += 1) {
      await page.click('#studioStage', { position: { x: 180, y: 180 } });
      await page.waitForTimeout(70);
    }
    await page.waitForTimeout(300);
    info = await page.evaluate(() => ({
      ufo: window.__BEAT_ALUMINIUM__.getState().studioUfo,
      title: document.getElementById('studioTitle').textContent,
      src: document.getElementById('studioFrame').getAttribute('src'),
      badge: document.getElementById('studioBadge').textContent,
      naturalWidth: document.getElementById('studioFrame').naturalWidth
    }));
    expect(info.ufo && info.title === 'Y2K UFO', 'easter egg UFO non attivato');
    expect(/ufo-\d\d\.png$/.test(info.src) && info.naturalWidth === 320, 'frame UFO non caricato');
    expect(info.badge.includes('EASTER EGG'), 'badge UFO mancante');
    await screenshot(page, 'desktop-studio-ufo.png');
    await page.click('#btnCloseStudio');
    await page.waitForTimeout(150);
    info = await page.evaluate(() => ({
      open: window.__BEAT_ALUMINIUM__.getState().studioOpen,
      hidden: document.getElementById('studio').hidden
    }));
    expect(!info.open && info.hidden, 'studio 3D non chiuso');
  });

  await run('impostazioni: apertura, toggle vibrazione/24h e chiusura con Esc', async () => {
    await page.click('#btnHeaderSettings');
    await page.waitForTimeout(320);
    let info = await page.evaluate(() => ({
      open: document.getElementById('sheet').classList.contains('is-open'),
      hidden: document.getElementById('sheet').getAttribute('aria-hidden')
    }));
    expect(info.open && info.hidden === 'false', 'pannello impostazioni non aperto');
    await screenshot(page, 'desktop-07-settings.png');
    expect(await page.evaluate(() => !document.getElementById('setHaptics').checked), 'haptics dovrebbe partire spento');
    await page.click('#setHaptics');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().settings.haptics === true), 'toggle vibrazione non salvato');
    await page.click('#setHaptics');
    await page.click('#setUse24h');
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().settings.use24h === false), 'toggle 24h non applicato');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    info = await page.evaluate(() => ({
      open: document.getElementById('sheet').classList.contains('is-open'),
      hidden: document.getElementById('sheet').getAttribute('aria-hidden')
    }));
    expect(!info.open && info.hidden === 'true', 'pannello impostazioni non chiuso');
  });

  await run('service worker e ricarica offline dalla cache', async () => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
      await page.waitForTimeout(300);
    }
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'service worker non controlla la pagina');
    const before = await page.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode);
    await context.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
    await page.waitForTimeout(450);
    const info = await page.evaluate(() => ({
      title: document.title,
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      offline: document.getElementById('offlineText').textContent,
      bg: getComputedStyle(document.body).backgroundColor,
      lcdVisible: document.getElementById('lcd').getBoundingClientRect().width > 0
    }));
    expect(info.title.includes('Beat Aluminium'), 'titolo mancante offline');
    expect(info.mode === before, 'modalità persa offline');
    expect(info.offline === 'Modalità offline', 'pillola offline non aggiornata');
    expect(info.bg === 'rgb(9, 11, 14)', 'CSS non caricato offline');
    expect(info.lcdVisible, 'LCD non visibile offline');
    expect(await page.evaluate(() => !document.getElementById('calcPad').hidden), 'keypad calcolatrice non disponibile offline');
    await screenshot(page, 'desktop-08-offline.png');
    await page.click('#btnStudioTop');
    await page.waitForTimeout(650);
    const offlineStudio = await page.evaluate(() => {
      const img = document.getElementById('studioFrame');
      return {
        open: window.__BEAT_ALUMINIUM__.getState().studioOpen,
        src: img.getAttribute('src'),
        naturalWidth: img.naturalWidth
      };
    });
    expect(offlineStudio.open && /beat-\d\d\.png$/.test(offlineStudio.src), 'studio 3D non apribile offline');
    expect(offlineStudio.naturalWidth === 360, 'frame 3D non caricato dalla cache offline');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    await context.setOffline(false);
  });

  await context.close();

  console.log('\nDesktop · sveglia, snooze e stop');

  const alarmDueSaved = () => {
    const now = new Date();
    return {
      ...defaultSaved(),
      sound: false,
      tilt: false,
      alarm: { hour: now.getHours(), minute: now.getMinutes(), enabled: true }
    };
  };

  const snoozeContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await snoozeContext.addInitScript((seed) => {
    if (!localStorage.getItem('pf.swatchBeatAluminium.v1')) {
      localStorage.setItem('pf.swatchBeatAluminium.v1', JSON.stringify(seed));
    }
  }, alarmDueSaved());
  const snoozePage = await snoozeContext.newPage();
  watchPage(snoozePage, 'snooze');
  await snoozePage.goto(base, { waitUntil: 'load' });
  await snoozePage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
  await snoozePage.waitForTimeout(600);

  await run('la sveglia all’ora corrente suona con LCD ambra', async () => {
    const info = await snoozePage.evaluate(() => ({
      ringing: window.__BEAT_ALUMINIUM__.getState().ringing,
      attr: document.getElementById('watch').dataset.ringing,
      bg: getComputedStyle(document.getElementById('lcd')).backgroundImage
    }));
    expect(info.ringing === 'alarm', `sveglia non in suoneria: ${info.ringing}`);
    expect(info.attr === 'on', 'attributo ringing non attivo');
    expect(info.bg.includes('255, 188, 98'), 'LCD non in colore ambra');
  });
  await screenshot(snoozePage, 'desktop-09-ringing.png');

  await run('START durante la suoneria attiva lo snooze di 5 minuti', async () => {
    const before = Date.now();
    // La cassa vibra durante la suoneria: salta il controllo di stabilità di Playwright.
    await snoozePage.click('#btnStart', { force: true });
    await snoozePage.waitForTimeout(220);
    const info = await snoozePage.evaluate(() => ({
      state: window.__BEAT_ALUMINIUM__.getState(),
      toast: document.getElementById('toast').textContent,
      snoozeStorage: Number(sessionStorage.getItem('pf.swatchBeatAluminium.snooze'))
    }));
    expect(info.state.ringing === null, 'suoneria non fermata dallo snooze');
    expect(info.state.snoozeUntil > before + 4 * 60000, 'snooze non impostato a ~5 minuti');
    expect(info.state.snoozeUntil <= before + 5 * 60000 + 5000, 'snooze troppo lontano');
    expect(info.toast.includes('rinviata'), 'toast snooze mancante');
    expect(info.snoozeStorage === info.state.snoozeUntil, 'snooze non salvato in sessione');
  });

  await run('la modalità alarm mostra SNOOZE e il dock aggiornato; sopravvive al reload', async () => {
    await snoozePage.click('#btnMode');
    await snoozePage.waitForTimeout(120);
    await snoozePage.click('#btnMode');
    await snoozePage.waitForTimeout(200);
    let info = await snoozePage.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      sub: document.getElementById('lcdSub').textContent,
      ctx: document.getElementById('contextLabel').textContent,
      ctxHidden: document.getElementById('contextRow').hidden,
      hintStart: document.getElementById('hintStart').textContent
    }));
    expect(info.mode === 'alarm', 'non in modalità alarm');
    expect(info.sub.includes('SNOOZE · '), 'subline snooze mancante');
    expect(!info.ctxHidden && info.ctx.startsWith('SNOOZE · '), 'riga contestuale snooze mancante');
    await screenshot(snoozePage, 'desktop-10-snooze.png');
    const until = await snoozePage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().snoozeUntil);
    await snoozePage.reload({ waitUntil: 'load' });
    await snoozePage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
    await snoozePage.waitForTimeout(350);
    info = await snoozePage.evaluate(() => ({
      state: window.__BEAT_ALUMINIUM__.getState(),
      sub: document.getElementById('lcdSub').textContent
    }));
    expect(info.state.mode === 'alarm', 'modalità alarm non persistita');
    expect(info.state.ringing === null, 'la sveglia è ripartita durante lo snooze');
    expect(info.state.snoozeUntil === until, 'snooze perso dopo il reload');
    expect(info.sub.includes('SNOOZE · '), 'subline snooze persa dopo il reload');
  });

  await run('disattivare la sveglia annulla lo snooze', async () => {
    await snoozePage.click('#btnStart');
    await snoozePage.waitForTimeout(200);
    const info = await snoozePage.evaluate(() => ({
      state: window.__BEAT_ALUMINIUM__.getState(),
      sub: document.getElementById('lcdSub').textContent,
      snoozeStorage: sessionStorage.getItem('pf.swatchBeatAluminium.snooze')
    }));
    expect(info.state.settings.alarm.enabled === false, 'sveglia ancora attiva');
    expect(info.state.snoozeUntil === 0, 'snooze non annullato');
    expect(info.sub.includes('SPENTA'), 'subline sveglia spenta mancante');
    expect(info.snoozeStorage === null, 'snooze ancora in sessione');
  });
  await snoozeContext.close();

  const stopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await stopContext.addInitScript((seed) => {
    localStorage.setItem('pf.swatchBeatAluminium.v1', JSON.stringify(seed));
  }, alarmDueSaved());
  const stopPage = await stopContext.newPage();
  watchPage(stopPage, 'stop');
  await stopPage.goto(base, { waitUntil: 'load' });
  await stopPage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
  await stopPage.waitForTimeout(550);
  await run('un pulsante diverso da START ferma la suoneria senza cambiare modalità', async () => {
    expect(await stopPage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().ringing === 'alarm'), 'sveglia non partita');
    await stopPage.click('#btnMode', { force: true });
    await stopPage.waitForTimeout(220);
    const info = await stopPage.evaluate(() => ({
      state: window.__BEAT_ALUMINIUM__.getState(),
      toast: document.getElementById('toast').textContent
    }));
    expect(info.state.ringing === null, 'suoneria non fermata');
    expect(info.state.mode === 'beat', 'la modalità è cambiata invece di fermare solo la sveglia');
    expect(info.toast.includes('Sveglia fermata'), 'toast di arresto mancante');
  });
  await stopContext.close();

  console.log('\nEaster egg · 04:20, party e Beat Run');

  const eggContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await eggContext.addInitScript((seed) => {
    if (!localStorage.getItem('pf.swatchBeatAluminium.v1')) {
      localStorage.setItem('pf.swatchBeatAluminium.v1', JSON.stringify(seed));
    }
  }, { ...defaultSaved(), mode: 'alarm', alarm: { hour: 6, minute: 30, enabled: true } });
  const eggPage = await eggContext.newPage();
  watchPage(eggPage, 'egg');
  await eggPage.goto(base, { waitUntil: 'load' });
  await eggPage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
  await eggPage.waitForTimeout(350);

  await run('sveglia 04:20 mostra NICE · 04:20', async () => {
    expect(await eggPage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode === 'alarm'), 'non in modalità alarm');
    await eggPage.click('#btnReset');
    await eggPage.waitForTimeout(140);
    await eggPage.evaluate(() => window.__BEAT_ALUMINIUM__.adjust(-2));
    await eggPage.waitForTimeout(120);
    expect((await eggPage.textContent('#lcdSub')).includes('MODIFICA ORE'), 'non in modifica ore');
    await eggPage.click('#btnReset');
    await eggPage.waitForTimeout(140);
    await eggPage.evaluate(() => window.__BEAT_ALUMINIUM__.adjust(-10));
    await eggPage.waitForTimeout(200);
    let info = await eggPage.evaluate(() => ({
      alarm: window.__BEAT_ALUMINIUM__.getState().settings.alarm,
      toast: document.getElementById('toast').textContent,
      edit: window.__BEAT_ALUMINIUM__.getState().alarmEdit
    }));
    expect(info.edit === 'minute', 'non in modifica minuti');
    expect(info.alarm.hour === 4 && info.alarm.minute === 20, 'sveglia non impostata a 04:20');
    expect(info.toast.includes('NICE'), 'toast NICE mancante');
    await eggPage.click('#btnReset');
    await eggPage.waitForTimeout(180);
    info = await eggPage.evaluate(() => ({
      sub: document.getElementById('lcdSub').textContent,
      edit: window.__BEAT_ALUMINIUM__.getState().alarmEdit
    }));
    expect(info.edit === null && info.sub === 'NICE · 04:20', `subline NICE errata: ${info.sub}`);
    await screenshot(eggPage, 'desktop-egg-0420.png');
  });

  await run('7 tocchi sulla lunetta attivano Party Beat', async () => {
    for (let i = 0; i < 7; i += 1) {
      await eggPage.click('#case', { position: { x: 196, y: 24 } });
      await eggPage.waitForTimeout(65);
    }
    await eggPage.waitForTimeout(220);
    const info = await eggPage.evaluate(() => ({
      party: window.__BEAT_ALUMINIUM__.getState().party,
      attr: document.getElementById('watch').dataset.party,
      toast: document.getElementById('toast').textContent,
      lcdAnim: getComputedStyle(document.getElementById('lcd')).animationName
    }));
    expect(info.party && info.attr === 'on', 'party mode non attiva');
    expect(info.toast.includes('PARTY BEAT'), 'toast party mancante');
    expect(info.lcdAnim.includes('partyHue'), 'animazione party non applicata');
    await screenshot(eggPage, 'desktop-egg-party.png');
  });
  await eggContext.close();

  const runContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await runContext.addInitScript((seed) => {
    if (!localStorage.getItem('pf.swatchBeatAluminium.v1')) {
      localStorage.setItem('pf.swatchBeatAluminium.v1', JSON.stringify(seed));
    }
  }, defaultSaved());
  const runPage = await runContext.newPage();
  watchPage(runPage, 'run');
  await runPage.goto(base, { waitUntil: 'load' });
  await runPage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
  await runPage.waitForTimeout(350);

  await run('codice Konami sblocca BEAT RUN giocabile', async () => {
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
      await runPage.keyboard.press(key);
      await runPage.waitForTimeout(35);
    }
    await runPage.waitForTimeout(420);
    let info = await runPage.evaluate(() => ({
      state: window.__BEAT_ALUMINIUM__.getState(),
      ann: document.getElementById('annMode').textContent,
      sub: document.getElementById('lcdSub').textContent,
      gameHidden: document.getElementById('lcdGame').hidden,
      isGame: document.getElementById('lcd').classList.contains('is-game')
    }));
    expect(info.state.mode === 'run', `modalità run non attiva: ${info.state.mode}`);
    expect(info.state.settings.runUnlocked === true, 'run non sbloccato');
    expect(info.ann === 'BEAT RUN' && info.sub.startsWith('SCORE 000'), 'LCD Beat Run errato');
    expect(!info.gameHidden && info.isGame, 'canvas gioco non visibile');
    await screenshot(runPage, 'desktop-run.png');
    await runPage.keyboard.press('Space');
    await runPage.waitForTimeout(150);
    expect(await runPage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().runOver === false), 'salto non riuscito');
    let over = false;
    for (let i = 0; i < 48; i += 1) {
      await runPage.waitForTimeout(250);
      if (await runPage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().runOver)) {
        over = true;
        break;
      }
    }
    expect(over, 'il gioco non termina con collisione');
    info = await runPage.evaluate(() => ({
      sub: document.getElementById('lcdSub').textContent,
      over: window.__BEAT_ALUMINIUM__.getState().runOver,
      hint: document.getElementById('hintStart').textContent
    }));
    expect(info.over && info.sub.includes('GAME OVER'), 'stato game over errato');
    expect(info.hint === 'ricomincia', 'hint game over errato');
    await screenshot(runPage, 'desktop-run-gameover.png');
    await runPage.keyboard.press('Space');
    await runPage.waitForTimeout(220);
    info = await runPage.evaluate(() => ({
      over: window.__BEAT_ALUMINIUM__.getState().runOver,
      score: window.__BEAT_ALUMINIUM__.getState().runScore
    }));
    expect(!info.over && info.score === 0, 'restart di Beat Run errato');
  });

  await run('BEAT RUN resta nel ciclo modalità e sopravvive al reload', async () => {
    await runPage.keyboard.press('m');
    await runPage.waitForTimeout(160);
    expect(await runPage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode === 'beat'), 'da run non torna a beat');
    for (let i = 0; i < 9; i += 1) {
      await runPage.keyboard.press('m');
      await runPage.waitForTimeout(60);
    }
    expect(await runPage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().mode === 'run'), 'run non presente nel ciclo');
    await runPage.reload({ waitUntil: 'load' });
    await runPage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
    await runPage.waitForTimeout(280);
    const info = await runPage.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      unlocked: window.__BEAT_ALUMINIUM__.getState().settings.runUnlocked,
      ann: document.getElementById('annMode').textContent,
      gameHidden: document.getElementById('lcdGame').hidden
    }));
    expect(info.mode === 'run' && info.unlocked, 'run non persiste dopo reload');
    expect(info.ann === 'BEAT RUN' && !info.gameHidden, 'Beat Run non attivo dopo reload');
  });
  await runContext.close();

  console.log('\nMobile · layout e interazioni touch');

  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  await mobileContext.addInitScript((seed) => {
    if (!localStorage.getItem('pf.swatchBeatAluminium.v1')) {
      localStorage.setItem('pf.swatchBeatAluminium.v1', JSON.stringify(seed));
    }
  }, defaultSaved());
  const mobilePage = await mobileContext.newPage();
  watchPage(mobilePage, 'mobile');
  await mobilePage.goto(base, { waitUntil: 'load' });
  await mobilePage.waitForFunction(() => Boolean(window.__BEAT_ALUMINIUM__));
  await mobilePage.waitForTimeout(450);

  await run('layout mobile senza overflow orizzontale e LCD contenuto', async () => {
    const info = await mobilePage.evaluate(() => {
      const main = document.getElementById('lcdMain');
      const box = document.getElementById('watch').getBoundingClientRect();
      return {
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        lcdOverflow: main.scrollWidth > main.clientWidth + 1,
        watchWidth: box.width,
        watchHeight: box.height
      };
    });
    expect(info.scrollW <= info.clientW, `overflow orizzontale: ${info.scrollW} > ${info.clientW}`);
    expect(!info.lcdOverflow, 'LCD in overflow');
    expect(info.watchWidth > 250 && info.watchHeight > 350, 'orologio troppo piccolo su mobile');
  });
  await screenshot(mobilePage, 'mobile-01-beat.png', { fullPage: true });

  await run('retroilluminazione, impostazioni e calcolatrice funzionano al tocco', async () => {
    await mobilePage.tap('#btnLight');
    await mobilePage.waitForTimeout(280);
    expect(await mobilePage.evaluate(() => document.getElementById('watch').dataset.light === 'on'), 'luce non accesa al tocco');
    await screenshot(mobilePage, 'mobile-02-light.png');
    await mobilePage.tap('#btnHeaderSettings');
    await mobilePage.waitForTimeout(350);
    let info = await mobilePage.evaluate(() => ({
      open: document.getElementById('sheet').classList.contains('is-open'),
      haptics: Boolean(document.getElementById('setHaptics'))
    }));
    expect(info.open, 'pannello impostazioni mobile non aperto');
    expect(info.haptics, 'toggle vibrazione mancante');
    await screenshot(mobilePage, 'mobile-03-settings.png');
    await mobilePage.tap('#btnCloseSheet');
    await mobilePage.waitForTimeout(320);
    // da beat a calc: 8 tocchi sul pulsante MODE del dock
    for (let i = 0; i < 8; i += 1) {
      await mobilePage.tap('#dockModeBtn');
      await mobilePage.waitForTimeout(90);
    }
    info = await mobilePage.evaluate(() => ({
      mode: window.__BEAT_ALUMINIUM__.getState().mode,
      padHidden: document.getElementById('calcPad').hidden,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth
    }));
    expect(info.mode === 'calc' && !info.padHidden, 'calc non attiva su mobile');
    expect(info.scrollW <= info.clientW, 'overflow orizzontale in calc mobile');
    await mobilePage.tap('#calcPad [data-calc="7"]');
    await mobilePage.tap('#calcPad [data-calc="+"]');
    await mobilePage.tap('#calcPad [data-calc="8"]');
    await mobilePage.tap('#calcPad [data-calc="="]');
    await mobilePage.waitForTimeout(150);
    expect(await mobilePage.evaluate(() => window.__BEAT_ALUMINIUM__.getState().calc.current === '15'), 'keypad touch 7+8 != 15');
    await screenshot(mobilePage, 'mobile-04-calc.png', { fullPage: true });
  });

  await run('vista 3D e UFO raggiungibili al tocco su mobile', async () => {
    await mobilePage.tap('#btnStudioTop');
    await mobilePage.waitForTimeout(450);
    let info = await mobilePage.evaluate(() => {
      const panel = document.querySelector('.studio__panel').getBoundingClientRect();
      const img = document.getElementById('studioFrame');
      return {
        open: window.__BEAT_ALUMINIUM__.getState().studioOpen,
        hidden: document.getElementById('studio').hidden,
        naturalWidth: img.naturalWidth,
        panelWidth: Math.round(panel.width),
        clientW: document.documentElement.clientWidth,
        scrollW: document.documentElement.scrollWidth
      };
    });
    expect(info.open && !info.hidden && info.naturalWidth === 360, 'studio 3D mobile non aperto');
    expect(info.panelWidth <= info.clientW && info.scrollW <= info.clientW, 'studio 3D overflow su mobile');
    await screenshot(mobilePage, 'mobile-05-studio.png');
    for (let i = 0; i < 5; i += 1) {
      await mobilePage.tap('#studioStage', { position: { x: 120, y: 120 } });
      await mobilePage.waitForTimeout(70);
    }
    await mobilePage.waitForTimeout(250);
    info = await mobilePage.evaluate(() => ({
      ufo: window.__BEAT_ALUMINIUM__.getState().studioUfo,
      src: document.getElementById('studioFrame').getAttribute('src')
    }));
    expect(info.ufo && /ufo-\d\d\.png$/.test(info.src), 'UFO non attivato al tocco');
    await mobilePage.tap('#btnCloseStudio');
    await mobilePage.waitForTimeout(160);
    expect(await mobilePage.evaluate(() => document.getElementById('studio').hidden), 'studio 3D mobile non chiuso');
  });
  await mobileContext.close();

  await run('nessun errore JavaScript o di console durante i flussi', async () => {
    expect(pageErrors.length === 0, pageErrors.join(' | '));
  });

  succeeded = failures.length === 0;
} finally {
  await browser.close();
  server.close();
}

console.log(`\nScreenshot: ${shotDir}`);
if (failures.length) {
  console.error(`${failures.length} verifica/e fallite.`);
  process.exitCode = 1;
} else if (succeeded) {
  console.log('Smoke E2E superato.');
}
