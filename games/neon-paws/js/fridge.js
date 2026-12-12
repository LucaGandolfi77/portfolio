/* The poetry fridge: magnets lie in a heap, tap one to put it on the paper, tap it on the paper to take it off. */
import { BREAK, wordOf, cleanPoem, addWord, removeAt, poemText, scatter } from './poetry.js';
import { getLang, t } from './strings.js';

export function initFridge({ $, settings, persist, show, sound, snapshot, reduce, onBack }) {
  const lang = () => (getLang() === 'it' ? 'it' : 'en');
  const word = (id) => (id === BREAK ? '⏎' : wordOf(id)[lang()]);
  function paint() {
    const snap = snapshot() || {}; settings.poem = cleanPoem(settings.poem, snap);
    const paper = $('fr-paper'), board = $('fr-board'); paper.textContent = ''; board.textContent = '';
    if (!settings.poem.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = t('fridge.empty'); paper.append(p); }
    settings.poem.forEach((id, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = id === BREAK ? 'mag br' : 'mag on'; b.textContent = word(id); b.setAttribute('aria-label', t('fridge.take') + ' ' + word(id)); b.addEventListener('click', () => { settings.poem = removeAt(settings.poem, i, snap); sound.ui(); persist(); paint(); }); paper.append(b); if (id === BREAK) paper.append(document.createElement('br')); });
    for (const m of scatter(snap, settings.poem, settings.fridgeSeed || 1)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'mag'; b.dataset.id = m.id; b.style.transform = `rotate(${m.rot}deg)`; b.textContent = word(m.id); b.addEventListener('click', () => { settings.poem = addWord(settings.poem, m.id, snap); sound.note ? sound.note(60 + (m.id.length % 8) * 2) : sound.ui(); persist(); paint(); }); board.append(b); }
  }
  $('fr-paw').addEventListener('click', () => { settings.fridgeSeed = ((settings.fridgeSeed || 1) * 7 + 13) % 99991; persist(); sound.meow?.(); const b = $('fr-board'); if (!reduce()) { b.classList.remove('knock'); void b.offsetWidth; b.classList.add('knock'); } paint(); });
  $('fr-break').addEventListener('click', () => { settings.poem = addWord(settings.poem, BREAK, snapshot() || {}); sound.ui(); persist(); paint(); });
  $('fr-clear').addEventListener('click', () => { settings.poem = []; sound.ui(); persist(); paint(); });
  $('fr-copy').addEventListener('click', async () => { const txt = poemText(settings.poem, lang()); if (!txt) return; try { await navigator.clipboard.writeText(txt + '\n\n— ' + (settings.name || 'Pip')); $('fr-msg').textContent = t('fridge.copied'); } catch { $('fr-msg').textContent = txt; } sound.ui(); });
  $('fr-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { $('fr-msg').textContent = ''; paint(); show('fridge'); sound.ui(); }, repaint: paint };
}
