/**
 * ocr-tools.js — pure image/text algorithms for Text Lab (no DOM dependencies).
 * Used by the browser controller for deskew, auto-crop, binarization, word
 * overlays, text workspace, exports and history filtering.
 */

export function clampNumber(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/** RGBA image data → luminance array (0..255). */
export function toGrayscale(imageData) {
  const { width, height, data } = imageData || {};
  const total = (width || 0) * (height || 0);
  const gray = new Uint8Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
  }
  return gray;
}

/** Otsu threshold over a grayscale buffer. */
export function otsuThreshold(gray) {
  const hist = new Array(256).fill(0);
  let total = 0;
  for (let i = 0; i < gray.length; i++) {
    hist[gray[i]]++;
    total++;
  }
  if (!total) return 128;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

/** Binarize an RGBA image buffer in place-safe copy. */
export function binarizeImageData(imageData, threshold = null) {
  const width = imageData.width;
  const height = imageData.height;
  const src = imageData.data;
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = Math.round(0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]);
  }
  const cut = threshold == null ? otsuThreshold(gray) : clampNumber(threshold, 0, 255);
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const v = gray[i] > cut ? 255 : 0;
    out[p] = v;
    out[p + 1] = v;
    out[p + 2] = v;
    out[p + 3] = 255;
  }
  return { width, height, data: out };
}

/** Light 3x3 sharpen convolution. */
export function sharpenImageData(imageData, amount = 1) {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data.length);
  const a = clampNumber(amount, 0, 2);
  const center = 1 + 4 * a;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const cur = data[i + c];
        const up = y > 0 ? data[i - width * 4 + c] : cur;
        const down = y < height - 1 ? data[i + width * 4 + c] : cur;
        const left = x > 0 ? data[i - 4 + c] : cur;
        const right = x < width - 1 ? data[i + 4 + c] : cur;
        out[i + c] = Math.max(0, Math.min(255, Math.round(cur * center - (up + down + left + right) * a)));
      }
      out[i + 3] = data[i + 3];
    }
  }
  return { width, height, data: out };
}

function downsampleGray(imageData, maxSide = 260) {
  const { width, height } = imageData;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.max(8, Math.round(width * scale));
  const h = Math.max(8, Math.round(height * scale));
  const gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(height - 1, Math.floor(y / scale));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(width - 1, Math.floor(x / scale));
      const p = (sy * width + sx) * 4;
      gray[y * w + x] = Math.round(0.299 * imageData.data[p] + 0.587 * imageData.data[p + 1] + 0.114 * imageData.data[p + 2]);
    }
  }
  return { width: w, height: h, gray };
}

/** Horizontal projection variance score after rotating the dark mask by angle. */
export function projectionScore(imageData, angleDeg, options = {}) {
  const { width: w, height: h, gray } = options.sampled || downsampleGray(imageData, options.maxSide || 220);
  const parts = options.parts || (() => {
    const cut = otsuThreshold(gray);
    const pts = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (gray[y * w + x] <= cut) pts.push(x - w / 2, y - h / 2);
      }
    }
    return pts;
  })();
  if (!parts.length) return 0;
  const a = (angleDeg * Math.PI) / 180;
  const sin = Math.sin(a), cos = Math.cos(a);
  const bins = new Float64Array(Math.ceil(Math.hypot(w, h)) + 2);
  const offset = bins.length / 2;
  for (let i = 0; i < parts.length; i += 2) {
    const x = parts[i], y = parts[i + 1];
    const yr = x * sin + y * cos;
    const idx = Math.max(0, Math.min(bins.length - 1, Math.round(yr + offset)));
    bins[idx]++;
  }
  let sum = 0, sumSq = 0;
  for (let i = 0; i < bins.length; i++) {
    sum += bins[i];
    sumSq += bins[i] * bins[i];
  }
  const variance = sumSq - (sum * sum) / bins.length;
  return Math.max(0, variance);
}

