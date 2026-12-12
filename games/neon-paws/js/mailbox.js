/* The mailbox screen: postcards from the Tinkers, newest on top. Opening it marks them read. */
import { cleanBox, deliver, markAllRead, unread, cardKey } from './mail.js';
import { cleanLetters, collect, unreadReplies, markRepliesRead, keyFor, recipients, WORDS_AT } from './letters.js';
import { t } from './strings.js';

export function initMailbox({ $, settings, persist, show, sound, snapshot, onBack, onWrite, onWords }) {
  /** Brings in whatever is due; returns how many are unread. */
  function check(now = Date.now()) { const r = deliver(settings.mail, snapshot() || {}, now); if (r.fresh.length) { settings.mail = r.box; persist(); } else settings.mail = r.box; const q = collect(settings.letters, now); settings.letters = q.letters; if (q.fresh.length) persist(); return unread(settings.mail).length + unreadReplies(settings.letters); }
  function paint() {
    const box = cleanBox(settings.mail), list = $('ml-list'), fresh = new Set(unread(box)); list.textContent = '';
    const lt = cleanLetters(settings.letters), fresh2 = new Set(lt.inbox.filter((r) => !r.read).map((r) => r.at + r.from));
    for (const r of [...lt.inbox].reverse()) {
      const c = document.createElement('article'); c.className = 'postcard reply' + (fresh2.has(r.at + r.from) ? ' new' : ''); const from = document.createElement('h3'); from.textContent = t('letter.reply').replace('{name}', t('npc.' + r.from + '.name'));
      const body = document.createElement('p'); body.textContent = t(keyFor.reply(r.topic, r.tone)) + ' ' + t(keyFor.ps(r.from)); const st = document.createElement('span'); st.className = 'stamp'; st.setAttribute('aria-hidden', 'true'); st.textContent = '✉'; c.append(st, from, body); list.append(c);
    }
    $('ml-wait').textContent = lt.out.length ? t('letter.waiting').replace('{n}', lt.out.length) : ''; $('ml-write').disabled = !recipients(lt, snapshot() || {}).length; $('ml-write').title = $('ml-write').disabled ? t('letter.none') : '';
    if (!box.got.length && !lt.inbox.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = t('mail.empty'); list.append(p); }
    for (const id of [...box.got].reverse()) {
      const c = document.createElement('article'); c.className = 'postcard' + (fresh.has(id) ? ' new' : '');
      const from = document.createElement('h3'); from.textContent = t('mail.from').replace('{name}', t('npc.' + id + '.name'));
      const body = document.createElement('p'); body.textContent = t(cardKey(id)).replace('{cat}', settings.name || 'Pip');
      const st = document.createElement('span'); st.className = 'stamp'; st.setAttribute('aria-hidden', 'true'); st.textContent = '♥';
      c.append(st, from, body); list.append(c);
    }
    const before = cleanLetters(settings.letters).total; settings.letters = markRepliesRead(settings.letters); settings.mail = markAllRead(box); persist(); const after = settings.letters.total; if (before < WORDS_AT && after >= WORDS_AT) onWords?.();
  }
  $('ml-write').addEventListener('click', () => { sound.ui(); onWrite?.(); });
  $('ml-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { check, open() { check(); paint(); show('mail'); sound.ui(); }, unread: () => unread(settings.mail).length };
}
