/* The cookie jar screen: break today's cookie, read the little paper, and keep them in a row. */
import { FORTUNES, breakCookie, canBreak, cleanJar, foundCount, textKey, whoKey, yearText } from './fortune.js';
import { getLang, t } from './strings.js';

const cookieArt = (cracked) => `<svg viewBox="0 0 120 80" aria-hidden="true">${cracked
  ? '<path d="M14 50q10-34 42-30l4 28z" fill="#f0b765"/><path d="M106 50q-10-34-42-30l-4 28z" fill="#e9a851"/><rect x="38" y="30" width="44" height="14" rx="2" fill="#fffaf0" stroke="#e8d6c0"/><path d="M44 36h32M44 40h22" stroke="#c9a9a0" stroke-width="1.4"/>'
  : '<path d="M14 50q46-60 92 0q-46 30-92 0z" fill="#f0b765"/><path d="M60 22q-6 14 0 28" stroke="#d99a3c" stroke-width="2" fill="none"/>'}</svg>`;

export function initJar({ $, settings, persist, show, sound, onBack, onFound }) {
  const lang = () => (getLang() === 'it' ? 'it' : 'en');
  function slip(id) { $('jr-slip').classList.remove('hidden'); $('jr-text').textContent = t(textKey(id)); $('jr-who').textContent = `${t(whoKey(id))}, ${yearText(FORTUNES.find((f) => f.id === id).year, lang())}`; }
  function paint() {
    const jar = cleanJar(settings.jar), ready = canBreak(jar); $('jr-cookie').innerHTML = cookieArt(false); $('jr-cookie').disabled = !ready;
    $('jr-hint').textContent = ready ? t('jar.ready') : t('jar.wait'); $('jr-count').textContent = t('jar.count').replace('{n}', foundCount(jar)).replace('{total}', FORTUNES.length);
    $('jr-slip').classList.add('hidden'); const row = $('jr-kept'); row.textContent = '';
    for (const f of FORTUNES) { if (!jar.got.includes(f.id)) continue; const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = t(whoKey(f.id)); b.addEventListener('click', () => { sound.ui(); slip(f.id); }); row.append(b); }
  }
  $('jr-cookie').addEventListener('click', () => {
    const r = breakCookie(settings.jar); if (!r.id) return; settings.jar = r.jar; persist(); sound.success(); $('jr-cookie').innerHTML = cookieArt(true); $('jr-cookie').disabled = true;
    $('jr-hint').textContent = t(r.fresh ? 'jar.new' : 'jar.again'); $('jr-count').textContent = t('jar.count').replace('{n}', foundCount(r.jar)).replace('{total}', FORTUNES.length); slip(r.id); onFound?.(r);
    const row = $('jr-kept'); row.textContent = ''; for (const f of FORTUNES) { if (!r.jar.got.includes(f.id)) continue; const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = t(whoKey(f.id)); b.addEventListener('click', () => { sound.ui(); slip(f.id); }); row.append(b); }
  });
  $('jr-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { paint(); show('jar'); sound.ui(); } };
}
