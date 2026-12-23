#!/usr/bin/env node
/**
 * Varianti mobile 960x540 dei 5 fondali di CARTA E SALE, ricavate dai
 * 1280x720 di blender/render_backdrops.py per dimezzare la memoria decodificata
 * su iPhone/Android. Uso: node tools/quality/generate-carta-mobile-backdrops.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'carta-e-sale', 'public', 'art');
mkdirSync(DIR, { recursive: true });
const KINDS = ['bassaMarea', 'paese', 'temporale', 'tavola', 'ultimaGuardia'];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const kind of KINDS) {
  const source = join(DIR, `backdrop-${kind}.webp`);
  const b64 = readFileSync(source).toString('base64');
  const dataUrl = await page.evaluate(
    async ({ b64, w, h }) => {
      const img = new Image();
      img.src = `data:image/webp;base64,${b64}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/webp', 0.8);
    },
    { b64, w: 960, h: 540 }
  );
  const target = join(DIR, `backdrop-${kind}-sm.webp`);
  writeFileSync(target, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('wrote', target, readFileSync(target).length);
}
await browser.close();
