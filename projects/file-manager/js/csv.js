// RFC 4180-style CSV/TSV parser with quote handling and delimiter sniffing.

export function sniffDelimiter(text) {
  const sample = text.slice(0, 4096).split(/\r?\n/).slice(0, 5).join('\n');
  let best = ',', bestCount = 0;
  for (const d of [',', ';', '\t', '|']) {
    const n = sample.split(d).length;
    if (n > bestCount) { best = d; bestCount = n; }
  }
  return best;
}

export function parseCsv(text, { delimiter, maxRows = Infinity } = {}) {
  const d = delimiter || sniffDelimiter(text);
  const rows = [];
  let row = [], field = '', q = false, i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        q = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && field === '') { q = true; i++; continue; }
    if (c === d) { row.push(field); field = ''; i++; continue; }
    if (c === '\n' || c === '\r') {
      row.push(field); field = '';
      rows.push(row); row = [];
      if (c === '\r' && text[i + 1] === '\n') i++;
      i++;
      if (rows.length >= maxRows) return { rows, delimiter: d, truncated: i < n };
      continue;
    }
    field += c; i++;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return { rows, delimiter: d, truncated: false };
}
