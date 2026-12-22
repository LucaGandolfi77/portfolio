/**
 * Italian / English. The game's source text is English; Italian is applied at
 * display time:
 *  - `L(text)` for canvas labels and popups;
 *  - `observe(root)` keeps every text node under a DOM root translated, so UI
 *    code can keep writing plain strings.
 * Lookup order: exact phrase, then patterns with captured parts (numbers,
 * names), whose captured names are translated too.
 */
import { IT_PHRASES, IT_PATTERNS } from './it';

export type Lang = 'it' | 'en';
let lang: Lang = 'en';
const roots: Element[] = [];
const original = new WeakMap<Node, string>();
const written = new WeakMap<Node, string>();
const cache = new Map<string, string>();
/** Untranslated strings seen at runtime (debug aid for the translation tour). */
export const missing = new Set<string>();

export function detectLanguage(): Lang {
  try {
    const n = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'en';
    return n.toLowerCase().startsWith('it') ? 'it' : 'en';
  } catch { return 'en'; }
}

export function getLanguage(): Lang { return lang; }

export function setLanguage(next: Lang) {
  if (next === lang) return;
  lang = next;
  cache.clear();
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  for (const r of roots) translateTree(r);
}

const compiled = IT_PATTERNS.map(([re, out]) => [new RegExp(`^${re}$`), out] as const);

const HAS_WORD = /[A-Za-z]{2}/;

function lookup(text: string, depth = 0): string | null {
  const direct = IT_PHRASES[text];
  if (direct !== undefined) return direct;
  // Numbers, HP values and symbols need no translation; deep recursion means an unknown sentence.
  if (depth > 4 || !HAS_WORD.test(text)) return null;
  for (const [re, out] of compiled) {
    const m = re.exec(text);
    if (m) return out.replace(/\$(\d)/g, (_, i) => { const part = m[Number(i)] ?? ''; const core = part.trim(); if (!core) return part; const t = lookup(core, depth + 1); return t === null ? part : part.replace(core, t); });
  }
  return null;
}

/** Translate one string for the current language (English passes through). */
export function L(text: string): string {
  if (lang === 'en' || !text || !HAS_WORD.test(text)) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const lead = text.match(/^\s*/)![0];
  const trail = text.match(/\s*$/)![0];
  const core = text.trim();
  let out = core ? lookup(core) : core;
  if (out === null) {
    if (/[A-Za-z]{2}/.test(core)) missing.add(core);
    out = core;
  }
  const res = lead + out + trail;
  if (cache.size > 4000) cache.clear();
  cache.set(text, res);
  return res;
}

function translateNode(n: Node) {
  if (n.nodeType === 3) {
    const cur = n.nodeValue ?? '';
    if (written.get(n) === cur) return;
    const src = cur;
    original.set(n, src);
    const t = lang === 'en' ? src : L(src);
    written.set(n, t);
    if (t !== cur) n.nodeValue = t;
  } else if (n.nodeType === 1) {
    const el = n as Element;
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    for (const attr of ['title', 'aria-label', 'placeholder']) {
      const v = el.getAttribute(attr);
      if (v) {
        const key = `data-i18n-${attr}`;
        const src = el.getAttribute(key) && written.get(el.attributes.getNamedItem(attr)!) === v ? el.getAttribute(key)! : v;
        el.setAttribute(key, src);
        const t = lang === 'en' ? src : L(src);
        if (t !== v) el.setAttribute(attr, t);
        written.set(el.attributes.getNamedItem(attr)!, t);
      }
    }
    n.childNodes.forEach(translateNode);
  }
}

function translateTree(root: Node) {
  // Switching language: restore English sources first so they get re-translated.
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      const src = original.get(n);
      if (src !== undefined && written.get(n) === n.nodeValue) { n.nodeValue = src; written.delete(n); }
    }
    n.childNodes.forEach(walk);
  };
  walk(root);
  translateNode(root);
}

/** Keep a DOM subtree translated as the UI rewrites it. */
export function observe(root: Element) {
  if (typeof MutationObserver === 'undefined') return;
  roots.push(root);
  translateNode(root);
  new MutationObserver((records) => {
    if (lang === 'en') return;
    for (const r of records) {
      if (r.type === 'characterData') translateNode(r.target);
      else r.addedNodes.forEach(translateNode);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true });
}
