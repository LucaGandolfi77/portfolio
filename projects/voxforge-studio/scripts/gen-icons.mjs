import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="55%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#090d16"/>
    </linearGradient>
    <linearGradient id="wave" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#818cf8"/>
      <stop offset="100%" stop-color="#c084fc"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="108" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="190" fill="none" stroke="url(#wave)" stroke-width="10" opacity="0.35"/>
  <rect x="116" y="216" width="28" height="80" rx="14" fill="url(#wave)"/>
  <rect x="164" y="156" width="28" height="200" rx="14" fill="url(#wave)"/>
  <rect x="212" y="106" width="28" height="300" rx="14" fill="url(#wave)"/>
  <rect x="260" y="138" width="28" height="236" rx="14" fill="url(#wave)"/>
  <rect x="308" y="176" width="28" height="160" rx="14" fill="url(#wave)"/>
  <rect x="356" y="216" width="28" height="80" rx="14" fill="url(#wave)"/>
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
        background: { r: 11, g: 15, b: 25, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated VoxForge PWA icons in', outDir);
