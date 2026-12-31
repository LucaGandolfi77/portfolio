#!/usr/bin/env node
/**
 * Renders projects/casa-meridiana/icon.svg to local PWA PNG icons using the
 * Playwright Chromium already used by the E2E suite.
 * Uso: node tools/quality/generate-casa-meridiana-icons.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'casa-meridiana');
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
  const background = maskable ? '#0b251f' : 'transparent';
  await page.setContent(`<html><body style="margin:0;background:${background};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div>
  </body></html>`);
  await page.screenshot({ path: join(OUT, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await browser.close();
