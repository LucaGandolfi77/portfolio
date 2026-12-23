/**
 * Generates deterministic PWA icons (192/512 + maskable + favicon) and
 * wide/tall screenshots for "Les Misérables — L'Aube des Ombres" via sharp.
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outIcons = join(root, 'public', 'icons');
const outScreens = join(root, 'public', 'screens');

function iconSvg(size, maskable = false) {
  const pad = maskable ? size * 0.14 : 0;
  const cx = size / 2;
  const cy = size / 2;
  const s = (size - pad * 2) * 0.64;
  const stroke = Math.max(2, size * 0.014);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="70%">
      <stop offset="0%" stop-color="#2a1b2e"/>
      <stop offset="55%" stop-color="#130d19"/>
      <stop offset="100%" stop-color="#07050b"/>
    </radialGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffe6a6" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="#f0b85c" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#f0b85c" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff0c2"/>
      <stop offset="45%" stop-color="#e7b563"/>
      <stop offset="100%" stop-color="#9b6630"/>
    </linearGradient>
    <linearGradient id="wax" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f4e6c8"/>
      <stop offset="100%" stop-color="#c9b38d"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#bg)"/>
  <circle cx="${cx}" cy="${(cy - s * 0.12).toFixed(1)}" r="${(s * 0.72).toFixed(1)}" fill="url(#halo)"/>
  <!-- arched gothic window frame -->
  <path d="M${(cx - s * 0.38).toFixed(1)} ${(cy + s * 0.46).toFixed(1)} L${(cx - s * 0.38).toFixed(1)} ${(cy - s * 0.1).toFixed(1)} Q${cx.toFixed(1)} ${(cy - s * 0.62).toFixed(1)} ${(cx + s * 0.38).toFixed(1)} ${(cy - s * 0.1).toFixed(1)} L${(cx + s * 0.38).toFixed(1)} ${(cy + s * 0.46).toFixed(1)} Z" fill="none" stroke="#8f6b3e" stroke-width="${(stroke * 1.8).toFixed(1)}" opacity="0.75"/>
  <!-- golden thread -->
  <path d="M${(cx - s * 0.46).toFixed(1)} ${(cy + s * 0.2).toFixed(1)} C${(cx - s * 0.18).toFixed(1)} ${(cy - s * 0.08).toFixed(1)} ${(cx + s * 0.18).toFixed(1)} ${(cy + s * 0.34).toFixed(1)} ${(cx + s * 0.48).toFixed(1)} ${(cy - s * 0.3).toFixed(1)}" fill="none" stroke="#f2c879" stroke-width="${(stroke * 1.4).toFixed(1)}" stroke-linecap="round"/>
  <!-- candle body -->
  <rect x="${(cx - s * 0.11).toFixed(1)}" y="${(cy - s * 0.02).toFixed(1)}" width="${(s * 0.22).toFixed(1)}" height="${(s * 0.46).toFixed(1)}" rx="${(s * 0.04).toFixed(1)}" fill="url(#wax)" stroke="#8a7554" stroke-width="${(stroke * 0.6).toFixed(1)}"/>
  <!-- candlestick holder -->
  <rect x="${(cx - s * 0.24).toFixed(1)}" y="${(cy + s * 0.42).toFixed(1)}" width="${(s * 0.48).toFixed(1)}" height="${(s * 0.09).toFixed(1)}" rx="${(s * 0.04).toFixed(1)}" fill="url(#gold)"/>
  <rect x="${(cx - s * 0.05).toFixed(1)}" y="${(cy + s * 0.5).toFixed(1)}" width="${(s * 0.1).toFixed(1)}" height="${(s * 0.08).toFixed(1)}" fill="#9b6630"/>
  <!-- flame -->
  <path d="M${cx.toFixed(1)} ${(cy - s * 0.44).toFixed(1)} C${(cx + s * 0.14).toFixed(1)} ${(cy - s * 0.25).toFixed(1)} ${(cx + s * 0.1).toFixed(1)} ${(cy - s * 0.07).toFixed(1)} ${cx.toFixed(1)} ${(cy - s * 0.04).toFixed(1)} C${(cx - s * 0.1).toFixed(1)} ${(cy - s * 0.07).toFixed(1)} ${(cx - s * 0.14).toFixed(1)} ${(cy - s * 0.25).toFixed(1)} ${cx.toFixed(1)} ${(cy - s * 0.44).toFixed(1)} Z" fill="#ffd67d"/>
  <path d="M${cx.toFixed(1)} ${(cy - s * 0.28).toFixed(1)} C${(cx + s * 0.06).toFixed(1)} ${(cy - s * 0.19).toFixed(1)} ${(cx + s * 0.04).toFixed(1)} ${(cy - s * 0.1).toFixed(1)} ${cx.toFixed(1)} ${(cy - s * 0.08).toFixed(1)} C${(cx - s * 0.04).toFixed(1)} ${(cy - s * 0.1).toFixed(1)} ${(cx - s * 0.06).toFixed(1)} ${(cy - s * 0.19).toFixed(1)} ${cx.toFixed(1)} ${(cy - s * 0.28).toFixed(1)} Z" fill="#fff5d6"/>
</svg>`;
}

function screenSvg(w, h) {
  const cx = w / 2;
  const u = Math.min(w, h);
  const ground = h * 0.68;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#07060f"/>
      <stop offset="52%" stop-color="#1a1428"/>
      <stop offset="82%" stop-color="#3a2030"/>
      <stop offset="100%" stop-color="#6b3f36"/>
    </linearGradient>
    <radialGradient id="dawn" cx="50%" cy="100%" r="65%">
      <stop offset="0%" stop-color="#ffcf87" stop-opacity="0.65"/>
      <stop offset="60%" stop-color="#d57a4a" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#d57a4a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="street" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1b1420"/>
      <stop offset="100%" stop-color="#09070d"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffe2a0" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#ffb45e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sky)"/>
  <rect y="${ground.toFixed(0)}" width="${w}" height="${(h - ground).toFixed(0)}" fill="url(#street)"/>
  <ellipse cx="${cx.toFixed(0)}" cy="${h.toFixed(0)}" rx="${(w * 0.62).toFixed(0)}" ry="${(h * 0.28).toFixed(0)}" fill="url(#dawn)"/>
  <!-- distant Paris roofs -->
  <path d="M0 ${(ground * 0.78).toFixed(0)} L${(w * 0.08).toFixed(0)} ${(ground * 0.62).toFixed(0)} L${(w * 0.12).toFixed(0)} ${(ground * 0.68).toFixed(0)} L${(w * 0.16).toFixed(0)} ${(ground * 0.62).toFixed(0)} L${(w * 0.2).toFixed(0)} ${(ground * 0.7).toFixed(0)} L${(w * 0.26).toFixed(0)} ${(ground * 0.66).toFixed(0)} L${(w * 0.3).toFixed(0)} ${(ground * 0.56).toFixed(0)} L${(w * 0.34).toFixed(0)} ${(ground * 0.72).toFixed(0)} L${(w * 0.52).toFixed(0)} ${(ground * 0.7).toFixed(0)} L${(w * 0.58).toFixed(0)} ${(ground * 0.5).toFixed(0)} L${(w * 0.585).toFixed(0)} ${(ground * 0.36).toFixed(0)} L${(w * 0.6).toFixed(0)} ${(ground * 0.5).toFixed(0)} L${(w * 0.66).toFixed(0)} ${(ground * 0.68).toFixed(0)} L${(w * 0.72).toFixed(0)} ${(ground * 0.64).toFixed(0)} L${(w * 0.78).toFixed(0)} ${(ground * 0.72).toFixed(0)} L${(w * 0.84).toFixed(0)} ${(ground * 0.62).toFixed(0)} L${(w * 0.9).toFixed(0)} ${(ground * 0.7).toFixed(0)} L${w} ${(ground * 0.64).toFixed(0)} L${w} ${(ground * 0.8).toFixed(0)} L0 ${(ground * 0.8).toFixed(0)} Z" fill="#0d0a15"/>
  <!-- glowing windows -->
  <g fill="#f2c879" opacity="0.7">
    <rect x="${(w * 0.13).toFixed(0)}" y="${(ground * 0.68).toFixed(0)}" width="${(u * 0.012).toFixed(0)}" height="${(u * 0.018).toFixed(0)}"/>
    <rect x="${(w * 0.27).toFixed(0)}" y="${(ground * 0.62).toFixed(0)}" width="${(u * 0.012).toFixed(0)}" height="${(u * 0.018).toFixed(0)}"/>
    <rect x="${(w * 0.74).toFixed(0)}" y="${(ground * 0.67).toFixed(0)}" width="${(u * 0.012).toFixed(0)}" height="${(u * 0.018).toFixed(0)}"/>
    <rect x="${(w * 0.88).toFixed(0)}" y="${(ground * 0.65).toFixed(0)}" width="${(u * 0.012).toFixed(0)}" height="${(u * 0.018).toFixed(0)}"/>
  </g>
  <!-- barricade -->
  <g fill="#120d15">
    <rect x="${(w * 0.16).toFixed(0)}" y="${(ground * 0.86).toFixed(0)}" width="${(w * 0.68).toFixed(0)}" height="${(u * 0.035).toFixed(0)}"/>
    <rect x="${(w * 0.24).toFixed(0)}" y="${(ground * 0.78).toFixed(0)}" width="${(w * 0.52).toFixed(0)}" height="${(u * 0.025).toFixed(0)}"/>
    <circle cx="${(w * 0.3).toFixed(0)}" cy="${(ground * 0.82).toFixed(0)}" r="${(u * 0.05).toFixed(0)}"/>
    <circle cx="${(w * 0.68).toFixed(0)}" cy="${(ground * 0.84).toFixed(0)}" r="${(u * 0.045).toFixed(0)}"/>
  </g>
  <!-- red flag -->
  <path d="M${(w * 0.5).toFixed(0)} ${(ground * 0.56).toFixed(0)} L${(w * 0.5).toFixed(0)} ${(ground * 0.8).toFixed(0)}" stroke="#8e2f2a" stroke-width="${(u * 0.006).toFixed(1)}"/>
  <path d="M${(w * 0.5).toFixed(0)} ${(ground * 0.56).toFixed(0)} L${(w * 0.56).toFixed(0)} ${(ground * 0.6).toFixed(0)} L${(w * 0.5).toFixed(0)} ${(ground * 0.64).toFixed(0)} Z" fill="#a63a30"/>
  <!-- golden thread and candle -->
  <path d="M${(w * 0.04).toFixed(0)} ${(h * 0.3).toFixed(0)} C${(w * 0.25).toFixed(0)} ${(h * 0.42).toFixed(0)} ${(w * 0.62).toFixed(0)} ${(h * 0.2).toFixed(0)} ${(w * 0.94).toFixed(0)} ${(h * 0.34).toFixed(0)}" fill="none" stroke="#f2c879" stroke-width="${(u * 0.006).toFixed(1)}" stroke-linecap="round" opacity="0.85"/>
  <circle cx="${(w * 0.5).toFixed(0)}" cy="${(h * 0.34).toFixed(0)}" r="${(u * 0.22).toFixed(0)}" fill="url(#glow)"/>
  <rect x="${(cx - u * 0.02).toFixed(0)}" y="${(h * 0.34).toFixed(0)}" width="${(u * 0.04).toFixed(0)}" height="${(u * 0.1).toFixed(0)}" rx="${(u * 0.01).toFixed(0)}" fill="#f4e6c8"/>
  <path d="M${cx.toFixed(0)} ${(h * 0.255).toFixed(0)} C${(cx + u * 0.03).toFixed(0)} ${(h * 0.29).toFixed(0)} ${(cx + u * 0.022).toFixed(0)} ${(h * 0.325).toFixed(0)} ${cx.toFixed(0)} ${(h * 0.332).toFixed(0)} C${(cx - u * 0.022).toFixed(0)} ${(h * 0.325).toFixed(0)} ${(cx - u * 0.03).toFixed(0)} ${(h * 0.29).toFixed(0)} ${cx.toFixed(0)} ${(h * 0.255).toFixed(0)} Z" fill="#ffd67d"/>
  <text x="${cx.toFixed(0)}" y="${(h * 0.14).toFixed(0)}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${(u * 0.085).toFixed(0)}" fill="#f4e6c8" letter-spacing="${(u * 0.012).toFixed(1)}">LES MISÉRABLES</text>
  <text x="${cx.toFixed(0)}" y="${(h * 0.195).toFixed(0)}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="${(u * 0.045).toFixed(0)}" fill="#e3b45c" letter-spacing="${(u * 0.01).toFixed(1)}">L'Aube des Ombres</text>
  <text x="${cx.toFixed(0)}" y="${(h * 0.94).toFixed(0)}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="${(u * 0.026).toFixed(0)}" fill="#cbb98f" letter-spacing="3">ACTION-ADVENTURE · THÉÂTRE DE PAPIER · PWA</text>
</svg>`;
}

await mkdir(outIcons, { recursive: true });
await mkdir(outScreens, { recursive: true });
await writeFile(join(outIcons, 'favicon.svg'), iconSvg(128, false));
for (const size of [192, 512]) {
  await sharp(Buffer.from(iconSvg(size, false))).png().toFile(join(outIcons, `icon-${size}.png`));
  await sharp(Buffer.from(iconSvg(size, true))).png().toFile(join(outIcons, `maskable-${size}.png`));
}
await sharp(Buffer.from(screenSvg(1280, 720))).png().toFile(join(outScreens, 'shot-wide.png'));
await sharp(Buffer.from(screenSvg(750, 1334))).png().toFile(join(outScreens, 'shot-tall.png'));
console.log("Generated Les Misérables — L'Aube des Ombres icons and screenshots.");
