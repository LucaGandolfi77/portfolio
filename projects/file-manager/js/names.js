// Pure helpers: names, kinds, formatting. No DOM, no storage — unit-tested in node.

export const MAX_NAME = 200;

/** Returns an error key (for i18n) or '' when the name is acceptable. */
export function validateName(name) {
  const n = String(name ?? '');
  if (!n.trim()) return 'err.nameEmpty';
  if (n.length > MAX_NAME) return 'err.nameLong';
  if (/[\/\\\u0000-\u001f]/.test(n)) return 'err.nameChars';
  if (n === '.' || n === '..') return 'err.nameChars';
  return '';
}

/** Cleans a name coming from outside (zip entry, dropped file). */
export function sanitizeName(name) {
  let n = String(name ?? '').replace(/[\/\\\u0000-\u001f]/g, '_').trim();
  if (!n || n === '.' || n === '..') n = 'untitled';
  return n.length > MAX_NAME ? n.slice(0, MAX_NAME) : n;
}

export function splitExt(name) {
  const i = name.lastIndexOf('.');
  if (i <= 0 || i === name.length - 1) return [name, ''];
  return [name.slice(0, i), name.slice(i)];
}

export function extOf(name) {
  const [, e] = splitExt(String(name || ''));
  return e ? e.slice(1).toLowerCase() : '';
}

/**
 * "report.pdf" taken → "report 2.pdf", "report 3.pdf"… Case-insensitive, like
 * the file systems on iPhone and Mac. `taken` is a Set of lower-cased names.
 */
export function uniqueName(name, taken) {
  if (!taken.has(name.toLowerCase())) return name;
  const [base0, ext] = splitExt(name);
  const m = base0.match(/^(.*) (\d+)$/);
  const base = m ? m[1] : base0;
  let i = m ? Number(m[2]) + 1 : 2;
  for (;;) {
    const cand = `${base} ${i}${ext}`;
    if (!taken.has(cand.toLowerCase())) return cand;
    i++;
  }
}

const KINDS = {
  code: 'py c cc cpp h hpp cs java js mjs cjs ts tsx jsx html htm css scss less json xml sh bash zsh sql go rs swift kt rb php yaml yml toml ini cfg conf vue svelte lua r pl dart',
  text: 'txt log env gitignore rtf',
  markdown: 'md markdown mdown',
  csv: 'csv tsv',
  image: 'png jpg jpeg gif webp bmp ico avif svg heic heif',
  pdf: 'pdf',
  audio: 'mp3 wav m4a aac ogg oga flac opus',
  video: 'mp4 webm mov m4v ogv',
  archive: 'zip',
};
const KIND_OF = {};
for (const [k, list] of Object.entries(KINDS)) for (const e of list.split(' ')) KIND_OF[e] = k;
// Archives we can list but not open.
for (const e of ['gz', 'tgz', 'rar', '7z', 'tar', 'bz2', 'xz']) KIND_OF[e] = 'binarchive';

export function kindOf(name, isDir = false) {
  if (isDir) return 'folder';
  const lower = String(name || '').toLowerCase();
  if (lower === 'makefile' || lower === 'dockerfile' || lower === '.gitignore') return 'code';
  return KIND_OF[extOf(lower)] || 'file';
}

/** Kinds whose bytes are text and can be edited / searched. */
export function isTextKind(kind) {
  return kind === 'code' || kind === 'text' || kind === 'markdown' || kind === 'csv';
}

export function mimeFor(name) {
  const e = extOf(name);
  const map = {
    txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', tsv: 'text/tab-separated-values', json: 'application/json',
    html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', xml: 'application/xml',
    svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
    avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon', heic: 'image/heic', pdf: 'application/pdf', zip: 'application/zip',
    mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac',
    opus: 'audio/ogg', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg',
  };
  return map[e] || (isTextKind(kindOf(name)) ? 'text/plain' : 'application/octet-stream');
}

export function fmtBytes(b, locale) {
  if (b == null || isNaN(b)) return '';
  if (b < 1024) return `${b} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let i = -1;
  do { b /= 1024; i++; } while (b >= 1024 && i < units.length - 1);
  return `${b.toLocaleString(locale, { maximumFractionDigits: b < 10 ? 1 : 0 })} ${units[i]}`;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Natural, case-insensitive compare: "file 2" < "file 10". */
const collator = typeof Intl !== 'undefined' ? new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }) : null;
export function naturalCompare(a, b) {
  return collator ? collator.compare(a, b) : a.localeCompare(b);
}

export function sortNodes(nodes, by = 'name', dir = 1) {
  const arr = nodes.slice();
  arr.sort((a, b) => {
    if ((a.kind === 'dir') !== (b.kind === 'dir')) return a.kind === 'dir' ? -1 : 1;
    let r = 0;
    if (by === 'date') r = (a.mtime || 0) - (b.mtime || 0);
    else if (by === 'size') r = (a.size || 0) - (b.size || 0);
    else if (by === 'kind') r = naturalCompare(extOf(a.name), extOf(b.name));
    if (!r) r = naturalCompare(a.name, b.name);
    return r * dir;
  });
  return arr;
}
