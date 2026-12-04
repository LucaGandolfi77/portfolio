import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#2e174d"/>
      <stop offset="60%" stop-color="#140a26"/>
      <stop offset="100%" stop-color="#07040e"/>
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="50%" stop-color="#d4a843"/>
      <stop offset="100%" stop-color="#92631a"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <rect x="128" y="76" width="256" height="360" rx="22" fill="#180d2c" stroke="url(#gold)" stroke-width="10"/>
  <rect x="148" y="96" width="216" height="320" rx="12" fill="none" stroke="url(#gold)" stroke-width="3" opacity="0.7"/>
  <circle cx="256" cy="256" r="76" fill="none" stroke="url(#gold)" stroke-width="5"/>
  <path d="M276 196 A62 62 0 1 0 276 316 A46 46 0 1 1 276 196 Z" fill="url(#gold)"/>
  <polygon points="256,120 264,144 288,152 264,160 256,184 248,160 224,152 248,144" fill="#fef08a"/>
  <circle cx="256" cy="368" r="10" fill="url(#gold)"/>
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
        background: { r: 10, g: 6, b: 20, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated Arcana Sanctuary icons in', outDir);
