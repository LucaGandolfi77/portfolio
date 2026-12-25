/* Small card portraits drawn on a canvas (cached as data URLs). Original look, no external art. */

import { ROLES } from '../data/cards.js';

const cache = new Map();

export function portrait(card, size = 96) {
  const key = `${card.id}-${size}`;
  if (cache.has(key)) return cache.get(key);
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const s = size / 96;
  const roleColor = card.kind === 'tactic' ? '#262626' : (ROLES[card.role]?.color || '#888');
  // background
  g.fillStyle = roleColor; g.fillRect(0, 0, size, size);
  g.fillStyle = 'rgba(255,255,255,.12)';
  for (let i = -size; i < size * 2; i += 14 * s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + size, size); g.lineTo(i + size + 6 * s, size); g.lineTo(i + 6 * s, 0); g.fill(); }
  if (card.kind === 'tactic') {
    tacticIcon(g, card.effect, s);
  } else {
    const L = card.look || {};
    g.lineWidth = 3 * s; g.strokeStyle = '#141414';
    // shoulders / jersey
    g.fillStyle = L.shirt || '#ddd'; g.beginPath(); g.moveTo(14 * s, 96 * s); g.quadraticCurveTo(18 * s, 62 * s, 48 * s, 60 * s); g.quadraticCurveTo(78 * s, 62 * s, 82 * s, 96 * s); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#141414'; g.font = `900 ${Math.round(20 * s)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(L.num ?? ''), 48 * s, 82 * s);
    // neck + head
    g.fillStyle = L.skin || '#e0b090'; g.fillRect(42 * s, 50 * s, 12 * s, 12 * s);
    g.beginPath(); g.arc(48 * s, 38 * s, 19 * s, 0, Math.PI * 2); g.fill(); g.stroke();
    // hair: varies by id hash
    const h = [...card.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 4;
    g.fillStyle = L.hair || '#222';
    g.beginPath();
    if (h === 0) { g.arc(48 * s, 34 * s, 20 * s, Math.PI, 0); g.fill(); }
    else if (h === 1) { g.arc(48 * s, 30 * s, 17 * s, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.beginPath(); g.arc(48 * s, 16 * s, 8 * s, 0, Math.PI * 2); g.fill(); }
    else if (h === 2) { for (let i = 0; i < 7; i++) { g.beginPath(); g.arc((30 + i * 6) * s, 22 * s + Math.abs(3 - i) * 2 * s, 6 * s, 0, Math.PI * 2); g.fill(); } }
    else { g.arc(48 * s, 34 * s, 20 * s, Math.PI * 1.1, Math.PI * 1.9); g.fill(); g.fillRect(28 * s, 30 * s, 6 * s, 18 * s); g.fillRect(62 * s, 30 * s, 6 * s, 18 * s); }
    // face
    g.fillStyle = '#141414'; g.beginPath(); g.arc(41 * s, 40 * s, 2.2 * s, 0, Math.PI * 2); g.arc(55 * s, 40 * s, 2.2 * s, 0, Math.PI * 2); g.fill();
    g.lineWidth = 2 * s; g.beginPath(); g.arc(48 * s, 45 * s, 6 * s, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    if (L.tall) { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(29 * s, 26 * s, 38 * s, 4 * s); } // headband
  }
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

/* Vector icons for tactic cards (no emoji fonts needed). */
function tacticIcon(g, effect, s) {
  const Y = '#ffd23f', W = '#f6eedd', K = '#141414';
  g.lineWidth = 5 * s; g.strokeStyle = K; g.lineJoin = 'round'; g.lineCap = 'round';
  const disc = c => { g.fillStyle = c; g.beginPath(); g.arc(48 * s, 48 * s, 34 * s, 0, Math.PI * 2); g.fill(); g.stroke(); };
  if (effect === 'speed') {
    disc('#21d4c2');
    g.fillStyle = Y; g.beginPath(); g.moveTo(54 * s, 22 * s); g.lineTo(34 * s, 52 * s); g.lineTo(48 * s, 52 * s); g.lineTo(42 * s, 76 * s); g.lineTo(64 * s, 42 * s); g.lineTo(50 * s, 42 * s); g.closePath(); g.fill(); g.stroke();
  } else if (effect === 'screen') {
    disc('#ff7a3d'); g.fillStyle = W;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = (26 + c * 15 + (r % 2) * 7) * s, y = (32 + r * 12) * s; g.fillRect(x, y, 13 * s, 10 * s); g.strokeRect(x, y, 13 * s, 10 * s); }
  } else if (effect === 'press') {
    disc('#ff4fa3'); g.strokeStyle = W;
    g.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 5, r = (4 + i * 0.45) * s; const x = 48 * s + Math.cos(a) * r, y = 48 * s + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  } else if (effect === 'timeout') {
    disc('#7d5bd6'); g.fillStyle = W; g.fillRect(34 * s, 30 * s, 10 * s, 36 * s); g.strokeRect(34 * s, 30 * s, 10 * s, 36 * s); g.fillRect(52 * s, 30 * s, 10 * s, 36 * s); g.strokeRect(52 * s, 30 * s, 10 * s, 36 * s);
  } else {
    disc('#3a86d6'); g.strokeStyle = W; g.beginPath(); g.arc(48 * s, 64 * s, 24 * s, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.fillStyle = '#ff7a3d'; g.strokeStyle = K; g.beginPath(); g.arc(70 * s, 58 * s, 8 * s, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}
