/* The letter desk: pick a friend, a thing to tell them and a tone, read the letter that is written for you, and send it. */
import { TOPICS, TONES, recipients, send, keyFor, cleanLetters } from './letters.js';
import { t } from './strings.js';

export function initLetters({ $, settings, persist, show, sound, snapshot, onBack }) {
  const pick = { to: '', topic: 'flower', tone: 'warm' };
  const chips = (box, items, cur, label, set) => { box.textContent = ''; for (const id of items) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (id === cur ? ' on' : ''); b.textContent = label(id); b.setAttribute('aria-pressed', String(id === cur)); b.addEventListener('click', () => { sound.ui(); set(id); paint(); }); box.append(b); } };
  const text = () => {
    const f = pick.to ? t('npc.' + pick.to + '.name') : '…', cat = settings.name || 'Pip';
    return [t(keyFor.greet(pick.tone)).replace('{friend}', f), t(keyFor.topic(pick.topic)), t(keyFor.close(pick.tone)) + ' ' + cat].join('\n');
  };
  function paint() {
    const who = recipients(settings.letters, snapshot() || {}); if (!who.includes(pick.to)) pick.to = who[0] || '';
    chips($('lt-to'), who, pick.to, (id) => t('npc.' + id + '.name'), (id) => { pick.to = id; });
    chips($('lt-topic'), TOPICS, pick.topic, (k) => t('letter.topic.name.' + k), (k) => { pick.topic = k; });
    chips($('lt-tone'), TONES, pick.tone, (k) => t('letter.tone.' + k), (k) => { pick.tone = k; });
    $('lt-text').textContent = who.length ? text() : t('letter.none'); $('lt-text').style.whiteSpace = 'pre-line'; $('lt-send').disabled = !who.length; $('lt-msg').textContent = '';
  }
  $('lt-send').addEventListener('click', () => {
    const r = send(settings.letters, snapshot() || {}, pick.to, pick.topic, pick.tone); if (!r.ok) return; settings.letters = r.letters; persist(); sound.success(); paint(); $('lt-msg').textContent = t('letter.sent');
  });
  $('lt-back').addEventListener('click', () => { sound.ui(); onBack(); });
  return { open() { paint(); show('letter'); sound.ui(); } };
}
export { cleanLetters };