/** Estimate the rotation angle (degrees, -maxAngle..maxAngle) that straightens text. */
export function estimateDeskew(imageData, options = {}) {
  const maxAngle = options.maxAngle ?? 8;
  const step = options.step ?? 0.5;
  const sampled = downsampleGray(imageData, options.maxSide || 220);
  const gray = sampled.gray;
  const cut = otsuThreshold(gray);
  const pts = [];
  for (let y = 0; y < sampled.height; y++) {
    for (let x = 0; x < sampled.width; x++) {
      if (gray[y * sampled.width + x] <= cut) pts.push(x - sampled.width / 2, y - sampled.height / 2);
    }
  }
  const ctx = { sampled, parts: pts, maxSide: options.maxSide || 220 };
  let bestAngle = 0, bestScore = -1;
  const scores = [];
  for (let a = -maxAngle; a <= maxAngle + 1e-6; a += step) {
    const score = projectionScore(imageData, a, ctx);
    scores.push({ angle: Math.round(a * 10) / 10, score });
    if (score > bestScore) {
      bestScore = score;
      bestAngle = a;
    }
  }
  return { angle: Math.round(bestAngle * 10) / 10, scores, bestScore };
}

/** Detect the bounding box of the foreground content (normalized 0..1). */
export function detectDocumentBounds(imageData, options = {}) {
  const { width: w, height: h, gray } = downsampleGray(imageData, options.maxSide || 220);
  const darkThreshold = options.darkThreshold ?? 26;
  // Background estimate from the four image borders.
  const border = [];
  for (let x = 0; x < w; x++) {
    border.push(gray[x], gray[(h - 1) * w + x]);
  }
  for (let y = 0; y < h; y++) {
    border.push(gray[y * w], gray[y * w + w - 1]);
  }
  border.sort((a, b) => a - b);
  const bg = border[Math.floor(border.length * 0.5)];
  const rowHits = new Uint32Array(h);
  const colHits = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const g = gray[y * w + x];
      if (Math.abs(g - bg) > darkThreshold) {
        rowHits[y]++;
        colHits[x]++;
      }
    }
  }
  const minCol = Math.max(1, Math.floor(w * 0.012));
  const minRow = Math.max(1, Math.floor(h * 0.012));
  let x0 = -1, x1 = -1, y0 = -1, y1 = -1;
  for (let x = 0; x < w; x++) if (colHits[x] >= minCol) { if (x0 < 0) x0 = x; x1 = x; }
  for (let y = 0; y < h; y++) if (rowHits[y] >= minRow) { if (y0 < 0) y0 = y; y1 = y; }
  if (x0 < 0 || y0 < 0 || x1 <= x0 || y1 <= y0) return null;
  const padX = Math.round(w * (options.pad ?? 0.035));
  const padY = Math.round(h * (options.pad ?? 0.045));
  x0 = Math.max(0, x0 - padX); y0 = Math.max(0, y0 - padY);
  x1 = Math.min(w - 1, x1 + padX); y1 = Math.min(h - 1, y1 + padY);
  if ((x1 - x0) * (y1 - y0) > w * h * 0.985) return null;
  return {
    x: x0 / w,
    y: y0 / h,
    w: (x1 - x0 + 1) / w,
    h: (y1 - y0 + 1) / h
  };
}

export function clampRect(rect) {
  if (!rect) return null;
  const x = Number(clampNumber(rect.x, 0, 0.98).toFixed(6));
  const y = Number(clampNumber(rect.y, 0, 0.98).toFixed(6));
  const w = Number(clampNumber(rect.w, 0.02, 1 - x).toFixed(6));
  const h = Number(clampNumber(rect.h, 0.02, 1 - y).toFixed(6));
  return { x, y, w, h };
}

