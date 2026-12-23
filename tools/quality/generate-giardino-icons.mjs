#!/usr/bin/env node
/**
 * Rasterizza projects/giardino-ore-fredde/public/icon.svg nei PNG della PWA
 * (192/512, maskable, apple-touch 180) e nella og:image 1200x630.
 * Uso: node tools/quality/generate-giardino-icons.mjs
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'giardino-ore-fredde', 'public');
const svg = readFileSync(join(DIR, 'icon.svg'), 'utf8');
mkdirSync(join(DIR, 'icons'), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [
  ['apple-touch-icon.png', 180, false],
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]) {
  await page.setViewportSize({ width: size, height: size });
  const art = maskable ? Math.round(size * 0.82) : size;
  const body = maskable ? svg.replace(' rx="92"', '') : svg;
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#12261f' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, 'icons', name), omitBackground: !maskable });
  console.log('wrote', name);
}

await page.setViewportSize({ width: 1200, height: 630 });
const ogSvg = svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ');
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;background:radial-gradient(circle at 28% 32%, #2f5140, #12261f 74%);display:flex;align-items:center;gap:56px;padding:0 80px;box-sizing:border-box;font-family:Georgia,serif">
  <div style="width:360px;height:360px;flex:none">${ogSvg}</div>
  <div>
    <div style="color:#f4e6c8;font-size:54px;letter-spacing:.04em;line-height:1.05">IL GIARDINO<br>DELLE ORE FREDDE</div>
    <div style="color:#e8ad74;font-size:32px;font-style:italic;margin-top:18px">Dove finisce il calore, comincia la cura</div>
    <div style="color:#a9cbb4;font-size:24px;margin-top:24px">Colle delle Ore Fredde · cinque episodi · PWA offline</div>
  </div></body></html>`);
await page.screenshot({ path: join(DIR, 'icons', 'og-1200x630.png') });
console.log('wrote og-1200x630.png');
await browser.close();
