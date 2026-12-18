import { drawing } from './drawings.mjs';
const heroes = {
  'manga-rush':[4,1,2], 'valle-vento':[0,2,1],
  'marea-viva': ['jelly','puffer','crab'], 'oro-di-ra':[1,0,2], 'neon-rush':[2,0,3],
  'dragon-peak':[0,1,2], 'candy-blast':[0,2,4], 'wild-west':[0,3,5],
  'cosmic-collapse':[3,2,0], 'krakens-treasure':[2,1,5], 'blood-moon':[2,1,0],
  'jurassic-gold':[0,2,3], 'frozen-kingdom':[0,3,1], 'turbo-jackpot':[3,2,4],
  'arcane-academy':[1,0,3], 'pizza-mania':[3,0,1]
};

export function sprite(slot, index) {
  if (slot.drawn) return drawing(slot.id === 'manga-rush', index);
  const sea = slot.game === 'original';
  const position = sea ? 'center' : (index % 4 * 100 / 3) + '% ' + (index < 4 ? 0 : 100) + '%';
  return `<span aria-hidden="true" class="model" style="background-image:url(assets/${sea ? index : slot.id}.webp);background-position:${position};background-size:${sea ? 'contain' : '400% 200%'}"></span>`;
}

export function preview(slot) {
  return heroes[slot.id].map(i => sprite(slot,i)).join('');
}

export function panorama(slot) {
  if (slot.drawn) return '<div class="illustration">' + preview(slot) + '</div>';
  const file = slot.game === 'original' ? 'backdrop' : slot.id + '-stage';
  return '<img class="panorama" alt="" src="assets/' + file + '.webp">';
}