/* ── Text workspace ────────────────────────────────────────────────── */
function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function searchReplace(text, query, replacement = '', options = {}) {
  const source = String(text == null ? '' : text);
  const needle = String(query == null ? '' : query);
  if (!needle) return { text: source, count: 0, error: '' };
  let pattern;
  try {
    const flags = options.regex ? (options.caseSensitive ? 'g' : 'gi') : (options.caseSensitive ? 'g' : 'gi');
    pattern = new RegExp(options.regex ? needle : escapeRegExp(needle), flags);
  } catch (err) {
    return { text: source, count: 0, error: 'regex' };
  }
  let count = 0;
  const out = source.replace(pattern, (...args) => {
    count++;
    return String(replacement == null ? '' : replacement).replace(/\$(?:\{(\d+)\}|(\d+))/g, (_, a, b) => args[Number(a || b)] ?? '');
  });
  return { text: out, count, error: '' };
}

export function transformText(text, mode) {
  const value = String(text == null ? '' : text);
  switch (mode) {
    case 'upper': return value.toUpperCase();
    case 'lower': return value.toLowerCase();
    case 'title': return value.replace(/\p{L}[\p{L}'’-]*/gu, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
    case 'join-lines':
      return value
        .replace(/([\p{L}\p{N},;:])-\n([\p{L}])/gu, '$1$2')
        .replace(/([^\n])\n(?!\n)/g, '$1 ')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    case 'dehyphenate': return value.replace(/([\p{L}\p{N}])-\n([\p{L}])/gu, '$1$2');
    case 'collapse-spaces': return value.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
    default: return value;
  }
}

export function textStatsExtended(text) {
  const value = String(text == null ? '' : text);
  const trimmed = value.trim();
  const sentences = trimmed ? (trimmed.match(/[^.!?…]+[.!?…]+(?=\s|$)|[^.!?…]+$/g) || []).filter((s) => s.trim()).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim()).length : 0;
  const words = trimmed ? (trimmed.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []) : [];
  const counts = new Map();
  const stop = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'not', 'you', 'your', 'che', 'per', 'con', 'una', 'uno', 'del', 'della', 'dei', 'delle', 'non', 'sono', 'come', 'più', 'anche', 'nel', 'nella']);
  for (const raw of words) {
    const word = raw.toLowerCase();
    if (word.length < 3 || stop.has(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  const topWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }));
  return {
    sentences,
    paragraphs,
    words: words.length,
    avgWordsPerSentence: sentences ? Math.round((words.length / sentences) * 10) / 10 : 0,
    topWords
  };
}

/* ── Tesseract words / exports ─────────────────────────────────────── */
function normalizeWord(raw) {
  if (!raw) return null;
  const text = String(raw.text == null ? '' : raw.text).trim();
  if (!text) return null;
  const bbox = raw.bbox || {};
  const x0 = Number(bbox.x0 ?? raw.left ?? 0);
  const y0 = Number(bbox.y0 ?? raw.top ?? 0);
  const x1 = Number(bbox.x1 ?? (raw.left != null ? Number(raw.left) + Number(raw.width || 0) : 0));
  const y1 = Number(bbox.y1 ?? (raw.top != null ? Number(raw.top) + Number(raw.height || 0) : 0));
  const conf = Number(raw.confidence ?? raw.conf);
  return {
    text,
    confidence: Number.isFinite(conf) ? Math.max(0, Math.min(100, Math.round(conf))) : 0,
    bbox: { x0, y0, x1, y1 }
  };
}

function collectBlockWords(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node.words)) {
    for (const w of node.words) {
      const norm = normalizeWord(w);
      if (norm) out.push(norm);
    }
  }
  if (Array.isArray(node.paragraphs)) for (const p of node.paragraphs) collectBlockWords(p, out);
  if (Array.isArray(node.lines)) for (const l of node.lines) collectBlockWords(l, out);
  if (Array.isArray(node.blocks)) for (const b of node.blocks) collectBlockWords(b, out);
}

