#!/usr/bin/env node
/**
 * Builds projects/casa-meridiana/icons/og-image.png (1200x630) from Blender
 * card renders using the Playwright Chromium already used by the E2E suite.
 * Uso: node tools/quality/generate-casa-meridiana-og.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'casa-meridiana');
const img = (id) => `data:image/png;base64,${readFileSync(join(DIR, 'renders', 'cards', `${id}.png`)).toString('base64')}`;
const logo = `data:image/svg+xml;base64,${readFileSync(join(DIR, 'icon.svg')).toString('base64')}`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: Georgia, serif; color: #f5eddb;
    background: radial-gradient(700px 420px at 12% 0%, rgba(213,178,91,.28), transparent 62%), radial-gradient(720px 480px at 92% 100%, rgba(32,114,88,.6), transparent 64%), linear-gradient(150deg,#0b2c24,#051310 58%,#0c1d1a); position: relative; }
  .frame { position: absolute; inset: 22px; border: 2px solid rgba(213,178,91,.65); border-radius: 26px; padding: 42px 50px; display: flex; flex-direction: column; justify-content: space-between; }
  .grid { position: absolute; inset: 0; opacity: .25; background-image: linear-gradient(rgba(213,178,91,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(213,178,91,.18) 1px, transparent 1px); background-size: 46px 46px; }
  .top { display: flex; gap: 22px; align-items: center; position: relative; z-index: 1; }
  .logo { width: 96px; height: 96px; border-radius: 24px; border: 1px solid rgba(213,178,91,.6); }
  .kicker { font: 700 15px Arial, sans-serif; letter-spacing: .28em; color: #c8a45a; margin: 0 0 8px; }
  h1 { margin: 0; font-size: 64px; letter-spacing: .1em; font-weight: 700; line-height: 1; }
  .sub { margin: 12px 0 0; font-size: 23px; color: #c6d0c9; }
  .watches { display: flex; justify-content: center; align-items: center; gap: 10px; position: relative; z-index: 1; margin-top: -6px; }
  .watch { width: 200px; height: 280px; display: grid; place-items: center; border-radius: 20px; background: radial-gradient(circle at 50% 45%, rgba(213,178,91,.2), rgba(6,22,20,.85) 72%); border: 1px solid rgba(213,178,91,.28); }
  .watch img { max-width: 100%; max-height: 100%; }
  .watch.big { width: 240px; height: 330px; border-color: rgba(213,178,91,.6); }
  .bottom { display: flex; justify-content: space-between; align-items: center; font: 700 15px Arial, sans-serif; letter-spacing: .1em; color: #c8a45a; text-transform: uppercase; position: relative; z-index: 1; }
</style></head><body>
  <div class="grid"></div>
  <div class="frame">
    <div class="top">
      <img class="logo" src="${logo}" alt="">
      <div>
        <p class="kicker">ATELIER DI OROLOGI · COLLEZIONE 01</p>
        <h1>CASA MERIDIANA</h1>
        <p class="sub">Undici orologi originali modellati in Blender, vivi nel browser.</p>
      </div>
    </div>
    <div class="watches">
      <div class="watch"><img src="${img('abisso-300')}" alt=""></div>
      <div class="watch"><img src="${img('pista-62')}" alt=""></div>
      <div class="watch big"><img src="${img('regolatore-60')}" alt=""></div>
      <div class="watch"><img src="${img('selene')}" alt=""></div>
      <div class="watch"><img src="${img('quarzo-84')}" alt=""></div>
    </div>
    <div class="bottom"><span>Blender · Three.js · PWA offline</span><span>Nessun marchio reale</span></div>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'load' });
await page.screenshot({ path: join(DIR, 'icons', 'og-image.png') });
await browser.close();
console.log('wrote icons/og-image.png');
