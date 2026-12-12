/* Little portraits for the Cat-alogue (viewBox 80x80): a round cat head with its own colours and one thing that makes it itself. Pure strings. */
const LOOK = {
  bastet: ['#2f3a4a', '#ffd45e'], pangur: ['#fffaf0', '#c9a9a0'], montaigne: ['#c9a27a', '#fff1de'], puss: ['#e0883a', '#fff1de'], hodge: ['#3a3a44', '#fff1de'],
  murr: ['#8a8f9a', '#fff1de'], poe: ['#1c1c26', '#f4f0d8'], cheshire: ['#c47fd6', '#ffd6f0'], dinah: ['#f2c58a', '#fff1de'], tobermory: ['#6a7a8a', '#fff1de'],
};
const extra = {
  bastet: '<path d="M22 22l6-12 6 10 6-12 6 12 6-10 6 12" fill="#ffd45e" stroke="#c9a02a"/><rect x="26" y="58" width="28" height="5" rx="2.5" fill="#ffd45e"/>',
  pangur: '<rect x="50" y="52" width="22" height="16" rx="2" fill="#9a6b4a"/><path d="M52 55h18M52 60h14" stroke="#fff1de" stroke-width="1.4"/>',
  montaigne: '<path d="M22 58q18 10 36 0l-4 8q-14 4-28 0z" fill="#fff"/><path d="M24 60q16 8 32 0" stroke="#d9c9b8" fill="none"/>',
  puss: '<rect x="20" y="66" width="12" height="10" rx="3" fill="#5a3a28"/><rect x="48" y="66" width="12" height="10" rx="3" fill="#5a3a28"/>',
  hodge: '<ellipse cx="60" cy="68" rx="10" ry="6" fill="#e8e0d4"/><path d="M52 68q8-8 16 0" stroke="#bdb2a2" fill="none"/>',
  murr: '<path d="M58 70l14-26" stroke="#fff1de" stroke-width="3" stroke-linecap="round"/><path d="M58 70l-2 5 5-2z" fill="#3a2a22"/>',
  poe: '<circle cx="64" cy="18" r="9" fill="#f4f0d8"/><circle cx="68" cy="16" r="8" fill="#1c1c26"/>',
  cheshire: '<path d="M22 50q18 14 36 0" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/>',
  dinah: '<ellipse cx="40" cy="72" rx="14" ry="4" fill="#fff"/><ellipse cx="40" cy="70" rx="11" ry="2.4" fill="#f1ece4"/>',
  tobermory: '<path d="M50 12h24v14H62l-6 6v-6h-6z" fill="#fff" stroke="#c9b8a8"/><path d="M55 17h14M55 22h9" stroke="#8a7a6a" stroke-width="1.4"/>',
};
export function catPortrait(id) {
  const [fur, light] = LOOK[id] || LOOK.dinah, eye = id === 'poe' || id === 'bastet' ? '#ffd45e' : '#2a2a34';
  const ears = `<path d="M18 34L24 12l16 14zM62 34L56 12L40 26z" fill="${fur}"/><path d="M23 29l2-10 8 7zM57 29l-2-10-8 7z" fill="#f4a8b8" opacity=".8"/>`;
  const face = id === 'cheshire' ? '' : `<ellipse cx="40" cy="52" rx="13" ry="9" fill="${light}" opacity=".55"/>`;
  return `<svg viewBox="0 0 80 80" role="img" aria-hidden="true">${ears}<circle cx="40" cy="42" r="26" fill="${fur}"/>${face}<ellipse cx="30" cy="40" rx="3" ry="${id === 'cheshire' ? 4.4 : 3.6}" fill="${eye}"/><ellipse cx="50" cy="40" rx="3" ry="${id === 'cheshire' ? 4.4 : 3.6}" fill="${eye}"/><path d="M38 47l2 2 2-2z" fill="#e87a98"/><path d="M26 47h-10M26 50l-9 3M54 47h10M54 50l9 3" stroke="${light}" stroke-width="1" stroke-linecap="round"/>${extra[id] || ''}</svg>`;
}
export const silhouette = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M18 34L24 12l16 14 16-14 6 22a26 26 0 1 1-44 0z" fill="#d8c6bb"/><text x="40" y="52" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">?</text></svg>';
