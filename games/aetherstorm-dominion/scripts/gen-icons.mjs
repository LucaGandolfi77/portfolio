import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="65%">
      <stop offset="0%" stop-color="#1e293b"/>
      <stop offset="65%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#060911"/>
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fbbf24"/>
      <stop offset="50%" stop-color="#d97706"/>
      <stop offset="100%" stop-color="#92400e"/>
    </linearGradient>
    <linearGradient id="aether" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="92" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="188" fill="none" stroke="url(#gold)" stroke-width="10" stroke-dasharray="28 12" opacity="0.85"/>
  <polygon points="256,74 390,152 390,320 256,438 122,320 122,152" fill="#0f172a" stroke="url(#gold)" stroke-width="14"/>
  <polygon points="256,118 332,232 256,374 180,232" fill="url(#aether)"/>
  <polygon points="256,118 332,232 256,248" fill="#bae6fd" opacity="0.65"/>
  <path d="M138 184 L208 228 L174 294 Z" fill="url(#gold)"/>
  <path d="M374 184 L304 228 L338 294 Z" fill="url(#gold)"/>
  <circle cx="256" cy="242" r="22" fill="#090c14" stroke="#fbbf24" stroke-width="6"/>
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
        background: { r: 9, g: 12, b: 20, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated PWA icons in', outDir);
