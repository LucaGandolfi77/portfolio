// Renders icons/*.png from the SVG below with Playwright's Chromium.
// Run: node tools/make-icons.mjs   (PLAYWRIGHT=/path/to/playwright/index.mjs to override)
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname);
const pw = process.env.PLAYWRIGHT || path.resolve(here, '../../../tools/quality/node_modules/playwright/index.mjs');
const { chromium } = await import(pw);

const svg = (pad = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${512 + pad * 2} ${512 + pad * 2}">
  <defs>
    <radialGradient id="sky" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#3a2a6a"/><stop offset=".6" stop-color="#1b1638"/><stop offset="1" stop-color="#0b0a1f"/></radialGradient>
    <radialGradient id="lamp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff4d0"/><stop offset=".4" stop-color="#ffcf7a" stop-opacity=".8"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect x="${-pad}" y="${-pad}" width="${512 + pad * 2}" height="${512 + pad * 2}" rx="${pad ? 0 : 104}" fill="url(#sky)"/>
  <ellipse cx="256" cy="404" rx="196" ry="46" fill="#3e5a4c"/>
  <path d="M60 404 Q256 520 452 404 L330 470 Q256 500 182 470 Z" fill="#2a2240"/>
  <path d="M96 300 L330 250 L424 330 Z" fill="#7a6cff" opacity=".28"/>
  <g filter="url(#glow)" stroke="#bff6ff" stroke-width="9" fill="none" stroke-linejoin="round">
    <path d="M96 300 L210 268 L226 290 L330 250"/>
    <path d="M330 250 L372 300 L392 292 L424 330"/>
    <path d="M96 300 L180 318 L262 312 L278 330 L424 330"/>
  </g>
  <g fill="#c8743e"><rect x="88" y="300" width="16" height="92" rx="4"/><rect x="322" y="250" width="16" height="130" rx="4"/><rect x="416" y="330" width="16" height="58" rx="4"/></g>
  <g fill="#9ff3ff" filter="url(#glow)"><circle cx="96" cy="298" r="15"/><circle cx="330" cy="248" r="15"/><circle cx="424" cy="328" r="15"/></g>
  <circle cx="200" cy="190" r="80" fill="url(#lamp)"/>
  <path d="M170 410 L182 200 L218 200 L230 410 Z" fill="#efe4cc"/><rect x="176" y="270" width="48" height="14" fill="#2e7377"/><rect x="174" y="340" width="52" height="14" fill="#2e7377"/>
  <rect x="178" y="170" width="44" height="30" rx="4" fill="#ffd98e"/>
  <path d="M170 172 L200 144 L230 172 Z" fill="#c8743e"/>
</svg>`;

const out = path.resolve(here, '..', 'icons');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'favicon.svg'), svg());
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['maskable-192', 192, 64], ['maskable-512', 512, 64]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${svg(pad)}`);
  await page.screenshot({ path: path.join(out, name + '.png'), omitBackground: true });
}
await browser.close();
console.log('icons written');
