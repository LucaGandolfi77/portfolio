/* The paper theatre list: one card per dream, dim until you have dreamt it, with a mark for each ending you have found. */
import { THEATRE_IDS, SIDES, cleanTheatre, recordEnding, endingsFound, TOTAL_ENDINGS, openDreams } from './theatre.js';
import { t } from './strings.js';

export function initTheatre({ $, settings, persist, show, sound, snapshot, book, onBack, onEnding }) {
  function paint() {
    const open = new Set(openDreams(snapshot() || {})), map = cleanTheatre(settings.theatre), list = $('th-list'); list.textContent = '';
    $('th-count').textContent = t('theatre.count').replace('{n}', endingsFound(map)).replace('{total}', TOTAL_ENDINGS);
    for (const id of THEATRE_IDS) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'th-card' + (open.has(id) ? '' : ' locked'); b.dataset.dream = id; b.disabled = !open.has(id);
      const h = document.createElement('b'); h.textContent = open.has(id) ? t(`dream.${id}.title`) : t('theatre.locked');
      const m = document.createElement('span'); m.className = 'th-marks'; m.setAttribute('aria-label', t('theatre.found').replace('{n}', (map[id] || '').length));
      for (const s of SIDES) { const i = document.createElement('i'); i.className = (map[id] || '').includes(s) ? 'on' : ''; i.textContent = s.toUpperCase(); m.append(i); }
      b.append(h, m); b.addEventListener('click', () => play(id)); list.append(b);
    }
  }
  async function play(id) {
    sound.ui(); const bk = book(); if (!bk) return;
    await bk.play(id, { choice: true, onChoice: (d, side) => { const r = recordEnding(settings.theatre, d, side); settings.theatre = r.map; persist(); if (r.fresh) onEnding?.(d, side); } });
    paint();
  }
  $('th-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { paint(); show('theatre'); sound.ui(); }, repaint: paint };
}