export function parseTsvWords(tsv) {
  const lines = String(tsv || '').trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split('\t');
  const idx = {};
  header.forEach((name, i) => { idx[name] = i; });
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t');
    const text = (cols[idx.text] || '').trim();
    if (!text) continue;
    const left = Number(cols[idx.left]) || 0;
    const top = Number(cols[idx.top]) || 0;
    const width = Number(cols[idx.width]) || 0;
    const height = Number(cols[idx.height]) || 0;
    const conf = Number(cols[idx.conf]);
    out.push({
      text,
      confidence: Number.isFinite(conf) ? Math.max(0, Math.min(100, Math.round(conf))) : 0,
      bbox: { x0: left, y0: top, x1: left + width, y1: top + height }
    });
  }
  return out;
}

export function extractWords(data) {
  if (!data) return [];
  if (Array.isArray(data.words) && data.words.length) {
    return data.words.map(normalizeWord).filter(Boolean);
  }
  if (typeof data.tsv === 'string' && data.tsv.trim()) {
    const words = parseTsvWords(data.tsv);
    if (words.length) return words;
  }
  const out = [];
  if (Array.isArray(data.blocks)) {
    for (const block of data.blocks) collectBlockWords(block, out);
  }
  return out;
}

export function findWordAtPoint(words, x, y) {
  if (!Array.isArray(words)) return -1;
  for (let i = words.length - 1; i >= 0; i--) {
    const b = words[i] && words[i].bbox;
    if (!b) continue;
    if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return i;
  }
  return -1;
}

export function wordConfidenceBand(confidence) {
  const n = Number(confidence) || 0;
  if (n >= 80) return 'high';
  if (n >= 55) return 'medium';
  return 'low';
}

export function exportMarkdown(result) {
  const r = result || {};
  const language = r.language || '';
  const confidence = Number(r.confidence) || 0;
  return `# Text Lab OCR\n\n- Language: ${language || '—'}\n- Confidence: ${Math.round(confidence)}%\n\n---\n\n${r.text || ''}\n`;
}

export function exportJson(result) {
  const r = result || {};
  return JSON.stringify({
    app: 'text-lab',
    exportedAt: new Date().toISOString(),
    language: r.language || '',
    confidence: Math.round(Number(r.confidence) || 0),
    duration: r.duration || 0,
    text: r.text || '',
    words: Array.isArray(r.words) ? r.words : []
  }, null, 2);
}

function csvCell(value) {
  const s = String(value == null ? '' : value);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function exportWordsCsv(words) {
  const rows = ['text,confidence,left,top,width,height'];
  for (const w of words || []) {
    const b = w.bbox || {};
    rows.push([
      csvCell(w.text), Math.round(Number(w.confidence) || 0),
      Math.round(b.x0 || 0), Math.round(b.y0 || 0),
      Math.round((b.x1 || 0) - (b.x0 || 0)), Math.round((b.y1 || 0) - (b.y0 || 0))
    ].join(','));
  }
  return rows.join('\n') + '\n';
}

export function filterHistory(items, query = '', pinnedOnly = false) {
  const list = Array.isArray(items) ? items : [];
  const q = String(query || '').trim().toLowerCase();
  return list.filter((item) => {
    if (pinnedOnly && !item.pinned) return false;
    if (!q) return true;
    return String(item.text || '').toLowerCase().includes(q) ||
      String(item.language || '').toLowerCase().includes(q);
  });
}

export function sortHistory(items) {
  return [...(items || [])].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export function preprocessPreset(name) {
  switch (name) {
    case 'document':
      return { grayscale: true, contrast: true, binarize: true, sharpen: false, invert: false };
    case 'photo':
      return { grayscale: false, contrast: false, binarize: false, sharpen: true, invert: false };
    case 'auto':
      return { grayscale: true, contrast: true, binarize: false, sharpen: false, invert: false };
    default:
      return { grayscale: false, contrast: false, binarize: false, sharpen: false, invert: false };
  }
}

export function combineBatchResults(results) {
  const list = (results || []).filter((r) => r && String(r.text || '').trim());
  if (!list.length) return '';
  if (list.length === 1) return list[0].text;
  return list.map((r) => `=== ${r.name || 'Scan'} (${Math.round(Number(r.confidence) || 0)}%) ===\n${r.text}`).join('\n\n');
}
