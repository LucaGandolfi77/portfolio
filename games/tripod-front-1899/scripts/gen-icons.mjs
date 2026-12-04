import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// Original Victorian brass & crimson Martian tripod silhouette crest
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="72%">
      <stop offset="0%" stop-color="#3b1512"/>
      <stop offset="55%" stop-color="#1c110d"/>
      <stop offset="100%" stop-color="#0d0806"/>
    </radialGradient>
    <linearGradient id="brass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="50%" stop-color="#d49a3a"/>
      <stop offset="100%" stop-color="#7c5015"/>
    </linearGradient>
    <linearGradient id="heatray" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffedd5"/>
      <stop offset="45%" stop-color="#fb923c"/>
      <stop offset="100%" stop-color="#dc2626"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="212" fill="none" stroke="url(#brass)" stroke-width="10"/>
  <circle cx="256" cy="256" r="192" fill="none" stroke="url(#brass)" stroke-width="3" stroke-dasharray="14 10" opacity="0.7"/>
  <!-- Heat-Ray beam -->
  <polygon points="266,184 446,280 426,320 256,204" fill="url(#heatray)" opacity="0.88"/>
  <!-- Tripod Hood & Chassis -->
  <path d="M196 168 C196 122, 316 122, 316 168 L302 214 L210 214 Z" fill="url(#brass)" stroke="#1c110d" stroke-width="6"/>
  <circle cx="256" cy="176" r="22" fill="#ef4444" stroke="#fde68a" stroke-width="4"/>
  <circle cx="256" cy="176" r="9" fill="#fff7ed"/>
  <!-- Three articulated legs -->
  <path d="M216 212 L160 302 L124 416" fill="none" stroke="url(#brass)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M256 214 L256 312 L256 424" fill="none" stroke="url(#brass)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M296 212 L352 302 L388 416" fill="none" stroke="url(#brass)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Brass gear rivet accents -->
  <circle cx="160" cy="302" r="10" fill="#fde68a"/>
  <circle cx="256" cy="312" r="10" fill="#fde68a"/>
  <circle cx="352" cy="302" r="10" fill="#fde68a"/>
</svg>`;

fs.writeFileSync(path.join(outDir, 'favicon.svg'), svg);

const sizes = [
  { name: 'icon-192.png', size: 192, padding: 0 },
  { name: 'icon-512.png', size: 512, padding: 0 },
  { name: 'maskable-192.png', size: 192, padding: 24 },
  { name: 'maskable-512.png', size: 512, padding: 64 },
];

for (const item of sizes) {
  const inner = item.size - item.padding * 2;
  const rendered = await sharp(Buffer.from(svg)).resize(inner, inner).png().toBuffer();
  if (item.padding > 0) {
    await sharp({
      create: {
        width: item.size,
        height: item.size,
        channels: 4,
        background: { r: 19, g: 14, b: 11, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated Tripod Front 1899 icons in', outDir);
