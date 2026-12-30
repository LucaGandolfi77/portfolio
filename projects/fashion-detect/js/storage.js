/* Fashion Detect — versioned local profile: scan history, palette snapshots and label settings */
import { DEFAULT_LABELS, PRODUCT_BY_ID } from './config.js';

export const KEY = 'pf.fashionDetect.save.v1';
const MAX_HISTORY = 12;
const MAX_THUMB = 160000;

const str = (value, max = 300) => (value == null ? '' : String(value)).slice(0, max);
const clamp01 = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
};
const TIERS = new Set(['high', 'medium', 'low']);

export function defaults() {
  return {
    v: 1,
    settings: { labels: DEFAULT_LABELS.join(', '), preset: 'all' },
    stats: { scans: 0 },
    history: []
  };
}

function sanitizeLabels(rows) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const label = str(row.label, 60).trim().toLowerCase();
    if (!label) continue;
    out.push({ label, score: clamp01(row.score), pct: Math.max(0, Math.min(100, Math.round(Number(row.pct) || 0))) });
    if (out.length >= 6) break;
  }
  return out;
}

export function sanitizeScan(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const topLabel = str(raw.topLabel, 60).trim().toLowerCase();
  if (!topLabel) return null;
  const palette = Array.isArray(raw.palette)
    ? raw.palette.map((c) => (typeof c === 'string' ? c.trim().toLowerCase() : '')).filter((c) => /^#[0-9a-f]{6}$/.test(c)).slice(0, 8)
    : [];
  const thumb = typeof raw.thumb === 'string' && raw.thumb.startsWith('data:image/') && raw.thumb.length <= MAX_THUMB ? raw.thumb : '';
  const product = raw.product && PRODUCT_BY_ID[raw.product] ? raw.product : '';
  return {
    id: str(raw.id, 60).trim() || `scan-${Date.now().toString(36)}`,
    t: Math.max(0, Math.floor(Number(raw.t) || 0)),
    topLabel,
    topScore: clamp01(raw.topScore),
    topPct: Math.max(0, Math.min(100, Math.round(Number(raw.topPct) || clamp01(raw.topScore) * 100))),
    confidence: TIERS.has(raw.confidence) ? raw.confidence : 'low',
    labels: sanitizeLabels(raw.labels),
    palette,
    product,
    productPct: Math.max(0, Math.min(100, Math.round(Number(raw.productPct) || 0))),
    thumb
  };
}

export function sanitizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const entry of raw) {
    const scan = sanitizeScan(entry);
    if (!scan || seen.has(scan.id)) continue;
    seen.add(scan.id);
    out.push(scan);
    if (out.length >= MAX_HISTORY) break;
  }
  return out;
}

export function sanitizeProfile(raw) {
  const base = defaults();
  if (!raw || typeof raw !== 'object') return base;
  if (raw.settings && typeof raw.settings === 'object') {
    if (typeof raw.settings.labels === 'string') {
      const labels = str(raw.settings.labels, 700).trim();
      if (labels) base.settings.labels = labels;
    }
    if (typeof raw.settings.preset === 'string') {
      const preset = str(raw.settings.preset, 30).trim();
      if (preset) base.settings.preset = preset;
    }
  }
  base.stats = { scans: Math.max(0, Math.floor(Number(raw.stats?.scans) || 0)) };
  base.history = sanitizeHistory(raw.history);
  return base;
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? sanitizeProfile(parsed) : defaults();
  } catch (e) {
    return defaults();
  }
}

export let profile = read();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
    return true;
  } catch (e) {
    // quota: drop thumbnails first, then retry
    const prev = profile.history;
    profile.history = profile.history.map((h) => ({ ...h, thumb: '' }));
    try {
      localStorage.setItem(KEY, JSON.stringify(profile));
      return true;
    } catch (e2) {
      profile.history = prev;
      return false;
    }
  }
}

export function getSettings() { return profile.settings; }

export function setSettings(patch = {}) {
  const next = { ...profile.settings, ...patch };
  const labels = str(next.labels, 700).trim();
  profile.settings = {
    labels: labels || DEFAULT_LABELS.join(', '),
    preset: str(next.preset, 30).trim() || 'all'
  };
  save();
  return profile.settings;
}

export function addScan(scan) {
  const clean = sanitizeScan(scan);
  if (!clean) return null;
  profile.history = [clean, ...profile.history.filter((h) => h.id !== clean.id)].slice(0, MAX_HISTORY);
  profile.stats.scans = Math.max(0, Number(profile.stats.scans) || 0) + 1;
  save();
  return clean;
}

export function removeScan(id) {
  const before = profile.history.length;
  profile.history = profile.history.filter((h) => h.id !== id);
  if (profile.history.length !== before) save();
  return profile.history.length !== before;
}

export function clearHistory() {
  profile.history = [];
  save();
}

export function resetProfile() {
  profile = defaults();
  save();
  return profile;
}
