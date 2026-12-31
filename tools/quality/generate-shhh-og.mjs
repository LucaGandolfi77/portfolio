#!/usr/bin/env node
/**
 * Builds projects/shhh-reader/icons/og-image.png (1200x630) from the local
 * icon.svg using the Playwright Chromium already used by the E2E suite.
 * Uso: node tools/quality/generate-shhh-og.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'shhh-reader');
const logo = `data:image/svg+xml;base64,${readFileSync(join(DIR, 'icon.svg')).toString('base64')}`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; color: #f2f7ff;
    background:
      radial-gradient(560px 420px at 8% -4%, rgba(56, 217, 255, .34), transparent 64%),
      radial-gradient(620px 470px at 98% 104%, rgba(154, 124, 255, .4), transparent 66%),
      radial-gradient(420px 320px at 76% 4%, rgba(98, 245, 181, .16), transparent 66%),
      linear-gradient(150deg, #070a20 0%, #060818 52%, #0c0f2c 100%);
    position: relative; }
  .grain { position: absolute; inset: 0; opacity: .18; background-image: radial-gradient(rgba(255,255,255,.5) .5px, transparent .6px); background-size: 4px 4px; }
  .frame { position: absolute; inset: 26px; border-radius: 32px; border: 1px solid rgba(255,255,255,.18);
    background: linear-gradient(145deg, rgba(255,255,255,.12), rgba(255,255,255,.035) 46%, rgba(255,255,255,.06));
    box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 30px 80px rgba(0,0,0,.5);
    padding: 46px 52px; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
  .hero { display: flex; align-items: center; gap: 34px; position: relative; z-index: 1; }
  .logo { width: 146px; height: 146px; border-radius: 38px; box-shadow: 0 20px 46px rgba(50, 130, 255, .35); flex: none; }
  .eyebrow { margin: 0 0 10px; font-size: 14px; font-weight: 800; letter-spacing: .24em; text-transform: uppercase; color: #8eeeff; }
  h1 { margin: 0; font-size: 92px; line-height: .95; letter-spacing: .06em; font-weight: 900;
    background: linear-gradient(105deg, #f2f7ff 4%, #6ee7ff 42%, #a594ff 72%, #62f5b5 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent; }
  .sub { margin: 14px 0 0; font-size: 25px; color: #c3d2ef; letter-spacing: -.01em; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; position: relative; z-index: 1; }
  .chip { padding: 10px 16px; border-radius: 999px; border: 1px solid rgba(255,255,255,.2); background: rgba(4, 8, 26, .42); font-size: 15px; font-weight: 700; color: #dbe7ff; }
  .chip b { color: #6ee7ff; font-weight: 800; }
  .cards { display: flex; gap: 16px; position: relative; z-index: 1; }
  .card { flex: 1; padding: 18px 20px; border-radius: 22px; border: 1px solid rgba(255,255,255,.16);
    background: linear-gradient(145deg, rgba(255,255,255,.14), rgba(255,255,255,.045)); box-shadow: inset 0 1px 0 rgba(255,255,255,.28); }
  .card small { display: block; font-size: 11px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #8fa3c8; margin-bottom: 6px; }
  .card strong { font-size: 21px; letter-spacing: -.01em; }
  .card span { display: block; margin-top: 4px; font-size: 14px; color: #a9bbe0; }
  .foot { display: flex; justify-content: space-between; align-items: center; position: relative; z-index: 1; font-size: 13px; font-weight: 700; letter-spacing: .08em; color: #8fa3c8; text-transform: uppercase; }
  .wave { position: absolute; right: -70px; bottom: -110px; width: 520px; height: 520px; border-radius: 50%; border: 1px solid rgba(110,231,255,.22); box-shadow: 0 0 0 40px rgba(110,231,255,.04), 0 0 0 90px rgba(165,148,255,.04); }
</style></head><body>
  <div class="grain"></div>
  <div class="wave"></div>
  <div class="frame">
    <div class="hero">
      <img class="logo" src="${logo}" alt="">
      <div>
        <p class="eyebrow">Quiet reader · Liquid Glass · PWA offline</p>
        <h1>SHHH</h1>
        <p class="sub">Leggi in silenzio. Il rumore vela la pagina; la quiete la schiarisce.</p>
      </div>
    </div>
    <div class="chips">
      <div class="chip"><b>PDF</b> · ePub · TXT · MD · HTML</div>
      <div class="chip">Microfono <b>RMS → dB</b>, mai registrato</div>
      <div class="chip">Biblioteca <b>locale</b> · IndexedDB</div>
      <div class="chip">Soglia &amp; Dissolvenza · <b>IT/EN</b></div>
    </div>
    <div class="cards">
      <div class="card"><small>Biblioteca</small><strong>I tuoi libri, sul dispositivo</strong><span>Nessun upload, nessun account, nessuna pubblicità.</span></div>
      <div class="card"><small>Silenzio</small><strong>Vetro che si schiarisce</strong><span>La lettura torna chiara quando la stanza tace.</span></div>
      <div class="card"><small>Statistiche</small><strong>Quiete, streak e focus</strong><span>Minuti di lettura al riparo dal rumore.</span></div>
    </div>
    <div class="foot"><span>lucagandolfi77.github.io/portfolio/projects/shhh-reader</span><span>Locale · Offline · Zero tracking</span></div>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'load' });
await page.screenshot({ path: join(DIR, 'icons', 'og-image.png') });
await browser.close();
console.log('wrote icons/og-image.png');
