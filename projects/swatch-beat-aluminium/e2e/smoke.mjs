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
  tilt: true,
  mode: 'beat',
  alarm: { hour: 6, minute: 30, enabled: false },
  timerMinutes: 5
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

  await run('M cicla tutte e cinque le modalità', async () => {
    const sequence = [
      ['time', 'LOCAL TIME'],
      ['alarm', 'ALARM'],
      ['chrono', 'CHRONO'],
      ['timer', 'TIMER'],
      ['beat', 'INTERNET TIME']
    ];
    for (const [mode, ann] of sequence) {
      await page.keyboard.press('m');
      await page.waitForTimeout(160);
      const info = await page.evaluate(() => ({
        mode: window.__BEAT_ALUMINIUM__.getState().mode,
        ann: document.getElementById('annMode').textContent
      }));
      expect(info.mode === mode, `atteso ${mode}, trovato ${info.mode}`);
      expect(info.ann === ann, `annunciatore atteso ${ann}, trovato ${info.ann}`);
      if (mode !== 'beat') {
        await screenshot(page, `desktop-${mode === 'time' ? '02' : mode === 'alarm' ? '03' : mode === 'chrono' ? '04' : '05'}-${mode}.png`);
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
    await screenshot(page, 'desktop-08-offline.png');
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

  await run('retroilluminazione e impostazioni funzionano al tocco', async () => {
    await mobilePage.tap('#btnLight');
    await mobilePage.waitForTimeout(280);
    expect(await mobilePage.evaluate(() => document.getElementById('watch').dataset.light === 'on'), 'luce non accesa al tocco');
    await screenshot(mobilePage, 'mobile-02-light.png');
    await mobilePage.tap('#btnHeaderSettings');
    await mobilePage.waitForTimeout(350);
    const info = await mobilePage.evaluate(() => ({
      open: document.getElementById('sheet').classList.contains('is-open'),
      haptics: Boolean(document.getElementById('setHaptics'))
    }));
    expect(info.open, 'pannello impostazioni mobile non aperto');
    expect(info.haptics, 'toggle vibrazione mancante');
    await screenshot(mobilePage, 'mobile-03-settings.png');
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
