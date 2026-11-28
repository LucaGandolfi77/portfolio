#!/usr/bin/env node
/**
 * Draws games/mani-doliva/icons/icon.svg (a keeper's glove holding an olive) and
 * renders the PNGs with the Playwright Chromium already used by the E2E tests.
 * Uso: node tools/quality/generate-mani-doliva-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'games', 'mani-doliva', 'icons');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><radialGradient id="bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#2fa24c"/><stop offset="1" stop-color="#0b1d12"/></radialGradient>
<radialGradient id="o" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#b8e04a"/><stop offset="1" stop-color="#4c6a14"/></radialGradient></defs>
<rect width="512" height="512" rx="108" fill="url(#bg)"/>
<path d="M60 150V72H452V150" fill="none" stroke="#fff" stroke-width="16" opacity=".5"/>
<g fill="#ffd23f" stroke="#1a1a1a" stroke-width="12" stroke-linejoin="round">
<path d="M150 322 L92 238 Q80 208 106 200 Q128 194 144 218 L176 258 L166 134 Q166 106 192 106 Q216 106 218 134 L230 236 L234 104 Q236 76 262 76 Q288 78 288 106 L290 236 L312 120 Q318 94 342 98 Q366 104 362 132 L346 252 L382 190 Q396 168 418 180 Q436 192 424 218 L378 330 Q368 392 330 412 L190 412 Q164 386 150 322 Z"/>
<rect x="182" y="408" width="156" height="48" rx="16" fill="#39d353"/>
</g>
<ellipse cx="262" cy="308" rx="66" ry="80" transform="rotate(24 262 308)" fill="url(#o)" stroke="#1a1a1a" stroke-width="12"/>
<ellipse cx="286" cy="252" rx="16" ry="20" transform="rotate(24 286 252)" fill="#c8323c" stroke="#1a1a1a" stroke-width="8"/>
<ellipse cx="228" cy="290" rx="12" ry="26" transform="rotate(30 228 290)" fill="#fff" opacity=".45"/>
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
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#16482a' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${art}px;height:${art}px">${body.replace('<svg ', '<svg style="width:100%;height:100%" ')}</div></body></html>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await browser.close();
