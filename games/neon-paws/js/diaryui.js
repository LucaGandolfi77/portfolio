/* Pip's diary screen: today's page as it stands and the days before. */
import { rollover, entries, dayOf, dayLabel, cleanDiary } from './diary.js';
import { getLang, t } from './strings.js';

export function initDiary({ $, settings, persist, show, sound, counters, onBack }) {
  function paint() {
    const today = dayOf(), cur = counters(); settings.diary = rollover(settings.diary, today, cur); persist();
    const box = $('dy-pages'); box.textContent = '';
    for (const e of entries(settings.diary, today, cur)) {
      const a = document.createElement('article'); a.className = 'dy-page' + (e.today ? ' today' : '');
      const h = document.createElement('h3'); h.textContent = (e.today ? t('diary.today') + ' · ' : '') + dayLabel(e.day, getLang() === 'it' ? 'it' : 'en'); a.append(h);
      for (const l of e.lines) { const p = document.createElement('p'); p.textContent = t(l.key).replace('{n}', l.n); a.append(p); }
      box.append(a);
    }
  }
  $('dy-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { paint(); show('diary'); sound.ui(); }, clean: () => (settings.diary = cleanDiary(settings.diary)) };
}
