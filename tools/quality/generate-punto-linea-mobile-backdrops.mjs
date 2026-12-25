#!/usr/bin/env node
/**
 * Generates the 960x540 mobile backdrops (-sm) for PUNTO · LINEA from the
 * full Cycles 1280x720 plates, using Chromium (no extra image deps).
 * Uso: node tools/quality/generate-punto-linea-mobile-backdrops.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'games', 'punto-linea', 'public', 'art');
const names = ['title', 'notte1', 'notte2', 'notte3', 'notte4', 'notte5'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
for (const name of names) {
  const src = 'data:image/webp;base64,' + readFileSync(join(DIR, `backdrop-${name}.webp`)).toString('base64');
  await page.setContent(`<html><body style="margin:0;width:960px;height:540px;overflow:hidden;background:#0d1826">
    <img src="${src}" style="width:960px;height:540px;display:block;object-fit:cover"></body></html>`);
  const data = await page.evaluate(async () => {
    const img = document.querySelector('img');
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 960; c.height = 540;
    c.getContext('2d').drawImage(img, 0, 0, 960, 540);
    return c.toDataURL('image/webp', 0.82);
  });
  const buf = Buffer.from(data.split(',')[1], 'base64');
  writeFileSync(join(DIR, `backdrop-${name}-sm.webp`), buf);
  console.log('wrote', `backdrop-${name}-sm.webp`, buf.length);
}
await browser.close();
