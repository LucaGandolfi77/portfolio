/**
 * editor.js — pure image, colour and history helpers for Coloring Studio.
 * No DOM access: everything here can run in Node for tests.
 */

export const MAX_HISTORY = 25;
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

export function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function normalizeHex(value) {
  const raw = String(value == null ? '' : value).trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(raw)) return raw;
  if (/^#[0-9a-f]{3}$/.test(raw)) {
    return '#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3];
  }
  return null;
}

export function hexToRgb(value) {
  const hex = normalizeHex(value);
  if (!hex) return null;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ];
}

export function rgbToHex(r, g, b) {
  const toHex = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

export function rgbToHsl(r, g, b) {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToHex(h, s, l) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0, g = 0, b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function colorDistanceSq(a, b) {
  const dr = (a[0] || 0) - (b[0] || 0);
  const dg = (a[1] || 0) - (b[1] || 0);
  const db = (a[2] || 0) - (b[2] || 0);
  return dr * dr + dg * dg + db * db;
}

/**
 * Scanline flood fill on an RGBA buffer. Mutates `data` and returns
 * { filled, count }. The seed colour is captured before filling.
 */
export function floodFillPixels(data, width, height, startX, startY, fillRgb, tolerance = 32) {
  const w = Math.floor(width);
  const h = Math.floor(height);
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (!w || !h || !data || sx < 0 || sy < 0 || sx >= w || sy >= h) {
    return { filled: false, count: 0 };
  }
  const fill = [
    Math.round(clamp(fillRgb && fillRgb[0], 0, 255)),
    Math.round(clamp(fillRgb && fillRgb[1], 0, 255)),
    Math.round(clamp(fillRgb && fillRgb[2], 0, 255))
  ];
  const sp = (sy * w + sx) * 4;
  const target = [data[sp], data[sp + 1], data[sp + 2]];
  const tolSq = Math.max(0, Number(tolerance) || 0) ** 2;
  if (colorDistanceSq(target, fill) <= tolSq) return { filled: false, count: 0 };

  const visited = new Uint8Array(w * h);
  const stack = [sy * w + sx];
  let count = 0;
  const match = (index) => {
    const p = index * 4;
    const dr = data[p] - target[0];
    const dg = data[p + 1] - target[1];
    const db = data[p + 2] - target[2];
    return dr * dr + dg * dg + db * db <= tolSq;
  };

  while (stack.length) {
    const seed = stack.pop();
    if (visited[seed] || !match(seed)) continue;
    const y = Math.floor(seed / w);
    let x = seed - y * w;
    let x0 = x;
    while (x0 > 0 && !visited[y * w + x0 - 1] && match(y * w + x0 - 1)) x0 -= 1;
    let x1 = x;
    while (x1 < w - 1 && !visited[y * w + x1 + 1] && match(y * w + x1 + 1)) x1 += 1;
    let upOpen = false;
    let downOpen = false;
    for (let xi = x0; xi <= x1; xi += 1) {
      const index = y * w + xi;
      visited[index] = 1;
      const p = index * 4;
      data[p] = fill[0];
      data[p + 1] = fill[1];
      data[p + 2] = fill[2];
      data[p + 3] = 255;
      count += 1;
      if (y > 0) {
        const up = index - w;
        const ok = !visited[up] && match(up);
        if (ok && !upOpen) { stack.push(up); upOpen = true; } else if (!ok) upOpen = false;
      }
      if (y < h - 1) {
        const down = index + w;
        const ok = !visited[down] && match(down);
        if (ok && !downOpen) { stack.push(down); downOpen = true; } else if (!ok) downOpen = false;
      }
    }
  }
  return { filled: count > 0, count };
}

export function grayscaleImageData(imageData) {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data.length);
  for (let p = 0; p < data.length; p += 4) {
    const g = Math.round(data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114);
    out[p] = g;
    out[p + 1] = g;
    out[p + 2] = g;
    out[p + 3] = data[p + 3];
  }
  return { width, height, data: out };
}

/**
 * Sobel line-art extraction for the "Outlines" photo mode.
 * Returns white paper with dark edges and no alpha.
 */
export function sobelOutlineImageData(imageData, options = {}) {
  const { width, height, data } = imageData;
  const threshold = clamp(options.threshold ?? 0.1, 0, 1);
  const strength = clamp(options.strength ?? 2.4, 0.1, 8);
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i += 1, p += 4) {
    gray[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
  }
  const out = new Uint8ClampedArray(width * height * 4);
  for (let p = 0; p < out.length; p += 4) {
    out[p] = 255;
    out[p + 1] = 255;
    out[p + 2] = 255;
    out[p + 3] = 255;
  }
  if (width < 3 || height < 3) return { width, height, data: out };
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const tl = gray[i - width - 1], tc = gray[i - width], tr = gray[i - width + 1];
      const ml = gray[i - 1], mr = gray[i + 1];
      const bl = gray[i + width - 1], bc = gray[i + width], br = gray[i + width + 1];
      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.hypot(gx, gy) / 1020;
      if (mag > threshold) {
        const value = Math.round(255 * clamp(1 - (mag - threshold) * strength, 0, 1));
        const p = i * 4;
        out[p] = value;
        out[p + 1] = value;
        out[p + 2] = value;
      }
    }
  }
  return { width, height, data: out };
}

