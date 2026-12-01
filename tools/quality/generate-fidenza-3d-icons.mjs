#!/usr/bin/env node
/**
 * Draws projects/fidenza-3d/icons/icon.svg (the Duomo's façade between its two
 * towers, above a terracotta roof) and renders the PNGs with the Playwright
 * Chromium already used by the E2E tests.
 * Uso: node tools/quality/generate-fidenza-3d-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'projects', 'fidenza-3d', 'icons');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc4dc"/><stop offset="1" stop-color="#e9e1cf"/></linearGradient></defs>
<rect width="512" height="512" rx="108" fill="url(#bg)"/>
<path d="M40 420L150 360H362L472 420Z" fill="#c7714f"/>
<rect x="40" y="420" width="432" height="44" fill="#e6cf9f"/>
<rect x="118" y="120" width="70" height="260" fill="#b8694a"/><path d="M110 120L153 78L196 120Z" fill="#94503a"/>
<rect x="324" y="150" width="70" height="230" fill="#b8694a"/><path d="M316 150L359 108L402 150Z" fill="#94503a"/>
<rect x="118" y="290" width="70" height="90" fill="#ebe0cf"/><rect x="324" y="290" width="70" height="90" fill="#ebe0cf"/>
<rect x="140" y="150" width="26" height="40" rx="13" fill="#2b2420"/><rect x="346" y="180" width="26" height="40" rx="13" fill="#2b2420"/>
<path d="M188 230L256 176L324 230V380H188Z" fill="#b8694a"/>
<rect x="188" y="300" width="136" height="80" fill="#ebe0cf"/>
<circle cx="256" cy="250" r="22" fill="#2b2420"/>
<path d="M236 380V338A20 20 0 0 1 276 338V380Z" fill="#2b2420"/>
<path d="M206 380V350A12 12 0 0 1 230 350V380ZM282 380V350A12 12 0 0 1 306 350V380Z" fill="#2b2420"/>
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
  await page.setContent(`<html><body style="margin:0;background:${maskable ? 'linear-gradient(#9fc4dc,#e9e1cf)' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await browser.close();
