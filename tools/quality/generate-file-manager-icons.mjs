#!/usr/bin/env node
/**
 * Renders the File Manager PNG icons from projects/file-manager/icons/icon.svg
 * with Playwright's Chromium (already a dev dependency of tools/quality).
 * Usage: node tools/quality/generate-file-manager-icons.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'file-manager', 'icons');
const svg = readFileSync(join(DIR, 'icon.svg'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-180.png', 180, false], ['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-512-maskable.png', 512, true]]) {
  await page.setViewportSize({ width: size, height: size });
  // Maskable: full-bleed square background, artwork shrunk into the 80% safe zone.
  const inner = maskable
    ? svg.replace(/ rx="112"/g, '').replace('<!-- paper peeking out -->', '<g transform="translate(51.2 51.2) scale(.8)">').replace('</svg>', '</g></svg>')
    : svg;
  await page.setContent(`<html><body style="margin:0;background:transparent;width:${size}px;height:${size}px">${inner.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: true });
  console.log('wrote', name);
}
await browser.close();
