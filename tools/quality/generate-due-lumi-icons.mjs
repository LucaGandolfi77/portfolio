#!/usr/bin/env node
/**
 * Renders projects/due-lumi/icon.svg to local PWA PNG icons and composes the
 * Open Graph image from the Blender still, using Playwright Chromium.
 * Uso: node tools/quality/generate-due-lumi-icons.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'due-lumi');
const OUT = join(DIR, 'icons');
const svg = readFileSync(join(DIR, 'icon.svg'), 'utf8');
const ogArt = readFileSync(join(DIR, 'assets', 'blender', 'og.webp')).toString('base64');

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
  const background = maskable ? '#060a14' : 'transparent';
  await page.setContent(`<html><body style="margin:0;background:${background};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div>
  </body></html>`);
  await page.screenshot({ path: join(OUT, name), omitBackground: !maskable });
  console.log('wrote', name);
}

await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#060a14;font-family:Georgia,'Times New Roman',serif">
  <img src="data:image/webp;base64,${ogArt}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
  <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,8,18,.88) 0%,rgba(4,8,18,.55) 46%,rgba(4,8,18,.05) 80%)"></div>
  <div style="position:absolute;left:64px;bottom:68px;max-width:620px">
    <div style="font:800 18px/1 Inter,Arial,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#ffd178;margin-bottom:18px">Lanterne di Vetro · v0.2</div>
    <div style="font-size:96px;line-height:.9;color:#fff4dc;letter-spacing:-.02em">I Due Lumi</div>
    <div style="margin-top:22px;font:500 25px/1.45 Inter,Arial,sans-serif;color:#dcd3c4">Due piccole luci, un bosco oscuro e un giardino di vetro modellato in Blender.</div>
  </div>
</body></html>`);
await page.screenshot({ path: join(OUT, 'og-image.png') });
console.log('wrote og-image.png');

await browser.close();
