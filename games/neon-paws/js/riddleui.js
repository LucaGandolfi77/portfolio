/* Dot's riddles screen. */
import { RIDDLES, CHOICES, ALL_FOR_WREATH, WORDS_AT, answer, cleanSolved, nextRiddle, qKey, choiceKey, whyKey } from './riddles.js';
import { t } from './strings.js';

export function initRiddles({ $, settings, persist, show, sound, onBack, onSolved }) {
  let cur = null, seed = 0;
  function ask() {
    cur = nextRiddle(settings.riddles, seed++); $('rd-q').textContent = t(qKey(cur)); $('rd-msg').textContent = ''; $('rd-next').classList.add('hidden');
    const box = $('rd-choices'); box.textContent = '';
    for (let i = 0; i < CHOICES; i++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = t(choiceKey(cur, i)); b.addEventListener('click', () => pick(i, b)); box.append(b); }
    $('rd-count').textContent = t('riddle.count').replace('{n}', cleanSolved(settings.riddles).length).replace('{total}', RIDDLES.length);
  }
  function pick(i, btn) {
    const r = answer(settings.riddles, cur, i);
    if (!r.right) { btn.disabled = true; sound.ui(); $('rd-msg').textContent = t('riddle.miss'); return; }
    settings.riddles = r.solved; persist(); sound.success(); $('rd-choices').querySelectorAll('button').forEach((b) => { b.disabled = true; });
    $('rd-msg').textContent = t('riddle.right') + ' ' + t(whyKey(cur)); $('rd-next').classList.remove('hidden'); $('rd-count').textContent = t('riddle.count').replace('{n}', r.solved.length).replace('{total}', RIDDLES.length);
    if (r.fresh) onSolved?.(r.solved.length);
  }
  $('rd-next').addEventListener('click', () => { sound.ui(); ask(); });
  $('rd-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { ask(); show('riddle'); sound.ui(); } };
}
export { WORDS_AT, ALL_FOR_WREATH };
