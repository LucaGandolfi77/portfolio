#!/usr/bin/env node
/**
 * Disegna games/vetralia/icons/icon.svg (una chiave da carica dentro un
 * ingranaggio) e ne ricava i PNG con il Chromium di Playwright.
 * Uso: node tools/quality/generate-vetralia-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'games', 'vetralia', 'icons');
const teeth = Array.from({ length: 12 }, (_, i) => `<rect x="228" y="46" width="56" height="70" rx="10" transform="rotate(${i * 30} 256 256)"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="108" fill="#173f49"/>
<g fill="#d9a441">${teeth}<circle cx="256" cy="256" r="170"/></g>
<circle cx="256" cy="256" r="132" fill="#f4e8cf"/>
<g fill="none" stroke="#2c2130" stroke-width="24" stroke-linecap="round"><circle cx="212" cy="214" r="36"/><circle cx="300" cy="214" r="36"/><path d="M256 226V336M228 336h56"/></g>
</svg>
`;
mkdirSync(DIR, { recursive: true });
writeFileSync(join(DIR, 'icon.svg'), svg);
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true]]) {
  await page.setViewportSize({ width: size, height: size });
  const art = maskable ? size * 0.84 : size;
  await page.setContent(`<body style="margin:0;background:${maskable ? '#173f49' : 'transparent'};display:grid;place-items:center;height:${size}px"><div style="width:${art}px;height:${art}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: !maskable });
}
await browser.close();
