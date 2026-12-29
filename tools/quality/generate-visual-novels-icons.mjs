#!/usr/bin/env node
/**
 * Renders games/visual-novels/icon.svg to local PWA PNG icons and builds the
 * 1200x630 Open Graph image from the five Blender covers.
 * Uso: node tools/quality/generate-visual-novels-icons.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'games', 'visual-novels');
const OUT = join(DIR, 'icons');
const svg = readFileSync(join(DIR, 'icon.svg'), 'utf8');

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false]
]) {
  await page.setViewportSize({ width: size, height: size });
  const art = maskable ? size * 0.82 : size;
  const background = maskable ? '#0b0c1e' : 'transparent';
  await page.setContent(`<html><body style="margin:0;background:${background};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div>
  </body></html>`);
  await page.screenshot({ path: join(OUT, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await page.close();

const cover = (id) => `data:image/png;base64,${readFileSync(join(DIR, 'covers', `${id}.png`)).toString('base64')}`;
const logo = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; color: #f6f1e7; position: relative;
    background:
      radial-gradient(520px 420px at 8% -6%, rgba(123, 216, 230, .28), transparent 64%),
      radial-gradient(620px 470px at 98% 102%, rgba(217, 180, 106, .32), transparent 66%),
      radial-gradient(480px 360px at 80% 0%, rgba(151, 136, 255, .26), transparent 66%),
      linear-gradient(150deg, #0b0c1e 0%, #070812 52%, #1a1230 100%); }
  .grain { position: absolute; inset: 0; opacity: .15; background-image: radial-gradient(rgba(255,255,255,.5) .5px, transparent .6px); background-size: 4px 4px; }
  .frame { position: absolute; inset: 24px; border-radius: 32px; border: 1px solid rgba(255,255,255,.18);
    background: linear-gradient(145deg, rgba(255,255,255,.11), rgba(255,255,255,.03) 46%, rgba(255,255,255,.06));
    box-shadow: inset 0 1px 0 rgba(255,255,255,.32), 0 30px 80px rgba(0,0,0,.5);
    padding: 40px 46px 34px; display: flex; flex-direction: column; gap: 22px; }
  .top { display: flex; align-items: center; gap: 26px; }
  .logo { width: 118px; height: 118px; border-radius: 30px; flex: none; box-shadow: 0 18px 40px rgba(0,0,0,.4); }
  .eyebrow { margin: 0 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .24em; text-transform: uppercase; color: #f2d59b; }
  h1 { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 70px; line-height: .95; letter-spacing: -.02em; font-weight: 500;
    background: linear-gradient(108deg, #f6f1e7 10%, #f2d59b 44%, #e8a1b4 74%, #7bd8e6 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .sub { margin: 8px 0 0; font-size: 20px; color: #d3cabc; }
  .covers { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; flex: 1; }
  .cover { position: relative; border-radius: 14px; overflow: hidden; border: 1px solid rgba(255,255,255,.22); box-shadow: 0 14px 30px rgba(0,0,0,.38); background: #11101f; }
  .cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .cover span { position: absolute; left: 8px; bottom: 8px; padding: 3px 7px; border-radius: 999px; background: rgba(8,8,18,.72); border: 1px solid rgba(242,213,155,.4); font-size: 10px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #f2d59b; }
  .foot { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #b9b0c6; }
  .foot b { color: #f2d59b; font-weight: 800; }
</style></head><body>
  <div class="grain"></div>
  <div class="frame">
    <div class="top">
      <img class="logo" src="${logo}" alt="">
      <div>
        <p class="eyebrow">Teatro 3D · Cinque storie · Diorami in Blender</p>
        <h1>Visual Novels</h1>
        <p class="sub">Diorami modellati in Blender, personaggi animati, dialoghi IT/EN e finali multipli.</p>
      </div>
    </div>
    <div class="covers">
      <div class="cover"><img src="${cover('fidenza')}" alt=""><span>Fidenza</span></div>
      <div class="cover"><img src="${cover('aitale')}" alt=""><span>Ai Tale</span></div>
      <div class="cover"><img src="${cover('proust')}" alt=""><span>Proust</span></div>
      <div class="cover"><img src="${cover('karamazov')}" alt=""><span>Karamazov</span></div>
      <div class="cover"><img src="${cover('luca')}" alt=""><span>Luca</span></div>
    </div>
    <div class="foot"><span><b>5</b> storie · <b>3</b> finali ciascuna · IT/EN</span><span>Blender 5.3 · Three.js · PWA offline</span></div>
  </div>
</body></html>`;
const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await og.setContent(html, { waitUntil: 'load' });
await og.screenshot({ path: join(OUT, 'og-image.png') });
await browser.close();
console.log('wrote og-image.png');
