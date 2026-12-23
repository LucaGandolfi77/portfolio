#!/usr/bin/env node
/**
 * Rasterizza projects/aurora-ultima-pellicola/public/icon.svg nei PNG della
 * PWA (192/512, maskable, apple-touch 180) e nella og:image 1200x630, con il
 * Chromium di Playwright già usato dagli e2e.
 * Uso: node tools/quality/generate-aurora-icons.mjs
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'aurora-ultima-pellicola', 'public');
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
  // Maskable: sfondo pieno, artwork nella safe zone centrale dell'80%.
  const body = maskable ? svg.replace(' rx="92"', '') : svg;
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#080e1b' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, 'icons', name), omitBackground: !maskable });
  console.log('wrote', name);
}

/* og:image 1200x630: icona su sfondo del tema, titolo e sottotitolo. */
await page.setViewportSize({ width: 1200, height: 630 });
const ogSvg = svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ');
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;background:radial-gradient(circle at 30% 35%, #1c2a4c, #070b16 75%);display:flex;align-items:center;gap:56px;padding:0 80px;box-sizing:border-box;font-family:Georgia,serif">
  <div style="width:380px;height:380px;flex:none">${ogSvg}</div>
  <div>
    <div style="color:#f1e4cc;font-size:76px;letter-spacing:.08em;line-height:1.05">AURORA</div>
    <div style="color:#f2b45e;font-size:36px;font-style:italic;margin-top:14px">L'ultima pellicola</div>
    <div style="color:#9fb8d8;font-size:26px;margin-top:26px">Vignale di Sotto · 1968 · cinque rulli · PWA offline</div>
  </div></body></html>`);
await page.screenshot({ path: join(DIR, 'icons', 'og-1200x630.png') });
console.log('wrote og-1200x630.png');
await browser.close();
