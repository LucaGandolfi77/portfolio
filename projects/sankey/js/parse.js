/* Sankey Studio — pure parsing and formatting helpers */

const UNITS = {
  it: { locale: 'it-IT', k: 'k', m: 'Mln', b: 'Mld' },
  en: { locale: 'en-US', k: 'k', m: 'M', b: 'B' }
};

export function fmt(value, lang = 'it') {
  const n = Number(value) || 0;
  if (!isFinite(n)) return '∞';
  const unit = UNITS[lang] || UNITS.it;
  const format = (x, digits) => x.toLocaleString(unit.locale, { maximumFractionDigits: digits });
  const abs = Math.abs(n);
  if (abs >= 1e9) return format(n / 1e9, 1) + ' ' + unit.b;
  if (abs >= 1e6) return format(n / 1e6, 1) + ' ' + unit.m;
  if (abs >= 1e4) return format(n / 1e3, 1) + unit.k;
  return format(n, n % 1 ? 1 : 0);
}

export function parseInput(text) {
  const problems = [];
  const raw = [];
  String(text == null ? '' : text).split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || /^[#/]/.test(trimmed)) return;
    const parts = trimmed.split(',').map((part) => part.trim()).filter((part) => part !== '');
    if (parts.length < 3) {
      problems.push({ line: index + 1, code: 'parts' });
      return;
    }
    const rawValue = parts[2].replace(/\s/g, '');
    const value = Number(rawValue);
    if (!isFinite(value) || value <= 0) {
      problems.push({ line: index + 1, code: 'value', value: parts[2] });
      return;
    }
    if (parts[0] === parts[1]) {
      problems.push({ line: index + 1, code: 'self', name: parts[0] });
      return;
    }
    raw.push({ source: parts[0], target: parts[1], value });
  });

  const merged = new Map();
  for (const link of raw) {
    const key = link.source + '\u0000' + link.target;
    merged.set(key, (merged.get(key) || 0) + link.value);
  }
  const links = Array.from(merged, ([key, value]) => {
    const split = key.indexOf('\u0000');
    return { source: key.slice(0, split), target: key.slice(split + 1), value };
  });

  const names = [];
  const seen = new Set();
  for (const link of links) {
    for (const name of [link.source, link.target]) {
      if (!seen.has(name)) {
        seen.add(name);
        names.push(name);
      }
    }
  }

  return { nodes: names.map((name) => ({ name })), links, problems };
}

export function totalValue(links) {
  return (links || []).reduce((sum, link) => sum + (Number(link.value) || 0), 0);
}

export function formatProblems(problems, t) {
  return (problems || []).map((problem) => {
    if (problem.code === 'parts') return t('errParts', { line: problem.line });
    if (problem.code === 'value') return t('errValue', { line: problem.line, value: problem.value });
    return t('errSelf', { line: problem.line, name: problem.name });
  }).join('\n');
}
