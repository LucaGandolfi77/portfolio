/**
 * coats.js — mantelli dei cavalli e ritratti Blender del Paddock.
 * Il colore delle silks resta quello scelto dal giocatore (horse.color).
 */

export const COATS = [
  { id: 'bay', coat: '#5b3320', mane: '#1b1411', portrait: './img/horses/portrait-bay.webp' },
  { id: 'chestnut', coat: '#8a4c2b', mane: '#c59a62', portrait: './img/horses/portrait-chestnut.webp' },
  { id: 'black', coat: '#1d1b1f', mane: '#0c0b0e', portrait: './img/horses/portrait-black.webp' },
  { id: 'grey', coat: '#b7bac2', mane: '#7a7d86', portrait: './img/horses/portrait-grey.webp' }
];

export function coatForHorse(id) {
  const digits = String(id == null ? '' : id).replace(/\D/g, '');
  const index = digits ? Number(digits) : 0;
  return COATS[(Number.isFinite(index) ? index : 0) % COATS.length];
}

export function coatById(id) {
  return COATS.find((coat) => coat.id === id) || COATS[0];
}
