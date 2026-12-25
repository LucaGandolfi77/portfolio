// Crests drawn from a frame and an emblem in the club's colours. Original art.
import { luminance } from '../data/clubs.js';
const E = {
  bell: '<path d="M32 15c-8 0-11 6-11 14 0 7-2 11-5 14h32c-3-3-5-7-5-14 0-8-3-14-11-14z"/><circle cx="32" cy="47" r="3.6"/><path d="M30 11h4v5h-4z"/>',
  tower: '<path d="M23 50V25h-2v-9h5v4h4v-4h4v4h4v-4h5v9h-2v25h-6v-8a3 3 0 0 0-6 0v8z"/>',
  peak: '<path d="M10 48 26 19l8 13 5-7 15 23z"/><circle cx="45" cy="18" r="4.4"/>',
  flake: '<g fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"><path d="M32 13v38M15.500 22.500l33 19M48.500 22.500l-33 19M27 17l5 5 5-5M27 47l5-5 5 5"/></g>',
  light: '<path d="M27 50l2-24h6l2 24zM27 18h10v6H27zM32 11l6 6H26zM12 17l12 3-12 5zM52 17l-12 3 12 5z"/>',
  oak: '<path d="M29 50V39c-9 2-15-2-15-8 0-4 3-7 6-7-1-7 5-11 12-11s13 4 12 11c3 0 6 3 6 7 0 6-6 10-15 8v11z"/>',
  flame: '<path d="M33 11c2 8 12 12 12 24a13 13 0 0 1-26 1c0-6 4-9 5-15 3 2 4 4 4 7 4-4 6-9 5-17z"/>',
  moon: '<path d="M39 13a19 19 0 1 0 9 27A16 16 0 0 1 39 13z"/><path d="M45 18l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z"/>',
  wolf: '<path d="M15 14l10 7h14l10-7-2 17-6 9-9 11-9-11-6-9z"/>',
  boat: '<path d="M12 40h40l-6 10H18zM30 12v25H15zM34 18l13 19H34z"/>',
  shell: '<path d="M32 50l-6-5h-6l-7-15c-1-10 9-17 19-17s20 7 19 17l-7 15h-6z"/>',
  mill: '<path d="M27 30h10l4 20H23z"/><g transform="rotate(20 32 27)"><path d="M30 8h5v16h-5zM30 30h5v16h-5zM13 25h16v5H13zM35 25h16v5H35z"/></g>',
  drop: '<path d="M32 11c7 11 13 17 13 26a13 13 0 0 1-26 0c0-9 6-15 13-26z"/>',
  cricket: '<path d="M14 40c4-10 14-15 25-14l9-6-3 9c3 5 2 9-3 11zM30 40l-8 9M38 40l6 10M44 22l6-11M41 23l1-12" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/>',
  wheat: '<path d="M30.500 52V24h3v28z"/><path d="M32 10c5 5 5 9 0 14-5-5-5-9 0-14zM21 20c7 1 10 4 10 11-7-1-10-4-10-11zM43 20c-7 1-10 4-10 11 7-1 10-4 10-11zM21 32c7 1 10 4 10 11-7-1-10-4-10-11zM43 32c-7 1-10 4-10 11 7-1 10-4 10-11z"/>',
  kite: '<path d="M32 9l14 17-14 19-14-19z"/><path d="M32 45c-7 3 5 4-2 9" fill="none" stroke="currentColor" stroke-width="2.600"/>',
};
const FRAME = { shield: 'M32 3 57 9v23c0 15-11 24-25 29C18 56 7 47 7 32V9z', round: 'M32 3a29 29 0 1 1 0 58 29 29 0 0 1 0-58z' };
export function crest(c, size = 48, label = '') {
  const k = c.kit, id = 'k' + c.id, F = FRAME[c.crest[0]], ink = luminance(k.a) > 0.32 ? (luminance(k.c) < 0.2 ? k.c : '#1d1a16') : luminance(k.b) > 0.4 ? k.b : '#fff8e8', p = k.pattern;
  const back = p === 'halves' ? `<path fill="${k.b}" d="M32 0h32v64H32z" opacity=".55"/>` : p === 'hoops' || p === 'band' ? `<path fill="${k.b}" d="M0 42h64v7H0z" opacity=".5"/>` : p === 'sash' || p === 'chevron' ? `<path fill="${k.b}" d="M-4 14 14-4 70 50 52 68z" opacity=".28"/>` : p === 'stripes' || p === 'pinstripes' ? `<path fill="${k.b}" d="M8 0h7v64H8zM49 0h7v64h-7z" opacity=".5"/>` : '';
  return `<svg class="crest" width="${size}" height="${size}" viewBox="0 0 64 64" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><defs><clipPath id="${id}"><path d="${F}"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs><g clip-path="url(#${id})"><path fill="${k.a}" d="M0 0h64v64H0z"/>${back}<path fill="url(#${id}g)" d="M0 0h64v64H0z"/></g><path d="${F}" fill="none" stroke="${k.c === k.a ? k.b : k.c}" stroke-width="3.400"/><path d="${F}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1" transform="translate(3.200 3.200) scale(.9)"/><g fill="${ink}" color="${ink}" transform="translate(5.800 4.600) scale(.82)">${E[c.crest[1]]}</g></svg>`;
}
