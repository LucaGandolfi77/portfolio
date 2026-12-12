/* The tea screen: choose up to two herbs, steep for twenty calm seconds, sip. */
import { RECIPES, TOTAL, STEEP_SECONDS, herbsOwned, toggleHerb, brew, cleanTea, foundCount, partsOf, keys_ } from './tea.js';
import { cleanSill } from './sill.js';
import { t } from './strings.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export function initTea({ $, settings, persist, show, sound, reduce, onSip, onBack }) {
  let chosen = [], timer = 0, key = null;
  const sill = () => cleanSill(settings.sill);
  const nameOf = (k) => { const p = partsOf(k); return cap(p.length === 0 ? t('tea.plain') : t('tea.name.' + p.length).replace('{a}', t(keys_.adj(p[0]))).replace('{b}', p[1] ? t(keys_.adj(p[1])) : '')); };
  const textOf = (k) => { const p = partsOf(k); if (!p.length) return t('tea.text.0'); return [t('tea.text.' + p.length).replace('{a}', t(keys_.note(p[0]))).replace('{b}', p[1] ? t(keys_.note(p[1])) : ''), ...p.map((h) => t(keys_.mood(h)))].join(' '); };
  function paint() {
    const own = herbsOwned(sill()), box = $('te-herbs'); box.textContent = ''; $('te-none').classList.toggle('hidden', own.length > 0);
    for (const h of own) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (chosen.includes(h) ? ' on' : ''); b.textContent = t('sill.kind.' + h); b.setAttribute('aria-pressed', String(chosen.includes(h))); b.disabled = !!timer; b.addEventListener('click', () => { chosen = toggleHerb(chosen, h, sill()); sound.ui(); paint(); }); box.append(b); }
    $('te-steep').disabled = !!timer || !!key; $('te-sip').classList.toggle('hidden', !key); $('te-count').textContent = t('tea.count').replace('{n}', foundCount(settings.tea)).replace('{total}', TOTAL);
    const book = $('te-book'); book.textContent = ''; for (const k of cleanTea(settings.tea).found) { const li = document.createElement('li'); li.textContent = nameOf(k); book.append(li); }
  }
  function steep() {
    sound.ui(); const secs = reduce() ? 3 : STEEP_SECONDS; let left = secs; $('te-cup').classList.add('steaming'); $('te-name').textContent = ''; $('te-text').textContent = '';
    $('te-msg').textContent = t('tea.steeping').replace('{s}', left); timer = setInterval(() => { left--; if (left > 0) { $('te-msg').textContent = t('tea.steeping').replace('{s}', left); return; } clearInterval(timer); timer = 0; ready(); }, 1000); paint();
  }
  function ready() {
    const r = brew(settings.tea, chosen, sill()); settings.tea = r.tea; persist(); key = r.key; sound.note(84, 'bell'); $('te-cup').classList.remove('steaming');
    $('te-name').textContent = nameOf(key); $('te-text').textContent = textOf(key); $('te-msg').textContent = t(r.fresh ? 'tea.new' : 'tea.again'); if (r.fresh) onSip?.(foundCount(r.tea)); paint();
  }
  $('te-steep').addEventListener('click', steep);
  $('te-sip').addEventListener('click', () => { sound.success(); sound.purr?.(1.2); key = null; $('te-name').textContent = ''; $('te-text').textContent = ''; $('te-msg').textContent = t('tea.sipped'); chosen = []; paint(); });
  $('te-back').addEventListener('click', () => { sound.ui(); clearInterval(timer); timer = 0; key = null; $('te-cup').classList.remove('steaming'); onBack?.(); });
  return { open() { chosen = []; key = null; paint(); $('te-msg').textContent = t('tea.help'); $('te-name').textContent = ''; $('te-text').textContent = ''; show('tea'); sound.ui(); } };
}
export { RECIPES };
