/* Icons from one drawing: a hallway, one lamp, and a receiver left off the hook. node scripts/gen-icons.mjs [wide capture] [tall capture] */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
const pub = fileURLToPath(new URL('../public/', import.meta.url)); fs.mkdirSync(path.join(pub, 'icons'), { recursive: true }); fs.mkdirSync(path.join(pub, 'screens'), { recursive: true });
const cord = Array.from({ length: 46 }, (_, i) => { const t = i / 45, a = t * Math.PI * 13; return `${(318 + t * 64 + Math.cos(a) * 13).toFixed(1)},${(372 + t * 140 + Math.sin(a) * 7).toFixed(1)}`; }).join(' ');
const art = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
<radialGradient id="l" cx="256" cy="150" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6cf86"/><stop offset=".22" stop-color="#b98a45"/><stop offset=".6" stop-color="#3a3222"/><stop offset="1" stop-color="#0a1110"/></radialGradient>
<linearGradient id="f" x1="0" y1="330" x2="0" y2="512" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1a0f0b"/><stop offset="1" stop-color="#5a2417"/></linearGradient></defs>
<rect width="512" height="512" fill="#0a1110"/><g transform="translate(256 256) scale(${k}) translate(-256 -256)">
<path d="M-90-90H602V602H-90z" fill="url(#l)"/><path d="M-90 602 196 336H316L602 602z" fill="url(#f)"/><path d="M-90-90 196 176H316L602-90z" fill="#c69a55" opacity=".32"/>
<path d="M196 176H316V336H196z" fill="#070b0b"/><path d="M196 176-90-90M316 176 602-90M196 336-90 602M316 336 602 602" stroke="#0a1110" stroke-width="5" opacity=".7"/>
<path d="M241 336V262q-7-34 15-40 22 6 15 40v74z" fill="#010202"/><ellipse cx="256" cy="112" rx="46" ry="15" fill="#ffe9b8"/>
<polyline points="${cord}" fill="none" stroke="#0a0d0d" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<g transform="rotate(-24 236 392)"><path d="M118 382q118-66 236 0l8 34q2 16-14 18l-44 4q-14 0-17-14l-4-17q-47-14-94 0l-4 17q-3 14-17 14l-44-4q-16-2-14-18z" fill="#0b0f0f" stroke="#e2ab55" stroke-width="5"/></g></g></svg>`;
fs.writeFileSync(path.join(pub, 'icons/favicon.svg'), art(1)); for (const s of [192, 512]) for (const [n, k] of [['icon', 1], ['maskable', .82]]) await sharp(Buffer.from(art(k)), { density: 144 }).resize(s, s).png({ compressionLevel: 9 }).toFile(path.join(pub, `icons/${n}-${s}.png`));
for (const [f, n, w, h] of [[process.argv[2], 'wide', 1280, 720], [process.argv[3], 'tall', 750, 1334]]) if (f) await sharp(f).resize(w, h).png({ compressionLevel: 9, palette: true, quality: 85 }).toFile(path.join(pub, `screens/shot-${n}.png`));
