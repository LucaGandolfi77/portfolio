/* Visiting a friend's nook, and sharing yours. A visitor sees the room, the cat, the poem on the fridge, and can start their own adventure. */
import { roomArt } from './nookart.js';
import { deriveColors } from './look.js';
import { windowView } from './roomlook.js';
import { poemText } from './poetry.js';
import { linkFor } from './share.js';
import { getLang, t } from './strings.js';

export function initVisit({ $, show, sound, onHome }) {
  $('vs-home').addEventListener('click', () => { sound.ui(); history.replaceState(null, '', location.pathname + location.search); onHome(); });
  return {
    open(v) {
      $('vs-title').textContent = v.name ? t('visit.title.named').replace('{name}', v.name) : t('visit.title');
      $('vs-room').innerHTML = roomArt(v.nook, v.visitors, deriveColors(v.look.coat), { theme: v.theme, view: windowView(new Date()) });
      $('vs-poem').textContent = poemText(v.poem, getLang() === 'it' ? 'it' : 'en') || t('visit.nopoem'); $('vs-poem').style.whiteSpace = 'pre-line';
      $('vs-vis').textContent = v.visitors.length ? v.visitors.map((id) => t('npc.' + id + '.name')).join(', ') : t('nook.none');
      show('visit'); sound.ui();
    },
  };
}

/** The share box in the nook: a button that copies the link (with a visible fallback). */
export function initShare({ $, sound, build }) {
  const msg = (k) => { $('sh-msg').textContent = t(k); };
  $('sh-copy').addEventListener('click', async () => {
    sound.ui(); const url = linkFor(location.origin + location.pathname, build()); $('sh-link').value = url; $('sh-link').classList.remove('hidden');
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: t('share.card'), url }); msg('share.shared'); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); msg('share.copied'); } catch { $('sh-link').select(); msg('share.manual'); }
  });
  $('sh-link').addEventListener('focus', () => $('sh-link').select());
}
