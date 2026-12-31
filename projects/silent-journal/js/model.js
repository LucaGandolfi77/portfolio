/* Silent Journal 3D — pure validation, entry and archive helpers */
import { MAX_TITLE, MAX_TEXT, MIN_PASSPHRASE, MAX_CRYSTALS, TABS } from './config.js';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function validatePassphrase(pw, confirm, mode = 'unlock') {
  const value = typeof pw === 'string' ? pw : '';
  if (value.length < MIN_PASSPHRASE) return 'errPassShort';
  if (mode === 'create' && value !== String(confirm == null ? '' : confirm)) return 'errPassMismatch';
  return null;
}

export function sanitizeTitle(title, fallback = 'Untitled entry') {
  let value = String(title == null ? '' : title).replace(/\s+/g, ' ').trim();
  if (!value) value = String(fallback || 'Untitled entry');
  return value.slice(0, MAX_TITLE);
}

export function sanitizeText(text) {
  return String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim().slice(0, MAX_TEXT);
}

export function isTextValid(text) {
  return sanitizeText(text).length > 0;
}

export function buildEntryPayload(title, text, fallback = 'Untitled entry') {
  return JSON.stringify({ title: sanitizeTitle(title, fallback), text: sanitizeText(text) });
}

export function parseEntryPayload(raw, fallback = 'Untitled entry') {
  try {
    const data = JSON.parse(String(raw));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const title = typeof data.title === 'string' && data.title.trim()
      ? data.title.trim().slice(0, MAX_TITLE)
      : fallback;
    const text = typeof data.text === 'string' ? data.text : '';
    return { title, text };
  } catch (err) {
    return null;
  }
}

export function normalizeSaved(value) {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return value;
  return '';
}

export function sortEntries(entries) {
  return (Array.isArray(entries) ? entries : []).slice().sort((a, b) => {
    const ta = Date.parse(a && a.saved ? a.saved : '') || 0;
    const tb = Date.parse(b && b.saved ? b.saved : '') || 0;
    if (tb !== ta) return tb - ta;
    return (Number(b && b.id) || 0) - (Number(a && a.id) || 0);
  });
}

export async function decryptRows(rows, decrypt, fallback = 'Untitled entry') {
  const list = Array.isArray(rows) ? rows.filter((r) => r && typeof r === 'object') : [];
  const settled = await Promise.all(list.map(async (row) => {
    const base = { id: row.id, saved: normalizeSaved(row.saved) };
    try {
      const plain = await decrypt(row.encrypted);
      const data = parseEntryPayload(plain, fallback);
      if (!data) return { ok: false, entry: { ...base, failed: true } };
      return { ok: true, entry: { ...base, title: data.title, text: data.text } };
    } catch (err) {
      return { ok: false, entry: { ...base, failed: true } };
    }
  }));
  const entries = sortEntries(settled.filter((s) => s.ok).map((s) => s.entry));
  const failed = settled.filter((s) => !s.ok).map((s) => s.entry);
  return { entries, failed };
}

export function filterEntries(entries, query) {
  const list = Array.isArray(entries) ? entries : [];
  const q = String(query == null ? '' : query).trim().toLowerCase();
  if (!q) return list.slice();
  return list.filter((entry) => {
    const title = String(entry && entry.title ? entry.title : '').toLowerCase();
    const text = String(entry && entry.text ? entry.text : '').toLowerCase();
    return title.includes(q) || text.includes(q);
  });
}

export function excerpt(text, max = 130) {
  const value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  const limit = Math.max(8, Number(max) || 130);
  if (value.length <= limit) return value;
  return `${value.slice(0, limit - 1).trimEnd()}…`;
}

export function statusFor(hasMeta, unlocked) {
  if (!hasMeta) return 'setup';
  return unlocked ? 'unlocked' : 'locked';
}

export function visibleCrystals(entryCount) {
  const n = Math.floor(Number(entryCount) || 0);
  return Math.max(0, Math.min(MAX_CRYSTALS, n));
}

export function isValidEntryId(id) {
  return Number.isInteger(id) && id > 0;
}

export function tabFromKey(key) {
  const map = { 1: TABS[0], 2: TABS[1], 3: TABS[2], '1': TABS[0], '2': TABS[1], '3': TABS[2] };
  return map[String(key)] || null;
}

export function formatEntryDate(iso, locale = 'en-GB', timeZone) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return '';
  try {
    const options = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };
    if (timeZone) options.timeZone = timeZone;
    return new Intl.DateTimeFormat(locale === 'it-IT' || String(locale).startsWith('it') ? 'it-IT' : 'en-GB', options).format(date);
  } catch (err) {
    return String(iso);
  }
}

export function entryCountKey(n) {
  return Number(n) === 1 ? 'entriesCountOne' : 'entriesCount';
}
