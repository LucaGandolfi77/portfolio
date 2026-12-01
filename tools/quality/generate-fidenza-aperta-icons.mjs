#!/usr/bin/env node
/**
 * Draws games/fidenza-aperta/icons/icon.svg (an espresso cup steaming in
 * front of the Duomo at sunset) and renders the PNGs with the Playwright
 * Chromium already used by the E2E tests.
 * Uso: node tools/quality/generate-fidenza-aperta-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'games', 'fidenza-aperta', 'icons');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2140"/><stop offset=".55" stop-color="#d9583a"/><stop offset="1" stop-color="#f7b24a"/></linearGradient></defs>
<rect width="512" height="512" rx="108" fill="url(#bg)"/>
<path d="M96 300L150 250H214V214L256 172L298 214V250H362L416 300Z" fill="#2b2140" opacity=".55"/>
<rect x="232" y="128" width="48" height="60" fill="#2b2140" opacity=".55"/>
<path d="M140 300H360L340 420Q336 440 316 440H184Q164 440 160 420Z" fill="#fff8ee"/>
<path d="M360 318Q412 318 412 356Q412 394 352 396" fill="none" stroke="#fff8ee" stroke-width="22"/>
<ellipse cx="250" cy="304" rx="110" ry="16" fill="#5a3320"/>
<path d="M210 270Q190 240 214 214Q236 190 214 162M262 270Q242 240 266 214Q288 190 266 162" fill="none" stroke="#fff8ee" stroke-width="12" stroke-linecap="round" opacity=".9"/>
<rect x="120" y="446" width="272" height="18" rx="9" fill="#fff8ee"/>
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
  await page.setContent(`<html><body style="margin:0;background:${maskable ? 'linear-gradient(#2b2140,#d9583a,#f7b24a)' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await browser.close();
