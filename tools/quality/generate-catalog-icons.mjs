#!/usr/bin/env node
/**
 * Draws install icons for games that had none: the catalog's emoji on a tile
 * in the game's own colour. Renders with the Playwright Chromium of the E2E tests.
 * Uso: node tools/quality/generate-catalog-icons.mjs games/<dir>=<emoji>=<#colour> …
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const jobs = process.argv.slice(2).map((a) => { const [dir, emoji, colour] = a.split('='); return { dir, emoji, colour: colour || '#14161f' }; });
if (!jobs.length) { console.error('usage: games/<dir>=<emoji>=<#colour> …'); process.exit(1); }

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { dir, emoji, colour } of jobs) {
  const out = join(ROOT, dir, 'icons');
  mkdirSync(out, { recursive: true });
  for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true]]) {
    await page.setViewportSize({ width: size, height: size });
    const radius = maskable ? 0 : size * 0.21, glyph = size * (maskable ? 0.46 : 0.58);
    await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;background:transparent">
      <div style="width:100%;height:100%;border-radius:${radius}px;display:grid;place-items:center;
        background:radial-gradient(circle at 50% 30%, color-mix(in srgb, ${colour} 55%, #ffffff 45%), ${colour} 72%);
        font:${glyph}px/1 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',system-ui,sans-serif;color:#fff;font-weight:800">${emoji}</div></body></html>`);
    await page.screenshot({ path: join(out, name), omitBackground: !maskable });
  }
  console.log('icons for', dir);
}
await browser.close();
