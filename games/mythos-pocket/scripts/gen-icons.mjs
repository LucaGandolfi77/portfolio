import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="32%" r="72%">
      <stop offset="0%" stop-color="#1e274a"/>
      <stop offset="60%" stop-color="#0e1226"/>
      <stop offset="100%" stop-color="#060811"/>
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef3a8"/>
      <stop offset="50%" stop-color="#f0b849"/>
      <stop offset="100%" stop-color="#9e6b17"/>
    </linearGradient>
    <linearGradient id="prism" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#a855f7"/>
      <stop offset="100%" stop-color="#fbbf24"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <rect x="116" y="68" width="280" height="376" rx="26" fill="#11162c" stroke="url(#gold)" stroke-width="11"/>
  <rect x="136" y="88" width="240" height="336" rx="16" fill="none" stroke="url(#prism)" stroke-width="4" opacity="0.85"/>
  <polygon points="256,124 282,216 348,216 276,268 302,364 256,304 210,364 236,268 164,216 230,216" fill="url(#gold)"/>
  <circle cx="256" cy="248" r="24" fill="#0e1226" stroke="#fef3a8" stroke-width="4"/>
  <circle cx="256" cy="248" r="10" fill="url(#prism)"/>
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
        background: { r: 9, g: 11, b: 22, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated Mythos Pocket 3D icons in', outDir);
