import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#071022"/>
      <stop offset="55%" stop-color="#0f2942"/>
      <stop offset="100%" stop-color="#1e3a5f"/>
    </linearGradient>
    <linearGradient id="aurora" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#34d399" stop-opacity="0.1"/>
      <stop offset="50%" stop-color="#38bdf8" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#a78bfa" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="108" fill="url(#sky)"/>
  <path d="M40 135 Q180 70 300 130 T472 105 L472 170 Q320 195 190 145 T40 185 Z" fill="url(#aurora)"/>
  <rect x="0" y="340" width="512" height="172" fill="#cbd5e1"/>
  <rect x="0" y="340" width="512" height="18" fill="#e2e8f0"/>
  <!-- Pixel Kharkovchanka silhouette -->
  <rect x="112" y="210" width="276" height="110" rx="10" fill="#ea580c"/>
  <rect x="112" y="294" width="276" height="26" fill="#9a3412"/>
  <rect x="134" y="192" width="120" height="18" fill="#cbd5e1"/>
  <rect x="150" y="232" width="44" height="36" rx="4" fill="#fef08a"/>
  <rect x="214" y="232" width="44" height="36" rx="4" fill="#fef08a"/>
  <rect x="330" y="226" width="46" height="44" rx="4" fill="#fde047"/>
  <!-- Wide polar treads -->
  <rect x="96" y="316" width="308" height="44" rx="18" fill="#1e293b" stroke="#475569" stroke-width="6"/>
  <circle cx="132" cy="338" r="11" fill="#64748b"/>
  <circle cx="192" cy="338" r="11" fill="#64748b"/>
  <circle cx="252" cy="338" r="11" fill="#64748b"/>
  <circle cx="312" cy="338" r="11" fill="#64748b"/>
  <circle cx="368" cy="338" r="11" fill="#64748b"/>
  <!-- Headlight beam -->
  <polygon points="388,284 512,248 512,340 388,304" fill="#fef08a" opacity="0.28"/>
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
        background: { r: 7, g: 13, b: 26, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated Kharkovchanka PWA icons in', outDir);
