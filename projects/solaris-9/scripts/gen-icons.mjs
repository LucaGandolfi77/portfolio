import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="72%">
      <stop offset="0%" stop-color="#0f2938"/>
      <stop offset="55%" stop-color="#081222"/>
      <stop offset="100%" stop-color="#050811"/>
    </radialGradient>
    <linearGradient id="brass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f7d788"/>
      <stop offset="50%" stop-color="#c98a3b"/>
      <stop offset="100%" stop-color="#7c4b18"/>
    </linearGradient>
    <radialGradient id="flora" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#9fffe5"/>
      <stop offset="55%" stop-color="#14e8b4"/>
      <stop offset="100%" stop-color="#096b64"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="184" fill="none" stroke="url(#brass)" stroke-width="6" opacity="0.55"/>
  <circle cx="256" cy="256" r="154" fill="none" stroke="#14e8b4" stroke-width="2.5" stroke-dasharray="10 8" opacity="0.6"/>
  <!-- Brass terrarium dome -->
  <path d="M168 310 L168 232 A88 88 0 0 1 344 232 L344 310 Z" fill="#0d202b" stroke="url(#brass)" stroke-width="10"/>
  <!-- Brass base chassis -->
  <rect x="148" y="308" width="216" height="56" rx="18" fill="url(#brass)"/>
  <circle cx="204" cy="336" r="12" fill="#050811" stroke="#14e8b4" stroke-width="4"/>
  <circle cx="308" cy="336" r="12" fill="#050811" stroke="#14e8b4" stroke-width="4"/>
  <!-- Pip glass-flora sprout -->
  <path d="M256 304 C256 266, 256 242, 256 218" stroke="#14e8b4" stroke-width="8" stroke-linecap="round"/>
  <path d="M256 250 C220 248, 200 220, 214 196 C238 202, 254 224, 256 250 Z" fill="url(#flora)"/>
  <path d="M256 238 C292 236, 312 208, 298 184 C274 190, 258 212, 256 238 Z" fill="url(#flora)"/>
  <circle cx="256" cy="198" r="22" fill="url(#flora)"/>
  <circle cx="256" cy="198" r="9" fill="#fef9c3"/>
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
        background: { r: 5, g: 8, b: 17, alpha: 1 },
      },
    })
      .composite([{ input: rendered, left: item.padding, top: item.padding }])
      .png()
      .toFile(path.join(outDir, item.name));
  } else {
    await sharp(rendered).toFile(path.join(outDir, item.name));
  }
}

console.log('Generated SOLARIS-9 icons in', outDir);
