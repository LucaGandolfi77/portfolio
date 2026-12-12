/* The windowsill pots, in SVG (viewBox 60x84). Pure strings: a pot and a plant for a flower and a stage (-1 = empty pot, 0 = seed ... 3 = bloom). */
const COLOUR = { daisy: ['#fffaf0', '#ffd45e'], lavender: ['#a78bf0', '#7c5fd0'], mint: ['#6fcf8a', '#4fae6d'], sunflower: ['#ffc933', '#7a4a2a'], tulip: ['#ff7a9a', '#d94f78'] };
const pot = '<path d="M14 58h32l-4 22H18z" fill="#c6785a"/><rect x="11" y="54" width="38" height="8" rx="3" fill="#d88c6c"/><ellipse cx="30" cy="56" rx="17" ry="2.6" fill="#6b4632"/>';
const stem = (h) => `<path d="M30 56V${56 - h}" stroke="#4fae6d" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
const leaf = (x, y, flip) => `<path d="M30 ${y}q${flip ? -12 : 12} -8 ${flip ? -14 : 14} -2q${flip ? 6 : -6} 8 ${flip ? -14 : 14} 2z" fill="#5fc47e"/>`;
const flower = (k, y) => {
  const [a, b] = COLOUR[k];
  if (k === 'daisy') return Array.from({ length: 8 }, (_, i) => `<ellipse cx="30" cy="${y - 8}" rx="2.6" ry="6" fill="${a}" transform="rotate(${i * 45} 30 ${y})"/>`).join('') + `<circle cx="30" cy="${y}" r="4.2" fill="${b}"/>`;
  if (k === 'sunflower') return Array.from({ length: 12 }, (_, i) => `<ellipse cx="30" cy="${y - 9}" rx="2.6" ry="6.4" fill="${a}" transform="rotate(${i * 30} 30 ${y})"/>`).join('') + `<circle cx="30" cy="${y}" r="6" fill="${b}"/>`;
  if (k === 'lavender') return [0, 1, 2, 3, 4].map((i) => `<ellipse cx="${30 + (i % 2 ? 2 : -2)}" cy="${y - 5 + i * 4.4}" rx="3" ry="2.6" fill="${i % 2 ? a : b}"/>`).join('');
  if (k === 'tulip') return `<path d="M22 ${y}q-1 -12 8 -14q9 2 8 14q-8 4 -16 0z" fill="${a}"/><path d="M30 ${y - 14}q-4 6 -1 13q5 -6 1 -13z" fill="${b}"/>`;
  return `<ellipse cx="25" cy="${y - 3}" rx="6" ry="3.4" fill="${a}" transform="rotate(-25 25 ${y - 3})"/><ellipse cx="35" cy="${y - 4}" rx="6" ry="3.4" fill="${b}" transform="rotate(25 35 ${y - 4})"/><ellipse cx="30" cy="${y - 9}" rx="5" ry="3" fill="${a}"/>`;
};
export function potArt(kind, stage) {
  let body = '';
  if (stage === 0) body = '<ellipse cx="30" cy="55" rx="3.4" ry="2" fill="#8a5a3c"/>';
  else if (stage === 1) body = stem(8) + '<path d="M30 50q-8 -2 -9 -8q7 0 9 8z" fill="#7ed99a"/><path d="M30 50q8 -2 9 -8q-7 0 -9 8z" fill="#5fc47e"/>';
  else if (stage === 2) body = stem(26) + leaf(46, 46, true) + leaf(38, 38, false) + `<ellipse cx="30" cy="26" rx="4" ry="5.4" fill="${(COLOUR[kind] || COLOUR.daisy)[0]}" stroke="#4fae6d" stroke-width="1.2"/>`;
  else if (stage >= 3) body = stem(30) + leaf(46, 46, true) + leaf(38, 38, false) + flower(kind, 22);
  return `<svg viewBox="0 0 60 84" role="img" aria-hidden="true">${body}${pot}</svg>`;
}
export const vaseArt = (x, y) => `<g><path d="M${x - 5} ${y - 12}h10l-2 12h-6z" fill="#cfeaff" fill-opacity=".7" stroke="#9fcbe8" stroke-width=".8"/><path d="M${x} ${y - 12}V${y - 22}M${x - 2} ${y - 12}l-4 -8M${x + 2} ${y - 12}l4 -8" stroke="#4fae6d" stroke-width="1" fill="none"/><circle cx="${x}" cy="${y - 23}" r="3" fill="#ff7a9a"/><circle cx="${x - 6}" cy="${y - 21}" r="2.6" fill="#ffd45e"/><circle cx="${x + 6}" cy="${y - 21}" r="2.6" fill="#fffaf0"/></g>`;
