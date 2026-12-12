/* The Cat-alogue screen: a grid of portraits (shaded until found) and a card with the story of the one you tapped. */
import { CATS, catsFound, keyOf } from './catalog.js';
import { catPortrait, silhouette } from './catalogart.js';
import { t } from './strings.js';

export function initCats({ $, show, sound, snapshot, onBack, onSeen }) {
  let sel = '', seen = 0;
  function paint() {
    const found = catsFound(snapshot()), grid = $('ct-grid'); grid.textContent = '';
    for (const c of CATS) {
      const ok = found.includes(c.id), b = document.createElement('button'); b.type = 'button'; b.className = 'ct-cat' + (ok ? '' : ' locked') + (c.id === sel ? ' sel' : ''); b.innerHTML = ok ? catPortrait(c.id) : silhouette;
      const l = document.createElement('small'); l.textContent = ok ? t(keyOf.name(c.id)) : t('cats.locked'); b.append(l); b.setAttribute('aria-label', l.textContent); b.setAttribute('aria-pressed', String(c.id === sel));
      b.addEventListener('click', () => { sound.ui(); sel = c.id; paint(); }); grid.append(b);
    }
    const card = $('ct-card'), c = CATS.find((x) => x.id === sel); card.classList.toggle('hidden', !c);
    if (c) { const ok = found.includes(c.id); $('ct-name').textContent = ok ? t(keyOf.name(c.id)) : t('cats.locked'); $('ct-src').textContent = ok ? t(keyOf.src(c.id)) : ''; $('ct-text').textContent = ok ? t(keyOf.text(c.id)) : t(keyOf.hint(c.id)); }
    $('ct-count').textContent = t('cats.count').replace('{n}', found.length).replace('{total}', CATS.length);
    if (found.length >= 5 && seen < 5) onSeen?.(5); seen = found.length;
  }
  $('ct-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { sel = ''; seen = 0; paint(); show('cats'); sound.ui(); } };
}
