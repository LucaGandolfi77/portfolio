/* Fashion Detect — approximate colour palette extraction (pure quantisation + DOM helper) */

const COLOR_NAMES = [
  { hex: '#000000', en: 'Black', it: 'Nero' },
  { hex: '#ffffff', en: 'White', it: 'Bianco' },
  { hex: '#808080', en: 'Grey', it: 'Grigio' },
  { hex: '#c0c0c0', en: 'Silver', it: 'Argento' },
  { hex: '#e53935', en: 'Red', it: 'Rosso' },
  { hex: '#ff7a9c', en: 'Pink', it: 'Rosa' },
  { hex: '#ff8c42', en: 'Orange', it: 'Arancione' },
  { hex: '#ffd166', en: 'Yellow', it: 'Giallo' },
  { hex: '#8bc34a', en: 'Green', it: 'Verde' },
  { hex: '#2ec4b6', en: 'Teal', it: 'Verde acqua' },
  { hex: '#5ad9ff', en: 'Cyan', it: 'Azzurro' },
  { hex: '#2f6fd6', en: 'Blue', it: 'Blu' },
  { hex: '#1b2a6b', en: 'Navy', it: 'Blu navy' },
  { hex: '#7b4bd6', en: 'Purple', it: 'Viola' },
  { hex: '#8b5e3c', en: 'Brown', it: 'Marrone' },
  { hex: '#f2d2bd', en: 'Beige', it: 'Beige' }
];

export function rgbToHex(r, g, b) {
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function quantizePalette(pixels, { count = 6, step = 3, mergeDistance = 52 } = {}) {
  const src = pixels || [];
  const buckets = new Map();
  let total = 0;
  for (let i = 0; i + 3 < src.length; i += 4 * Math.max(1, step)) {
    const r = src[i], g = src[i + 1], b = src[i + 2], a = src[i + 3];
    if (a < 128) continue;
    const key = ((r >> 5) << 10) | ((g >> 5) << 5) | (b >> 5);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { r: 0, g: 0, b: 0, n: 0 };
      buckets.set(key, bucket);
    }
    bucket.r += r; bucket.g += g; bucket.b += b; bucket.n++;
    total++;
  }
  if (!total) return [];
  const sorted = [...buckets.values()]
    .map((b) => ({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n, n: b.n }))
    .sort((a, b) => b.n - a.n);
  const chosen = [];
  for (const c of sorted) {
    const tooClose = chosen.some((p) => Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b) < mergeDistance);
    if (tooClose) continue;
    chosen.push(c);
    if (chosen.length >= count) break;
  }
  return chosen.map((c) => rgbToHex(c.r, c.g, c.b));
}

export function colorName(hex, lang = 'en') {
  const rgb = hexToRgb(hex);
  if (!rgb) return '';
  let best = COLOR_NAMES[0];
  let bestDist = Infinity;
  for (const entry of COLOR_NAMES) {
    const c = hexToRgb(entry.hex);
    // weighted RGB distance (approx perceptual)
    const dr = rgb.r - c.r, dg = rgb.g - c.g, db = rgb.b - c.b;
    const dist = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (dist < bestDist) { bestDist = dist; best = entry; }
  }
  return best[lang] || best.en;
}

export function paletteFromImage(img, count = 6) {
  try {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    return quantizePalette(data, { count, step: 1 });
  } catch (e) {
    return [];
  }
}
