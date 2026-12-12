/* The mailbox screen: postcards from the Tinkers, newest on top. Opening it marks them read. */
import { cleanBox, deliver, markAllRead, unread, cardKey } from './mail.js';
import { t } from './strings.js';

export function initMailbox({ $, settings, persist, show, sound, snapshot, onBack }) {
  /** Brings in whatever is due; returns how many are unread. */
  function check(now = Date.now()) { const r = deliver(settings.mail, snapshot() || {}, now); if (r.fresh.length) { settings.mail = r.box; persist(); } else settings.mail = r.box; return unread(settings.mail).length; }
  function paint() {
    const box = cleanBox(settings.mail), list = $('ml-list'), fresh = new Set(unread(box)); list.textContent = '';
    if (!box.got.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = t('mail.empty'); list.append(p); }
    for (const id of [...box.got].reverse()) {
      const c = document.createElement('article'); c.className = 'postcard' + (fresh.has(id) ? ' new' : '');
      const from = document.createElement('h3'); from.textContent = t('mail.from').replace('{name}', t('npc.' + id + '.name'));
      const body = document.createElement('p'); body.textContent = t(cardKey(id)).replace('{cat}', settings.name || 'Pip');
      const st = document.createElement('span'); st.className = 'stamp'; st.setAttribute('aria-hidden', 'true'); st.textContent = '♥';
      c.append(st, from, body); list.append(c);
    }
    settings.mail = markAllRead(box); persist();
  }
  $('ml-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { check, open() { check(); paint(); show('mail'); sound.ui(); }, unread: () => unread(settings.mail).length };
}
