#!/usr/bin/env node
/**
 * Renders projects/puzzle-scale/icon.svg to local PWA PNG icons and composes
 * the Open Graph image from the Blender still using Playwright Chromium.
 * Uso: node tools/quality/generate-puzzle-scale-icons.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'puzzle-scale');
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
  const background = maskable ? '#080a1a' : 'transparent';
  await page.setContent(`<html><body style="margin:0;background:${background};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div>
  </body></html>`);
  await page.screenshot({ path: join(OUT, name), omitBackground: !maskable });
  console.log('wrote', name);
}

await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#080a1a;font-family:Georgia,'Times New Roman',serif">
  <img src="data:image/webp;base64,${ogArt}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
  <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,8,26,.9) 0%,rgba(6,8,26,.58) 46%,rgba(6,8,26,.06) 80%)"></div>
  <div style="position:absolute;left:64px;bottom:68px;max-width:640px">
    <div style="font:800 18px/1 Inter,Arial,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#9defff;margin-bottom:18px">Prisma di Cristallo · v0.2</div>
    <div style="font-size:92px;line-height:.9;color:#fff6ea;letter-spacing:-.01em">Scale Puzzle</div>
    <div style="margin-top:22px;font:500 25px/1.45 Inter,Arial,sans-serif;color:#dcd6f2">Ricostruisci il percorso luminoso e scala 200 livelli in un prisma di vetro.</div>
  </div>
</body></html>`);
await page.screenshot({ path: join(OUT, 'og-image.png') });
console.log('wrote og-image.png');

await browser.close();
