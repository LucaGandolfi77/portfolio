#!/usr/bin/env node
/** Draws projects/sottovoce-fidenza/icons: a handlebar and its bell on a punched ticket. Uso: node tools/quality/generate-sottovoce-icons.mjs */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'projects', 'sottovoce-fidenza', 'icons');
const notch = (y) => Array.from({ length: 7 }, (_, i) => `<circle cx="${112 + i * 48}" cy="${y}" r="13" fill="#1f4d3a"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="108" fill="#1f4d3a"/>
<rect x="88" y="84" width="336" height="344" fill="#f1e9d6"/>${notch(84)}${notch(428)}
<g fill="none" stroke="#2b2a26" stroke-linecap="round" stroke-linejoin="round"><path d="M256 372V236" stroke-width="20"/><path d="M128 304C120 250 160 226 206 236H306C352 226 392 250 384 304" stroke-width="16"/></g>
<path d="M118 292L140 290L144 340L122 342ZM394 292L372 290L368 340L390 342Z" fill="#7a4326"/><path d="M286 216A38 38 0 0 1 362 216Z" fill="#c7873a"/><circle cx="324" cy="172" r="8" fill="#c7873a"/>
<path d="M176 150C192 140 192 124 176 114M206 166C232 146 232 118 206 98" transform="translate(0 20)" fill="none" stroke="#1f4d3a" stroke-width="10" stroke-linecap="round"/></svg>
`;
mkdirSync(DIR, { recursive: true }); writeFileSync(join(DIR, 'icon.svg'), svg);
const browser = await chromium.launch(), page = await browser.newPage();
for (const [name, size, mask] of [['icon-180.png', 180, 1], ['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 2]]) {
  await page.setViewportSize({ width: size, height: size }); const art = mask === 2 ? size * 0.86 : size;
  await page.setContent(`<html><body style="margin:0;background:${mask ? '#1f4d3a' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px"><div style="width:${art}px;height:${art}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%" ')}</div></body></html>`); await page.screenshot({ path: join(DIR, name), omitBackground: !mask });
}
await browser.close();
