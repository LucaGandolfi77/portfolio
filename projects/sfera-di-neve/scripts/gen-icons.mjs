#!/usr/bin/env node
/** Genera icone PWA e favicon SVG di Sfera di Neve con sharp (nessun asset esterno). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = path.join(root, 'public', 'icons');
mkdirSync(iconsDir, { recursive: true });

function svg(maskable) {
  const scale = maskable ? 0.78 : 1;
  const transform = maskable
    ? `translate(256 256) scale(${scale}) translate(-256 -256)`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="78%">
      <stop offset="0%" stop-color="#1d3354"/>
      <stop offset="55%" stop-color="#0b1528"/>
      <stop offset="100%" stop-color="#04070d"/>
    </radialGradient>
    <radialGradient id="halo" cx="50%" cy="44%" r="40%">
      <stop offset="0%" stop-color="#bcdcff" stop-opacity=".42"/>
      <stop offset="62%" stop-color="#6fa4e8" stop-opacity=".1"/>
      <stop offset="100%" stop-color="#6fa4e8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glass" cx="38%" cy="30%" r="72%">
      <stop offset="0%" stop-color="#f4faff" stop-opacity=".62"/>
      <stop offset="45%" stop-color="#a9d2f6" stop-opacity=".22"/>
      <stop offset="100%" stop-color="#0d1a30" stop-opacity=".58"/>
    </radialGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7a4a2b"/>
      <stop offset="55%" stop-color="#4a2b18"/>
      <stop offset="100%" stop-color="#2a170d"/>
    </linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffe6a8"/>
      <stop offset="50%" stop-color="#d9ab55"/>
      <stop offset="100%" stop-color="#8f6527"/>
    </linearGradient>
    <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#b9d4ee"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="${transform}">
    <circle cx="256" cy="248" r="212" fill="url(#halo)"/>
    <!-- snow globe glass -->
    <circle cx="256" cy="230" r="152" fill="url(#glass)" stroke="#d7ebff" stroke-opacity=".55" stroke-width="3"/>
    <!-- inner snow hill -->
    <path d="M118 290c34-28 62-36 92-24 22-36 52-64 88-60 34 4 56 34 70 66 10 22 16 28 26 36-88 22-188 22-276-18z" fill="url(#snow)"/>
    <!-- mountain -->
    <path d="M176 276l48-78 26 38 20-26 48 66z" fill="#e8f3ff"/>
    <path d="M176 276l48-78 12 20-30 24-8 34z" fill="#6f88a8" opacity=".55"/>
    <!-- pines -->
    <path d="M318 288l14-30 14 30zM336 288l16-36 16 36zM166 290l12-24 12 24z" fill="#1e4838"/>
    <!-- little house -->
    <rect x="236" y="256" width="42" height="30" rx="3" fill="#e9d8b8"/>
    <path d="M230 258l27-20 27 20z" fill="#9c4030"/>
    <rect x="248" y="266" width="10" height="12" fill="#ffbf6a"/>
    <rect x="264" y="266" width="8" height="9" fill="#ffbf6a"/>
    <!-- tower -->
    <rect x="286" y="232" width="14" height="42" fill="#e2d4bc"/>
    <path d="M284 232l9-14 9 14z" fill="#3f5a55"/>
    <!-- snow -->
    <g fill="#ffffff">
      <circle cx="168" cy="140" r="5"/><circle cx="206" cy="106" r="3.4"/><circle cx="302" cy="120" r="4.4"/>
      <circle cx="344" cy="168" r="3.6"/><circle cx="132" cy="207" r="3.2"/><circle cx="371" cy="214" r="4.2"/>
      <circle cx="250" cy="132" r="3"/><circle cx="314" cy="252" r="3.2"/><circle cx="180" cy="226" r="2.8"/>
    </g>
    <!-- lightning -->
    <path d="M236 124l-22 38h16l-10 30 34-44h-17l12-24z" fill="#ffe9a8"/>
    <!-- glass highlight -->
    <path d="M150 172c18-40 52-68 92-78" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>
    <!-- brass collar -->
    <rect x="156" y="360" width="200" height="26" rx="12" fill="url(#brass)"/>
    <!-- wooden base -->
    <path d="M164 382h184c8 0 14 6 14 14l8 44c2 12-6 22-18 22H160c-12 0-20-10-18-22l8-44c0-8 6-14 14-14z" fill="url(#wood)"/>
    <rect x="190" y="400" width="132" height="30" rx="8" fill="url(#brass)"/>
    <rect x="204" y="410" width="104" height="3" rx="1.5" fill="#4a2e10" opacity=".75"/>
    <rect x="220" y="419" width="72" height="3" rx="1.5" fill="#4a2e10" opacity=".65"/>
  </g>
</svg>`;
}

const normalSvg = svg(false);
writeFileSync(path.join(iconsDir, 'favicon.svg'), normalSvg, 'utf8');

for (const [file, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]) {
  await sharp(Buffer.from(svg(maskable))).resize(size, size).png().toFile(path.join(iconsDir, file));
  console.log('wrote', file);
}
