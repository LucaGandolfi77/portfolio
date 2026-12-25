#!/usr/bin/env node
/**
 * Disegna le icone di Snake Cozy — Giardino di Luce (testa di serpente con
 * germoglio e fragola su un prato morbido) e ne ricava i PNG con Chromium.
 * Uso: node tools/quality/generate-snake-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'games', 'snake', 'icons');
mkdirSync(DIR, { recursive: true });

function art(maskable) {
  const radius = maskable ? 0 : 112;
  const scale = maskable ? 'translate(256 256) scale(0.82) translate(-256 -256)' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fdf8eb"/>
    <stop offset="0.48" stop-color="#ecf4e0"/>
    <stop offset="1" stop-color="#cfe7c0"/>
  </linearGradient>
  <radialGradient id="sun" cx="50%" cy="34%" r="56%">
    <stop offset="0" stop-color="#fff6d6" stop-opacity="0.95"/>
    <stop offset="1" stop-color="#fff6d6" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="head" x1="0" y1="0" x2="0.2" y2="1">
    <stop offset="0" stop-color="#9ae4ae"/>
    <stop offset="0.55" stop-color="#70c98d"/>
    <stop offset="1" stop-color="#4fae76"/>
  </linearGradient>
  <linearGradient id="berry" x1="0" y1="0" x2="0.4" y2="1">
    <stop offset="0" stop-color="#f37a86"/>
    <stop offset="1" stop-color="#d94f60"/>
  </linearGradient>
  <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b9dc9c"/>
    <stop offset="1" stop-color="#96c57f"/>
  </linearGradient>
</defs>
<rect width="512" height="512" rx="${radius}" fill="url(#sky)"/>
<g transform="${scale}">
  <circle cx="256" cy="222" r="214" fill="url(#sun)"/>
  <!-- colline morbide -->
  <path d="M0 410 C 96 360 176 382 250 402 C 330 424 408 370 512 392 L512 512 L0 512 Z" fill="url(#hill)" opacity="0.85"/>
  <path d="M0 448 C 120 414 220 446 318 446 C 402 446 458 420 512 432 L512 512 L0 512 Z" fill="#86b973" opacity="0.55"/>
  <!-- fiorellini -->
  <g fill="#fffaf0">
    <circle cx="84" cy="416" r="7"/><circle cx="76" cy="408" r="7"/><circle cx="92" cy="408" r="7"/><circle cx="76" cy="424" r="7"/><circle cx="92" cy="424" r="7"/>
    <circle cx="438" cy="404" r="6"/><circle cx="431" cy="397" r="6"/><circle cx="445" cy="397" r="6"/><circle cx="431" cy="411" r="6"/><circle cx="445" cy="411" r="6"/>
  </g>
  <g fill="#f2c84d"><circle cx="84" cy="416" r="5"/><circle cx="438" cy="404" r="4.4"/></g>
  <g fill="#fff8e7" opacity="0.85"><circle cx="128" cy="378" r="4"/><circle cx="404" cy="368" r="4"/><circle cx="462" cy="440" r="4"/><circle cx="58" cy="456" r="4"/></g>

  <!-- coda a serpentina -->
  <path d="M176 432 C 104 424 68 368 108 326 C 142 290 200 300 206 336" fill="none" stroke="#4fae76" stroke-width="62" stroke-linecap="round"/>
  <path d="M176 432 C 104 424 68 368 108 326 C 142 290 200 300 206 336" fill="none" stroke="#dff6e3" stroke-width="22" stroke-linecap="round" stroke-dasharray="24 46" opacity="0.7"/>
  <!-- ombra testa -->
  <ellipse cx="286" cy="314" rx="106" ry="34" fill="#3f6b45" opacity="0.18"/>
  <!-- testa -->
  <ellipse cx="280" cy="244" rx="122" ry="110" fill="url(#head)"/>
  <ellipse cx="280" cy="262" rx="94" ry="72" fill="#bfeccb" opacity="0.35"/>
  <!-- germoglio -->
  <path d="M280 138 C 278 112 286 96 300 84" fill="none" stroke="#4f9b59" stroke-width="10" stroke-linecap="round"/>
  <path d="M282 120 C 250 118 234 100 232 76 C 262 74 282 92 282 120 Z" fill="#7dcc79"/>
  <path d="M294 108 C 314 88 338 84 356 92 C 348 116 326 128 298 124 Z" fill="#5fb56a"/>
  <!-- occhi -->
  <ellipse cx="232" cy="232" rx="37" ry="41" fill="#fffdf8"/>
  <ellipse cx="328" cy="232" rx="37" ry="41" fill="#fffdf8"/>
  <circle cx="240" cy="240" r="18" fill="#2c211b"/>
  <circle cx="336" cy="240" r="18" fill="#2c211b"/>
  <circle cx="233" cy="231" r="6.5" fill="#ffffff"/>
  <circle cx="329" cy="231" r="6.5" fill="#ffffff"/>
  <circle cx="246" cy="248" r="3" fill="#ffffff" opacity="0.75"/>
  <circle cx="342" cy="248" r="3" fill="#ffffff" opacity="0.75"/>
  <!-- guance -->
  <ellipse cx="184" cy="284" rx="22" ry="14" fill="#ff9aa3" opacity="0.82"/>
  <ellipse cx="378" cy="284" rx="22" ry="14" fill="#ff9aa3" opacity="0.82"/>
  <!-- bocca e linguetta -->
  <path d="M262 284 Q 280 300 302 284" fill="none" stroke="#2f6d44" stroke-width="7" stroke-linecap="round"/>
  <path d="M280 296 q 0 14 0 16 m0 0 l -8 8 m 8 -8 l 8 8" fill="none" stroke="#f06f80" stroke-width="6" stroke-linecap="round"/>

  <!-- fragola -->
  <ellipse cx="400" cy="420" rx="54" ry="16" fill="#3f6b45" opacity="0.18"/>
  <path d="M402 352 C 368 350 344 370 352 398 C 360 422 386 442 400 454 C 416 438 444 418 450 392 C 454 368 430 350 402 352 Z" fill="url(#berry)"/>
  <path d="M394 366 C 380 368 368 378 366 390" fill="none" stroke="#ffd7dc" stroke-width="10" stroke-linecap="round" opacity="0.55"/>
  <g fill="#ffe6b5">
    <ellipse cx="384" cy="386" rx="4" ry="5.5"/><ellipse cx="408" cy="382" rx="4" ry="5.5"/><ellipse cx="428" cy="392" rx="4" ry="5.5"/>
    <ellipse cx="376" cy="410" rx="4" ry="5.5"/><ellipse cx="400" cy="408" rx="4" ry="5.5"/><ellipse cx="422" cy="414" rx="4" ry="5.5"/>
    <ellipse cx="392" cy="432" rx="3.6" ry="5"/><ellipse cx="410" cy="434" rx="3.6" ry="5"/>
  </g>
  <g fill="#5fb56a">
    <path d="M402 352 C 380 352 362 342 354 326 C 376 322 396 332 402 352 Z"/>
    <path d="M402 352 C 424 352 442 342 450 326 C 428 322 408 332 402 352 Z"/>
    <path d="M402 352 C 390 336 390 318 402 304 C 414 318 414 336 402 352 Z"/>
  </g>
  <!-- foglioline decorative -->
  <path d="M92 288 C 70 272 66 250 76 232 C 96 244 104 264 92 288 Z" fill="#8ccd80" opacity="0.85"/>
  <path d="M446 218 C 466 202 472 182 464 164 C 444 176 436 194 446 218 Z" fill="#8ccd80" opacity="0.85"/>
</g>
</svg>`;
}

const svg = art(false);
writeFileSync(join(DIR, 'icon.svg'), svg, 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();
const jobs = [
  ['icon-192.png', 192, false, false],
  ['icon-512.png', 512, false, false],
  ['icon-maskable.png', 512, true, true],
  ['apple-touch-icon.png', 180, false, false, true]
];
for (const [name, size, maskable, opaque, square] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  const source = (maskable || square) ? art(true) : svg;
  const bg = opaque ? '#f3efe4' : 'transparent';
  await page.setContent(`<body style="margin:0;background:${bg};display:grid;place-items:center;height:${size}px"><div style="width:${size}px;height:${size}px">${source.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body>`);
  await page.screenshot({ path: join(DIR, name), omitBackground: !opaque });
  console.log('wrote', name, size);
}
await browser.close();
