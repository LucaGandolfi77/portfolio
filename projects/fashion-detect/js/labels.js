/* Fashion Detect — label normalisation, confidence tiers and product ranking (pure helpers) */
import { DEFAULT_LABELS, GARMENT_NAMES, PRODUCTS } from './config.js';

export function normalizeLabels(input, { max = 24 } = {}) {
  let parts;
  if (Array.isArray(input)) parts = input.flatMap((v) => String(v ?? '').split(/[,\n;]+/));
  else parts = String(input ?? '').split(/[,\n;]+/);
  const out = [];
  const seen = new Set();
  for (const raw of parts) {
    const label = String(raw || '')
      .replace(/["'`]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
      .slice(0, 48);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
    if (out.length >= max) break;
  }
  return out;
}

export function displayLabel(label, lang = 'en') {
  const key = String(label || '').trim().toLowerCase();
  const dict = GARMENT_NAMES[lang] || GARMENT_NAMES.en;
  if (dict[key]) return dict[key];
  return key ? key.charAt(0).toUpperCase() + key.slice(1) : '';
}

export function normalizeResults(results) {
  let rows = results;
  if (rows && !Array.isArray(rows)) {
    if (Array.isArray(rows.labels)) {
      const raw = rows.labels;
      if (typeof raw[0] === 'string') rows = raw.map((label, i) => ({ label, score: (rows.scores || [])[i] || 0 }));
      else rows = raw;
    } else if (Array.isArray(rows.output)) rows = rows.output;
    else rows = [];
  }
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const label = String(row.label || '').trim().toLowerCase();
    const score = Number(row.score);
    if (!label || !Number.isFinite(score)) continue;
    out.push({ label, score: Math.max(0, Math.min(1, score)) });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

export function buildRequestLabels(userLabels, products = PRODUCTS) {
  const user = normalizeLabels(userLabels);
  const labels = [...user];
  const seen = new Set(labels);
  const productLabels = [];
  for (const p of products) {
    const label = String(p.label || '').trim().toLowerCase();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
    productLabels.push(label);
  }
  return { labels, userLabels: user, productLabels };
}

export function parseAnalysis(results, { userLabels = DEFAULT_LABELS, products = PRODUCTS, topK = 5 } = {}) {
  const rows = normalizeResults(results);
  const userSet = new Set(normalizeLabels(userLabels));
  const productSet = new Set(products.map((p) => String(p.label || '').trim().toLowerCase()));
  const userRows = rows.filter((r) => userSet.has(r.label)).slice(0, topK).map((r) => ({ ...r, pct: Math.round(r.score * 100) }));
  const productMap = new Map();
  for (const r of rows) if (productSet.has(r.label)) productMap.set(r.label, r.score);
  const rankedProducts = products.map((p) => ({
    product: p,
    score: productMap.get(String(p.label || '').trim().toLowerCase()) || 0
  })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).map((r) => ({ ...r, pct: Math.round(r.score * 100) }));
  const top = userRows[0] || null;
  const margin = top && userRows[1] ? top.score - userRows[1].score : (top ? top.score : 0);
  return {
    top,
    labels: userRows,
    margin,
    confidence: top ? confidenceTier(top.score, margin) : 'low',
    products: rankedProducts
  };
}

export function confidenceTier(score, margin = 0) {
  const s = Number(score) || 0;
  const m = Number(margin) || 0;
  if (s >= 0.45 && m >= 0.1) return 'high';
  if (s >= 0.22 && m >= 0.04) return 'medium';
  return 'low';
}

export function productLabelFor(id, products = PRODUCTS) {
  const p = products.find((x) => x.id === id);
  return p ? p.label : '';
}
