/* Genetic Art — pure SVG exporter and browser download helpers */
import { decodeGenome } from './genome.js';
import { clamp } from './rng.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Vector reconstruction of a creature from its genome (no DOM required). */
export function svgFromGenome(g, opts = {}) {
  const segs = decodeGenome(g);
  const name = opts.name || 'Genetic Art';
  const gen = Number.isFinite(opts.gen) ? opts.gen : 0;
  const fit = Number.isFinite(opts.fit) ? opts.fit : 0;
  const W = opts.size || 800;
  const pos = {};
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const s of segs) {
    if (s.p < 0 || !pos[s.p]) {
      pos[s.idx] = { x: Math.cos(s.a) * 0.4 * s.d, y: Math.sin(s.a) * 0.4 * s.d };
    } else {
      const pp = pos[s.p];
      const ps = segs.find((q) => q.idx === s.p)?.s || 0.5;
      pos[s.idx] = { x: pp.x + Math.cos(s.a) * s.d * ps, y: pp.y + Math.sin(s.a) * s.d * ps };
    }
    const p = pos[s.idx];
    minX = Math.min(minX, p.x - s.s); maxX = Math.max(maxX, p.x + s.s);
    minY = Math.min(minY, p.y - s.s); maxY = Math.max(maxY, p.y + s.s);
  }
  if (!segs.length) { minX = -1; maxX = 1; minY = -1; maxY = 1; }
  const span = Math.max(maxX - minX || 1, maxY - minY || 1);
  const pad = W * 0.11;
  const scale = (W - pad * 2) / span;
  const X = (v) => (W / 2 + (v - (minX + maxX) / 2) * scale).toFixed(1);
  const Y = (v) => (W / 2 - (v - (minY + maxY) / 2) * scale).toFixed(1);
  const fill = (s) => `hsl(${Math.round(s.h)},${Math.round(s.st * 100)}%,${Math.round(s.l * 100)}%)`;
  const op = (s) => clamp(s.o, 0.1, 1).toFixed(2);

  let body = '';
  for (const s of segs) {
    const p = pos[s.idx];
    const pp = pos[s.p] || { x: 0, y: 0 };
    if (s.t === 0) {
      const r = (s.s * 0.45 * scale / 2).toFixed(1);
      body += `<ellipse cx="${X(p.x)}" cy="${Y(p.y)}" rx="${r}" ry="${r}" fill="${fill(s)}" opacity="${op(s)}"/>`;
    } else if (s.t === 1) {
      body += `<line x1="${X(pp.x)}" y1="${Y(pp.y)}" x2="${X(p.x)}" y2="${Y(p.y)}" stroke="${fill(s)}" stroke-width="${(s.s * 0.12 * scale).toFixed(1)}" stroke-linecap="round" opacity="${op(s)}"/>`;
    } else if (s.t === 2) {
      const mx = (pp.x + p.x) / 2 + (p.y - pp.y) * s.c * 0.3;
      const my = (pp.y + p.y) / 2 - (p.x - pp.x) * s.c * 0.3;
      body += `<path d="M${X(pp.x)} ${Y(pp.y)} Q${X(mx)} ${Y(my)} ${X(p.x)} ${Y(p.y)}" fill="none" stroke="${fill(s)}" stroke-width="${(s.s * 0.1 * scale).toFixed(1)}" stroke-linecap="round" opacity="${op(s)}"/>`;
    } else if (s.t === 3) {
      const r = (s.s * 0.38 * scale / 2).toFixed(1);
      body += `<ellipse cx="${X(p.x)}" cy="${Y(p.y)}" rx="${r}" ry="${r}" fill="none" stroke="${fill(s)}" stroke-width="${(s.s * 0.12 * scale).toFixed(1)}" opacity="${op(s)}"/>`;
    } else if (s.t === 4) {
      const h = (s.s * 0.75 * scale / 2).toFixed(1);
      const w = (s.s * 0.22 * scale).toFixed(1);
      body += `<polygon points="${X(p.x)},${Number(Y(p.y)) - Number(h)} ${Number(X(p.x)) - Number(w)},${Number(Y(p.y)) + Number(h)} ${Number(X(p.x)) + Number(w)},${Number(Y(p.y)) + Number(h)}" fill="${fill(s)}" opacity="${op(s)}"/>`;
    } else {
      const rx = (s.s * 0.34 * scale / 2).toFixed(1);
      const ry = (s.s * 0.34 * scale * (1 + s.c * 0.3) / 2).toFixed(1);
      body += `<ellipse cx="${X(p.x)}" cy="${Y(p.y)}" rx="${rx}" ry="${ry}" fill="${fill(s)}" opacity="${op(s)}"/>`;
    }
  }
  const caption = `${name} · gen ${gen} · fit ${fit.toFixed(3)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" role="img" aria-label="${esc(name)}">` +
    `<defs><radialGradient id="bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#062026"/><stop offset=".6" stop-color="#031118"/><stop offset="1" stop-color="#01080c"/></radialGradient></defs>` +
    `<rect width="100%" height="100%" fill="url(#bg)"/>` +
    `<circle cx="${W / 2}" cy="${W / 2}" r="${(W * 0.36).toFixed(0)}" fill="none" stroke="#00ffd0" stroke-opacity=".09" stroke-width="2"/>` +
    `<g>${body}</g>` +
    `<text x="16" y="${W - 14}" fill="#6fb8a4" font-family="ui-monospace,monospace" font-size="14">${esc(caption)}</text>` +
    `</svg>`;
}

export function downloadDataUrl(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 300);
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
