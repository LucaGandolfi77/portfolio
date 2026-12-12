/* The naturalist's notebook screen: a page per animal, a silhouette until Pip has photographed it. */
import { SPECIES, cleanBook, foundCount } from './naturalist.js';
import { natSvg } from './natart.js';
import { t } from './strings.js';

export function initNotebook({ $, show, sound, snapshot }) {
  function paint() {
    const book = cleanBook((snapshot() || {}).nb), grid = $('nb-grid'); grid.textContent = '';
    $('nb-count').textContent = t('nat.count').replace('{n}', foundCount(book)).replace('{total}', SPECIES.length);
    for (const id of SPECIES) {
      const e = book[id], card = document.createElement('article'); card.className = 'nb-card' + (e ? '' : ' locked');
      const art = document.createElement('div'); art.className = 'nb-art'; art.innerHTML = natSvg(id);
      const h = document.createElement('h3'); h.textContent = e ? t('nat.' + id) : t('nat.unknown');
      const p = document.createElement('p'); p.textContent = e ? t('nat.' + id + '.note') : t('nat.' + id + '.hint');
      card.append(art, h, p);
      if (e) { const m = document.createElement('small'); m.className = 'muted'; m.textContent = t('nat.seen').replace('{n}', e.n).replace('{date}', e.first || ''); card.append(m); }
      grid.append(card);
    }
  }
  $('nb-back').addEventListener('click', () => { sound.ui(); show('title'); });
  return { open() { paint(); show('notebook'); sound.ui(); }, repaint: paint };
}
