/* The case screen: the clues you have, the four suspects, and the accusation. Gentle: a wrong guess only tells you what to look at. */
import { CLUES, SUSPECTS, NEED_CLUES, cluesFound, accuse, cleanCase } from './mystery.js';
import { t } from './strings.js';

export function initMystery({ $, settings, persist, show, sound, snapshot, onBack, onSolved }) {
  const name = (id) => (id === 'kitten' ? t('nat.kitten') : id === 'dot' ? t('nat.dot') : t('npc.' + id + '.name'));
  function paint() {
    const snap = snapshot() || {}, found = cluesFound(snap), c = cleanCase(settings.case), list = $('cs-clues'); list.textContent = '';
    for (const cl of CLUES) { const li = document.createElement('li'); li.className = found.includes(cl.id) ? 'got' : 'no'; li.textContent = found.includes(cl.id) ? t('case.clue.' + cl.id) : t('case.clue.unknown'); list.append(li); }
    $('cs-count').textContent = t('case.count').replace('{n}', found.length).replace('{total}', CLUES.length);
    const sus = $('cs-suspects'); sus.textContent = '';
    for (const id of SUSPECTS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.suspect = id; b.disabled = found.length < NEED_CLUES || c.solved; b.innerHTML = ''; const n = document.createElement('b'); n.textContent = name(id); const s = document.createElement('small'); s.textContent = t('case.say.' + id); b.append(n, s); b.addEventListener('click', () => ask(id)); sus.append(b); }
    $('cs-intro').textContent = c.solved ? t('case.closed') : found.length < NEED_CLUES ? t('case.intro').replace('{n}', NEED_CLUES) : t('case.ready'); $('cs-msg').textContent = '';
    $('cs-card').classList.toggle('hidden', !c.solved); if (c.solved) { $('cs-end').textContent = t('case.right'); $('cs-quote').textContent = t('case.quote'); }
  }
  function ask(id) {
    const r = accuse(snapshot() || {}, id), c = cleanCase(settings.case); sound.ui();
    if (r.result === 'right') { settings.case = { solved: true, tries: c.tries + 1 }; persist(); sound.success(); onSolved?.(); paint(); return; }
    settings.case = { solved: false, tries: c.tries + 1 }; persist();
    $('cs-msg').textContent = r.clue ? t('case.alibi.' + id) : t('case.more');
  }
  $('cs-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { paint(); show('case'); sound.ui(); }, repaint: paint };
}
