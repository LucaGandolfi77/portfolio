#!/usr/bin/env node
/**
 * Rasterizza games/punto-linea/public/icon.svg nei PNG della PWA
 * (192/512, maskable, apple-touch 180) e nella og:image 1200x630.
 * Uso: node tools/quality/generate-punto-linea-icons.mjs
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'games', 'punto-linea', 'public');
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
  const body = maskable ? svg.replace(' rx="96"', '') : svg;
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#0d1826' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, 'icons', name), omitBackground: !maskable });
  console.log('wrote', name);
}

await page.setViewportSize({ width: 1200, height: 630 });
const ogSvg = svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ');
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;background:radial-gradient(circle at 28% 34%, #24425d, #0b1422 74%);display:flex;align-items:center;gap:56px;padding:0 80px;box-sizing:border-box;font-family:Georgia,serif">
  <div style="width:360px;height:360px;flex:none">${ogSvg}</div>
  <div>
    <div style="color:#ffbf69;font-size:24px;letter-spacing:.2em;text-transform:uppercase;font-family:Trebuchet MS,sans-serif;font-weight:700;margin-bottom:10px">Stazione Radio Ronciglio · 1987</div>
    <div style="color:#fff3dc;font-size:72px;letter-spacing:.03em;line-height:1.02;font-weight:900">PUNTO · LINEA</div>
    <div style="color:#ffd27a;font-size:38px;font-style:italic;margin-top:12px">L'ultima voce</div>
    <div style="color:#c9d8e6;font-size:24px;margin-top:22px;font-family:Trebuchet MS,sans-serif">Impara il Morse in cinque notti · 24 lezioni · PWA offline</div>
  </div></body></html>`);
await page.screenshot({ path: join(DIR, 'icons', 'og-1200x630.png') });
console.log('wrote og-1200x630.png');
await browser.close();
