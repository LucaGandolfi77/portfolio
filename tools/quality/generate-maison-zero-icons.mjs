#!/usr/bin/env node
/**
 * Draws the MAISON // ZERO install icons: ink tile, paper serif initials, red slashes.
 * Renders with the Playwright Chromium of the E2E tests.
 * Uso: node tools/quality/generate-maison-zero-icons.mjs
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'games', 'maison-zero', 'icons');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable.png', 512, true]]) {
  await page.setViewportSize({ width: size, height: size });
  const s = maskable ? 0.74 : 1;
  await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;background:#0A0A0A;display:grid;place-items:center">
    <div style="width:${size * s}px;height:${size * s}px;box-sizing:border-box;border:${Math.max(2, size / 96)}px solid #F5F5F0;display:grid;place-items:center;position:relative">
      <div style="font:400 ${size * 0.36 * s}px/1 Didot,'Bodoni 72',Georgia,serif;color:#F5F5F0;letter-spacing:-0.02em">M<span style="color:#C8102E;font-style:italic">//</span>Z</div>
      <div style="position:absolute;left:0;right:0;bottom:${size * 0.08 * s}px;text-align:center;font:600 ${size * 0.055 * s}px/1 Menlo,monospace;letter-spacing:0.3em;color:#F5F5F0">MAISON</div>
    </div></body></html>`);
  await page.screenshot({ path: join(OUT, name) });
}
await browser.close();
console.log('icons for games/maison-zero');
