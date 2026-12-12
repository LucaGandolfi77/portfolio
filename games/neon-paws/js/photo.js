/* Photo mode: frames and stickers around a picture of the game. frameSpec() is pure; compose() draws on a 2D canvas. */
export const FRAME_IDS = ['none', 'polaroid', 'hearts', 'stars', 'film'];
export const STICKER_IDS = ['heart', 'star', 'flower', 'moon', 'note'];
export const GLYPH = { heart: '♥', star: '★', flower: '✿', moon: '☾', note: '♪' };
export const MAX_STICKERS = 24;

/** Border widths are fractions of the shorter side of the picture. */
export function frameSpec(id) {
  switch (id) {
    case 'polaroid': return { top: 0.045, side: 0.045, bottom: 0.17, bg: '#fffaf0', ink: '#7a5668' };
    case 'hearts': return { top: 0.055, side: 0.055, bottom: 0.055, bg: '#ffc2d4', ink: '#ff5d8f', glyph: GLYPH.heart };
    case 'stars': return { top: 0.055, side: 0.055, bottom: 0.055, bg: '#2a2257', ink: '#ffe08a', glyph: GLYPH.star };
    case 'film': return { top: 0.09, side: 0, bottom: 0.09, bg: '#1c1a22', ink: '#f4ead8', holes: true };
    default: return { top: 0, side: 0, bottom: 0, bg: 'transparent', ink: '#fff' };
  }
}
/** The area the picture itself occupies inside a w x h photo. */
export function inner(id, w, h) { const f = frameSpec(id), m = Math.min(w, h); return { x: f.side * m, y: f.top * m, w: w - 2 * f.side * m, h: h - (f.top + f.bottom) * m }; }
/** A sticker click, as fractions of the whole photo, kept inside it. */
export function stickerAt(list, kind, fx, fy) { if (!STICKER_IDS.includes(kind)) return list; const l = list.slice(-(MAX_STICKERS - 1)); l.push({ k: kind, x: Math.min(0.97, Math.max(0.03, fx)), y: Math.min(0.97, Math.max(0.03, fy)) }); return l; }
export const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function compose(src, { frame = 'none', stickers = [], caption = '', maxW = 1600 } = {}) {
  const sw = src.width, sh = src.height, k = Math.min(1, maxW / sw), w = Math.round(sw * k), h = Math.round(sh * k), m = Math.min(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), f = frameSpec(frame), r = inner(frame, w, h);
  if (frame !== 'none') { g.fillStyle = f.bg; g.fillRect(0, 0, w, h); }
  g.drawImage(src, 0, 0, sw, sh, r.x, r.y, r.w, r.h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (f.glyph) { g.fillStyle = f.ink; g.font = `${m * 0.045}px serif`; const n = 14; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; for (const [x, y] of [[t * w, f.top * m / 2], [t * w, h - f.bottom * m / 2], [f.side * m / 2, t * h], [w - f.side * m / 2, t * h]]) g.fillText(f.glyph, x, y); } }
  if (f.holes) { g.fillStyle = f.ink; const n = Math.round(w / (m * 0.07)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * (w / n), s = m * 0.03; for (const y of [f.top * m / 2, h - f.bottom * m / 2]) { g.beginPath(); g.roundRect ? g.roundRect(x - s / 2, y - s / 2, s, s, s * 0.25) : g.rect(x - s / 2, y - s / 2, s, s); g.fill(); } } }
  if (caption && frame === 'polaroid') { g.fillStyle = f.ink; g.font = `italic ${m * 0.05}px Georgia, serif`; g.fillText(caption, w / 2, h - f.bottom * m / 2); }
  g.shadowColor = 'rgba(40,20,50,.35)'; g.shadowBlur = m * 0.01;
  for (const s of stickers) { g.font = `${m * 0.11}px serif`; g.fillStyle = { heart: '#ff5d8f', star: '#ffd45e', flower: '#ff9ac2', moon: '#fff1c4', note: '#9be7ff' }[s.k] || '#fff'; g.fillText(GLYPH[s.k] || '', s.x * w, s.y * h); }
  return c;
}
