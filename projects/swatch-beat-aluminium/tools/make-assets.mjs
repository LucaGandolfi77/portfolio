#!/usr/bin/env node
/**
 * Rigenera le icone PNG e l'immagine Open Graph di Beat Aluminium da icon.svg
 * usando Chrome headless (nessuna dipendenza npm).
 *
 * Uso:
 *   node projects/swatch-beat-aluminium/tools/make-assets.mjs
 *   CHROME_PATH=/path/to/chrome node projects/swatch-beat-aluminium/tools/make-assets.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(projectDir, 'icon.svg'), 'utf8');
const iconsDir = path.join(projectDir, 'icons');
const tmpDir = path.join(os.tmpdir(), 'beat-aluminium-assets');
fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  const hit = candidates.find((file) => fs.existsSync(file));
  if (!hit) {
    throw new Error('Chrome/Chromium non trovato. Imposta CHROME_PATH con il percorso del browser.');
  }
  return hit;
}

const chrome = findChrome();

function render({ name, size, width, height, html }) {
  const safe = name.replace(/[^\w.-]+/g, '-');
  const page = path.join(tmpDir, `${safe}.html`);
  const out = path.join(projectDir, name);
  fs.writeFileSync(page, html, 'utf8');
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${path.join(tmpDir, `profile-${safe}`)}`,
    `--window-size=${width},${height}`,
    '--default-background-color=00000000',
    `--screenshot=${out}`,
    `file:///${page.replace(/\\/g, '/')}`
  ];
  const res = spawnSync(chrome, args, { encoding: 'utf8', timeout: 90000 });
  if (res.error) throw res.error;
  if (!fs.existsSync(out)) throw new Error(`Chrome non ha generato ${out}: ${res.stderr || ''}`);
  console.log(`${path.relative(projectDir, out)} — ${size}`);
}

function iconHtml(innerSvg, size, background) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;background:${background};}
  svg{display:block;width:${size}px;height:${size}px;}
  </style></head><body>${innerSvg}</body></html>`;
}

// Regular "any" icons with transparent rounded corners.
render({ name: 'icons/icon-192.png', size: '192×192', width: 192, height: 192, html: iconHtml(svg, 192, 'transparent') });
render({ name: 'icons/icon-512.png', size: '512×512', width: 512, height: 512, html: iconHtml(svg, 512, 'transparent') });
render({ name: 'icons/apple-touch-icon.png', size: '180×180', width: 180, height: 180, html: iconHtml(svg, 180, '#090b0e') });

// Maskable icon: full-bleed background and artwork scaled inside the 80% safe zone.
const maskableSvg = svg
  .replace(
    '<rect width="512" height="512" rx="116" fill="url(#bg)"/>',
    '<rect width="512" height="512" fill="url(#bg)"/><g transform="translate(256 256) scale(0.78) translate(-256 -256)">'
  )
  .replace(/<\/svg>\s*$/, '</g></svg>');
render({ name: 'icons/icon-maskable-512.png', size: '512×512 maskable', width: 512, height: 512, html: iconHtml(maskableSvg, 512, '#090b0e') });

// 1200×630 Open Graph card: uses the Blender-rendered watch when available.
const heroPath = path.join(projectDir, 'graphics', 'watch-hero.png');
const heroData = fs.existsSync(heroPath)
  ? `data:image/png;base64,${fs.readFileSync(heroPath).toString('base64')}`
  : null;
const ogSvg = svg
  .replace(/^<svg[^>]*>/, '<svg class="watch" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">')
  .replace('<rect width="512" height="512" rx="116" fill="url(#bg)"/>', '');
const ogWatch = heroData
  ? `<img class="watch" src="${heroData}" alt="">`
  : ogSvg;
const ogHtml = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#090b0e;color:#eef1ef;
    font-family:"Helvetica Neue","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;}
  body{position:relative;background:
    radial-gradient(760px 520px at 24% 44%, rgba(76,140,165,.30), transparent 64%),
    radial-gradient(680px 430px at 86% 78%, rgba(214,156,86,.14), transparent 66%),
    linear-gradient(155deg,#10151a 0%,#090b0e 55%,#07090b 100%);}
  .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.03) 1px,transparent 1px);background-size:64px 64px;mask-image:radial-gradient(circle at 46% 48%,#000 0%,transparent 76%);}
  .wrap{position:relative;display:flex;align-items:center;gap:58px;height:100%;padding:44px 70px 44px 58px;}
  .watch-wrap{flex:0 0 466px;display:grid;place-items:center;filter:drop-shadow(0 28px 40px rgba(0,0,0,.62));}
  .watch{display:block;width:466px;height:466px;object-fit:contain;}
  .copy{flex:1;min-width:0;}
  .kicker{margin:0 0 22px;display:flex;align-items:center;gap:14px;font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:16px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:#8edbe6;}
  .kicker::before{content:"";width:34px;height:1px;background:currentColor;opacity:.8;}
  h1{margin:0;font-size:96px;line-height:.88;letter-spacing:-.045em;font-weight:700;color:#f5f2ea;}
  h1 span{display:block;font-weight:300;letter-spacing:-.03em;color:#bac4c9;}
  .lead{margin:24px 0 22px;max-width:37ch;font-size:22px;line-height:1.38;color:#a8b3b8;}
  .lead b{color:#edf2f1;font-weight:650;}
  .chip{display:inline-flex;align-items:center;gap:18px;padding:12px 20px;border-radius:16px;border:1px solid rgba(142,219,230,.28);background:rgba(142,219,230,.10);}
  .chip small{font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#95a3a9;}
  .chip strong{font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:.04em;color:#8edbe6;}
  .meta{margin:24px 0 0;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:12.5px;letter-spacing:.08em;color:#7d8a91;text-transform:uppercase;}
  .meta span{padding:6px 10px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:rgba(255,255,255,.03);}
  .url{margin:20px 0 0;font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:12px;letter-spacing:.04em;color:#5f6c74;white-space:nowrap;}
</style></head><body>
  <div class="grid"></div>
  <div class="wrap">
    <div class="watch-wrap">${ogWatch}</div>
    <div class="copy">
      <p class="kicker">Swatch .beat · 1998 → 2026</p>
      <h1>Beat <span>Aluminium</span></h1>
      <p class="lead">Il tempo di Internet in <b>1000 .beat</b> al giorno. Un omaggio PWA offline al leggendario orologio digitale in alluminio.</p>
      <div class="chip"><small>Ora Internet</small><strong>@542</strong></div>
      <p class="meta"><span>PWA offline</span><span>10 modalità</span><span>Vista 3D</span><span>Easter egg</span><span>Blender</span></p>
      <p class="url">lucagandolfi77.github.io/portfolio/projects/swatch-beat-aluminium/</p>
    </div>
  </div>
</body></html>`;
render({ name: 'icons/og-image.png', size: '1200×630 Open Graph', width: 1200, height: 630, html: ogHtml });