export function validateImageFile(file) {
  if (!file) return { ok: false, code: 'EMPTY' };
  if (!/^image\//i.test(String(file.type || ''))) return { ok: false, code: 'IMAGE_TYPE' };
  if (Number(file.size) > MAX_IMAGE_BYTES) return { ok: false, code: 'IMAGE_SIZE' };
  return { ok: true, code: '' };
}

export function slugify(value, fallback = 'coloring-studio') {
  const text = String(value == null ? '' : value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return text || fallback;
}

export function formatExportName(templateName, date = new Date()) {
  const value = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const stamp = value.toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
  const slug = slugify(templateName, '');
  return slug ? `coloring-studio-${slug}-${stamp}.png` : `coloring-studio-${stamp}.png`;
}

export function addRecent(list, value, max = 6) {
  const clean = Array.isArray(list) ? list.filter((item) => item !== value && item != null) : [];
  return [value, ...clean].slice(0, max);
}

export function filterTemplates(templates, options = {}) {
  const source = templates && typeof templates === 'object' ? templates : {};
  const category = options.category || 'All';
  const query = String(options.query || '').trim().toLowerCase();
  const favorites = options.favorites instanceof Set
    ? options.favorites
    : new Set(Array.isArray(options.favorites) ? options.favorites : []);
  const recent = Array.isArray(options.recent) ? options.recent : [];
  let keys = Object.keys(source);
  if (category === 'Favorites') keys = keys.filter((key) => favorites.has(key));
  else if (category === 'Recent') {
    keys = recent.filter((key) => Object.prototype.hasOwnProperty.call(source, key));
  } else if (category !== 'All') {
    keys = keys.filter((key) => source[key] && source[key].category === category);
  }
  if (query) {
    keys = keys.filter((key) => {
      const item = source[key] || {};
      return String(item.name || '').toLowerCase().includes(query) ||
        String(key).toLowerCase().includes(query) ||
        String(item.category || '').toLowerCase().includes(query);
    });
  }
  return keys;
}

export class HistoryStack {
  constructor(max = MAX_HISTORY) {
    this.max = Math.max(1, Math.floor(Number(max) || MAX_HISTORY));
    this.items = [];
    this.index = -1;
  }

  get canUndo() {
    return this.index > 0;
  }

  get canRedo() {
    return this.index >= 0 && this.index < this.items.length - 1;
  }

  get size() {
    return this.items.length;
  }

  push(item) {
    this.items = this.items.slice(0, this.index + 1);
    this.items.push(item);
    if (this.items.length > this.max) this.items.shift();
    this.index = this.items.length - 1;
    return this.index;
  }

  undo() {
    if (!this.canUndo) return null;
    this.index -= 1;
    return this.items[this.index];
  }

  redo() {
    if (!this.canRedo) return null;
    this.index += 1;
    return this.items[this.index];
  }

  current() {
    return this.index >= 0 ? this.items[this.index] : null;
  }

  reset() {
    this.items = [];
    this.index = -1;
  }
}
