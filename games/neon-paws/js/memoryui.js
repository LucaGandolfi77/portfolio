/* The memory screen. */
import { SIZES, SYMBOLS, WORDS_AT, createGame, flip, resolve, cleanMemory, recordWin } from './memory.js';
import { symbolArt, backArt } from './memoryart.js';
import { t } from './strings.js';

export function initMemory({ $, settings, persist, show, sound, reduce, onWin, onBack }) {
  let g = null, seed = 1, lock = 0;
  const mem = () => (settings.memory = cleanMemory(settings.memory));
  function paint() {
    const m = mem(), grid = $('mm-grid'); grid.textContent = ''; grid.style.setProperty('--cols', '4');
    g.deck.forEach((s, i) => { const open = g.up.includes(i) || g.matched.includes(i), b = document.createElement('button'); b.type = 'button'; b.className = 'mm-card' + (open ? ' open' : '') + (g.matched.includes(i) ? ' got' : ''); b.innerHTML = open ? symbolArt(s) : backArt; b.setAttribute('aria-label', open ? t('memory.' + s) : t('memory.card').replace('{n}', i + 1)); b.addEventListener('click', () => pick(i)); grid.append(b); });
    $('mm-size').textContent = t('memory.pairs').replace('{n}', m.size); $('mm-turns').textContent = t('memory.turns').replace('{n}', g.turns) + (m.best[g.pairs] ? ' · ' + t('memory.best').replace('{n}', m.best[g.pairs]) : '');
  }
  function pick(i) {
    const r = flip(g, i); if (r.event === 'none') return; g = r.game; paint();
    if (r.event === 'first') { sound.tock?.(); return; }
    if (r.event === 'miss') { sound.ui(); $('mm-msg').textContent = ''; clearTimeout(lock); lock = setTimeout(() => { g = resolve(g); paint(); }, reduce() ? 500 : 900); return; }
    sound.note(84, 'bell'); $('mm-msg').textContent = t('memory.' + r.symbol);
    if (r.event === 'done') { const w = recordWin(settings.memory, g); settings.memory = w.memory; persist(); sound.success(); $('mm-msg').textContent += ' ' + t(w.record ? 'memory.record' : 'memory.won'); $('mm-again').classList.remove('hidden'); onWin?.(w.memory.wins); paint(); }
  }
  function start() { seed = (Date.now() % 100000) + 1; g = createGame(mem().size, seed); $('mm-msg').textContent = t('memory.help'); $('mm-again').classList.add('hidden'); paint(); }
  $('mm-again').addEventListener('click', () => { sound.ui(); start(); });
  $('mm-size-b').addEventListener('click', () => { const m = mem(); m.size = SIZES[(SIZES.indexOf(m.size) + 1) % SIZES.length]; persist(); sound.ui(); clearTimeout(lock); start(); });
  $('mm-back').addEventListener('click', () => { sound.ui(); clearTimeout(lock); onBack(); });
  return { open() { clearTimeout(lock); start(); show('memory'); sound.ui(); } };
}
export { SYMBOLS, WORDS_AT };
