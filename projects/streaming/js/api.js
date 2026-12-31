/* Streaming — Internet Archive & YouTube helpers (pure, DOM-free, testable) */
import { API, METADATA, DOWNLOAD, DETAILS, ARCHIVE_IMG, YOUTUBE_EMBED, PAGE_SIZE, MAX_ROWS } from './config.js';

export function buildQuery(terms, opts = {}) {
  const clean = String(terms || '').replace(/["']/g, '').trim();
  const parts = [];
  if (clean) parts.push(clean.split(/\s+/).filter(Boolean).map((w) => `(${w})`).join(' AND '));
  if (opts.category) parts.push(`collection:${opts.category}`);
  else parts.push('mediatype:movies');
  if (opts.publicDomain) parts.push('licenseurl:*publicdomain*');
  const from = String(opts.yearFrom ?? '').trim();
  const to = String(opts.yearTo ?? '').trim();
  const fromNum = /^\d{4}$/.test(from) ? from : '';
  const toNum = /^\d{4}$/.test(to) ? to : '';
  if (fromNum || toNum) parts.push(`year:[${fromNum || '*'} TO ${toNum || '*'}]`);
  return parts.join(' AND ');
}

export function searchUrl(query, opts = {}) {
  const u = new URL(API);
  u.searchParams.set('q', query);
  u.searchParams.set('sort[]', opts.sort || 'week desc');
  ['identifier', 'title', 'description', 'creator', 'date', 'downloads', 'licenseurl', 'mediatype', 'subject']
    .forEach((field) => u.searchParams.append('fl[]', field));
  const rows = Math.min(MAX_ROWS, Math.max(1, Math.floor(Number(opts.rows) || PAGE_SIZE)));
  const page = Math.max(1, Math.floor(Number(opts.page) || 1));
  u.searchParams.set('rows', String(rows));
  u.searchParams.set('page', String(page));
  u.searchParams.set('output', 'json');
  return u.toString();
}

export function cleanText(value, max = 400) {
  const text = String(Array.isArray(value) ? value[0] : (value ?? ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return text.slice(0, max);
}

export function normalizeDoc(doc) {
  const src = doc || {};
  const identifier = String(src.identifier || '').trim();
  const creator = Array.isArray(src.creator) ? cleanText(src.creator[0] || '', 120) : cleanText(src.creator || '', 120);
  const date = String(src.date || src.year || '').trim();
  const yearMatch = date.match(/\d{4}/);
  return {
    id: identifier,
    title: cleanText(src.title || identifier, 240),
    description: cleanText(src.description, 400),
    creator,
    year: yearMatch ? yearMatch[0] : '',
    downloads: Number(src.downloads) || 0,
    publicDomain: /publicdomain|creativecommons\.org\/licenses\/publicdomain/i.test(String(src.licenseurl || '')),
    license: String(src.licenseurl || '').slice(0, 200),
    subjects: (Array.isArray(src.subject) ? src.subject : (src.subject ? [src.subject] : []))
      .slice(0, 4).map((s) => cleanText(s, 60)),
    source: 'archive',
    thumb: identifier ? `${ARCHIVE_IMG}${encodeURIComponent(identifier)}` : ''
  };
}

async function json(url, opts = {}) {
  const ctrl = opts.signal || (typeof AbortController !== 'undefined' ? new AbortController() : null);
  let timer = null;
  if (!opts.signal && ctrl) timer = setTimeout(() => ctrl.abort(), opts.timeout || 20000);
  try {
    const res = await (opts.fetchImpl || fetch)(url, { signal: ctrl?.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function search(query, opts = {}) {
  const data = await json(searchUrl(query, opts), opts);
  const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
  return { items: docs.map(normalizeDoc).filter((item) => item.id), total: Number(data?.response?.numFound) || 0 };
}

export function metadataUrl(id) { return METADATA + encodeURIComponent(id); }

export function fileUrl(id, name) {
  return DOWNLOAD + encodeURIComponent(id) + '/' + String(name || '').split('/').map(encodeURIComponent).join('/');
}

export function detailsUrl(id) { return DETAILS + encodeURIComponent(id); }

const VIDEO_EXT = /\.(mp4|m4v|webm|ogv|ogg|mov)$/i;
const VIDEO_FORMAT = /mpeg4|h\.?264|webm|vp8|vp9|matroska|quicktime|ogg/i;

function extOf(name) {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

function sourceScore(file) {
  const ext = extOf(file.name);
  const format = String(file.format || '');
  let score = 0;
  if (ext === 'mp4' || ext === 'm4v') score += 30;
  else if (ext === 'webm') score += 26;
  else if (ext === 'ogv' || ext === 'ogg') score += 18;
  else if (ext === 'mov') score += 10;
  if (/h\.?264|mpeg4|vp9|vp8|webm/i.test(format)) score += 12;
  const size = Number(file.size) || 0;
  if (size > 0 && size < 80 * 1024 * 1024) score += 24;
  else if (size > 0 && size < 300 * 1024 * 1024) score += 12;
  else if (size > 0) score -= 12;
  return score;
}

export function selectVideos(id, files = [], maxBytes = 300 * 1024 * 1024) {
  if (!Array.isArray(files)) return [];
  const seen = new Set();
  const videos = [];
  for (const f of files) {
    const name = String(f.name || '');
    const format = String(f.format || '');
    if (!name || seen.has(name)) continue;
    if (!(VIDEO_EXT.test(name) || VIDEO_FORMAT.test(format))) continue;
    seen.add(name);
    videos.push({
      name,
      format,
      size: Number(f.size) || 0,
      duration: String(f.length || ''),
      url: fileUrl(id, name),
      score: sourceScore(f)
    });
  }
  videos.sort((a, b) => b.score - a.score || (a.size || Infinity) - (b.size || Infinity) || a.name.localeCompare(b.name));
  return videos.slice(0, 4).map(({ score, ...rest }) => rest);
}

export function selectVideo(files = [], maxBytes = 300 * 1024 * 1024) {
  const list = selectVideos('', files, maxBytes);
  if (!list.length) return null;
  const bySize = files.filter((f) => VIDEO_EXT.test(String(f.name || '')) || VIDEO_FORMAT.test(String(f.format || '')));
  const small = bySize.filter((f) => Number(f.size) > 0 && Number(f.size) < 80 * 1024 * 1024).sort((a, b) => Number(a.size) - Number(b.size))[0];
  const medium = bySize.filter((f) => Number(f.size) > 0 && Number(f.size) < maxBytes).sort((a, b) => Number(a.size) - Number(b.size))[0];
  const chosen = small || medium || bySize.filter((f) => Number(f.size) > 0).sort((a, b) => Number(a.size) - Number(b.size))[0] || bySize[0];
  return chosen || null;
}

export function parseDuration(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, value);
  const raw = String(value ?? '').trim();
  if (!raw) return 0;
  if (/^\d+(?:\.\d+)?$/.test(raw)) return Math.max(0, Number(raw));
  const parts = raw.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return Math.max(0, parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return 0;
}

export async function getVideo(id, opts = {}) {
  const data = await json(metadataUrl(id), opts);
  const files = Array.isArray(data.files) ? data.files : [];
  const sources = selectVideos(id, files, opts.maxBytes);
  const file = selectVideo(files, opts.maxBytes);
  if (!file || !sources.length) return null;
  const meta = data.metadata || {};
  const chosen = sources.find((s) => s.name === file.name) || sources[0];
  const ordered = [chosen, ...sources.filter((s) => s !== chosen)];
  const result = {
    id,
    name: chosen.name,
    url: chosen.url,
    size: chosen.size,
    format: chosen.format || '',
    duration: chosen.duration || file.length || '',
    sources: ordered,
    thumb: `${ARCHIVE_IMG}${encodeURIComponent(id)}`,
    license: meta.licenseurl || ''
  };
  const title = cleanText(meta.title || '', 240);
  if (title) result.title = title;
  const creator = cleanText(meta.creator || '', 120);
  if (creator) result.creator = creator;
  const year = String(meta.date || meta.year || '').match(/\d{4}/);
  if (year) result.year = year[0];
  return result;
}

const YT_ID = /^[\w-]{6,}$/;
const YT_HOST = /(?:^|\/\/|\.)(?:youtube\.com|youtu\.be|youtube-nocookie\.com)(?:\/|\?|$)/i;

export function ytIdOf(url) {
  const s = String(url || '').trim();
  if (!s || !YT_HOST.test(s)) return null;
  const patterns = [
    /[?&]v=([\w-]{6,})/,
    /youtu\.be\/([\w-]{6,})/i,
    /youtube(?:-nocookie)?\.com\/(?:shorts|embed|live)\/([\w-]{6,})/i
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && YT_ID.test(m[1])) return m[1];
  }
  return null;
}

export function isYoutube(url) {
  return YT_HOST.test(String(url || ''));
}

export function isDirectVideo(url) {
  try {
    const parsed = new URL(String(url || ''));
    if (!/^https?:$/.test(parsed.protocol)) return false;
    return VIDEO_EXT.test(parsed.pathname);
  } catch (e) {
    return VIDEO_EXT.test(String(url || '').split(/[?#]/)[0]);
  }
}

export function youtubeEmbedUrl(id) {
  const safe = YT_ID.test(String(id || '')) ? id : '';
  return `${YOUTUBE_EMBED}${encodeURIComponent(safe)}?rel=0&playsinline=1&autoplay=1`;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function formatCount(n, lang = 'en') {
  const value = Number(n) || 0;
  try {
    return new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-US', { notation: value >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(value);
  } catch (e) {
    return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
  }
}
