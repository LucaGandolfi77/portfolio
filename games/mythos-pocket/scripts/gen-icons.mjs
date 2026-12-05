import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="32%" r="78%">
      <stop offset="0%" stop-color="#4a2e1c"/>
      <stop offset="55%" stop-color="#2b1a10"/>
      <stop offset="100%" stop-color="#140c07"/>
    </radialGradient>
    <linearGradient id="brass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f6d98d"/>
      <stop offset="48%" stop-color="#c9974a"/>
      <stop offset="100%" stop-color="#8e5f28"/>
    </linearGradient>
    <linearGradient id="feather" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#b98552"/>
      <stop offset="100%" stop-color="#6f4528"/>
    </linearGradient>
    <radialGradient id="face" cx="50%" cy="42%" r="62%">
      <stop offset="0%" stop-color="#f4e6c8"/>
      <stop offset="100%" stop-color="#d9bd92"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <path d="M128 132 Q128 100 160 100 H352 Q384 100 384 132 V396 Q384 420 360 420 H152 Q128 420 128 396 Z" fill="#3a2416" stroke="url(#brass)" stroke-width="10"/>
  <path d="M156 150 H356 V374 H156 Z" fill="none" stroke="#e0b35a" stroke-width="4" opacity="0.35"/>
  <circle cx="256" cy="136" r="12" fill="url(#brass)"/>
  <!-- Owl body -->
  <ellipse cx="256" cy="286" rx="92" ry="102" fill="url(#feather)"/>
  <ellipse cx="256" cy="302" rx="55" ry="72" fill="#ead9b7"/>
  <path d="M196 208 L174 168 L226 194 Z" fill="#5f3a22"/>
  <path d="M316 208 L338 168 L286 194 Z" fill="#5f3a22"/>
  <circle cx="256" cy="224" r="72" fill="url(#feather)"/>
  <ellipse cx="256" cy="230" rx="56" ry="48" fill="url(#face)"/>
  <circle cx="232" cy="226" r="20" fill="#f8f0d8"/>
  <circle cx="280" cy="226" r="20" fill="#f8f0d8"/>
  <circle cx="232" cy="226" r="11" fill="#e0b35a"/>
  <circle cx="280" cy="226" r="11" fill="#e0b35a"/>
  <circle cx="232" cy="226" r="5" fill="#2a1a10"/>
  <circle cx="280" cy="226" r="5" fill="#2a1a10"/>
  <path d="M246 246 L266 246 L256 262 Z" fill="#a56b32"/>
  <path d="M206 340 Q256 370 306 340" fill="none" stroke="#6e2a28" stroke-width="14" stroke-linecap="round"/>
  <circle cx="256" cy="350" r="10" fill="url(#brass)"/>
  <path d="M152 396 Q256 432 360 396" fill="none" stroke="url(#brass)" stroke-width="10" stroke-linecap="round"/>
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
        background: { r: 20, g: 12, b: 7, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated Mythos Pocket icons in', outDir);
