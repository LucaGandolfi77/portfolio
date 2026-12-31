/* The interface: a wooden board for what the game says, a printed page for what Voltaire wrote. */
import { UI as W, NAME } from './data/words.js'; import { Q } from './data/quotes.js'; import { THINGS, COLS } from './data/things.js';
export const $ = (s) => document.querySelector(s);
export const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) { if (k === 'on') e.addEventListener('click', o.on); else if (k === 'cls') e.className = o.cls; else if (k === 'text') e.textContent = o.text; else if (k === 'style') e.style.cssText = o.style; else if (o[k] !== undefined && o[k] !== false) e.setAttribute(k, o[k] === true ? '' : o[k]); } e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false)); return e; };
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX'];
export const ICON = {
  pangloss: '<svg viewBox="0 0 24 24"><circle cx="7" cy="13" r="4"/><circle cx="17" cy="13" r="4"/><path d="M11 12.500c.7-.7 1.300-.7 2 0M3 12L5 6M21 12l-2-6"/></svg>', martin: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6"/><path d="M14.500 14.500L20 20"/></svg>', candide: '<svg viewBox="0 0 24 24"><path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/></svg>', store: '<svg viewBox="0 0 24 24"><path d="M4 10h16l-2 10H6zM8 10c0-4 2-6 4-6s4 2 4 6"/></svg>', boat: '<svg viewBox="0 0 24 24"><path d="M3 15h18l-3 5H6zM12 3v12M12 4l6 8h-6"/></svg>', supper: '<svg viewBox="0 0 24 24"><path d="M3 11h18a9 8 0 0 1-18 0zM8 7c0-2 1.500-1.500 1.500-3.500M13 7c0-2 1.500-1.500 1.500-3.500"/></svg>'
};
export class UI {
  constructor(app) { this.app = app; this.lang = 0; $('#close').onclick = () => this.close(); $('#sheet').addEventListener('pointerdown', (e) => { if (e.target.id === 'sheet') this.close(); }); $('#dock').addEventListener('click', (e) => { if (!e.target.closest('button')) this.tap(); }); addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); if ((e.key === 'Enter' || e.key === ' ') && this.next && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); this.tap(); } }); }
  t(p) { return p == null ? '' : typeof p === 'string' ? (W[p] ? W[p][this.lang] : p) : p[this.lang]; }
  label() { document.documentElement.lang = ['it', 'en'][this.lang]; $('#gear').setAttribute('aria-label', this.t('settings')); $('#leave').setAttribute('aria-label', this.t('back')); $('#close').setAttribute('aria-label', this.t('close')); $('#sub').textContent = this.t('subtitle'); $('#home').textContent = this.t('portfolio'); $('#lang').textContent = ['English', 'Italiano'][this.lang]; }
  html(s) { const d = el('span'); d.innerHTML = s; return d.firstElementChild; }
  pic(id, small) { const i = THINGS.indexOf(id), c = i % COLS, r = (i / COLS) | 0; return el('span', { cls: 'pic' + (small ? ' s' : ''), style: `--cols:${COLS};background-position:${-64 * c}px ${-64 * r}px`, 'aria-hidden': 'true' }); }
  /* ---------- the board ---------- */
  dock(cls, ...kids) {
    const d = $('#dock'), n = el('div', { cls: 'in' }, kids), over = () => n.scrollHeight - n.clientHeight; d.hidden = false; d.className = cls; d.style.height = ''; d.style.removeProperty('--fit'); d.replaceChildren(n); this.next = null;
    if (over() > 2 && this.app.portrait) d.style.height = Math.min(innerHeight * .72, d.offsetHeight + over() + 2) + 'px';
    for (const k of [.94, .88, .82, .78]) { if (over() <= 2) break; d.style.setProperty('--fit', k); } this.app.lift(d.style.height ? parseFloat(d.style.height) : 0); return d;
  }
  hush() { $('#dock').hidden = true; $('#dock').replaceChildren(); this.next = null; }
  tap() { const n = this.next; if (n && performance.now() - this.since > 180) { this.next = null; n(); } }
  wait() { this.since = performance.now(); return new Promise((ok) => { this.next = ok; }); }
  more(text = 'next') { return el('button', { type: 'button', cls: 'more', on: () => this.tap() }, this.t(text)); }
  say(who, pair) { this.dock('', who && el('p', { cls: 'who' }, this.t(NAME[who])), el('p', { cls: 'line' + (who ? '' : ' mute') }, this.t(pair)), this.more()); return this.wait(); }
  /** A line of the book: French first, then ours, then where it stands. */
  page(id) { const q = Q[id]; this.dock('paper', el('p', { cls: 'fr' + (q.fr.length > 170 ? ' long' : ''), lang: 'fr' }, `« ${q.fr} »`), el('p', { cls: 'tr' }, [q.it, q.en][this.lang]), el('p', { cls: 'src' }, this.source(q)), this.more()); return this.wait(); }
  source(q) { return `${q.who === 'voltaire' ? '' : this.t(NAME[q.who]) + ', '}Voltaire, Candide, ${this.t('chapter')} ${ROMAN[q.ch]}`; }
  choose(list, lead, who) { return new Promise((ok) => this.dock('', lead && who && el('p', { cls: 'who' }, this.t(NAME[who])), lead && el('p', { cls: 'line' + (who ? '' : ' mute') }, this.t(lead)), el('div', { cls: 'opts' }, list.map((o) => el('button', { type: 'button', 'data-k': o.k, on: () => ok(o.k) }, this.t(o.t), o.s && el('small', {}, this.t(o.s))))))); }
  task(pair, help, extra) { return this.dock('', el('p', { cls: 'line' }, this.t(pair)), extra, el('div', { cls: 'row' }, el('span'), help && el('button', { type: 'button', cls: 'more', 'data-help': true, on: help }, this.t('help')))); }
  /* ---------- small things ---------- */
  toast(pair, ms = 2600) { const t = $('#toast'); t.textContent = this.t(pair); t.onclick = null; t.style.pointerEvents = ''; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), ms); }
  untoast() { const t = $('#toast'); clearTimeout(this.tt); t.classList.remove('on'); }
  /** The next place is taking its time to arrive. */
  slow() { const p = $('#veil p'); if ($('#veil').classList.contains('on')) p.append(el('small', { cls: 'slow' }, this.t('loading'))); }
  async veil(text, fn, ms = 0, small) { const v = $('#veil'), p = v.firstElementChild; p.replaceChildren(text ? this.t(text) : '', small ? el('small', {}, this.t(small)) : ''); v.classList.add('on'); await this.app.wait(420); await fn?.(); await this.app.wait(ms); v.classList.remove('on'); await this.app.wait(200); }
  sheet(title, ...kids) { $('#sheettitle').textContent = this.t(title); $('#body').replaceChildren(...kids.flat(Infinity).filter(Boolean)); $('#sheet').hidden = false; $('#body').scrollTop = 0; this.back = document.activeElement; $('#body').focus({ preventScroll: true }); this.app.audio?.play('page'); }
  close() { if ($('#sheet').hidden) return; $('#sheet').hidden = true; this.back?.focus?.({ preventScroll: true }); this.onclose?.(); }
  get open() { return !$('#sheet').hidden; }
  goal(p) { const g = $('#goal'); g.hidden = !p; if (p) g.textContent = this.t(p); }
}
