#!/usr/bin/env node
/**
 * Draws games/dietro-il-banco/icons/icon.svg (a Negroni on the counter, with an orange slice) and renders
 * the PNGs with the Playwright Chromium already used by the E2E tests.
 * Uso: node tools/quality/generate-dietro-il-banco-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'games', 'dietro-il-banco', 'icons');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><radialGradient id="bg" cx=".5" cy=".25" r=".85"><stop offset="0" stop-color="#6a4426"/><stop offset="1" stop-color="#1c120c"/></radialGradient>
<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2362e"/><stop offset="1" stop-color="#8a1420"/></linearGradient></defs>
<rect width="512" height="512" rx="108" fill="url(#bg)"/>
<rect x="40" y="380" width="432" height="26" rx="6" fill="#a26a3a"/>
<path d="M146 168H366L350 378H162Z" fill="rgba(235,248,255,.16)" stroke="#f1f6f8" stroke-width="12" stroke-linejoin="round"/>
<path d="M154 232H358L350 368H162Z" fill="url(#d)"/>
<g fill="rgba(240,250,255,.55)" stroke="#fff" stroke-width="4"><rect x="186" y="250" width="66" height="60" rx="8" transform="rotate(-10 219 280)"/><rect x="262" y="270" width="62" height="58" rx="8" transform="rotate(12 293 299)"/></g>
<circle cx="350" cy="176" r="62" fill="#f29a2e" stroke="#2a1a10" stroke-width="10"/>
<circle cx="350" cy="176" r="44" fill="#ffc463"/>
<g stroke="#f29a2e" stroke-width="7"><path d="M350 136v80M310 176h80M322 148l56 56M378 148l-56 56"/></g>
<rect x="150" y="380" width="212" height="12" rx="6" fill="#f1f6f8"/>
</svg>
`;
mkdirSync(DIR, { recursive: true });
writeFileSync(join(DIR, 'icon.svg'), svg);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true]]) {
  await page.setViewportSize({ width: size, height: size });
  // Maskable: full-bleed background, artwork inside the 80 % safe zone.
  const art = maskable ? size * 0.82 : size;
  const body = maskable ? svg.replace('rx="108" fill="url(#bg)"', 'fill="none"') : svg;
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#2a1b12' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await browser.close();
